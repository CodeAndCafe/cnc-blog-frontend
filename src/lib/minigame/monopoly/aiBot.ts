import {
  BOARD_TILES,
  COLOR_GROUP_ORDER,
  getGroupTileIndices,
  getTileSpec,
  MONOPOLY_CONSTANTS,
  OWNABLE_TILE_INDICES,
} from '@/lib/minigame/monopoly/boardData';
import {
  applyMonopolyAction,
  getExpectedActorId,
} from '@/lib/minigame/monopoly/engine';
import {
  type MonopolyRng,
  createDefaultRng,
} from '@/lib/minigame/monopoly/engineHelpers';
import {
  canBuildOnTile,
  canDeclareBankruptcy,
  canMortgageTile,
  canTradeTile,
  canUnmortgageTile,
  computeSellBuildingPlan,
  getActivePlayers,
  getPlayerById,
  getPlayerOwnedTiles,
  getTileBuildingLevel,
  getUnmortgageCost,
  hasMonopoly,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  BotDifficulty,
  ColorGroup,
  MonopolyGameState,
  PlayerState,
  TradeOffer,
} from '@/lib/minigame/monopoly/types';

// Orange & Red have highest Monopoly landing ROI; Light Blue & Pink are fast ROI.
const GROUP_PRIORITY: Record<ColorGroup, number> = {
  orange: 100,
  red: 95,
  yellow: 88,
  light_blue: 86,
  pink: 82,
  green: 78,
  dark_blue: 76,
  brown: 60,
};

const HOUSING_LOCK_GROUPS = new Set<ColorGroup>([
  'orange',
  'red',
  'light_blue',
  'pink',
]);

function getCashReserve(difficulty: BotDifficulty, hasAnyMonopoly: boolean): number {
  if (difficulty === 'easy') return hasAnyMonopoly ? 1_400 : 2_000;
  if (difficulty === 'hard') return hasAnyMonopoly ? 700 : 1_100;
  return hasAnyMonopoly ? 1_000 : 1_500;
}

function countOpponentsWithDevelopedMonopolies(
  state: MonopolyGameState,
  botId: string,
): number {
  let threatCount = 0;
  for (const player of getActivePlayers(state)) {
    if (player.id === botId) continue;
    for (const group of COLOR_GROUP_ORDER) {
      if (!hasMonopoly(state, player.id, group)) continue;
      const tiles = getGroupTileIndices(group);
      const hasBuildings = tiles.some(
        (idx) => getTileBuildingLevel(state.properties[idx]) >= 2,
      );
      if (hasBuildings) threatCount += 1;
    }
  }
  return threatCount;
}

function evaluateTileStrategicValue(
  state: MonopolyGameState,
  botId: string,
  tileIndex: number,
  difficulty: BotDifficulty,
): number {
  const tile = getTileSpec(tileIndex);
  const basePrice = tile.price ?? 0;
  if (basePrice <= 0) return 0;

  let multiplier =
    difficulty === 'hard' ? 1.08 : difficulty === 'medium' ? 0.98 : 0.85;

  if (tile.type === 'property' && tile.colorGroup) {
    const groupTiles = getGroupTileIndices(tile.colorGroup);
    let ownedBySelf = 0;
    const otherOwners = new Set<string>();
    for (const idx of groupTiles) {
      const owner = state.properties[idx]?.ownerId;
      if (owner === botId) ownedBySelf += 1;
      else if (owner) otherOwners.add(owner);
    }

    // Completing own monopoly is huge value!
    if (ownedBySelf === groupTiles.length - 1 && otherOwners.size === 0) {
      multiplier += difficulty === 'hard' ? 0.48 : difficulty === 'medium' ? 0.35 : 0.18;
    } else if (otherOwners.size === 1) {
      const singleOpp = Array.from(otherOwners)[0];
      let oppCount = 0;
      for (const idx of groupTiles) {
        if (state.properties[idx]?.ownerId === singleOpp) oppCount += 1;
      }
      // Blocking an opponent's monopoly completion is critical on hard/medium!
      if (oppCount === groupTiles.length - 1) {
        multiplier += difficulty === 'hard' ? 0.38 : difficulty === 'medium' ? 0.22 : 0.08;
      }
    }

    if (tile.colorGroup === 'orange' || tile.colorGroup === 'red') {
      multiplier += difficulty === 'hard' ? 0.12 : 0.05;
    }
  } else if (tile.type === 'railroad') {
    let ownedRR = 0;
    for (const idx of MONOPOLY_CONSTANTS.RAILROAD_TILES) {
      if (state.properties[idx]?.ownerId === botId) ownedRR += 1;
    }
    multiplier += ownedRR * 0.12;
    if (state.rules.vietnamQuickWin && ownedRR >= 2) {
      multiplier += ownedRR === 3 ? 0.65 : 0.25;
    }
  } else if (tile.type === 'utility') {
    multiplier -= difficulty === 'hard' ? 0.15 : 0.08;
  }

  return Math.round(basePrice * multiplier);
}

