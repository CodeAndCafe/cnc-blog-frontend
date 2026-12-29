import { canUseItem } from '@/lib/minigame/gunny/items';
import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import {
  getActorHitbox,
  solveBallisticShot,
} from '@/lib/minigame/gunny/physics';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyAction,
  GunnyActorState,
  GunnyBotDifficulty,
  GunnyGameState,
  ItemId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

export interface BotTurnPlan {
  actions: GunnyAction[];
}

function chooseTarget(
  state: GunnyGameState,
  bot: GunnyActorState,
  difficulty: GunnyBotDifficulty,
  rng: DeterministicRng,
): GunnyActorState | null {
  const enemies = state.actors.filter(
    (a) => a.alive && a.team !== bot.team && a.statuses.hideTurns <= 0,
  );
  const fallbackEnemies =
    enemies.length > 0
      ? enemies
      : state.actors.filter((a) => a.alive && a.team !== bot.team);
  if (fallbackEnemies.length === 0) return null;

  if (difficulty === 'easy') {
    return fallbackEnemies[rng.nextInt(0, fallbackEnemies.length - 1)];
  }

  // Prioritize charging Mathias boss!
  const chargingBoss = fallbackEnemies.find(
    (e) => e.bossRageState === 'charging',
  );
  if (chargingBoss) return chargingBoss;

  // Medium/Hard execute low-HP targets (< 28% HP) or close kamikaze bomblings
  const bomblingThreat = fallbackEnemies.find(
    (e) => e.minionKind === 'bombling' && Math.abs(e.x - bot.x) < 340,
  );
  if (bomblingThreat) return bomblingThreat;

  const lowHp = fallbackEnemies
    .filter((e) => e.hp / Math.max(1, e.maxHp) < 0.28)
    .sort((a, b) => a.hp - b.hp)[0];
  if (lowHp) return lowHp;

  // Otherwise pick closest living enemy (or Boss in boss_raid)
  const boss = fallbackEnemies.find((e) => e.playerType === 'boss');
  if (boss && difficulty === 'hard') return boss;

  return [...fallbackEnemies].sort(
    (a, b) => Math.abs(a.x - bot.x) - Math.abs(b.x - bot.x),
  )[0];
}

function isTrappedInDeepCrater(
  terrain: GunnyTerrain,
  bot: GunnyActorState,
): boolean {
  const left = terrain.stepWalk(bot.x, bot.y, -1);
  const right = terrain.stepWalk(bot.x, bot.y, 1);
  return !left.moved && !right.moved;
}

