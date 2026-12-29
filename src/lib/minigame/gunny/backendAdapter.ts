import type {
  AvatarId,
  BossId,
  CraterRecord,
  GunnyAction,
  GunnyActorState,
  GunnyBattleLogEntry,
  GunnyBossEvent,
  GunnyBotDifficulty,
  GunnyCrystalWall,
  GunnyGameState,
  GunnyLeaderboardEntry,
  GunnyLeaderboardFilter,
  GunnyLeaderboardResponse,
  GunnyLeaderboardSort,
  GunnyMatchHistoryItem,
  GunnyMode,
  GunnyPhase,
  GunnyPlayerType,
  GunnyProjectileReplay,
  GunnyRoomPlayerSummary,
  GunnyRoomSnapshot,
  GunnyRoomStatus,
  GunnyShotHit,
  GunnyShotReplay,
  ItemId,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { createInitialItemCharges } from '@/lib/minigame/gunny/weapons';

type AnyRec = Record<string, unknown>;

const VALID_WEAPONS = new Set<WeaponId>([
  'lugach',
  'samset',
  'phao',
  'phitieu',
  'luudan',
  'tulanh',
  'boomerang',
  'ronglua',
]);

const VALID_MAPS = new Set<MapId>([
  'bridge',
  'gulu',
  'antcave',
  'icepeak',
  'volcano',
]);

const VALID_BOSSES = new Set<BossId>(['ant_queen', 'gulu_king', 'mathias']);

const VALID_AVATARS = new Set<AvatarId>(['knight', 'mage', 'ranger', 'cyber']);

const VALID_ITEMS = new Set<ItemId>([
  'add_two',
  'add_one',
  'triple',
  'dmg_50',
  'dmg_40',
  'dmg_30',
  'dmg_20',
  'dmg_10',
  'fly',
  'frost',
  'heal',
  'hide',
  'guide',
  'pierce',
  'no_hole',
  'vane',
]);

function asRec(val: unknown): AnyRec | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as AnyRec)
    : null;
}

function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function asBool(val: unknown, fallback = false): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function normalizeWeaponId(val: unknown): WeaponId {
  const s = asStr(val, 'luudan') as WeaponId;
  return VALID_WEAPONS.has(s) ? s : 'luudan';
}

export function normalizeMapId(val: unknown): MapId {
  const s = asStr(val, 'bridge') as MapId;
  return VALID_MAPS.has(s) ? s : 'bridge';
}

export function normalizeBossId(val: unknown): BossId | undefined {
  const s = asStr(val) as BossId;
  return VALID_BOSSES.has(s) ? s : undefined;
}

export function normalizeAvatarId(val: unknown): AvatarId {
  const s = asStr(val, 'knight') as AvatarId;
  return VALID_AVATARS.has(s) ? s : 'knight';
}

export function normalizeMode(val: unknown): GunnyMode {
  const s = asStr(val, 'solo_pvp');
  if (s === 'boss_raid' || s === 'online_pvp' || s === 'solo_pvp') return s;
  if (s === 'online') return 'online_pvp';
  if (s === 'boss') return 'boss_raid';
  return 'solo_pvp';
}

export function normalizeDifficulty(val: unknown): GunnyBotDifficulty {
  const s = asStr(val, 'medium');
  if (s === 'easy' || s === 'hard') return s;
  return 'medium';
}

function normalizeItemList(raw: unknown): ItemId[] {
  if (!Array.isArray(raw)) return [];
  const out: ItemId[] = [];
  for (const x of raw) {
    const id = asStr(x) as ItemId;
    if (VALID_ITEMS.has(id)) out.push(id);
  }
  return out;
}

function normalizeItemCharges(raw: unknown): Partial<Record<ItemId, number>> {
  const base = createInitialItemCharges();
  const rec = asRec(raw);
  if (!rec) return base;
  for (const [k, v] of Object.entries(rec)) {
    const id = k as ItemId;
    if (VALID_ITEMS.has(id)) {
      base[id] = Math.max(0, Math.floor(asNum(v, 0)));
    }
  }
  return base;
}