function pickBestBuildAction(
  state: MonopolyGameState,
  bot: PlayerState,
  difficulty: BotDifficulty,
): ActionPayload | null {
  const reserve = getCashReserve(difficulty, true);
  let bestTile: number | null = null;
  let bestScore = -1;

  for (const idx of OWNABLE_TILE_INDICES) {
    const check = canBuildOnTile(state, bot.id, idx);
    if (!check.allowed) continue;
    if (bot.cash - check.cost < reserve) continue;

    const tile = BOARD_TILES[idx];
    if (!tile.colorGroup) continue;
    const prop = state.properties[idx];
    const level = getTileBuildingLevel(prop);

    // Hard Bot Tactical 4-House Shortage Lock:
    // Hold at 4 houses instead of upgrading to Hotel when Bank houses are scarce,
    // starving opponents out of building on their monopolies!
    if (
      difficulty === 'hard' &&
      check.isHotelUpgrade &&
      HOUSING_LOCK_GROUPS.has(tile.colorGroup) &&
      state.bankHousesRemaining <= 12
    ) {
      continue;
    }

    // Easy bot stops at 3 houses unless very rich.
    if (difficulty === 'easy' && level >= 3 && bot.cash < 8_000) {
      continue;
    }

    // Priority favors reaching 3 houses (biggest Monopoly rent inflection point) on Orange/Red.
    const groupWeight = GROUP_PRIORITY[tile.colorGroup] ?? 70;
    const sweetSpotBonus = level < 3 ? 35 : level === 3 ? 12 : 0;
    const score = groupWeight + sweetSpotBonus - level * 4;

    if (score > bestScore) {
      bestScore = score;
      bestTile = idx;
    }
  }

  return bestTile !== null ? { type: 'build_house', tileIndex: bestTile } : null;
}

function pickBestUnmortgageAction(
  state: MonopolyGameState,
  bot: PlayerState,
  difficulty: BotDifficulty,
): ActionPayload | null {
  const reserve = getCashReserve(difficulty, true) + 600;
  let bestTile: number | null = null;
  let bestPriority = -1;

  for (const idx of getPlayerOwnedTiles(state, bot.id)) {
    if (!canUnmortgageTile(state, bot.id, idx)) continue;
    const cost = getUnmortgageCost(idx);
    if (bot.cash - cost < reserve) continue;
    const tile = BOARD_TILES[idx];
    let priority = tile.price ?? 0;
    if (tile.colorGroup && hasMonopoly(state, bot.id, tile.colorGroup)) {
      priority += 5_000;
    } else if (tile.type === 'railroad') {
      priority += 1_500;
    }
    if (priority > bestPriority) {
      bestPriority = priority;
      bestTile = idx;
    }
  }

  return bestTile !== null
    ? { type: 'unmortgage_property', tileIndex: bestTile }
    : null;
}

