import {
  getCardDrawPenalty,
  getCardPoints,
  getDefaultThemeForMode,
  getDefaultUnoRules,
} from '@/lib/minigame/uno/decks';
import type {
  UnoActiveColor,
  UnoAvatarId,
  UnoCard,
  UnoCardCode,
  UnoColor,
  UnoDifficulty,
  UnoEmoteId,
  UnoHistoryItem,
  UnoLeaderboardEntry,
  UnoLeaderboardFilter,
  UnoLeaderboardModeFilter,
  UnoLeaderboardResponse,
  UnoMatchState,
  UnoMode,
  UnoPhase,
  UnoPlayerState,
  UnoPlayerType,
  UnoRoomPlayerSummary,
  UnoRoomSnapshot,
  UnoRoomStatus,
  UnoRoomSummary,
  UnoRulesConfig,
  UnoStanding,
  UnoTableTheme,
} from '@/lib/minigame/uno/types';

type AnyRec = Record<string, unknown>;

const VALID_MODES = new Set<UnoMode>(['classic', 'party', 'no_mercy']);
const VALID_THEMES = new Set<UnoTableTheme>([
  'emerald',
  'arcade',
  'obsidian',
  'royal',
]);
const VALID_AVATARS = new Set<UnoAvatarId>([
  'fox',
  'shiba',
  'oni',
  'panda',
  'cat',
  'owl',
]);
const VALID_DIFFS = new Set<UnoDifficulty>(['easy', 'medium', 'hard']);
const VALID_PHASES = new Set<UnoPhase>([
  'waiting_turn',
  'awaiting_color',
  'awaiting_drawn_decision',
  'awaiting_challenge',
  'awaiting_swap_target',
  'round_over',
  'match_over',
]);
const VALID_EMOTES = new Set<UnoEmoteId>([
  'nice',
  'gg',
  'sweat',
  'boom',
  'uno',
  'laugh',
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

export function normalizeUnoMode(val: unknown): UnoMode {
  const s = asStr(val, 'classic') as UnoMode;
  return VALID_MODES.has(s) ? s : 'classic';
}

export function normalizeUnoTheme(val: unknown, mode: UnoMode): UnoTableTheme {
  const s = asStr(val) as UnoTableTheme;
  return VALID_THEMES.has(s) ? s : getDefaultThemeForMode(mode);
}

export function normalizeUnoAvatar(val: unknown): UnoAvatarId {
  const s = asStr(val, 'fox') as UnoAvatarId;
  return VALID_AVATARS.has(s) ? s : 'fox';
}

export function normalizeUnoDifficulty(val: unknown): UnoDifficulty {
  const s = asStr(val, 'medium') as UnoDifficulty;
  return VALID_DIFFS.has(s) ? s : 'medium';
}

function normalizeActiveColor(val: unknown): UnoActiveColor {
  return val === 'R' || val === 'Y' || val === 'G' || val === 'B' ? val : 'R';
}

function normalizeColor(val: unknown): UnoColor {
  return val === 'W' ? 'W' : normalizeActiveColor(val);
}

function normalizeCard(raw: unknown): UnoCard | null {
  const r = asRec(raw);
  if (!r) return null;
  const id = asStr(r.id);
  const code = asStr(r.code) as UnoCardCode;
  if (!id || !code) return null;
  return {
    id,
    color: normalizeColor(r.color),
    code,
    drawPenalty: asNum(r.drawPenalty, getCardDrawPenalty(code)),
    points: asNum(r.points, getCardPoints(code)),
  };
}

function normalizeCards(raw: unknown): UnoCard[] {
  if (!Array.isArray(raw)) return [];
  const out: UnoCard[] = [];
  for (const item of raw) {
    const c = normalizeCard(item);
    if (c) out.push(c);
  }
  return out;
}

export function normalizeUnoRules(raw: unknown, mode: UnoMode): UnoRulesConfig {
  const r = asRec(raw);
  const defaults = getDefaultUnoRules(mode);
  if (!r) return defaults;
  return {
    mode,
    stackDraw2: asBool(r.stackDraw2, defaults.stackDraw2),
    stackDraw4: asBool(r.stackDraw4, defaults.stackDraw4),
    crossTierStacking: asBool(r.crossTierStacking, defaults.crossTierStacking),
    sevenZeroSwap: asBool(r.sevenZeroSwap, defaults.sevenZeroSwap),
    jumpIn: asBool(r.jumpIn, defaults.jumpIn),
    drawUntilPlayable: asBool(r.drawUntilPlayable, defaults.drawUntilPlayable),
    wild4Challenge: asBool(r.wild4Challenge, defaults.wild4Challenge),
    forcePlay: asBool(r.forcePlay, defaults.forcePlay),
    mercyLimit: Math.max(
      0,
      Math.floor(asNum(r.mercyLimit, defaults.mercyLimit)),
    ),
    targetScore: asNum(r.targetScore, defaults.targetScore),
    turnTimeoutSec: asNum(r.turnTimeoutSec, defaults.turnTimeoutSec),
  };
}

export function normalizeUnoMatchState(raw: unknown): UnoMatchState | null {
  const r = asRec(raw);
  if (!r) return null;
  const mode = normalizeUnoMode(r.mode);
  const rules = normalizeUnoRules(r.rules, mode);
  const phaseRaw = asStr(r.phase, 'waiting_turn') as UnoPhase;
  const phase: UnoPhase = VALID_PHASES.has(phaseRaw)
    ? phaseRaw
    : 'waiting_turn';

  const playersRaw = Array.isArray(r.players) ? r.players : [];
  const players: UnoPlayerState[] = playersRaw.map((item, idx) => {
    const p = asRec(item) ?? {};
    const hand = normalizeCards(p.hand);
    const pTypeRaw = asStr(p.playerType, 'guest');
    const playerType: UnoPlayerType =
      pTypeRaw === 'user' || pTypeRaw === 'guest' || pTypeRaw === 'bot'
        ? pTypeRaw
        : 'guest';
    return {
      id: asStr(p.id, `p_${idx}`),
      seatIndex: asNum(p.seatIndex, idx),
      playerType,
      playerId: typeof p.playerId === 'string' ? p.playerId : null,
      displayName: asStr(p.displayName, `Player ${idx + 1}`),
      avatarId: normalizeUnoAvatar(p.avatarId),
      isAi: asBool(p.isAi ?? p.isBot, playerType === 'bot'),
      aiDifficulty: p.aiDifficulty
        ? normalizeUnoDifficulty(p.aiDifficulty)
        : undefined,
      hand,
      cardCount: Math.max(
        hand.length,
        Math.floor(asNum(p.cardCount, hand.length)),
      ),
      score: asNum(p.score, 0),
      roundScore: asNum(p.roundScore, 0),
      eliminated: asBool(p.eliminated, false),
      unoCalled: asBool(p.unoCalled, false),
      unoPreArmed: asBool(p.unoPreArmed, false),
      unoVulnerable: asBool(p.unoVulnerable, false),
      unoVulnerableSinceMs:
        typeof p.unoVulnerableSinceMs === 'number'
          ? p.unoVulnerableSinceMs
          : undefined,
      cardsPlayed: asNum(p.cardsPlayed, 0),
      unoCalls: asNum(p.unoCalls, 0),
      unoCatches: asNum(p.unoCatches, 0),
      connected: asBool(p.connected, true),
      ready: asBool(p.ready, true),
      isHost: asBool(p.isHost, idx === 0),
    };
  });

  const discardPreview = normalizeCards(r.discardPreview ?? r.discardPile);
  const topDiscard =
    normalizeCard(r.topDiscard) ??
    (discardPreview.length > 0
      ? discardPreview[discardPreview.length - 1]
      : null);

  const chRec = asRec(r.pendingChallenge);
  const lastChRec = asRec(r.lastChallengeResult);
  const pwRec = asRec(r.pendingWild);
  const emoteRec = asRec(r.lastEmote);
  const calloutRec = asRec(r.lastCallout);

  const standings: UnoStanding[] = (
    Array.isArray(r.standings) ? r.standings : []
  ).map((item, idx) => {
    const s = asRec(item) ?? {};
    return {
      playerId: asStr(s.playerId),
      displayName: asStr(s.displayName, `Player ${idx + 1}`),
      avatarId: normalizeUnoAvatar(s.avatarId),
      rank: asNum(s.rank, idx + 1),
      score: asNum(s.score, 0),
      roundScore: asNum(s.roundScore, 0),
      cardsRemaining: asNum(s.cardsRemaining, 0),
      eliminated: asBool(s.eliminated, false),
      isAi: asBool(s.isAi, false),
      eloDelta: typeof s.eloDelta === 'number' ? s.eloDelta : undefined,
    };
  });

  const actionLog = (Array.isArray(r.actionLog) ? r.actionLog : []).map(
    (item, idx) => {
      const e = asRec(item) ?? {};
      return {
        seq: asNum(e.seq, idx + 1),
        turn: asNum(e.turn, 0),
        actorId: typeof e.actorId === 'string' ? e.actorId : undefined,
        actorName: typeof e.actorName === 'string' ? e.actorName : undefined,
        kind: asStr(
          e.kind,
          'system',
        ) as UnoMatchState['actionLog'][number]['kind'],
        callout: typeof e.callout === 'string' ? e.callout : undefined,
        color: e.color ? normalizeColor(e.color) : undefined,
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

  return {
    matchId: asStr(r.matchId, asStr(r.id, 'uno_match')),
    mode,
    rules,
    tableTheme: normalizeUnoTheme(r.tableTheme, mode),
    deckSize:
      asNum(r.deckSize, mode === 'no_mercy' ? 168 : 108) === 168 ? 168 : 108,
    seed: asNum(r.seed, 0),
    rngState: asNum(r.rngState, 0),
    phase,
    roundNumber: Math.max(1, Math.floor(asNum(r.roundNumber, 1))),
    turnNumber: Math.max(0, Math.floor(asNum(r.turnNumber, 0))),
    discardVersion: Math.max(0, Math.floor(asNum(r.discardVersion, 0))),
    direction: asNum(r.direction, 1) < 0 ? -1 : 1,
    dealerIndex: Math.max(0, Math.floor(asNum(r.dealerIndex, 0))),
    currentPlayerIndex: currentIdx,
    currentPlayerId: asStr(r.currentPlayerId, players[currentIdx]?.id ?? ''),
    activeColor: normalizeActiveColor(r.activeColor),
    pendingDrawCount: Math.max(0, Math.floor(asNum(r.pendingDrawCount, 0))),
    stackMinPenalty: Math.max(0, Math.floor(asNum(r.stackMinPenalty, 0))),
    pendingWild: pwRec
      ? {
          cardId: asStr(pwRec.cardId),
          context:
            pwRec.context === 'first_discard' || pwRec.context === 'play_drawn'
              ? pwRec.context
              : 'play',
          actorId: asStr(pwRec.actorId),
          priorActiveColor: normalizeActiveColor(pwRec.priorActiveColor),
          pendingDrawBeforePlay: asNum(pwRec.pendingDrawBeforePlay, 0),
          hadMatchingColorBeforePlay: asBool(
            pwRec.hadMatchingColorBeforePlay,
            false,
          ),
          matchingCardSample: normalizeCard(pwRec.matchingCardSample),
        }
      : null,
    pendingDrawnCardId:
      typeof r.pendingDrawnCardId === 'string' ? r.pendingDrawnCardId : null,
    pendingChallenge: chRec
      ? {
          offenderId: asStr(chRec.offenderId),
          challengerId: asStr(chRec.challengerId),
          priorActiveColor: normalizeActiveColor(chRec.priorActiveColor),
          chosenColor: normalizeActiveColor(chRec.chosenColor),
          hadMatchingColorBeforePlay: asBool(
            chRec.hadMatchingColorBeforePlay,
            false,
          ),
          matchingCardSample: normalizeCard(chRec.matchingCardSample),
          offenderHadZeroCards: asBool(chRec.offenderHadZeroCards, false),
        }
      : null,
    lastChallengeResult: lastChRec
      ? {
          seq: asNum(lastChRec.seq, 0),
          offenderId: asStr(lastChRec.offenderId),
          challengerId: asStr(lastChRec.challengerId),
          guilty: asBool(lastChRec.guilty, false),
          penaltyCards: asNum(lastChRec.penaltyCards, 4),
          revealedColorMatch: normalizeCard(lastChRec.revealedColorMatch),
          priorActiveColor: normalizeActiveColor(lastChRec.priorActiveColor),
        }
      : null,
    pendingSwapActorId:
      typeof r.pendingSwapActorId === 'string' ? r.pendingSwapActorId : null,
    consecutiveNoPlayTurns: asNum(r.consecutiveNoPlayTurns, 0),
    drawPile: [],
    drawPileCount: Math.max(0, Math.floor(asNum(r.drawPileCount, 0))),
    discardPile: discardPreview,
    topDiscard,
    discardPreview,
    discardCount: Math.max(
      discardPreview.length,
      Math.floor(asNum(r.discardCount, discardPreview.length)),
    ),
    players,
    roundWinnerId: typeof r.roundWinnerId === 'string' ? r.roundWinnerId : null,
    roundWinReason:
      r.roundWinReason === 'empty_hand' ||
      r.roundWinReason === 'last_standing' ||
      r.roundWinReason === 'stalemate'
        ? r.roundWinReason
        : null,
    roundPointsAwarded: asNum(r.roundPointsAwarded, 0),
    matchWinnerId: typeof r.matchWinnerId === 'string' ? r.matchWinnerId : null,
    standings,
    lastEmote:
      emoteRec && VALID_EMOTES.has(asStr(emoteRec.emoteId) as UnoEmoteId)
        ? {
            seq: asNum(emoteRec.seq, 0),
            playerId: asStr(emoteRec.playerId),
            displayName: asStr(emoteRec.displayName),
            emoteId: asStr(emoteRec.emoteId) as UnoEmoteId,
            timestampMs: asNum(emoteRec.timestampMs, Date.now()),
          }
        : null,
    lastCallout: calloutRec
      ? {
          seq: asNum(calloutRec.seq, 0),
          kind: asStr(calloutRec.kind, 'action'),
          label: asStr(calloutRec.label),
          color: calloutRec.color
            ? normalizeColor(calloutRec.color)
            : undefined,
          actorId:
            typeof calloutRec.actorId === 'string'
              ? calloutRec.actorId
              : undefined,
        }
      : null,
    actionLog,
    turnStartedAtMs: asNum(r.turnStartedAtMs, Date.now()),
    startedAt: asStr(r.startedAt, new Date().toISOString()),
    finishedAt: typeof r.finishedAt === 'string' ? r.finishedAt : null,
  };
}

export function normalizeUnoRoomSnapshot(raw: unknown): UnoRoomSnapshot | null {
  const root = asRec(raw);
  if (!root) return null;
  const r = asRec(root.room) ?? root;
  const id = asStr(r.id);
  if (!id) return null;

  const mode = normalizeUnoMode(r.mode);
  const rules = normalizeUnoRules(r.rules, mode);
  const statusRaw = asStr(r.status, 'waiting');
  const status: UnoRoomStatus =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';

  const players: UnoRoomPlayerSummary[] = (
    Array.isArray(r.players) ? r.players : []
  ).map((item, idx) => {
    const pr = asRec(item) ?? {};
    const pTypeRaw = asStr(pr.playerType, 'guest');
    const playerType: UnoPlayerType =
      pTypeRaw === 'user' || pTypeRaw === 'guest' || pTypeRaw === 'bot'
        ? pTypeRaw
        : 'guest';
    return {
      id: asStr(pr.id, `seat_${idx}`),
      seatIndex: asNum(pr.seatIndex, idx),
      playerType,
      playerId: typeof pr.playerId === 'string' ? pr.playerId : null,
      displayName: asStr(pr.displayName, `Player ${idx + 1}`),
      avatarId: normalizeUnoAvatar(pr.avatarId),
      isHost: asBool(pr.isHost, idx === 0),
      isAi: asBool(pr.isAi ?? pr.isBot, playerType === 'bot'),
      aiDifficulty: pr.aiDifficulty
        ? normalizeUnoDifficulty(pr.aiDifficulty)
        : undefined,
      ready: asBool(pr.ready, true),
      connected: asBool(pr.connected, true),
    };
  });

  return {
    id,
    roomCode: asStr(r.roomCode, id.slice(0, 6).toUpperCase()),
    status,
    mode,
    rules,
    tableTheme: normalizeUnoTheme(r.tableTheme, mode),
    maxPlayers: Math.max(2, Math.min(4, Math.floor(asNum(r.maxPlayers, 4)))),
    aiDifficulty: normalizeUnoDifficulty(r.aiDifficulty),
    isPrivate: asBool(r.isPrivate, false),
    hostActorId: asStr(r.hostActorId, players[0]?.id ?? ''),
    myActorId:
      typeof r.myActorId === 'string'
        ? r.myActorId
        : typeof root.myActorId === 'string'
          ? root.myActorId
          : null,
    players,
    gameState: normalizeUnoMatchState(r.gameState ?? r.state),
    version: Math.max(0, Math.floor(asNum(r.version, 0))),
    createdAt: asStr(r.createdAt, new Date().toISOString()),
    updatedAt: asStr(r.updatedAt, new Date().toISOString()),
  };
}

export function normalizeUnoRoomSummary(raw: unknown): UnoRoomSummary | null {
  const r = asRec(raw);
  if (!r) return null;
  const id = asStr(r.id);
  if (!id) return null;
  const mode = normalizeUnoMode(r.mode);
  const statusRaw = asStr(r.status, 'waiting');
  const status: UnoRoomStatus =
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
    rules: normalizeUnoRules(r.rules, mode),
    tableTheme: normalizeUnoTheme(r.tableTheme, mode),
    maxPlayers: Math.max(2, Math.min(4, Math.floor(asNum(r.maxPlayers, 4)))),
    playerCount: asNum(r.playerCount, playersArr.length),
    humanCount,
    hostName,
    aiDifficulty: normalizeUnoDifficulty(r.aiDifficulty),
    isPrivate: asBool(r.isPrivate, false),
    createdAt: asStr(r.createdAt, new Date().toISOString()),
  };
}

export function normalizeUnoLeaderboardPayload(
  raw: unknown,
  params: {
    mode: UnoLeaderboardModeFilter;
    filter: UnoLeaderboardFilter;
    limit: number;
    offset: number;
  },
): UnoLeaderboardResponse {
  const rec = asRec(raw) ?? {};
  const entriesRaw = Array.isArray(rec.entries) ? rec.entries : [];
  const parseEntry = (
    item: unknown,
    fallbackRank: number,
  ): UnoLeaderboardEntry => {
    const r = asRec(item) ?? {};
    return {
      rank: asNum(r.rank, fallbackRank),
      playerType: asStr(r.playerType, 'guest') === 'user' ? 'user' : 'guest',
      playerId: asStr(r.playerId),
      displayName: asStr(r.displayName, 'UNO Player'),
      avatarSeed: typeof r.avatarSeed === 'string' ? r.avatarSeed : undefined,
      avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : undefined,
      eloRating: asNum(r.eloRating, 1200),
      peakElo: asNum(r.peakElo, asNum(r.eloRating, 1200)),
      matchesPlayed: asNum(r.matchesPlayed, 0),
      wins: asNum(r.wins, 0),
      losses: asNum(r.losses, 0),
      classicWins: asNum(r.classicWins, 0),
      partyWins: asNum(r.partyWins, 0),
      noMercyWins: asNum(r.noMercyWins, 0),
      unoCatches: asNum(r.unoCatches, 0),
      mercyKos: asNum(r.mercyKos, 0),
      bestRoundScore: asNum(r.bestRoundScore, 0),
      totalPoints: asNum(r.totalPoints, 0),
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

export function normalizeUnoHistoryPayload(raw: unknown): UnoHistoryItem[] {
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
      id: asStr(r.id, `uno_hist_${idx}`),
      roomCode: asStr(r.roomCode),
      mode: normalizeUnoMode(r.mode),
      finalRank,
      won: asBool(r.won, finalRank === 1),
      finalScore: asNum(r.finalScore, 0),
      cardsRemaining: asNum(r.cardsRemaining, 0),
      cardsPlayed: asNum(r.cardsPlayed, 0),
      unoCalls: asNum(r.unoCalls, 0),
      unoCatches: asNum(r.unoCatches, 0),
      mercyEliminated: asBool(r.mercyEliminated, false),
      eloBefore: asNum(r.eloBefore, 1200),
      eloAfter: asNum(r.eloAfter, 1200),
      eloDelta: asNum(r.eloDelta, 0),
      roundsPlayed: asNum(r.roundsPlayed, 1),
      turnsPlayed: asNum(r.turnsPlayed, 0),
      durationSec: asNum(r.durationSec, 0),
      finishedAt: asStr(r.finishedAt, new Date().toISOString()),
    };
  });
}