export function planBotTurn(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  bot: GunnyActorState,
  rng: DeterministicRng,
): BotTurnPlan {
  const difficulty: GunnyBotDifficulty = bot.botDifficulty ?? 'medium';
  const weapon = GUNNY_WEAPONS[bot.weaponId];
  const actions: GunnyAction[] = [];

  const target = chooseTarget(state, bot, difficulty, rng);
  if (!target) {
    return { actions: [{ type: 'skip', turnSecondsUsed: 2 }] };
  }

  // 1. Defensive Heal when HP < 42% (Medium/Hard) or < 30% (Easy)
  const hpRatio = bot.hp / Math.max(1, bot.maxHp);
  const healThreshold = difficulty === 'easy' ? 0.3 : 0.44;
  let remainingEnergy = bot.energy;
  const tryQueueItem = (itemId: ItemId): boolean => {
    const check = canUseItem({ ...bot, energy: remainingEnergy }, itemId);
    if (!check.ok) return false;
    actions.push({ type: 'use_item', itemId });
    const costMap: Record<ItemId, number> = {
      add_two: 110,
      add_one: 65,
      triple: 110,
      dmg_50: 85,
      dmg_40: 80,
      dmg_30: 70,
      dmg_20: 55,
      dmg_10: 50,
      fly: 0,
      frost: 80,
      heal: 85,
      hide: 75,
      guide: 80,
      pierce: 75,
      no_hole: 65,
      vane: 45,
    };
    remainingEnergy = Math.max(0, remainingEnergy - costMap[itemId]);
    return true;
  };

  if (hpRatio < healThreshold) {
    tryQueueItem('heal');
  }

  // 2. Hard Bot escapes deep craters via Paper Airplane Fly!
  if (
    difficulty === 'hard' &&
    isTrappedInDeepCrater(terrain, bot) &&
    canUseItem(bot, 'fly').ok
  ) {
    const safeX = bot.x < 800 ? 340 : 1240;
    const safeY = terrain.findGroundY(safeX, 120) ?? 480;
    const flySol = solveBallisticShot({
      shooter: bot,
      targetX: safeX,
      targetY: safeY - 12,
      minAngle: weapon.minAngle,
      maxAngle: weapon.maxAngle,
      mapId: state.mapId,
      wind: state.wind,
      windCompensation: 1.0,
      ball: { weight: 0.85, wind: 0.85, drag: 0.9, mass: 0.9 },
      terrain,
      actors: state.actors,
      crystalWalls: state.crystalWalls,
      preferHighArc: true,
      ignoreEntities: true,
    });
    actions.push({ type: 'use_item', itemId: 'fly' });
    actions.push({
      type: 'fire',
      angle: flySol.angle,
      power: flySol.power,
      facing: flySol.facing,
      turnSecondsUsed: 4,
    });
    return { actions };
  }

  // 3. Interrupt Mathias Rage Charge with Frost or High Burst!
  if (
    target.bossRageState === 'charging' &&
    difficulty !== 'easy' &&
    canUseItem({ ...bot, energy: remainingEnergy }, 'frost').ok
  ) {
    const box = getActorHitbox(target);
    const frostSol = solveBallisticShot({
      shooter: bot,
      targetX: box.centerX,
      targetY: box.centerY,
      minAngle: weapon.minAngle,
      maxAngle: weapon.maxAngle,
      mapId: state.mapId,
      wind: state.wind,
      windCompensation: difficulty === 'hard' ? 1.0 : 0.88,
      ball: { weight: 1.0, wind: 1.0, drag: 1.0, mass: 1.0 },
      terrain,
      actors: state.actors,
      crystalWalls: state.crystalWalls,
    });
    actions.push({ type: 'use_item', itemId: 'frost' });
    actions.push({
      type: 'fire',
      angle: frostSol.angle,
      power: frostSol.power,
      facing: frostSol.facing,
      turnSecondsUsed: 4,
    });
    return { actions };
  }

  // 4. Optional small tactical positioning step
  if (remainingEnergy >= 130 && Math.abs(target.x - bot.x) > 320) {
    const stepDir: -1 | 1 =
      bot.x < 180 ? 1 : bot.x > 1420 ? -1 : target.x > bot.x ? 1 : -1;
    const steps = difficulty === 'hard' ? 10 : 6;
    actions.push({ type: 'move', direction: stepDir, steps });
    remainingEnergy = Math.max(0, remainingEnergy - steps * 2);
  }

  // 5. Decide Offensive Combo vs Burying Combo vs POW!
  const targetFloorDepth = terrain.measureFloorThickness(target.x, target.y);
  const canBuryTarget =
    difficulty === 'hard' &&
    target.playerType !== 'boss' &&
    targetFloorDepth > 0 &&
    targetFloorDepth <= 95 &&
    target.statuses.noHoleTurns <= 0;

  let usingPow = false;
  if (bot.dander >= GUNNY_WORLD.MAX_DANDER && difficulty !== 'easy') {
    actions.push({ type: 'toggle_pow' });
    usingPow = true;
  }

  if (canBuryTarget && !usingPow) {
    tryQueueItem('triple');
    if (remainingEnergy >= 110) tryQueueItem('add_two');
    else if (remainingEnergy >= 65) tryQueueItem('add_one');
  } else if (difficulty === 'hard') {
    if (remainingEnergy >= 110) tryQueueItem('add_two');
    else if (remainingEnergy >= 65) tryQueueItem('add_one');
    if (target.baseGuard >= 110 && remainingEnergy >= 75) {
      tryQueueItem('pierce');
    } else if (remainingEnergy >= 85) {
      tryQueueItem('dmg_50');
    } else if (remainingEnergy >= 70) {
      tryQueueItem('dmg_30');
    }
  } else if (difficulty === 'medium') {
    if (remainingEnergy >= 65 && rng.nextFloat() < 0.7) {
      tryQueueItem('add_one');
    }
    if (remainingEnergy >= 70 && rng.nextFloat() < 0.65) {
      tryQueueItem('dmg_30');
    } else if (remainingEnergy >= 50 && rng.nextFloat() < 0.5) {
      tryQueueItem('dmg_10');
    }
  } else {
    // Easy bot occasionally uses +10%
    if (remainingEnergy >= 50 && rng.nextFloat() < 0.35) {
      tryQueueItem('dmg_10');
    }
  }

  // 6. Ballistic solve with difficulty-tiered wind compensation & scatter
  const windComp =
    difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.85 : 0.45;
  const scatterPx =
    difficulty === 'hard' ? 6 : difficulty === 'medium' ? 22 : 55;

  const box = getActorHitbox(target);
  const aimPointX =
    target.bossRageState === 'charging' && target.bossWeakPointRect
      ? target.bossWeakPointRect.x + target.bossWeakPointRect.width / 2
      : box.centerX;
  const aimPointY =
    target.bossRageState === 'charging' && target.bossWeakPointRect
      ? target.bossWeakPointRect.y + target.bossWeakPointRect.height / 2
      : canBuryTarget
        ? target.y - 4
        : box.centerY;

  const jitterX = (rng.nextFloat() * 2 - 1) * scatterPx;
  const jitterY = (rng.nextFloat() * 2 - 1) * (scatterPx * 0.35);

  const preferHighArc =
    difficulty !== 'easy' &&
    state.crystalWalls.some(
      (w) =>
        w.hp > 0 &&
        ((bot.x < w.x && w.x < target.x) || (target.x < w.x && w.x < bot.x)),
    );

  const sol = solveBallisticShot({
    shooter: bot,
    targetX: aimPointX + jitterX,
    targetY: aimPointY + jitterY,
    minAngle: weapon.minAngle,
    maxAngle: weapon.maxAngle,
    mapId: state.mapId,
    wind: state.wind,
    windCompensation: windComp,
    ball: {
      weight: weapon.weight,
      wind: weapon.wind,
      drag: weapon.drag,
      mass: weapon.mass,
    },
    terrain,
    actors: state.actors,
    crystalWalls: state.crystalWalls,
    preferHighArc,
  });

  actions.push({
    type: 'fire',
    angle: sol.angle,
    power: sol.power,
    facing: sol.facing,
    turnSecondsUsed: difficulty === 'hard' ? 4 : 5,
  });

  return { actions };
}
