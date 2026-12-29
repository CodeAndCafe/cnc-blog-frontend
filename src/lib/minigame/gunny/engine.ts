import { planBotTurn } from '@/lib/minigame/gunny/aiBot';
import {
  createBossActor,
  executeBossTurn,
  executeMinionTurn,
} from '@/lib/minigame/gunny/bosses';
import {
  addDander,
  applyHitToTarget,
  checkMatchWinner,
  computeBallDamage,
  computeBaseDelay,
  computeMaxEnergy,
  pushBattleLog,
  settleActorsAfterBlast,
} from '@/lib/minigame/gunny/combat';
import {
  applyUseItem,
  createDefaultTurnBuffs,
  toggleActorPow,
} from '@/lib/minigame/gunny/items';
import { GUNNY_BOSSES, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import {
  createGunnyRng,
  simulateProjectile,
  stepWindRandomWalk,
} from '@/lib/minigame/gunny/physics';
import { buildMapTerrain, GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  AvatarId,
  BossId,
  GunnyAction,
  GunnyActorState,
  GunnyBotDifficulty,
  GunnyGameState,
  GunnyMatchFinishSummary,
  GunnyMode,
  GunnyProjectileReplay,
  GunnyShotHit,
  GunnyShotReplay,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import {
  createInitialItemCharges,
  GUNNY_AVATAR_LIST,
  GUNNY_WEAPON_LIST,
  GUNNY_WEAPONS,
} from '@/lib/minigame/gunny/weapons';

export interface CreateGunnyMatchOptions {
  mode: GunnyMode;
  mapId: MapId;
  bossId?: BossId;
  playerName: string;
  playerId?: string;
  isGuest?: boolean;
  weaponId: WeaponId;
  avatarId: AvatarId;
  teamSize?: 1 | 2;
  botDifficulty?: GunnyBotDifficulty;
  seed?: number;
}

const BOT_NAMES_VN = [
  'Gà Thiện Xạ',
  'Lão Đại Gulu',
  'Sát Thủ Gió',
  'Pháo Thủ Hỏa Long',
  'Cung Thủ Tuyết Sơn',
  'Thần Gạch 99',
] as const;

function buildPlayerActor(params: {
  id: string;
  playerType: 'user' | 'guest' | 'bot';
  playerId: string | null;
  displayName: string;
  team: 1 | 2;
  weaponId: WeaponId;
  avatarId: AvatarId;
  botDifficulty?: GunnyBotDifficulty;
  spawnX: number;
  spawnY: number;
  facing: -1 | 1;
  terrain: GunnyTerrain;
  initialDelayOffset: number;
}): GunnyActorState {
  const w = GUNNY_WEAPONS[params.weaponId];
  const attack = GUNNY_WORLD.BASE_ATTACK + w.attack;
  const defence = GUNNY_WORLD.BASE_DEFENCE + w.defence;
  const agility = GUNNY_WORLD.BASE_AGILITY + w.agility;
  const lucky = GUNNY_WORLD.BASE_LUCKY + w.lucky;
  const baseGuard = GUNNY_WORLD.BASE_GUARD + Math.floor(w.defence * 0.25);
  const maxEnergy = computeMaxEnergy(agility, false);
  const groundY =
    params.terrain.findSurfaceNear(params.spawnX, params.spawnY) ??
    params.spawnY;

  return {
    id: params.id,
    playerType: params.playerType,
    playerId: params.playerId,
    displayName: params.displayName,
    team: params.team,
    isBot: params.playerType === 'bot',
    botDifficulty: params.botDifficulty,
    weaponId: params.weaponId,
    avatarId: params.avatarId,
    x: params.spawnX,
    y: groundY,
    facing: params.facing,
    angle: Math.round((w.minAngle + w.maxAngle) / 2),
    lastPower: null,
    hp: GUNNY_WORLD.BASE_HP,
    maxHp: GUNNY_WORLD.BASE_HP,
    alive: true,
    grade: GUNNY_WORLD.BASE_GRADE,
    baseDamage: w.baseDamage,
    baseGuard,
    attack,
    defence,
    agility,
    lucky,
    delay: Math.max(0, computeBaseDelay(agility, attack) + params.initialDelayOffset),
    energy: maxEnergy,
    maxEnergy,
    dander: 0,
    powActive: false,
    flyCooldown: 0,
    itemCharges: createInitialItemCharges(),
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
}

function cloneState(state: GunnyGameState): GunnyGameState {
  return JSON.parse(JSON.stringify(state)) as GunnyGameState;
}

function advanceTurnQueue(
  state: GunnyGameState,
  rng: DeterministicRng,
  stepWind: boolean,
): void {
  if (checkMatchWinner(state)) return;

  const mapSpec = GUNNY_MAPS[state.mapId];
  if (stepWind) {
    const nextW = stepWindRandomWalk(
      state.windTenths,
      state.nextWindTenths,
      rng,
      mapSpec.windMinTenths,
      mapSpec.windMaxTenths,
    );
    state.windTenths = nextW.windTenths;
    state.nextWindTenths = nextW.nextWindTenths;
    state.wind = nextW.wind;
  }

  for (let safety = 0; safety < 16; safety += 1) {
    const living = state.actors.filter((a) => a.alive);
    if (living.length === 0 || checkMatchWinner(state)) return;

    living.sort((a, b) => a.delay - b.delay);
    const nextActor = living[0];
    const minDelay = nextActor.delay;
    for (const actor of living) {
      actor.delay = Math.max(0, actor.delay - minDelay);
    }

    state.activeActorId = nextActor.id;
    state.turnNumber += 1;
    state.roundNumber = Math.max(
      1,
      Math.ceil(state.turnNumber / Math.max(1, living.length)),
    );
    state.turnStartedAt = Date.now();

    // Prepare new turn for nextActor
    nextActor.turnBuffs = createDefaultTurnBuffs();
    nextActor.powActive = false;
    if (nextActor.flyCooldown > 0) nextActor.flyCooldown -= 1;
    if (nextActor.statuses.hideTurns > 0) nextActor.statuses.hideTurns -= 1;
    if (nextActor.statuses.noHoleTurns > 0) nextActor.statuses.noHoleTurns -= 1;
    if (nextActor.statuses.sealTurns > 0) nextActor.statuses.sealTurns -= 1;
    if (nextActor.statuses.armorBuffTurns > 0) {
      nextActor.statuses.armorBuffTurns -= 1;
    }

    // Burn DoT tick (clamped at min 2 HP, non-lethal per BaseGunnyII!)
    if (nextActor.statuses.burnTurns > 0) {
      nextActor.statuses.burnTurns -= 1;
      const burnDmg = Math.max(1, nextActor.statuses.burnDamage || 95);
      if (nextActor.hp > 2) {
        const applied = Math.min(burnDmg, nextActor.hp - 2);
        nextActor.hp -= applied;
        pushBattleLog(
          state,
          'info',
          `${nextActor.displayName} chịu thiêu đốt (-${applied} HP)!`,
          nextActor.id,
        );
      }
    }

    const fatigued = nextActor.statuses.fatigueTurns > 0;
    if (nextActor.statuses.fatigueTurns > 0) {
      nextActor.statuses.fatigueTurns -= 1;
    }
    nextActor.maxEnergy = computeMaxEnergy(nextActor.agility, fatigued);
    nextActor.energy = nextActor.maxEnergy;

    // Frozen turn auto-skip
    if (nextActor.statuses.frozenTurns > 0) {
      nextActor.statuses.frozenTurns -= 1;
      nextActor.delay += computeBaseDelay(nextActor.agility, nextActor.attack);
      pushBattleLog(
        state,
        'info',
        `${nextActor.displayName} bị đóng băng và mất lượt!`,
        nextActor.id,
      );
      continue;
    }

    return;
  }
}

export function createGunnyMatch(
  options: CreateGunnyMatchOptions,
): GunnyGameState {
  const seed = options.seed ?? (Date.now() & 0x7fffffff);
  const rng = createGunnyRng(seed);
  const effectiveMapId: MapId =
    options.mode === 'boss_raid' && options.bossId
      ? GUNNY_BOSSES[options.bossId].mapId
      : options.mapId;
  const mapSpec = GUNNY_MAPS[effectiveMapId];
  const terrain = buildMapTerrain(effectiveMapId);
  const difficulty: GunnyBotDifficulty = options.botDifficulty ?? 'medium';
  const teamSize: 1 | 2 = options.teamSize === 2 ? 2 : 1;

  const actors: GunnyActorState[] = [];
  const humanId = options.playerId || 'player_1';
  const p1Spawn = mapSpec.playerSpawns[0];

  actors.push(
    buildPlayerActor({
      id: humanId,
      playerType: options.isGuest ? 'guest' : 'user',
      playerId: options.playerId ?? null,
      displayName: options.playerName.trim() || 'Xạ Thủ Gà',
      team: 1,
      weaponId: options.weaponId,
      avatarId: options.avatarId,
      spawnX: p1Spawn.x,
      spawnY: p1Spawn.y,
      facing: 1,
      terrain,
      initialDelayOffset: -120,
    }),
  );

  if (teamSize === 2) {
    const allySpawn = mapSpec.playerSpawns[1] ?? { x: p1Spawn.x + 150, y: p1Spawn.y };
    const allyWeapon =
      GUNNY_WEAPON_LIST[rng.nextInt(0, GUNNY_WEAPON_LIST.length - 1)].id;
    const allyAvatar =
      GUNNY_AVATAR_LIST[rng.nextInt(0, GUNNY_AVATAR_LIST.length - 1)].id;
    actors.push(
      buildPlayerActor({
        id: 'ally_bot_1',
        playerType: 'bot',
        playerId: null,
        displayName: `Đồng Đội ${BOT_NAMES_VN[rng.nextInt(0, BOT_NAMES_VN.length - 1)]}`,
        team: 1,
        weaponId: allyWeapon,
        avatarId: allyAvatar,
        botDifficulty: difficulty,
        spawnX: allySpawn.x,
        spawnY: allySpawn.y,
        facing: 1,
        terrain,
        initialDelayOffset: 40,
      }),
    );
  }

  if (options.mode === 'boss_raid') {
    const bossId: BossId = options.bossId ?? 'ant_queen';
    const bossActor = createBossActor(
      bossId,
      terrain,
      mapSpec.bossSpawn.x,
      mapSpec.bossSpawn.y,
    );
    bossActor.delay = 220;
    actors.push(bossActor);
  } else {
    for (let i = 0; i < teamSize; i += 1) {
      const spawn = mapSpec.enemySpawns[i] ?? { x: 1320 - i * 160, y: 460 };
      const botWeapon =
        GUNNY_WEAPON_LIST[rng.nextInt(0, GUNNY_WEAPON_LIST.length - 1)].id;
      const botAvatar =
        GUNNY_AVATAR_LIST[rng.nextInt(0, GUNNY_AVATAR_LIST.length - 1)].id;
      const diffLabel =
        difficulty === 'hard'
          ? 'Cao Thủ'
          : difficulty === 'easy'
            ? 'Tập Sự'
            : 'Chiến Binh';
      actors.push(
        buildPlayerActor({
          id: `enemy_bot_${i + 1}`,
          playerType: 'bot',
          playerId: null,
          displayName: `${BOT_NAMES_VN[(i + rng.nextInt(0, 5)) % BOT_NAMES_VN.length]} (${diffLabel})`,
          team: 2,
          weaponId: botWeapon,
          avatarId: botAvatar,
          botDifficulty: difficulty,
          spawnX: spawn.x,
          spawnY: spawn.y,
          facing: -1,
          terrain,
          initialDelayOffset: 60 + i * 90,
        }),
      );
    }
  }

  // Normalize initial delays so human goes first cleanly
  const minDelay = Math.min(...actors.map((a) => a.delay));
  for (const a of actors) {
    a.delay = Math.max(0, a.delay - minDelay);
  }
  actors.sort((a, b) => a.delay - b.delay);

  const initWindTenths = rng.nextInt(
    Math.round(mapSpec.windMinTenths * 0.55),
    Math.round(mapSpec.windMaxTenths * 0.55),
  );
  const nextWindTenths = rng.nextInt(
    mapSpec.windMinTenths,
    mapSpec.windMaxTenths,
  );

  const state: GunnyGameState = {
    matchId: `gunny_${seed}_${Date.now().toString(36)}`,
    mode: options.mode,
    mapId: effectiveMapId,
    bossId: options.mode === 'boss_raid' ? (options.bossId ?? 'ant_queen') : undefined,
    terrainSeed: seed,
    rngState: rng.state,
    phase: 'aiming',
    turnNumber: 1,
    roundNumber: 1,
    activeActorId: actors[0].id,
    windTenths: initWindTenths,
    nextWindTenths,
    wind: initWindTenths / 10,
    turnStartedAt: Date.now(),
    turnTimeLimitSec: GUNNY_WORLD.DEFAULT_TURN_SECONDS,
    actors,
    craters: [],
    crystalWalls: [],
    lastShotReplay: null,
    bossBannerAlert:
      options.mode === 'boss_raid' && options.bossId
        ? `${GUNNY_BOSSES[options.bossId].titleVi}: ${GUNNY_BOSSES[options.bossId].nameVi} đã xuất hiện!`
        : null,
    winnerTeam: null,
    winnerActorId: null,
    finishedReason: null,
    battleLog: [],
    startedAt: new Date().toISOString(),
    finishedAt: null,
  };

  pushBattleLog(
    state,
    'system',
    `Trận đấu bắt đầu tại ${mapSpec.nameVi}! Gió hiện tại: ${state.wind >= 0 ? '+' : ''}${state.wind.toFixed(1)}.`,
  );
  return state;
}

export function applyGunnyAction(
  prevState: GunnyGameState,
  action: GunnyAction,
  expectedActorId?: string,
  cachedTerrain?: GunnyTerrain,
): { state: GunnyGameState; ok: boolean; error?: string } {
  if (prevState.phase === 'finished') {
    return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc' };
  }

  const state = cloneState(prevState);
  const actor = state.actors.find((a) => a.id === state.activeActorId);
  if (!actor || !actor.alive) {
    return { state: prevState, ok: false, error: 'Không tìm thấy xạ thủ đến lượt' };
  }
  if (expectedActorId && expectedActorId !== actor.id) {
    return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn' };
  }

  const rng = createGunnyRng(state.rngState);
  const terrain = cachedTerrain
    ? cachedTerrain.clone()
    : buildMapTerrain(state.mapId, state.craters);

  if (action.type === 'move') {
    const dir: -1 | 1 = action.direction < 0 ? -1 : 1;
    const reqSteps = Math.max(1, Math.min(40, Math.floor(action.steps)));
    actor.facing = dir;
    let movedSteps = 0;

    for (let s = 0; s < reqSteps; s += 1) {
      if (actor.energy < 2) break;
      const step = terrain.stepWalk(actor.x, actor.y, dir);
      if (!step.moved) break;
      actor.x = step.x;
      actor.y = step.y;
      actor.energy = Math.max(0, actor.energy - 2);
      movedSteps += 1;

      if (step.fellIntoAbyss) {
        actor.hp = 0;
        actor.alive = false;
        actor.koReason = 'abyss';
        pushBattleLog(
          state,
          'abyss',
          `${actor.displayName} trượt chân rơi xuống vực thẳm!`,
          actor.id,
        );
        if (!checkMatchWinner(state)) {
          advanceTurnQueue(state, rng, true);
        }
        state.rngState = rng.state;
        return { state, ok: true };
      }
    }

    state.rngState = rng.state;
    return { state, ok: movedSteps > 0 || actor.facing === dir };
  }

  if (action.type === 'use_item') {
    const res = applyUseItem(state, actor, action.itemId);
    state.rngState = rng.state;
    return { state: res.ok ? state : prevState, ok: res.ok, error: res.reason };
  }

  if (action.type === 'toggle_pow') {
    const res = toggleActorPow(state, actor);
    state.rngState = rng.state;
    return { state: res.ok ? state : prevState, ok: res.ok, error: res.reason };
  }

  if (action.type === 'skip') {
    actor.delay += 100;
    addDander(actor, 40);
    pushBattleLog(
      state,
      'info',
      `${actor.displayName} bỏ lượt (+40 Nộ, +100 Delay).`,
      actor.id,
    );
    advanceTurnQueue(state, rng, true);
    state.rngState = rng.state;
    return { state, ok: true };
  }

  // FIRE ACTION
  const weapon = GUNNY_WEAPONS[actor.weaponId];
  const facing: -1 | 1 =
    action.facing !== undefined ? (action.facing < 0 ? -1 : 1) : actor.facing;
  const clampedAngle = Math.max(
    weapon.minAngle,
    Math.min(weapon.maxAngle, Math.round(action.angle)),
  );
  const clampedPower = Math.max(1, Math.min(100, Math.round(action.power)));
  actor.facing = facing;
  actor.angle = clampedAngle;
  actor.lastPower = clampedPower;

  const buffs = actor.turnBuffs;
  const isFly = buffs.ballMode === 'fly';
  const isFrost = buffs.ballMode === 'frost';
  const isPow = actor.powActive && !isFly && !isFrost && actor.dander >= GUNNY_WORLD.MAX_DANDER;

  if (isPow) {
    actor.dander = 0;
  }

  const nextSeq = (state.lastShotReplay?.seq ?? 0) + 1;
  const projectiles: GunnyProjectileReplay[] = [];

  const shootCount = isFly || isFrost ? 1 : buffs.shootCount;
  const ballsPerShot = isFly || isFrost ? 1 : isPow ? weapon.powBalls : buffs.ballCount;
  const effectiveShootMinus = isPow
    ? buffs.shootMinus * weapon.powMultiplier
    : buffs.shootMinus;
  const effectiveCraterR = isFly
    ? 0
    : isFrost
      ? 0
      : isPow
        ? weapon.powCraterRadius
        : weapon.craterRadius;
  const effectiveBlastR = isPow ? Math.round(weapon.blastRadius * 1.15) : weapon.blastRadius;
  const effectiveCritBonus = isPow ? weapon.powCritBonus : 0;

  let projIdx = 0;
  const windBefore = state.wind;

  for (let salvo = 0; salvo < shootCount; salvo += 1) {
    for (let b = 0; b < ballsPerShot; b += 1) {
      let speedMult = 1.0;
      let angleOff = 0;
      if (ballsPerShot === 3) {
        if (b === 1) {
          speedMult = 0.9;
          angleOff = -5;
        } else if (b === 2) {
          speedMult = 1.1;
          angleOff = 5;
        }
      } else if (ballsPerShot === 2 && b === 1) {
        speedMult = 1.04;
        angleOff = 3;
      }

      const ballParams = isFly
        ? { weight: 0.85, wind: 0.85, drag: 0.9, mass: 0.9 }
        : isFrost
          ? { weight: 1.0, wind: 1.0, drag: 1.0, mass: 1.0 }
          : {
              weight: weapon.weight,
              wind: weapon.wind,
              drag: weapon.drag,
              mass: weapon.mass,
            };

      const sim = simulateProjectile({
        startX: actor.x + facing * 18,
        startY: actor.y - 24,
        angleDeg: clampedAngle,
        facing,
        power: clampedPower,
        speedMultiplier: speedMult,
        angleOffsetDeg: angleOff,
        mapId: state.mapId,
        wind: state.wind,
        ball: ballParams,
        controlBall: buffs.controlBall && !isFly,
        shooterId: actor.id,
        shooterTeam: actor.team,
        ignoreEntities: isFly,
        terrain,
        actors: state.actors,
        crystalWalls: state.crystalWalls,
      });

      const hits: GunnyShotHit[] = [];
      let dug = false;

      if (isFly) {
        if (
          sim.hitType !== 'out_of_bounds' &&
          sim.impactX >= 36 &&
          sim.impactX <= GUNNY_WORLD.WORLD_WIDTH - 36 &&
          sim.impactY < GUNNY_WORLD.ABYSS_Y - 12
        ) {
          const landedY =
            terrain.findSurfaceNear(sim.impactX, sim.impactY - 6) ??
            Math.max(40, sim.impactY - 6);
          actor.x = Math.round(sim.impactX);
          actor.y = Math.round(landedY);
          pushBattleLog(
            state,
            'item',
            `${actor.displayName} đáp Máy Bay Giấy xuống (${actor.x}, ${actor.y})!`,
            actor.id,
          );
        } else {
          pushBattleLog(
            state,
            'info',
            `${actor.displayName} bay ra ngoài đấu trường, tự động quay về vị trí cũ!`,
            actor.id,
          );
        }
      } else if (sim.hitType === 'wall' && sim.hitWallId) {
        const wall = state.crystalWalls.find((w) => w.id === sim.hitWallId);
        if (wall) {
          const wallDmg = Math.max(
            90,
            Math.floor(actor.baseDamage * buffs.damagePlus * effectiveShootMinus),
          );
          wall.hp = Math.max(0, wall.hp - wallDmg);
          pushBattleLog(
            state,
            'shot',
            `${actor.displayName} bắn vỡ ${wallDmg} HP Tường Pha Lê!`,
            actor.id,
          );
          state.crystalWalls = state.crystalWalls.filter((w) => w.hp > 0);
        }
      } else if (sim.hitType !== 'out_of_bounds') {
        let suppressDig = isFrost || effectiveCraterR <= 0;
        const perBallDivisor = isPow && weapon.powBalls > 1 ? 1 / (weapon.powBalls * 0.72) : 1;

        for (const target of state.actors) {
          if (!target.alive) continue;
          const isWeakPoint =
            sim.hitWeakPoint === true && sim.hitEntityId === target.id;
          const dmgRes = computeBallDamage(
            actor,
            target,
            sim.impactX,
            sim.impactY,
            {
              blastRadius: effectiveBlastR,
              damagePlus: buffs.damagePlus,
              shootMinus: effectiveShootMinus * perBallDivisor,
              ignoreArmor: buffs.ignoreArmor,
              bonusCritPct: effectiveCritBonus,
              isFrostBall: isFrost,
              isWeakPointHit: isWeakPoint,
              applyBurn: isPow && weapon.powEffect === 'burn',
              applyFrostTurns: isFrost
                ? 2
                : isPow && weapon.powEffect === 'frost'
                  ? 1
                  : 0,
            },
            rng,
          );

          if (dmgRes.inRange) {
            if (target.statuses.noHoleTurns > 0) suppressDig = true;
            const hit = applyHitToTarget(state, actor, target, dmgRes, {
              applyFrostTurns: isFrost ? 2 : 1,
              isWeakPointHit: isWeakPoint,
            });
            hits.push(hit);
          }
        }

        if (!suppressDig) {
          const cleared = terrain.digCrater(
            sim.impactX,
            sim.impactY,
            effectiveCraterR,
          );
          if (cleared > 0) {
            dug = true;
            state.craters.push({
              x: Math.round(sim.impactX),
              y: Math.round(sim.impactY),
              radius: effectiveCraterR,
            });
          }
          settleActorsAfterBlast(state, terrain, actor, hits);
        }
      }

      const ballStyle: GunnyProjectileReplay['ballStyle'] = isFly
        ? 'fly'
        : isFrost
          ? 'frost'
          : isPow
            ? 'pow'
            : 'normal';

      projectiles.push({
        index: projIdx,
        delayMs: salvo * 460 + b * 90,
        ballStyle,
        guidedLock: sim.guidedLock,
        points: sim.points,
        impact: {
          x: Math.round(sim.impactX),
          y: Math.round(sim.impactY),
          hitType: sim.hitType,
          craterRadius: dug ? effectiveCraterR : 0,
          dug,
          hits,
        },
      });
      projIdx += 1;
    }
  }

  const totalShotDmg = projectiles.reduce(
    (sum, p) =>
      sum + p.impact.hits.reduce((hs, h) => hs + (h.damage > 0 ? h.damage : 0), 0),
    0,
  );
  const anyCrit = projectiles.some((p) => p.impact.hits.some((h) => h.isCrit));

  if (!isFly) {
    if (isPow) {
      pushBattleLog(
        state,
        anyCrit ? 'crit' : 'shot',
        `POW! ${actor.displayName} tung ${weapon.powName} (${clampedAngle} độ, lực ${clampedPower})${totalShotDmg > 0 ? ` gây ${totalShotDmg} sát thương!` : '!'}`,
        actor.id,
      );
    } else if (totalShotDmg > 0) {
      pushBattleLog(
        state,
        anyCrit ? 'crit' : 'shot',
        `${actor.displayName} bắn (${clampedAngle} độ, lực ${clampedPower}) gây ${totalShotDmg} sát thương${anyCrit ? ' (BẠO KÍCH!)' : ''}.`,
        actor.id,
      );
    } else if (!isFrost) {
      pushBattleLog(
        state,
        'shot',
        `${actor.displayName} bắn (${clampedAngle} độ, lực ${clampedPower}) trượt mục tiêu.`,
        actor.id,
      );
    }
  }

  const replay: GunnyShotReplay = {
    seq: nextSeq,
    shooterId: actor.id,
    shooterName: actor.displayName,
    weaponId: actor.weaponId,
    usedItems: [...buffs.usedItems],
    isPow,
    isFly,
    isFrost,
    angle: clampedAngle,
    power: clampedPower,
    facing,
    windBefore,
    projectiles,
  };
  state.lastShotReplay = replay;

  // Turn end: add Delay & Firing Dander (+25)
  if (!isPow && actor.alive) {
    addDander(actor, 25);
  }
  const timePenalty =
    Math.min(Math.max(0, Math.round(action.turnSecondsUsed ?? 5)), 20) * 15;
  actor.delay +=
    computeBaseDelay(actor.agility, actor.attack) +
    weapon.delay +
    buffs.usedItemDelay +
    timePenalty;

  if (!checkMatchWinner(state)) {
    advanceTurnQueue(state, rng, true);
  }

  state.rngState = rng.state;
  return { state, ok: true };
}

export function stepGunnyBotOrBoss(prevState: GunnyGameState): {
  state: GunnyGameState;
  acted: boolean;
} {
  if (prevState.phase === 'finished') {
    return { state: prevState, acted: false };
  }
  const active = prevState.actors.find((a) => a.id === prevState.activeActorId);
  if (!active || !active.alive || !active.isBot) {
    return { state: prevState, acted: false };
  }

  if (active.playerType === 'boss' || active.playerType === 'minion') {
    const state = cloneState(prevState);
    const rng = createGunnyRng(state.rngState);
    const terrain = buildMapTerrain(state.mapId, state.craters);
    const actor = state.actors.find((a) => a.id === state.activeActorId);
    if (!actor) return { state: prevState, acted: false };
    const nextSeq = (state.lastShotReplay?.seq ?? 0) + 1;

    const replay =
      actor.playerType === 'boss'
        ? executeBossTurn(state, terrain, actor, rng, nextSeq)
        : executeMinionTurn(state, terrain, actor, rng, nextSeq);
    state.lastShotReplay = replay;

    if (!checkMatchWinner(state)) {
      advanceTurnQueue(state, rng, actor.playerType === 'boss');
    }
    state.rngState = rng.state;
    return { state, acted: true };
  }

  // Standard Bot Gunner
  const terrain = buildMapTerrain(prevState.mapId, prevState.craters);
  const rng = createGunnyRng(prevState.rngState);
  const plan = planBotTurn(prevState, terrain, active, rng);

  let current = prevState;
  for (const act of plan.actions) {
    if (current.phase === 'finished') break;
    if (current.activeActorId !== active.id) break;
    const res = applyGunnyAction(current, act, active.id);
    if (res.ok) {
      current = res.state;
    }
  }
  return { state: current, acted: current !== prevState };
}

export function computeGunnyMatchSummary(
  state: GunnyGameState,
  myActorId: string,
  isOffline: boolean,
): GunnyMatchFinishSummary {
  const me =
    state.actors.find((a) => a.id === myActorId) ??
    state.actors.find((a) => a.team === 1 && !a.isBot) ??
    state.actors[0];
  const won = Boolean(me && state.winnerTeam === me.team);
  const mvp = [...state.actors]
    .filter((a) => a.team === state.winnerTeam)
    .sort((a, b) => b.damageDealt - a.damageDealt)[0];
  const bossCleared =
    state.mode === 'boss_raid' && state.winnerTeam === 1;
  const bossReward =
    bossCleared && state.bossId ? GUNNY_BOSSES[state.bossId].rewardScore : 0;

  const damage = me?.damageDealt ?? 0;
  const kills = me?.kills ?? 0;
  const pitKos = me?.pitKos ?? 0;
  const bestHit = me?.bestHit ?? 0;

  const score =
    Math.round(damage * 0.4) +
    kills * 250 +
    pitKos * 350 +
    (won ? 400 : 100) +
    bossReward;
  const eloDelta = isOffline
    ? won
      ? 18
      : -8
    : won
      ? bossCleared
        ? 32
        : 24
      : -14;

  return {
    mode: state.mode,
    mapId: state.mapId,
    bossId: state.bossId,
    won,
    winnerTeam: state.winnerTeam,
    mvpName: mvp?.displayName ?? me?.displayName ?? 'Xạ Thủ Gà',
    myDamageDealt: damage,
    myKills: kills,
    myPitKos: pitKos,
    myBestHit: bestHit,
    bossCleared,
    score,
    eloDelta,
    totalTurns: state.turnNumber,
    isOffline,
  };
}
