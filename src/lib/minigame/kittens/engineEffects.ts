import {
  getKittensCardSpec,
  isKittensHazardCode,
  nextKittensRng,
  shuffleKittensCards,
} from '@/lib/minigame/kittens/decks';
import {
  advanceKittensTurn,
  checkStreakingKittenLoss,
  cloneKittensCard,
  nextAliveIndex,
  pushKittensLog,
  resolveDrawnCard,
  resolveReceivedExplodingKitten,
  setKittensCallout,
} from '@/lib/minigame/kittens/engineHelpers';
import type {
  KittensCard,
  KittensMatchState,
} from '@/lib/minigame/kittens/types';

export function executeComboEffect(
  state: KittensMatchState,
  actorIdx: number,
  pending: NonNullable<KittensMatchState['pendingAction']>,
  nowMs: number,
): void {
  const actor = state.players[actorIdx];

  if (pending.comboKind === 'five') {
    const pickIdx = state.discardPile.findIndex(
      (c) => c.id === pending.discardCardId && !isKittensHazardCode(c.code),
    );
    if (pickIdx >= 0) {
      const [revived] = state.discardPile.splice(pickIdx, 1);
      actor.hand.push(revived);
      const spec = getKittensCardSpec(revived.code);
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'combo',
        text: `${actor.displayName} nhặt lại lá ${spec.nameVi} từ chồng bỏ bằng Combo 5 lá!`,
      });
    }
    state.phase = 'waiting_turn';
    checkStreakingKittenLoss(state, actorIdx, nowMs);
    return;
  }

  const targetIdx = state.players.findIndex(
    (p) => p.id === pending.targetPlayerId && p.alive,
  );
  const target = state.players[targetIdx];
  if (targetIdx < 0 || !target || target.hand.length === 0) {
    state.phase = 'waiting_turn';
    checkStreakingKittenLoss(state, actorIdx, nowMs);
    return;
  }

  if (pending.comboKind === 'pair') {
    const step = nextKittensRng(state.rngState);
    state.rngState = step.rngState;
    const stealIdx = Math.floor(step.value * target.hand.length);
    const [stolen] = target.hand.splice(stealIdx, 1);

    pushKittensLog(state, {
      actorId: actor.id,
      actorName: actor.displayName,
      kind: 'combo',
      text: `${actor.displayName} cướp ngẫu nhiên 1 lá bài từ ${target.displayName}!`,
    });

    if (stolen.code === 'exploding_kitten') {
      resolveReceivedExplodingKitten(state, actorIdx, stolen, false, nowMs);
      return;
    }
    actor.hand.push(stolen);
    state.phase = 'waiting_turn';
    if (!checkStreakingKittenLoss(state, targetIdx, nowMs)) {
      checkStreakingKittenLoss(state, actorIdx, nowMs);
    }
    return;
  }

  if (pending.comboKind === 'triple') {
    const reqCode = pending.requestedCode;
    const matchIdx = target.hand.findIndex((c) => c.code === reqCode);
    if (matchIdx < 0) {
      setKittensCallout(state, {
        kind: 'combo_miss',
        label: 'MISS!',
        actorId: actor.id,
        targetId: target.id,
      });
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'combo',
        text: `${target.displayName} không có lá ${reqCode ? getKittensCardSpec(reqCode).nameVi : 'được đòi'}!`,
      });
      state.phase = 'waiting_turn';
      checkStreakingKittenLoss(state, actorIdx, nowMs);
      return;
    }

    const [stolen] = target.hand.splice(matchIdx, 1);
    pushKittensLog(state, {
      actorId: actor.id,
      actorName: actor.displayName,
      kind: 'combo',
      text: `${actor.displayName} đoạt được lá ${getKittensCardSpec(stolen.code).nameVi} từ ${target.displayName}!`,
    });

    if (stolen.code === 'exploding_kitten') {
      resolveReceivedExplodingKitten(state, actorIdx, stolen, false, nowMs);
      return;
    }
    actor.hand.push(stolen);
    state.phase = 'waiting_turn';
    if (!checkStreakingKittenLoss(state, targetIdx, nowMs)) {
      checkStreakingKittenLoss(state, actorIdx, nowMs);
    }
  }
}

