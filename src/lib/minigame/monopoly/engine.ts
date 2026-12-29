import {
  CHANCE_CARDS,
  COMMUNITY_CHEST_CARDS,
  DEFAULT_GAME_RULES,
  formatVndK,
  getTileSpec,
  MONOPOLY_CONSTANTS,
  OWNABLE_TILE_INDICES,
  TOKEN_SPECS,
} from '@/lib/minigame/monopoly/boardData';
import {
  type MonopolyRng,
  advanceToNextTurn,
  checkSingleSurvivorGameOver,
  checkVietnamQuickWin,
  cloneGameState,
  createDefaultRng,
  createPendingDebt,
  emitEvent,
  resumeAfterPostAction,
  returnGoojfCardToOriginDeck,
  roll2d6,
  sendPlayerToJail,
  shuffleArray,
  startAuctionForTile,
} from '@/lib/minigame/monopoly/engineHelpers';
import {
  chargeBankOrFreeParking,
  executeDeferredCardEffect,
  executeForwardMove,
  finalizeAuction,
  resolveUtilityCardRoll,
} from '@/lib/minigame/monopoly/engineMovement';
import { applyAssetOrTradeAction } from '@/lib/minigame/monopoly/engineTradeAndAssets';
import {
  getActivePlayers,
  getPlayerById,
  getRuleMode,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  BotDifficulty,
  GameMode,
  GameRulesConfig,
  MonopolyGameState,
  PlayerState,
  PlayerType,
  PropertyState,
  TokenId,
} from '@/lib/minigame/monopoly/types';

export interface CreateGamePlayerInput {
  id: string;
  playerType: PlayerType;
  playerId?: string | null;
  displayName: string;
  username?: string | null;
  avatarUrl?: string | null;
  avatarSeed?: string | null;
  tokenId?: TokenId;
  botDifficulty?: BotDifficulty;
}

export interface CreateMonopolyGameOptions {
  gameId?: string;
  roomCode?: string;
  mode?: GameMode;
  botDifficulty?: BotDifficulty;
  rules?: Partial<GameRulesConfig>;
  players: CreateGamePlayerInput[];
  rng?: MonopolyRng;
  /** Skip turn-order roll-off sorting when unit tests want fixed player order. */
  skipRollOff?: boolean;
}

