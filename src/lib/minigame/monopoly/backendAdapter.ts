import {
  CARD_BY_ID,
  DEFAULT_GAME_RULES,
  MONOPOLY_CONSTANTS,
  OWNABLE_TILE_INDICES,
} from '@/lib/minigame/monopoly/boardData';
import { getRuleMode } from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  AuctionState,
  BotDifficulty,
  CardDeckType,
  CardSentiment,
  FinalStanding,
  GameEvent,
  GameEventType,
  GameMode,
  GamePhase,
  GameRulesConfig,
  GoojfCardOrigin,
  GuestProfile,
  JailEntrySource,
  LeaderboardEntry,
  LeaderboardFilter,
  LeaderboardResponse,
  LeaderboardRuleFilter,
  LeaderboardSort,
  MatchHistoryItem,
  MonopolyGameState,
  PendingDebt,
  PendingJailEntry,
  PendingMortgageTransfer,
  PendingTaxChoice,
  PlayerState,
  PropertyState,
  RoomPlayerSummary,
  RoomSnapshot,
  TokenId,
  TradeOffer,
} from '@/lib/minigame/monopoly/types';

type AnyRecord = Record<string, unknown>;

function asRec(val: unknown): AnyRecord | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as AnyRecord)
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

const VALID_TOKENS = new Set<TokenId>([
  'nonla',
  'xichlo',
  'dragon',
  'coffee',
  'lotus',
  'vespa',
]);

function normalizeTokenId(val: unknown): TokenId {
  const s = asStr(val, 'nonla') as TokenId;
  return VALID_TOKENS.has(s) ? s : 'nonla';
}

function normalizeRules(raw: unknown): GameRulesConfig {
  const rec = asRec(raw);
  if (!rec) return { ...DEFAULT_GAME_RULES };
  const rawLimit = asNum(rec.turnLimit, 0);
  const turnLimit: 0 | 35 | 60 | 100 =
    rawLimit === 35 ? 35 : rawLimit === 60 ? 60 : rawLimit === 100 ? 100 : 0;
  return {
    freeParkingPot: asBool(rec.freeParkingPot, false),
    doubleGoSalary: asBool(rec.doubleGoSalary, false),
    turnLimit,
    incomeTaxChoice: asBool(rec.incomeTaxChoice, false),
    noRentInJail: asBool(rec.noRentInJail, false),
    skipAuctionOnDecline: asBool(rec.skipAuctionOnDecline, false),
    vietnamQuickWin: asBool(rec.vietnamQuickWin, false),
  };
}

function normalizeSentiment(
  raw: unknown,
  fallback: CardSentiment = 'neutral',
): CardSentiment {
  return raw === 'positive' || raw === 'negative' || raw === 'neutral'
    ? raw
    : fallback;
}

function normalizeGameMode(val: unknown): GameMode {
  const s = asStr(val, 'solo_ai');
  if (s === 'online_pvp' || s === 'online') return 'online_pvp';
  if (s === 'online_mixed') return 'online_mixed';
  return 'solo_ai';
}

function normalizeDifficulty(val: unknown): BotDifficulty {
  const s = asStr(val, 'medium');
  if (s === 'easy' || s === 'hard') return s;
  return 'medium';
}

function normalizePhase(
  rawPhase: unknown,
  currentPlayer: PlayerState | undefined,
  hasActiveTrade: boolean,
): GamePhase {
  const s = asStr(rawPhase, 'pre_roll');
  if (s === 'card_reveal') return 'card_reveal';
  if (s === 'utility_card_roll') return 'utility_card_roll';
  if (s === 'jail_entry_confirm' || s === 'jail_entry_goojf') {
    return 'jail_entry_confirm';
  }
  if (s === 'tax_choice') return 'tax_choice';
  if (hasActiveTrade) return 'trade_pending';
  switch (s) {
    case 'buy_or_auction':
    case 'buy_decision':
      return 'buy_decision';
    case 'post_roll':
    case 'turn_end':
      return 'turn_end';
    case 'pre_roll':
      return currentPlayer?.inJail ? 'jail_decision' : 'pre_roll';
    case 'lobby':
    case 'roll_off':
    case 'jail_decision':
    case 'auction':
    case 'debt_resolution':
    case 'mortgage_transfer':
    case 'trade_pending':
    case 'game_over':
      return s;
    default:
      return 'pre_roll';
  }
}

