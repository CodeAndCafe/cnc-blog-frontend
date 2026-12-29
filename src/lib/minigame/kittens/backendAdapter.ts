import {
  computeBombRiskPct,
  getDefaultKittensRules,
  getDefaultKittensThemeForMode,
  getKittensCardSpec,
  KITTENS_ALL_CARD_CODES,
} from '@/lib/minigame/kittens/decks';
import type {
  KittensAvatarId,
  KittensCard,
  KittensCardCode,
  KittensComboKind,
  KittensDifficulty,
  KittensDisplayCardCode,
  KittensEmoteId,
  KittensHistoryItem,
  KittensLeaderboardEntry,
  KittensLeaderboardFilter,
  KittensLeaderboardModeFilter,
  KittensLeaderboardResponse,
  KittensMatchState,
  KittensMode,
  KittensPendingAction,
  KittensPhase,
  KittensPlayerState,
  KittensPlayerType,
  KittensRoomPlayerSummary,
  KittensRoomSnapshot,
  KittensRoomStatus,
  KittensRoomSummary,
  KittensRulesConfig,
  KittensStanding,
  KittensTableTheme,
} from '@/lib/minigame/kittens/types';

type AnyRec = Record<string, unknown>;

const VALID_MODES = new Set<KittensMode>(['classic', 'imploding', 'chaos']);
const VALID_THEMES = new Set<KittensTableTheme>([
  'cat_cafe',
  'neon_lab',
  'bomb_bunker',
]);
const VALID_AVATARS = new Set<KittensAvatarId>([
  'bomber',
  'defuser',
  'ninja',
  'wizard',
  'taco',
  'king',
]);
const VALID_DIFFS = new Set<KittensDifficulty>(['easy', 'medium', 'hard']);
const VALID_PHASES = new Set<KittensPhase>([
  'waiting_turn',
  'nope_window',
  'awaiting_favor_give',
  'awaiting_defuse_place',
  'awaiting_imploding_place',
  'awaiting_alter_future',
  'awaiting_bury_place',
  'match_over',
]);
const VALID_EMOTES = new Set<KittensEmoteId>([
  'sweat',
  'boom',
  'nope',
  'evil',
  'cat',
  'gg',
]);
const VALID_CARD_CODES = new Set<string>([...KITTENS_ALL_CARD_CODES, 'blind']);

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

export function normalizeKittensMode(val: unknown): KittensMode {
  const s = asStr(val, 'classic') as KittensMode;
  return VALID_MODES.has(s) ? s : 'classic';
}

export function normalizeKittensTheme(
  val: unknown,
  mode: KittensMode,
): KittensTableTheme {
  const s = asStr(val) as KittensTableTheme;
  return VALID_THEMES.has(s) ? s : getDefaultKittensThemeForMode(mode);
}

export function normalizeKittensAvatar(val: unknown): KittensAvatarId {
  const s = asStr(val, 'bomber') as KittensAvatarId;
  return VALID_AVATARS.has(s) ? s : 'bomber';
}

export function normalizeKittensDifficulty(val: unknown): KittensDifficulty {
  const s = asStr(val, 'medium') as KittensDifficulty;
  return VALID_DIFFS.has(s) ? s : 'medium';
}

function normalizeCard(raw: unknown): KittensCard | null {
  const r = asRec(raw);
  if (!r) return null;
  const id = asStr(r.id);
  const codeRaw = asStr(r.code);
  if (!id || !codeRaw || !VALID_CARD_CODES.has(codeRaw)) return null;
  const code = codeRaw as KittensDisplayCardCode;
  const spec = getKittensCardSpec(code);
  const out: KittensCard = {
    id,
    code,
    category: spec.category,
  };
  if (typeof r.faceUp === 'boolean') out.faceUp = r.faceUp;
  if (typeof r.blindHidden === 'boolean') out.blindHidden = r.blindHidden;
  else if (code === 'blind') out.blindHidden = true;
  return out;
}

function normalizeCards(raw: unknown): KittensCard[] {
  if (!Array.isArray(raw)) return [];
  const out: KittensCard[] = [];
  for (const item of raw) {
    const c = normalizeCard(item);
    if (c) out.push(c);
  }
  return out;
}

