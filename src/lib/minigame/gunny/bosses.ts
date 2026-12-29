import {
  addDander,
  applyHitToTarget,
  computeBallDamage,
  computeBaseDelay,
  computeMaxEnergy,
  pushBattleLog,
  settleActorsAfterBlast,
} from '@/lib/minigame/gunny/combat';
import { createDefaultTurnBuffs } from '@/lib/minigame/gunny/items';
import { GUNNY_BOSSES } from '@/lib/minigame/gunny/maps';
import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import {
  getActorHitbox,
  simulateProjectile,
  solveBallisticShot,
} from '@/lib/minigame/gunny/physics';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  BossId,
  GunnyActorState,
  GunnyBossEvent,
  GunnyGameState,
  GunnyMinionKind,
  GunnyProjectileReplay,
  GunnyShotHit,
  GunnyShotReplay,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

export function createBossActor(
  bossId: BossId,
  terrain: GunnyTerrain,
  spawnX: number,
  spawnY: number,
): GunnyActorState {
  const spec = GUNNY_BOSSES[bossId];
  const groundY = terrain.findSurfaceNear(spawnX, spawnY) ?? spawnY;
  return {
    id: `boss_${bossId}`,
    playerType: 'boss',
    playerId: null,
    displayName: spec.nameVi,
    team: 2,
    isBot: true,
    weaponId: bossId === 'mathias' ? 'ronglua' : bossId === 'gulu_king' ? 'phao' : 'luudan',
    avatarId: 'knight',
    bossId,
    x: spawnX,
    y: groundY,
    facing: -1,
    angle: 45,
    lastPower: null,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    alive: true,
    grade: 18,
    baseDamage: spec.baseDamage,
    baseGuard: spec.baseGuard,
    attack: spec.attack,
    defence: spec.defence,
    agility: spec.agility,
    lucky: spec.lucky,
    delay: spec.agility,
    energy: computeMaxEnergy(spec.agility, false),
    maxEnergy: computeMaxEnergy(spec.agility, false),
    dander: 0,
    powActive: false,
    flyCooldown: 0,
    itemCharges: {},
    statuses: {
      frozenTurns: 0,
      hideTurns: 0,
      noHoleTurns: 0,
      burnTurns: 0,
      burnDamage: 0,
      sealTurns: 0,
      fatigueTurns: 0,
      armorBuffTurns: 0,
    },
    turnBuffs: createDefaultTurnBuffs(),
    damageDealt: 0,
    kills: 0,
    pitKos: 0,
    bestHit: 0,
    bossKilled: false,
    bossCycleIndex: 0,
    bossRageState: 'idle',
    bossRageDamageTaken: 0,
    bossSweepSide: -1,
    bossWeakPointRect: null,
    connected: true,
    ready: true,
  };
}

function spawnMinion(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  boss: GunnyActorState,
  kind: GunnyMinionKind,
  spawnX: number,
  indexTag: number,
): GunnyActorState | null {
  const existingAlive = state.actors.filter(
    (a) => a.playerType === 'minion' && a.alive,
  );
  if (existingAlive.length >= 4) return null;

  const spec = boss.bossId ? GUNNY_BOSSES[boss.bossId] : GUNNY_BOSSES.ant_queen;
  const clampedX = Math.max(220, Math.min(GUNNY_WORLD.WORLD_WIDTH - 140, spawnX));
  const groundY = terrain.findGroundY(clampedX, 120) ?? 520;
  const id = `minion_${kind}_${state.turnNumber}_${indexTag}`;
  const minion: GunnyActorState = {
    id,
    playerType: 'minion',
    playerId: null,
    displayName: `${spec.minionNameVi} #${indexTag}`,
    team: 2,
    isBot: true,
    weaponId: 'luudan',
    avatarId: 'knight',
    minionKind: kind,
    x: clampedX,
    y: groundY,
    facing: -1,
    angle: 45,
    lastPower: null,
    hp: spec.minionHp,
    maxHp: spec.minionHp,
    alive: true,
    grade: 12,
    baseDamage: spec.minionDamage,
    baseGuard: 55,
    attack: 85,
    defence: 55,
    agility: 75,
    lucky: 40,
    delay: computeBaseDelay(75, 85) + 120 * indexTag,
    energy: 240,
    maxEnergy: 240,
    dander: 0,
    powActive: false,
    flyCooldown: 0,
    itemCharges: {},
    statuses: {
      frozenTurns: 0,
      hideTurns: 0,
      noHoleTurns: 0,
      burnTurns: 0,
      burnDamage: 0,
      sealTurns: 0,
      fatigueTurns: 0,
      armorBuffTurns: 0,
    },
    turnBuffs: createDefaultTurnBuffs(),
    damageDealt: 0,
    kills: 0,
    pitKos: 0,
    bestHit: 0,
    bossKilled: false,
    connected: true,
    ready: true,
  };
  state.actors.push(minion);
  return minion;
}