function normalizeGoojfCards(raw: unknown): GoojfCardOrigin[] {
  if (!Array.isArray(raw)) return [];
  const out: GoojfCardOrigin[] = [];
  for (const item of raw) {
    if (item === 'chance' || item === 'community_chest') {
      out.push(item);
    } else {
      const rec = asRec(item);
      if (rec) {
        const deck = asStr(rec.deck, 'chance') as CardDeckType;
        out.push(deck === 'community_chest' ? 'community_chest' : 'chance');
      }
    }
  }
  return out;
}

function normalizePlayers(raw: unknown): PlayerState[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const r = asRec(item) ?? {};
    const pType = asStr(r.playerType, 'bot');
    const playerType =
      pType === 'user' || pType === 'guest' || pType === 'bot' ? pType : 'bot';
    return {
      id: asStr(r.id, `p_${idx}`),
      playerType,
      playerId: typeof r.playerId === 'string' ? r.playerId : null,
      displayName: asStr(r.displayName, `Người chơi ${idx + 1}`),
      username: typeof r.username === 'string' ? r.username : null,
      avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : null,
      avatarSeed: typeof r.avatarSeed === 'string' ? r.avatarSeed : null,
      tokenId: normalizeTokenId(r.tokenId),
      botDifficulty: r.botDifficulty
        ? normalizeDifficulty(r.botDifficulty)
        : undefined,
      seatIndex: asNum(r.seatIndex, idx),
      position: asNum(r.position, 0),
      cash: asNum(r.cash, MONOPOLY_CONSTANTS.STARTING_CASH),
      inJail: asBool(r.inJail, false),
      jailTurns: asNum(r.jailTurns, 0),
      goojfCards: normalizeGoojfCards(r.goojfCards),
      doublesCount: asNum(r.doublesCount, 0),
      bankrupt: asBool(r.bankrupt, false),
      bankruptOrder:
        typeof r.bankruptOrder === 'number'
          ? r.bankruptOrder
          : typeof r.eliminationOrder === 'number' && r.eliminationOrder > 0
            ? r.eliminationOrder
            : null,
      bankruptByPlayerId:
        typeof r.bankruptByPlayerId === 'string' ? r.bankruptByPlayerId : null,
      bankruptciesInflicted: asNum(r.bankruptciesInflicted, 0),
      connected: asBool(r.connected, true),
      ready: asBool(r.ready, true),
      rollOffScore:
        typeof r.rollOffScore === 'number' ? r.rollOffScore : undefined,
    };
  });
}

function normalizeProperties(raw: unknown): Record<number, PropertyState> {
  const out: Record<number, PropertyState> = {};
  for (const idx of OWNABLE_TILE_INDICES) {
    out[idx] = {
      tileIndex: idx,
      ownerId: null,
      houses: 0,
      hotel: false,
      mortgaged: false,
    };
  }
  const rec = asRec(raw);
  if (!rec) return out;

  for (const [key, val] of Object.entries(rec)) {
    const r = asRec(val);
    if (!r) continue;
    const tileIndex = asNum(r.tileIndex ?? r.tileId ?? key, -1);
    if (tileIndex < 0) continue;
    const rawHouses = asNum(r.houses, 0);
    const hasHotel = asBool(r.hotel, rawHouses >= 5);
    out[tileIndex] = {
      tileIndex,
      ownerId:
        typeof r.ownerId === 'string' && r.ownerId.trim() ? r.ownerId : null,
      houses: hasHotel ? 0 : Math.max(0, Math.min(4, rawHouses)),
      hotel: hasHotel,
      mortgaged: asBool(r.mortgaged, false),
    };
  }
  return out;
}

function normalizeAuction(raw: unknown): AuctionState | null {
  const r = asRec(raw);
  if (!r) return null;
  const tileIndex = asNum(r.tileIndex ?? r.tileId, -1);
  if (tileIndex < 0) return null;
  const currentBid = asNum(r.currentBid ?? r.highestBid, 0);
  const activeIds = Array.isArray(r.activeBidderIds)
    ? r.activeBidderIds.map((x) => String(x))
    : Array.isArray(r.eligiblePlayerIds)
      ? r.eligiblePlayerIds.map((x) => String(x))
      : [];
  const passedIds = Array.isArray(r.passedPlayerIds)
    ? r.passedPlayerIds.map((x) => String(x))
    : [];
  const filteredActive = activeIds.filter((id) => !passedIds.includes(id));

  return {
    id: asStr(r.id, `auc_${tileIndex}`),
    tileIndex,
    reason:
      asStr(r.reason) === 'bank_bankruptcy'
        ? 'bank_bankruptcy'
        : 'declined_purchase',
    queueRemainingTileIndices: Array.isArray(r.queueRemainingTileIndices)
      ? r.queueRemainingTileIndices.map((n) => asNum(n, 0))
      : Array.isArray(r.queueTileIds)
        ? r.queueTileIds.map((n) => asNum(n, 0))
        : [],
    currentBid,
    minNextBid: asNum(
      r.minNextBid,
      currentBid > 0 ? currentBid + 10 : MONOPOLY_CONSTANTS.AUCTION_MIN_BID,
    ),
    highestBidderId:
      typeof r.highestBidderId === 'string' && r.highestBidderId
        ? r.highestBidderId
        : null,
    activeBidderIds: filteredActive,
    passedPlayerIds: passedIds,
    currentBidderId:
      typeof r.currentBidderId === 'string' && r.currentBidderId
        ? r.currentBidderId
        : (filteredActive[0] ?? null),
    startedAt: asStr(r.startedAt, new Date().toISOString()),
  };
}