function normalizeRules(raw: unknown, mode: KittensMode): KittensRulesConfig {
  const r = asRec(raw);
  if (!r) return getDefaultKittensRules(mode);
  return getDefaultKittensRules(mode, {
    turnTimeoutSec: asNum(r.turnTimeoutSec, 20),
    nopeWindowMs: asNum(r.nopeWindowMs, 4_000),
  });
}

function normalizePendingAction(raw: unknown): KittensPendingAction | null {
  const r = asRec(raw);
  if (!r) return null;
  const actorId = asStr(r.actorId);
  if (!actorId) return null;
  const kindRaw = asStr(r.kind);
  const kind =
    kindRaw === 'play_combo' || kindRaw.startsWith('combo_')
      ? 'play_combo'
      : 'play_card';
  const comboRaw = asStr(
    r.comboKind,
    kindRaw === 'combo_pair'
      ? 'pair'
      : kindRaw === 'combo_triple'
        ? 'triple'
        : kindRaw === 'combo_five'
          ? 'five'
          : '',
  );
  const comboKind: KittensComboKind | undefined =
    comboRaw === 'pair' || comboRaw === 'triple' || comboRaw === 'five'
      ? comboRaw
      : undefined;
  const cardCodeRaw = asStr(r.cardCode);
  const requestedRaw = asStr(r.requestedCode);

  let nopeChainActorIds: string[] = [];
  if (Array.isArray(r.nopeChainActorIds)) {
    nopeChainActorIds = r.nopeChainActorIds.filter(
      (v): v is string => typeof v === 'string',
    );
  } else if (Array.isArray(r.nopeChain)) {
    nopeChainActorIds = r.nopeChain
      .map((step) => asStr(asRec(step)?.actorId))
      .filter((v) => v.length > 0);
  }

  return {
    id: asStr(r.id, `pending_${actorId}`),
    kind,
    actorId,
    lastInterrupterId: asStr(r.lastInterrupterId ?? r.lastActorId, actorId),
    cardCode:
      cardCodeRaw &&
      VALID_CARD_CODES.has(cardCodeRaw) &&
      cardCodeRaw !== 'blind'
        ? (cardCodeRaw as KittensCardCode)
        : undefined,
    cardIds: Array.isArray(r.cardIds)
      ? r.cardIds.filter((v): v is string => typeof v === 'string')
      : [],
    comboKind,
    targetPlayerId:
      typeof r.targetPlayerId === 'string' && r.targetPlayerId
        ? r.targetPlayerId
        : undefined,
    requestedCode:
      requestedRaw &&
      VALID_CARD_CODES.has(requestedRaw) &&
      requestedRaw !== 'blind'
        ? (requestedRaw as KittensCardCode)
        : undefined,
    discardCardId:
      typeof r.discardCardId === 'string' && r.discardCardId
        ? r.discardCardId
        : undefined,
    nopeCount: Math.max(0, Math.floor(asNum(r.nopeCount, 0))),
    nopeChainActorIds,
    passedActorIds: Array.isArray(r.passedActorIds)
      ? r.passedActorIds.filter((v): v is string => typeof v === 'string')
      : [],
    deadlineMs: asNum(r.deadlineMs ?? r.nopeDeadlineMs, Date.now() + 4_000),
  };
}

