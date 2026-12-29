import {
  detectValidCombo,
  isKittensCatCode,
  isKittensHazardCode,
  nextKittensRng,
} from '@/lib/minigame/kittens/decks';
import {
  applyKittensAction,
  getEligibleNopeResponders,
  getPickableDiscardCards,
} from '@/lib/minigame/kittens/engine';
import type {
  KittensActionPayload,
  KittensCard,
  KittensCardCode,
  KittensDifficulty,
  KittensMatchState,
  KittensPlayerState,
} from '@/lib/minigame/kittens/types';

export interface KittensAiDecision {
  actorId: string;
  payload: KittensActionPayload;
}

export interface KittensAiStepResult {
  acted: boolean;
  state: KittensMatchState;
  decision: KittensAiDecision | null;
  error?: string;
}

function aiRand(state: KittensMatchState, salt: number): number {
  return nextKittensRng((state.rngState ^ (salt * 2_654_435_761)) >>> 0).value;
}

function cardKeepScore(
  card: KittensCard,
  hand: readonly KittensCard[],
): number {
  switch (card.code) {
    case 'defuse':
      return 100;
    case 'streaking_kitten':
      return 95;
    case 'nope':
      return 82;
    case 'super_skip':
      return 78;
    case 'attack':
    case 'targeted_attack':
      return 74;
    case 'alter_future':
      return 70;
    case 'skip':
    case 'reverse':
    case 'draw_bottom':
      return 64;
    case 'catomic_bomb':
      return 62;
    case 'see_future':
    case 'bury':
      return 58;
    case 'curse_cat_butt':
      return 52;
    case 'favor':
      return 48;
    case 'shuffle':
    case 'swap_top_bottom':
      return 42;
    case 'feral_cat':
      return 38;
    case 'exploding_kitten':
      return 10;
    default: {
      const sameCount = hand.filter((c) => c.code === card.code).length;
      return sameCount >= 2 ? 32 : 15;
    }
  }
}

function pickStrongestOpponent(
  state: KittensMatchState,
  actorId: string,
  requireCards: boolean,
): KittensPlayerState | null {
  const candidates = state.players.filter(
    (p) => p.alive && p.id !== actorId && (!requireCards || p.cardCount > 0),
  );
  if (candidates.length === 0) return null;
  return [...candidates].sort((a, b) => {
    if (b.cardCount !== a.cardCount) return b.cardCount - a.cardCount;
    return a.seatIndex - b.seatIndex;
  })[0];
}

