import {
  CARD_BY_ID,
  formatVndK,
  getTileSpec,
  MONOPOLY_CONSTANTS,
  resolveCardSentiment,
} from '@/lib/minigame/monopoly/boardData';
import {
  type MonopolyRng,
  checkVietnamQuickWin,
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
  computePlayerNetWorth,
  countPlayerBuildings,
  findNearestTileForward,
  getActivePlayers,
  getPlayerById,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  CardDeckType,
  MonopolyCardSpec,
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

/**
 * Draws a Chance or Community Chest card and pauses the engine in `card_reveal`
 * WITHOUT applying the card effect yet, so clients can play the full tile/deck
 * spotlight, random card roulette, flip animation, and positive/negative VFX.
 */
export function drawAndPauseForCardReveal(
  state: MonopolyGameState,
  player: PlayerState,
  deck: CardDeckType,
  diceTotal: number,
  rng: MonopolyRng,
): void {
  const cardId = drawCardIdFromDeck(state, deck, rng);
  const card = CARD_BY_ID[cardId];
  if (!card) {
    resumeAfterPostAction(state);
    return;
  }

  const sentiment = resolveCardSentiment(state, card, player.id);
  state.lastDrawnCard = {
    card,
    playerId: player.id,
    sentiment,
    tileIndex: player.position,
    diceSum: diceTotal,
  };
  state.phase = 'card_reveal';

  emitEvent(state, {
    type: 'card_drawn',
    actorId: player.id,
    cardId: card.id,
    tileIndex: player.position,
    sentiment,
    messageVi: `${player.displayName} rút bài ${deck === 'chance' ? 'Cơ Hội' : 'Khí Vận'}: ${card.titleVi}.`,
    messageEn: `${player.displayName} drew ${deck === 'chance' ? 'Chance' : 'Community Chest'}: ${card.titleEn}.`,
    messageJa: `${player.displayName}は${deck === 'chance' ? 'チャンス' : '共同基金'}カード「${card.titleJa}」を引いた。`,
  });
}

/**
 * Executes the previously drawn card effect once `acknowledge_card` is dispatched.
 */
export function executeDeferredCardEffect(
  state: MonopolyGameState,
  player: PlayerState,
  card: MonopolyCardSpec,
  diceTotal: number,
  rng: MonopolyRng,
  chainDepth = 0,
): void {
  switch (card.effect) {
    case 'get_out_of_jail_free': {
      player.goojfCards.push(card.deck);
      resumeAfterPostAction(state);
      return;
    }

    case 'go_to_jail': {
      sendPlayerToJail(
        state,
        player,
        card.titleVi,
        card.titleEn,
        'card',
        card.id,
      );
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
        const owner = getPlayerById(state, prop.ownerId);
        if (owner && !owner.bankrupt) {
          if (state.rules.noRentInJail && owner.inJail) {
            emitEvent(state, {
              type: 'rent_waived',
              actorId: player.id,
              targetId: owner.id,
              tileIndex: targetTile,
              amount: 0,
              messageVi: `${owner.displayName} đang ở Tù nên ${player.displayName} được miễn phí tiện ích tại ${getTileSpec(targetTile).nameVi}.`,
              messageEn: `${owner.displayName} is in Jail so ${player.displayName} pays 0K utility fee at ${getTileSpec(targetTile).nameEn}.`,
            });
            resumeAfterPostAction(state);
            return;
          }
          state.phase = 'utility_card_roll';
          state.pendingUtilityRoll = true;
          return;
        }
      }
      resolveTileLanding(state, player, diceTotal, rng, undefined, chainDepth + 1);
      return;
    }
  }
}

export function resolveUtilityCardRoll(
  state: MonopolyGameState,
  player: PlayerState,
  rng: MonopolyRng,
): void {
  state.pendingUtilityRoll = false;
  const freshDice = roll2d6(rng);
  const freshSum = freshDice[0] + freshDice[1];
  state.lastDice = freshDice;
  emitEvent(state, {
    type: 'dice_rolled',
    actorId: player.id,
    dice: freshDice,
    tileIndex: player.position,
    messageVi: `${player.displayName} tung xúc xắc tính phí tiện ích: ${freshDice[0]} + ${freshDice[1]} = ${freshSum}.`,
    messageEn: `${player.displayName} rolled utility dice: ${freshDice[0]} + ${freshDice[1]} = ${freshSum}.`,
  });
  resolveTileLanding(state, player, freshSum, rng, {
    utilityOverrideMultiplier: 100,
  });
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
      sendPlayerToJail(
        state,
        player,
        'dừng tại ô Vào Tù',
        'landed on Go To Jail',
        'go_to_jail_tile',
      );
      return;
    }

    case 'tax': {
      if (tile.index === 4 && state.rules.incomeTaxChoice) {
        const fixedAmount = tile.taxAmount ?? 2_000;
        const netWorth = computePlayerNetWorth(state, player.id);
        const percentAmount = Math.max(0, Math.round(netWorth * 0.1));
        state.pendingTaxChoice = {
          playerId: player.id,
          tileIndex: tile.index,
          fixedAmount,
          percentAmount,
        };
        state.phase = 'tax_choice';
        emitEvent(state, {
          type: 'tax_choice_prompt',
          actorId: player.id,
          tileIndex: tile.index,
          amount: Math.min(fixedAmount, percentAmount),
          messageVi: `${player.displayName} dừng tại Thuế Thu Nhập: chọn nộp ${formatVndK(fixedAmount)} cố định hoặc 10% tài sản (${formatVndK(percentAmount)}).`,
          messageEn: `${player.displayName} landed on Income Tax: choose ${formatVndK(fixedAmount, { locale: 'en' })} fixed or 10% net worth (${formatVndK(percentAmount, { locale: 'en' })}).`,
          messageJa: `${player.displayName}は所得税マスに停止: 定額${formatVndK(fixedAmount, { locale: 'ja' })}または総資産10%（${formatVndK(percentAmount, { locale: 'ja' })}）を選択。`,
        });
        return;
      }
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
      drawAndPauseForCardReveal(state, player, 'chance', diceTotal, rng);
      return;
    }

    case 'community_chest': {
      drawAndPauseForCardReveal(
        state,
        player,
        'community_chest',
        diceTotal,
        rng,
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
      if (state.rules.noRentInJail && owner.inJail) {
        emitEvent(state, {
          type: 'rent_waived',
          actorId: player.id,
          targetId: owner.id,
          tileIndex: tile.index,
          amount: 0,
          messageVi: `${owner.displayName} đang ở Tù nên ${player.displayName} được miễn tiền thuê tại ${tile.nameVi}.`,
          messageEn: `${owner.displayName} is in Jail so ${player.displayName} pays 0K rent on ${tile.nameEn}.`,
          messageJa: `${owner.displayName}は収監中のため、${player.displayName}の${tile.nameJa}通行料は免除。`,
        });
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

  if (checkVietnamQuickWin(state)) {
    return;
  }

  if (remaining.length > 0) {
    const [nextTile, ...rest] = remaining;
    startAuctionForTile(state, nextTile, 'bank_bankruptcy', rest);
    return;
  }

  resumeAfterPostAction(state);
}