function normalizeTrade(raw: unknown): TradeOffer | null {
  const r = asRec(raw);
  if (!r) return null;
  return {
    id: asStr(r.id, 'trade_active'),
    fromPlayerId: asStr(r.fromPlayerId),
    toPlayerId: asStr(r.toPlayerId),
    offerCash: asNum(r.offerCash, 0),
    requestCash: asNum(r.requestCash, 0),
    offerTiles: Array.isArray(r.offerTiles)
      ? r.offerTiles.map((n) => asNum(n, 0))
      : Array.isArray(r.offerTileIds)
        ? r.offerTileIds.map((n) => asNum(n, 0))
        : [],
    requestTiles: Array.isArray(r.requestTiles)
      ? r.requestTiles.map((n) => asNum(n, 0))
      : Array.isArray(r.requestTileIds)
        ? r.requestTileIds.map((n) => asNum(n, 0))
        : [],
    offerGoojf: asNum(r.offerGoojf, 0),
    requestGoojf: asNum(r.requestGoojf, 0),
    status: 'pending',
    createdAt: asStr(r.createdAt, new Date().toISOString()),
  };
}

function normalizePendingDebt(raw: unknown): PendingDebt | null {
  const r = asRec(raw);
  if (!r) return null;
  const rawCreditor = asStr(r.creditorId, '');
  const rawCreditors = Array.isArray(r.creditorSplit)
    ? r.creditorSplit
    : Array.isArray(r.creditors)
      ? r.creditors
      : [];
  const creditorSplit =
    rawCreditors.length > 0
      ? rawCreditors
          .map((item) => {
            const c = asRec(item);
            if (!c) return null;
            return {
              playerId: asStr(c.playerId),
              amount: asNum(c.amount, 0),
            };
          })
          .filter((x): x is { playerId: string; amount: number } => Boolean(x))
      : undefined;

  return {
    id: asStr(r.id, 'debt_active'),
    debtorId: asStr(r.debtorId),
    creditorId:
      !rawCreditor || rawCreditor === 'multi' ? null : rawCreditor,
    creditorSplit,
    amount: asNum(r.amount, 0),
    reason: asStr(r.reason, 'Nghĩa vụ thanh toán'),
    goesToFreeParking: asBool(r.goesToFreeParking ?? r.toFreeParkingPot, false),
    cardLocked: asBool(r.cardLocked, false),
    resumePhase: 'turn_end',
    pendingJailRoll: Array.isArray(r.pendingJailRoll)
      ? [asNum(r.pendingJailRoll[0], 1), asNum(r.pendingJailRoll[1], 1)]
      : null,
  };
}

function normalizeMortgageTransfers(raw: unknown): PendingMortgageTransfer[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      const r = asRec(item);
      if (!r) return null;
      const tileIndex = asNum(r.tileIndex ?? r.tileId, -1);
      if (tileIndex < 0) return null;
      return {
        id: asStr(r.id, `mt_${tileIndex}_${idx}`),
        playerId: asStr(r.playerId ?? r.ownerId),
        tileIndex,
        mortgagePrincipal: asNum(r.mortgagePrincipal ?? r.mortgageValue, 0),
        transferFee10: asNum(r.transferFee10 ?? r.transferFee, 0),
        unmortgageTotal110: asNum(
          r.unmortgageTotal110 ?? r.unmortgageCost,
          0,
        ),
        source:
          asStr(r.source) === 'bankruptcy' ? 'bankruptcy' : ('trade' as const),
      };
    })
    .filter((x): x is PendingMortgageTransfer => Boolean(x));
}