export function executeSingleCardEffect(
  state: KittensMatchState,
  actorIdx: number,
  pending: NonNullable<KittensMatchState['pendingAction']>,
  nowMs: number,
): void {
  const actor = state.players[actorIdx];
  const code = pending.cardCode;

  switch (code) {
    case 'skip': {
      advanceKittensTurn(state, false, nowMs);
      return;
    }
    case 'super_skip': {
      advanceKittensTurn(state, true, nowMs);
      return;
    }
    case 'reverse': {
      state.direction = state.direction === 1 ? -1 : 1;
      advanceKittensTurn(state, false, nowMs);
      return;
    }
    case 'attack': {
      const nextTurns = state.turnsRemaining > 1 ? state.turnsRemaining + 2 : 2;
      state.currentPlayerIndex = nextAliveIndex(
        state,
        actorIdx,
        state.direction,
      );
      state.currentPlayerId = state.players[state.currentPlayerIndex].id;
      state.turnsRemaining = nextTurns;
      state.turnNumber += 1;
      state.turnStartedAtMs = nowMs;
      state.privatePeekCards = [];
      state.peekOwnerId = null;
      state.phase = 'waiting_turn';
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'play',
        code: 'attack',
        text: `${state.players[state.currentPlayerIndex].displayName} phải gánh ${nextTurns} lượt liên tiếp!`,
      });
      return;
    }
    case 'targeted_attack': {
      const targetIdx = state.players.findIndex(
        (p) => p.id === pending.targetPlayerId && p.alive,
      );
      const victimIdx =
        targetIdx >= 0
          ? targetIdx
          : nextAliveIndex(state, actorIdx, state.direction);
      const nextTurns = state.turnsRemaining > 1 ? state.turnsRemaining + 2 : 2;
      state.currentPlayerIndex = victimIdx;
      state.currentPlayerId = state.players[victimIdx].id;
      state.turnsRemaining = nextTurns;
      state.turnNumber += 1;
      state.turnStartedAtMs = nowMs;
      state.privatePeekCards = [];
      state.peekOwnerId = null;
      state.phase = 'waiting_turn';
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'play',
        code: 'targeted_attack',
        text: `${actor.displayName} chỉ định ${state.players[victimIdx].displayName} gánh ${nextTurns} lượt!`,
      });
      return;
    }
    case 'favor': {
      const targetIdx = state.players.findIndex(
        (p) => p.id === pending.targetPlayerId && p.alive && p.hand.length > 0,
      );
      if (targetIdx < 0) {
        state.phase = 'waiting_turn';
        return;
      }
      state.phase = 'awaiting_favor_give';
      state.pendingActorId = actor.id;
      state.pendingTargetId = state.players[targetIdx].id;
      state.turnStartedAtMs = nowMs;
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'favor',
        code: 'favor',
        text: `Đang chờ ${state.players[targetIdx].displayName} chọn 1 lá giao nộp cho ${actor.displayName}.`,
      });
      return;
    }
    case 'shuffle': {
      const shuffled = shuffleKittensCards(state.drawPile, state.rngState);
      state.drawPile = shuffled.cards;
      state.rngState = shuffled.rngState;
      state.privatePeekCards = [];
      state.peekOwnerId = null;
      state.phase = 'waiting_turn';
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'play',
        code: 'shuffle',
        text: `${actor.displayName} đã xáo tung chồng bài rút!`,
      });
      return;
    }
    case 'see_future': {
      const top = state.drawPile.slice(0, Math.min(3, state.drawPile.length));
      state.peekOwnerId = actor.id;
      state.privatePeekCards = top.map(cloneKittensCard);
      state.phase = 'waiting_turn';
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'future',
        code: 'see_future',
        text: `${actor.displayName} bí mật soi ${top.length} lá trên cùng chồng rút.`,
      });
      return;
    }
    case 'alter_future': {
      const top = state.drawPile.slice(0, Math.min(3, state.drawPile.length));
      if (top.length === 0) {
        state.phase = 'waiting_turn';
        return;
      }
      state.peekOwnerId = actor.id;
      state.pendingActorId = actor.id;
      state.privatePeekCards = top.map(cloneKittensCard);
      state.phase = 'awaiting_alter_future';
      state.turnStartedAtMs = nowMs;
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'future',
        code: 'alter_future',
        text: `${actor.displayName} đang sắp xếp lại ${top.length} lá tương lai!`,
      });
      return;
    }
    case 'draw_bottom': {
      const bottomCard = state.drawPile.pop();
      if (!bottomCard) {
        advanceKittensTurn(state, false, nowMs);
        return;
      }
      resolveDrawnCard(state, actorIdx, bottomCard, true, nowMs);
      return;
    }
    case 'swap_top_bottom': {
      if (state.drawPile.length >= 2) {
        const lastIdx = state.drawPile.length - 1;
        const tmp = state.drawPile[0];
        state.drawPile[0] = state.drawPile[lastIdx];
        state.drawPile[lastIdx] = tmp;
      }
      state.privatePeekCards = [];
      state.peekOwnerId = null;
      state.phase = 'waiting_turn';
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'play',
        code: 'swap_top_bottom',
        text: `${actor.displayName} hoán đổi lá đỉnh và lá đáy chồng rút!`,
      });
      return;
    }
    case 'bury': {
      const topCard = state.drawPile.shift();
      if (!topCard) {
        advanceKittensTurn(state, false, nowMs);
        return;
      }
      if (isKittensHazardCode(topCard.code)) {
        resolveDrawnCard(state, actorIdx, topCard, false, nowMs);
        return;
      }
      state.pendingBuryCard = cloneKittensCard(topCard);
      state.pendingActorId = actor.id;
      state.peekOwnerId = actor.id;
      state.privatePeekCards = [cloneKittensCard(topCard)];
      state.phase = 'awaiting_bury_place';
      state.turnStartedAtMs = nowMs;
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'future',
        code: 'bury',
        text: `${actor.displayName} xem bí mật lá đầu và chọn vị trí chôn lại chồng bài.`,
      });
      return;
    }
    case 'catomic_bomb': {
      const explodingCards: KittensCard[] = [];
      const rest: KittensCard[] = [];
      for (const card of state.drawPile) {
        if (card.code === 'exploding_kitten') {
          explodingCards.push(card);
        } else {
          rest.push(card);
        }
      }
      const shuffledRest = shuffleKittensCards(rest, state.rngState);
      state.rngState = shuffledRest.rngState;
      state.drawPile = [...explodingCards, ...shuffledRest.cards];
      state.privatePeekCards = [];
      state.peekOwnerId = null;
      setKittensCallout(state, {
        kind: 'catomic_bomb',
        label: 'CATOMIC BOMB!',
        code: 'catomic_bomb',
        actorId: actor.id,
      });
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'play',
        code: 'catomic_bomb',
        callout: 'CATOMIC BOMB',
        text: `${actor.displayName} kích hoạt Bom Nguyên Tử Mèo! ${explodingCards.length} quả Mèo Nổ đã lên đỉnh chồng rút!`,
      });
      advanceKittensTurn(state, false, nowMs);
      return;
    }
    case 'curse_cat_butt': {
      const target = state.players.find(
        (p) => p.id === pending.targetPlayerId && p.alive,
      );
      if (target) {
        target.isBlind = true;
        setKittensCallout(state, {
          kind: 'curse',
          label: 'BLINDED!',
          code: 'curse_cat_butt',
          actorId: actor.id,
          targetId: target.id,
        });
        pushKittensLog(state, {
          actorId: actor.id,
          actorName: actor.displayName,
          kind: 'curse',
          code: 'curse_cat_butt',
          callout: 'BLINDED',
          text: `${target.displayName} bị dính Lời Nguyền Bịt Mắt và không thể nhìn bài trên tay!`,
        });
      }
      state.phase = 'waiting_turn';
      return;
    }
    default: {
      state.phase = 'waiting_turn';
    }
  }
}
