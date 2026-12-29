import {
  BOARD_TILES,
  CHANCE_CARDS,
  COMMUNITY_CHEST_CARDS,
  formatVndK,
  getTileSpec,
  MONOPOLY_CONSTANTS,
  OWNABLE_TILE_INDICES,
} from '@/lib/minigame/monopoly/boardData';
import {
  countPlayerMonopolies,
  countPlayerRailroads,
  getActivePlayers,
  getMortgagePrincipal,
  getMortgageTransferFee,
  getNextActivePlayerIndex,
  getPlayerById,
  getUnmortgageCost,
} from '@/lib/minigame/monopoly/rulesHelpers';
import { computeFinalStandings } from '@/lib/minigame/monopoly/scoring';
import type {
  AuctionReason,
  CardDeckType,
  GameEvent,
  GoojfCardOrigin,
  JailEntrySource,
  MonopolyGameState,
  PendingDebt,
  PendingMortgageTransfer,
  PlayerState,
} from '@/lib/minigame/monopoly/types';

export interface MonopolyRng {
  /** Returns uniform float in [0, 1). */
  next: () => number;
  /** Optional deterministic dice override for unit tests. */
  rollDie?: () => number;
}

export function createSeededRng(seed: number): MonopolyRng {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next };
}

export function createDefaultRng(): MonopolyRng {
  return { next: () => Math.random() };
}

export function roll2d6(rng: MonopolyRng): [number, number] {
  const rollOne = (): number => {
    if (rng.rollDie) {
      const v = Math.floor(rng.rollDie());
      return Math.max(1, Math.min(6, v));
    }
    return Math.floor(rng.next() * 6) + 1;
  };
  return [rollOne(), rollOne()];
}