export function normalizeKittensMatchState(
  raw: unknown,
): KittensMatchState | null {
  const r = asRec(raw);
  if (!r) return null;

  const mode = normalizeKittensMode(r.mode);
  const rules = normalizeRules(
    r.rules ?? {
      turnTimeoutSec: r.turnTimeoutSec,
      nopeWindowMs: r.nopeWindowMs,
    },
    mode,
  );
  const phaseRaw = asStr(r.phase, 'waiting_turn') as KittensPhase;
  const phase: KittensPhase = VALID_PHASES.has(phaseRaw)
    ? phaseRaw
    : 'waiting_turn';

  const playersRaw = Array.isArray(r.players) ? r.players : [];
  const players: KittensPlayerState[] = playersRaw.map((item, idx) => {
    const p = asRec(item) ?? {};
    const hand = normalizeCards(p.hand);
    const pTypeRaw = asStr(p.playerType, 'guest');
    const playerType: KittensPlayerType =
      pTypeRaw === 'user' || pTypeRaw === 'guest' || pTypeRaw === 'bot'
        ? pTypeRaw
        : 'guest';
    const elimRaw = p.eliminatedBy;
    const eliminatedBy =
      elimRaw === 'exploding_kitten' || elimRaw === 'imploding_kitten'
        ? elimRaw
        : null;
    const alive =
      typeof p.alive === 'boolean'
        ? p.alive
        : typeof p.eliminated === 'boolean'
          ? !p.eliminated
          : true;

    return {
      id: asStr(p.id, `p_${idx}`),
      seatIndex: asNum(p.seatIndex, idx),
      playerType,
      playerId: typeof p.playerId === 'string' ? p.playerId : null,
      displayName: asStr(p.displayName, `Cat ${idx + 1}`),
      avatarId: normalizeKittensAvatar(p.avatarId),
      isAi: asBool(p.isAi ?? p.isBot, playerType === 'bot'),
      aiDifficulty: p.aiDifficulty
        ? normalizeKittensDifficulty(p.aiDifficulty)
        : undefined,
      hand,
      cardCount: Math.max(
        hand.length,
        Math.floor(asNum(p.cardCount, hand.length)),
      ),
      alive,
      isBlind: asBool(p.isBlind, false),
      eliminatedOrder: asNum(p.eliminatedOrder, 0),
      eliminatedBy,
      defusesUsed: asNum(p.defusesUsed, 0),
      nopesPlayed: asNum(p.nopesPlayed, 0),
      combosPlayed: asNum(p.combosPlayed, 0),
      cardsDrawn: asNum(p.cardsDrawn, 0),
      connected: asBool(p.connected, true),
      ready: asBool(p.ready, true),
      isHost: asBool(p.isHost, idx === 0),
    };
  });

  const discardPile = normalizeCards(r.discardPile);
  const topCardPublic = normalizeCard(r.topCardPublic);
  const drawPileCount = Math.max(0, Math.floor(asNum(r.drawPileCount, 0)));
  const explodingRemaining = Math.max(
    0,
    Math.floor(asNum(r.explodingRemaining, 0)),
  );
  const bombChancePct =
    typeof r.bombChancePct === 'number'
      ? Math.max(0, Math.min(100, Math.round(r.bombChancePct)))
      : computeBombRiskPct(drawPileCount, explodingRemaining, topCardPublic);

  const standings: KittensStanding[] = (
    Array.isArray(r.standings) ? r.standings : []
  ).map((item, idx) => {
    const s = asRec(item) ?? {};
    const elimRaw = s.eliminatedBy;
    return {
      playerId: asStr(s.playerId),
      displayName: asStr(s.displayName, `Cat ${idx + 1}`),
      avatarId: normalizeKittensAvatar(s.avatarId),
      rank: asNum(s.rank ?? s.finalRank, idx + 1),
      survived: asBool(s.survived, idx === 0),
      defusesUsed: asNum(s.defusesUsed, 0),
      nopesPlayed: asNum(s.nopesPlayed, 0),
      combosPlayed: asNum(s.combosPlayed, 0),
      cardsDrawn: asNum(s.cardsDrawn, 0),
      eliminatedBy:
        elimRaw === 'exploding_kitten' || elimRaw === 'imploding_kitten'
          ? elimRaw
          : null,
      isAi: asBool(s.isAi, false),
      eloDelta: typeof s.eloDelta === 'number' ? s.eloDelta : undefined,
    };
  });

  const emoteRec = asRec(r.lastEmote);
  const calloutRec = asRec(r.lastCallout);

  const actionLog = (Array.isArray(r.actionLog) ? r.actionLog : []).map(
    (item, idx) => {
      const e = asRec(item) ?? {};
      const codeRaw = asStr(e.code ?? e.cardCode);
      return {
        seq: asNum(e.seq, idx + 1),
        turn: asNum(e.turn, 0),
        actorId: typeof e.actorId === 'string' ? e.actorId : undefined,
        actorName: typeof e.actorName === 'string' ? e.actorName : undefined,
        kind: asStr(
          e.kind,
          'system',
        ) as KittensMatchState['actionLog'][number]['kind'],
        code:
          codeRaw && VALID_CARD_CODES.has(codeRaw) && codeRaw !== 'blind'
            ? (codeRaw as KittensCardCode)
            : undefined,
        callout: typeof e.callout === 'string' ? e.callout : undefined,
        text: asStr(e.text),
      };
    },
  );

  const currentIdx = Math.max(
    0,
    Math.min(
      Math.max(0, players.length - 1),
      Math.floor(asNum(r.currentPlayerIndex, 0)),
    ),
  );

  const pendingFavorRec = asRec(r.pendingFavor);
  const pendingBombCodeRaw = asStr(r.pendingBombCode);
  const pendingBombCard =
    normalizeCard(r.pendingBombCard) ??
    (pendingBombCodeRaw === 'exploding_kitten' ||
    pendingBombCodeRaw === 'imploding_kitten'
      ? {
          id: `${pendingBombCodeRaw}_pending`,
          code: pendingBombCodeRaw,
          category: 'hazard' as const,
          ...(pendingBombCodeRaw === 'imploding_kitten'
            ? { faceUp: true }
            : {}),
        }
      : null);

  return {
    matchId: asStr(r.matchId, asStr(r.id, 'kittens_match')),
    mode,
    rules,
    tableTheme: normalizeKittensTheme(r.tableTheme, mode),
    totalDeckSize: asNum(r.totalDeckSize, 56),
    seed: 0,
    rngState: 0,
    phase,
    turnNumber: Math.max(0, Math.floor(asNum(r.turnNumber, 0))),
    turnsRemaining: Math.max(0, Math.floor(asNum(r.turnsRemaining, 1))),
    direction: asNum(r.direction, 1) < 0 ? -1 : 1,
    currentPlayerIndex: currentIdx,
    currentPlayerId: asStr(r.currentPlayerId, players[currentIdx]?.id ?? ''),
    drawPile: [],
    drawPileCount,
    explodingRemaining,
    bombChancePct,
    topCardPublic,
    discardPile,
    discardCount: Math.max(
      discardPile.length,
      Math.floor(asNum(r.discardCount, discardPile.length)),
    ),
    players,
    pendingAction: normalizePendingAction(r.pendingAction),
    pendingActorId:
      typeof r.pendingActorId === 'string' && r.pendingActorId
        ? r.pendingActorId
        : typeof pendingFavorRec?.requesterId === 'string' &&
            pendingFavorRec.requesterId
          ? pendingFavorRec.requesterId
          : null,
    pendingTargetId:
      typeof r.pendingTargetId === 'string' && r.pendingTargetId
        ? r.pendingTargetId
        : typeof pendingFavorRec?.targetId === 'string' &&
            pendingFavorRec.targetId
          ? pendingFavorRec.targetId
          : null,
    pendingBombCard,
    pendingBombEndsTurn: asBool(r.pendingBombEndsTurn, true),
    pendingBuryCard: normalizeCard(r.pendingBuryCard),
    peekOwnerId:
      typeof r.peekOwnerId === 'string' && r.peekOwnerId ? r.peekOwnerId : null,
    privatePeekCards: normalizeCards(r.privatePeekCards),
    nopesPlayed: asNum(r.nopesPlayed, 0),
    defusesUsed: asNum(r.defusesUsed, 0),
    eliminationCounter: asNum(r.eliminationCounter, 0),
    winnerId: typeof r.winnerId === 'string' ? r.winnerId : null,
    standings,
    lastEmote:
      emoteRec && VALID_EMOTES.has(asStr(emoteRec.emoteId) as KittensEmoteId)
        ? {
            seq: asNum(emoteRec.seq, 0),
            playerId: asStr(emoteRec.playerId),
            displayName: asStr(emoteRec.displayName),
            emoteId: asStr(emoteRec.emoteId) as KittensEmoteId,
            timestampMs: asNum(emoteRec.timestampMs, Date.now()),
          }
        : null,
    lastCallout: calloutRec
      ? {
          seq: asNum(calloutRec.seq, 0),
          kind: asStr(calloutRec.kind, 'play'),
          label: asStr(calloutRec.label),
          code:
            typeof calloutRec.code === 'string' &&
            VALID_CARD_CODES.has(calloutRec.code) &&
            calloutRec.code !== 'blind'
              ? (calloutRec.code as KittensCardCode)
              : undefined,
          actorId:
            typeof calloutRec.actorId === 'string'
              ? calloutRec.actorId
              : undefined,
          targetId:
            typeof calloutRec.targetId === 'string'
              ? calloutRec.targetId
              : undefined,
        }
      : null,
    actionLog,
    turnStartedAtMs: asNum(r.turnStartedAtMs ?? r.turnStartedAt, Date.now()),
    startedAt: asStr(r.startedAt, new Date().toISOString()),
    finishedAt: typeof r.finishedAt === 'string' ? r.finishedAt : null,
  };
}

