import { GUNNY_BOSSES, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyActorState,
  GunnyCrystalWall,
  MapId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

export interface DeterministicRng {
  state: number;
  nextFloat: () => number;
  nextInt: (min: number, maxInclusive: number) => number;
}

export function createGunnyRng(seed: number): DeterministicRng {
  let s = seed >>> 0 || 0x9e3779b9;
  const rng: DeterministicRng = {
    get state() {
      return s >>> 0;
    },
    set state(val: number) {
      s = val >>> 0 || 0x9e3779b9;
    },
    nextFloat(): number {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    nextInt(min: number, maxInclusive: number): number {
      if (maxInclusive <= min) return min;
      const span = maxInclusive - min + 1;
      return min + Math.floor(rng.nextFloat() * span);
    },
  };
  return rng;
}

export function computeLaunchSpeed(power: number): number {
  const clamped = Math.max(0, Math.min(100, power));
  return 120 + clamped * 11.5;
}

export function computeWorldAngleDeg(angleDeg: number, facing: -1 | 1): number {
  return facing === 1 ? -angleDeg : -(180 - angleDeg);
}

export interface BallPhysicsParams {
  weight: number;
  wind: number;
  drag: number;
  mass: number;
}

export interface ActorHitbox {
  left: number;
  right: number;
  top: number;
  bottom: number;
  centerX: number;
  centerY: number;
}

export function getActorHitbox(actor: GunnyActorState): ActorHitbox {
  if (actor.playerType === 'boss' && actor.bossId) {
    const spec = GUNNY_BOSSES[actor.bossId];
    const hw = spec.hitboxHalfW;
    const hh = spec.hitboxHeight;
    return {
      left: actor.x - hw,
      right: actor.x + hw,
      top: actor.y - hh,
      bottom: actor.y,
      centerX: actor.x,
      centerY: actor.y - hh * 0.5,
    };
  }
  if (actor.playerType === 'minion') {
    return {
      left: actor.x - 18,
      right: actor.x + 18,
      top: actor.y - 34,
      bottom: actor.y,
      centerX: actor.x,
      centerY: actor.y - 17,
    };
  }
  return {
    left: actor.x - 18,
    right: actor.x + 18,
    top: actor.y - 38,
    bottom: actor.y,
    centerX: actor.x,
    centerY: actor.y - 19,
  };
}

export function getDistanceToHitbox(
  px: number,
  py: number,
  box: ActorHitbox,
): number {
  const cx = Math.max(box.left, Math.min(box.right, px));
  const cy = Math.max(box.top, Math.min(box.bottom, py));
  const dx = px - cx;
  const dy = py - cy;
  return Math.sqrt(dx * dx + dy * dy);
}

export function stepWindRandomWalk(
  windTenths: number,
  nextWindTenths: number,
  rng: DeterministicRng,
  minTenths: number = GUNNY_WORLD.WIND_MIN_TENTHS,
  maxTenths: number = GUNNY_WORLD.WIND_MAX_TENTHS,
): { windTenths: number; nextWindTenths: number; wind: number } {
  const delta = rng.nextInt(0, 10);
  let nextW = windTenths;
  let target = nextWindTenths;

  if (nextW < target) {
    nextW += delta;
    if (nextW >= target) {
      nextW = Math.min(maxTenths, nextW);
      target = rng.nextInt(minTenths, maxTenths);
    }
  } else if (nextW > target) {
    nextW -= delta;
    if (nextW <= target) {
      nextW = Math.max(minTenths, nextW);
      target = rng.nextInt(minTenths, maxTenths);
    }
  } else {
    target = rng.nextInt(minTenths, maxTenths);
    if (target > nextW) nextW = Math.min(maxTenths, nextW + delta);
    else if (target < nextW) nextW = Math.max(minTenths, nextW - delta);
  }

  nextW = Math.max(minTenths, Math.min(maxTenths, Math.round(nextW)));
  target = Math.max(minTenths, Math.min(maxTenths, Math.round(target)));
  return {
    windTenths: nextW,
    nextWindTenths: target,
    wind: nextW / 10,
  };
}

export interface ProjectileSimInput {
  startX: number;
  startY: number;
  angleDeg: number;
  facing: -1 | 1;
  power: number;
  speedMultiplier?: number;
  angleOffsetDeg?: number;
  mapId: MapId;
  wind: number;
  ball: BallPhysicsParams;
  controlBall?: boolean;
  shooterId: string;
  shooterTeam: 1 | 2;
  ignoreEntities?: boolean;
  terrain: GunnyTerrain;
  actors: readonly GunnyActorState[];
  crystalWalls: readonly GunnyCrystalWall[];
}

export interface ProjectileSimOutput {
  points: Array<{ x: number; y: number; t: number }>;
  impactX: number;
  impactY: number;
  hitType: 'terrain' | 'entity' | 'out_of_bounds' | 'wall';
  hitEntityId?: string;
  hitWeakPoint?: boolean;
  hitWallId?: string;
  guidedLock: boolean;
  flightSteps: number;
}

export function simulateProjectile(
  input: ProjectileSimInput,
): ProjectileSimOutput {
  const mapSpec = GUNNY_MAPS[input.mapId];
  const dt = GUNNY_WORLD.DT;
  const speed =
    computeLaunchSpeed(input.power) * (input.speedMultiplier ?? 1.0);
  const worldAngleDeg =
    computeWorldAngleDeg(input.angleDeg, input.facing) +
    (input.angleOffsetDeg ?? 0) * input.facing;
  const rad = (worldAngleDeg * Math.PI) / 180;

  let x = input.startX;
  let y = input.startY;
  let vx = Math.cos(rad) * speed;
  let vy = Math.sin(rad) * speed;

  const effMass = Math.max(0.25, input.ball.mass) * 10.0;
  let arf = mapSpec.dragIndex * input.ball.drag;
  let gf = mapSpec.weight * 10.0 * input.ball.weight * effMass;
  let wf = input.wind * 18.0 * input.ball.wind * effMass;
  let guidedLock = false;

  const points: Array<{ x: number; y: number; t: number }> = [
    { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, t: 0 },
  ];

  const livingTargets = input.actors.filter((a) => a.alive);

  for (let step = 1; step <= GUNNY_WORLD.MAX_SIM_STEPS; step += 1) {
    const prevX = x;
    const prevY = y;

    // Homing / Guide lock on descent
    if (input.controlBall && !guidedLock && vy > 0) {
      let bestTarget: GunnyActorState | null = null;
      let bestDist = 160;
      for (const actor of livingTargets) {
        if (actor.team === input.shooterTeam) continue;
        const box = getActorHitbox(actor);
        const dx = box.centerX - x;
        const dy = box.centerY - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= bestDist) {
          bestDist = d;
          bestTarget = actor;
        }
      }
      if (bestTarget) {
        const box = getActorHitbox(bestTarget);
        const dx = box.centerX - x;
        const dy = box.centerY - y;
        const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        vx = (dx / len) * 950;
        vy = (dy / len) * 950;
        arf = 0;
        gf = 0;
        wf = 0;
        guidedLock = true;
      }
    }

    const ax = (wf - arf * vx) / effMass;
    vx += ax * dt;
    x += vx * dt;

    const ay = (gf - arf * vy) / effMass;
    vy += ay * dt;
    y += vy * dt;

    const dist = Math.hypot(x - prevX, y - prevY);
    const subSteps = Math.max(1, Math.ceil(dist / 3));

    for (let s = 1; s <= subSteps; s += 1) {
      const frac = s / subSteps;
      const sx = prevX + (x - prevX) * frac;
      const sy = prevY + (y - prevY) * frac;

      // Out of bounds check
      if (
        sx < -120 ||
        sx > GUNNY_WORLD.WORLD_WIDTH + 120 ||
        sy > GUNNY_WORLD.WORLD_HEIGHT + 70
      ) {
        points.push({
          x: Math.round(sx * 10) / 10,
          y: Math.round(sy * 10) / 10,
          t: Math.round(step * dt * 100) / 100,
        });
        return {
          points,
          impactX: sx,
          impactY: sy,
          hitType: 'out_of_bounds',
          guidedLock,
          flightSteps: step,
        };
      }

      // Check destructible Crystal Walls
      for (const wall of input.crystalWalls) {
        if (wall.hp <= 0) continue;
        if (
          sx >= wall.x - wall.width / 2 - 3 &&
          sx <= wall.x + wall.width / 2 + 3 &&
          sy >= wall.y - wall.height &&
          sy <= wall.y
        ) {
          points.push({
            x: Math.round(sx * 10) / 10,
            y: Math.round(sy * 10) / 10,
            t: Math.round(step * dt * 100) / 100,
          });
          return {
            points,
            impactX: sx,
            impactY: sy,
            hitType: 'wall',
            hitWallId: wall.id,
            guidedLock,
            flightSteps: step,
          };
        }
      }

      // Check entities (ignore shooter during first 4 steps = 0.16s muzzle clearance)
      if (!input.ignoreEntities) {
        for (const actor of livingTargets) {
          if (actor.id === input.shooterId && step < 4) continue;
          // Check Mathias exposed glowing weak-point first!
          if (
            actor.bossRageState === 'charging' &&
            actor.bossWeakPointRect &&
            actor.team !== input.shooterTeam
          ) {
            const wp = actor.bossWeakPointRect;
            if (
              sx >= wp.x - 6 &&
              sx <= wp.x + wp.width + 6 &&
              sy >= wp.y - 6 &&
              sy <= wp.y + wp.height + 6
            ) {
              points.push({
                x: Math.round(sx * 10) / 10,
                y: Math.round(sy * 10) / 10,
                t: Math.round(step * dt * 100) / 100,
              });
              return {
                points,
                impactX: sx,
                impactY: sy,
                hitType: 'entity',
                hitEntityId: actor.id,
                hitWeakPoint: true,
                guidedLock,
                flightSteps: step,
              };
            }
          }

          const box = getActorHitbox(actor);
          if (
            sx >= box.left - 3 &&
            sx <= box.right + 3 &&
            sy >= box.top - 3 &&
            sy <= box.bottom + 3
          ) {
            points.push({
              x: Math.round(sx * 10) / 10,
              y: Math.round(sy * 10) / 10,
              t: Math.round(step * dt * 100) / 100,
            });
            return {
              points,
              impactX: sx,
              impactY: sy,
              hitType: 'entity',
              hitEntityId: actor.id,
              guidedLock,
              flightSteps: step,
            };
          }
        }
      }

      // Check terrain 6x6 quick rect
      if (sy >= 0 && input.terrain.isRectSolidQuick(sx, sy, 3, 3)) {
        points.push({
          x: Math.round(sx * 10) / 10,
          y: Math.round(sy * 10) / 10,
          t: Math.round(step * dt * 100) / 100,
        });
        return {
          points,
          impactX: sx,
          impactY: sy,
          hitType: 'terrain',
          guidedLock,
          flightSteps: step,
        };
      }
    }

    points.push({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      t: Math.round(step * dt * 100) / 100,
    });
  }

  return {
    points,
    impactX: x,
    impactY: y,
    hitType: 'out_of_bounds',
    guidedLock,
    flightSteps: GUNNY_WORLD.MAX_SIM_STEPS,
  };
}

export interface BallisticSolution {
  angle: number;
  power: number;
  facing: -1 | 1;
  errorPx: number;
  clearedObstacle: boolean;
}

/**
 * Exact discrete forward-sim ballistic solver used by Bot AI and Bosses.
 * Evaluates candidate angles (including high-angle cliff-clearing lobs) against
 * live destructible terrain and wind, refining power via binary/golden search.
 */
export function solveBallisticShot(params: {
  shooter: GunnyActorState;
  targetX: number;
  targetY: number;
  minAngle: number;
  maxAngle: number;
  mapId: MapId;
  wind: number;
  windCompensation?: number;
  ball: BallPhysicsParams;
  terrain: GunnyTerrain;
  actors: readonly GunnyActorState[];
  crystalWalls: readonly GunnyCrystalWall[];
  preferHighArc?: boolean;
  ignoreEntities?: boolean;
}): BallisticSolution {
  const facing: -1 | 1 = params.targetX >= params.shooter.x ? 1 : -1;
  const startX = params.shooter.x + facing * 18;
  const startY = params.shooter.y - 24;
  const effectiveWind = params.wind * (params.windCompensation ?? 1.0);

  const minA = Math.max(10, params.minAngle);
  const maxA = Math.min(80, params.maxAngle);
  const candidateAngles: number[] = [];

  if (params.preferHighArc) {
    for (let a = maxA; a >= minA; a -= 7) {
      candidateAngles.push(a);
    }
  } else {
    const preferred = [45, 55, 35, 65, 28, 72, 20];
    for (const a of preferred) {
      if (a >= minA && a <= maxA) candidateAngles.push(a);
    }
    if (candidateAngles.length === 0) {
      candidateAngles.push(Math.round((minA + maxA) / 2));
    }
  }

  let best: BallisticSolution = {
    angle: candidateAngles[0] ?? 45,
    power: 55,
    facing,
    errorPx: 99999,
    clearedObstacle: false,
  };

  for (const angle of candidateAngles) {
    // Coarse sweep power 18..98 step 8, then fine refine +-8 step 1
    let localBestPower = 50;
    let localBestErr = 99999;

    for (let p = 16; p <= 98; p += 8) {
      const sim = simulateProjectile({
        startX,
        startY,
        angleDeg: angle,
        facing,
        power: p,
        mapId: params.mapId,
        wind: effectiveWind,
        ball: params.ball,
        shooterId: params.shooter.id,
        shooterTeam: params.shooter.team,
        ignoreEntities: params.ignoreEntities,
        terrain: params.terrain,
        actors: params.actors,
        crystalWalls: params.crystalWalls,
      });
      const err = Math.hypot(
        sim.impactX - params.targetX,
        sim.impactY - params.targetY,
      );
      if (err < localBestErr) {
        localBestErr = err;
        localBestPower = p;
      }
    }

    const lowP = Math.max(8, localBestPower - 8);
    const highP = Math.min(100, localBestPower + 8);
    for (let p = lowP; p <= highP; p += 1) {
      const sim = simulateProjectile({
        startX,
        startY,
        angleDeg: angle,
        facing,
        power: p,
        mapId: params.mapId,
        wind: effectiveWind,
        ball: params.ball,
        shooterId: params.shooter.id,
        shooterTeam: params.shooter.team,
        ignoreEntities: params.ignoreEntities,
        terrain: params.terrain,
        actors: params.actors,
        crystalWalls: params.crystalWalls,
      });
      const err = Math.hypot(
        sim.impactX - params.targetX,
        sim.impactY - params.targetY,
      );
      if (err < localBestErr) {
        localBestErr = err;
        localBestPower = p;
      }
    }

    if (localBestErr < best.errorPx) {
      best = {
        angle,
        power: localBestPower,
        facing,
        errorPx: localBestErr,
        clearedObstacle: localBestErr < 55,
      };
      if (localBestErr < 14) break;
    }
  }

  return best;
}