function normalizeActor(raw: unknown, idx: number): GunnyActorState {
  const r = asRec(raw) ?? {};
  const pTypeRaw = asStr(r.playerType, 'bot');
  const playerType: GunnyPlayerType =
    pTypeRaw === 'user' ||
    pTypeRaw === 'guest' ||
    pTypeRaw === 'bot' ||
    pTypeRaw === 'boss' ||
    pTypeRaw === 'minion'
      ? pTypeRaw
      : 'bot';
  const statusesRec = asRec(r.statuses) ?? {};
  const buffsRec = asRec(r.turnBuffs) ?? {};
  const weakRec = asRec(r.bossWeakPointRect);
  const facingRaw = asNum(r.facing, 1);
  const teamRaw = asNum(r.team, 1);
  const rageRaw = asStr(r.bossRageState);
  const koRaw = asStr(r.koReason);
  const ballModeRaw = asStr(buffsRec.ballMode, 'normal');

  return {
    id: asStr(r.id, `actor_${idx}`),
    playerType,
    playerId: typeof r.playerId === 'string' ? r.playerId : null,
    displayName: asStr(r.displayName, `Xạ Thủ ${idx + 1}`),
    team: teamRaw === 2 ? 2 : 1,
    isBot: asBool(r.isBot, playerType !== 'user' && playerType !== 'guest'),
    botDifficulty: r.botDifficulty
      ? normalizeDifficulty(r.botDifficulty)
      : undefined,
    weaponId: normalizeWeaponId(r.weaponId),
    avatarId: normalizeAvatarId(r.avatarId),
    bossId: normalizeBossId(r.bossId),
    minionKind:
      r.minionKind === 'worker_ant' ||
      r.minionKind === 'gulu_guard' ||
      r.minionKind === 'bombling'
        ? r.minionKind
        : undefined,
    x: asNum(r.x, 300),
    y: asNum(r.y, 450),
    facing: facingRaw < 0 ? -1 : 1,
    angle: asNum(r.angle, 40),
    lastPower: typeof r.lastPower === 'number' ? r.lastPower : null,
    hp: asNum(r.hp, GUNNY_WORLD.BASE_HP),
    maxHp: asNum(r.maxHp, GUNNY_WORLD.BASE_HP),
    alive: asBool(r.alive, asNum(r.hp, 1) > 0),
    koReason:
      koRaw === 'damage' ||
      koRaw === 'abyss' ||
      koRaw === 'wipe' ||
      koRaw === 'self_destruct'
        ? koRaw
        : undefined,
    grade: asNum(r.grade, GUNNY_WORLD.BASE_GRADE),
    baseDamage: asNum(r.baseDamage, 225),
    baseGuard: asNum(r.baseGuard, GUNNY_WORLD.BASE_GUARD),
    attack: asNum(r.attack, GUNNY_WORLD.BASE_ATTACK),
    defence: asNum(r.defence, GUNNY_WORLD.BASE_DEFENCE),
    agility: asNum(r.agility, GUNNY_WORLD.BASE_AGILITY),
    lucky: asNum(r.lucky, GUNNY_WORLD.BASE_LUCKY),
    delay: asNum(r.delay, 0),
    energy: asNum(r.energy, 240),
    maxEnergy: asNum(r.maxEnergy, 240),
    dander: Math.max(0, Math.min(GUNNY_WORLD.MAX_DANDER, asNum(r.dander, 0))),
    powActive: asBool(r.powActive, false),
    flyCooldown: Math.max(0, Math.floor(asNum(r.flyCooldown, 0))),
    itemCharges: normalizeItemCharges(r.itemCharges),
    statuses: {
      frozenTurns: Math.max(0, Math.floor(asNum(statusesRec.frozenTurns, 0))),
      hideTurns: Math.max(0, Math.floor(asNum(statusesRec.hideTurns, 0))),
      noHoleTurns: Math.max(0, Math.floor(asNum(statusesRec.noHoleTurns, 0))),
      burnTurns: Math.max(0, Math.floor(asNum(statusesRec.burnTurns, 0))),
      burnDamage: Math.max(0, Math.floor(asNum(statusesRec.burnDamage, 0))),
      sealTurns: Math.max(0, Math.floor(asNum(statusesRec.sealTurns, 0))),
      fatigueTurns: Math.max(0, Math.floor(asNum(statusesRec.fatigueTurns, 0))),
      armorBuffTurns: Math.max(
        0,
        Math.floor(asNum(statusesRec.armorBuffTurns, 0)),
      ),
    },
    turnBuffs: {
      shootCount: Math.max(1, Math.floor(asNum(buffsRec.shootCount, 1))),
      ballCount: Math.max(1, Math.floor(asNum(buffsRec.ballCount, 1))),
      damagePlus: asNum(buffsRec.damagePlus, 1),
      shootMinus: asNum(buffsRec.shootMinus, 1),
      controlBall: asBool(buffsRec.controlBall, false),
      ignoreArmor: asBool(buffsRec.ignoreArmor, false),
      ballMode:
        ballModeRaw === 'fly' ||
        ballModeRaw === 'frost' ||
        ballModeRaw === 'pow'
          ? ballModeRaw
          : 'normal',
      usedItems: normalizeItemList(buffsRec.usedItems),
      usedItemDelay: asNum(buffsRec.usedItemDelay, 0),
    },
    damageDealt: asNum(r.damageDealt, 0),
    kills: asNum(r.kills, 0),
    pitKos: asNum(r.pitKos, 0),
    bestHit: asNum(r.bestHit, 0),
    bossKilled: asBool(r.bossKilled, false),
    bossCycleIndex:
      typeof r.bossCycleIndex === 'number' ? r.bossCycleIndex : undefined,
    bossRageState:
      rageRaw === 'idle' || rageRaw === 'charging' || rageRaw === 'stunned'
        ? rageRaw
        : undefined,
    bossRageDamageTaken:
      typeof r.bossRageDamageTaken === 'number'
        ? r.bossRageDamageTaken
        : undefined,
    bossSweepSide:
      r.bossSweepSide === -1 || r.bossSweepSide === 1
        ? r.bossSweepSide
        : undefined,
    bossWeakPointRect: weakRec
      ? {
          x: asNum(weakRec.x, 0),
          y: asNum(weakRec.y, 0),
          width: asNum(weakRec.width, 72),
          height: asNum(weakRec.height, 48),
        }
      : null,
    connected: asBool(r.connected, true),
    ready: asBool(r.ready, true),
  };
}