function pickLiquidationAction(
  state: MonopolyGameState,
  bot: PlayerState,
): ActionPayload | null {
  // 1. Mortgage unmortgaged properties outside monopolies first (utilities -> singletons -> railroads).
  const mortgageCandidates: Array<{ tileIndex: number; keepScore: number }> = [];
  for (const idx of getPlayerOwnedTiles(state, bot.id)) {
    if (!canMortgageTile(state, bot.id, idx)) continue;
    const tile = BOARD_TILES[idx];
    let keepScore = tile.price ?? 0;
    if (tile.colorGroup && hasMonopoly(state, bot.id, tile.colorGroup)) {
      keepScore += 10_000;
    } else if (tile.type === 'railroad') {
      keepScore += 1_800;
    } else if (tile.type === 'utility') {
      keepScore -= 500;
    }
    mortgageCandidates.push({ tileIndex: idx, keepScore });
  }
  if (mortgageCandidates.length > 0) {
    mortgageCandidates.sort((a, b) => a.keepScore - b.keepScore);
    return {
      type: 'mortgage_property',
      tileIndex: mortgageCandidates[0].tileIndex,
    };
  }

  // 2. Otherwise sell buildings evenly starting from lowest-priority color group.
  const sellCandidates: Array<{ tileIndex: number; priority: number }> = [];
  for (const idx of getPlayerOwnedTiles(state, bot.id)) {
    const plan = computeSellBuildingPlan(state, bot.id, idx);
    if (!plan.allowed) continue;
    const tile = BOARD_TILES[idx];
    const priority = tile.colorGroup ? GROUP_PRIORITY[tile.colorGroup] : 50;
    sellCandidates.push({ tileIndex: idx, priority });
  }
  if (sellCandidates.length > 0) {
    sellCandidates.sort((a, b) => a.priority - b.priority);
    return { type: 'sell_house', tileIndex: sellCandidates[0].tileIndex };
  }

  return null;
}

function evaluateIncomingTrade(
  state: MonopolyGameState,
  bot: PlayerState,
  trade: TradeOffer,
  difficulty: BotDifficulty,
): boolean {
  // Never accept a trade that immediately leaves bot with dangerously low cash.
  const cashAfter = bot.cash - trade.requestCash + trade.offerCash;
  if (cashAfter < 200) return false;

  let receiveValue = trade.offerCash + trade.offerGoojf * 450;
  let giveValue = trade.requestCash + trade.requestGoojf * 450;

  for (const idx of trade.offerTiles) {
    const prop = state.properties[idx];
    const val = evaluateTileStrategicValue(state, bot.id, idx, difficulty);
    receiveValue += prop?.mortgaged ? Math.round(val * 0.6) : val;
  }

  for (const idx of trade.requestTiles) {
    const prop = state.properties[idx];
    const tile = BOARD_TILES[idx];
    let val = evaluateTileStrategicValue(state, bot.id, idx, difficulty);

    // Extra reluctance if giving away a tile that completes proposer's monopoly!
    if (tile.colorGroup) {
      const groupIndices = getGroupTileIndices(tile.colorGroup);
      const proposerOwned = groupIndices.filter(
        (gIdx) => state.properties[gIdx]?.ownerId === trade.fromPlayerId,
      ).length;
      if (proposerOwned === groupIndices.length - 1) {
        val = Math.round(
          val * (difficulty === 'hard' ? 1.55 : difficulty === 'medium' ? 1.3 : 1.1),
        );
      }
    }
    giveValue += prop?.mortgaged ? Math.round(val * 0.65) : val;
  }

  const requiredRatio =
    difficulty === 'hard' ? 1.08 : difficulty === 'medium' ? 0.98 : 0.85;
  return receiveValue >= giveValue * requiredRatio;
}

function tryBuildSmartTradeProposal(
  state: MonopolyGameState,
  bot: PlayerState,
  difficulty: BotDifficulty,
): ActionPayload | null {
  // Allow at most one bot trade proposal per turn.
  for (let i = state.events.length - 1; i >= 0; i -= 1) {
    const ev = state.events[i];
    if (ev.type === 'turn_ended' || ev.type === 'game_started') break;
    if (ev.type === 'trade_proposed' && ev.actorId === bot.id) {
      return null;
    }
  }
  if (difficulty === 'easy') {
    return null;
  }

  // Look for a color group where bot owns (N - 1) tiles and one opponent owns the missing tile.
  for (const group of COLOR_GROUP_ORDER) {
    const groupTiles = getGroupTileIndices(group);
    const missing: number[] = [];
    for (const idx of groupTiles) {
      if (state.properties[idx]?.ownerId !== bot.id) {
        missing.push(idx);
      }
    }
    if (missing.length !== 1) continue;
    const neededTile = missing[0];
    const ownerId = state.properties[neededTile]?.ownerId;
    if (!ownerId || !canTradeTile(state, ownerId, neededTile)) continue;

    const target = getPlayerById(state, ownerId);
    if (!target || target.bankrupt) continue;

    const neededPrice = BOARD_TILES[neededTile].price ?? 0;
    const offerCash = Math.round(neededPrice * (difficulty === 'hard' ? 1.45 : 1.35));
    const reserve = getCashReserve(difficulty, true);

    if (bot.cash - offerCash >= reserve) {
      return {
        type: 'propose_trade',
        toPlayerId: target.id,
        offerCash,
        requestCash: 0,
        offerTiles: [],
        requestTiles: [neededTile],
        offerGoojf: 0,
        requestGoojf: 0,
      };
    }
  }

  return null;
}