function normalizePendingJailEntry(raw: unknown): PendingJailEntry | null {
  const r = asRec(raw);
  if (!r) return null;
  const playerId = asStr(r.playerId);
  if (!playerId) return null;
  const srcRaw = asStr(r.source, 'go_to_jail_tile');
  const source: JailEntrySource =
    srcRaw === 'card' || srcRaw === 'three_doubles'
      ? srcRaw
      : 'go_to_jail_tile';
  return {
    playerId,
    source,
    reasonVi: asStr(r.reasonVi ?? r.reason, 'Vào Nhà Tù'),
    reasonEn: typeof r.reasonEn === 'string' ? r.reasonEn : undefined,
    reasonJa: typeof r.reasonJa === 'string' ? r.reasonJa : undefined,
    cardId: typeof r.cardId === 'string' && r.cardId ? r.cardId : undefined,
    goojfCount: Math.max(1, asNum(r.goojfCount, 1)),
  };
}

function normalizePendingTaxChoice(raw: unknown): PendingTaxChoice | null {
  const r = asRec(raw);
  if (!r) return null;
  const playerId = asStr(r.playerId);
  if (!playerId) return null;
  return {
    playerId,
    tileIndex: asNum(r.tileIndex ?? r.tileId, 4),
    fixedAmount: asNum(r.fixedAmount, 2_000),
    percentAmount: asNum(r.percentAmount, 0),
  };
}

function normalizeBackendEventType(raw: unknown): GameEventType {
  const s = asStr(raw, 'dice_rolled');
  switch (s) {
    case 'go_salary':
      return 'passed_go';
    case 'rent_charged':
    case 'utility_card_rent':
      return 'rent_paid';
    case 'no_rent_owner_in_jail':
    case 'rent_waived':
      return 'rent_waived';
    case 'tax_due':
      return 'tax_paid';
    case 'tax_choice_prompt':
      return 'tax_choice_prompt';
    case 'jail_entry_prompt':
      return 'jail_entry_prompt';
    case 'vietnam_quick_win':
      return 'vietnam_quick_win';
    case 'free_parking_pot':
      return 'free_parking_won';
    case 'build_house':
      return 'house_built';
    case 'sell_house':
    case 'sell_house_shortage':
      return 'house_sold';
    case 'mortgage':
      return 'property_mortgaged';
    case 'unmortgage':
      return 'property_unmortgaged';
    case 'mortgage_transfer_fee':
    case 'mortgage_transfer_keep':
    case 'mortgage_transfer_unmortgage':
    case 'mortgage_transfer_unmortgaged':
      return 'mortgage_transfer_resolved';
    case 'auction_no_bids':
      return 'auction_unsold';
    case 'jail_bail_paid':
    case 'jail_goojf_used':
    case 'jail_doubles_escape':
    case 'jail_forced_bail':
      return 'left_jail';
    case 'go_to_jail':
      return 'sent_to_jail';
    case 'bankruptcy':
    case 'bankruptcy_bank':
    case 'bankruptcy_creditor':
    case 'bankruptcy_multi':
      return 'player_bankrupt';
    case 'trade_offer':
      return 'trade_proposed';
    default:
      return s as GameEventType;
  }
}

function normalizeEvents(raw: unknown): GameEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const r = asRec(item) ?? {};
    const msg = asStr(r.messageVi ?? r.message, '');
    const msgEn = asStr(r.messageEn ?? r.message, msg);
    const diceArr = Array.isArray(r.dice) && r.dice.length >= 2
      ? ([asNum(r.dice[0], 1), asNum(r.dice[1], 1)] as [number, number])
      : undefined;
    const rawTile = r.tileIndex ?? r.tileId;
    return {
      seq: asNum(r.seq, idx + 1),
      type: normalizeBackendEventType(r.type),
      actorId: typeof r.actorId === 'string' ? r.actorId : null,
      targetId: typeof r.targetId === 'string' ? r.targetId : null,
      tileIndex:
        typeof rawTile === 'number' && Number.isFinite(rawTile)
          ? rawTile
          : undefined,
      amount: typeof r.amount === 'number' ? r.amount : undefined,
      dice: diceArr,
      cardId: typeof r.cardId === 'string' ? r.cardId : undefined,
      sentiment:
        r.sentiment === 'positive' ||
        r.sentiment === 'negative' ||
        r.sentiment === 'neutral'
          ? r.sentiment
          : undefined,
      messageVi: msg,
      messageEn: msgEn,
      timestamp: asStr(r.timestamp, new Date().toISOString()),
    };
  });
}

