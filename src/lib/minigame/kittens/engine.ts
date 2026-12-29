import {
  buildKittensHazardCards,
  buildKittensSafeBaseDeck,
  getDefaultKittensRules,
  getDefaultKittensThemeForMode,
  getExtraDefuseCount,
  getKittensCardSpec,
  isKittensHazardCode,
  KITTENS_AVATAR_LIST,
  KITTENS_BOT_NAMES,
  KITTENS_EMOTES,
  KITTENS_INITIAL_SAFE_HAND,
  makeKittensCard,
  shuffleKittensCards,
} from '@/lib/minigame/kittens/decks';
import {
  executePendingAction,
  handlePassNope,
  handlePlayCard,
  handlePlayCombo,
  handlePlayNope,
} from '@/lib/minigame/kittens/engineActions';
import {
  advanceKittensTurn,
  checkStreakingKittenLoss,
  cloneKittensCard,
  cloneKittensState,
  getAlivePlayers,
  getEligibleNopeResponders,
  projectKittensStateForViewer,
  pushKittensLog,
  resolveDrawnCard,
  resolveInsertIndex,
  resolveReceivedExplodingKitten,
  setKittensCallout,
  sortKittensHand,
  syncKittensDerived,
  verifyKittensConservation,
} from '@/lib/minigame/kittens/engineHelpers';
import type {
  KittensActionPayload,
  KittensActionResult,
  KittensAvatarId,
  KittensCard,
  KittensLocalLaunchConfig,
  KittensMatchState,
  KittensPlayerState,
} from '@/lib/minigame/kittens/types';

export {
  getAlivePlayers,
  getEligibleNopeResponders,
  projectKittensStateForViewer,
  sortKittensHand,
  verifyKittensConservation,
};

export interface ApplyKittensActionOptions {
  nowMs?: number;
}

