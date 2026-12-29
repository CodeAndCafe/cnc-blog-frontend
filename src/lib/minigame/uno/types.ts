export type UnoMode = 'classic' | 'party' | 'no_mercy';

export type UnoActiveColor = 'R' | 'Y' | 'G' | 'B';

export type UnoColor = UnoActiveColor | 'W';

export type UnoNumberCode =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9';

export type UnoActionCode =
  | 'SKIP'
  | 'REV'
  | 'D2'
  | 'SKIPEVERYONE'
  | 'DISCARDALL';

export type UnoWildCode = 'WILD' | 'WD4' | 'WRD4' | 'WD6' | 'WD10';

export type UnoCardCode = UnoNumberCode | UnoActionCode | UnoWildCode;

export type UnoDifficulty = 'easy' | 'medium' | 'hard';

export type UnoTableTheme = 'emerald' | 'arcade' | 'obsidian' | 'royal';

export type UnoAvatarId = 'fox' | 'shiba' | 'oni' | 'panda' | 'cat' | 'owl';

export type UnoEmoteId = 'nice' | 'gg' | 'sweat' | 'boom' | 'uno' | 'laugh';

export type UnoPhase =
  | 'waiting_turn'
  | 'awaiting_color'
  | 'awaiting_drawn_decision'
  | 'awaiting_challenge'
  | 'awaiting_swap_target'
  | 'round_over'
  | 'match_over';

export type UnoRoomStatus = 'waiting' | 'playing' | 'finished';

export type UnoPlayerType = 'user' | 'guest' | 'bot';

export type UnoSortMode = 'color' | 'value';

export type UnoActionType =
  | 'play_card'
  | 'select_color'
  | 'draw_card'
  | 'play_drawn_card'
  | 'keep_and_pass'
  | 'challenge_wild4'
  | 'accept_draw4'
  | 'select_swap_target'
  | 'jump_in'
  | 'call_uno'
  | 'catch_uno'
  | 'next_round'
  | 'send_emote';

export type UnoLeaderboardModeFilter = 'all' | UnoMode;

export type UnoLeaderboardFilter = 'all' | 'member' | 'guest';

export interface UnoCard {
  id: string;
  color: UnoColor;
  code: UnoCardCode;
  drawPenalty: number;
  points: number;
}

export interface UnoRulesConfig {
  mode: UnoMode;
  stackDraw2: boolean;
  stackDraw4: boolean;
  crossTierStacking: boolean;
  sevenZeroSwap: boolean;
  jumpIn: boolean;
  drawUntilPlayable: boolean;
  wild4Challenge: boolean;
  forcePlay: boolean;
  mercyLimit: number;
  targetScore: number;
  turnTimeoutSec: number;
}

export interface UnoPlayerState {
  id: string;
  seatIndex: number;
  playerType: UnoPlayerType;
  playerId: string | null;
  displayName: string;
  avatarId: UnoAvatarId;
  isAi: boolean;
  aiDifficulty?: UnoDifficulty;
  hand: UnoCard[];
  cardCount: number;
  score: number;
  roundScore: number;
  eliminated: boolean;
  unoCalled: boolean;
  unoPreArmed: boolean;
  unoVulnerable: boolean;
  unoVulnerableSinceMs?: number;
  cardsPlayed: number;
  unoCalls: number;
  unoCatches: number;
  connected?: boolean;
  ready?: boolean;
  isHost?: boolean;
}

export interface UnoPendingWildMeta {
  cardId: string;
  context: 'first_discard' | 'play' | 'play_drawn';
  actorId: string;
  priorActiveColor: UnoActiveColor;
  pendingDrawBeforePlay: number;
  hadMatchingColorBeforePlay: boolean;
  matchingCardSample: UnoCard | null;
}

export interface UnoChallengeState {
  offenderId: string;
  challengerId: string;
  priorActiveColor: UnoActiveColor;
  chosenColor: UnoActiveColor;
  hadMatchingColorBeforePlay: boolean;
  matchingCardSample: UnoCard | null;
  offenderHadZeroCards: boolean;
}

