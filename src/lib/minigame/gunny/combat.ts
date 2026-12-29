import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import { getActorHitbox, getDistanceToHitbox } from '@/lib/minigame/gunny/physics';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyActorState,
  GunnyBattleLogEntry,
  GunnyGameState,
  GunnyShotHit,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

export function computeBaseDelay(agility: number, attack: number): number {
  return (
    1600 -
    Math.floor((1200 * agility) / (agility + 1200)) +
    Math.floor(attack / 10)
  );
}

export function computeMaxEnergy(agility: number, fatigued: boolean): number {
  const base = 240 + Math.floor(agility / 30);
  return Math.max(80, fatigued ? base - 50 : base);
}

export function addDander(actor: GunnyActorState, delta: number): void {
  if (!actor.alive || actor.playerType === 'minion') return;
  actor.dander = Math.max(
    0,
    Math.min(GUNNY_WORLD.MAX_DANDER, Math.floor(actor.dander + delta)),
  );
}

export function pushBattleLog(
  state: GunnyGameState,
  kind: GunnyBattleLogEntry['kind'],
  text: string,
  actorId?: string,
): void {
  const seq =
    state.battleLog.length > 0
      ? state.battleLog[state.battleLog.length - 1].seq + 1
      : 1;
  state.battleLog.push({
    seq,
    turn: state.turnNumber,
    actorId,
    kind,
    text,
  });
  if (state.battleLog.length > 60) {
    state.battleLog = state.battleLog.slice(-60);
  }
}

export interface DamageComputeOptions {
  blastRadius: number;
  damagePlus: number;
  shootMinus: number;
  ignoreArmor: boolean;
  bonusCritPct?: number;
  isFrostBall?: boolean;
  isWeakPointHit?: boolean;
  applyBurn?: boolean;
  applyFrostTurns?: number;
}

export function computeBallDamage(
  attacker: GunnyActorState,
  target: GunnyActorState,
  impactX: number,
  impactY: number,
  options: DamageComputeOptions,
  rng: DeterministicRng,
): {
  inRange: boolean;
  damage: number;
  baseDamage: number;
  isCrit: boolean;
  thawed: boolean;
  froze: boolean;
  burned: boolean;
} {
  const box = getActorHitbox(target);
  const dist = options.isWeakPointHit
    ? 0
    : getDistanceToHitbox(impactX, impactY, box);

  if (dist >= options.blastRadius) {
    return {
      inRange: false,
      damage: 0,
      baseDamage: 0,
      isCrit: false,
      thawed: false,
      froze: false,
      burned: false,
    };
  }

  // Frost ball freezes target without normal explosive damage
  if (options.isFrostBall) {
    return {
      inRange: true,
      damage: 0,
      baseDamage: 0,
      isCrit: false,
      thawed: false,
      froze: true,
      burned: false,
    };
  }

  // Standard Gunny Frost rule: frozen target blocks damage and immediately thaws!
  if (target.statuses.frozenTurns > 0) {
    return {
      inRange: true,
      damage: 0,
      baseDamage: 0,
      isCrit: false,
      thawed: true,
      froze: false,
      burned: false,
    };
  }

  const armorBoost = target.statuses.armorBuffTurns > 0 ? 1.35 : 1.0;
  const targetGuard = Math.floor(target.baseGuard * armorBoost);
  const targetDef = Math.floor(target.defence * armorBoost);

  const effGuard = options.ignoreArmor
    ? 0
    : Math.max(0, targetGuard - 3 * attacker.grade);
  const dr1 = effGuard <= 0 ? 0 : (0.95 * effGuard) / (500 + effGuard);

  const effDef = options.ignoreArmor
    ? 0
    : Math.max(0, targetDef - attacker.lucky);
  const dr2 = effDef <= 0 ? 0 : (0.95 * effDef) / (600 + effDef);

  const mitigation = 1 - (dr1 + dr2 - dr1 * dr2);
  const falloff = 1 - dist / (options.blastRadius * 4);
  const weakPointMult = options.isWeakPointHit ? 1.45 : 1.0;

  const rawBase =
    attacker.baseDamage *
    (1 + attacker.attack * 0.001) *
    mitigation *
    options.damagePlus *
    options.shootMinus *
    falloff *
    weakPointMult;

  const baseDamage = Math.max(1, Math.floor(rawBase));
  const critChancePct =
    (attacker.lucky * 75) / (800 + attacker.lucky) +
    (options.bonusCritPct ?? 0);
  const isCrit =
    options.isWeakPointHit === true || rng.nextFloat() * 100 < critChancePct;
  const critBonus = isCrit
    ? Math.floor((0.5 + attacker.lucky * 0.0003) * baseDamage)
    : 0;
  let totalDmg = Math.max(1, baseDamage + critBonus);

  // Friendly / self-damage clamped to target.hp - 1 (cannot self-KO by damage)
  if (target.team === attacker.team && totalDmg >= target.hp) {
    totalDmg = Math.max(0, target.hp - 1);
  }

  return {
    inRange: true,
    damage: totalDmg,
    baseDamage,
    isCrit: isCrit && totalDmg > 0,
    thawed: false,
    froze: (options.applyFrostTurns ?? 0) > 0,
    burned: Boolean(options.applyBurn),
  };
}