export function createKittensMatch(
  config: KittensLocalLaunchConfig,
): KittensMatchState {
  const mode = config.mode;
  const rules = getDefaultKittensRules(mode, {
    turnTimeoutSec: config.turnTimeoutSec,
    nopeWindowMs: config.nopeWindowMs,
  });
  const tableTheme =
    config.tableTheme ?? getDefaultKittensThemeForMode(config.mode);
  const seed =
    (config.seed !== undefined
      ? config.seed
      : Math.floor(Date.now() % 2_147_483_647)) >>> 0;
  const playerCount = Math.max(2, Math.min(5, Math.floor(config.playerCount)));

  const botAvatars: KittensAvatarId[] = KITTENS_AVATAR_LIST.map(
    (a) => a.id,
  ).filter((id) => id !== config.avatarId);

  const players: KittensPlayerState[] = [
    {
      id: 'p1',
      seatIndex: 0,
      playerType: 'guest',
      playerId: 'local_human',
      displayName: config.playerName.trim() || 'Người chơi',
      avatarId: config.avatarId,
      isAi: false,
      hand: [],
      cardCount: 0,
      alive: true,
      isBlind: false,
      eliminatedOrder: 0,
      eliminatedBy: null,
      defusesUsed: 0,
      nopesPlayed: 0,
      combosPlayed: 0,
      cardsDrawn: 0,
      connected: true,
      ready: true,
      isHost: true,
    },
  ];

  for (let i = 1; i < playerCount; i += 1) {
    players.push({
      id: `bot_${i}`,
      seatIndex: i,
      playerType: 'bot',
      playerId: null,
      displayName: KITTENS_BOT_NAMES[(i - 1) % KITTENS_BOT_NAMES.length],
      avatarId: botAvatars[(i - 1) % botAvatars.length],
      isAi: true,
      aiDifficulty: config.aiDifficulty,
      hand: [],
      cardCount: 0,
      alive: true,
      isBlind: false,
      eliminatedOrder: 0,
      eliminatedBy: null,
      defusesUsed: 0,
      nopesPlayed: 0,
      combosPlayed: 0,
      cardsDrawn: 0,
      connected: true,
      ready: true,
      isHost: false,
    });
  }

  // 1. Build & shuffle safe base deck (non-hazard, non-defuse)
  const safeBase = buildKittensSafeBaseDeck(mode);
  const firstShuffle = shuffleKittensCards(safeBase, seed || 1337);
  const safePool = firstShuffle.cards;
  let rngState = firstShuffle.rngState;

  // 2. Deal 7 safe cards + 1 Defuse = 8 starting cards per player
  let defuseCopy = 1;
  for (const player of players) {
    for (let k = 0; k < KITTENS_INITIAL_SAFE_HAND; k += 1) {
      const drawn = safePool.shift();
      if (drawn) player.hand.push(drawn);
    }
    player.hand.push(makeKittensCard('defuse', defuseCopy));
    defuseCopy += 1;
    player.cardCount = player.hand.length;
  }

  // 3. Add remaining extra Defuse cards + Hazards into drawPile and shuffle
  const extraDefuses = getExtraDefuseCount(playerCount);
  const remainingDeck: KittensCard[] = [...safePool];
  for (let i = 0; i < extraDefuses; i += 1) {
    remainingDeck.push(makeKittensCard('defuse', defuseCopy));
    defuseCopy += 1;
  }
  const hazards = buildKittensHazardCards(mode, playerCount);
  remainingDeck.push(...hazards);

  const finalShuffle = shuffleKittensCards(remainingDeck, rngState);
  rngState = finalShuffle.rngState;
  const drawPile = finalShuffle.cards;

  const totalDeckSize =
    drawPile.length + players.reduce((sum, p) => sum + p.hand.length, 0);

  const nowMs = Date.now();
  const state: KittensMatchState = {
    matchId: `kittens_${seed}_${playerCount}`,
    mode,
    rules,
    tableTheme,
    totalDeckSize,
    seed,
    rngState,
    phase: 'waiting_turn',
    turnNumber: 1,
    turnsRemaining: 1,
    direction: 1,
    currentPlayerIndex: 0,
    currentPlayerId: players[0].id,
    drawPile,
    drawPileCount: drawPile.length,
    explodingRemaining: 0,
    bombChancePct: 0,
    topCardPublic: null,
    discardPile: [],
    discardCount: 0,
    players,
    pendingAction: null,
    pendingActorId: null,
    pendingTargetId: null,
    pendingBombCard: null,
    pendingBombEndsTurn: false,
    pendingBuryCard: null,
    peekOwnerId: null,
    privatePeekCards: [],
    nopesPlayed: 0,
    defusesUsed: 0,
    eliminationCounter: 0,
    winnerId: null,
    standings: [],
    lastEmote: null,
    lastCallout: null,
    actionLog: [],
    turnStartedAtMs: nowMs,
    startedAt: new Date(nowMs).toISOString(),
    finishedAt: null,
  };

  pushKittensLog(state, {
    kind: 'system',
    text: `Trận Mèo Nổ (${mode.toUpperCase()}) bắt đầu với ${playerCount} người chơi và ${totalDeckSize} lá bài!`,
  });
  syncKittensDerived(state);
  return state;
}

export function getPlayableSingleCardIds(
  state: KittensMatchState,
  actorId: string,
): string[] {
  if (state.phase !== 'waiting_turn' || state.currentPlayerId !== actorId) {
    return [];
  }
  const actor = state.players.find((p) => p.id === actorId);
  if (!actor || !actor.alive) return [];
  if (actor.isBlind) {
    return actor.hand.map((c) => c.id);
  }
  const hasAliveOpponent = state.players.some(
    (p) => p.alive && p.id !== actor.id,
  );
  const hasOpponentWithCards = state.players.some(
    (p) => p.alive && p.id !== actor.id && p.cardCount > 0,
  );
  return actor.hand
    .filter((c) => {
      const spec = getKittensCardSpec(c.code);
      if (!spec.isPlayableSingle) return false;
      if (c.code === 'favor') return hasOpponentWithCards;
      if (spec.requiresTarget) return hasAliveOpponent;
      return true;
    })
    .map((c) => c.id);
}