function dealDirectBossDamage(
  state: GunnyGameState,
  boss: GunnyActorState,
  target: GunnyActorState,
  rawDamage: number,
  extra?: { thawOnly?: boolean; seal?: boolean; koReason?: 'damage' | 'wipe' },
): GunnyShotHit {
  let dmg = Math.max(0, Math.floor(rawDamage));
  let thawed = false;
  if (target.statuses.frozenTurns > 0 && !extra?.thawOnly) {
    // Non-shatter attacks thaw and block damage
    target.statuses.frozenTurns = 0;
    dmg = 0;
    thawed = true;
  } else if (extra?.thawOnly) {
    target.statuses.frozenTurns = 0;
  }

  target.hp = Math.max(0, target.hp - dmg);
  boss.damageDealt += dmg;
  if (dmg > boss.bestHit) boss.bestHit = dmg;

  if (target.hp > 0 && dmg > 0) {
    addDander(target, Math.floor(((dmg * 2) / 5 + 5) / 2));
  }
  if (extra?.seal && target.hp > 0) {
    target.statuses.sealTurns = Math.max(target.statuses.sealTurns, 1);
  }
  let killed = false;
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.koReason = extra?.koReason ?? 'damage';
    boss.kills += 1;
    killed = true;
  }
  return {
    targetId: target.id,
    damage: dmg,
    isCrit: dmg >= 400,
    thawed: thawed || undefined,
    sealed: extra?.seal || undefined,
    killed: killed || undefined,
    newHp: target.hp,
    newX: target.x,
    newY: target.y,
  };
}

