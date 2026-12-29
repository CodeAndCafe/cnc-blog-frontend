import {
  detectValidCombo,
  getKittensCardSpec,
  isKittensHazardCode,
  nextKittensRng,
} from '@/lib/minigame/kittens/decks';
import {
  executeComboEffect,
  executeSingleCardEffect,
} from '@/lib/minigame/kittens/engineEffects';
import {
  checkStreakingKittenLoss,
  getEligibleNopeResponders,
  pushKittensLog,
  resolveReceivedExplodingKitten,
  setKittensCallout,
} from '@/lib/minigame/kittens/engineHelpers';
import type {
  KittensActionPayload,
  KittensCard,
  KittensCardCode,
  KittensMatchState,
} from '@/lib/minigame/kittens/types';

export interface ActionError {
  ok: false;
  error: string;
}

export interface ActionSuccess {
  ok: true;
}

export type InternalActionOutcome = ActionSuccess | ActionError;

function pickRandomAliveTarget(
  state: KittensMatchState,
  actorId: string,
  requireNonEmptyHand: boolean,
): string | null {
  const candidates = state.players.filter(
    (p) =>
      p.alive &&
      p.id !== actorId &&
      (!requireNonEmptyHand || p.hand.length > 0),
  );
  if (candidates.length === 0) return null;
  const step = nextKittensRng(state.rngState);
  state.rngState = step.rngState;
  const idx = Math.floor(step.value * candidates.length);
  return candidates[idx].id;
}

export function handlePlayCard(
  state: KittensMatchState,
  actorIndex: number,
  payload: KittensActionPayload,
  nowMs: number,
): InternalActionOutcome {
  if (state.phase !== 'waiting_turn') {
    return { ok: false, error: 'Cannot play a card in the current phase' };
  }
  if (actorIndex !== state.currentPlayerIndex) {
    return { ok: false, error: 'It is not your turn' };
  }
  const actor = state.players[actorIndex];
  if (!actor || !actor.alive) {
    return { ok: false, error: 'Eliminated players cannot act' };
  }
  const cardId = payload.cardId;
  if (!cardId) {
    return { ok: false, error: 'cardId is required' };
  }
  const cardIdx = actor.hand.findIndex((c) => c.id === cardId);
  if (cardIdx < 0) {
    return { ok: false, error: 'Card not found in hand' };
  }

  const card = actor.hand[cardIdx];
  const spec = getKittensCardSpec(card.code);

  // Blind Curse of the Cat Butt rule: blind-playing an unplayable card wastes & discards it
  if (actor.isBlind && !spec.isPlayableSingle) {
    actor.hand.splice(cardIdx, 1);
    if (card.code === 'exploding_kitten') {
      resolveReceivedExplodingKitten(state, actorIndex, card, false, nowMs);
      return { ok: true };
    }
    state.discardPile.push(card);
    setKittensCallout(state, {
      kind: 'blind_waste',
      label: 'BLIND MISS!',
      actorId: actor.id,
    });
    pushKittensLog(state, {
      actorId: actor.id,
      actorName: actor.displayName,
      kind: 'curse',
      callout: 'BLIND MISS',
      text: `${actor.displayName} đánh mù lá ${spec.nameVi} nhưng không có tác dụng!`,
    });
    checkStreakingKittenLoss(state, actorIndex, nowMs);
    return { ok: true };
  }

  if (!spec.isPlayableSingle || card.code === 'blind') {
    return { ok: false, error: `Card ${card.code} cannot be played singly` };
  }

  let targetPlayerId = payload.targetPlayerId;
  if (spec.requiresTarget) {
    const requireCards = card.code === 'favor';
    const validTarget = targetPlayerId
      ? state.players.find(
          (p) =>
            p.id === targetPlayerId &&
            p.alive &&
            p.id !== actor.id &&
            (!requireCards || p.hand.length > 0),
        )
      : undefined;

    if (!validTarget) {
      if (actor.isBlind) {
        const autoTarget = pickRandomAliveTarget(state, actor.id, requireCards);
        if (!autoTarget) {
          actor.hand.splice(cardIdx, 1);
          state.discardPile.push(card);
          pushKittensLog(state, {
            actorId: actor.id,
            actorName: actor.displayName,
            kind: 'curse',
            text: `${actor.displayName} đánh mù ${spec.nameVi} nhưng không có mục tiêu hợp lệ.`,
          });
          return { ok: true };
        }
        targetPlayerId = autoTarget;
      } else {
        return {
          ok: false,
          error: requireCards
            ? 'Target opponent must be alive and hold at least 1 card'
            : 'Target opponent must be alive',
        };
      }
    }
  }

  // Move played card from hand to discard pile and open Nope window
  const [played] = actor.hand.splice(cardIdx, 1);
  state.discardPile.push(played);

  const actionSeq = state.turnNumber * 100 + state.discardPile.length;
  state.pendingAction = {
    id: `act_${actionSeq}_${played.id}`,
    kind: 'play_card',
    actorId: actor.id,
    lastInterrupterId: actor.id,
    cardCode: played.code as KittensCardCode,
    cardIds: [played.id],
    targetPlayerId,
    nopeCount: 0,
    nopeChainActorIds: [],
    passedActorIds: [],
    deadlineMs: nowMs + state.rules.nopeWindowMs,
  };
  state.phase = 'nope_window';
  state.turnStartedAtMs = nowMs;

  setKittensCallout(state, {
    kind: 'play_card',
    label: spec.glyph,
    code: played.code as KittensCardCode,
    actorId: actor.id,
    targetId: targetPlayerId,
  });
  pushKittensLog(state, {
    actorId: actor.id,
    actorName: actor.displayName,
    kind: 'play',
    code: played.code as KittensCardCode,
    text: `${actor.displayName} đánh lá ${spec.nameVi}.`,
  });

  return { ok: true };
}