export function normalizeKittensRoomSnapshot(
  raw: unknown,
): KittensRoomSnapshot | null {
  const root = asRec(raw);
  if (!root) return null;
  const r = asRec(root.room) ?? root;
  const id = asStr(r.id);
  if (!id) return null;

  const mode = normalizeKittensMode(r.mode);
  const statusRaw = asStr(r.status, 'waiting');
  const status: KittensRoomStatus =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';

  const players: KittensRoomPlayerSummary[] = (
    Array.isArray(r.players) ? r.players : []
  ).map((item, idx) => {
    const pr = asRec(item) ?? {};
    const pTypeRaw = asStr(pr.playerType, 'guest');
    const playerType: KittensPlayerType =
      pTypeRaw === 'user' || pTypeRaw === 'guest' || pTypeRaw === 'bot'
        ? pTypeRaw
        : 'guest';
    return {
      id: asStr(pr.id, `seat_${idx}`),
      seatIndex: asNum(pr.seatIndex, idx),
      playerType,
      playerId: typeof pr.playerId === 'string' ? pr.playerId : null,
      displayName: asStr(pr.displayName, `Cat ${idx + 1}`),
      avatarId: normalizeKittensAvatar(pr.avatarId),
      isHost: asBool(pr.isHost, idx === 0),
      isAi: asBool(pr.isAi ?? pr.isBot, playerType === 'bot'),
      aiDifficulty: pr.aiDifficulty
        ? normalizeKittensDifficulty(pr.aiDifficulty)
        : undefined,
      ready: asBool(pr.ready, true),
      connected: asBool(pr.connected, true),
    };
  });

  const myActorId =
    typeof r.myActorId === 'string'
      ? r.myActorId
      : typeof root.myActorId === 'string'
        ? root.myActorId
        : null;
  const gameState = normalizeKittensMatchState(r.gameState ?? r.state);
  if (
    gameState &&
    gameState.privatePeekCards.length > 0 &&
    !gameState.peekOwnerId
  ) {
    gameState.peekOwnerId =
      myActorId ?? gameState.pendingActorId ?? gameState.currentPlayerId;
  }

  return {
    id,
    roomCode: asStr(r.roomCode, id.slice(0, 6).toUpperCase()),
    status,
    mode,
    tableTheme: normalizeKittensTheme(r.tableTheme, mode),
    maxPlayers: Math.max(2, Math.min(5, Math.floor(asNum(r.maxPlayers, 4)))),
    aiDifficulty: normalizeKittensDifficulty(r.aiDifficulty),
    turnTimeoutSec: asNum(r.turnTimeoutSec, 20),
    isPrivate: asBool(r.isPrivate, false),
    hostActorId: asStr(r.hostActorId, players[0]?.id ?? ''),
    myActorId,
    players,
    gameState,
    version: Math.max(0, Math.floor(asNum(r.version, 0))),
    createdAt: asStr(r.createdAt, new Date().toISOString()),
    updatedAt: asStr(r.updatedAt, new Date().toISOString()),
  };
}