function normalizeStandings(raw: unknown): FinalStanding[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const r = asRec(item) ?? {};
    const pType = asStr(r.playerType, 'bot');
    return {
      playerId: asStr(r.playerId, `p_${idx}`),
      playerType:
        pType === 'user' || pType === 'guest' || pType === 'bot'
          ? pType
          : 'bot',
      displayName: asStr(r.displayName, `Người chơi ${idx + 1}`),
      tokenId: normalizeTokenId(r.tokenId),
      placement: asNum(r.placement, idx + 1),
      netWorth: asNum(r.netWorth, 0),
      finalCash: asNum(r.finalCash, 0),
      propertiesOwned: asNum(r.propertiesOwned, 0),
      monopoliesCount: asNum(r.monopoliesCount, 0),
      bankruptciesInflicted: asNum(r.bankruptciesInflicted, 0),
      score: asNum(r.score, 0),
      eloDelta: asNum(r.eloDelta, 0),
    };
  });
}

export function normalizeBackendGameState(raw: unknown): MonopolyGameState | null {
  const r = asRec(raw);
  if (!r) return null;

  const players = normalizePlayers(r.players);
  const currentPlayerIndex = asNum(
    r.currentPlayerIndex ?? r.currentPlayerIdx,
    0,
  );
  const currentPlayer = players[currentPlayerIndex];
  const rules = normalizeRules(r.rules);
  const activeTrade = normalizeTrade(r.activeTrade ?? r.pendingTrade);
  const phase = normalizePhase(r.phase, currentPlayer, Boolean(activeTrade));

  const lastDiceRaw = r.lastDice;
  const lastDice: [number, number] | null =
    Array.isArray(lastDiceRaw) &&
    lastDiceRaw.length >= 2 &&
    (asNum(lastDiceRaw[0], 0) > 0 || asNum(lastDiceRaw[1], 0) > 0)
      ? [asNum(lastDiceRaw[0], 1), asNum(lastDiceRaw[1], 1)]
      : null;

  const rawPendingBuy = r.pendingBuyTileIndex ?? r.pendingBuyTileId;
  const pendingBuyTileIndex =
    typeof rawPendingBuy === 'number' && Number.isFinite(rawPendingBuy)
      ? rawPendingBuy
      : null;

  let lastDrawnCard: MonopolyGameState['lastDrawnCard'] = null;
  const rawDrawn = asRec(r.lastDrawnCard) ?? asRec(r.pendingCard);
  const rawCard = asRec(r.lastCard);
  if (rawDrawn && asRec(rawDrawn.card)) {
    const rawCardRec = asRec(rawDrawn.card);
    const cardId = asStr(rawCardRec?.id);
    const known = CARD_BY_ID[cardId];
    if (known) {
      const tileRaw = rawDrawn.tileIndex ?? rawDrawn.tileId;
      lastDrawnCard = {
        card: known,
        playerId: asStr(rawDrawn.playerId, currentPlayer?.id ?? ''),
        sentiment: normalizeSentiment(
          rawDrawn.sentiment ?? rawCardRec?.sentiment,
          known.sentiment,
        ),
        tileIndex:
          typeof tileRaw === 'number' && Number.isFinite(tileRaw)
            ? tileRaw
            : undefined,
        diceSum:
          typeof rawDrawn.diceSum === 'number' ? rawDrawn.diceSum : undefined,
      };
    }
  } else if (rawCard) {
    const cardId = asStr(rawCard.id);
    const known = CARD_BY_ID[cardId];
    if (known) {
      lastDrawnCard = {
        card: known,
        playerId: currentPlayer?.id ?? '',
        sentiment: normalizeSentiment(rawCard.sentiment, known.sentiment),
      };
    }
  }
  const pendingJailEntry = normalizePendingJailEntry(r.pendingJailEntry);
  const pendingTaxChoice = normalizePendingTaxChoice(r.pendingTaxChoice);
  const pendingUtilityRoll = asBool(
    r.pendingUtilityRoll,
    phase === 'utility_card_roll',
  );

  const events = normalizeEvents(r.events);
  const canRollAgain = asBool(r.canRollAgain ?? r.hasExtraRoll, false);

  return {
    gameId: asStr(r.gameId ?? r.id, 'game'),
    roomCode: asStr(r.roomCode, ''),
    mode: normalizeGameMode(r.mode),
    ruleMode:
      asStr(r.ruleMode) === 'house'
        ? 'house'
        : asStr(r.ruleMode) === 'official'
          ? 'official'
          : getRuleMode(rules),
    rules,
    botDifficulty: normalizeDifficulty(r.botDifficulty),
    phase,
    phaseBeforeInterrupt: null,
    turnNumber: asNum(r.turnNumber, 1),
    roundNumber: asNum(r.roundNumber, 1),
    currentPlayerIndex,
    players,
    properties: normalizeProperties(r.properties),
    bankHousesRemaining: asNum(
      r.bankHousesRemaining ?? r.bankHouses,
      MONOPOLY_CONSTANTS.MAX_BANK_HOUSES,
    ),
    bankHotelsRemaining: asNum(
      r.bankHotelsRemaining ?? r.bankHotels,
      MONOPOLY_CONSTANTS.MAX_BANK_HOTELS,
    ),
    freeParkingPot: asNum(r.freeParkingPot, 0),
    lastDice,
    lastDiceWasDoubles:
      asBool(r.lastDiceWasDoubles, false) ||
      Boolean(lastDice && lastDice[0] === lastDice[1]),
    canRollAgain,
    hasRolledThisTurn:
      asBool(r.hasRolledThisTurn, phase === 'turn_end' || phase === 'buy_decision'),
    pendingBuyTileIndex,
    activeAuction: normalizeAuction(r.activeAuction ?? r.auction),
    activeTrade,
    pendingDebt: normalizePendingDebt(r.pendingDebt),
    pendingMortgageTransfers: normalizeMortgageTransfers(
      r.pendingMortgageTransfers,
    ),
    pendingJailEntry,
    pendingTaxChoice,
    pendingUtilityRoll,
    lastDrawnCard,
    chanceDeck: Array.isArray(r.chanceDeck)
      ? r.chanceDeck.map((s) => String(s))
      : [],
    chanceDiscard: Array.isArray(r.chanceDiscard)
      ? r.chanceDiscard.map((s) => String(s))
      : [],
    communityDeck: Array.isArray(r.communityDeck)
      ? r.communityDeck.map((s) => String(s))
      : [],
    communityDiscard: Array.isArray(r.communityDiscard)
      ? r.communityDiscard.map((s) => String(s))
      : [],
    events,
    nextEventSeq: asNum(r.nextEventSeq ?? r.eventSeq, events.length + 1),
    winnerId:
      typeof r.winnerId === 'string' && r.winnerId ? r.winnerId : null,
    standings: normalizeStandings(r.standings ?? r.finalStandings),
    startedAt: asStr(r.startedAt, new Date().toISOString()),
    finishedAt: typeof r.finishedAt === 'string' ? r.finishedAt : null,
    version: asNum(r.version ?? r.eventSeq, 1),
  };
}