export function canActorPlayNope(
  state: KittensMatchState,
  actorId: string,
): boolean {
  if (state.phase !== 'nope_window' || !state.pendingAction) return false;
  if (state.pendingAction.lastInterrupterId === actorId) return false;
  const actor = state.players.find((p) => p.id === actorId);
  if (!actor || !actor.alive) return false;
  return actor.hand.some((c) => c.code === 'nope');
}

export function canActorPassNope(
  state: KittensMatchState,
  actorId: string,
): boolean {
  if (state.phase !== 'nope_window' || !state.pendingAction) return false;
  if (state.pendingAction.lastInterrupterId === actorId) return false;
  const actor = state.players.find((p) => p.id === actorId);
  if (!actor || !actor.alive) return false;
  return !state.pendingAction.passedActorIds.includes(actorId);
}

export function getValidTargetPlayers(
  state: KittensMatchState,
  actorId: string,
  requireNonEmptyHand = false,
): KittensPlayerState[] {
  return state.players.filter(
    (p) =>
      p.alive && p.id !== actorId && (!requireNonEmptyHand || p.cardCount > 0),
  );
}

export function getPickableDiscardCards(
  state: KittensMatchState,
): KittensCard[] {
  return state.discardPile.filter((c) => !isKittensHazardCode(c.code));
}

