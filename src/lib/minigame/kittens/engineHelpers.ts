import {
  computeBombRiskPct,
  isKittensHazardCode,
  nextKittensRng,
} from '@/lib/minigame/kittens/decks';
import type {
  KittensActionLogEntry,
  KittensCalloutEvent,
  KittensCard,
  KittensCardCategory,
  KittensMatchState,
  KittensPlayerState,
  KittensStanding,
} from '@/lib/minigame/kittens/types';

const MAX_LOG_ENTRIES = 120;

const CATEGORY_SORT_ORDER: Record<KittensCardCategory, number> = {
  defense: 0,
  interrupt: 1,
  passive: 2,
  action: 3,
  cat: 4,
  hazard: 5,
};

export function cloneKittensCard(card: KittensCard): KittensCard {
  const out: KittensCard = {
    id: card.id,
    code: card.code,
    category: card.category,
  };
  if (card.faceUp !== undefined) out.faceUp = card.faceUp;
  if (card.blindHidden !== undefined) out.blindHidden = card.blindHidden;
  return out;
}

export function cloneKittensState(state: KittensMatchState): KittensMatchState {
  return {
    ...state,
    rules: { ...state.rules },
    drawPile: state.drawPile.map(cloneKittensCard),
    topCardPublic: state.topCardPublic
      ? cloneKittensCard(state.topCardPublic)
      : null,
    discardPile: state.discardPile.map(cloneKittensCard),
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map(cloneKittensCard),
    })),
    pendingAction: state.pendingAction
      ? {
          ...state.pendingAction,
          cardIds: [...state.pendingAction.cardIds],
          nopeChainActorIds: [...state.pendingAction.nopeChainActorIds],
          passedActorIds: [...state.pendingAction.passedActorIds],
        }
      : null,
    pendingBombCard: state.pendingBombCard
      ? cloneKittensCard(state.pendingBombCard)
      : null,
    pendingBuryCard: state.pendingBuryCard
      ? cloneKittensCard(state.pendingBuryCard)
      : null,
    privatePeekCards: state.privatePeekCards.map(cloneKittensCard),
    standings: state.standings.map((s) => ({ ...s })),
    lastEmote: state.lastEmote ? { ...state.lastEmote } : null,
    lastCallout: state.lastCallout ? { ...state.lastCallout } : null,
    actionLog: state.actionLog.map((entry) => ({ ...entry })),
  };
}

export function getAlivePlayers(
  state: KittensMatchState,
): KittensPlayerState[] {
  return state.players.filter((p) => p.alive);
}

export function nextAliveIndex(
  state: KittensMatchState,
  fromIndex: number,
  direction: 1 | -1 = state.direction,
): number {
  const n = state.players.length;
  if (n === 0) return 0;
  let cur = fromIndex;
  for (let i = 0; i < n; i += 1) {
    cur = (cur + direction + n) % n;
    if (state.players[cur].alive) {
      return cur;
    }
  }
  return fromIndex;
}

export function syncKittensDerived(state: KittensMatchState): void {
  for (const player of state.players) {
    player.cardCount = player.hand.length;
  }
  state.drawPileCount = state.drawPile.length;
  state.discardCount = state.discardPile.length;

  let explodingCount = 0;
  for (const card of state.drawPile) {
    if (isKittensHazardCode(card.code)) {
      explodingCount += 1;
    }
  }
  state.explodingRemaining = explodingCount;

  const topCard = state.drawPile.length > 0 ? state.drawPile[0] : null;
  state.topCardPublic =
    topCard && topCard.code === 'imploding_kitten' && topCard.faceUp === true
      ? cloneKittensCard(topCard)
      : null;

  state.bombChancePct = computeBombRiskPct(
    state.drawPileCount,
    state.explodingRemaining,
    state.topCardPublic,
  );

  if (state.players[state.currentPlayerIndex]) {
    state.currentPlayerId = state.players[state.currentPlayerIndex].id;
  }
}