export function normalizeRoomSnapshot(raw: unknown): RoomSnapshot | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const r = asRec(outer.room) ?? asRec(outer.data) ?? outer;
  if (!r || (!r.id && !r.code)) return null;

  const rules = normalizeRules(r.rules);
  const rawPlayers = Array.isArray(r.players) ? r.players : [];
  const players: RoomPlayerSummary[] = rawPlayers.map((item, idx) => {
    const p = asRec(item) ?? {};
    const pType = asStr(p.playerType, 'bot');
    return {
      id: asStr(p.id, `p_${idx}`),
      playerType:
        pType === 'user' || pType === 'guest' || pType === 'bot'
          ? pType
          : 'bot',
      playerId: typeof p.playerId === 'string' ? p.playerId : null,
      displayName: asStr(p.displayName, `Người chơi ${idx + 1}`),
      username: typeof p.username === 'string' ? p.username : null,
      avatarUrl: typeof p.avatarUrl === 'string' ? p.avatarUrl : null,
      avatarSeed: typeof p.avatarSeed === 'string' ? p.avatarSeed : null,
      tokenId: normalizeTokenId(p.tokenId),
      botDifficulty: p.botDifficulty
        ? normalizeDifficulty(p.botDifficulty)
        : undefined,
      isHost: asBool(p.isHost, idx === 0),
      ready: asBool(p.ready, true),
      connected: asBool(p.connected, true),
    };
  });

  const gameState = normalizeBackendGameState(r.gameState ?? r.game ?? r.state);
  const code = asStr(r.code ?? r.roomCode, '');
  if (gameState && !gameState.roomCode && code) {
    gameState.roomCode = code;
  }

  const rawStatus = asStr(r.status, gameState ? 'playing' : 'waiting');
  const status =
    rawStatus === 'playing' || rawStatus === 'finished' ? rawStatus : 'waiting';

  return {
    id: asStr(r.id, code || 'room'),
    code,
    name: asStr(r.name, code ? `Phòng ${code}` : 'Bàn Tỷ Phú'),
    hostPlayerId: asStr(r.hostPlayerId ?? r.hostId, players[0]?.id ?? ''),
    status: gameState?.phase === 'game_over' ? 'finished' : status,
    mode: normalizeGameMode(r.mode),
    ruleMode:
      asStr(r.ruleMode) === 'house'
        ? 'house'
        : asStr(r.ruleMode) === 'official'
          ? 'official'
          : getRuleMode(rules),
    rules,
    maxPlayers: Math.max(2, Math.min(4, asNum(r.maxPlayers, 4))),
    botDifficulty: normalizeDifficulty(r.botDifficulty),
    isPrivate: asBool(r.isPrivate, false),
    players,
    gameState,
    version: asNum(r.version ?? gameState?.version, 1),
    createdAt: asStr(r.createdAt, new Date().toISOString()),
    updatedAt: asStr(r.updatedAt, new Date().toISOString()),
  };
}