/**
 * Selects a legal, strategic action for `botPlayerId` in any game phase.
 * Guaranteed to return a valid progress-making action whenever `botPlayerId` is expected to act.
 */
export function decideBotAction(
  state: MonopolyGameState,
  botPlayerId: string,
  rng: MonopolyRng = createDefaultRng(),
): ActionPayload | null {
  if (state.phase === 'game_over' || state.phase === 'lobby') {
    return null;
  }
  const expected = getExpectedActorId(state);
  if (expected !== botPlayerId) {
    return null;
  }

  const bot = getPlayerById(state, botPlayerId);
  if (!bot || bot.bankrupt) return null;
  const difficulty: BotDifficulty = bot.botDifficulty ?? state.botDifficulty;

  switch (state.phase) {
    case 'card_reveal': {
      return { type: 'acknowledge_card' };
    }

    case 'utility_card_roll': {
      return { type: 'roll_utility_dice' };
    }

    case 'tax_choice': {
      const choice = state.pendingTaxChoice;
      if (!choice || choice.playerId !== bot.id) {
        return { type: 'choose_income_tax', taxChoice: 'fixed' };
      }
      return {
        type: 'choose_income_tax',
        taxChoice:
          choice.percentAmount < choice.fixedAmount ? 'percent' : 'fixed',
      };
    }

    case 'jail_entry_confirm': {
      const unownedCount = OWNABLE_TILE_INDICES.filter(
        (idx) => !state.properties[idx]?.ownerId,
      ).length;
      const dangerMonopolies = countOpponentsWithDevelopedMonopolies(
        state,
        bot.id,
      );
      if (difficulty !== 'easy' && dangerMonopolies >= 1 && unownedCount < 6) {
        return { type: 'confirm_jail_enter' };
      }
      return { type: 'confirm_jail_use_goojf' };
    }

    case 'trade_pending': {
      if (!state.activeTrade) return null;
      const accept = evaluateIncomingTrade(
        state,
        bot,
        state.activeTrade,
        difficulty,
      );
      return accept
        ? { type: 'accept_trade', tradeId: state.activeTrade.id }
        : { type: 'reject_trade', tradeId: state.activeTrade.id };
    }

    case 'debt_resolution': {
      const debt = state.pendingDebt;
      if (!debt || debt.debtorId !== bot.id) return null;
      if (bot.cash >= debt.amount) {
        return { type: 'pay_debt' };
      }
      if (canDeclareBankruptcy(state, bot.id)) {
        return { type: 'declare_bankruptcy' };
      }
      const liquidate = pickLiquidationAction(state, bot);
      if (liquidate) return liquidate;
      return { type: 'declare_bankruptcy' };
    }

    case 'mortgage_transfer': {
      const transfer = state.pendingMortgageTransfers[0];
      if (!transfer || transfer.playerId !== bot.id) return null;
      const tile = getTileSpec(transfer.tileIndex);
      const isMonopolyTile = Boolean(
        tile.colorGroup && hasMonopoly(state, bot.id, tile.colorGroup),
      );
      if (
        isMonopolyTile &&
        bot.cash >= transfer.unmortgageTotal110 + getCashReserve(difficulty, true)
      ) {
        return {
          type: 'resolve_mortgage_transfer',
          transferId: transfer.id,
          choice: 'unmortgage_now',
        };
      }
      if (bot.cash >= transfer.transferFee10) {
        return {
          type: 'resolve_mortgage_transfer',
          transferId: transfer.id,
          choice: 'keep_mortgaged',
        };
      }
      // Raise cash first if possible before paying 10% fee; otherwise keep_mortgaged triggers debt_resolution.
      const liquidate = pickLiquidationAction(state, bot);
      if (liquidate) return liquidate;
      return {
        type: 'resolve_mortgage_transfer',
        transferId: transfer.id,
        choice: 'keep_mortgaged',
      };
    }

    case 'auction': {
      const auc = state.activeAuction;
      if (!auc || auc.currentBidderId !== bot.id) return null;
      const strategicVal = evaluateTileStrategicValue(
        state,
        bot.id,
        auc.tileIndex,
        difficulty,
      );
      // Small bounded jitter so equal bots settle naturally instead of looping.
      const jitter = Math.round((rng.next() - 0.35) * 80);
      const maxWilling = Math.max(
        MONOPOLY_CONSTANTS.AUCTION_MIN_BID,
        strategicVal + jitter,
      );
      const safeCashCap = Math.max(
        0,
        bot.cash - (difficulty === 'hard' ? 150 : 400),
      );
      const ceiling = Math.min(maxWilling, safeCashCap);

      if (auc.minNextBid <= ceiling) {
        let nextBid = auc.minNextBid;
        if (auc.currentBid === 0) {
          // Open realistically around 45% of willingness rather than 10K micro-stepping.
          const opener = Math.floor((ceiling * 0.45) / 10) * 10;
          nextBid = Math.max(auc.minNextBid, Math.min(ceiling, opener));
        } else {
          const headroom = ceiling - auc.minNextBid;
          const extra =
            headroom >= 600
              ? 150
              : headroom >= 250
                ? 80
                : headroom >= 80
                  ? 30
                  : 0;
          nextBid = Math.min(ceiling, auc.minNextBid + extra);
        }
        return { type: 'auction_bid', amount: nextBid };
      }
      return { type: 'auction_pass' };
    }

    case 'buy_decision': {
      const tileIndex = state.pendingBuyTileIndex;
      if (tileIndex === null) return { type: 'decline_property' };
      const tile = getTileSpec(tileIndex);
      const price = tile.price ?? 0;
      if (bot.cash < price) {
        return { type: 'decline_property' };
      }
      const value = evaluateTileStrategicValue(state, bot.id, tileIndex, difficulty);
      const minLeft = difficulty === 'easy' ? 1_200 : difficulty === 'medium' ? 500 : 200;
      if (bot.cash - price >= minLeft && value >= price * 0.88) {
        return { type: 'buy_property' };
      }
      // Always buy if it completes a monopoly and we can pay for it!
      if (value >= price * 1.25) {
        return { type: 'buy_property' };
      }
      return { type: 'decline_property' };
    }

    case 'jail_decision': {
      const dangerMonopolies = countOpponentsWithDevelopedMonopolies(
        state,
        bot.id,
      );
      // Late game tactical jail stay: stay inside rolling for doubles while opponents have hotels/houses.
      if (
        difficulty !== 'easy' &&
        dangerMonopolies >= 2 &&
        bot.jailTurns < 2
      ) {
        return { type: 'roll_jail_doubles' };
      }
      if (bot.goojfCards.length > 0) {
        return { type: 'use_jail_card' };
      }
      if (
        bot.cash >=
        MONOPOLY_CONSTANTS.JAIL_BAIL +
          (difficulty === 'hard' ? 1_000 : 1_800)
      ) {
        return { type: 'pay_jail_bail' };
      }
      return { type: 'roll_jail_doubles' };
    }

    case 'pre_roll': {
      const unmortgage = pickBestUnmortgageAction(state, bot, difficulty);
      if (unmortgage) return unmortgage;
      const build = pickBestBuildAction(state, bot, difficulty);
      if (build) return build;
      return { type: 'roll_dice' };
    }

    case 'turn_end': {
      const unmortgage = pickBestUnmortgageAction(state, bot, difficulty);
      if (unmortgage) return unmortgage;
      const build = pickBestBuildAction(state, bot, difficulty);
      if (build) return build;
      const trade = tryBuildSmartTradeProposal(state, bot, difficulty);
      if (trade) return trade;
      return { type: 'end_turn' };
    }

    default:
      return null;
  }
}

/**
 * Convenience helper to advance a single AI bot decision step on the local engine.
 */
export function stepBotOnce(
  state: MonopolyGameState,
  rng: MonopolyRng = createDefaultRng(),
): { state: MonopolyGameState; action: ActionPayload; actorId: string } | null {
  const actorId = getExpectedActorId(state);
  if (!actorId) return null;
  const actor = getPlayerById(state, actorId);
  if (!actor || actor.playerType !== 'bot' || actor.bankrupt) return null;

  const action = decideBotAction(state, actorId, rng);
  if (!action) return null;
  const nextState = applyMonopolyAction(state, actorId, action, rng);
  return { state: nextState, action, actorId };
}
