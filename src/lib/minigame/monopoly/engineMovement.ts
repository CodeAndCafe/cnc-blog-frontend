import {
  CARD_BY_ID,
  formatVndK,
  getTileSpec,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import {
  type MonopolyRng,
  createPendingDebt,
  drawCardIdFromDeck,
  emitEvent,
  resumeAfterPostAction,
  roll2d6,
  sendPlayerToJail,
  startAuctionForTile,
} from '@/lib/minigame/monopoly/engineHelpers';
import {
  type RentCalculationOverrides,
  calculateRent,
  countPlayerBuildings,
  findNearestTileForward,
  getActivePlayers,
  getPlayerById,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  CardDeckType,
  MonopolyGameState,
  PlayerState,
} from '@/lib/minigame/monopoly/types';

export function awardGoSalary(
  state: MonopolyGameState,
  player: PlayerState,
  exactLanding: boolean,
): void {
  const salary =
    exactLanding && state.rules.doubleGoSalary
      ? MONOPOLY_CONSTANTS.DOUBLE_GO_SALARY
      : MONOPOLY_CONSTANTS.GO_SALARY;
  player.cash += salary;
  emitEvent(state, {
    type: 'passed_go',
    actorId: player.id,
    tileIndex: 0,
    amount: salary,
    messageVi: `${player.displayName} ${exactLanding ? 'dừng đúng' : 'đi qua'} ô Bắt Đầu, nhận ${formatVndK(salary)}.`,
    messageEn: `${player.displayName} ${exactLanding ? 'landed on' : 'passed'} GO and collected ${formatVndK(salary, { locale: 'en' })}.`,
  });
}

export function chargeBankOrFreeParking(
  state: MonopolyGameState,
  player: PlayerState,
  amount: number,
  reason: string,
  options?: {
    goesToFreeParking?: boolean;
    cardLocked?: boolean;
    resumePhase?: 'pre_roll' | 'turn_end' | 'mortgage_transfer' | 'post_jail_bail';
    pendingJailRoll?: [number, number] | null;
    tileIndex?: number;
  },
): boolean {
  if (amount <= 0) return true;
  const goesToPot = Boolean(
    options?.goesToFreeParking && state.rules.freeParkingPot,
  );
  if (player.cash >= amount) {
    player.cash -= amount;
    if (goesToPot) {
      state.freeParkingPot += amount;
    }
    emitEvent(state, {
      type: 'tax_paid',
      actorId: player.id,
      tileIndex: options?.tileIndex,
      amount,
      messageVi: `${player.displayName} đã nộp ${formatVndK(amount)} (${reason}).`,
      messageEn: `${player.displayName} paid ${formatVndK(amount, { locale: 'en' })} (${reason}).`,
    });
    return true;
  }

  createPendingDebt(state, {
    debtorId: player.id,
    creditorId: null,
    amount,
    reason,
    goesToFreeParking: goesToPot,
    cardLocked: options?.cardLocked,
    resumePhase: options?.resumePhase ?? 'turn_end',
    pendingJailRoll: options?.pendingJailRoll ?? null,
  });
  return false;
}

export function chargePlayerToPlayer(
  state: MonopolyGameState,
  debtor: PlayerState,
  creditor: PlayerState,
  amount: number,
  reason: string,
  tileIndex?: number,
): boolean {
  if (amount <= 0 || debtor.id === creditor.id) return true;
  if (debtor.cash >= amount) {
    debtor.cash -= amount;
    creditor.cash += amount;
    emitEvent(state, {
      type: 'rent_paid',
      actorId: debtor.id,
      targetId: creditor.id,
      tileIndex,
      amount,
      messageVi: `${debtor.displayName} trả ${formatVndK(amount)} cho ${creditor.displayName} (${reason}).`,
      messageEn: `${debtor.displayName} paid ${formatVndK(amount, { locale: 'en' })} to ${creditor.displayName} (${reason}).`,
    });
    return true;
  }

  createPendingDebt(state, {
    debtorId: debtor.id,
    creditorId: creditor.id,
    amount,
    reason,
    resumePhase: 'turn_end',
  });
  return false;
}

export function resolveCardEffect(
  state: MonopolyGameState,
  player: PlayerState,
  deck: CardDeckType,
  diceTotal: number,
  rng: MonopolyRng,
  chainDepth = 0,
): void {
  const cardId = drawCardIdFromDeck(state, deck, rng);
  const card = CARD_BY_ID[cardId];
  if (!card) {
    resumeAfterPostAction(state);
    return;
  }

  state.lastDrawnCard = {
    card,
    playerId: player.id,
  };

  emitEvent(state, {
    type: 'card_drawn',
    actorId: player.id,
    cardId: card.id,
    tileIndex: player.position,
    messageVi: `${player.displayName} rút bài ${deck === 'chance' ? 'Cơ Hội' : 'Khí Vận'}: ${card.titleVi}.`,
    messageEn: `${player.displayName} drew ${deck === 'chance' ? 'Chance' : 'Community Chest'}: ${card.titleEn}.`,
  });

  switch (card.effect) {
    case 'get_out_of_jail_free': {
      player.goojfCards.push(deck);
      resumeAfterPostAction(state);
      return;
    }

    case 'go_to_jail': {
      sendPlayerToJail(state, player, card.titleVi, card.titleEn);
      state.phase = 'turn_end';
      return;
    }

    case 'collect_bank': {
      const amt = card.amount ?? 0;
      player.cash += amt;
      resumeAfterPostAction(state);
      return;
    }

    case 'pay_bank': {
      const amt = card.amount ?? 0;
      const paid = chargeBankOrFreeParking(state, player, amt, card.titleVi, {
        goesToFreeParking: true,
        resumePhase: 'turn_end',
      });
      if (paid) resumeAfterPostAction(state);
      return;
    }

    case 'street_repairs': {
      const { houses, hotels } = countPlayerBuildings(state, player.id);
      const total =
        houses * (card.perHouse ?? 0) + hotels * (card.perHotel ?? 0);
      if (total > 0) {
        const paid = chargeBankOrFreeParking(state, player, total, card.titleVi, {
          goesToFreeParking: true,
          cardLocked: true,
          resumePhase: 'turn_end',
        });
        if (paid) resumeAfterPostAction(state);
      } else {
        resumeAfterPostAction(state);
      }
      return;
    }

    case 'pay_each_player': {
      const perOpp = card.amount ?? 0;
      const opponents = getActivePlayers(state).filter((p) => p.id !== player.id);
      const total = perOpp * opponents.length;
      if (total <= 0) {
        resumeAfterPostAction(state);
        return;
      }
      if (player.cash >= total) {
        player.cash -= total;
        for (const opp of opponents) {
          opp.cash += perOpp;
        }
        emitEvent(state, {
          type: 'rent_paid',
          actorId: player.id,
          amount: total,
          messageVi: `${player.displayName} trả ${formatVndK(perOpp)} cho mỗi đối thủ (tổng ${formatVndK(total)}).`,
          messageEn: `${player.displayName} paid ${formatVndK(perOpp, { locale: 'en' })} to each opponent (total ${formatVndK(total, { locale: 'en' })}).`,
        });
        resumeAfterPostAction(state);
        return;
      }
      createPendingDebt(state, {
        debtorId: player.id,
        creditorId: null,
        creditorSplit: opponents.map((o) => ({ playerId: o.id, amount: perOpp })),
        amount: total,
        reason: card.titleVi,
        resumePhase: 'turn_end',
      });
      return;
    }

    case 'collect_each_player': {
      const perOpp = card.amount ?? 0;
      const opponents = getActivePlayers(state).filter((p) => p.id !== player.id);
      const brokeOpponents: PlayerState[] = [];
      for (const opp of opponents) {
        if (opp.cash >= perOpp) {
          opp.cash -= perOpp;
          player.cash += perOpp;
        } else {
          brokeOpponents.push(opp);
        }
      }
      if (brokeOpponents.length > 0) {
        if (!state.pendingDebtQueue) {
          state.pendingDebtQueue = [];
        }
        for (let i = 1; i < brokeOpponents.length; i += 1) {
          const opp = brokeOpponents[i];
          state.pendingDebtQueue.push({
            id: `debt_${state.version}_${state.nextEventSeq}_q${i}`,
            debtorId: opp.id,
            creditorId: player.id,
            amount: perOpp,
            reason: card.titleVi,
            resumePhase: 'turn_end',
          });
        }
        createPendingDebt(state, {
          debtorId: brokeOpponents[0].id,
          creditorId: player.id,
          amount: perOpp,
          reason: card.titleVi,
          resumePhase: 'turn_end',
        });
        return;
      }
      resumeAfterPostAction(state);
      return;
    }

    case 'move_to': {
      const target = card.targetTile ?? 0;
      const oldPos = player.position;
      const passedGo =
        Boolean(card.passGoSalary) && (target === 0 || target < oldPos);
      player.position = target;
      emitEvent(state, {
        type: 'player_moved',
        actorId: player.id,
        tileIndex: target,
        messageVi: `${player.displayName} di chuyển tới ${getTileSpec(target).nameVi}.`,
        messageEn: `${player.displayName} advanced to ${getTileSpec(target).nameEn}.`,
      });
      if (passedGo) {
        awardGoSalary(state, player, target === 0);
      }
      resolveTileLanding(state, player, diceTotal, rng, undefined, chainDepth + 1);
      return;
    }

    case 'move_back': {
      const steps = card.steps ?? 3;
      const nextPos =
        (player.position - steps + MONOPOLY_CONSTANTS.BOARD_SIZE) %
        MONOPOLY_CONSTANTS.BOARD_SIZE;
      player.position = nextPos;
      emitEvent(state, {
        type: 'player_moved',
        actorId: player.id,
        tileIndex: nextPos,
        messageVi: `${player.displayName} lùi ${steps} ô về ${getTileSpec(nextPos).nameVi}.`,
        messageEn: `${player.displayName} moved back ${steps} spaces to ${getTileSpec(nextPos).nameEn}.`,
      });
      resolveTileLanding(state, player, diceTotal, rng, undefined, chainDepth + 1);
      return;
    }

    case 'move_nearest_railroad': {
      const { targetTile, passedGo } = findNearestTileForward(
        player.position,
        MONOPOLY_CONSTANTS.RAILROAD_TILES,
      );
      player.position = targetTile;
      emitEvent(state, {
        type: 'player_moved',
        actorId: player.id,
        tileIndex: targetTile,
        messageVi: `${player.displayName} tiến tới nhà ga gần nhất: ${getTileSpec(targetTile).nameVi}.`,
        messageEn: `${player.displayName} advanced to nearest railroad: ${getTileSpec(targetTile).nameEn}.`,
      });
      if (passedGo && card.passGoSalary) {
        awardGoSalary(state, player, false);
      }
      resolveTileLanding(
        state,
        player,
        diceTotal,
        rng,
        { railroadMultiplier: 2 },
        chainDepth + 1,
      );
      return;
    }

    case 'move_nearest_utility': {
      const { targetTile, passedGo } = findNearestTileForward(
        player.position,
        MONOPOLY_CONSTANTS.UTILITY_TILES,
      );
      player.position = targetTile;
      emitEvent(state, {
        type: 'player_moved',
        actorId: player.id,
        tileIndex: targetTile,
        messageVi: `${player.displayName} tiến tới công ty tiện ích gần nhất: ${getTileSpec(targetTile).nameVi}.`,
        messageEn: `${player.displayName} advanced to nearest utility: ${getTileSpec(targetTile).nameEn}.`,
      });
      if (passedGo && card.passGoSalary) {
        awardGoSalary(state, player, false);
      }
      const prop = state.properties[targetTile];
      if (
        prop &&
        prop.ownerId &&
        prop.ownerId !== player.id &&
        !prop.mortgaged
      ) {
        const freshDice = roll2d6(rng);
        const freshSum = freshDice[0] + freshDice[1];
        emitEvent(state, {
          type: 'dice_rolled',
          actorId: player.id,
          dice: freshDice,
          tileIndex: targetTile,
          messageVi: `${player.displayName} tung xúc xắc tính phí tiện ích: ${freshDice[0]} + ${freshDice[1]} = ${freshSum}.`,
          messageEn: `${player.displayName} rolled utility dice: ${freshDice[0]} + ${freshDice[1]} = ${freshSum}.`,
        });
        resolveTileLanding(
          state,
          player,
          freshSum,
          rng,
          { utilityOverrideMultiplier: 100 },
          chainDepth + 1,
        );
        return;
      }
      resolveTileLanding(state, player, diceTotal, rng, undefined, chainDepth + 1);
      return;
    }
  }
}

export function resolveTileLanding(
  state: MonopolyGameState,
  player: PlayerState,
  diceTotal: number,
  rng: MonopolyRng,
  rentOverrides?: RentCalculationOverrides,
  chainDepth = 0,
): void {
  if (chainDepth > 4) {
    resumeAfterPostAction(state);
    return;
  }

  const tile = getTileSpec(player.position);

  switch (tile.type) {
    case 'go':
    case 'jail': {
      resumeAfterPostAction(state);
      return;
    }

    case 'free_parking': {
      if (state.rules.freeParkingPot && state.freeParkingPot > 0) {
        const pot = state.freeParkingPot;
        state.freeParkingPot = 0;
        player.cash += pot;
        emitEvent(state, {
          type: 'free_parking_won',
          actorId: player.id,
          tileIndex: tile.index,
          amount: pot,
          messageVi: `${player.displayName} nhận trọn quỹ Đỗ Xe Miễn Phí ${formatVndK(pot)}!`,
          messageEn: `${player.displayName} won the Free Parking pot of ${formatVndK(pot, { locale: 'en' })}!`,
        });
      }
      resumeAfterPostAction(state);
      return;
    }

    case 'go_to_jail': {
      sendPlayerToJail(state, player, 'dừng tại ô Vào Tù', 'landed on Go To Jail');
      state.phase = 'turn_end';
      return;
    }

    case 'tax': {
      const amount = tile.taxAmount ?? 0;
      const paid = chargeBankOrFreeParking(state, player, amount, tile.nameVi, {
        goesToFreeParking: true,
        resumePhase: 'turn_end',
        tileIndex: tile.index,
      });
      if (paid) resumeAfterPostAction(state);
      return;
    }

    case 'chance': {
      resolveCardEffect(state, player, 'chance', diceTotal, rng, chainDepth);
      return;
    }

    case 'community_chest': {
      resolveCardEffect(
        state,
        player,
        'community_chest',
        diceTotal,
        rng,
        chainDepth,
      );
      return;
    }

    case 'property':
    case 'railroad':
    case 'utility': {
      const prop = state.properties[tile.index];
      if (!prop || !prop.ownerId) {
        state.phase = 'buy_decision';
        state.pendingBuyTileIndex = tile.index;
        return;
      }
      if (prop.ownerId === player.id || prop.mortgaged) {
        resumeAfterPostAction(state);
        return;
      }
      const owner = getPlayerById(state, prop.ownerId);
      if (!owner || owner.bankrupt) {
        resumeAfterPostAction(state);
        return;
      }
      const rent = calculateRent(state, tile.index, diceTotal, rentOverrides);
      const paid = chargePlayerToPlayer(
        state,
        player,
        owner,
        rent,
        `Tiền thuê ${tile.nameVi}`,
        tile.index,
      );
      if (paid) resumeAfterPostAction(state);
      return;
    }
  }
}

export function executeForwardMove(
  state: MonopolyGameState,
  player: PlayerState,
  dice: [number, number],
  rng: MonopolyRng,
): void {
  const steps = dice[0] + dice[1];
  const oldPos = player.position;
  const rawNext = oldPos + steps;
  const passedGo = rawNext >= MONOPOLY_CONSTANTS.BOARD_SIZE;
  const newPos = rawNext % MONOPOLY_CONSTANTS.BOARD_SIZE;

  player.position = newPos;
  emitEvent(state, {
    type: 'player_moved',
    actorId: player.id,
    tileIndex: newPos,
    dice,
    messageVi: `${player.displayName} tiến ${steps} ô đến ${getTileSpec(newPos).nameVi}.`,
    messageEn: `${player.displayName} moved ${steps} spaces to ${getTileSpec(newPos).nameEn}.`,
  });

  if (passedGo) {
    awardGoSalary(state, player, newPos === 0);
  }

  resolveTileLanding(state, player, steps, rng);
}

export function finalizeAuction(state: MonopolyGameState): void {
  const auc = state.activeAuction;
  if (!auc) return;

  const tile = getTileSpec(auc.tileIndex);
  const prop = state.properties[auc.tileIndex];

  if (
    auc.highestBidderId &&
    auc.currentBid >= MONOPOLY_CONSTANTS.AUCTION_MIN_BID
  ) {
    const winner = getPlayerById(state, auc.highestBidderId);
    if (winner && !winner.bankrupt && prop && winner.cash >= auc.currentBid) {
      winner.cash -= auc.currentBid;
      prop.ownerId = winner.id;
      prop.mortgaged = false;
      emitEvent(state, {
        type: 'auction_won',
        actorId: winner.id,
        tileIndex: auc.tileIndex,
        amount: auc.currentBid,
        messageVi: `${winner.displayName} thắng đấu giá ${tile.nameVi} với giá ${formatVndK(auc.currentBid)}!`,
        messageEn: `${winner.displayName} won the auction for ${tile.nameEn} at ${formatVndK(auc.currentBid, { locale: 'en' })}!`,
      });
    }
  } else {
    emitEvent(state, {
      type: 'auction_unsold',
      tileIndex: auc.tileIndex,
      messageVi: `Không ai đấu giá ${tile.nameVi}; ô đất tiếp tục thuộc Ngân Hàng.`,
      messageEn: `No bids for ${tile.nameEn}; property remains with the Bank.`,
    });
  }

  const remaining = [...auc.queueRemainingTileIndices];
  state.activeAuction = null;

  if (remaining.length > 0) {
    const [nextTile, ...rest] = remaining;
    startAuctionForTile(state, nextTile, 'bank_bankruptcy', rest);
    return;
  }

  resumeAfterPostAction(state);
}