function normalizeShotReplay(raw: unknown): GunnyShotReplay | null {
  const r = asRec(raw);
  if (!r) return null;
  const projectilesRaw = Array.isArray(r.projectiles) ? r.projectiles : [];
  const projectiles: GunnyProjectileReplay[] = projectilesRaw.map((p, idx) => {
    const pr = asRec(p) ?? {};
    const imp = asRec(pr.impact) ?? {};
    const ptsRaw = Array.isArray(pr.points) ? pr.points : [];
    const hitsRaw = Array.isArray(imp.hits) ? imp.hits : [];
    const styleRaw = asStr(pr.ballStyle, 'normal');
    const hitTypeRaw = asStr(imp.hitType, 'terrain');
    return {
      index: asNum(pr.index, idx),
      delayMs: asNum(pr.delayMs, idx * 240),
      ballStyle:
        styleRaw === 'pow' ||
        styleRaw === 'fly' ||
        styleRaw === 'frost' ||
        styleRaw === 'acid' ||
        styleRaw === 'boss_cannon'
          ? styleRaw
          : 'normal',
      guidedLock: asBool(pr.guidedLock, false),
      points: ptsRaw.map((pt) => {
        const ptr = asRec(pt) ?? {};
        return {
          x: asNum(ptr.x, 0),
          y: asNum(ptr.y, 0),
          t: asNum(ptr.t, 0),
        };
      }),
      impact: {
        x: asNum(imp.x, 0),
        y: asNum(imp.y, 0),
        hitType:
          hitTypeRaw === 'entity' ||
          hitTypeRaw === 'out_of_bounds' ||
          hitTypeRaw === 'wall'
            ? hitTypeRaw
            : 'terrain',
        craterRadius: asNum(imp.craterRadius, 0),
        dug: asBool(imp.dug, false),
        hits: hitsRaw.map((h): GunnyShotHit => {
          const hr = asRec(h) ?? {};
          return {
            targetId: asStr(hr.targetId),
            damage: asNum(hr.damage, 0),
            isCrit: asBool(hr.isCrit, false),
            thawed: hr.thawed === true ? true : undefined,
            froze: hr.froze === true ? true : undefined,
            burned: hr.burned === true ? true : undefined,
            sealed: hr.sealed === true ? true : undefined,
            killed: hr.killed === true ? true : undefined,
            abyssKo: hr.abyssKo === true ? true : undefined,
            weakPointHit: hr.weakPointHit === true ? true : undefined,
            newHp: asNum(hr.newHp, 0),
            newX: asNum(hr.newX, 0),
            newY: asNum(hr.newY, 0),
          };
        }),
      },
    };
  });

  const bossEventsRaw = Array.isArray(r.bossEvents) ? r.bossEvents : [];
  const bossEvents: GunnyBossEvent[] | undefined =
    bossEventsRaw.length > 0
      ? bossEventsRaw.map((ev) => {
          const er = asRec(ev) ?? {};
          return {
            kind: asStr(er.kind, 'quake') as GunnyBossEvent['kind'],
            label: asStr(er.label, ''),
            x: typeof er.x === 'number' ? er.x : undefined,
            y: typeof er.y === 'number' ? er.y : undefined,
            damage: typeof er.damage === 'number' ? er.damage : undefined,
            targetIds: Array.isArray(er.targetIds)
              ? er.targetIds.map((id) => String(id))
              : undefined,
          };
        })
      : undefined;

  return {
    seq: asNum(r.seq, 0),
    shooterId: asStr(r.shooterId),
    shooterName: asStr(r.shooterName),
    weaponId: normalizeWeaponId(r.weaponId),
    usedItems: normalizeItemList(r.usedItems),
    isPow: asBool(r.isPow, false),
    isFly: asBool(r.isFly, false),
    isFrost: asBool(r.isFrost, false),
    angle: asNum(r.angle, 45),
    power: asNum(r.power, 50),
    facing: asNum(r.facing, 1) < 0 ? -1 : 1,
    windBefore: asNum(r.windBefore, 0),
    projectiles,
    bossEvents,
  };
}