export function pushKittensLog(
  state: KittensMatchState,
  entry: Omit<KittensActionLogEntry, 'seq' | 'turn'>,
): void {
  const lastSeq =
    state.actionLog.length > 0
      ? state.actionLog[state.actionLog.length - 1].seq
      : 0;
  state.actionLog.push({
    seq: lastSeq + 1,
    turn: state.turnNumber,
    ...entry,
  });
  if (state.actionLog.length > MAX_LOG_ENTRIES) {
    state.actionLog.splice(0, state.actionLog.length - MAX_LOG_ENTRIES);
  }
}

export function setKittensCallout(
  state: KittensMatchState,
  callout: Omit<KittensCalloutEvent, 'seq'>,
): void {
  const nextSeq = (state.lastCallout?.seq ?? 0) + 1;
  state.lastCallout = {
    seq: nextSeq,
    ...callout,
  };
}

export function computeKittensStandings(
  state: KittensMatchState,
): KittensStanding[] {
  const ordered = [...state.players].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (!a.alive && !b.alive) {
      if (b.eliminatedOrder !== a.eliminatedOrder) {
        return b.eliminatedOrder - a.eliminatedOrder;
      }
    }
    return a.seatIndex - b.seatIndex;
  });

  return ordered.map((p, idx) => ({
    playerId: p.id,
    displayName: p.displayName,
    avatarId: p.avatarId,
    rank: idx + 1,
    survived: p.alive,
    defusesUsed: p.defusesUsed,
    nopesPlayed: p.nopesPlayed,
    combosPlayed: p.combosPlayed,
    cardsDrawn: p.cardsDrawn,
    eliminatedBy: p.eliminatedBy,
    isAi: p.isAi,
  }));
}

export function finishMatchIfOneLeft(
  state: KittensMatchState,
  nowMs: number,
): boolean {
  const alive = getAlivePlayers(state);
  if (alive.length > 1) return false;

  const winner = alive[0] ?? null;
  state.phase = 'match_over';
  state.winnerId = winner ? winner.id : null;
  state.turnsRemaining = 0;
  state.pendingAction = null;
  state.pendingActorId = null;
  state.pendingTargetId = null;
  state.pendingBombCard = null;
  state.pendingBuryCard = null;
  state.privatePeekCards = [];
  state.peekOwnerId = null;
  state.finishedAt = new Date(nowMs).toISOString();
  state.standings = computeKittensStandings(state);

  if (winner) {
    setKittensCallout(state, {
      kind: 'match_over',
      label: `${winner.displayName} WINS!`,
      actorId: winner.id,
    });
    pushKittensLog(state, {
      actorId: winner.id,
      actorName: winner.displayName,
      kind: 'match',
      callout: 'VICTORY',
      text: `${winner.displayName} là chú mèo sống sót cuối cùng!`,
    });
  }
  return true;
}

export function advanceKittensTurn(
  state: KittensMatchState,
  endAllStackedTurns: boolean,
  nowMs: number,
): void {
  if (finishMatchIfOneLeft(state, nowMs)) return;

  state.phase = 'waiting_turn';
  state.pendingAction = null;
  state.pendingActorId = null;
  state.pendingTargetId = null;
  state.turnNumber += 1;
  state.turnStartedAtMs = nowMs;

  if (!endAllStackedTurns && state.turnsRemaining > 1) {
    state.turnsRemaining -= 1;
  } else {
    state.currentPlayerIndex = nextAliveIndex(
      state,
      state.currentPlayerIndex,
      state.direction,
    );
    state.currentPlayerId = state.players[state.currentPlayerIndex].id;
    state.turnsRemaining = 1;
    state.privatePeekCards = [];
    state.peekOwnerId = null;
  }
}