function findAiComboDecision(
  state: KittensMatchState,
  ai: KittensPlayerState,
  difficulty: KittensDifficulty,
): KittensActionPayload | null {
  if (ai.isBlind) return null;
  const hand = ai.hand.filter(
    (c) => c.code !== 'blind' && !isKittensHazardCode(c.code),
  );

  // 1. Five-card combo if a high-value card (defuse / nope / attack / super_skip) is in discard
  if (difficulty !== 'easy' && hand.length >= 6) {
    const pickable = getPickableDiscardCards(state);
    const prized =
      pickable.find((c) => c.code === 'defuse') ??
      pickable.find((c) => c.code === 'super_skip') ??
      pickable.find((c) => c.code === 'nope') ??
      pickable.find((c) => c.code === 'attack');
    if (prized) {
      const nonEssential = hand.filter(
        (c) =>
          c.code !== 'defuse' &&
          c.code !== 'streaking_kitten' &&
          c.code !== 'nope',
      );
      const uniqueByCode = new Map<string, KittensCard>();
      for (const c of nonEssential) {
        if (!uniqueByCode.has(c.code)) uniqueByCode.set(c.code, c);
      }
      if (uniqueByCode.size >= 5) {
        const chosen = Array.from(uniqueByCode.values()).slice(0, 5);
        if (detectValidCombo(chosen) === 'five') {
          return {
            action: 'play_combo',
            cardIds: chosen.map((c) => c.id),
            comboKind: 'five',
            discardCardId: prized.id,
          };
        }
      }
    }
  }

  const target = pickStrongestOpponent(state, ai.id, true);
  if (!target) return null;

  // 2. Triple combo using cat cards (+ feral_cat)
  const catCards = hand.filter((c) => isKittensCatCode(c.code));
  const ferals = catCards.filter((c) => c.code === 'feral_cat');
  const byCatCode = new Map<string, KittensCard[]>();
  for (const c of catCards) {
    if (c.code === 'feral_cat') continue;
    const list = byCatCode.get(c.code) ?? [];
    list.push(c);
    byCatCode.set(c.code, list);
  }

  for (const [, list] of Array.from(byCatCode.entries())) {
    if (list.length + ferals.length >= 3) {
      const chosen = [...list, ...ferals].slice(0, 3);
      if (detectValidCombo(chosen) === 'triple') {
        const hasDefuse = ai.hand.some((c) => c.code === 'defuse');
        const requestedCode: KittensCardCode = !hasDefuse
          ? 'defuse'
          : difficulty === 'hard'
            ? 'defuse'
            : 'nope';
        return {
          action: 'play_combo',
          cardIds: chosen.map((c) => c.id),
          comboKind: 'triple',
          targetPlayerId: target.id,
          requestedCode,
        };
      }
    }
  }

  // 3. Pair combo using cat cards (+ feral_cat)
  for (const [, list] of Array.from(byCatCode.entries())) {
    if (list.length >= 2) {
      const chosen = list.slice(0, 2);
      if (detectValidCombo(chosen) === 'pair') {
        return {
          action: 'play_combo',
          cardIds: chosen.map((c) => c.id),
          comboKind: 'pair',
          targetPlayerId: target.id,
        };
      }
    }
    if (list.length === 1 && ferals.length >= 1 && difficulty !== 'easy') {
      const chosen = [list[0], ferals[0]];
      if (detectValidCombo(chosen) === 'pair') {
        return {
          action: 'play_combo',
          cardIds: chosen.map((c) => c.id),
          comboKind: 'pair',
          targetPlayerId: target.id,
        };
      }
    }
  }

  if (ferals.length >= 2) {
    return {
      action: 'play_combo',
      cardIds: [ferals[0].id, ferals[1].id],
      comboKind: 'pair',
      targetPlayerId: target.id,
    };
  }

  return null;
}

function shouldAiNopePending(
  state: KittensMatchState,
  ai: KittensPlayerState,
  difficulty: KittensDifficulty,
): boolean {
  const pending = state.pendingAction;
  if (!pending) return false;
  if (ai.id === pending.lastInterrupterId) return false;
  if (!ai.hand.some((c) => c.code === 'nope')) return false;

  const isCurrentlyCancelled = pending.nopeCount % 2 === 1;
  const roll = aiRand(state, ai.seatIndex * 19 + pending.nopeCount * 7 + 11);

  if (isCurrentlyCancelled) {
    // Consider YUPing back if AI was the original caster of a critical play
    if (pending.actorId !== ai.id) return false;
    const important =
      pending.kind === 'play_combo' ||
      pending.cardCode === 'attack' ||
      pending.cardCode === 'targeted_attack' ||
      pending.cardCode === 'catomic_bomb' ||
      pending.cardCode === 'super_skip' ||
      pending.cardCode === 'skip';
    if (!important) return false;
    const threshold =
      difficulty === 'hard' ? 0.72 : difficulty === 'medium' ? 0.48 : 0.2;
    return roll < threshold;
  }

  // Action is currently LIVE (even nopeCount); decide whether to NOPE it
  const nextIdx =
    (state.currentPlayerIndex + state.direction + state.players.length) %
    state.players.length;
  const isNextVictim =
    pending.cardCode === 'attack' && state.players[nextIdx]?.id === ai.id;
  const isDirectTarget = pending.targetPlayerId === ai.id;
  const isCatomic = pending.cardCode === 'catomic_bomb';
  const isDangerousCombo =
    pending.kind === 'play_combo' &&
    (isDirectTarget || pending.comboKind === 'five');

  let threat = 0.05;
  if (isCatomic) threat = 0.85;
  else if (isDirectTarget && pending.cardCode === 'targeted_attack') {
    threat = 0.8;
  } else if (isNextVictim) {
    threat = state.bombChancePct >= 25 ? 0.72 : 0.45;
  } else if (isDangerousCombo) {
    threat = 0.65;
  } else if (isDirectTarget && pending.cardCode === 'curse_cat_butt') {
    threat = 0.55;
  } else if (isDirectTarget && pending.cardCode === 'favor') {
    threat = ai.cardCount <= 3 ? 0.65 : 0.3;
  }

  const diffScale =
    difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.75 : 0.35;
  return roll < threat * diffScale;
}