export function createMonopolyGame(
  options: CreateMonopolyGameOptions,
): MonopolyGameState {
  if (options.players.length < 2 || options.players.length > 4) {
    throw new Error('Monopoly requires between 2 and 4 players');
  }

  const rng = options.rng ?? createDefaultRng();
  const rules: GameRulesConfig = {
    ...DEFAULT_GAME_RULES,
    ...(options.rules ?? {}),
  };
  const ruleMode = getRuleMode(rules);
  const botDifficulty = options.botDifficulty ?? 'medium';

  const usedTokens = new Set<TokenId>();
  const initialPlayers: PlayerState[] = options.players.map((p, idx) => {
    let tokenId = p.tokenId;
    if (!tokenId || usedTokens.has(tokenId)) {
      const available = TOKEN_SPECS.find((t) => !usedTokens.has(t.id));
      tokenId = available
        ? available.id
        : TOKEN_SPECS[idx % TOKEN_SPECS.length].id;
    }
    usedTokens.add(tokenId);
    return {
      id: p.id,
      playerType: p.playerType,
      playerId: p.playerId ?? null,
      displayName: p.displayName,
      username: p.username ?? null,
      avatarUrl: p.avatarUrl ?? null,
      avatarSeed: p.avatarSeed ?? null,
      tokenId,
      botDifficulty:
        p.playerType === 'bot' ? (p.botDifficulty ?? botDifficulty) : undefined,
      seatIndex: idx,
      position: 0,
      cash: MONOPOLY_CONSTANTS.STARTING_CASH,
      inJail: false,
      jailTurns: 0,
      goojfCards: [],
      doublesCount: 0,
      bankrupt: false,
      bankruptOrder: null,
      bankruptByPlayerId: null,
      bankruptciesInflicted: 0,
      connected: true,
      ready: true,
    };
  });

  // Official Rule 1: Turn order roll-off (ties re-roll until unique order resolved).
  const rollOffLogs: Array<{
    player: PlayerState;
    dice: [number, number];
    total: number;
  }> = [];
  if (!options.skipRollOff) {
    const scores = new Map<string, number[]>();
    for (const p of initialPlayers) {
      const dice = roll2d6(rng);
      const total = dice[0] + dice[1];
      p.rollOffScore = total;
      scores.set(p.id, [total]);
      rollOffLogs.push({ player: p, dice, total });
    }

    for (let round = 0; round < 12; round += 1) {
      const byScoreKey = new Map<string, PlayerState[]>();
      for (const p of initialPlayers) {
        const key = (scores.get(p.id) ?? []).join(',');
        const bucket = byScoreKey.get(key) ?? [];
        bucket.push(p);
        byScoreKey.set(key, bucket);
      }
      let hadTie = false;
      for (const bucket of Array.from(byScoreKey.values())) {
        if (bucket.length > 1) {
          hadTie = true;
          for (const tiedPlayer of bucket) {
            const dice = roll2d6(rng);
            const total = dice[0] + dice[1];
            scores.get(tiedPlayer.id)?.push(total);
            rollOffLogs.push({ player: tiedPlayer, dice, total });
          }
        }
      }
      if (!hadTie) break;
    }

    initialPlayers.sort((a, b) => {
      const arrA = scores.get(a.id) ?? [];
      const arrB = scores.get(b.id) ?? [];
      const len = Math.max(arrA.length, arrB.length);
      for (let i = 0; i < len; i += 1) {
        const diff = (arrB[i] ?? 0) - (arrA[i] ?? 0);
        if (diff !== 0) return diff;
      }
      return a.seatIndex - b.seatIndex;
    });
    initialPlayers.forEach((p, idx) => {
      p.seatIndex = idx;
    });
  }

  const properties: Record<number, PropertyState> = {};
  for (const tileIndex of OWNABLE_TILE_INDICES) {
    properties[tileIndex] = {
      tileIndex,
      ownerId: null,
      houses: 0,
      hotel: false,
      mortgaged: false,
    };
  }

  const now = new Date().toISOString();
  const state: MonopolyGameState = {
    gameId:
      options.gameId ?? `mg_${Date.now()}_${Math.floor(rng.next() * 10000)}`,
    roomCode: options.roomCode ?? 'SOLO',
    mode: options.mode ?? 'solo_ai',
    ruleMode,
    rules,
    botDifficulty,
    phase: 'pre_roll',
    phaseBeforeInterrupt: null,
    turnNumber: 1,
    roundNumber: 1,
    currentPlayerIndex: 0,
    players: initialPlayers,
    properties,
    bankHousesRemaining: MONOPOLY_CONSTANTS.MAX_BANK_HOUSES,
    bankHotelsRemaining: MONOPOLY_CONSTANTS.MAX_BANK_HOTELS,
    freeParkingPot: 0,
    lastDice: null,
    lastDiceWasDoubles: false,
    canRollAgain: false,
    hasRolledThisTurn: false,
    pendingBuyTileIndex: null,
    activeAuction: null,
    activeTrade: null,
    pendingDebt: null,
    pendingDebtQueue: [],
    pendingMortgageTransfers: [],
    pendingJailEntry: null,
    pendingTaxChoice: null,
    pendingUtilityRoll: false,
    lastDrawnCard: null,
    chanceDeck: shuffleArray(
      CHANCE_CARDS.map((c) => c.id),
      rng,
    ),
    chanceDiscard: [],
    communityDeck: shuffleArray(
      COMMUNITY_CHEST_CARDS.map((c) => c.id),
      rng,
    ),
    communityDiscard: [],
    events: [],
    nextEventSeq: 1,
    winnerId: null,
    standings: [],
    startedAt: now,
    finishedAt: null,
    version: 1,
  };

  for (const entry of rollOffLogs) {
    emitEvent(state, {
      type: 'roll_off',
      actorId: entry.player.id,
      dice: entry.dice,
      messageVi: `${entry.player.displayName} tung ${entry.total} điểm chọn lượt đi.`,
      messageEn: `${entry.player.displayName} rolled ${entry.total} for turn order.`,
    });
  }

  emitEvent(state, {
    type: 'game_started',
    actorId: initialPlayers[0].id,
    messageVi: `Bắt đầu ván Ai là tỷ phú? ${initialPlayers[0].displayName} đi trước!`,
    messageEn: `Game started! ${initialPlayers[0].displayName} goes first.`,
  });

  return state;
}