export function handlePlayCombo(
  state: KittensMatchState,
  actorIndex: number,
  payload: KittensActionPayload,
  nowMs: number,
): InternalActionOutcome {
  if (state.phase !== 'waiting_turn') {
    return { ok: false, error: 'Cannot play a combo in the current phase' };
  }
  if (actorIndex !== state.currentPlayerIndex) {
    return { ok: false, error: 'It is not your turn' };
  }
  const actor = state.players[actorIndex];
  if (!actor || !actor.alive) {
    return { ok: false, error: 'Eliminated players cannot act' };
  }
  if (actor.isBlind) {
    return {
      ok: false,
      error: 'Cannot play combos while blinded by Curse of the Cat Butt',
    };
  }

  const cardIds = payload.cardIds ?? [];
  if (cardIds.length !== 2 && cardIds.length !== 3 && cardIds.length !== 5) {
    return { ok: false, error: 'Combo requires 2, 3, or 5 cards' };
  }

  const selectedCards: KittensCard[] = [];
  const usedIndices = new Set<number>();
  for (const id of cardIds) {
    const idx = actor.hand.findIndex(
      (c, i) => c.id === id && !usedIndices.has(i),
    );
    if (idx < 0) {
      return { ok: false, error: `Combo card ${id} not found in hand` };
    }
    usedIndices.add(idx);
    selectedCards.push(actor.hand[idx]);
  }

  const detected = detectValidCombo(selectedCards);
  if (!detected) {
    return { ok: false, error: 'Selected cards do not form a valid combo' };
  }
  if (payload.comboKind && payload.comboKind !== detected) {
    return {
      ok: false,
      error: `Selected cards form ${detected}, not ${payload.comboKind}`,
    };
  }

  if (detected === 'pair' || detected === 'triple') {
    const target = state.players.find(
      (p) => p.id === payload.targetPlayerId && p.alive && p.id !== actor.id,
    );
    if (!target) {
      return { ok: false, error: 'Combo requires an alive target opponent' };
    }
    if (detected === 'pair' && target.hand.length === 0) {
      return {
        ok: false,
        error: 'Pair combo target must hold at least 1 card',
      };
    }
    if (detected === 'triple') {
      if (
        !payload.requestedCode ||
        isKittensHazardCode(payload.requestedCode)
      ) {
        return {
          ok: false,
          error: 'Triple combo requires a valid non-hazard requestedCode',
        };
      }
    }
  } else if (detected === 'five') {
    const pick = state.discardPile.find((c) => c.id === payload.discardCardId);
    if (!pick || isKittensHazardCode(pick.code)) {
      return {
        ok: false,
        error:
          'Five-card combo requires an existing non-hazard card from the discard pile',
      };
    }
  }

  // Remove selected cards from actor hand and push to discardPile
  const idSet = new Set(cardIds);
  const removed: KittensCard[] = [];
  actor.hand = actor.hand.filter((c) => {
    if (idSet.has(c.id)) {
      removed.push(c);
      return false;
    }
    return true;
  });
  for (const c of removed) {
    state.discardPile.push(c);
  }
  actor.combosPlayed += 1;

  const actionSeq = state.turnNumber * 100 + state.discardPile.length;
  state.pendingAction = {
    id: `combo_${actionSeq}_${detected}`,
    kind: 'play_combo',
    actorId: actor.id,
    lastInterrupterId: actor.id,
    cardIds: [...cardIds],
    comboKind: detected,
    targetPlayerId: payload.targetPlayerId,
    requestedCode: payload.requestedCode,
    discardCardId: payload.discardCardId,
    nopeCount: 0,
    nopeChainActorIds: [],
    passedActorIds: [],
    deadlineMs: nowMs + state.rules.nopeWindowMs,
  };
  state.phase = 'nope_window';
  state.turnStartedAtMs = nowMs;

  const comboLabel =
    detected === 'pair'
      ? 'PAIR STEAL!'
      : detected === 'triple'
        ? 'TRIPLE DEMAND!'
        : '5-CARD REVIVE!';
  setKittensCallout(state, {
    kind: 'combo',
    label: comboLabel,
    actorId: actor.id,
    targetId: payload.targetPlayerId,
  });
  pushKittensLog(state, {
    actorId: actor.id,
    actorName: actor.displayName,
    kind: 'combo',
    callout: comboLabel,
    text: `${actor.displayName} tung Combo ${cardIds.length} lá!`,
  });

  return { ok: true };
}