function fireBossBallisticSalvo(params: {
  state: GunnyGameState;
  terrain: GunnyTerrain;
  boss: GunnyActorState;
  target: GunnyActorState;
  count: number;
  ballStyle: 'acid' | 'frost' | 'boss_cannon';
  craterRadius: number;
  blastRadius: number;
  damageMult: number;
  isFrost: boolean;
  preferHighArc: boolean;
  rng: DeterministicRng;
}): GunnyProjectileReplay[] {
  const { state, terrain, boss, target, rng } = params;
  const ball = { weight: 1.0, wind: 0.9, drag: 1.0, mass: 1.0 };
  const targetBox = getActorHitbox(target);
  const scatter = 26;
  const aimX = targetBox.centerX + (rng.nextFloat() * 2 - 1) * scatter;
  const aimY = targetBox.centerY;

  const sol = solveBallisticShot({
    shooter: boss,
    targetX: aimX,
    targetY: aimY,
    minAngle: 20,
    maxAngle: 72,
    mapId: state.mapId,
    wind: state.wind,
    windCompensation: 0.9,
    ball,
    terrain,
    actors: state.actors,
    crystalWalls: state.crystalWalls,
    preferHighArc: params.preferHighArc,
  });

  boss.facing = sol.facing;
  boss.angle = sol.angle;
  const projectiles: GunnyProjectileReplay[] = [];

  for (let i = 0; i < params.count; i += 1) {
    const spreadPower = Math.max(
      12,
      Math.min(100, sol.power + (i === 0 ? 0 : (i % 2 === 1 ? -4 : 4))),
    );
    const sim = simulateProjectile({
      startX: boss.x + sol.facing * 42,
      startY: boss.y - 68,
      angleDeg: sol.angle,
      facing: sol.facing,
      power: spreadPower,
      mapId: state.mapId,
      wind: state.wind,
      ball,
      shooterId: boss.id,
      shooterTeam: boss.team,
      terrain,
      actors: state.actors,
      crystalWalls: state.crystalWalls,
    });

    const hits: GunnyShotHit[] = [];
    let dug = false;

    if (sim.hitType === 'wall' && sim.hitWallId) {
      const wall = state.crystalWalls.find((w) => w.id === sim.hitWallId);
      if (wall) {
        wall.hp = Math.max(0, wall.hp - 120);
        state.crystalWalls = state.crystalWalls.filter((w) => w.hp > 0);
      }
    }

    if (sim.hitType !== 'out_of_bounds') {
      let suppressDig = params.isFrost || params.craterRadius <= 0;
      for (const actor of state.actors) {
        if (!actor.alive || actor.id === boss.id) continue;
        const dmgRes = computeBallDamage(
          boss,
          actor,
          sim.impactX,
          sim.impactY,
          {
            blastRadius: params.blastRadius,
            damagePlus: params.damageMult,
            shootMinus: 1.0,
            ignoreArmor: false,
            isFrostBall: params.isFrost,
            applyFrostTurns: params.isFrost ? 2 : 0,
          },
          rng,
        );
        if (dmgRes.inRange) {
          if (actor.statuses.noHoleTurns > 0) suppressDig = true;
          const hit = applyHitToTarget(state, boss, actor, dmgRes, {
            applyFrostTurns: params.isFrost ? 2 : 0,
          });
          hits.push(hit);
        }
      }

      if (!suppressDig) {
        const cleared = terrain.digCrater(
          sim.impactX,
          sim.impactY,
          params.craterRadius,
        );
        if (cleared > 0) {
          dug = true;
          state.craters.push({
            x: Math.round(sim.impactX),
            y: Math.round(sim.impactY),
            radius: params.craterRadius,
          });
        }
        settleActorsAfterBlast(state, terrain, boss, hits);
      }
    }

    projectiles.push({
      index: i,
      delayMs: i * 320,
      ballStyle: params.ballStyle,
      guidedLock: sim.guidedLock,
      points: sim.points,
      impact: {
        x: Math.round(sim.impactX),
        y: Math.round(sim.impactY),
        hitType: sim.hitType,
        craterRadius: dug ? params.craterRadius : 0,
        dug,
        hits,
      },
    });
  }

  return projectiles;
}