export function normalizeGunnyGameState(raw: unknown): GunnyGameState | null {
  const r = asRec(raw);
  if (!r) return null;
  const phaseRaw = asStr(r.phase, 'aiming');
  const phase: GunnyPhase =
    phaseRaw === 'resolving' || phaseRaw === 'finished' ? phaseRaw : 'aiming';
  const actorsRaw = Array.isArray(r.actors) ? r.actors : [];
  const actors = actorsRaw.map((a, idx) => normalizeActor(a, idx));
  const cratersRaw = Array.isArray(r.craters) ? r.craters : [];
  const craters: CraterRecord[] = cratersRaw.map((c) => {
    const cr = asRec(c) ?? {};
    return {
      x: asNum(cr.x, 0),
      y: asNum(cr.y, 0),
      radius: asNum(cr.radius, 32),
    };
  });
  const wallsRaw = Array.isArray(r.crystalWalls) ? r.crystalWalls : [];
  const crystalWalls: GunnyCrystalWall[] = wallsRaw.map((w, idx) => {
    const wr = asRec(w) ?? {};
    return {
      id: asStr(wr.id, `wall_${idx}`),
      x: asNum(wr.x, 900),
      y: asNum(wr.y, 350),
      width: asNum(wr.width, 32),
      height: asNum(wr.height, 210),
      hp: asNum(wr.hp, 500),
      maxHp: asNum(wr.maxHp, 500),
    };
  });
  const logRaw = Array.isArray(r.battleLog) ? r.battleLog : [];
  const battleLog: GunnyBattleLogEntry[] = logRaw.map((l, idx) => {
    const lr = asRec(l) ?? {};
    const kindRaw = asStr(lr.kind, 'info');
    return {
      seq: asNum(lr.seq, idx + 1),
      turn: asNum(lr.turn, 1),
      actorId: typeof lr.actorId === 'string' ? lr.actorId : undefined,
      kind:
        kindRaw === 'shot' ||
        kindRaw === 'crit' ||
        kindRaw === 'abyss' ||
        kindRaw === 'boss' ||
        kindRaw === 'item' ||
        kindRaw === 'system'
          ? kindRaw
          : 'info',
      text: asStr(lr.text, ''),
    };
  });

  const windTenths = Math.round(
    typeof r.windTenths === 'number'
      ? r.windTenths
      : asNum(r.wind, 0) * 10,
  );
  const winnerTeamRaw = asNum(r.winnerTeam, 0);

  return {
    matchId: asStr(r.matchId, `gunny_${Date.now()}`),
    mode: normalizeMode(r.mode),
    mapId: normalizeMapId(r.mapId),
    bossId: normalizeBossId(r.bossId),
    terrainSeed: asNum(r.terrainSeed, 1337),
    rngState: asNum(r.rngState, 1337),
    phase,
    turnNumber: Math.max(1, Math.floor(asNum(r.turnNumber, 1))),
    roundNumber: Math.max(1, Math.floor(asNum(r.roundNumber, 1))),
    activeActorId: asStr(r.activeActorId, actors[0]?.id ?? ''),
    windTenths,
    nextWindTenths: Math.round(asNum(r.nextWindTenths, windTenths)),
    wind: Math.round(windTenths) / 10,
    turnStartedAt: asNum(r.turnStartedAt, Date.now()),
    turnTimeLimitSec: asNum(
      r.turnTimeLimitSec,
      GUNNY_WORLD.DEFAULT_TURN_SECONDS,
    ),
    actors,
    craters,
    crystalWalls,
    lastShotReplay: normalizeShotReplay(r.lastShotReplay),
    bossBannerAlert:
      typeof r.bossBannerAlert === 'string' ? r.bossBannerAlert : null,
    winnerTeam: winnerTeamRaw === 1 ? 1 : winnerTeamRaw === 2 ? 2 : null,
    winnerActorId:
      typeof r.winnerActorId === 'string' ? r.winnerActorId : null,
    finishedReason:
      typeof r.finishedReason === 'string' ? r.finishedReason : null,
    battleLog,
    startedAt: asStr(r.startedAt, new Date().toISOString()),
    finishedAt: typeof r.finishedAt === 'string' ? r.finishedAt : null,
  };
}