export function normalizeKittensRoomSummary(
  raw: unknown,
): KittensRoomSummary | null {
  const r = asRec(raw);
  if (!r) return null;
  const id = asStr(r.id);
  if (!id) return null;

  const mode = normalizeKittensMode(r.mode);
  const statusRaw = asStr(r.status, 'waiting');
  const status: KittensRoomStatus =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';
  const playersArr = Array.isArray(r.players) ? r.players : [];
  const hostFromPlayers = playersArr.find((p) => asRec(p)?.isHost === true);
  const hostName = asStr(
    r.hostName,
    asStr(asRec(hostFromPlayers)?.displayName, 'Host'),
  );
  const humanCount =
    typeof r.humanCount === 'number'
      ? r.humanCount
      : playersArr.filter((p) => !asBool(asRec(p)?.isAi, false)).length;

  return {
    id,
    roomCode: asStr(r.roomCode, id.slice(0, 6).toUpperCase()),
    status,
    mode,
    tableTheme: normalizeKittensTheme(r.tableTheme, mode),
    maxPlayers: Math.max(2, Math.min(5, Math.floor(asNum(r.maxPlayers, 4)))),
    playerCount: asNum(r.playerCount, playersArr.length),
    humanCount,
    hostName,
    aiDifficulty: normalizeKittensDifficulty(r.aiDifficulty),
    turnTimeoutSec: asNum(r.turnTimeoutSec, 20),
    isPrivate: asBool(r.isPrivate, false),
    createdAt: asStr(r.createdAt, new Date().toISOString()),
  };
}

