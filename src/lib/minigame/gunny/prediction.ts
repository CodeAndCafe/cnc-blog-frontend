import {
  type BallPhysicsParams,
  simulateProjectile,
} from '@/lib/minigame/gunny/physics';
import {
  type GunnyTerrain,
  buildMapTerrain,
} from '@/lib/minigame/gunny/terrain';
import type {
  CraterRecord,
  GunnyActorState,
  GunnyGameState,
  GunnyProjectileReplay,
  GunnyShotReplay,
  MapId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

/** Steps the server accepts in a single move action. */
export const MAX_STEPS_PER_MOVE = 40;
const ENERGY_PER_STEP = 2;

export interface GunnyWalkPose {
  x: number;
  y: number;
  facing: -1 | 1;
  energy: number;
  /** Walked off a ledge with nothing below: the server ends the turn. */
  fell: boolean;
}

export function poseOf(actor: GunnyActorState): GunnyWalkPose {
  return {
    x: actor.x,
    y: actor.y,
    facing: actor.facing,
    energy: actor.energy,
    fell: false,
  };
}

/** One 2px step with the same terrain and energy rules as the server. */
export function walkOneStep(
  terrain: GunnyTerrain,
  pose: GunnyWalkPose,
  direction: -1 | 1,
): { pose: GunnyWalkPose; moved: boolean } {
  const turned: GunnyWalkPose =
    pose.facing === direction ? pose : { ...pose, facing: direction };
  if (pose.fell || pose.energy < ENERGY_PER_STEP) {
    return { pose: turned, moved: false };
  }
  const step = terrain.stepWalk(pose.x, pose.y, direction);
  if (!step.moved) return { pose: turned, moved: false };
  return {
    pose: {
      x: step.x,
      y: step.y,
      facing: direction,
      energy: pose.energy - ENERGY_PER_STEP,
      fell: step.fellIntoAbyss,
    },
    moved: true,
  };
}

export function walkSteps(
  terrain: GunnyTerrain,
  from: GunnyWalkPose,
  direction: -1 | 1,
  steps: number,
): GunnyWalkPose {
  let pose: GunnyWalkPose = { ...from, facing: direction };
  for (let i = 0; i < steps; i += 1) {
    const next = walkOneStep(terrain, pose, direction);
    if (!next.moved) break;
    pose = next.pose;
  }
  return pose;
}

/** Terrain for a crater list, extended in place while the list only grows. */
export class GunnyTerrainTracker {
  private mapId: MapId | null = null;
  private applied: CraterRecord[] = [];
  private terrain: GunnyTerrain | null = null;
  private lastCraters: readonly CraterRecord[] | null = null;

  public get(mapId: MapId, craters: readonly CraterRecord[]): GunnyTerrain {
    if (this.terrain && this.mapId === mapId && this.lastCraters === craters) {
      return this.terrain;
    }
    this.lastCraters = craters;
    const extendsApplied =
      this.terrain !== null &&
      this.mapId === mapId &&
      this.applied.length <= craters.length &&
      this.applied.every(
        (c, i) =>
          c.x === craters[i].x &&
          c.y === craters[i].y &&
          c.radius === craters[i].radius,
      );
    if (!extendsApplied || !this.terrain) {
      this.terrain = buildMapTerrain(mapId, craters);
      this.mapId = mapId;
    } else {
      this.terrain.applyCraters(craters.slice(this.applied.length));
    }
    this.applied = craters.map((c) => ({ ...c }));
    return this.terrain;
  }
}

// Launch parameters of the Go engine, which decides online matches. They
// differ slightly from the offline TypeScript engine.
const SERVER_FLY_BALL: BallPhysicsParams = {
  weight: 0.9,
  wind: 1.0,
  drag: 0.95,
  mass: 1.0,
};
const SERVER_SALVO_GAP_MS = 420;
const SERVER_SPREAD_GAP_MS = 95;

function serverSpread(
  ballCount: number,
): ReadonlyArray<{ speed: number; angle: number }> {
  if (ballCount === 3) {
    return [
      { speed: 1.0, angle: 0 },
      { speed: 0.9, angle: -5 },
      { speed: 1.1, angle: 5 },
    ];
  }
  if (ballCount === 2) {
    return [
      { speed: 1.0, angle: 0 },
      { speed: 0.94, angle: 4 },
    ];
  }
  return [{ speed: 1.0, angle: 0 }];
}

/**
 * The flight the server is about to compute, so the shell can leave the barrel
 * on release instead of one round trip later. Damage is random and is never
 * guessed: hits stay empty until the real replay takes over.
 */
export function predictServerShot(
  state: GunnyGameState,
  shooter: GunnyActorState,
  shot: { angle: number; power: number; facing: -1 | 1 },
  terrain: GunnyTerrain,
): GunnyShotReplay {
  const weapon = GUNNY_WEAPONS[shooter.weaponId];
  const buffs = shooter.turnBuffs;
  const isFly = buffs.ballMode === 'fly';
  const isFrost = buffs.ballMode === 'frost';
  const isPow =
    shooter.powActive &&
    !isFly &&
    !isFrost &&
    shooter.dander >= GUNNY_WORLD.MAX_DANDER;

  const salvos = isFly || isFrost ? 1 : buffs.shootCount;
  const spread = serverSpread(
    isFly || isFrost ? 1 : isPow ? weapon.powBalls : buffs.ballCount,
  );
  const craterRadius =
    isFly || isFrost ? 0 : isPow ? weapon.powCraterRadius : weapon.craterRadius;
  const ballStyle: GunnyProjectileReplay['ballStyle'] = isFly
    ? 'fly'
    : isFrost
      ? 'frost'
      : isPow
        ? 'pow'
        : 'normal';

  // Later shells of a volley fly through the holes made by earlier ones.
  const total = salvos * spread.length;
  const field = total > 1 && craterRadius > 0 ? terrain.clone() : terrain;
  const projectiles: GunnyProjectileReplay[] = [];

  for (let salvo = 0; salvo < salvos; salvo += 1) {
    for (let b = 0; b < spread.length; b += 1) {
      const sim = simulateProjectile({
        startX: shooter.x + shot.facing * 18,
        startY: shooter.y - 24,
        angleDeg: shot.angle,
        facing: shot.facing,
        power: shot.power,
        speedMultiplier: spread[b].speed,
        angleOffsetDeg: spread[b].angle,
        mapId: state.mapId,
        wind: state.windTenths / 10,
        ball: isFly ? SERVER_FLY_BALL : weapon,
        controlBall: buffs.controlBall && !isFly,
        shooterId: shooter.id,
        shooterTeam: shooter.team,
        ignoreEntities: isFly,
        roundTerrainProbe: true,
        terrain: field,
        actors: state.actors,
        crystalWalls: state.crystalWalls,
      });
      if (
        field !== terrain &&
        (sim.hitType === 'terrain' || sim.hitType === 'entity')
      ) {
        field.digCrater(
          Math.round(sim.impactX),
          Math.round(sim.impactY),
          craterRadius,
        );
      }
      projectiles.push({
        index: projectiles.length,
        delayMs: salvo * SERVER_SALVO_GAP_MS + b * SERVER_SPREAD_GAP_MS,
        ballStyle,
        guidedLock: sim.guidedLock,
        points: sim.points,
        impact: {
          x: Math.round(sim.impactX * 10) / 10,
          y: Math.round(sim.impactY * 10) / 10,
          hitType: sim.hitType,
          craterRadius: 0,
          dug: false,
          hits: [],
        },
      });
    }
  }

  return {
    seq: (state.lastShotReplay?.seq ?? 0) + 1,
    shooterId: shooter.id,
    shooterName: shooter.displayName,
    weaponId: shooter.weaponId,
    usedItems: [...buffs.usedItems],
    isPow,
    isFly,
    isFrost,
    angle: shot.angle,
    power: shot.power,
    facing: shot.facing,
    windBefore: state.windTenths / 10,
    projectiles,
  };
}

/** Where the shooter stood when the first shell left the barrel. */
export function launchPositionOf(
  replay: GunnyShotReplay,
): { x: number; y: number } | null {
  const first = replay.projectiles[0]?.points[0];
  if (!first) return null;
  return { x: first.x - replay.facing * 18, y: first.y + 24 };
}