export function handlePlayNope(
  state: KittensMatchState,
  actorIndex: number,
  payload: KittensActionPayload,
  nowMs: number,
): InternalActionOutcome {
  if (state.phase !== 'nope_window' || !state.pendingAction) {
    return { ok: false, error: 'No active Nope window to interrupt' };
  }
  const actor = state.players[actorIndex];
  if (!actor || !actor.alive) {
    return { ok: false, error: 'Eliminated players cannot play Nope' };
  }
  if (actor.id === state.pendingAction.lastInterrupterId) {
    return {
      ok: false,
      error: 'You cannot Nope your own latest action or Nope',
    };
  }

  let nopeIdx = -1;
  if (payload.cardId) {
    nopeIdx = actor.hand.findIndex(
      (c) => c.id === payload.cardId && c.code === 'nope',
    );
  }
  if (nopeIdx < 0) {
    nopeIdx = actor.hand.findIndex((c) => c.code === 'nope');
  }
  if (nopeIdx < 0) {
    return { ok: false, error: 'You do not have a Nope card in hand' };
  }

  const [nopeCard] = actor.hand.splice(nopeIdx, 1);
  state.discardPile.push(nopeCard);
  actor.nopesPlayed += 1;
  state.nopesPlayed += 1;

  state.pendingAction.nopeCount += 1;
  state.pendingAction.nopeChainActorIds.push(actor.id);
  state.pendingAction.lastInterrupterId = actor.id;
  state.pendingAction.passedActorIds = [];
  state.pendingAction.deadlineMs = nowMs + state.rules.nopeWindowMs;
  state.turnStartedAtMs = nowMs;

  const isYup = state.pendingAction.nopeCount % 2 === 0;
  setKittensCallout(state, {
    kind: isYup ? 'yup' : 'nope',
    label: isYup ? 'YUP!' : 'NOPE!',
    code: 'nope',
    actorId: actor.id,
  });
  pushKittensLog(state, {
    actorId: actor.id,
    actorName: actor.displayName,
    kind: isYup ? 'yup' : 'nope',
    code: 'nope',
    callout: isYup ? 'YUP' : 'NOPE',
    text: isYup
      ? `${actor.displayName} phản đòn YUP! (Chuỗi x${state.pendingAction.nopeCount})`
      : `${actor.displayName} chặn đứng bằng NOPE! (Chuỗi x${state.pendingAction.nopeCount})`,
  });

  return { ok: true };
}

export function handlePassNope(
  state: KittensMatchState,
  actorIndex: number,
  nowMs: number,
): InternalActionOutcome {
  if (state.phase !== 'nope_window' || !state.pendingAction) {
    return { ok: false, error: 'No active Nope window' };
  }
  const actor = state.players[actorIndex];
  if (!actor || !actor.alive) {
    return { ok: false, error: 'Eliminated players cannot pass Nope' };
  }
  if (actor.id === state.pendingAction.lastInterrupterId) {
    return { ok: false, error: 'Current stack caster does not pass Nope' };
  }
  if (!state.pendingAction.passedActorIds.includes(actor.id)) {
    state.pendingAction.passedActorIds.push(actor.id);
  }

  const eligible = getEligibleNopeResponders(state);
  const allPassed = eligible.every((p) =>
    state.pendingAction?.passedActorIds.includes(p.id),
  );
  if (allPassed) {
    executePendingAction(state, nowMs);
  }
  return { ok: true };
}

export function executePendingAction(
  state: KittensMatchState,
  nowMs: number,
): void {
  const pending = state.pendingAction;
  if (!pending) {
    state.phase = 'waiting_turn';
    return;
  }
  state.pendingAction = null;

  const actorIdx = state.players.findIndex((p) => p.id === pending.actorId);
  const actor = state.players[actorIdx];

  // Odd nopeCount cancels the action completely
  if (pending.nopeCount % 2 === 1) {
    state.phase = 'waiting_turn';
    state.turnStartedAtMs = nowMs;
    setKittensCallout(state, {
      kind: 'noped',
      label: 'CANCELLED BY NOPE!',
      code: 'nope',
      actorId: pending.lastInterrupterId,
    });
    pushKittensLog(state, {
      actorId: pending.lastInterrupterId,
      kind: 'nope',
      callout: 'CANCELLED',
      text: `Hành động của ${actor?.displayName ?? 'người chơi'} đã bị NOPE vô hiệu hóa!`,
    });
    if (actorIdx >= 0) {
      checkStreakingKittenLoss(state, actorIdx, nowMs);
    }
    return;
  }

  if (actorIdx < 0 || !actor || !actor.alive) {
    state.phase = 'waiting_turn';
    return;
  }

  if (pending.kind === 'play_combo') {
    executeComboEffect(state, actorIdx, pending, nowMs);
    return;
  }

  executeSingleCardEffect(state, actorIdx, pending, nowMs);
}