export function normalizeKittensLeaderboardPayload(
  raw: unknown,
  params: {
    mode: KittensLeaderboardModeFilter;
    filter: KittensLeaderboardFilter;
    limit: number;
    offset: number;
  },
): KittensLeaderboardResponse {
  const rec = asRec(raw) ?? {};
  const entriesRaw = Array.isArray(rec.entries) ? rec.entries : [];

  const parseEntry = (
    item: unknown,
    fallbackRank: number,
  ): KittensLeaderboardEntry => {
    const r = asRec(item) ?? {};
    return {
      rank: asNum(r.rank, fallbackRank),
      playerType: asStr(r.playerType, 'guest') === 'user' ? 'user' : 'guest',
      playerId: asStr(r.playerId),
      displayName: asStr(r.displayName, 'Cat Player'),
      avatarSeed: typeof r.avatarSeed === 'string' ? r.avatarSeed : undefined,
      avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : undefined,
      eloRating: asNum(r.eloRating, 1200),
      peakElo: asNum(r.peakElo, asNum(r.eloRating, 1200)),
      matchesPlayed: asNum(r.matchesPlayed, 0),
      wins: asNum(r.wins, 0),
      losses: asNum(r.losses, 0),
      classicWins: asNum(r.classicWins, 0),
      implodingWins: asNum(r.implodingWins, 0),
      chaosWins: asNum(r.chaosWins, 0),
      defusesUsed: asNum(r.defusesUsed, 0),
      nopesPlayed: asNum(r.nopesPlayed, 0),
      combosPlayed: asNum(r.combosPlayed, 0),
      currentStreak: asNum(r.currentStreak, 0),
      bestStreak: asNum(r.bestStreak, 0),
      lastPlayedAt:
        typeof r.lastPlayedAt === 'string' ? r.lastPlayedAt : undefined,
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
    mode: params.mode,
    filter: params.filter,
    limit: params.limit,
    offset: params.offset,
  };
}

export function normalizeKittensHistoryPayload(
  raw: unknown,
): KittensHistoryItem[] {
  const rec = asRec(raw);
  const list = Array.isArray(raw)
    ? raw
    : rec && Array.isArray(rec.items)
      ? rec.items
      : rec && Array.isArray(rec.matches)
        ? rec.matches
        : [];

  return list.map((item, idx) => {
    const r = asRec(item) ?? {};
    const finalRank = asNum(r.finalRank, 1);
    return {
      id: asStr(r.id, `kittens_hist_${idx}`),
      roomCode: asStr(r.roomCode),
      mode: normalizeKittensMode(r.mode),
      finalRank,
      survived: asBool(r.survived, finalRank === 1),
      defusesUsed: asNum(r.defusesUsed, 0),
      nopesPlayed: asNum(r.nopesPlayed, 0),
      combosPlayed: asNum(r.combosPlayed, 0),
      cardsDrawn: asNum(r.cardsDrawn, 0),
      eliminatedBy: typeof r.eliminatedBy === 'string' ? r.eliminatedBy : null,
      eloBefore: asNum(r.eloBefore, 1200),
      eloAfter: asNum(r.eloAfter, 1200),
      eloDelta: asNum(r.eloDelta, 0),
      turnsPlayed: asNum(r.turnsPlayed, 0),
      durationSec: asNum(r.durationSec, 0),
      finishedAt: asStr(r.finishedAt, new Date().toISOString()),
    };
  });
}