export function shuffleArray<T>(items: readonly T[], rng: MonopolyRng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function cloneGameState(state: MonopolyGameState): MonopolyGameState {
  return JSON.parse(JSON.stringify(state)) as MonopolyGameState;
}

export function emitEvent(
  state: MonopolyGameState,
  event: Omit<GameEvent, 'seq' | 'timestamp'>,
): void {
  const full: GameEvent = {
    ...event,
    seq: state.nextEventSeq,
    timestamp: new Date().toISOString(),
  };
  state.nextEventSeq += 1;
  state.events.push(full);
  if (state.events.length > MONOPOLY_CONSTANTS.EVENT_LOG_LIMIT) {
    state.events.splice(
      0,
      state.events.length - MONOPOLY_CONSTANTS.EVENT_LOG_LIMIT,
    );
  }
}

export function drawCardIdFromDeck(
  state: MonopolyGameState,
  deck: CardDeckType,
  rng: MonopolyRng,
): string {
  const live = deck === 'chance' ? state.chanceDeck : state.communityDeck;
  const discard =
    deck === 'chance' ? state.chanceDiscard : state.communityDiscard;

  if (live.length === 0) {
    if (discard.length > 0) {
      const reshuffled = shuffleArray(discard, rng);
      live.push(...reshuffled);
      discard.length = 0;
    } else {
      const fallback =
        deck === 'chance'
          ? CHANCE_CARDS.map((c) => c.id)
          : COMMUNITY_CHEST_CARDS.map((c) => c.id);
      live.push(...shuffleArray(fallback, rng));
    }
  }

  const cardId = live.shift();
  if (!cardId) {
    return deck === 'chance' ? CHANCE_CARDS[0].id : COMMUNITY_CHEST_CARDS[0].id;
  }
  // GOOJF cards are held out of the discard pile until returned to their exact origin deck.
  if (cardId !== 'CH10' && cardId !== 'CC05') {
    discard.push(cardId);
  }
  return cardId;
}

export function returnGoojfCardToOriginDeck(
  state: MonopolyGameState,
  origin: GoojfCardOrigin,
): void {
  if (origin === 'chance') {
    if (
      !state.chanceDeck.includes('CH10') &&
      !state.chanceDiscard.includes('CH10')
    ) {
      state.chanceDeck.push('CH10');
    }
  } else if (
    !state.communityDeck.includes('CC05') &&
    !state.communityDiscard.includes('CC05')
  ) {
    state.communityDeck.push('CC05');
  }
}

export function sendPlayerToJail(
  state: MonopolyGameState,
  player: PlayerState,
  reasonVi: string,
  reasonEn: string,
  source: JailEntrySource = 'go_to_jail_tile',
  cardId?: string,
): void {
  player.doublesCount = 0;
  state.canRollAgain = false;
  state.hasRolledThisTurn = true;
  state.pendingBuyTileIndex = null;
  state.pendingUtilityRoll = false;
  state.pendingTaxChoice = null;

  // NEVER auto-consume GOOJF: always prompt the player to choose!
  if (player.goojfCards.length > 0) {
    state.pendingJailEntry = {
      playerId: player.id,
      source,
      reasonVi,
      reasonEn,
      cardId,
      goojfCount: player.goojfCards.length,
    };
    state.phase = 'jail_entry_confirm';
    emitEvent(state, {
      type: 'jail_entry_prompt',
      actorId: player.id,
      tileIndex: player.position,
      cardId,
      messageVi: `${player.displayName} sắp vào Tù (${reasonVi}). Bạn có ${player.goojfCards.length} Thẻ Ra Tù Miễn Phí - dùng ngay hay giữ lại?`,
      messageEn: `${player.displayName} is going to Jail (${reasonEn}). Use one of ${player.goojfCards.length} Get Out of Jail Free card(s) or keep it?`,
      messageJa: `${player.displayName}は刑務所行き（${reasonEn}）。釈放カードを使いますか？`,
    });
    return;
  }

  player.position = MONOPOLY_CONSTANTS.JAIL_TILE;
  player.inJail = true;
  player.jailTurns = 0;
  state.pendingJailEntry = null;
  state.phase = 'turn_end';

  emitEvent(state, {
    type: 'sent_to_jail',
    actorId: player.id,
    tileIndex: MONOPOLY_CONSTANTS.JAIL_TILE,
    cardId,
    messageVi: `${player.displayName} vào Tù (${reasonVi}).`,
    messageEn: `${player.displayName} went to Jail (${reasonEn}).`,
    messageJa: `${player.displayName}は刑務所へ収監されました。`,
  });
}

export function finishGame(
  state: MonopolyGameState,
  reasonVi: string,
  reasonEn: string,
  forcedWinnerId?: string | null,
): void {
  state.phase = 'game_over';
  state.activeAuction = null;
  state.activeTrade = null;
  state.pendingDebt = null;
  state.pendingDebtQueue = [];
  state.pendingMortgageTransfers = [];
  state.pendingBuyTileIndex = null;
  state.pendingJailEntry = null;
  state.pendingTaxChoice = null;
  state.pendingUtilityRoll = false;
  state.lastDrawnCard = null;
  state.canRollAgain = false;
  state.finishedAt = new Date().toISOString();
  state.standings = computeFinalStandings(state, forcedWinnerId);
  state.winnerId = forcedWinnerId ?? state.standings[0]?.playerId ?? null;

  const winnerName = state.standings[0]?.displayName ?? '';
  emitEvent(state, {
    type: 'game_over',
    actorId: state.winnerId,
    messageVi: `Trận đấu kết thúc (${reasonVi}). ${winnerName} trở thành Tỷ Phú!`,
    messageEn: `Game over (${reasonEn}). ${winnerName} wins!`,
  });
}

export function checkVietnamQuickWin(state: MonopolyGameState): boolean {
  if (!state.rules.vietnamQuickWin || state.phase === 'game_over') {
    return false;
  }
  const count = state.players.length;
  for (let offset = 0; offset < count; offset += 1) {
    const p = state.players[(state.currentPlayerIndex + offset) % count];
    if (!p || p.bankrupt) continue;
    const monopolies = countPlayerMonopolies(state, p.id);
    const railroads = countPlayerRailroads(state, p.id);
    if (monopolies >= 3 || railroads >= 4) {
      const byMonopolies = monopolies >= 3;
      const reasonVi = byMonopolies
        ? 'Thắng Nhanh Việt Nam: hoàn thành 3 bộ màu độc quyền'
        : 'Thắng Nhanh Việt Nam: sở hữu trọn bộ 4 Nhà Ga';
      const reasonEn = byMonopolies
        ? 'Vietnam Quick Win: completed 3 color monopolies'
        : 'Vietnam Quick Win: owns all 4 Railroads';
      const reasonJa = byMonopolies
        ? 'ベトナム速攻勝利: カラーグループ3独占達成'
        : 'ベトナム速攻勝利: 全4駅を独占';
      emitEvent(state, {
        type: 'vietnam_quick_win',
        actorId: p.id,
        messageVi: `${p.displayName} kích hoạt ${reasonVi}!`,
        messageEn: `${p.displayName} triggered ${reasonEn}!`,
        messageJa: `${p.displayName}が${reasonJa}！`,
      });
      finishGame(state, reasonVi, reasonEn, p.id);
      return true;
    }
  }
  return false;
}

export function checkSingleSurvivorGameOver(state: MonopolyGameState): boolean {
  if (state.phase === 'game_over') return true;
  const active = getActivePlayers(state);
  if (active.length <= 1) {
    finishGame(
      state,
      'người chơi cuối cùng trụ vững',
      'last billionaire standing',
    );
    return true;
  }
  if (checkVietnamQuickWin(state)) return true;
  return false;
}

export function startAuctionForTile(
  state: MonopolyGameState,
  tileIndex: number,
  reason: AuctionReason,
  queueRemaining: number[] = [],
  startFromPlayerIndex?: number,
): void {
  const active = getActivePlayers(state);
  if (active.length === 0) {
    checkSingleSurvivorGameOver(state);
    return;
  }

  const orderedIds: string[] = [];
  const startIdx =
    startFromPlayerIndex !== undefined
      ? startFromPlayerIndex
      : state.currentPlayerIndex;
  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[(startIdx + i) % state.players.length];
    if (!p.bankrupt) {
      orderedIds.push(p.id);
    }
  }

  const tile = getTileSpec(tileIndex);
  state.phase = 'auction';
  state.pendingBuyTileIndex = null;
  state.activeAuction = {
    id: `auc_${state.version}_${tileIndex}_${state.nextEventSeq}`,
    tileIndex,
    reason,
    queueRemainingTileIndices: [...queueRemaining],
    currentBid: 0,
    minNextBid: MONOPOLY_CONSTANTS.AUCTION_MIN_BID,
    highestBidderId: null,
    activeBidderIds: orderedIds,
    passedPlayerIds: [],
    currentBidderId: orderedIds[0] ?? null,
    startedAt: new Date().toISOString(),
  };

  emitEvent(state, {
    type: 'auction_started',
    tileIndex,
    messageVi: `Bắt đầu đấu giá ${tile.nameVi} (giá khởi điểm ${formatVndK(MONOPOLY_CONSTANTS.AUCTION_MIN_BID)}).`,
    messageEn: `Auction started for ${tile.nameEn} (opening bid ${formatVndK(MONOPOLY_CONSTANTS.AUCTION_MIN_BID, { locale: 'en' })}).`,
  });
}