export function applyHitToTarget(
  state: GunnyGameState,
  attacker: GunnyActorState,
  target: GunnyActorState,
  result: ReturnType<typeof computeBallDamage>,
  options: {
    applyFrostTurns?: number;
    isWeakPointHit?: boolean;
  },
): GunnyShotHit {
  let killed = false;

  if (result.thawed) {
    target.statuses.frozenTurns = 0;
    pushBattleLog(
      state,
      'info',
      `${target.displayName} đã được phá băng!`,
      target.id,
    );
  } else if (result.froze && result.damage === 0) {
    target.statuses.frozenTurns = Math.max(
      target.statuses.frozenTurns,
      options.applyFrostTurns ?? 2,
    );
    if (target.bossRageState === 'charging') {
      target.bossRageState = 'stunned';
      target.bossWeakPointRect = null;
      state.bossBannerAlert = `${target.displayName} bị ĐÓNG BĂNG ngắt tụ lực!`;
    }
  } else {
    // Break stealth and anti-dig shield on hit
    if (target.statuses.hideTurns > 0) target.statuses.hideTurns = 0;
    if (target.statuses.noHoleTurns > 0) target.statuses.noHoleTurns = 0;

    target.hp = Math.max(0, target.hp - result.damage);
    if (target.team !== attacker.team) {
      attacker.damageDealt += result.damage;
      if (result.damage > attacker.bestHit) {
        attacker.bestHit = result.damage;
      }
    }

    if (target.hp > 0 && result.baseDamage > 0) {
      const danderGain = Math.floor(((result.baseDamage * 2) / 5 + 5) / 2);
      addDander(target, danderGain);
    }

    if (result.burned && target.hp > 0) {
      target.statuses.burnTurns = Math.max(target.statuses.burnTurns, 2);
      target.statuses.burnDamage = 95;
    }
    if (result.froze && target.hp > 0) {
      target.statuses.frozenTurns = Math.max(
        target.statuses.frozenTurns,
        options.applyFrostTurns ?? 1,
      );
      if (target.bossRageState === 'charging') {
        target.bossRageState = 'stunned';
        target.bossWeakPointRect = null;
      }
    }

    // Track Mathias rage charge interrupt progress
    if (target.bossRageState === 'charging' && target.hp > 0) {
      target.bossRageDamageTaken =
        (target.bossRageDamageTaken ?? 0) + result.damage;
      if (options.isWeakPointHit || target.bossRageDamageTaken >= 450) {
        target.bossRageState = 'stunned';
        target.bossWeakPointRect = null;
        state.bossBannerAlert = `NGẮT CHIÊU THÀNH CÔNG! ${target.displayName} bị choáng!`;
        pushBattleLog(
          state,
          'boss',
          `${attacker.displayName} đã phá vỡ tụ lực của ${target.displayName}!`,
          attacker.id,
        );
      }
    }

    if (target.hp <= 0 && target.alive) {
      target.alive = false;
      target.koReason = 'damage';
      killed = true;
      if (target.team !== attacker.team) {
        attacker.kills += 1;
        if (target.playerType === 'boss') {
          attacker.bossKilled = true;
        }
      }
    }
  }

  return {
    targetId: target.id,
    damage: result.damage,
    isCrit: result.isCrit,
    thawed: result.thawed || undefined,
    froze: result.froze || undefined,
    burned: result.burned || undefined,
    killed: killed || undefined,
    weakPointHit: options.isWeakPointHit || undefined,
    newHp: target.hp,
    newX: target.x,
    newY: target.y,
  };
}