export function eliminateKittensPlayer(
  state: KittensMatchState,
  playerIndex: number,
  reason: 'exploding_kitten' | 'imploding_kitten',
  lethalCard: KittensCard,
  nowMs: number,
): void {
  const player = state.players[playerIndex];
  if (!player) return;

  player.alive = false;
  player.isBlind = false;
  state.eliminationCounter += 1;
  player.eliminatedOrder = state.eliminationCounter;
  player.eliminatedBy = reason;

  // Put the lethal bomb card visibly into discardPile so conservation holds
  state.discardPile.push(cloneKittensCard(lethalCard));
  state.pendingBombCard = null;
  state.pendingBombEndsTurn = false;
  state.pendingActorId = null;
  state.pendingTargetId = null;

  const isImploding = reason === 'imploding_kitten';
  setKittensCallout(state, {
    kind: isImploding ? 'implode' : 'explode',
    label: isImploding ? 'IMPLODED!' : 'KA-BOOM!',
    code: reason,
    actorId: player.id,
  });
  pushKittensLog(state, {
    actorId: player.id,
    actorName: player.displayName,
    kind: isImploding ? 'implode' : 'explode',
    code: reason,
    callout: isImploding ? 'IMPLODED' : 'KA-BOOM',
    text: isImploding
      ? `${player.displayName} rút phải Mèo Tự Hủy ngửa bài và bị loại ngay lập tức!`
      : `${player.displayName} dính Mèo Nổ mà không có Gỡ Bom và phát nổ!`,
  });

  if (finishMatchIfOneLeft(state, nowMs)) {
    return;
  }

  if (playerIndex === state.currentPlayerIndex) {
    state.currentPlayerIndex = nextAliveIndex(
      state,
      playerIndex,
      state.direction,
    );
    state.currentPlayerId = state.players[state.currentPlayerIndex].id;
    state.turnsRemaining = 1;
    state.turnNumber += 1;
    state.turnStartedAtMs = nowMs;
  }
  state.phase = 'waiting_turn';
}

export function playerCanHoldExplodingKitten(
  player: KittensPlayerState,
): boolean {
  const hasStreaking = player.hand.some((c) => c.code === 'streaking_kitten');
  if (!hasStreaking) return false;
  const alreadyHoldingBomb = player.hand.some(
    (c) => c.code === 'exploding_kitten',
  );
  return !alreadyHoldingBomb;
}

export function resolveReceivedExplodingKitten(
  state: KittensMatchState,
  playerIndex: number,
  bombCard: KittensCard,
  endsTurn: boolean,
  nowMs: number,
): void {
  const player = state.players[playerIndex];
  if (!player || !player.alive) {
    state.discardPile.push(cloneKittensCard(bombCard));
    return;
  }

  // Chaos mode Streaking Kitten allows safely holding up to 1 Exploding Kitten
  if (playerCanHoldExplodingKitten(player)) {
    player.hand.push(cloneKittensCard(bombCard));
    if (endsTurn) {
      player.isBlind = false;
      pushKittensLog(state, {
        actorId: player.id,
        actorName: player.displayName,
        kind: 'draw',
        text: `${player.displayName} rút 1 lá bài an toàn.`,
      });
      advanceKittensTurn(state, false, nowMs);
    } else {
      state.phase = 'waiting_turn';
    }
    return;
  }

  const defuseIdx = player.hand.findIndex((c) => c.code === 'defuse');
  if (defuseIdx >= 0) {
    const [defuseCard] = player.hand.splice(defuseIdx, 1);
    state.discardPile.push(defuseCard);
    player.defusesUsed += 1;
    state.defusesUsed += 1;
    player.isBlind = false;
    state.pendingBombCard = cloneKittensCard(bombCard);
    state.pendingActorId = player.id;
    state.pendingBombEndsTurn = endsTurn;
    state.phase = 'awaiting_defuse_place';
    state.turnStartedAtMs = nowMs;

    setKittensCallout(state, {
      kind: 'defuse',
      label: 'DEFUSED!',
      code: 'defuse',
      actorId: player.id,
    });
    pushKittensLog(state, {
      actorId: player.id,
      actorName: player.displayName,
      kind: 'defuse',
      code: 'defuse',
      callout: 'DEFUSED',
      text: `${player.displayName} dùng Gỡ Bom hóa giải Mèo Nổ và đang bí mật giấu lại quả bom!`,
    });
    return;
  }

  eliminateKittensPlayer(
    state,
    playerIndex,
    'exploding_kitten',
    bombCard,
    nowMs,
  );
}