export function enqueueMortgageTransfer(
  state: MonopolyGameState,
  playerId: string,
  tileIndex: number,
  source: 'trade' | 'bankruptcy',
): void {
  const principal = getMortgagePrincipal(tileIndex);
  const transferFee10 = getMortgageTransferFee(tileIndex);
  const unmortgageTotal110 = getUnmortgageCost(tileIndex);

  const transfer: PendingMortgageTransfer = {
    id: `mt_${state.version}_${tileIndex}_${state.nextEventSeq}_${state.pendingMortgageTransfers.length}`,
    playerId,
    tileIndex,
    mortgagePrincipal: principal,
    transferFee10,
    unmortgageTotal110,
    source,
  };
  state.pendingMortgageTransfers.push(transfer);
}

export function advanceToNextTurn(state: MonopolyGameState): void {
  if (checkSingleSurvivorGameOver(state)) {
    return;
  }

  if (
    state.rules.turnLimit > 0 &&
    state.turnNumber >= state.rules.turnLimit
  ) {
    finishGame(
      state,
      `đạt giới hạn ${state.rules.turnLimit} lượt`,
      `reached ${state.rules.turnLimit}-turn limit`,
    );
    return;
  }

  const prevIdx = state.currentPlayerIndex;
  const nextIdx = getNextActivePlayerIndex(state, prevIdx);
  if (nextIdx <= prevIdx) {
    state.roundNumber += 1;
  }

  state.currentPlayerIndex = nextIdx;
  state.turnNumber += 1;
  state.lastDice = null;
  state.lastDiceWasDoubles = false;
  state.canRollAgain = false;
  state.hasRolledThisTurn = false;
  state.pendingBuyTileIndex = null;
  state.pendingJailEntry = null;
  state.pendingTaxChoice = null;
  state.pendingUtilityRoll = false;
  state.lastDrawnCard = null;
  state.phaseBeforeInterrupt = null;

  const nextPlayer = state.players[nextIdx];
  nextPlayer.doublesCount = 0;
  state.phase = nextPlayer.inJail ? 'jail_decision' : 'pre_roll';

  emitEvent(state, {
    type: 'turn_ended',
    actorId: nextPlayer.id,
    messageVi: `Đến lượt của ${nextPlayer.displayName} (Lượt #${state.turnNumber}).`,
    messageEn: `It is now ${nextPlayer.displayName}'s turn (Turn #${state.turnNumber}).`,
  });
}