export interface UnoChallengeResult {
  seq: number;
  offenderId: string;
  challengerId: string;
  guilty: boolean;
  penaltyCards: number;
  revealedColorMatch: UnoCard | null;
  priorActiveColor: UnoActiveColor;
}

export interface UnoEmoteEvent {
  seq: number;
  playerId: string;
  displayName: string;
  emoteId: UnoEmoteId;
  timestampMs: number;
}

export interface UnoCalloutEvent {
  seq: number;
  kind: string;
  label: string;
  color?: UnoColor;
  actorId?: string;
}

export interface UnoActionLogEntry {
  seq: number;
  turn: number;
  actorId?: string;
  actorName?: string;
  kind:
    | 'play'
    | 'draw'
    | 'action'
    | 'stack'
    | 'challenge'
    | 'swap'
    | 'uno'
    | 'catch'
    | 'mercy'
    | 'round'
    | 'match'
    | 'emote'
    | 'system';
  callout?: string;
  color?: UnoColor;
  text: string;
}

export interface UnoStanding {
  playerId: string;
  displayName: string;
  avatarId: UnoAvatarId;
  rank: number;
  score: number;
  roundScore: number;
  cardsRemaining: number;
  eliminated: boolean;
  isAi: boolean;
  eloDelta?: number;
}

export interface UnoMatchState {
  matchId: string;
  mode: UnoMode;
  rules: UnoRulesConfig;
  tableTheme: UnoTableTheme;
  deckSize: 108 | 168;
  seed: number;
  rngState: number;
  phase: UnoPhase;
  roundNumber: number;
  turnNumber: number;
  discardVersion: number;
  direction: 1 | -1;
  dealerIndex: number;
  currentPlayerIndex: number;
  currentPlayerId: string;
  activeColor: UnoActiveColor;
  pendingDrawCount: number;
  stackMinPenalty: number;
  pendingWild: UnoPendingWildMeta | null;
  pendingDrawnCardId: string | null;
  pendingChallenge: UnoChallengeState | null;
  lastChallengeResult: UnoChallengeResult | null;
  pendingSwapActorId: string | null;
  consecutiveNoPlayTurns: number;
  drawPile: UnoCard[];
  drawPileCount: number;
  discardPile: UnoCard[];
  topDiscard: UnoCard | null;
  discardPreview: UnoCard[];
  discardCount: number;
  players: UnoPlayerState[];
  roundWinnerId: string | null;
  roundWinReason: 'empty_hand' | 'last_standing' | 'stalemate' | null;
  roundPointsAwarded: number;
  matchWinnerId: string | null;
  standings: UnoStanding[];
  lastEmote: UnoEmoteEvent | null;
  lastCallout: UnoCalloutEvent | null;
  actionLog: UnoActionLogEntry[];
  turnStartedAtMs: number;
  startedAt: string;
  finishedAt: string | null;
}

export interface UnoActionPayload {
  action: UnoActionType;
  cardId?: string;
  chosenColor?: UnoActiveColor;
  swapTargetId?: string;
  targetPlayerId?: string;
  expectedDiscardVersion?: number;
  emoteId?: UnoEmoteId;
}

export interface UnoActionResult {
  ok: boolean;
  state: UnoMatchState;
  error?: string;
}

export interface UnoRoomPlayerSummary {
  id: string;
  seatIndex: number;
  playerType: UnoPlayerType;
  playerId: string | null;
  displayName: string;
  avatarId: UnoAvatarId;
  isHost: boolean;
  isAi: boolean;
  aiDifficulty?: UnoDifficulty;
  ready: boolean;
  connected: boolean;
}

export interface UnoRoomSummary {
  id: string;
  roomCode: string;
  status: UnoRoomStatus;
  mode: UnoMode;
  rules: UnoRulesConfig;
  tableTheme: UnoTableTheme;
  maxPlayers: number;
  playerCount: number;
  humanCount: number;
  hostName: string;
  aiDifficulty: UnoDifficulty;
  isPrivate: boolean;
  createdAt: string;
}