/**
 * Serializes a frontend ActionPayload into the exact JSON format accepted by the Go backend.
 */
export function serializeActionForBackend(
  action: ActionPayload,
): Record<string, unknown> {
  switch (action.type) {
    case 'pay_jail_bail':
      return { type: 'pay_bail' };
    case 'use_jail_card':
      return { type: 'use_goojf' };
    case 'roll_jail_doubles':
      return { type: 'roll_dice' };
    case 'build_house':
      return { type: 'build_house', tileId: action.tileIndex };
    case 'sell_house':
      return {
        type: 'sell_house',
        tileId: action.tileIndex,
        ...(action.targetLevel !== undefined
          ? { targetLevel: action.targetLevel }
          : {}),
      };
    case 'mortgage_property':
      return { type: 'mortgage', tileId: action.tileIndex };
    case 'unmortgage_property':
      return { type: 'unmortgage', tileId: action.tileIndex };
    case 'resolve_mortgage_transfer':
      return {
        type: 'resolve_mortgage_transfer',
        transferId: action.transferId,
        choice: action.choice,
      };
    case 'propose_trade':
      return {
        type: 'propose_trade',
        toPlayerId: action.toPlayerId,
        offerCash: action.offerCash,
        requestCash: action.requestCash,
        offerTileIds: action.offerTiles,
        requestTileIds: action.requestTiles,
        offerGoojf: action.offerGoojf,
        requestGoojf: action.requestGoojf,
      };
    case 'confirm_jail_use_goojf':
      return { type: 'confirm_jail_use_goojf' };
    case 'confirm_jail_enter':
      return { type: 'confirm_jail_enter' };
    case 'choose_income_tax':
      return {
        type: 'choose_income_tax',
        taxChoice: action.taxChoice === 'percent' ? 'percent' : 'fixed',
      };
    case 'roll_utility_dice':
      return { type: 'roll_utility_dice' };
    case 'acknowledge_card':
      return { type: 'acknowledge_card' };
    default:
      return { ...action };
  }
}

export function normalizeGuestProfilePayload(
  raw: unknown,
): { profile: GuestProfile; guestToken: string } | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const body = asRec(outer.data) ?? outer;
  const p = asRec(body.profile) ?? asRec(body.guest) ?? body;
  const id = asStr(p.id);
  if (!id) return null;

  const guestToken = asStr(body.guestToken ?? p.guestToken, '');
  const statsRec = asRec(p.stats ?? body.stats);
  const profile: GuestProfile = {
    id,
    displayName: asStr(p.displayName, 'Khách Tỷ Phú'),
    avatarSeed: asStr(p.avatarSeed, id.slice(0, 8)),
    guestToken: guestToken || undefined,
    claimedByUserId:
      typeof p.claimedByUserId === 'string' ? p.claimedByUserId : null,
    stats: statsRec
      ? {
          elo: asNum(statsRec.elo, 1200),
          bestScore: asNum(statsRec.bestScore, 0),
          gamesPlayed: asNum(statsRec.gamesPlayed, 0),
          wins: asNum(statsRec.wins, 0),
          rank:
            typeof statsRec.rank === 'number' ? statsRec.rank : null,
        }
      : undefined,
    createdAt: asStr(p.createdAt, new Date().toISOString()),
    updatedAt: asStr(p.updatedAt, new Date().toISOString()),
  };
  return { profile, guestToken };
}