export function normalizeGunnyRoomSnapshot(
  raw: unknown,
): GunnyRoomSnapshot | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const r = asRec(outer.room) ?? outer;
  const id = asStr(r.id);
  if (!id) return null;

  const statusRaw = asStr(r.status, 'waiting');
  const status: GunnyRoomStatus =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';
  const playersRaw = Array.isArray(r.players) ? r.players : [];
  const players: GunnyRoomPlayerSummary[] = playersRaw.map((p, idx) => {
    const pr = asRec(p) ?? {};
    const pType = asStr(pr.playerType, 'bot');
    return {
      id: asStr(pr.id, `p_${idx}`),
      playerType:
        pType === 'user' || pType === 'guest' || pType === 'bot'
          ? pType
          : 'bot',
      playerId: typeof pr.playerId === 'string' ? pr.playerId : null,
      displayName: asStr(pr.displayName, `Xạ Thủ ${idx + 1}`),
      team: asNum(pr.team, 1) === 2 ? 2 : 1,
      weaponId: normalizeWeaponId(pr.weaponId),
      avatarId: normalizeAvatarId(pr.avatarId),
      isHost: asBool(pr.isHost, idx === 0),
      isBot: asBool(pr.isBot, pType === 'bot'),
      botDifficulty: pr.botDifficulty
        ? normalizeDifficulty(pr.botDifficulty)
        : undefined,
      ready: asBool(pr.ready, true),
      connected: asBool(pr.connected, true),
    };
  });

  return {
    id,
    version: typeof r.version === 'number' ? r.version : null,
    roomCode: asStr(r.roomCode, id.slice(0, 6).toUpperCase()),
    status,
    mode: normalizeMode(r.mode),
    mapId: normalizeMapId(r.mapId),
    bossId: normalizeBossId(r.bossId),
    maxPlayers: Math.max(2, Math.min(4, Math.floor(asNum(r.maxPlayers, 2)))),
    botDifficulty: normalizeDifficulty(r.botDifficulty),
    isPrivate: asBool(r.isPrivate, false),
    hostActorId: asStr(r.hostActorId, players[0]?.id ?? ''),
    myActorId: typeof r.myActorId === 'string' ? r.myActorId : null,
    players,
    gameState: normalizeGunnyGameState(r.gameState ?? r.state),
    createdAt: asStr(r.createdAt, new Date().toISOString()),
    updatedAt: asStr(r.updatedAt, new Date().toISOString()),
  };
}