export interface UnoRoomSnapshot {
  id: string;
  roomCode: string;
  status: UnoRoomStatus;
  mode: UnoMode;
  rules: UnoRulesConfig;
  tableTheme: UnoTableTheme;
  maxPlayers: number;
  aiDifficulty: UnoDifficulty;
  isPrivate: boolean;
  hostActorId: string;
  myActorId: string | null;
  players: UnoRoomPlayerSummary[];
  gameState: UnoMatchState | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUnoRoomRequest {
  mode: UnoMode;
  rules?: Partial<UnoRulesConfig>;
  maxPlayers?: 2 | 3 | 4;
  tableTheme?: UnoTableTheme;
  avatarId?: UnoAvatarId;
  isSoloAi?: boolean;
  aiCount?: number;
  aiDifficulty?: UnoDifficulty;
  targetScore?: 0 | 200 | 500;
  turnTimeoutSec?: 15 | 20 | 30;
  isPrivate?: boolean;
}

export interface UpdateUnoRoomConfigRequest {
  mode?: UnoMode;
  rules?: Partial<UnoRulesConfig>;
  maxPlayers?: 2 | 3 | 4;
  tableTheme?: UnoTableTheme;
  avatarId?: UnoAvatarId;
  aiDifficulty?: UnoDifficulty;
  ready?: boolean;
  fillWithAi?: boolean;
}

export interface UnoLeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  avatarSeed?: string;
  avatarUrl?: string;
  eloRating: number;
  peakElo: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  classicWins: number;
  partyWins: number;
  noMercyWins: number;
  unoCatches: number;
  mercyKos: number;
  bestRoundScore: number;
  totalPoints: number;
  currentStreak: number;
  bestStreak: number;
  lastPlayedAt?: string;
}

export interface UnoLeaderboardResponse {
  entries: UnoLeaderboardEntry[];
  myEntry: UnoLeaderboardEntry | null;
  total: number;
  mode: UnoLeaderboardModeFilter;
  filter: UnoLeaderboardFilter;
  limit: number;
  offset: number;
}

export interface UnoHistoryItem {
  id: string;
  roomCode: string;
  mode: UnoMode;
  finalRank: number;
  won: boolean;
  finalScore: number;
  cardsRemaining: number;
  cardsPlayed: number;
  unoCalls: number;
  unoCatches: number;
  mercyEliminated: boolean;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  roundsPlayed: number;
  turnsPlayed: number;
  durationSec: number;
  finishedAt: string;
}

export interface UnoLocalLaunchConfig {
  mode: UnoMode;
  rules?: Partial<UnoRulesConfig>;
  playerCount: 2 | 3 | 4;
  aiDifficulty: UnoDifficulty;
  tableTheme: UnoTableTheme;
  avatarId: UnoAvatarId;
  playerName: string;
  targetScore?: 0 | 200 | 500;
  turnTimeoutSec?: 15 | 20 | 30;
  seed?: number;
}

export interface UnoAvatarSpec {
  id: UnoAvatarId;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  titleVi: string;
  titleEn: string;
  titleJa: string;
  accentColor: string;
  imageUrl: string;
}

export interface UnoTableThemeSpec {
  id: UnoTableTheme;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  descVi: string;
  descEn: string;
  descJa: string;
  accentColor: string;
  feltUrl: string;
}

export interface UnoModeSpec {
  id: UnoMode;
  deckSize: 108 | 168;
  defaultTheme: UnoTableTheme;
  eloMultiplier: number;
  accentColor: string;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  taglineVi: string;
  taglineEn: string;
  taglineJa: string;
}

export interface UnoEmoteSpec {
  id: UnoEmoteId;
  symbol: string;
  labelVi: string;
  labelEn: string;
  labelJa: string;
}

export type UnoHouseRuleToggleKey =
  | 'stackDraw2'
  | 'stackDraw4'
  | 'sevenZeroSwap'
  | 'jumpIn'
  | 'drawUntilPlayable'
  | 'wild4Challenge'
  | 'forcePlay';