export function resolveDrawnCard(
  state: KittensMatchState,
  playerIndex: number,
  card: KittensCard,
  fromBottom: boolean,
  nowMs: number,
): void {
  const player = state.players[playerIndex];
  if (!player) return;

  player.cardsDrawn += 1;

  if (card.code === 'exploding_kitten') {
    resolveReceivedExplodingKitten(state, playerIndex, card, true, nowMs);
    return;
  }

  if (card.code === 'imploding_kitten') {
    if (card.faceUp) {
      eliminateKittensPlayer(
        state,
        playerIndex,
        'imploding_kitten',
        card,
        nowMs,
      );
      return;
    }
    const flipped: KittensCard = { ...cloneKittensCard(card), faceUp: true };
    player.isBlind = false;
    state.pendingBombCard = flipped;
    state.pendingActorId = player.id;
    state.pendingBombEndsTurn = true;
    state.phase = 'awaiting_imploding_place';
    state.turnStartedAtMs = nowMs;

    setKittensCallout(state, {
      kind: 'imploding_flip',
      label: 'IMPLODING ARMED!',
      code: 'imploding_kitten',
      actorId: player.id,
    });
    pushKittensLog(state, {
      actorId: player.id,
      actorName: player.displayName,
      kind: 'implode',
      code: 'imploding_kitten',
      callout: 'ARMED',
      text: `${player.displayName} rút Mèo Tự Hủy úp! Lá bài lật ngửa và sắp được nhét lại chồng rút.`,
    });
    return;
  }

  player.hand.push(cloneKittensCard(card));
  player.isBlind = false;
  pushKittensLog(state, {
    actorId: player.id,
    actorName: player.displayName,
    kind: 'draw',
    text: fromBottom
      ? `${player.displayName} rút đáy 1 lá bài an toàn.`
      : `${player.displayName} rút 1 lá bài an toàn.`,
  });
  advanceKittensTurn(state, false, nowMs);
}

/**
 * Checks whether a player who lost their Streaking Kitten is now holding an
 * unprotected Exploding Kitten. If so, triggers immediate Defuse or Explosion!
 */
export function checkStreakingKittenLoss(
  state: KittensMatchState,
  playerIndex: number,
  nowMs: number,
): boolean {
  const player = state.players[playerIndex];
  if (!player || !player.alive) return false;
  const hasStreaking = player.hand.some((c) => c.code === 'streaking_kitten');
  if (hasStreaking) return false;
  const bombIdx = player.hand.findIndex((c) => c.code === 'exploding_kitten');
  if (bombIdx < 0) return false;

  const [bombCard] = player.hand.splice(bombIdx, 1);
  resolveReceivedExplodingKitten(state, playerIndex, bombCard, false, nowMs);
  return true;
}

export function resolveInsertIndex(
  drawPileLen: number,
  requested: number | undefined,
  rngState: number,
): { index: number; rngState: number } {
  if (requested === undefined || requested < 0) {
    const step = nextKittensRng(rngState);
    const idx = Math.floor(step.value * (drawPileLen + 1));
    return { index: idx, rngState: step.rngState };
  }
  const clamped = Math.max(0, Math.min(drawPileLen, Math.floor(requested)));
  return { index: clamped, rngState };
}

export function getEligibleNopeResponders(
  state: KittensMatchState,
): KittensPlayerState[] {
  const pending = state.pendingAction;
  if (!pending) return [];
  return state.players.filter(
    (p) => p.alive && p.id !== pending.lastInterrupterId,
  );
}

export function sortKittensHand(hand: readonly KittensCard[]): KittensCard[] {
  return [...hand].sort((a, b) => {
    const catDiff =
      (CATEGORY_SORT_ORDER[a.category] ?? 9) -
      (CATEGORY_SORT_ORDER[b.category] ?? 9);
    if (catDiff !== 0) return catDiff;
    if (a.code !== b.code) return a.code.localeCompare(b.code);
    return a.id.localeCompare(b.id);
  });
}