/**
 * Pure, immutable state reducer applying any official Monopoly player action.
 * Throws a descriptive Error if the action violates official rules.
 */
export function applyMonopolyAction(
  prevState: MonopolyGameState,
  actorId: string,
  action: ActionPayload,
  rng: MonopolyRng = createDefaultRng(),
): MonopolyGameState {
  if (prevState.phase === 'game_over') {
    throw new Error('Game is already over');
  }

  const state = cloneGameState(prevState);
  const actor = getPlayerById(state, actorId);
  if (!actor || actor.bankrupt) {
    throw new Error('Actor is not an active player');
  }

  const currentPlayer = state.players[state.currentPlayerIndex];

  if (applyAssetOrTradeAction(state, actor, currentPlayer, action, rng)) {
    checkSingleSurvivorGameOver(state);
    state.version += 1;
    return state;
  }

  switch (action.type) {
    case 'roll_dice': {
      if (state.phase !== 'pre_roll') {
        throw new Error(`Cannot roll dice during phase ${state.phase}`);
      }
      if (currentPlayer.id !== actorId) {
        throw new Error('Not your turn to roll');
      }
      if (actor.inJail) {
        throw new Error('Use jail decision actions while in Jail');
      }

      const dice = roll2d6(rng);
      const isDoubles = dice[0] === dice[1];
      state.lastDice = dice;
      state.lastDiceWasDoubles = isDoubles;
      state.hasRolledThisTurn = true;
      state.lastDrawnCard = null;
      state.pendingJailEntry = null;
      state.pendingTaxChoice = null;
      state.pendingUtilityRoll = false;

      emitEvent(state, {
        type: 'dice_rolled',
        actorId,
        dice,
        messageVi: `${actor.displayName} tung được ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}${isDoubles ? ' (Đôi!)' : ''}.`,
        messageEn: `${actor.displayName} rolled ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}${isDoubles ? ' (Doubles!)' : ''}.`,
      });

      if (isDoubles) {
        actor.doublesCount += 1;
        if (actor.doublesCount >= MONOPOLY_CONSTANTS.MAX_CONSECUTIVE_DOUBLES) {
          sendPlayerToJail(
            state,
            actor,
            'tung 3 lần đôi liên tiếp',
            'three consecutive doubles',
            'three_doubles',
          );
          break;
        }
        state.canRollAgain = true;
      } else {
        actor.doublesCount = 0;
        state.canRollAgain = false;
      }

      executeForwardMove(state, actor, dice, rng);
      break;
    }

    case 'pay_jail_bail': {
      if (state.phase !== 'jail_decision' || currentPlayer.id !== actorId) {
        throw new Error('Cannot pay jail bail right now');
      }
      if (!actor.inJail) {
        throw new Error('Player is not in Jail');
      }
      if (actor.cash < MONOPOLY_CONSTANTS.JAIL_BAIL) {
        throw new Error('Insufficient cash to pay 500K jail bail');
      }
      actor.cash -= MONOPOLY_CONSTANTS.JAIL_BAIL;
      if (state.rules.freeParkingPot) {
        state.freeParkingPot += MONOPOLY_CONSTANTS.JAIL_BAIL;
      }
      actor.inJail = false;
      actor.jailTurns = 0;
      actor.doublesCount = 0;
      state.phase = 'pre_roll';

      emitEvent(state, {
        type: 'left_jail',
        actorId,
        amount: MONOPOLY_CONSTANTS.JAIL_BAIL,
        messageVi: `${actor.displayName} nộp bảo lãnh ${formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL)} để ra tù.`,
        messageEn: `${actor.displayName} paid ${formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL, { locale: 'en' })} bail to leave Jail.`,
      });
      break;
    }

    case 'use_jail_card': {
      if (state.phase !== 'jail_decision' || currentPlayer.id !== actorId) {
        throw new Error('Cannot use Get Out of Jail Free card right now');
      }
      if (!actor.inJail || actor.goojfCards.length === 0) {
        throw new Error('Player has no Get Out of Jail Free card');
      }
      const origin = actor.goojfCards.shift();
      if (!origin) {
        throw new Error('Player has no Get Out of Jail Free card');
      }
      returnGoojfCardToOriginDeck(state, origin);
      actor.inJail = false;
      actor.jailTurns = 0;
      actor.doublesCount = 0;
      state.phase = 'pre_roll';

      emitEvent(state, {
        type: 'left_jail',
        actorId,
        messageVi: `${actor.displayName} dùng Thẻ Ra Tù Miễn Phí (${origin === 'chance' ? 'Cơ Hội' : 'Khí Vận'}).`,
        messageEn: `${actor.displayName} used a Get Out of Jail Free card.`,
      });
      break;
    }

    case 'roll_jail_doubles': {
      if (state.phase !== 'jail_decision' || currentPlayer.id !== actorId) {
        throw new Error('Cannot roll for jail doubles right now');
      }
      if (!actor.inJail) {
        throw new Error('Player is not in Jail');
      }

      const dice = roll2d6(rng);
      const isDoubles = dice[0] === dice[1];
      state.lastDice = dice;
      state.lastDiceWasDoubles = isDoubles;
      state.hasRolledThisTurn = true;
      state.canRollAgain = false;

      emitEvent(state, {
        type: 'dice_rolled',
        actorId,
        dice,
        messageVi: `${actor.displayName} thử tung đôi ra tù: ${dice[0]} + ${dice[1]}.`,
        messageEn: `${actor.displayName} rolled in Jail: ${dice[0]} + ${dice[1]}.`,
      });

      if (isDoubles) {
        actor.inJail = false;
        actor.jailTurns = 0;
        actor.doublesCount = 0;
        emitEvent(state, {
          type: 'left_jail',
          actorId,
          dice,
          messageVi: `${actor.displayName} tung đôi thành công và ra tù!`,
          messageEn: `${actor.displayName} rolled doubles and left Jail!`,
        });
        executeForwardMove(state, actor, dice, rng);
        break;
      }

      actor.jailTurns += 1;
      if (actor.jailTurns < MONOPOLY_CONSTANTS.MAX_JAIL_TURNS) {
        state.phase = 'turn_end';
        break;
      }

      actor.inJail = false;
      actor.jailTurns = 0;
      actor.doublesCount = 0;

      if (actor.cash >= MONOPOLY_CONSTANTS.JAIL_BAIL) {
        actor.cash -= MONOPOLY_CONSTANTS.JAIL_BAIL;
        if (state.rules.freeParkingPot) {
          state.freeParkingPot += MONOPOLY_CONSTANTS.JAIL_BAIL;
        }
        emitEvent(state, {
          type: 'left_jail',
          actorId,
          amount: MONOPOLY_CONSTANTS.JAIL_BAIL,
          messageVi: `${actor.displayName} hết 3 lượt trong tù, bắt buộc nộp ${formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL)} và di chuyển ${dice[0] + dice[1]} ô.`,
          messageEn: `${actor.displayName} failed 3rd Jail roll, paid mandatory ${formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL, { locale: 'en' })} bail, and moves ${dice[0] + dice[1]}.`,
        });
        executeForwardMove(state, actor, dice, rng);
      } else {
        createPendingDebt(state, {
          debtorId: actor.id,
          creditorId: null,
          amount: MONOPOLY_CONSTANTS.JAIL_BAIL,
          reason: 'Bảo lãnh bắt buộc lượt tù thứ 3',
          goesToFreeParking: state.rules.freeParkingPot,
          resumePhase: 'post_jail_bail',
          pendingJailRoll: dice,
        });
      }
      break;
    }

    case 'buy_property': {
      if (
        state.phase !== 'buy_decision' ||
        currentPlayer.id !== actorId ||
        state.pendingBuyTileIndex === null
      ) {
        throw new Error('No property available to buy');
      }
      const tileIndex = state.pendingBuyTileIndex;
      const tile = getTileSpec(tileIndex);
      const prop = state.properties[tileIndex];
      if (!prop || prop.ownerId || !tile.price) {
        throw new Error('Property cannot be purchased');
      }
      if (actor.cash < tile.price) {
        throw new Error('Insufficient cash to buy property');
      }
      actor.cash -= tile.price;
      prop.ownerId = actor.id;
      prop.mortgaged = false;
      state.pendingBuyTileIndex = null;

      emitEvent(state, {
        type: 'property_bought',
        actorId,
        tileIndex,
        amount: tile.price,
        messageVi: `${actor.displayName} mua ${tile.nameVi} với giá ${formatVndK(tile.price)}.`,
        messageEn: `${actor.displayName} bought ${tile.nameEn} for ${formatVndK(tile.price, { locale: 'en' })}.`,
      });
      if (!checkVietnamQuickWin(state)) {
        resumeAfterPostAction(state);
      }
      break;
    }

    case 'decline_property': {
      if (
        state.phase !== 'buy_decision' ||
        currentPlayer.id !== actorId ||
        state.pendingBuyTileIndex === null
      ) {
        throw new Error('No property decision active');
      }
      if (state.rules.skipAuctionOnDecline) {
        const skippedTile = getTileSpec(state.pendingBuyTileIndex);
        state.pendingBuyTileIndex = null;
        emitEvent(state, {
          type: 'auction_unsold',
          actorId,
          tileIndex: skippedTile.index,
          messageVi: `${actor.displayName} bỏ qua mua ${skippedTile.nameVi} (bỏ qua đấu giá).`,
          messageEn: `${actor.displayName} declined ${skippedTile.nameEn} (auction skipped).`,
        });
        resumeAfterPostAction(state);
        break;
      }
      startAuctionForTile(state, state.pendingBuyTileIndex, 'declined_purchase');
      break;
    }

    case 'auction_bid': {
      if (state.phase !== 'auction' || !state.activeAuction) {
        throw new Error('No active auction');
      }
      const auc = state.activeAuction;
      if (!auc.activeBidderIds.includes(actorId)) {
        throw new Error('Player is not an active bidder in this auction');
      }
      if (auc.currentBidderId && auc.currentBidderId !== actorId) {
        throw new Error('Wait for your auction turn to bid');
      }
      const amount = Math.floor(action.amount);
      if (amount < auc.minNextBid) {
        throw new Error(`Bid must be at least ${auc.minNextBid}K`);
      }
      if (amount > actor.cash) {
        throw new Error('Bid exceeds available cash');
      }

      auc.currentBid = amount;
      auc.minNextBid = amount + MONOPOLY_CONSTANTS.AUCTION_MIN_INCREMENT;
      auc.highestBidderId = actorId;

      emitEvent(state, {
        type: 'auction_bid',
        actorId,
        tileIndex: auc.tileIndex,
        amount,
        messageVi: `${actor.displayName} ra giá ${formatVndK(amount)} cho ${getTileSpec(auc.tileIndex).nameVi}.`,
        messageEn: `${actor.displayName} bid ${formatVndK(amount, { locale: 'en' })} for ${getTileSpec(auc.tileIndex).nameEn}.`,
      });

      if (auc.activeBidderIds.length <= 1) {
        finalizeAuction(state);
        break;
      }

      const curIdx = auc.activeBidderIds.indexOf(actorId);
      auc.currentBidderId =
        auc.activeBidderIds[(curIdx + 1) % auc.activeBidderIds.length];
      break;
    }

    case 'auction_pass': {
      if (state.phase !== 'auction' || !state.activeAuction) {
        throw new Error('No active auction');
      }
      const auc = state.activeAuction;
      if (!auc.activeBidderIds.includes(actorId)) {
        throw new Error('Player is not an active bidder');
      }
      if (auc.currentBidderId && auc.currentBidderId !== actorId) {
        throw new Error('Wait for your auction turn');
      }

      const curIdx = auc.activeBidderIds.indexOf(actorId);
      auc.activeBidderIds.splice(curIdx, 1);
      auc.passedPlayerIds.push(actorId);

      emitEvent(state, {
        type: 'auction_pass',
        actorId,
        tileIndex: auc.tileIndex,
        messageVi: `${actor.displayName} bỏ lượt đấu giá.`,
        messageEn: `${actor.displayName} passed in the auction.`,
      });

      if (auc.activeBidderIds.length === 0) {
        finalizeAuction(state);
        break;
      }

      if (
        auc.activeBidderIds.length === 1 &&
        auc.highestBidderId === auc.activeBidderIds[0]
      ) {
        finalizeAuction(state);
        break;
      }

      auc.currentBidderId =
        auc.activeBidderIds[curIdx % auc.activeBidderIds.length];
      break;
    }

    case 'confirm_jail_use_goojf': {
      if (
        state.phase !== 'jail_entry_confirm' ||
        !state.pendingJailEntry ||
        state.pendingJailEntry.playerId !== actorId
      ) {
        throw new Error('No jail entry confirmation active');
      }
      const origin = actor.goojfCards.shift();
      if (!origin) {
        throw new Error('Player has no Get Out of Jail Free card');
      }
      returnGoojfCardToOriginDeck(state, origin);
      actor.position = MONOPOLY_CONSTANTS.JAIL_TILE;
      actor.inJail = false;
      actor.jailTurns = 0;
      actor.doublesCount = 0;
      state.canRollAgain = false;
      state.hasRolledThisTurn = true;
      state.pendingJailEntry = null;
      state.phase = 'turn_end';

      emitEvent(state, {
        type: 'left_jail',
        actorId,
        tileIndex: MONOPOLY_CONSTANTS.JAIL_TILE,
        messageVi: `${actor.displayName} dùng Thẻ Ra Tù Miễn Phí (${origin === 'chance' ? 'Cơ Hội' : 'Khí Vận'}) để tránh vào Tù và chỉ Thăm Tù!`,
        messageEn: `${actor.displayName} used a Get Out of Jail Free card to avoid Jail (Just Visiting)!`,
        messageJa: `${actor.displayName}は釈放カードを使い収監を回避しました！`,
      });
      break;
    }

    case 'confirm_jail_enter': {
      if (
        state.phase !== 'jail_entry_confirm' ||
        !state.pendingJailEntry ||
        state.pendingJailEntry.playerId !== actorId
      ) {
        throw new Error('No jail entry confirmation active');
      }
      const entry = state.pendingJailEntry;
      actor.position = MONOPOLY_CONSTANTS.JAIL_TILE;
      actor.inJail = true;
      actor.jailTurns = 0;
      actor.doublesCount = 0;
      state.canRollAgain = false;
      state.hasRolledThisTurn = true;
      state.pendingJailEntry = null;
      state.phase = 'turn_end';

      emitEvent(state, {
        type: 'sent_to_jail',
        actorId,
        tileIndex: MONOPOLY_CONSTANTS.JAIL_TILE,
        cardId: entry.cardId,
        messageVi: `${actor.displayName} giữ lại Thẻ Ra Tù và chấp nhận vào Tù (${entry.reasonVi}).`,
        messageEn: `${actor.displayName} kept their Get Out of Jail Free card and entered Jail (${entry.reasonEn ?? entry.reasonVi}).`,
        messageJa: `${actor.displayName}は釈放カードを温存し刑務所に入りました。`,
      });
      break;
    }

    case 'choose_income_tax': {
      if (
        state.phase !== 'tax_choice' ||
        !state.pendingTaxChoice ||
        state.pendingTaxChoice.playerId !== actorId
      ) {
        throw new Error('No income tax choice active');
      }
      const pending = state.pendingTaxChoice;
      const choice = action.taxChoice === 'percent' ? 'percent' : 'fixed';
      const amount =
        choice === 'percent' ? pending.percentAmount : pending.fixedAmount;
      state.pendingTaxChoice = null;
      const reason =
        choice === 'percent'
          ? 'Thuế Thu Nhập (10% tài sản)'
          : 'Thuế Thu Nhập (2.000K cố định)';
      const paid = chargeBankOrFreeParking(state, actor, amount, reason, {
        goesToFreeParking: true,
        resumePhase: 'turn_end',
        tileIndex: pending.tileIndex,
      });
      if (paid) {
        resumeAfterPostAction(state);
      }
      break;
    }

    case 'roll_utility_dice': {
      if (state.phase !== 'utility_card_roll' || currentPlayer.id !== actorId) {
        throw new Error('No utility card roll active');
      }
      resolveUtilityCardRoll(state, actor, rng);
      break;
    }

    case 'acknowledge_card': {
      if (state.phase === 'utility_card_roll') {
        if (currentPlayer.id !== actorId) {
          throw new Error('Not your utility card roll');
        }
        resolveUtilityCardRoll(state, actor, rng);
        break;
      }
      if (state.phase === 'card_reveal') {
        const drawn = state.lastDrawnCard;
        if (!drawn) {
          resumeAfterPostAction(state);
          break;
        }
        if (drawn.playerId !== actorId) {
          throw new Error('Only the player who drew the card can acknowledge it');
        }
        state.lastDrawnCard = null;
        const diceSum =
          drawn.diceSum ??
          (state.lastDice ? state.lastDice[0] + state.lastDice[1] : 7);
        executeDeferredCardEffect(state, actor, drawn.card, diceSum, rng);
        break;
      }
      state.lastDrawnCard = null;
      break;
    }

    case 'end_turn': {
      if (state.phase !== 'turn_end' || currentPlayer.id !== actorId) {
        throw new Error('Cannot end turn right now');
      }
      if (
        state.pendingDebt ||
        state.pendingMortgageTransfers.length > 0 ||
        state.pendingJailEntry ||
        state.pendingTaxChoice ||
        state.pendingUtilityRoll
      ) {
        throw new Error('Resolve pending obligations before ending turn');
      }
      advanceToNextTurn(state);
      break;
    }

    default: {
      throw new Error('Unsupported action type');
    }
  }

  checkSingleSurvivorGameOver(state);
  state.version += 1;
  return state;
}

export function getExpectedActorId(state: MonopolyGameState): string | null {
  if (state.phase === 'game_over' || state.phase === 'lobby') return null;
  if (state.phase === 'card_reveal' && state.lastDrawnCard) {
    return state.lastDrawnCard.playerId;
  }
  if (state.phase === 'jail_entry_confirm' && state.pendingJailEntry) {
    return state.pendingJailEntry.playerId;
  }
  if (state.phase === 'tax_choice' && state.pendingTaxChoice) {
    return state.pendingTaxChoice.playerId;
  }
  if (state.phase === 'debt_resolution' && state.pendingDebt) {
    return state.pendingDebt.debtorId;
  }
  if (
    state.phase === 'mortgage_transfer' &&
    state.pendingMortgageTransfers.length > 0
  ) {
    return state.pendingMortgageTransfers[0].playerId;
  }
  if (state.phase === 'auction' && state.activeAuction) {
    return state.activeAuction.currentBidderId;
  }
  if (state.phase === 'trade_pending' && state.activeTrade) {
    return state.activeTrade.toPlayerId;
  }
  return state.players[state.currentPlayerIndex]?.id ?? null;
}

export { getActivePlayers };
