import {
  formatVndK,
  getTileSpec,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import {
  type MonopolyRng,
  checkVietnamQuickWin,
  createPendingDebt,
  emitEvent,
  enqueueMortgageTransfer,
  executeBankruptcy,
  resumeAfterPostAction,
} from '@/lib/minigame/monopoly/engineHelpers';
import { executeForwardMove } from '@/lib/minigame/monopoly/engineMovement';
import {
  canBuildOnTile,
  canDeclareBankruptcy,
  canMortgageTile,
  canTradeTile,
  canUnmortgageTile,
  computeSellBuildingPlan,
  getMortgagePrincipal,
  getPlayerById,
  getUnmortgageCost,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  MonopolyGameState,
  PlayerState,
} from '@/lib/minigame/monopoly/types';

export function canPlayerBuildOrUnmortgageNow(
  state: MonopolyGameState,
  playerId: string,
): boolean {
  if (state.phase === 'game_over') return false;
  const current = state.players[state.currentPlayerIndex];
  return (
    current?.id === playerId &&
    (state.phase === 'pre_roll' ||
      state.phase === 'jail_decision' ||
      state.phase === 'buy_decision' ||
      state.phase === 'turn_end')
  );
}

export function canPlayerSellOrMortgageNow(
  state: MonopolyGameState,
  playerId: string,
): boolean {
  if (canPlayerBuildOrUnmortgageNow(state, playerId)) {
    return true;
  }
  if (
    state.phase === 'debt_resolution' &&
    state.pendingDebt?.debtorId === playerId
  ) {
    return true;
  }
  if (
    state.phase === 'mortgage_transfer' &&
    state.pendingMortgageTransfers[0]?.playerId === playerId
  ) {
    return true;
  }
  return false;
}

export function canPlayerManageAssetsNow(
  state: MonopolyGameState,
  playerId: string,
): boolean {
  return canPlayerSellOrMortgageNow(state, playerId);
}

/**
 * Handles asset management, mortgage transfers, atomic trades, and debt/bankruptcy actions.
 * Returns `true` if handled, `false` if the action belongs to the core turn/auction loop.
 */
export function applyAssetOrTradeAction(
  state: MonopolyGameState,
  actor: PlayerState,
  currentPlayer: PlayerState,
  action: ActionPayload,
  rng: MonopolyRng,
): boolean {
  const actorId = actor.id;

  switch (action.type) {
    case 'build_house': {
      if (!canPlayerBuildOrUnmortgageNow(state, actorId)) {
        throw new Error('Cannot build houses right now');
      }
      const check = canBuildOnTile(state, actorId, action.tileIndex);
      if (!check.allowed) {
        throw new Error(`Cannot build: ${check.reason ?? 'invalid'}`);
      }
      const prop = state.properties[action.tileIndex];
      const tile = getTileSpec(action.tileIndex);
      actor.cash -= check.cost;
      if (check.isHotelUpgrade) {
        prop.houses = 0;
        prop.hotel = true;
        state.bankHotelsRemaining -= 1;
        state.bankHousesRemaining += MONOPOLY_CONSTANTS.MAX_HOUSES_PER_TILE;
      } else {
        prop.houses += 1;
        state.bankHousesRemaining -= 1;
      }

      emitEvent(state, {
        type: 'house_built',
        actorId,
        tileIndex: action.tileIndex,
        amount: check.cost,
        messageVi: `${actor.displayName} xây ${check.isHotelUpgrade ? 'Khách Sạn' : `Nhà #${prop.houses}`} tại ${tile.nameVi} (${formatVndK(check.cost)}).`,
        messageEn: `${actor.displayName} built ${check.isHotelUpgrade ? 'a Hotel' : `House #${prop.houses}`} on ${tile.nameEn} (${formatVndK(check.cost, { locale: 'en' })}).`,
      });
      return true;
    }

    case 'sell_house': {
      if (!canPlayerSellOrMortgageNow(state, actorId)) {
        throw new Error('Cannot sell houses right now');
      }
      const plan = computeSellBuildingPlan(
        state,
        actorId,
        action.tileIndex,
        action.targetLevel,
      );
      if (!plan.allowed) {
        throw new Error(`Cannot sell building: ${plan.reason ?? 'invalid'}`);
      }
      for (const ch of plan.changes) {
        const p = state.properties[ch.tileIndex];
        if (!p) continue;
        p.hotel = ch.toLevel === 5;
        p.houses = ch.toLevel === 5 ? 0 : ch.toLevel;
      }
      state.bankHousesRemaining += plan.bankHousesDelta;
      state.bankHotelsRemaining += plan.bankHotelsDelta;
      actor.cash += plan.refundAmount;

      const tile = getTileSpec(action.tileIndex);
      emitEvent(state, {
        type: 'house_sold',
        actorId,
        tileIndex: action.tileIndex,
        amount: plan.refundAmount,
        messageVi: `${actor.displayName} bán công trình tại ${tile.nameVi}${plan.usedShortageLiquidation ? ' (hạ cấp theo tồn kho nhà)' : ''}, thu hồi ${formatVndK(plan.refundAmount)}.`,
        messageEn: `${actor.displayName} sold buildings on ${tile.nameEn}${plan.usedShortageLiquidation ? ' (shortage liquidation)' : ''} for ${formatVndK(plan.refundAmount, { locale: 'en' })}.`,
      });
      return true;
    }

    case 'mortgage_property': {
      if (!canPlayerSellOrMortgageNow(state, actorId)) {
        throw new Error('Cannot mortgage right now');
      }
      if (!canMortgageTile(state, actorId, action.tileIndex)) {
        throw new Error('Property cannot be mortgaged');
      }
      const prop = state.properties[action.tileIndex];
      const principal = getMortgagePrincipal(action.tileIndex);
      prop.mortgaged = true;
      actor.cash += principal;

      const tile = getTileSpec(action.tileIndex);
      emitEvent(state, {
        type: 'property_mortgaged',
        actorId,
        tileIndex: action.tileIndex,
        amount: principal,
        messageVi: `${actor.displayName} thế chấp ${tile.nameVi} nhận ${formatVndK(principal)}.`,
        messageEn: `${actor.displayName} mortgaged ${tile.nameEn} for ${formatVndK(principal, { locale: 'en' })}.`,
      });
      return true;
    }

    case 'unmortgage_property': {
      if (!canPlayerBuildOrUnmortgageNow(state, actorId)) {
        throw new Error('Cannot unmortgage right now');
      }
      if (!canUnmortgageTile(state, actorId, action.tileIndex)) {
        throw new Error('Property cannot be unmortgaged');
      }
      const prop = state.properties[action.tileIndex];
      const cost = getUnmortgageCost(action.tileIndex);
      prop.mortgaged = false;
      actor.cash -= cost;

      const tile = getTileSpec(action.tileIndex);
      emitEvent(state, {
        type: 'property_unmortgaged',
        actorId,
        tileIndex: action.tileIndex,
        amount: cost,
        messageVi: `${actor.displayName} giải chấp ${tile.nameVi} với giá ${formatVndK(cost)}.`,
        messageEn: `${actor.displayName} unmortgaged ${tile.nameEn} for ${formatVndK(cost, { locale: 'en' })}.`,
      });
      return true;
    }

    case 'resolve_mortgage_transfer': {
      if (state.phase !== 'mortgage_transfer') {
        throw new Error('No mortgage transfer resolution active');
      }
      const transfer = state.pendingMortgageTransfers[0];
      if (!transfer || transfer.id !== action.transferId) {
        throw new Error('Invalid mortgage transfer ID');
      }
      if (transfer.playerId !== actorId) {
        throw new Error('Not your mortgage transfer to resolve');
      }

      const prop = state.properties[transfer.tileIndex];
      const tile = getTileSpec(transfer.tileIndex);

      if (action.choice === 'unmortgage_now') {
        if (actor.cash < transfer.unmortgageTotal110) {
          throw new Error('Insufficient cash to unmortgage immediately');
        }
        actor.cash -= transfer.unmortgageTotal110;
        if (prop) prop.mortgaged = false;
        state.pendingMortgageTransfers.shift();

        emitEvent(state, {
          type: 'mortgage_transfer_resolved',
          actorId,
          tileIndex: transfer.tileIndex,
          amount: transfer.unmortgageTotal110,
          messageVi: `${actor.displayName} giải chấp ngay ${tile.nameVi} (${formatVndK(transfer.unmortgageTotal110)}).`,
          messageEn: `${actor.displayName} immediately unmortgaged ${tile.nameEn} (${formatVndK(transfer.unmortgageTotal110, { locale: 'en' })}).`,
        });
        resumeAfterPostAction(state);
        return true;
      }

      state.pendingMortgageTransfers.shift();
      if (actor.cash >= transfer.transferFee10) {
        actor.cash -= transfer.transferFee10;
        emitEvent(state, {
          type: 'mortgage_transfer_resolved',
          actorId,
          tileIndex: transfer.tileIndex,
          amount: transfer.transferFee10,
          messageVi: `${actor.displayName} đóng phí chuyển nhượng thế chấp 10% (${formatVndK(transfer.transferFee10)}) cho ${tile.nameVi}.`,
          messageEn: `${actor.displayName} paid 10% mortgage transfer fee (${formatVndK(transfer.transferFee10, { locale: 'en' })}) on ${tile.nameEn}.`,
        });
        resumeAfterPostAction(state);
      } else {
        createPendingDebt(state, {
          debtorId: actor.id,
          creditorId: null,
          amount: transfer.transferFee10,
          reason: `Phí chuyển nhượng thế chấp 10% (${tile.nameVi})`,
          resumePhase: 'mortgage_transfer',
        });
      }
      return true;
    }

    case 'propose_trade': {
      const isDebtorRaisingCash =
        state.phase === 'debt_resolution' &&
        state.pendingDebt?.debtorId === actorId;
      const isActiveTurnTradeWindow =
        currentPlayer.id === actorId &&
        (state.phase === 'pre_roll' ||
          state.phase === 'jail_decision' ||
          state.phase === 'buy_decision' ||
          state.phase === 'turn_end');
      if (!isActiveTurnTradeWindow && !isDebtorRaisingCash) {
        throw new Error('Trades cannot be proposed right now');
      }
      const target = getPlayerById(state, action.toPlayerId);
      if (!target || target.bankrupt || target.id === actorId) {
        throw new Error('Invalid trade partner');
      }
      const offerCash = Math.max(0, Math.floor(action.offerCash));
      const requestCash = Math.max(0, Math.floor(action.requestCash));
      const offerGoojf = Math.max(0, Math.floor(action.offerGoojf));
      const requestGoojf = Math.max(0, Math.floor(action.requestGoojf));
      const offerTiles = Array.from(new Set(action.offerTiles));
      const requestTiles = Array.from(new Set(action.requestTiles));

      if (offerCash > actor.cash || requestCash > target.cash) {
        throw new Error('Trade cash exceeds player balance');
      }
      if (
        offerGoojf > actor.goojfCards.length ||
        requestGoojf > target.goojfCards.length
      ) {
        throw new Error('Trade GOOJF count exceeds held cards');
      }
      for (const idx of offerTiles) {
        if (!canTradeTile(state, actor.id, idx)) {
          throw new Error(
            `Tile ${idx} cannot be traded (check ownership and group buildings)`,
          );
        }
      }
      for (const idx of requestTiles) {
        if (!canTradeTile(state, target.id, idx)) {
          throw new Error(
            `Tile ${idx} cannot be traded (check ownership and group buildings)`,
          );
        }
      }
      const hasAnything =
        offerCash > 0 ||
        requestCash > 0 ||
        offerTiles.length > 0 ||
        requestTiles.length > 0 ||
        offerGoojf > 0 ||
        requestGoojf > 0;
      if (!hasAnything) {
        throw new Error('Trade offer cannot be empty');
      }

      if (!isDebtorRaisingCash) {
        state.phaseBeforeInterrupt = state.phase;
      }
      state.phase = 'trade_pending';
      state.activeTrade = {
        id: `tr_${state.version}_${state.nextEventSeq}`,
        fromPlayerId: actor.id,
        toPlayerId: target.id,
        offerCash,
        requestCash,
        offerTiles,
        requestTiles,
        offerGoojf,
        requestGoojf,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      emitEvent(state, {
        type: 'trade_proposed',
        actorId: actor.id,
        targetId: target.id,
        messageVi: `${actor.displayName} gửi đề nghị giao dịch tới ${target.displayName}.`,
        messageEn: `${actor.displayName} proposed a trade to ${target.displayName}.`,
      });
      return true;
    }

    case 'accept_trade': {
      if (state.phase !== 'trade_pending' || !state.activeTrade) {
        throw new Error('No pending trade');
      }
      const trade = state.activeTrade;
      if (trade.id !== action.tradeId || trade.toPlayerId !== actorId) {
        throw new Error('Only the recipient can accept this trade');
      }
      const from = getPlayerById(state, trade.fromPlayerId);
      const to = getPlayerById(state, trade.toPlayerId);
      if (!from || !to || from.bankrupt || to.bankrupt) {
        throw new Error('Trade participant inactive');
      }
      if (from.cash < trade.offerCash || to.cash < trade.requestCash) {
        throw new Error('Insufficient cash to execute trade');
      }
      for (const idx of trade.offerTiles) {
        if (!canTradeTile(state, from.id, idx)) {
          throw new Error(`Offered tile ${idx} is no longer tradable`);
        }
      }
      for (const idx of trade.requestTiles) {
        if (!canTradeTile(state, to.id, idx)) {
          throw new Error(`Requested tile ${idx} is no longer tradable`);
        }
      }

      from.cash = from.cash - trade.offerCash + trade.requestCash;
      to.cash = to.cash - trade.requestCash + trade.offerCash;

      const fromGoojfMoved = from.goojfCards.splice(0, trade.offerGoojf);
      const toGoojfMoved = to.goojfCards.splice(0, trade.requestGoojf);
      to.goojfCards.push(...fromGoojfMoved);
      from.goojfCards.push(...toGoojfMoved);

      for (const idx of trade.offerTiles) {
        const prop = state.properties[idx];
        if (!prop) continue;
        prop.ownerId = to.id;
        if (prop.mortgaged) {
          enqueueMortgageTransfer(state, to.id, idx, 'trade');
        }
      }
      for (const idx of trade.requestTiles) {
        const prop = state.properties[idx];
        if (!prop) continue;
        prop.ownerId = from.id;
        if (prop.mortgaged) {
          enqueueMortgageTransfer(state, from.id, idx, 'trade');
        }
      }

      state.activeTrade = null;
      emitEvent(state, {
        type: 'trade_accepted',
        actorId: to.id,
        targetId: from.id,
        messageVi: `${to.displayName} đồng ý giao dịch với ${from.displayName}!`,
        messageEn: `${to.displayName} accepted the trade with ${from.displayName}!`,
      });
      if (!checkVietnamQuickWin(state)) {
        resumeAfterPostAction(state);
      }
      return true;
    }

    case 'reject_trade': {
      if (state.phase !== 'trade_pending' || !state.activeTrade) {
        throw new Error('No pending trade');
      }
      const trade = state.activeTrade;
      if (trade.id !== action.tradeId || trade.toPlayerId !== actorId) {
        throw new Error('Only the recipient can reject this trade');
      }
      state.activeTrade = null;
      emitEvent(state, {
        type: 'trade_rejected',
        actorId,
        targetId: trade.fromPlayerId,
        messageVi: `${actor.displayName} từ chối đề nghị giao dịch.`,
        messageEn: `${actor.displayName} rejected the trade offer.`,
      });
      resumeAfterPostAction(state);
      return true;
    }

    case 'cancel_trade': {
      if (state.phase !== 'trade_pending' || !state.activeTrade) {
        throw new Error('No pending trade');
      }
      const trade = state.activeTrade;
      if (trade.id !== action.tradeId || trade.fromPlayerId !== actorId) {
        throw new Error('Only the proposer can cancel this trade');
      }
      state.activeTrade = null;
      emitEvent(state, {
        type: 'trade_cancelled',
        actorId,
        targetId: trade.toPlayerId,
        messageVi: `${actor.displayName} hủy đề nghị giao dịch.`,
        messageEn: `${actor.displayName} cancelled the trade offer.`,
      });
      resumeAfterPostAction(state);
      return true;
    }

    case 'pay_debt': {
      if (state.phase !== 'debt_resolution' || !state.pendingDebt) {
        throw new Error('No pending debt to pay');
      }
      const debt = state.pendingDebt;
      if (debt.debtorId !== actorId) {
        throw new Error('Not your debt');
      }
      if (actor.cash < debt.amount) {
        throw new Error(
          'Insufficient cash to settle debt; sell buildings or mortgage first',
        );
      }

      actor.cash -= debt.amount;
      if (debt.creditorSplit && debt.creditorSplit.length > 0) {
        for (const share of debt.creditorSplit) {
          const target = getPlayerById(state, share.playerId);
          if (target && !target.bankrupt) {
            target.cash += share.amount;
          }
        }
      } else if (debt.creditorId) {
        const creditor = getPlayerById(state, debt.creditorId);
        if (creditor && !creditor.bankrupt) {
          creditor.cash += debt.amount;
        }
      } else if (debt.goesToFreeParking && state.rules.freeParkingPot) {
        state.freeParkingPot += debt.amount;
      }

      const pendingJailRoll = debt.pendingJailRoll;
      const resumeMode = debt.resumePhase;
      state.pendingDebt = null;

      emitEvent(state, {
        type: 'debt_paid',
        actorId,
        targetId: debt.creditorId,
        amount: debt.amount,
        messageVi: `${actor.displayName} đã thanh toán đủ khoản nợ ${formatVndK(debt.amount)}.`,
        messageEn: `${actor.displayName} settled the debt of ${formatVndK(debt.amount, { locale: 'en' })}.`,
      });

      if (resumeMode === 'post_jail_bail' && pendingJailRoll) {
        executeForwardMove(state, actor, pendingJailRoll, rng);
        return true;
      }

      resumeAfterPostAction(state);
      return true;
    }

    case 'declare_bankruptcy': {
      if (state.phase !== 'debt_resolution' || !state.pendingDebt) {
        throw new Error('Cannot declare bankruptcy without an unpaid debt');
      }
      if (!canDeclareBankruptcy(state, actorId)) {
        throw new Error(
          'Cannot declare bankruptcy while liquidatable assets cover your debt',
        );
      }
      executeBankruptcy(state, actorId);
      return true;
    }

    default:
      return false;
  }
}
