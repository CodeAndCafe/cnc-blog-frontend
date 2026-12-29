import {
  type Mat4,
  type Vec3,
  buildScreenRay,
  createMat4,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectWorldToScreen,
} from '@/lib/about/math3d';
import { playMonopolySfx } from '@/lib/minigame/monopoly/soundFx';
import type { GameSpeed, PlayerState } from '@/lib/minigame/monopoly/types';

import {
  type Board3DSyncSnapshot,
  type PickResult,
  boardPctToWorldXZ,
  buildHopTilePath3D,
  CHANCE_DECK_POS,
  CHEST_DECK_POS,
  computePlayerWorldCoords,
  getTileWorldRect,
  pickBoardXZ,
} from './board3dTypes';
import type { Board3DVfxController } from './webglBoardParticles';
import {
  getGameSpeedMultiplier,
  getTokenBoardCoord,
  getTokenFinalLandingPauseMs,
  getTokenHopStepMs,
} from '../board/boardGeometry';

/* ============================================================================
 * Camera Constants & Orbit / Smart Auto Follow-Cam Controller
 * ========================================================================== */

export const DEFAULT_CAM_YAW = 0.0;
export const DEFAULT_CAM_PITCH = 0.9; // ~51.6 deg classic 3D hero tabletop angle
export const DEFAULT_CAM_DIST = 19.6;
export const DEFAULT_FOCUS_Z = 0.56; // Centers perspective trapezoid cleanly in 1:1 frame
export const MIN_CAM_PITCH = (22 * Math.PI) / 180;
export const MAX_CAM_PITCH = (74 * Math.PI) / 180;
export const MIN_CAM_DIST = 8.0;
export const MAX_CAM_DIST = 26.5;

export interface Die3DState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  targetRx: number;
  targetRy: number;
  targetRz: number;
  value: number;
  bounces: number;
  settled: boolean;
}

interface HopWaypoint {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  durationSec: number;
  isJailArc: boolean;
  stepIndex: number;
}

export interface Token3DState {
  playerId: string;
  x: number;
  y: number;
  z: number;
  scaleXZ: number;
  scaleY: number;
  lastTile: number;
  lastInJail: boolean;
  queue: HopWaypoint[];
  stepElapsed: number;
  landSquash: number;
}

export const DIE_HALF_SIZE = 0.28;

function clampDieValue(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return Math.max(1, Math.min(6, Math.round(v)));
}

/**
 * Target (rx, rz) aligning the exact die face normal to +Y under
 * `mat4ComposeTRS` (rotation order Ry * Rx * Rz).
 */
export function faceTargetAngles(faceValue: number): {
  rx: number;
  rz: number;
} {
  const val = clampDieValue(faceValue);
  switch (val) {
    case 1:
      return { rx: 0, rz: 0 };
    case 6:
      return { rx: Math.PI, rz: 0 };
    case 2:
      return { rx: -Math.PI * 0.5, rz: 0 };
    case 5:
      return { rx: Math.PI * 0.5, rz: 0 };
    case 3:
      return { rx: 0, rz: Math.PI * 0.5 };
    case 4:
    default:
      return { rx: 0, rz: -Math.PI * 0.5 };
  }
}