export function applyKittensAction(
  prevState: KittensMatchState,
  actorId: string,
  payload: KittensActionPayload,
  options?: ApplyKittensActionOptions,
): KittensActionResult {
  const nowMs = options?.nowMs ?? Date.now();
  const state = cloneKittensState(prevState);
  const actorIdx = state.players.findIndex((p) => p.id === actorId);
  const actor = state.players[actorIdx];

  if (!actor) {
    return { ok: false, state: prevState, error: 'Unknown player actorId' };
  }

  // Cosmetic emote works in any phase
  if (payload.action === 'send_emote') {
    const emoteId = payload.emoteId;
    if (!emoteId || !KITTENS_EMOTES[emoteId]) {
      return { ok: false, state: prevState, error: 'Invalid emoteId' };
    }
    const nextSeq = (state.lastEmote?.seq ?? 0) + 1;
    state.lastEmote = {
      seq: nextSeq,
      playerId: actor.id,
      displayName: actor.displayName,
      emoteId,
      timestampMs: nowMs,
    };
    return { ok: true, state };
  }

  if (payload.action === 'dismiss_peek') {
    if (state.peekOwnerId === actor.id && state.phase === 'waiting_turn') {
      state.privatePeekCards = [];
      state.peekOwnerId = null;
    }
    syncKittensDerived(state);
    return { ok: true, state };
  }

  if (state.phase === 'match_over') {
    return { ok: false, state: prevState, error: 'Match is already over' };
  }

  switch (payload.action) {
    case 'play_card': {
      const res = handlePlayCard(state, actorIdx, payload, nowMs);
      if (!res.ok) return { ok: false, state: prevState, error: res.error };
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'play_combo': {
      const res = handlePlayCombo(state, actorIdx, payload, nowMs);
      if (!res.ok) return { ok: false, state: prevState, error: res.error };
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'play_nope': {
      const res = handlePlayNope(state, actorIdx, payload, nowMs);
      if (!res.ok) return { ok: false, state: prevState, error: res.error };
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'pass_nope': {
      const res = handlePassNope(state, actorIdx, nowMs);
      if (!res.ok) return { ok: false, state: prevState, error: res.error };
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'resolve_nope': {
      if (state.phase !== 'nope_window' || !state.pendingAction) {
        return { ok: false, state: prevState, error: 'No active Nope window' };
      }
      executePendingAction(state, nowMs);
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'draw_card': {
      if (state.phase !== 'waiting_turn') {
        return {
          ok: false,
          state: prevState,
          error: 'Cannot draw card in current phase',
        };
      }
      if (actorIdx !== state.currentPlayerIndex || !actor.alive) {
        return { ok: false, state: prevState, error: 'It is not your turn' };
      }
      if (state.peekOwnerId === actor.id) {
        state.privatePeekCards = [];
        state.peekOwnerId = null;
      }
      const topCard = state.drawPile.shift();
      if (!topCard) {
        advanceKittensTurn(state, false, nowMs);
        syncKittensDerived(state);
        return { ok: true, state };
      }
      resolveDrawnCard(state, actorIdx, topCard, false, nowMs);
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'give_favor_card': {
      if (state.phase !== 'awaiting_favor_give') {
        return {
          ok: false,
          state: prevState,
          error: 'Not awaiting a Favor card',
        };
      }
      if (actor.id !== state.pendingTargetId) {
        return {
          ok: false,
          state: prevState,
          error: 'Only the Favor target can give a card',
        };
      }
      const cardIdx = actor.hand.findIndex((c) => c.id === payload.cardId);
      if (cardIdx < 0) {
        return { ok: false, state: prevState, error: 'Card not found in hand' };
      }
      const recipientIdx = state.players.findIndex(
        (p) => p.id === state.pendingActorId,
      );
      if (recipientIdx < 0) {
        return {
          ok: false,
          state: prevState,
          error: 'Favor recipient missing',
        };
      }
      const recipient = state.players[recipientIdx];
      const [given] = actor.hand.splice(cardIdx, 1);

      state.pendingActorId = null;
      state.pendingTargetId = null;
      state.phase = 'waiting_turn';

      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'favor',
        code: 'favor',
        text: `${actor.displayName} đã giao 1 lá bài cho ${recipient.displayName}.`,
      });

      if (given.code === 'exploding_kitten') {
        resolveReceivedExplodingKitten(
          state,
          recipientIdx,
          given,
          false,
          nowMs,
        );
      } else {
        recipient.hand.push(given);
        checkStreakingKittenLoss(state, actorIdx, nowMs);
      }

      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'place_bomb': {
      if (state.phase !== 'awaiting_defuse_place' || !state.pendingBombCard) {
        return {
          ok: false,
          state: prevState,
          error: 'Not awaiting Defuse bomb placement',
        };
      }
      if (actor.id !== state.pendingActorId) {
        return {
          ok: false,
          state: prevState,
          error: 'Only the defusing player can place the bomb',
        };
      }
      const pos = resolveInsertIndex(
        state.drawPile.length,
        payload.insertIndex,
        state.rngState,
      );
      state.rngState = pos.rngState;
      state.drawPile.splice(
        pos.index,
        0,
        cloneKittensCard(state.pendingBombCard),
      );
      const endsTurn = state.pendingBombEndsTurn;
      state.pendingBombCard = null;
      state.pendingBombEndsTurn = false;
      state.pendingActorId = null;
      state.privatePeekCards = [];
      state.peekOwnerId = null;

      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'defuse',
        code: 'defuse',
        text: `${actor.displayName} đã bí mật nhét lại Mèo Nổ vào chồng rút!`,
      });

      if (endsTurn) {
        advanceKittensTurn(state, false, nowMs);
      } else {
        state.phase = 'waiting_turn';
      }
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'place_imploding': {
      if (
        state.phase !== 'awaiting_imploding_place' ||
        !state.pendingBombCard
      ) {
        return {
          ok: false,
          state: prevState,
          error: 'Not awaiting Imploding Kitten placement',
        };
      }
      if (actor.id !== state.pendingActorId) {
        return {
          ok: false,
          state: prevState,
          error: 'Only the active player can place Imploding Kitten',
        };
      }
      const pos = resolveInsertIndex(
        state.drawPile.length,
        payload.insertIndex,
        state.rngState,
      );
      state.rngState = pos.rngState;
      const armed: KittensCard = {
        ...cloneKittensCard(state.pendingBombCard),
        faceUp: true,
      };
      state.drawPile.splice(pos.index, 0, armed);
      state.pendingBombCard = null;
      state.pendingBombEndsTurn = false;
      state.pendingActorId = null;
      state.privatePeekCards = [];
      state.peekOwnerId = null;

      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'implode',
        code: 'imploding_kitten',
        text: `${actor.displayName} đã đặt Mèo Tự Hủy (đang ngửa!) trở lại chồng rút!`,
      });
      advanceKittensTurn(state, false, nowMs);
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'commit_alter_future': {
      if (state.phase !== 'awaiting_alter_future') {
        return {
          ok: false,
          state: prevState,
          error: 'Not awaiting Alter the Future commit',
        };
      }
      if (actor.id !== state.pendingActorId) {
        return {
          ok: false,
          state: prevState,
          error: 'Only the caster can reorder future cards',
        };
      }
      const topCount = Math.min(3, state.drawPile.length);
      const orderedIds = payload.orderedCardIds ?? [];
      if (orderedIds.length !== topCount) {
        return {
          ok: false,
          state: prevState,
          error: `Expected ${topCount} orderedCardIds`,
        };
      }
      const topSlice = state.drawPile.slice(0, topCount);
      const byId = new Map(topSlice.map((c) => [c.id, c]));
      const seen = new Set<string>();
      const reordered: KittensCard[] = [];
      for (const id of orderedIds) {
        const card = byId.get(id);
        if (!card || seen.has(id)) {
          return {
            ok: false,
            state: prevState,
            error: 'orderedCardIds must be an exact permutation of top cards',
          };
        }
        seen.add(id);
        reordered.push(card);
      }
      for (let i = 0; i < topCount; i += 1) {
        state.drawPile[i] = reordered[i];
      }
      state.pendingActorId = null;
      state.privatePeekCards = [];
      state.peekOwnerId = null;
      state.phase = 'waiting_turn';

      setKittensCallout(state, {
        kind: 'alter_future',
        label: 'FUTURE ALTERED!',
        code: 'alter_future',
        actorId: actor.id,
      });
      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'future',
        code: 'alter_future',
        text: `${actor.displayName} đã sắp xếp lại ${topCount} lá tương lai!`,
      });
      syncKittensDerived(state);
      return { ok: true, state };
    }

    case 'place_bury': {
      if (state.phase !== 'awaiting_bury_place' || !state.pendingBuryCard) {
        return {
          ok: false,
          state: prevState,
          error: 'Not awaiting Bury placement',
        };
      }
      if (actor.id !== state.pendingActorId) {
        return {
          ok: false,
          state: prevState,
          error: 'Only the Bury caster can reinsert the card',
        };
      }
      const pos = resolveInsertIndex(
        state.drawPile.length,
        payload.insertIndex,
        state.rngState,
      );
      state.rngState = pos.rngState;
      state.drawPile.splice(
        pos.index,
        0,
        cloneKittensCard(state.pendingBuryCard),
      );
      state.pendingBuryCard = null;
      state.pendingActorId = null;
      state.privatePeekCards = [];
      state.peekOwnerId = null;
      actor.isBlind = false;

      pushKittensLog(state, {
        actorId: actor.id,
        actorName: actor.displayName,
        kind: 'future',
        code: 'bury',
        text: `${actor.displayName} đã chôn lá bài trở lại chồng rút và kết thúc lượt.`,
      });
      advanceKittensTurn(state, false, nowMs);
      syncKittensDerived(state);
      return { ok: true, state };
    }

    default:
      return { ok: false, state: prevState, error: 'Unsupported action type' };
  }
}