export function normalizeGunnyLeaderboardPayload(
  raw: unknown,
  params: {
    filter: GunnyLeaderboardFilter;
    sort: GunnyLeaderboardSort;
    limit: number;
    offset: number;
  },
): GunnyLeaderboardResponse {
  const rec = asRec(raw) ?? {};
  const entriesRaw = Array.isArray(rec.entries) ? rec.entries : [];
  const parseEntry = (
    item: unknown,
    fallbackRank: number,
  ): GunnyLeaderboardEntry => {
    const r = asRec(item) ?? {};
    const pType = asStr(r.playerType, 'guest');
    return {
      rank: asNum(r.rank, fallbackRank),
      playerType: pType === 'user' ? 'user' : 'guest',
      playerId: asStr(r.playerId),
      displayName: asStr(r.displayName, 'Xạ Thủ Ẩn Danh'),
      eloRating: asNum(r.eloRating, 1200),
      gamesPlayed: asNum(r.gamesPlayed, 0),
      wins: asNum(r.wins, 0),
      bossClears: asNum(r.bossClears, 0),
      totalDamage: asNum(r.totalDamage, 0),
      pitKos: asNum(r.pitKos, 0),
      bestHit: asNum(r.bestHit, 0),
      bestScore: asNum(r.bestScore, 0),
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : undefined,
    };
  };

  const entries = entriesRaw.map((item, idx) =>
    parseEntry(item, params.offset + idx + 1),
  );
  const myEntry = rec.myEntry ? parseEntry(rec.myEntry, 0) : null;

  return {
    entries,
    myEntry,
    total: asNum(rec.total, entries.length),
    filter: params.filter,
    sort: params.sort,
    limit: params.limit,
    offset: params.offset,
  };
}

export function normalizeGunnyHistoryPayload(
  raw: unknown,
): GunnyMatchHistoryItem[] {
  const rec = asRec(raw);
  const list = Array.isArray(raw)
    ? raw
    : rec && Array.isArray(rec.matches)
      ? rec.matches
      : rec && Array.isArray(rec.items)
        ? rec.items
        : [];

  return list.map((item, idx) => {
    const r = asRec(item) ?? {};
    return {
      id: asStr(r.id, `match_${idx}`),
      roomCode: asStr(r.roomCode, ''),
      mode: normalizeMode(r.mode),
      mapId: normalizeMapId(r.mapId),
      bossId: normalizeBossId(r.bossId) ?? null,
      won: asBool(r.won, asNum(r.placement, 2) === 1),
      placement: asNum(r.placement, 1),
      weaponId: normalizeWeaponId(r.weaponId),
      avatarId: normalizeAvatarId(r.avatarId),
      damageDealt: asNum(r.damageDealt, 0),
      kills: asNum(r.kills, 0),
      pitKos: asNum(r.pitKos, 0),
      bossKilled: asBool(r.bossKilled, false),
      score: asNum(r.score, 0),
      eloDelta: asNum(r.eloDelta, 0),
      totalTurns: asNum(r.totalTurns, 0),
      durationSeconds: asNum(r.durationSeconds, 0),
      finishedAt: asStr(r.finishedAt, new Date().toISOString()),
    };
  });
}

export function serializeGunnyAction(action: GunnyAction): Record<string, unknown> {
  switch (action.type) {
    case 'move':
      return {
        type: 'move',
        direction: action.direction,
        steps: action.steps,
      };
    case 'use_item':
      return {
        type: 'use_item',
        itemId: action.itemId,
      };
    case 'toggle_pow':
      return {
        type: 'toggle_pow',
      };
    case 'fire':
      return {
        type: 'fire',
        angle: action.angle,
        power: action.power,
        ...(action.facing !== undefined ? { facing: action.facing } : {}),
        ...(action.turnSecondsUsed !== undefined
          ? { turnSecondsUsed: action.turnSecondsUsed }
          : {}),
      };
    case 'skip':
      return {
        type: 'skip',
        ...(action.turnSecondsUsed !== undefined
          ? { turnSecondsUsed: action.turnSecondsUsed }
          : {}),
      };
  }
}