function normalizeLeaderboardEntry(
  raw: unknown,
  fallbackRank: number,
): LeaderboardEntry | null {
  const r = asRec(raw);
  if (!r) return null;
  const gamesPlayed = asNum(r.gamesPlayed, 0);
  const wins = asNum(r.wins, 0);
  return {
    rank: asNum(r.rank, fallbackRank),
    playerType: asStr(r.playerType) === 'guest' ? 'guest' : 'user',
    playerId: asStr(r.playerId ?? r.id),
    displayName: asStr(r.displayName, 'Tỷ Phú'),
    username: typeof r.username === 'string' ? r.username : null,
    avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : null,
    avatarSeed: typeof r.avatarSeed === 'string' ? r.avatarSeed : null,
    elo: asNum(r.elo, 1200),
    bestScore: asNum(r.bestScore, 0),
    totalScore: asNum(r.totalScore, 0),
    gamesPlayed,
    officialGamesPlayed: asNum(r.officialGamesPlayed, gamesPlayed),
    wins,
    winRate:
      typeof r.winRate === 'number'
        ? r.winRate
        : gamesPlayed > 0
          ? Math.round((wins / gamesPlayed) * 1000) / 10
          : 0,
    peakNetWorth: asNum(r.peakNetWorth, 0),
    bankruptciesInflicted: asNum(r.bankruptciesInflicted, 0),
    bestTurnWin:
      typeof r.bestTurnWin === 'number' ? r.bestTurnWin : null,
    lastPlayedAt:
      typeof r.lastPlayedAt === 'string' ? r.lastPlayedAt : null,
  };
}

export function normalizeLeaderboardPayload(
  raw: unknown,
  fallbackParams: {
    filter: LeaderboardFilter;
    ruleMode: LeaderboardRuleFilter;
    sort: LeaderboardSort;
    limit: number;
    offset: number;
  },
): LeaderboardResponse {
  const outer = asRec(raw) ?? {};
  const body = asRec(outer.data) ?? outer;
  const rawList = Array.isArray(body.entries)
    ? body.entries
    : Array.isArray(body.items)
      ? body.items
      : Array.isArray(body.leaderboard)
        ? body.leaderboard
        : [];
  const offset = asNum(body.offset, fallbackParams.offset);
  const entries = rawList
    .map((item, idx) => normalizeLeaderboardEntry(item, offset + idx + 1))
    .filter((x): x is LeaderboardEntry => Boolean(x));

  const myEntry = normalizeLeaderboardEntry(
    body.myEntry ?? body.me ?? body.currentPlayer,
    0,
  );

  return {
    entries,
    total: asNum(body.total, entries.length),
    limit: asNum(body.limit, fallbackParams.limit),
    offset,
    filter: fallbackParams.filter,
    ruleMode: fallbackParams.ruleMode,
    sort: fallbackParams.sort,
    myEntry,
  };
}

export function normalizeMatchHistoryPayload(raw: unknown): MatchHistoryItem[] {
  const outer = asRec(raw) ?? {};
  const body = asRec(outer.data) ?? outer;
  const list = Array.isArray(body.items)
    ? body.items
    : Array.isArray(body.history)
      ? body.history
      : Array.isArray(body.matches)
        ? body.matches
        : Array.isArray(raw)
          ? raw
          : [];

  return list
    .map((item): MatchHistoryItem | null => {
      const r = asRec(item);
      if (!r) return null;
      const wType = asStr(r.winnerPlayerType, 'bot');
      const winnerPlayerType: MatchHistoryItem['winnerPlayerType'] =
        wType === 'user' || wType === 'guest' || wType === 'bot'
          ? wType
          : 'bot';
      const ruleMode: MatchHistoryItem['ruleMode'] =
        asStr(r.ruleMode) === 'house' ? 'house' : 'official';
      return {
        matchId: asStr(r.matchId ?? r.id),
        roomCode: asStr(r.roomCode, 'SOLO'),
        mode: normalizeGameMode(r.mode),
        ruleMode,
        botDifficulty: r.botDifficulty
          ? normalizeDifficulty(r.botDifficulty)
          : null,
        winnerName: asStr(r.winnerName, ''),
        winnerPlayerType,
        totalTurns: asNum(r.totalTurns, 0),
        durationSeconds: asNum(r.durationSeconds, 0),
        myPlacement: asNum(r.myPlacement ?? r.placement, 1),
        myScore: asNum(r.myScore ?? r.score, 0),
        myNetWorth: asNum(r.myNetWorth ?? r.netWorth, 0),
        myEloDelta: asNum(r.myEloDelta ?? r.eloDelta, 0),
        myTokenId: normalizeTokenId(r.myTokenId ?? r.tokenId),
        finishedAt: asStr(r.finishedAt ?? r.createdAt, new Date().toISOString()),
      };
    })
    .filter((x): x is MatchHistoryItem => x !== null);
}