export function resumeAfterPostAction(state: MonopolyGameState): void {
  if (state.phase === 'game_over') return;
  if (checkSingleSurvivorGameOver(state)) return;

  if (state.pendingDebt) {
    state.phase = 'debt_resolution';
    return;
  }

  if (state.pendingDebtQueue && state.pendingDebtQueue.length > 0) {
    while (state.pendingDebtQueue.length > 0) {
      const nextDebt = state.pendingDebtQueue.shift();
      if (!nextDebt) break;
      const debtor = getPlayerById(state, nextDebt.debtorId);
      if (!debtor || debtor.bankrupt) continue;
      if (nextDebt.creditorId) {
        const creditor = getPlayerById(state, nextDebt.creditorId);
        if (!creditor || creditor.bankrupt) continue;
      }
      state.pendingDebt = nextDebt;
      state.phase = 'debt_resolution';
      return;
    }
  }

  if (state.pendingMortgageTransfers.length > 0) {
    state.phase = 'mortgage_transfer';
    return;
  }

  const currentPlayer = state.players[state.currentPlayerIndex];
  if (!currentPlayer || currentPlayer.bankrupt) {
    advanceToNextTurn(state);
    return;
  }

  if (state.phaseBeforeInterrupt) {
    const saved = state.phaseBeforeInterrupt;
    state.phaseBeforeInterrupt = null;
    if (
      saved === 'debt_resolution' ||
      saved === 'auction' ||
      saved === 'mortgage_transfer' ||
      saved === 'trade_pending' ||
      saved === 'card_reveal' ||
      saved === 'utility_card_roll' ||
      saved === 'jail_entry_confirm' ||
      saved === 'tax_choice'
    ) {
      // Never restore subphases without their backing state object.
    } else if (saved === 'pre_roll' && currentPlayer.inJail) {
      state.phase = 'jail_decision';
      return;
    } else if (saved === 'jail_decision' && !currentPlayer.inJail) {
      state.phase = state.hasRolledThisTurn ? 'turn_end' : 'pre_roll';
      return;
    } else {
      state.phase = saved;
      return;
    }
  }

  if (state.canRollAgain && !currentPlayer.inJail) {
    state.phase = 'pre_roll';
    state.hasRolledThisTurn = false;
    return;
  }

  state.phase = state.hasRolledThisTurn
    ? 'turn_end'
    : currentPlayer.inJail
      ? 'jail_decision'
      : 'pre_roll';
}

export function createPendingDebt(
  state: MonopolyGameState,
  params: Omit<PendingDebt, 'id'>,
): void {
  state.pendingDebt = {
    ...params,
    id: `debt_${state.version}_${state.nextEventSeq}`,
  };
  state.phase = 'debt_resolution';

  const debtor = getPlayerById(state, params.debtorId);
  const creditor = getPlayerById(state, params.creditorId);
  const targetLabelVi = params.creditorSplit
    ? 'các người chơi'
    : creditor
      ? creditor.displayName
      : 'Ngân Hàng';
  const targetLabelEn = params.creditorSplit
    ? 'other players'
    : creditor
      ? creditor.displayName
      : 'Bank';

  emitEvent(state, {
    type: 'debt_created',
    actorId: params.debtorId,
    targetId: params.creditorId,
    amount: params.amount,
    messageVi: `${debtor?.displayName ?? params.debtorId} cần thanh toán ${formatVndK(params.amount)} cho ${targetLabelVi} (${params.reason}).`,
    messageEn: `${debtor?.displayName ?? params.debtorId} owes ${formatVndK(params.amount, { locale: 'en' })} to ${targetLabelEn} (${params.reason}).`,
  });
}