function nearestAngle(current: number, target: number): number {
  const twoPi = Math.PI * 2;
  const diff =
    ((((target - current) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
  return current + diff;
}

function createInitialDie(index: 0 | 1, val: number): Die3DState {
  const face = faceTargetAngles(val);
  const restYaw = index === 0 ? 0.26 : -0.34;
  return {
    x: index === 0 ? -0.52 : 0.52,
    y: DIE_HALF_SIZE + 0.005,
    z: index === 0 ? 0.14 : -0.14,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: face.rx,
    ry: restYaw,
    rz: face.rz,
    vrx: 0,
    vry: 0,
    vrz: 0,
    targetRx: face.rx,
    targetRy: restYaw,
    targetRz: face.rz,
    value: clampDieValue(val),
    bounces: 0,
    settled: true,
  };
}

export class Board3DSimulation {
  // Camera spherical coordinates
  yaw = DEFAULT_CAM_YAW;
  pitch = DEFAULT_CAM_PITCH;
  distance = DEFAULT_CAM_DIST;
  targetYaw = DEFAULT_CAM_YAW;
  targetPitch = DEFAULT_CAM_PITCH;
  targetDistance = DEFAULT_CAM_DIST;

  focusX = 0;
  focusY = 0.08;
  focusZ = DEFAULT_FOCUS_Z;
  targetFocusX = 0;
  targetFocusY = 0.08;
  targetFocusZ = DEFAULT_FOCUS_Z;

  manualOrbitCooldown = 0;
  private cameraCueTimer = 0;
  private cameraCueTarget: [number, number] = [0, 0];
  private cameraCueZoom = 0;

  // Matrices (reused zero-allocation)
  readonly projMat: Mat4 = createMat4();
  readonly viewMat: Mat4 = createMat4();
  readonly viewProjMat: Mat4 = createMat4();
  readonly invViewProjMat: Mat4 = createMat4();
  readonly camPos: Vec3 = [0, 10, 10];
  readonly camRight: Vec3 = [1, 0, 0];
  readonly camUp: Vec3 = [0, 1, 0];

  // Physical 3D Dice
  readonly dice: [Die3DState, Die3DState];
  private isRollingFlag = false;
  private lastRollNonce = -1;
  private lastDicePair: [number, number] = [3, 5];
  private diceRollTimer = 0;
  private diceSpeedMult = 1.0;
  private diceLandingFired = true;

  // Corner-following hopping tokens
  readonly tokens = new Map<string, Token3DState>();

  viewportW = 800;
  viewportH = 800;
  elapsed = 0;

  constructor() {
    this.dice = [createInitialDie(0, 3), createInitialDie(1, 5)];
    this.updateCameraMatrices();
  }

  resize(width: number, height: number): void {
    this.viewportW = Math.max(1, width);
    this.viewportH = Math.max(1, height);
    this.updateCameraMatrices();
  }

  orbitBy(deltaYaw: number, deltaPitch: number): void {
    this.targetYaw += deltaYaw;
    this.targetPitch = Math.max(
      MIN_CAM_PITCH,
      Math.min(MAX_CAM_PITCH, this.targetPitch + deltaPitch),
    );
    this.manualOrbitCooldown = 4.6;
  }

  zoomBy(deltaDistance: number): void {
    this.targetDistance = Math.max(
      MIN_CAM_DIST,
      Math.min(MAX_CAM_DIST, this.targetDistance + deltaDistance),
    );
    this.manualOrbitCooldown = 3.2;
  }

  rotateQuarterTurn(): void {
    const snapped =
      Math.round(this.targetYaw / (Math.PI * 0.5)) * (Math.PI * 0.5);
    this.targetYaw = snapped + Math.PI * 0.5;
    this.manualOrbitCooldown = 4.0;
  }

  resetView(): void {
    this.targetYaw = DEFAULT_CAM_YAW;
    this.targetPitch = DEFAULT_CAM_PITCH;
    this.targetDistance = DEFAULT_CAM_DIST;
    this.targetFocusX = 0;
    this.targetFocusY = 0.08;
    this.targetFocusZ = DEFAULT_FOCUS_Z;
    this.manualOrbitCooldown = 0;
    this.cameraCueTimer = 0;
  }

  private launchDiceRoll(
    d0: number,
    d1: number,
    reducedMotion: boolean,
    gameSpeed?: GameSpeed,
  ): void {
    const vals: [number, number] = [clampDieValue(d0), clampDieValue(d1)];
    const mult = getGameSpeedMultiplier(gameSpeed);
    this.diceSpeedMult = mult;
    if (reducedMotion) {
      for (let i = 0; i < 2; i += 1) {
        const die = this.dice[i];
        const f = faceTargetAngles(vals[i]);
        die.value = vals[i];
        die.x = i === 0 ? -0.52 : 0.52;
        die.y = DIE_HALF_SIZE + 0.005;
        die.z = i === 0 ? 0.14 : -0.14;
        die.vx = 0;
        die.vy = 0;
        die.vz = 0;
        die.rx = f.rx;
        die.rz = f.rz;
        die.targetRx = f.rx;
        die.targetRz = f.rz;
        die.settled = true;
      }
      this.diceRollTimer = 0;
      this.diceLandingFired = true;
      return;
    }

    const startSide = Math.random() > 0.5 ? 1 : -1;
    for (let i = 0; i < 2; i += 1) {
      const die = this.dice[i];
      const f = faceTargetAngles(vals[i]);
      const dir = i === 0 ? -1 : 1;
      die.value = vals[i];
      die.x = dir * (0.92 + Math.random() * 0.24) * startSide;
      die.y = 2.05 + i * 0.24;
      die.z = (i === 0 ? 0.82 : -0.7) + (Math.random() - 0.5) * 0.26;
      die.vx = -die.x * (1.16 + Math.random() * 0.28);
      die.vy = 1.35 + Math.random() * 0.52;
      die.vz = -die.z * (1.12 + Math.random() * 0.3);
      die.vrx = (10.5 + Math.random() * 5.0) * (i === 0 ? 1 : -1);
      die.vry = (8.8 + Math.random() * 5.6) * (i === 0 ? -1 : 1);
      die.vrz = (9.6 + Math.random() * 4.6) * (i === 0 ? 1 : -1);
      die.targetRx = f.rx;
      die.targetRy = (i === 0 ? 0.28 : -0.36) + (Math.random() - 0.5) * 0.55;
      die.targetRz = f.rz;
      die.bounces = 0;
      die.settled = false;
    }
    // Weighty readable ~1,200ms settle at normal, scaled by gameSpeed multiplier
    this.diceRollTimer = 1.16 * mult;
    this.diceLandingFired = false;
  }

  syncState(snapshot: Board3DSyncSnapshot): void {
    const {
      gameState,
      isRollingDice,
      diceOverride,
      diceRollNonce,
      gameSpeed,
      reducedMotion,
    } = snapshot;
    this.diceSpeedMult = getGameSpeedMultiplier(gameSpeed);

    // 1. Sync dice roll triggers (local button, bot roll, or SSE remote roll nonce)
    const rawDice: [number, number] = diceOverride ??
      gameState.lastDice ?? [3, 5];
    const d0 = clampDieValue(rawDice[0]);
    const d1 = clampDieValue(rawDice[1]);

    const nonceTriggered =
      this.lastRollNonce !== -1 && diceRollNonce !== this.lastRollNonce;
    const rollingStarted = isRollingDice && !this.isRollingFlag;
    const valueChanged =
      this.lastRollNonce !== -1 &&
      (d0 !== this.lastDicePair[0] || d1 !== this.lastDicePair[1]);

    if (this.lastRollNonce === -1) {
      // First sync: snap neatly without spurious tumble on mount
      this.launchDiceRoll(d0, d1, true, gameSpeed);
    } else if (
      (nonceTriggered || rollingStarted || valueChanged) &&
      this.diceRollTimer <= 0.42 * this.diceSpeedMult
    ) {
      this.launchDiceRoll(d0, d1, reducedMotion, gameSpeed);
    } else {
      // Smoothly update target faces mid-air when authoritative dice arrive
      this.dice[0].value = d0;
      this.dice[1].value = d1;
      const f0 = faceTargetAngles(d0);
      const f1 = faceTargetAngles(d1);
      this.dice[0].targetRx = f0.rx;
      this.dice[0].targetRz = f0.rz;
      this.dice[1].targetRx = f1.rx;
      this.dice[1].targetRz = f1.rz;
    }

    this.isRollingFlag = isRollingDice;
    this.lastRollNonce = diceRollNonce;
    this.lastDicePair = [d0, d1];

    // 2. Sync player tokens & build perimeter-following hop queues
    this.syncTokens(gameState.players, reducedMotion, gameSpeed);
  }

  private syncTokens(
    players: readonly PlayerState[],
    reducedMotion: boolean,
    gameSpeed?: GameSpeed,
  ): void {
    const live = players.filter((p) => !p.bankrupt);
    const liveIds = new Set(live.map((p) => p.id));
    this.tokens.forEach((_, id) => {
      if (!liveIds.has(id)) this.tokens.delete(id);
    });

    const targetMap = computePlayerWorldCoords(live);

    for (const player of live) {
      const dest = targetMap[player.id] ?? [4.36, 4.36];
      const existing = this.tokens.get(player.id);

      if (!existing) {
        this.tokens.set(player.id, {
          playerId: player.id,
          x: dest[0],
          y: 0,
          z: dest[1],
          scaleXZ: 1,
          scaleY: 1,
          lastTile: player.position,
          lastInJail: player.inJail,
          queue: [],
          stepElapsed: 0,
          landSquash: 0,
        });
        continue;
      }

      const tileChanged = existing.lastTile !== player.position;
      const jailChanged = existing.lastInJail !== player.inJail;
      const shifted =
        Math.hypot(dest[0] - existing.x, dest[1] - existing.z) > 0.08;

      if (reducedMotion) {
        existing.x = dest[0];
        existing.y = 0;
        existing.z = dest[1];
        existing.scaleXZ = 1;
        existing.scaleY = 1;
        existing.queue = [];
        existing.stepElapsed = 0;
        existing.lastTile = player.position;
        existing.lastInJail = player.inJail;
        continue;
      }

      if (tileChanged || jailChanged) {
        const isJailJump = player.inJail && player.position === 10;
        const path = buildHopTilePath3D(
          existing.lastTile,
          player.position,
          player.inJail,
        );
        const queue: HopWaypoint[] = [];
        let cx = existing.x;
        let cz = existing.z;
        const speedMult = getGameSpeedMultiplier(gameSpeed);

        if (path.length === 0) {
          queue.push({
            fromX: cx,
            fromZ: cz,
            toX: dest[0],
            toZ: dest[1],
            durationSec: 0.19 * speedMult,
            isJailArc: false,
            stepIndex: 0,
          });
        } else {
          const stepDur =
            getTokenHopStepMs(path.length, isJailJump, gameSpeed) / 1000;
          const finalBonusSec = getTokenFinalLandingPauseMs(gameSpeed) / 1000;
          path.forEach((tileIdx, idx) => {
            const isFinal = idx === path.length - 1;
            const wp = isFinal
              ? dest
              : boardPctToWorldXZ(
                  getTokenBoardCoord(tileIdx, false, 0, 1).x,
                  getTokenBoardCoord(tileIdx, false, 0, 1).y,
                );
            queue.push({
              fromX: cx,
              fromZ: cz,
              toX: wp[0],
              toZ: wp[1],
              durationSec: isFinal ? stepDur + finalBonusSec : stepDur,
              isJailArc: isJailJump,
              stepIndex: idx,
            });
            cx = wp[0];
            cz = wp[1];
          });
        }

        existing.queue = queue;
        existing.stepElapsed = 0;
        existing.lastTile = player.position;
        existing.lastInJail = player.inJail;
      } else if (shifted && existing.queue.length === 0) {
        existing.queue = [
          {
            fromX: existing.x,
            fromZ: existing.z,
            toX: dest[0],
            toZ: dest[1],
            durationSec: 0.17 * getGameSpeedMultiplier(gameSpeed),
            isJailArc: false,
            stepIndex: -1,
          },
        ];
        existing.stepElapsed = 0;
      }
    }
  }

  /**
   * Advances camera spring, smart auto follow-cam, 3D dice physics,
   * and hopping tokens. Returns `true` while any motion is active.
   */
  step(
    dt: number,
    snapshot: Board3DSyncSnapshot,
    vfx: Board3DVfxController,
  ): boolean {
    this.elapsed += dt;
    let animating = false;

    // Pick up dramatic VFX camera cue (jail slam, doubles, property purchase)
    if (vfx.pendingCameraCue) {
      this.cameraCueTarget = vfx.pendingCameraCue.targetXZ;
      this.cameraCueZoom = vfx.pendingCameraCue.zoomOffset;
      this.cameraCueTimer = vfx.pendingCameraCue.duration;
      vfx.pendingCameraCue = null;
    }

    if (this.manualOrbitCooldown > 0) {
      this.manualOrbitCooldown = Math.max(0, this.manualOrbitCooldown - dt);
    }
    if (this.cameraCueTimer > 0) {
      this.cameraCueTimer = Math.max(0, this.cameraCueTimer - dt);
      animating = true;
    }

    // 1. Step 3D Physical Tumbling Dice
    const diceActive = this.stepDice(dt, snapshot.reducedMotion, vfx);
    if (diceActive) animating = true;

    // 2. Step Corner-Following Parabolic Hopping Tokens
    const tokensActive = this.stepTokens(dt, snapshot.reducedMotion, vfx);
    if (tokensActive) animating = true;

    // 3. Smart Auto Follow-Cam target synthesis (pauses seamlessly during manual orbit!)
    if (
      snapshot.followCamera &&
      !snapshot.reducedMotion &&
      this.manualOrbitCooldown <= 0
    ) {
      if (diceActive || snapshot.isRollingDice) {
        this.targetFocusX = 0;
        this.targetFocusZ = DEFAULT_FOCUS_Z * 0.5;
        this.targetDistance = DEFAULT_CAM_DIST - 2.4;
      } else if (
        snapshot.cardSpotlight &&
        (snapshot.cardSpotlight.stage === 'glow' ||
          snapshot.cardSpotlight.stage === 'roulette')
      ) {
        const spotRect = getTileWorldRect(snapshot.cardSpotlight.tileIndex);
        const deckPos =
          snapshot.cardSpotlight.deck === 'chance'
            ? CHANCE_DECK_POS
            : CHEST_DECK_POS;
        this.targetFocusX = (spotRect.centerX * 0.45 + deckPos[0] * 0.55) * 0.5;
        this.targetFocusZ =
          DEFAULT_FOCUS_Z + (spotRect.centerZ * 0.45 + deckPos[2] * 0.55) * 0.5;
        this.targetDistance = DEFAULT_CAM_DIST - 2.0;
      } else if (this.cameraCueTimer > 0) {
        this.targetFocusX = this.cameraCueTarget[0] * 0.65;
        this.targetFocusZ = DEFAULT_FOCUS_Z + this.cameraCueTarget[1] * 0.65;
        this.targetDistance = Math.max(
          MIN_CAM_DIST,
          DEFAULT_CAM_DIST + this.cameraCueZoom,
        );
      } else if (snapshot.activePlayerId) {
        const activeToken = this.tokens.get(snapshot.activePlayerId);
        if (activeToken) {
          const isHopping = activeToken.queue.length > 0;
          const blend = isHopping ? 0.22 : 0.05;
          this.targetFocusX = activeToken.x * blend;
          this.targetFocusZ = DEFAULT_FOCUS_Z + activeToken.z * blend;
          this.targetDistance = isHopping
            ? DEFAULT_CAM_DIST - 1.4
            : DEFAULT_CAM_DIST;
        }
      }
    }

    // 4. Spring-damped camera smoothing
    const camSpring = snapshot.reducedMotion ? 1 : 1 - Math.exp(-8.5 * dt);
    const dYaw = this.targetYaw - this.yaw;
    const dPitch = this.targetPitch - this.pitch;
    const dDist = this.targetDistance - this.distance;
    const dFx = this.targetFocusX - this.focusX;
    const dFy = this.targetFocusY - this.focusY;
    const dFz = this.targetFocusZ - this.focusZ;

    if (
      Math.abs(dYaw) > 0.0008 ||
      Math.abs(dPitch) > 0.0008 ||
      Math.abs(dDist) > 0.004 ||
      Math.abs(dFx) > 0.004 ||
      Math.abs(dFz) > 0.004
    ) {
      this.yaw += dYaw * camSpring;
      this.pitch += dPitch * camSpring;
      this.distance += dDist * camSpring;
      this.focusX += dFx * camSpring;
      this.focusY += dFy * camSpring;
      this.focusZ += dFz * camSpring;
      animating = true;
    } else {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
      this.distance = this.targetDistance;
      this.focusX = this.targetFocusX;
      this.focusY = this.targetFocusY;
      this.focusZ = this.targetFocusZ;
    }

    this.updateCameraMatrices();
    return animating;
  }

  private stepDice(
    dt: number,
    reducedMotion: boolean,
    vfx: Board3DVfxController,
  ): boolean {
    if (reducedMotion) return false;

    const floorY = DIE_HALF_SIZE + 0.005;
    const maxR = 1.15;
    const mult = this.diceSpeedMult;
    const physDt = dt / mult;
    let active = false;

    if (this.diceRollTimer > 0) {
      this.diceRollTimer = Math.max(0, this.diceRollTimer - dt);
      active = true;
    }

    for (let i = 0; i < 2; i += 1) {
      const d = this.dice[i];
      if (d.settled) continue;
      active = true;

      // Gravity & vertical floor rebound (scaled cleanly by gameSpeed)
      d.vy -= 23.0 * physDt;
      d.x += d.vx * physDt;
      d.y += d.vy * physDt;
      d.z += d.vz * physDt;

      if (d.y <= floorY) {
        d.y = floorY;
        if (Math.abs(d.vy) > 1.2 && d.bounces < 3) {
          d.vy = -d.vy * 0.44;
          d.vx *= 0.66;
          d.vz *= 0.66;
          d.vrx *= 0.58;
          d.vry *= 0.58;
          d.vrz *= 0.58;
          d.bounces += 1;
        } else {
          d.vy = 0;
          d.vx *= Math.exp(-10.5 * physDt);
          d.vz *= Math.exp(-10.5 * physDt);
        }
      }

      // Soft brass bezel circular tray containment
      const rad = Math.hypot(d.x, d.z);
      if (rad > maxR) {
        const nx = d.x / rad;
        const nz = d.z / rad;
        d.x = nx * maxR;
        d.z = nz * maxR;
        const vn = d.vx * nx + d.vz * nz;
        if (vn > 0) {
          d.vx -= 1.55 * vn * nx;
          d.vz -= 1.55 * vn * nz;
        }
      }

      // Spin in mid-air or spring deterministically onto the exact rolled face
      if (this.diceRollTimer > 0.42 * mult || d.y > floorY + 0.08) {
        d.rx += d.vrx * physDt;
        d.ry += d.vry * physDt;
        d.rz += d.vrz * physDt;
      } else {
        const s = 1 - Math.exp(-15.5 * physDt);
        const nrX = nearestAngle(d.rx, d.targetRx);
        const nrY = nearestAngle(d.ry, d.targetRy);
        const nrZ = nearestAngle(d.rz, d.targetRz);
        d.rx += (nrX - d.rx) * s;
        d.ry += (nrY - d.ry) * s;
        d.rz += (nrZ - d.rz) * s;

        if (
          this.diceRollTimer <= 0 &&
          Math.abs(nrX - d.rx) < 0.018 &&
          Math.abs(nrZ - d.rz) < 0.018 &&
          Math.hypot(d.vx, d.vz) < 0.12
        ) {
          d.rx = d.targetRx;
          d.ry = d.targetRy;
          d.rz = d.targetRz;
          d.vx = 0;
          d.vy = 0;
          d.vz = 0;
          d.y = floorY;
          d.settled = true;
        }
      }
    }

    // Micro die-to-die elastic clack collision impulse so dice never clip!
    const a = this.dice[0];
    const b = this.dice[1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    const minSep = DIE_HALF_SIZE * 2.55;
    if (dist > 1e-4 && dist < minSep) {
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = (minSep - dist) * 0.5;
      a.x -= nx * overlap;
      a.z -= nz * overlap;
      b.x += nx * overlap;
      b.z += nz * overlap;
      if (!a.settled || !b.settled) {
        a.vx -= nx * 0.65;
        a.vz -= nz * 0.65;
        b.vx += nx * 0.65;
        b.vz += nz * 0.65;
      }
    }

    if (!this.diceLandingFired && a.settled && b.settled) {
      this.diceLandingFired = true;
      vfx.triggerDiceLanding(a.value === b.value, a.value, b.value);
    }

    return active;
  }

  private stepTokens(
    dt: number,
    reducedMotion: boolean,
    vfx: Board3DVfxController,
  ): boolean {
    if (reducedMotion) return false;
    let active = false;

    this.tokens.forEach((tok) => {
      if (tok.queue.length > 0) {
        active = true;
        const step = tok.queue[0];
        tok.stepElapsed += dt;
        const rawT = Math.min(1, tok.stepElapsed / step.durationSec);
        const easeT = 1 - (1 - rawT) * (1 - rawT);
        tok.x = step.fromX + (step.toX - step.fromX) * easeT;
        tok.z = step.fromZ + (step.toZ - step.fromZ) * easeT;
        const arc = Math.sin(rawT * Math.PI);
        tok.y = arc * (step.isJailArc ? 1.18 : 0.74);
        tok.scaleXZ = 1 - arc * 0.09;
        tok.scaleY = 1 + arc * 0.18;

        if (rawT >= 1) {
          if (step.stepIndex >= 0 && !step.isJailArc) {
            playMonopolySfx('token_step', { stepIndex: step.stepIndex });
          }
          tok.queue.shift();
          tok.stepElapsed = 0;
          tok.y = 0;
          tok.landSquash = 1.0;
          vfx.spawnHopDust(tok.x, tok.z);
        }
      } else if (tok.landSquash > 0.01) {
        active = true;
        tok.landSquash = Math.max(0, tok.landSquash - dt * 5.2);
        const bounce =
          Math.sin(tok.landSquash * Math.PI * 1.5) * tok.landSquash;
        tok.scaleXZ = 1 + bounce * 0.22;
        tok.scaleY = 1 - bounce * 0.24;
      } else {
        tok.scaleXZ = 1;
        tok.scaleY = 1;
        tok.y = 0;
      }
    });

    return active;
  }

  updateCameraMatrices(): void {
    const aspect = this.viewportW / Math.max(this.viewportH, 1);
    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    this.camPos[0] = this.focusX + this.distance * cosPitch * sinYaw;
    this.camPos[1] = this.focusY + this.distance * sinPitch;
    this.camPos[2] = this.focusZ + this.distance * cosPitch * cosYaw;

    const target: Vec3 = [this.focusX, this.focusY, this.focusZ];
    mat4Perspective(this.projMat, (40 * Math.PI) / 180, aspect, 0.35, 65.0);
    mat4LookAt(this.viewMat, this.camPos, target, [0, 1, 0]);
    mat4Multiply(this.viewProjMat, this.projMat, this.viewMat);
    mat4Invert(this.invViewProjMat, this.viewProjMat);

    // Extract camera right & upright billboard axes from view matrix
    this.camRight[0] = this.viewMat[0];
    this.camRight[1] = this.viewMat[4];
    this.camRight[2] = this.viewMat[8];

    // Keep token figurines proudly upright with slight tilt toward camera
    this.camUp[0] = this.viewMat[1] * 0.32;
    this.camUp[1] = 0.94 + this.viewMat[5] * 0.06;
    this.camUp[2] = this.viewMat[9] * 0.32;
  }

  pickAt(localX: number, localY: number): PickResult {
    const ray = buildScreenRay(
      localX,
      localY,
      this.viewportW,
      this.viewportH,
      this.invViewProjMat,
    );
    // Intersect ray with tabletop plane y = 0.01
    if (Math.abs(ray.dir[1]) < 1e-5) return null;
    const t = (0.01 - ray.origin[1]) / ray.dir[1];
    if (t <= 0) return null;
    const hitX = ray.origin[0] + ray.dir[0] * t;
    const hitZ = ray.origin[2] + ray.dir[2] * t;
    return pickBoardXZ(hitX, hitZ);
  }

  projectToScreen(worldPos: Vec3) {
    return projectWorldToScreen(
      worldPos,
      this.viewProjMat,
      this.viewportW,
      this.viewportH,
    );
  }
}