/**
 * Strict Zero-Leak projection for a specific viewer:
 * - drawPile is ALWAYS empty ([]).
 * - Other players' hands are ALWAYS empty ([]).
 * - Viewer's own hand is masked as code='blind' (blindHidden=true) when afflicted by Curse of the Cat Butt.
 * - privatePeekCards populated ONLY when peekOwnerId === viewerActorId.
 * - pendingBuryCard populated ONLY when pendingActorId === viewerActorId.
 * - topCardPublic populated ONLY when top card is a face-up Imploding Kitten.
 * - seed & rngState zeroed so nobody can predict future draw order.
 */
export function projectKittensStateForViewer(
  state: KittensMatchState,
  viewerActorId: string | null,
): KittensMatchState {
  const copy = cloneKittensState(state);
  syncKittensDerived(copy);

  copy.seed = 0;
  copy.rngState = 0;
  copy.drawPile = [];

  copy.players = copy.players.map((p) => {
    if (viewerActorId && p.id === viewerActorId) {
      const hand = p.isBlind
        ? p.hand.map((c) => ({
            id: c.id,
            code: 'blind' as const,
            category: 'action' as const,
            blindHidden: true,
          }))
        : p.hand;
      return {
        ...p,
        hand,
        cardCount: p.hand.length,
      };
    }
    return {
      ...p,
      hand: [],
      cardCount: p.hand.length,
    };
  });

  if (!viewerActorId || copy.peekOwnerId !== viewerActorId) {
    copy.privatePeekCards = [];
  }

  if (!viewerActorId || copy.pendingActorId !== viewerActorId) {
    copy.pendingBuryCard = null;
  }

  return copy;
}

export interface KittensConservationReport {
  valid: boolean;
  expectedTotal: number;
  actualTotal: number;
  drawPileCount: number;
  discardCount: number;
  handsCount: number;
  pendingHeldCount: number;
  duplicateIds: string[];
  mismatchNotes: string[];
}

export function verifyKittensConservation(
  state: KittensMatchState,
): KittensConservationReport {
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  const mismatchNotes: string[] = [];

  const track = (card: KittensCard) => {
    if (seen.has(card.id)) {
      duplicateIds.push(card.id);
    } else {
      seen.add(card.id);
    }
  };

  for (const c of state.drawPile) track(c);
  for (const c of state.discardPile) track(c);

  let handsCount = 0;
  for (const p of state.players) {
    handsCount += p.hand.length;
    if (p.cardCount !== p.hand.length) {
      mismatchNotes.push(
        `Player ${p.id} cardCount=${p.cardCount} != hand.length=${p.hand.length}`,
      );
    }
    for (const c of p.hand) track(c);
  }

  let pendingHeldCount = 0;
  if (state.pendingBombCard) {
    pendingHeldCount += 1;
    track(state.pendingBombCard);
  }
  if (state.pendingBuryCard) {
    pendingHeldCount += 1;
    track(state.pendingBuryCard);
  }

  if (state.drawPileCount !== state.drawPile.length) {
    mismatchNotes.push(
      `drawPileCount=${state.drawPileCount} != drawPile.length=${state.drawPile.length}`,
    );
  }
  if (state.discardCount !== state.discardPile.length) {
    mismatchNotes.push(
      `discardCount=${state.discardCount} != discardPile.length=${state.discardPile.length}`,
    );
  }

  const actualTotal =
    state.drawPile.length +
    state.discardPile.length +
    handsCount +
    pendingHeldCount;

  const valid =
    actualTotal === state.totalDeckSize &&
    duplicateIds.length === 0 &&
    mismatchNotes.length === 0;

  return {
    valid,
    expectedTotal: state.totalDeckSize,
    actualTotal,
    drawPileCount: state.drawPile.length,
    discardCount: state.discardPile.length,
    handsCount,
    pendingHeldCount,
    duplicateIds,
    mismatchNotes,
  };
}