export function decideKittensAiAction(
  state: KittensMatchState,
  nowMs = Date.now(),
): KittensAiDecision | null {
  if (state.phase === 'match_over') return null;

  // 1. Nope window resolution
  if (state.phase === 'nope_window' && state.pendingAction) {
    const eligible = getEligibleNopeResponders(state);
    for (const responder of eligible) {
      if (!responder.isAi) continue;
      if (state.pendingAction.passedActorIds.includes(responder.id)) continue;
      const diff = responder.aiDifficulty ?? 'medium';
      if (shouldAiNopePending(state, responder, diff)) {
        const nopeCard = responder.hand.find((c) => c.code === 'nope');
        if (nopeCard) {
          return {
            actorId: responder.id,
            payload: { action: 'play_nope', cardId: nopeCard.id },
          };
        }
      }
      return {
        actorId: responder.id,
        payload: { action: 'pass_nope' },
      };
    }

    if (nowMs >= state.pendingAction.deadlineMs) {
      const resolver =
        state.players.find((p) => p.id === state.pendingAction?.actorId) ??
        state.players[state.currentPlayerIndex];
      if (resolver) {
        return {
          actorId: resolver.id,
          payload: { action: 'resolve_nope' },
        };
      }
    }
    return null;
  }

  // 2. Favor card donation
  if (state.phase === 'awaiting_favor_give' && state.pendingTargetId) {
    const target = state.players.find((p) => p.id === state.pendingTargetId);
    if (!target || !target.isAi || target.hand.length === 0) return null;
    const diff = target.aiDifficulty ?? 'medium';

    // Hard AI trap: if holding Streaking Kitten + Exploding Kitten, gift the bomb!
    if (diff === 'hard') {
      const heldBomb = target.hand.find((c) => c.code === 'exploding_kitten');
      if (heldBomb) {
        return {
          actorId: target.id,
          payload: { action: 'give_favor_card', cardId: heldBomb.id },
        };
      }
    }

    const sorted = [...target.hand].sort(
      (a, b) => cardKeepScore(a, target.hand) - cardKeepScore(b, target.hand),
    );
    return {
      actorId: target.id,
      payload: { action: 'give_favor_card', cardId: sorted[0].id },
    };
  }

  // 3. Defuse bomb secret placement
  if (state.phase === 'awaiting_defuse_place' && state.pendingActorId) {
    const actor = state.players.find((p) => p.id === state.pendingActorId);
    if (!actor || !actor.isAi) return null;
    const diff = actor.aiDifficulty ?? 'medium';
    const pileLen = state.drawPile.length;
    let insertIndex = -1;
    if (diff === 'hard') {
      if (!state.pendingBombEndsTurn) {
        insertIndex = Math.min(pileLen, 1);
      } else if (state.turnsRemaining <= 1) {
        insertIndex = 0;
      } else {
        insertIndex = Math.min(pileLen, state.turnsRemaining - 1);
      }
    } else if (diff === 'medium') {
      insertIndex =
        state.turnsRemaining <= 1 && state.pendingBombEndsTurn
          ? Math.min(pileLen, aiRand(state, 41) < 0.65 ? 0 : 1)
          : Math.min(pileLen, 2);
    }
    return {
      actorId: actor.id,
      payload: { action: 'place_bomb', insertIndex },
    };
  }

  // 4. Imploding Kitten placement
  if (state.phase === 'awaiting_imploding_place' && state.pendingActorId) {
    const actor = state.players.find((p) => p.id === state.pendingActorId);
    if (!actor || !actor.isAi) return null;
    const diff = actor.aiDifficulty ?? 'medium';
    const pileLen = state.drawPile.length;
    const insertIndex =
      diff === 'easy'
        ? -1
        : state.turnsRemaining <= 1
          ? 0
          : Math.min(pileLen, state.turnsRemaining - 1);
    return {
      actorId: actor.id,
      payload: { action: 'place_imploding', insertIndex },
    };
  }

  // 5. Alter the Future reorder
  if (state.phase === 'awaiting_alter_future' && state.pendingActorId) {
    const actor = state.players.find((p) => p.id === state.pendingActorId);
    if (!actor || !actor.isAi) return null;
    const topSlice = state.drawPile.slice(
      0,
      Math.min(3, state.drawPile.length),
    );
    const safeCards = topSlice.filter((c) => !isKittensHazardCode(c.code));
    const hazardCards = topSlice.filter((c) => isKittensHazardCode(c.code));
    // Put safe card on top so AI draws safely, followed immediately by hazards for next player
    const ordered = [...safeCards, ...hazardCards];
    return {
      actorId: actor.id,
      payload: {
        action: 'commit_alter_future',
        orderedCardIds: ordered.map((c) => c.id),
      },
    };
  }

  // 6. Bury placement
  if (state.phase === 'awaiting_bury_place' && state.pendingActorId) {
    const actor = state.players.find((p) => p.id === state.pendingActorId);
    if (!actor || !actor.isAi) return null;
    const buried = state.pendingBuryCard;
    const pileLen = state.drawPile.length;
    const isStrong =
      buried &&
      (buried.code === 'defuse' ||
        buried.code === 'nope' ||
        buried.code === 'super_skip' ||
        buried.code === 'attack');
    return {
      actorId: actor.id,
      payload: {
        action: 'place_bury',
        insertIndex: isStrong ? pileLen : Math.floor(pileLen / 2),
      },
    };
  }

  // 7. Standard waiting_turn AI decision
  if (state.phase !== 'waiting_turn') return null;
  const ai = state.players[state.currentPlayerIndex];
  if (!ai || !ai.isAi || !ai.alive) return null;
  const diff = ai.aiDifficulty ?? 'medium';

  const hasPeek =
    state.peekOwnerId === ai.id && state.privatePeekCards.length > 0;
  const knownTop = hasPeek ? state.privatePeekCards[0] : state.topCardPublic;
  const topIsKnownHazard = knownTop
    ? isKittensHazardCode(knownTop.code)
    : false;
  const topIsKnownSafe = hasPeek && knownTop && !topIsKnownHazard;

  const findCard = (code: KittensCardCode): KittensCard | undefined =>
    ai.hand.find((c) => c.code === code);

  // If blinded by Curse of the Cat Butt, prefer drawing safely to lift curse unless extreme risk
  if (ai.isBlind) {
    if (
      (state.bombChancePct >= 55 || state.topCardPublic !== null) &&
      ai.hand.length > 0 &&
      aiRand(state, 53) < 0.45
    ) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: ai.hand[0].id },
      };
    }
    return { actorId: ai.id, payload: { action: 'draw_card' } };
  }

  // If top card is KNOWN hazard (peeked or face-up Imploding Kitten), dodge immediately!
  if (topIsKnownHazard) {
    if (state.turnsRemaining >= 2) {
      const superSkip = findCard('super_skip');
      if (superSkip) {
        return {
          actorId: ai.id,
          payload: { action: 'play_card', cardId: superSkip.id },
        };
      }
    }
    const targetAtk = findCard('targeted_attack');
    const atkTarget = pickStrongestOpponent(state, ai.id, false);
    if (targetAtk && atkTarget) {
      return {
        actorId: ai.id,
        payload: {
          action: 'play_card',
          cardId: targetAtk.id,
          targetPlayerId: atkTarget.id,
        },
      };
    }
    const atk = findCard('attack');
    if (atk) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: atk.id },
      };
    }
    const skip = findCard('skip');
    if (skip) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: skip.id },
      };
    }
    const rev = findCard('reverse');
    if (rev) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: rev.id },
      };
    }
    const drawBottom = findCard('draw_bottom');
    if (drawBottom && state.drawPileCount >= 2) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: drawBottom.id },
      };
    }
    const alter = findCard('alter_future');
    if (alter && state.drawPileCount >= 2) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: alter.id },
      };
    }
    const swapTB = findCard('swap_top_bottom');
    if (swapTB && state.drawPileCount >= 2) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: swapTB.id },
      };
    }
    const shuffle = findCard('shuffle');
    if (shuffle && state.drawPileCount >= 2) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: shuffle.id },
      };
    }
  }

  // High-risk reconnaissance: peek before drawing when bomb risk is elevated
  const dangerHigh =
    state.bombChancePct >= (diff === 'hard' ? 24 : 34) ||
    state.turnsRemaining >= 2;

  if (dangerHigh && !hasPeek && !topIsKnownSafe) {
    const alter = findCard('alter_future');
    if (alter && aiRand(state, 61) < (diff === 'easy' ? 0.3 : 0.78)) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: alter.id },
      };
    }
    const see = findCard('see_future');
    if (see && aiRand(state, 67) < (diff === 'easy' ? 0.35 : 0.75)) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: see.id },
      };
    }
  }

  // Aggressive Chaos & combo plays (gated by probability to avoid looping and keep games lively)
  const playRoll = aiRand(state, state.turnNumber * 13 + ai.seatIndex * 29 + 3);

  const catomic = findCard('catomic_bomb');
  if (catomic && state.explodingRemaining > 0 && playRoll < 0.65) {
    return {
      actorId: ai.id,
      payload: { action: 'play_card', cardId: catomic.id },
    };
  }

  if (playRoll < (diff === 'hard' ? 0.45 : diff === 'medium' ? 0.3 : 0.15)) {
    const combo = findAiComboDecision(state, ai, diff);
    if (combo) {
      return { actorId: ai.id, payload: combo };
    }
  }

  if (playRoll < 0.28) {
    const favor = findCard('favor');
    const favorTarget = pickStrongestOpponent(state, ai.id, true);
    if (favor && favorTarget) {
      return {
        actorId: ai.id,
        payload: {
          action: 'play_card',
          cardId: favor.id,
          targetPlayerId: favorTarget.id,
        },
      };
    }

    const curse = findCard('curse_cat_butt');
    const curseTarget = state.players.find(
      (p) => p.alive && p.id !== ai.id && !p.isBlind,
    );
    if (curse && curseTarget) {
      return {
        actorId: ai.id,
        payload: {
          action: 'play_card',
          cardId: curse.id,
          targetPlayerId: curseTarget.id,
        },
      };
    }
  }

  // If stacked turns or high bomb risk without peek, dodge with attack/skip/bury
  if (
    !topIsKnownSafe &&
    (state.turnsRemaining >= 2 || state.bombChancePct >= 45)
  ) {
    if (state.turnsRemaining >= 2) {
      const superSkip = findCard('super_skip');
      if (superSkip) {
        return {
          actorId: ai.id,
          payload: { action: 'play_card', cardId: superSkip.id },
        };
      }
    }
    const atk = findCard('attack');
    if (atk) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: atk.id },
      };
    }
    const skip = findCard('skip');
    if (skip) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: skip.id },
      };
    }
    const bury = findCard('bury');
    if (bury && state.drawPileCount >= 2) {
      return {
        actorId: ai.id,
        payload: { action: 'play_card', cardId: bury.id },
      };
    }
  }

  // Default: draw top card to end 1 turn
  return {
    actorId: ai.id,
    payload: { action: 'draw_card' },
  };
}

export function stepKittensAiTurn(
  state: KittensMatchState,
  nowMs = Date.now(),
): KittensAiStepResult {
  const decision = decideKittensAiAction(state, nowMs);
  if (!decision) {
    return { acted: false, state, decision: null };
  }
  const res = applyKittensAction(state, decision.actorId, decision.payload, {
    nowMs,
  });
  if (!res.ok) {
    // Safe fallback to draw_card if active AI waiting_turn action somehow errored
    if (state.phase === 'waiting_turn') {
      const fallback = applyKittensAction(
        state,
        decision.actorId,
        { action: 'draw_card' },
        { nowMs },
      );
      if (fallback.ok) {
        return {
          acted: true,
          state: fallback.state,
          decision: {
            actorId: decision.actorId,
            payload: { action: 'draw_card' },
          },
        };
      }
    }
    return { acted: false, state, decision, error: res.error };
  }
  return { acted: true, state: res.state, decision };
}