/**
 * Executes bankruptcy for `debtorId` against their active `pendingDebt`.
 * - Liquidates all buildings back to Bank for 50% cash (exact bank supply preserved).
 * - Creditor bankruptcy: transfers all remaining cash, properties (preserving mortgage state +
 *   enqueuing 10% transfer fee resolutions), and GOOJF cards to creditor.
 * - Bank / multi-creditor bankruptcy: splits cash among creditors if multi-creditor (CH15),
 *   returns GOOJF cards to exact origin decks, unmortgages all debtor properties, and starts
 *   sequential Bank Auctions for every property!
 */
export function executeBankruptcy(
  state: MonopolyGameState,
  debtorId: string,
): void {
  const debt = state.pendingDebt;
  if (!debt || debt.debtorId !== debtorId) {
    throw new Error('No pending debt for this player');
  }

  const debtor = getPlayerById(state, debtorId);
  if (!debtor || debtor.bankrupt) {
    throw new Error('Debtor is already bankrupt');
  }

  // 1. Liquidate every building on debtor's properties directly to Bank at 50% value.
  for (const idx of OWNABLE_TILE_INDICES) {
    const prop = state.properties[idx];
    if (!prop || prop.ownerId !== debtorId) continue;
    const tile = BOARD_TILES[idx];
    const halfCost = tile.houseCost ? Math.floor(tile.houseCost / 2) : 0;
    if (prop.hotel) {
      prop.hotel = false;
      prop.houses = 0;
      state.bankHotelsRemaining = Math.min(
        MONOPOLY_CONSTANTS.MAX_BANK_HOTELS,
        state.bankHotelsRemaining + 1,
      );
      debtor.cash += 5 * halfCost;
    } else if (prop.houses > 0) {
      const count = prop.houses;
      prop.houses = 0;
      state.bankHousesRemaining = Math.min(
        MONOPOLY_CONSTANTS.MAX_BANK_HOUSES,
        state.bankHousesRemaining + count,
      );
      debtor.cash += count * halfCost;
    }
  }

  const liquidatedCash = Math.max(0, debtor.cash);
  const ownedTiles = OWNABLE_TILE_INDICES.filter(
    (idx) => state.properties[idx]?.ownerId === debtorId,
  );
  const bankruptCountBefore = state.players.filter((p) => p.bankrupt).length;

  debtor.bankrupt = true;
  debtor.bankruptOrder = bankruptCountBefore + 1;
  debtor.cash = 0;
  debtor.inJail = false;
  debtor.jailTurns = 0;
  debtor.doublesCount = 0;

  // Clear pending debt, queued debts, and any pending mortgage transfers belonging to the bankrupt debtor.
  state.pendingDebt = null;
  if (state.pendingDebtQueue && state.pendingDebtQueue.length > 0) {
    state.pendingDebtQueue = state.pendingDebtQueue.filter(
      (d) => d.debtorId !== debtorId,
    );
  }
  state.pendingMortgageTransfers = state.pendingMortgageTransfers.filter(
    (mt) => mt.playerId !== debtorId,
  );
  if (
    state.activeTrade &&
    (state.activeTrade.fromPlayerId === debtorId ||
      state.activeTrade.toPlayerId === debtorId)
  ) {
    state.activeTrade = null;
  }

  const creditor = getPlayerById(state, debt.creditorId);

  if (creditor && !creditor.bankrupt && !debt.creditorSplit) {
    // Creditor Bankruptcy: transfer all cash, properties, and GOOJF cards to creditor.
    debtor.bankruptByPlayerId = creditor.id;
    creditor.bankruptciesInflicted += 1;
    creditor.cash += liquidatedCash;

    if (debtor.goojfCards.length > 0) {
      creditor.goojfCards.push(...debtor.goojfCards);
      debtor.goojfCards = [];
    }

    const inheritedMortgaged: number[] = [];
    for (const idx of ownedTiles) {
      const prop = state.properties[idx];
      if (!prop) continue;
      prop.ownerId = creditor.id;
      if (prop.mortgaged) {
        inheritedMortgaged.push(idx);
      }
    }

    emitEvent(state, {
      type: 'player_bankrupt',
      actorId: debtor.id,
      targetId: creditor.id,
      amount: liquidatedCash,
      messageVi: `${debtor.displayName} phá sản! Toàn bộ tài sản và ${formatVndK(liquidatedCash)} được chuyển cho ${creditor.displayName}.`,
      messageEn: `${debtor.displayName} is bankrupt! All assets and ${formatVndK(liquidatedCash, { locale: 'en' })} transferred to ${creditor.displayName}.`,
    });

    if (checkSingleSurvivorGameOver(state)) {
      return;
    }

    for (const tileIdx of inheritedMortgaged) {
      enqueueMortgageTransfer(state, creditor.id, tileIdx, 'bankruptcy');
    }

    if (state.pendingMortgageTransfers.length > 0) {
      state.phase = 'mortgage_transfer';
      return;
    }

    resumeAfterPostAction(state);
    return;
  }

  // Bank Bankruptcy OR Multi-Creditor Bankruptcy (CH15 Chairman):
  debtor.bankruptByPlayerId = null;

  if (debt.creditorSplit && debt.creditorSplit.length > 0) {
    // Mortgage any unmortgaged properties into the payout pool before splitting fairly among creditors,
    // matching official rules & Go backend (properties are then released unmortgaged for Bank auctions).
    let multiLiquidatedCash = liquidatedCash;
    for (const idx of ownedTiles) {
      const prop = state.properties[idx];
      if (prop && !prop.mortgaged) {
        multiLiquidatedCash += getMortgagePrincipal(idx);
      }
    }
    const liveCreditors = debt.creditorSplit.filter((c) => {
      const p = getPlayerById(state, c.playerId);
      return Boolean(p && !p.bankrupt);
    });
    if (liveCreditors.length > 0 && multiLiquidatedCash > 0) {
      const baseShare = Math.floor(multiLiquidatedCash / liveCreditors.length);
      let remainder = multiLiquidatedCash - baseShare * liveCreditors.length;
      for (const share of liveCreditors) {
        const p = getPlayerById(state, share.playerId);
        if (!p) continue;
        const payout = baseShare + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder -= 1;
        p.cash += payout;
      }
    }
  } else if (debt.goesToFreeParking && state.rules.freeParkingPot) {
    state.freeParkingPot += liquidatedCash;
  }

  // Return GOOJF cards back to their exact origin decks.
  for (const origin of debtor.goojfCards) {
    returnGoojfCardToOriginDeck(state, origin);
  }
  debtor.goojfCards = [];

  // Release all properties unmortgaged to the Bank for immediate sequential auctions.
  for (const idx of ownedTiles) {
    const prop = state.properties[idx];
    if (!prop) continue;
    prop.ownerId = null;
    prop.mortgaged = false;
    prop.houses = 0;
    prop.hotel = false;
  }

  emitEvent(state, {
    type: 'player_bankrupt',
    actorId: debtor.id,
    amount: liquidatedCash,
    messageVi: `${debtor.displayName} phá sản với Ngân Hàng! ${ownedTiles.length > 0 ? `${ownedTiles.length} bất động sản được đưa ra đấu giá.` : ''}`.trim(),
    messageEn: `${debtor.displayName} declared bankruptcy to the Bank! ${ownedTiles.length > 0 ? `${ownedTiles.length} properties go to auction.` : ''}`.trim(),
  });

  if (checkSingleSurvivorGameOver(state)) {
    return;
  }

  if (ownedTiles.length > 0) {
    const [firstTile, ...restTiles] = ownedTiles;
    const nextStart = getNextActivePlayerIndex(state, state.currentPlayerIndex);
    startAuctionForTile(
      state,
      firstTile,
      'bank_bankruptcy',
      restTiles,
      nextStart,
    );
    return;
  }

  resumeAfterPostAction(state);
}