export function settleActorsAfterBlast(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  attacker: GunnyActorState,
  hits: GunnyShotHit[],
): void {
  const hitByTarget = new Map<string, GunnyShotHit>();
  for (const h of hits) {
    hitByTarget.set(h.targetId, h);
  }

  for (const actor of state.actors) {
    if (!actor.alive) continue;
    const landedY = terrain.findGroundY(actor.x, actor.y);
    if (landedY === null) {
      // INSTANT ABYSS PIT-KO!
      actor.y = GUNNY_WORLD.ABYSS_Y;
      actor.hp = 0;
      actor.alive = false;
      actor.koReason = 'abyss';
      if (actor.team !== attacker.team) {
        attacker.kills += 1;
        attacker.pitKos += 1;
        if (actor.playerType === 'boss') {
          attacker.bossKilled = true;
        }
      }
      pushBattleLog(
        state,
        'abyss',
        `ĐÀO HỐ KO! ${actor.displayName} rơi xuống vực thẳm!`,
        attacker.id,
      );
      const existing = hitByTarget.get(actor.id);
      if (existing) {
        existing.abyssKo = true;
        existing.killed = true;
        existing.newHp = 0;
        existing.newY = actor.y;
      } else {
        hits.push({
          targetId: actor.id,
          damage: 0,
          isCrit: false,
          killed: true,
          abyssKo: true,
          newHp: 0,
          newX: actor.x,
          newY: actor.y,
        });
      }
    } else if (landedY !== actor.y) {
      actor.y = landedY;
      const existing = hitByTarget.get(actor.id);
      if (existing) {
        existing.newY = landedY;
      }
    }
  }
}

export function checkMatchWinner(state: GunnyGameState): boolean {
  if (state.phase === 'finished') return true;

  if (state.mode === 'boss_raid') {
    const boss = state.actors.find((a) => a.playerType === 'boss');
    const team1Alive = state.actors.some((a) => a.team === 1 && a.alive);
    if (boss && !boss.alive) {
      state.phase = 'finished';
      state.winnerTeam = 1;
      const mvp = [...state.actors]
        .filter((a) => a.team === 1)
        .sort((a, b) => b.damageDealt - a.damageDealt)[0];
      state.winnerActorId = mvp?.id ?? null;
      state.finishedReason = `Hạ gục Boss ${boss.displayName}!`;
      state.finishedAt = new Date().toISOString();
      return true;
    }
    if (!team1Alive) {
      state.phase = 'finished';
      state.winnerTeam = 2;
      state.winnerActorId = boss?.id ?? null;
      state.finishedReason = `Toàn đội đã bị ${boss?.displayName ?? 'Boss'} đánh bại!`;
      state.finishedAt = new Date().toISOString();
      return true;
    }
    return false;
  }

  const team1Alive = state.actors.some((a) => a.team === 1 && a.alive);
  const team2Alive = state.actors.some((a) => a.team === 2 && a.alive);
  if (!team1Alive || !team2Alive) {
    state.phase = 'finished';
    state.winnerTeam = team1Alive ? 1 : team2Alive ? 2 : null;
    const winningActors = state.actors.filter(
      (a) => a.team === state.winnerTeam,
    );
    const mvp = [...winningActors].sort(
      (a, b) => b.damageDealt - a.damageDealt,
    )[0];
    state.winnerActorId = mvp?.id ?? null;
    state.finishedReason =
      state.winnerTeam === 1
        ? 'Đội Xanh giành chiến thắng!'
        : state.winnerTeam === 2
          ? 'Đội Đỏ giành chiến thắng!'
          : 'Hòa trận!';
    state.finishedAt = new Date().toISOString();
    return true;
  }
  return false;
}