export function executeBossTurn(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  boss: GunnyActorState,
  rng: DeterministicRng,
  nextReplaySeq: number,
): GunnyShotReplay {
  const players = state.actors.filter((a) => a.team === 1 && a.alive);
  const bossEvents: GunnyBossEvent[] = [];
  let projectiles: GunnyProjectileReplay[] = [];
  const target =
    players.length > 0
      ? players[rng.nextInt(0, players.length - 1)]
      : null;

  const bossId = boss.bossId ?? 'ant_queen';
  const spec = GUNNY_BOSSES[bossId];
  const cycle = boss.bossCycleIndex ?? 0;

  // Proximity Punish Check
  const closePlayer = players.find(
    (p) =>
      Math.abs(p.x - boss.x) < spec.proximityRange ||
      (bossId === 'ant_queen' && p.x > 1140),
  );

  if (closePlayer && boss.bossRageState !== 'charging' && boss.bossRageState !== 'stunned') {
    const slamDmg = bossId === 'mathias' ? 520 : bossId === 'gulu_king' ? 460 : 410;
    const hit = dealDirectBossDamage(state, boss, closePlayer, slamDmg);
    bossEvents.push({
      kind: 'quake',
      label: `${boss.displayName} tung Cận Chiến Trừng Phạt vào ${closePlayer.displayName} (-${hit.damage} HP)!`,
      x: closePlayer.x,
      y: closePlayer.y - 30,
      damage: hit.damage,
      targetIds: [closePlayer.id],
    });
    state.bossBannerAlert = `${boss.displayName}: Đừng lại quá gần! (-${hit.damage} HP)`;
    pushBattleLog(
      state,
      'boss',
      `${boss.displayName} tung đòn cận chiến trừng phạt ${closePlayer.displayName} (-${hit.damage} HP)!`,
      boss.id,
    );
  } else if (bossId === 'ant_queen') {
    const step = cycle % 3;
    if (step === 0) {
      const s1 = spawnMinion(state, terrain, boss, 'worker_ant', 985, 1);
      const s2 = spawnMinion(state, terrain, boss, 'worker_ant', 1110, 2);
      const count = (s1 ? 1 : 0) + (s2 ? 1 : 0);
      bossEvents.push({
        kind: 'summon',
        label:
          count > 0
            ? `Kiến Chúa triệu hồi ${count} Kiến Thợ!`
            : 'Đàn Kiến Thợ đã đủ quân số!',
        x: 1050,
        y: boss.y - 40,
      });
      state.bossBannerAlert = 'Kiến Chúa triệu hồi đàn Kiến Thợ bảo vệ tổ!';
      pushBattleLog(
        state,
        'boss',
        `Kiến Chúa triệu hồi ${count} Kiến Thợ!`,
        boss.id,
      );
    } else if (step === 1 && target) {
      projectiles = fireBossBallisticSalvo({
        state,
        terrain,
        boss,
        target,
        count: 2,
        ballStyle: 'acid',
        craterRadius: 28,
        blastRadius: 62,
        damageMult: 0.9,
        isFrost: false,
        preferHighArc: true,
        rng,
      });
      state.bossBannerAlert = 'Kiến Chúa phun loạt Song Độc Axit góc cao!';
      pushBattleLog(
        state,
        'boss',
        `Kiến Chúa phun Song Độc Axit nhắm vào ${target.displayName}!`,
        boss.id,
      );
    } else {
      const healAmt = 280;
      boss.hp = Math.min(boss.maxHp, boss.hp + healAmt);
      boss.statuses.armorBuffTurns = 2;
      bossEvents.push({
        kind: 'heal',
        label: `Kiến Chúa kích hoạt Giáp Pheromone & hồi +${healAmt} HP!`,
        x: boss.x,
        y: boss.y - 70,
        damage: -healAmt,
      });
      state.bossBannerAlert = 'Kiến Chúa bật Giáp Pheromone & hồi phục +280 HP!';
      pushBattleLog(
        state,
        'boss',
        `Kiến Chúa dùng Sương Mật hồi +${healAmt} HP và tăng Giáp!`,
        boss.id,
      );
    }
    boss.bossCycleIndex = cycle + 1;
  } else if (bossId === 'gulu_king') {
    const step = cycle % 4;
    if (step === 0) {
      state.crystalWalls = [];
      const hitIds: string[] = [];
      for (const p of players) {
        dealDirectBossDamage(state, boss, p, 125);
        hitIds.push(p.id);
      }
      bossEvents.push({
        kind: 'quake',
        label: 'Vua Gà Gulu giậm chân tạo Địa Chấn Hoàng Gia (-125 HP toàn bản đồ)!',
        x: boss.x,
        y: boss.y,
        damage: 125,
        targetIds: hitIds,
      });
      state.bossBannerAlert = 'Vua Gà Gulu gây Địa Chấn Hoàng Gia!';
      pushBattleLog(state, 'boss', 'Vua Gà Gulu gây Địa Chấn Hoàng Gia!', boss.id);
    } else if (step === 1 && target) {
      projectiles = fireBossBallisticSalvo({
        state,
        terrain,
        boss,
        target,
        count: 1,
        ballStyle: 'frost',
        craterRadius: 0,
        blastRadius: 72,
        damageMult: 0,
        isFrost: true,
        preferHighArc: false,
        rng,
      });
      // Summon Destructible Crystal Ice Barrier in front of boss
      const wallX = boss.x - 125;
      const wallY = terrain.findGroundY(wallX, 120) ?? boss.y;
      state.crystalWalls = [
        {
          id: `crystal_${state.turnNumber}`,
          x: wallX,
          y: wallY,
          width: 34,
          height: 220,
          hp: 480,
          maxHp: 480,
        },
      ];
      bossEvents.push({
        kind: 'crystal_wall',
        label: 'Vua Gà Gulu phóng Đạn Băng & dựng Tường Pha Lê chắn đạn!',
        x: wallX,
        y: wallY - 110,
      });
      state.bossBannerAlert =
        'CẢNH BÁO: Phá băng cho đồng đội ngay trước đòn Phá Băng 3x lượt sau!';
      pushBattleLog(
        state,
        'boss',
        'Vua Gà Gulu phóng Đạn Băng và dựng Tường Băng Pha Lê!',
        boss.id,
      );
    } else if (step === 2) {
      const frozenPlayers = players.filter((p) => p.statuses.frozenTurns > 0);
      if (frozenPlayers.length > 0) {
        const hitIds: string[] = [];
        for (const fp of frozenPlayers) {
          dealDirectBossDamage(state, boss, fp, 650, { thawOnly: true });
          hitIds.push(fp.id);
        }
        bossEvents.push({
          kind: 'shatter',
          label: `PHÁ BĂNG TỬ THẦN! Gây -650 HP lên ${frozenPlayers.map((p) => p.displayName).join(', ')}!`,
          x: frozenPlayers[0].x,
          y: frozenPlayers[0].y - 40,
          damage: 650,
          targetIds: hitIds,
        });
        state.bossBannerAlert = 'Vua Gà Gulu kích nổ PHÁ BĂNG 3x!';
        pushBattleLog(
          state,
          'boss',
          'Vua Gà Gulu tung đòn Phá Băng hủy diệt mục tiêu bị đóng băng!',
          boss.id,
        );
      } else {
        const g1 = spawnMinion(state, terrain, boss, 'gulu_guard', 950, 1);
        const g2 = spawnMinion(state, terrain, boss, 'gulu_guard', 1070, 2);
        const cnt = (g1 ? 1 : 0) + (g2 ? 1 : 0);
        bossEvents.push({
          kind: 'summon',
          label: `Không ai bị đóng băng! Vua Gà gọi ${cnt} Lính Gà Gulu tiếp viện!`,
          x: 1010,
          y: boss.y - 40,
        });
        state.bossBannerAlert = 'Phá băng thành công! Vua Gà gọi Lính Gà Gulu!';
        pushBattleLog(
          state,
          'boss',
          `Đòn Phá Băng vô hiệu! Vua Gà Gulu triệu hồi ${cnt} Lính Gà.`,
          boss.id,
        );
      }
    } else if (target) {
      const healAmt = 380;
      boss.hp = Math.min(boss.maxHp, boss.hp + healAmt);
      projectiles = fireBossBallisticSalvo({
        state,
        terrain,
        boss,
        target,
        count: 2,
        ballStyle: 'boss_cannon',
        craterRadius: 34,
        blastRadius: 64,
        damageMult: 0.92,
        isFrost: false,
        preferHighArc: false,
        rng,
      });
      bossEvents.push({
        kind: 'heal',
        label: `Vua Gà Gulu bắn Song Pháo Hoàng Gia & hồi +${healAmt} HP!`,
        x: boss.x,
        y: boss.y - 75,
        damage: -healAmt,
      });
      state.bossBannerAlert = 'Vua Gà Gulu nã Song Pháo Hoàng Gia & hồi +380 HP!';
      pushBattleLog(
        state,
        'boss',
        `Vua Gà Gulu bắn Song Pháo vào ${target.displayName} và hồi +${healAmt} HP!`,
        boss.id,
      );
    }
    boss.bossCycleIndex = cycle + 1;
  } else {
    // Bomb King Mathias 5-turn raid cycle
    const step = cycle % 5;
    if (step === 0) {
      const sweepSide: -1 | 1 = cycle % 10 === 0 ? -1 : 1;
      boss.bossSweepSide = sweepSide;
      const midX = 640;
      const sweptTargets = players.filter((p) =>
        sweepSide === -1 ? p.x <= midX : p.x > midX,
      );
      for (const p of sweptTargets) {
        dealDirectBossDamage(state, boss, p, 290);
      }
      const sideLabel = sweepSide === -1 ? 'Cánh Trái (x <= 640)' : 'Cánh Phải (x > 640)';
      bossEvents.push({
        kind: 'sweep',
        label: `Mathias Quét Lửa ${sideLabel}! (${sweptTargets.length > 0 ? '-290 HP' : 'Né hoàn hảo!'})`,
        x: sweepSide === -1 ? 320 : 940,
        y: 440,
        damage: 290,
        targetIds: sweptTargets.map((p) => p.id),
      });
      state.bossBannerAlert = `Mathias Quét Lửa ${sideLabel}! Dùng Bay để đổi vị trí né lửa!`;
      pushBattleLog(
        state,
        'boss',
        `Mathias quét lửa ${sideLabel}, trúng ${sweptTargets.length} xạ thủ!`,
        boss.id,
      );
    } else if (step === 1) {
      const b1 = spawnMinion(state, terrain, boss, 'bombling', 930, 1);
      const b2 = spawnMinion(state, terrain, boss, 'bombling', 1040, 2);
      const cnt = (b1 ? 1 : 0) + (b2 ? 1 : 0);
      bossEvents.push({
        kind: 'summon',
        label: `Mathias thả ${cnt} Bom Cảm Tử lao về phía xạ thủ!`,
        x: 985,
        y: boss.y - 45,
      });
      state.bossBannerAlert = 'Cẩn thận Bom Cảm Tử đang tiến lại gần!';
      pushBattleLog(
        state,
        'boss',
        `Mathias triệu hồi ${cnt} Bom Cảm Tử!`,
        boss.id,
      );
    } else if (step === 2 && target) {
      target.statuses.sealTurns = Math.max(target.statuses.sealTurns, 1);
      projectiles = fireBossBallisticSalvo({
        state,
        terrain,
        boss,
        target,
        count: 2,
        ballStyle: 'boss_cannon',
        craterRadius: 34,
        blastRadius: 64,
        damageMult: 0.85,
        isFrost: false,
        preferHighArc: false,
        rng,
      });
      bossEvents.push({
        kind: 'quake',
        label: `Mathias Phong Ấn đạo cụ của ${target.displayName} (1 lượt) & phóng Song Bom!`,
        x: target.x,
        y: target.y - 40,
        targetIds: [target.id],
      });
      state.bossBannerAlert = `${target.displayName} bị Phong Ấn đạo cụ 1 lượt!`;
      pushBattleLog(
        state,
        'boss',
        `Mathias Phong Ấn ${target.displayName} và phóng Song Bom!`,
        boss.id,
      );
    } else if (step === 3) {
      boss.bossRageState = 'charging';
      boss.bossRageDamageTaken = 0;
      boss.bossWeakPointRect = {
        x: boss.x - 38,
        y: boss.y - spec.hitboxHeight - 54,
        width: 76,
        height: 48,
      };
      bossEvents.push({
        kind: 'rage_charge',
        label: 'MATHIAS ĐANG TỤ LỰC BOM HỦY DIỆT! Bắn điểm yếu hoặc đóng Băng để ngắt!',
        x: boss.x,
        y: boss.y - spec.hitboxHeight - 30,
      });
      state.bossBannerAlert =
        'NGUY HIỂM: Bắn trúng điểm yếu phát sáng, đóng Băng hoặc gây >= 450 sát thương để ngắt chiêu Mathias!';
      pushBattleLog(
        state,
        'boss',
        'CẢNH BÁO! Mathias giơ Vương Miện Bom tụ lực Hủy Diệt!',
        boss.id,
      );
    } else {
      boss.bossWeakPointRect = null;
      if (boss.bossRageState === 'stunned') {
        const stunDmg = 320;
        boss.hp = Math.max(1, boss.hp - stunDmg);
        boss.bossRageState = 'idle';
        bossEvents.push({
          kind: 'rage_interrupt',
          label: `NGẮT CHIÊU THÀNH CÔNG! Mathias bị phản chấn -${stunDmg} HP và mất lượt!`,
          x: boss.x,
          y: boss.y - 90,
          damage: stunDmg,
        });
        state.bossBannerAlert = `Mathias bị choáng nặng (-${stunDmg} HP)!`;
        pushBattleLog(
          state,
          'boss',
          `Mathias bị ngắt tụ lực, nhận -${stunDmg} HP phản chấn!`,
          boss.id,
        );
      } else {
        boss.bossRageState = 'idle';
        const hitIds: string[] = [];
        for (const p of players) {
          dealDirectBossDamage(state, boss, p, 850, {
            thawOnly: true,
            koReason: 'wipe',
          });
          hitIds.push(p.id);
        }
        bossEvents.push({
          kind: 'rage_wipe',
          label: 'BOM HỦY DIỆT KHAI HỎA! Gây -850 HP toàn đấu trường!',
          x: 800,
          y: 420,
          damage: 850,
          targetIds: hitIds,
        });
        state.bossBannerAlert = 'BOM HỦY DIỆT! -850 HP toàn đấu trường!';
        pushBattleLog(
          state,
          'boss',
          'Mathias kích nổ Bom Hủy Diệt gây -850 HP toàn đội!',
          boss.id,
        );
      }
    }
    boss.bossCycleIndex = cycle + 1;
  }

  boss.delay += spec.delay;

  return {
    seq: nextReplaySeq,
    shooterId: boss.id,
    shooterName: boss.displayName,
    weaponId: boss.weaponId,
    usedItems: [],
    isPow: false,
    isFly: false,
    isFrost: projectiles.some((p) => p.ballStyle === 'frost'),
    angle: boss.angle,
    power: 60,
    facing: boss.facing,
    windBefore: state.wind,
    projectiles,
    bossEvents,
  };
}

export function executeMinionTurn(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  minion: GunnyActorState,
  rng: DeterministicRng,
  nextReplaySeq: number,
): GunnyShotReplay {
  const players = state.actors.filter((a) => a.team === 1 && a.alive);
  const bossEvents: GunnyBossEvent[] = [];
  let projectiles: GunnyProjectileReplay[] = [];

  if (players.length > 0) {
    const nearest = [...players].sort(
      (a, b) => Math.abs(a.x - minion.x) - Math.abs(b.x - minion.x),
    )[0];
    const dir: -1 | 1 = nearest.x >= minion.x ? 1 : -1;
    minion.facing = dir;

    // Walk toward target
    const walkSteps = minion.minionKind === 'bombling' ? 42 : 24;
    for (let s = 0; s < walkSteps; s += 1) {
      if (Math.abs(nearest.x - minion.x) < 62) break;
      const step = terrain.stepWalk(minion.x, minion.y, dir);
      if (!step.moved || step.fellIntoAbyss) break;
      minion.x = step.x;
      minion.y = step.y;
    }

    const dist = Math.hypot(nearest.x - minion.x, nearest.y - minion.y);
    if (minion.minionKind === 'bombling' && dist <= 105) {
      // Kamikaze self-destruct!
      const hit = dealDirectBossDamage(state, minion, nearest, minion.baseDamage);
      const cleared = terrain.digCrater(minion.x, minion.y - 14, 34);
      if (cleared > 0) {
        state.craters.push({
          x: Math.round(minion.x),
          y: Math.round(minion.y - 14),
          radius: 34,
        });
      }
      minion.hp = 0;
      minion.alive = false;
      minion.koReason = 'self_destruct';
      settleActorsAfterBlast(state, terrain, minion, [hit]);
      bossEvents.push({
        kind: 'bombling_explode',
        label: `${minion.displayName} tự nổ cảm tử gây -${hit.damage} HP!`,
        x: minion.x,
        y: minion.y - 20,
        damage: hit.damage,
        targetIds: [nearest.id],
      });
      pushBattleLog(
        state,
        'boss',
        `${minion.displayName} lao vào tự nổ gây -${hit.damage} HP cho ${nearest.displayName}!`,
        minion.id,
      );
    } else if (dist <= 95) {
      const hit = dealDirectBossDamage(state, minion, nearest, minion.baseDamage);
      bossEvents.push({
        kind: 'quake',
        label: `${minion.displayName} tấn công ${nearest.displayName} (-${hit.damage} HP)`,
        x: nearest.x,
        y: nearest.y - 20,
        damage: hit.damage,
        targetIds: [nearest.id],
      });
      pushBattleLog(
        state,
        'shot',
        `${minion.displayName} tấn công ${nearest.displayName} (-${hit.damage} HP).`,
        minion.id,
      );
    } else if (minion.minionKind !== 'bombling') {
      projectiles = fireBossBallisticSalvo({
        state,
        terrain,
        boss: minion,
        target: nearest,
        count: 1,
        ballStyle: minion.minionKind === 'worker_ant' ? 'acid' : 'boss_cannon',
        craterRadius: 18,
        blastRadius: 46,
        damageMult: 0.78,
        isFrost: false,
        preferHighArc: false,
        rng,
      });
    }
  }

  minion.delay += computeBaseDelay(minion.agility, minion.attack) + 180;

  return {
    seq: nextReplaySeq,
    shooterId: minion.id,
    shooterName: minion.displayName,
    weaponId: minion.weaponId,
    usedItems: [],
    isPow: false,
    isFly: false,
    isFrost: false,
    angle: minion.angle,
    power: 45,
    facing: minion.facing,
    windBefore: state.wind,
    projectiles,
    bossEvents: bossEvents.length > 0 ? bossEvents : undefined,
  };
}
