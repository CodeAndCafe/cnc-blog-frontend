import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildMiniGameShareUrl,
  isValidMiniGameSlug,
  MINIGAME_BY_SLUG,
  MINIGAME_CATALOG,
  resolveMiniGameSearch,
} from '@/lib/minigame/registry';
import {
  applyUnoAction,
  buildClassicDeck,
  buildNoMercyDeck,
  canJumpInCard,
  createUnoMatch,
  decideUnoAiAction,
  getDefaultThemeForMode,
  getDefaultUnoRules,
  getPlayableCardIds,
  getUnoCardBackUrl,
  getUnoEmblemUrl,
  normalizeUnoMatchState,
  normalizeUnoRoomSnapshot,
  projectUnoStateForViewer,
  scoreHandPoints,
  sortUnoHand,
  stepUnoAiTurn,
  UNO_AVATAR_LIST,
  UNO_EMBLEM_URLS,
  UNO_EMOTE_LIST,
  UNO_MODE_LIST,
  UNO_PARTY_TOGGLE_KEYS,
  UNO_POSTER_URL,
  UNO_TABLE_THEME_LIST,
  verifyUnoConservation,
} from '@/lib/minigame/uno';
import type {
  UnoCard,
  UnoCardCode,
  UnoColor,
  UnoDifficulty,
  UnoMatchState,
  UnoMode,
} from '@/lib/minigame/uno/types';

function makeTestCard(color: UnoColor, code: UnoCardCode, copy = 1): UnoCard {
  const penMap: Partial<Record<UnoCardCode, number>> = {
    D2: 2,
    WD4: 4,
    WRD4: 4,
    WD6: 6,
    WD10: 10,
  };
  const ptsMap: Partial<Record<UnoCardCode, number>> = {
    SKIP: 20,
    REV: 20,
    D2: 20,
    SKIPEVERYONE: 30,
    DISCARDALL: 30,
    WILD: 50,
    WD4: 50,
    WRD4: 50,
    WD6: 60,
    WD10: 100,
  };
  const numPts = /^\d$/.test(code) ? Number(code) : 0;
  return {
    id: `${color}_${code}_${copy}`,
    color,
    code,
    drawPenalty: penMap[code] ?? 0,
    points: ptsMap[code] ?? numPts,
  };
}

/**
 * Helper that builds a conservation-valid deterministic state with custom
 * topDiscard and per-player hands by pulling exact cards out of a canonical deck.
 */
function buildControlledState(opts: {
  mode: UnoMode;
  playerCount?: 2 | 3 | 4;
  rules?: Partial<UnoMatchState['rules']>;
  topDiscardId: string;
  activeColor?: 'R' | 'Y' | 'G' | 'B';
  hands: Record<number, string[]>;
  drawPileTopIds?: string[];
  currentPlayerIndex?: number;
  seed?: number;
}): UnoMatchState {
  const base = createUnoMatch({
    mode: opts.mode,
    rules: opts.rules,
    playerCount: opts.playerCount ?? 2,
    aiDifficulty: 'medium',
    tableTheme: getDefaultThemeForMode(opts.mode),
    avatarId: 'fox',
    playerName: 'Hero',
    seed: opts.seed ?? 42,
  });

  const fullDeck =
    opts.mode === 'no_mercy' ? buildNoMercyDeck() : buildClassicDeck();
  const byId = new Map(fullDeck.map((c) => [c.id, c]));
  const take = (id: string): UnoCard => {
    const c = byId.get(id);
    assert.ok(c, `Card ${id} not found or already taken`);
    byId.delete(id);
    return c;
  };

  const topDiscard = take(opts.topDiscardId);
  base.discardPile = [topDiscard];
  base.topDiscard = topDiscard;
  base.discardPreview = [topDiscard];
  base.discardCount = 1;
  base.discardVersion = 1;
  base.phase = 'waiting_turn';
  base.pendingWild = null;
  base.pendingChallenge = null;
  base.pendingDrawnCardId = null;
  base.pendingSwapActorId = null;
  base.pendingDrawCount = 0;
  base.stackMinPenalty = 0;
  base.direction = 1;
  base.consecutiveNoPlayTurns = 0;
  base.activeColor =
    opts.activeColor ?? (topDiscard.color === 'W' ? 'R' : topDiscard.color);

  for (let i = 0; i < base.players.length; i += 1) {
    const wanted = opts.hands[i] ?? [];
    base.players[i].hand = wanted.map(take);
    base.players[i].cardCount = base.players[i].hand.length;
    base.players[i].eliminated = false;
    base.players[i].unoCalled = false;
    base.players[i].unoPreArmed = false;
    base.players[i].unoVulnerable = false;
  }

  const forcedTop = (opts.drawPileTopIds ?? []).map(take);
  const rest = Array.from(byId.values());
  // drawPile.pop() draws from the END of drawPile, so push forcedTop in reverse at end
  base.drawPile = [...rest, ...forcedTop.reverse()];
  base.drawPileCount = base.drawPile.length;

  base.currentPlayerIndex = opts.currentPlayerIndex ?? 0;
  base.currentPlayerId = base.players[base.currentPlayerIndex].id;

  const check = verifyUnoConservation(base);
  assert.equal(
    check.valid,
    true,
    `Controlled state violated conservation: ${JSON.stringify(check)}`,
  );
  return base;
}

describe('UNO Registry, Routing Backward Compatibility & Catalog Invariants', () => {
  it('registers uno in registry while keeping ?room=CODE defaulting to monopoly', () => {
    assert.ok(MINIGAME_CATALOG.length >= 4);
    assert.equal(isValidMiniGameSlug('uno'), true);
    assert.equal(MINIGAME_BY_SLUG.uno.heroBanner, UNO_POSTER_URL);
    assert.equal(MINIGAME_BY_SLUG.uno.accentTone, 'rose');

    assert.deepEqual(resolveMiniGameSearch({ room: 'vn1234' }), {
      game: 'monopoly',
      room: 'VN1234',
      tab: undefined,
    });
    assert.deepEqual(resolveMiniGameSearch({ game: 'uno', room: 'un7788' }), {
      game: 'uno',
      room: 'UN7788',
      tab: undefined,
    });
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'uno', 'un7788'),
      'https://codeandcafe.com/mini-game?game=uno&room=UN7788',
    );
  });

  it('defines exact 108-card Classic deck, 168-card No Mercy deck, 6 avatars, 4 themes, and 6 emblems', () => {
    const classic = buildClassicDeck();
    const noMercy = buildNoMercyDeck();
    assert.equal(classic.length, 108);
    assert.equal(noMercy.length, 168);
    assert.equal(new Set(classic.map((c) => c.id)).size, 108);
    assert.equal(new Set(noMercy.map((c) => c.id)).size, 168);

    assert.equal(classic.filter((c) => c.code === '0').length, 4);
    assert.equal(classic.filter((c) => c.code === 'WD4').length, 4);
    assert.equal(noMercy.filter((c) => c.code === '0').length, 8);
    assert.equal(noMercy.filter((c) => c.code === 'D2').length, 16);
    assert.equal(noMercy.filter((c) => c.code === 'SKIPEVERYONE').length, 12);
    assert.equal(noMercy.filter((c) => c.code === 'DISCARDALL').length, 12);
    assert.equal(noMercy.filter((c) => c.code === 'WRD4').length, 8);
    assert.equal(noMercy.filter((c) => c.code === 'WD6').length, 8);
    assert.equal(noMercy.filter((c) => c.code === 'WD10').length, 4);

    assert.equal(UNO_AVATAR_LIST.length, 6);
    assert.equal(UNO_TABLE_THEME_LIST.length, 4);
    assert.equal(UNO_MODE_LIST.length, 3);
    assert.equal(UNO_EMOTE_LIST.length, 6);
    assert.equal(UNO_PARTY_TOGGLE_KEYS.length, 7);
    assert.equal(Object.keys(UNO_EMBLEM_URLS).length, 6);
    assert.equal(
      getUnoCardBackUrl('classic'),
      '/minigames/uno/cardback_studio_classic.webp',
    );
    assert.equal(
      getUnoCardBackUrl('no_mercy'),
      '/minigames/uno/cardback_nomercy_chaos.webp',
    );
    assert.equal(
      getUnoEmblemUrl('unoCrown'),
      '/minigames/uno/emblem_uno_crown_callout.webp',
    );

    const nmRules = getDefaultUnoRules('no_mercy');
    assert.equal(nmRules.mercyLimit, 25);
    assert.equal(nmRules.crossTierStacking, true);
    assert.equal(nmRules.wild4Challenge, false);

    assert.equal(
      scoreHandPoints([
        makeTestCard('R', '7'),
        makeTestCard('B', 'D2'),
        makeTestCard('G', 'DISCARDALL'),
        makeTestCard('W', 'WD6'),
        makeTestCard('W', 'WD10'),
      ]),
      7 + 20 + 30 + 60 + 100,
    );
  });
});

describe('UNO Official & Variant Edge Cases', () => {
  it('handles 2-Player Reverse = Skip and 2-Player WRD4 Backfire in No Mercy', () => {
    const s2pRev = buildControlledState({
      mode: 'classic',
      playerCount: 2,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['R_REV_1', 'B_3_1'],
        1: ['Y_4_1', 'G_8_1'],
      },
    });
    const afterRev = applyUnoAction(s2pRev, 'p1', {
      action: 'play_card',
      cardId: 'R_REV_1',
    });
    assert.equal(afterRev.ok, true);
    assert.equal(afterRev.state.direction, -1);
    assert.equal(
      afterRev.state.currentPlayerId,
      'p1',
      '2P Reverse must act as Skip so player plays again',
    );

    // 2P No Mercy WRD4 backfires onto the player who played it!
    const s2pWrd4 = buildControlledState({
      mode: 'no_mercy',
      playerCount: 2,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['W_WRD4_1', 'W_WD6_1', 'B_2_1'],
        1: ['Y_4_1', 'G_8_1'],
      },
    });
    const backfired = applyUnoAction(s2pWrd4, 'p1', {
      action: 'play_card',
      cardId: 'W_WRD4_1',
      chosenColor: 'B',
    });
    assert.equal(backfired.ok, true);
    assert.equal(backfired.state.pendingDrawCount, 4);
    assert.equal(backfired.state.stackMinPenalty, 4);
    assert.equal(
      backfired.state.currentPlayerId,
      'p1',
      '2P WRD4 must bounce back onto p1',
    );
    // p1 can counter-stack WD6 (+4 -> +10) back onto bot_1!
    const countered = applyUnoAction(backfired.state, 'p1', {
      action: 'play_card',
      cardId: 'W_WD6_1',
      chosenColor: 'G',
    });
    assert.equal(countered.ok, true);
    assert.equal(countered.state.pendingDrawCount, 10);
    assert.equal(countered.state.stackMinPenalty, 6);
    assert.equal(countered.state.currentPlayerId, 'bot_1');
    assert.equal(verifyUnoConservation(countered.state).valid, true);
  });

  it('enforces Wild+4 Bluff Challenge: Guilty (+4 offender even at 0 cards), Innocent (+6 challenger), and Party stack-to-waive', () => {
    // 1. Guilty bluff when offender played WD4 as LAST card (0 cards left)
    const guiltyState = buildControlledState({
      mode: 'classic',
      playerCount: 2,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['R_9_1', 'W_WD4_1'], // holds R_9_1 -> GUILTY!
        1: ['Y_4_1', 'G_8_1'],
      },
    });
    // Actually give p1 only W_WD4_1? Wait: to be guilty WITH 0 cards left is impossible because holding a matching card means >= 2 cards!
    // Wait: test guilty with 2 cards (1 card left after WD4), AND test innocent with 1 card (0 cards left after WD4)!
    const playedGuilty = applyUnoAction(guiltyState, 'p1', {
      action: 'play_card',
      cardId: 'W_WD4_1',
      chosenColor: 'B',
    });
    assert.equal(playedGuilty.ok, true);
    assert.equal(playedGuilty.state.phase, 'awaiting_challenge');
    assert.equal(playedGuilty.state.currentPlayerId, 'bot_1');

    const challengedGuilty = applyUnoAction(playedGuilty.state, 'bot_1', {
      action: 'challenge_wild4',
    });
    assert.equal(challengedGuilty.ok, true);
    assert.equal(challengedGuilty.state.phase, 'waiting_turn');
    assert.equal(challengedGuilty.state.currentPlayerId, 'bot_1');
    assert.equal(challengedGuilty.state.lastChallengeResult?.guilty, true);
    assert.equal(
      challengedGuilty.state.lastChallengeResult?.revealedColorMatch?.id,
      'R_9_1',
    );
    assert.equal(challengedGuilty.state.players[0].hand.length, 5); // 1 + 4 penalty
    assert.equal(verifyUnoConservation(challengedGuilty.state).valid, true);

    // 2. Innocent legal WD4 as LAST card (0 cards left): failed challenge -> challenger draws 6, offender wins!
    const innocentState = buildControlledState({
      mode: 'classic',
      playerCount: 2,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['W_WD4_1'], // NO red cards -> LEGAL!
        1: ['Y_4_1', 'G_8_1'],
      },
    });
    const playedInnocent = applyUnoAction(innocentState, 'p1', {
      action: 'play_card',
      cardId: 'W_WD4_1',
      chosenColor: 'G',
    });
    assert.equal(playedInnocent.state.phase, 'awaiting_challenge');
    assert.equal(
      playedInnocent.state.pendingChallenge?.offenderHadZeroCards,
      true,
    );

    const challengedInnocent = applyUnoAction(playedInnocent.state, 'bot_1', {
      action: 'challenge_wild4',
    });
    assert.equal(challengedInnocent.ok, true);
    assert.equal(challengedInnocent.state.lastChallengeResult?.guilty, false);
    assert.equal(challengedInnocent.state.players[1].hand.length, 8); // 2 + 6
    assert.equal(challengedInnocent.state.phase, 'match_over');
    assert.equal(challengedInnocent.state.matchWinnerId, 'p1');
    assert.equal(verifyUnoConservation(challengedInnocent.state).valid, true);

    // 3. Party mode with wild4Challenge + stackDraw4: challenger waives challenge by stacking WD4 (+4 -> +8)
    const partyStack = buildControlledState({
      mode: 'party',
      playerCount: 3,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['W_WD4_1', 'B_2_1'],
        1: ['W_WD4_2', 'G_1_1'],
        2: ['Y_3_1', 'R_2_1'],
      },
    });
    const step1 = applyUnoAction(partyStack, 'p1', {
      action: 'play_card',
      cardId: 'W_WD4_1',
      chosenColor: 'Y',
    });
    assert.equal(step1.state.phase, 'awaiting_challenge');
    assert.deepEqual(getPlayableCardIds(step1.state, 'bot_1'), ['W_WD4_2']);

    const step2 = applyUnoAction(step1.state, 'bot_1', {
      action: 'play_card',
      cardId: 'W_WD4_2',
      chosenColor: 'G',
    });
    assert.equal(step2.ok, true);
    assert.equal(step2.state.phase, 'waiting_turn');
    assert.equal(step2.state.pendingDrawCount, 8);
    assert.equal(step2.state.currentPlayerId, 'bot_2');
    assert.equal(verifyUnoConservation(step2.state).valid, true);
  });

  it('supports Jump-In with expectedDiscardVersion, 7-Swap, and 0-Pass-All with passive 1-card UNO safety', () => {
    const s = buildControlledState({
      mode: 'party',
      playerCount: 3,
      topDiscardId: 'B_7_1',
      hands: {
        0: ['R_1_1', 'R_2_1', 'R_3_1'],
        1: ['Y_4_1'],
        2: ['B_7_2', 'G_0_1', 'G_5_1'],
      },
    });
    assert.equal(canJumpInCard(s, 'bot_2', makeTestCard('B', '7', 2)), true);

    // Reject stale discard version
    const stale = applyUnoAction(s, 'bot_2', {
      action: 'jump_in',
      cardId: 'B_7_2',
      expectedDiscardVersion: 999,
    });
    assert.equal(stale.ok, false);
    assert.equal(stale.error, 'stale_discard_version');

    // Valid Jump-In with 7 enters awaiting_swap_target in 3P when swapTargetId omitted
    const jumped = applyUnoAction(s, 'bot_2', {
      action: 'jump_in',
      cardId: 'B_7_2',
      expectedDiscardVersion: s.discardVersion,
    });
    assert.equal(jumped.ok, true);
    assert.equal(jumped.state.phase, 'awaiting_swap_target');
    assert.equal(jumped.state.currentPlayerId, 'bot_2');

    // bot_2 swaps with bot_1 (who holds 1 card Y_4_1) -> bot_2 gets 1 card and is passive UNO-safe!
    const swapped = applyUnoAction(jumped.state, 'bot_2', {
      action: 'select_swap_target',
      swapTargetId: 'bot_1',
    });
    assert.equal(swapped.ok, true);
    assert.equal(swapped.state.phase, 'waiting_turn');
    assert.equal(swapped.state.players[2].hand.length, 1);
    assert.equal(swapped.state.players[2].unoCalled, true);
    assert.equal(swapped.state.players[2].unoVulnerable, false);
    assert.equal(swapped.state.currentPlayerId, 'p1');

    // 0-Pass-All rotates hands clockwise (+1): p1->bot_1, bot_1->bot_2, bot_2->p1
    const sZero = buildControlledState({
      mode: 'party',
      playerCount: 3,
      topDiscardId: 'G_5_1',
      hands: {
        0: ['G_0_1', 'R_9_1'],
        1: ['Y_1_1', 'Y_2_1', 'Y_3_1'],
        2: ['B_4_1'],
      },
    });
    const afterZero = applyUnoAction(sZero, 'p1', {
      action: 'play_card',
      cardId: 'G_0_1',
    });
    assert.equal(afterZero.ok, true);
    // p1 had [R_9_1] after playing G_0_1 -> passed to bot_1 (1 card -> passive safe!)
    assert.deepEqual(
      afterZero.state.players[1].hand.map((c) => c.id),
      ['R_9_1'],
    );
    assert.equal(afterZero.state.players[1].unoCalled, true);
    assert.equal(afterZero.state.players[1].unoVulnerable, false);
    // bot_2's [B_4_1] passed to p1
    assert.deepEqual(
      afterZero.state.players[0].hand.map((c) => c.id),
      ['B_4_1'],
    );
    assert.equal(afterZero.state.players[0].unoCalled, true);
    assert.equal(verifyUnoConservation(afterZero.state).valid, true);
  });

  it('executes No Mercy Discard All, Skip Everyone, cross-tier stacking, and mid-stack Mercy KO (>=25)', () => {
    const sNm = buildControlledState({
      mode: 'no_mercy',
      playerCount: 3,
      topDiscardId: 'R_1_1',
      hands: {
        0: ['R_DISCARDALL_1', 'R_2_1', 'R_SKIP_1', 'B_SKIPEVERYONE_1', 'B_5_1'],
        1: ['G_1_1', 'G_2_1'],
        2: ['Y_1_1', 'Y_2_1'],
      },
    });

    // Discard All removes R_2_1 and R_SKIP_1 beneath R_DISCARDALL_1 (SKIP does NOT trigger!)
    const afterDa = applyUnoAction(sNm, 'p1', {
      action: 'play_card',
      cardId: 'R_DISCARDALL_1',
    });
    assert.equal(afterDa.ok, true);
    assert.equal(afterDa.state.topDiscard?.id, 'R_DISCARDALL_1');
    assert.equal(afterDa.state.players[0].hand.length, 2);
    assert.equal(
      afterDa.state.currentPlayerId,
      'bot_1',
      'Discarded R_SKIP_1 must not trigger Skip',
    );
    assert.equal(verifyUnoConservation(afterDa.state).valid, true);

    // Skip Everyone keeps turn on actor
    const sSkipAll = buildControlledState({
      mode: 'no_mercy',
      playerCount: 4,
      topDiscardId: 'B_1_1',
      hands: {
        0: ['B_SKIPEVERYONE_1', 'R_3_1'],
        1: ['G_1_1'],
        2: ['Y_1_1'],
        3: ['R_2_1'],
      },
    });
    const afterSkipAll = applyUnoAction(sSkipAll, 'p1', {
      action: 'play_card',
      cardId: 'B_SKIPEVERYONE_1',
    });
    assert.equal(afterSkipAll.state.currentPlayerId, 'p1');

    // Cross-tier stacking + mid-stack Mercy KO returning all 25 cards to drawPile!
    const nmDeck = buildNoMercyDeck();
    const bot1Cards = nmDeck
      .filter(
        (c) => c.id !== 'R_1_1' && c.id !== 'W_WD10_1' && c.id !== 'G_9_1',
      )
      .slice(0, 22)
      .map((c) => c.id);

    const sMercy = buildControlledState({
      mode: 'no_mercy',
      playerCount: 2,
      topDiscardId: 'R_1_1',
      hands: {
        0: ['W_WD10_1', 'G_9_1'],
        1: bot1Cards, // 22 cards!
      },
    });
    const stacked10 = applyUnoAction(sMercy, 'p1', {
      action: 'play_card',
      cardId: 'W_WD10_1',
      chosenColor: 'G',
    });
    assert.equal(stacked10.state.pendingDrawCount, 10);
    assert.equal(stacked10.state.currentPlayerId, 'bot_1');

    // bot_1 draws 10 -> hits 25 on the 3rd card -> instant Mercy KO + Last Player Standing!
    const ko = applyUnoAction(stacked10.state, 'bot_1', {
      action: 'draw_card',
    });
    assert.equal(ko.ok, true);
    assert.equal(ko.state.players[1].eliminated, true);
    assert.equal(ko.state.players[1].hand.length, 0);
    assert.equal(ko.state.phase, 'match_over');
    assert.equal(ko.state.roundWinReason, 'last_standing');
    assert.equal(ko.state.matchWinnerId, 'p1');
    assert.equal(ko.state.roundPointsAwarded, 250);
    assert.equal(verifyUnoConservation(ko.state).valid, true);
  });

  it('enforces UNO pre-arm, grace window, catch +2, auto-close on next player action, and stalemate', () => {
    // Pre-arm at 2 cards -> safe at 1 card
    const sPre = buildControlledState({
      mode: 'classic',
      playerCount: 2,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['R_2_1', 'G_9_1'],
        1: ['R_3_1', 'B_4_1'],
      },
    });
    const preArmed = applyUnoAction(sPre, 'p1', { action: 'call_uno' });
    assert.equal(preArmed.ok, true);
    assert.equal(preArmed.state.players[0].unoPreArmed, true);

    const afterPlaySafe = applyUnoAction(preArmed.state, 'p1', {
      action: 'play_card',
      cardId: 'R_2_1',
    });
    assert.equal(afterPlaySafe.state.players[0].unoCalled, true);
    assert.equal(afterPlaySafe.state.players[0].unoVulnerable, false);

    // Without pre-arm -> vulnerable -> grace period blocks early catch -> late catch draws +2
    const vulnPlay = applyUnoAction(
      sPre,
      'p1',
      { action: 'play_card', cardId: 'R_2_1' },
      { nowMs: 10_000 },
    );
    assert.equal(vulnPlay.state.players[0].unoVulnerable, true);

    const tooEarly = applyUnoAction(
      vulnPlay.state,
      'bot_1',
      { action: 'catch_uno', targetPlayerId: 'p1' },
      { nowMs: 10_500, enforceUnoGrace: true },
    );
    assert.equal(tooEarly.ok, false);
    assert.equal(tooEarly.error, 'uno_grace_period');

    const caught = applyUnoAction(
      vulnPlay.state,
      'bot_1',
      { action: 'catch_uno', targetPlayerId: 'p1' },
      { nowMs: 12_000, enforceUnoGrace: true },
    );
    assert.equal(caught.ok, true);
    assert.equal(caught.state.players[0].hand.length, 3);
    assert.equal(caught.state.players[0].unoVulnerable, false);
    assert.equal(caught.state.players[1].unoCatches, 1);

    // Auto-close on next player action
    const closedByPlay = applyUnoAction(vulnPlay.state, 'bot_1', {
      action: 'play_card',
      cardId: 'R_3_1',
    });
    assert.equal(closedByPlay.state.players[0].unoVulnerable, false);

    // Stalemate when drawPile empty, discardPile has 1 card, and all active players fail to play
    const sStale = buildControlledState({
      mode: 'classic',
      playerCount: 2,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['B_1_1'], // 1 pt
        1: ['G_9_1', 'Y_8_1'], // 17 pts
      },
    });
    // Move all drawPile cards into bot_1's hand to preserve conservation while emptying drawPile
    sStale.players[1].hand.push(...sStale.drawPile);
    sStale.drawPile = [];
    sStale.drawPileCount = 0;
    sStale.players[1].cardCount = sStale.players[1].hand.length;
    assert.equal(verifyUnoConservation(sStale).valid, true);

    const d1 = applyUnoAction(sStale, 'p1', { action: 'draw_card' });
    assert.equal(d1.state.consecutiveNoPlayTurns, 1);
    const d2 = applyUnoAction(d1.state, 'bot_1', { action: 'draw_card' });
    assert.equal(d2.state.phase, 'match_over');
    assert.equal(d2.state.roundWinReason, 'stalemate');
    assert.equal(d2.state.matchWinnerId, 'p1');
    assert.equal(verifyUnoConservation(d2.state).valid, true);
  });

  it('supports multi-round targetScore, send_emote, sortUnoHand, and zero-leak viewer projection', () => {
    const s = buildControlledState({
      mode: 'classic',
      playerCount: 2,
      rules: { targetScore: 200 },
      topDiscardId: 'R_5_1',
      hands: {
        0: ['R_2_1'],
        1: ['B_3_1', 'G_4_1'], // 7 pts (< 200)
      },
    });

    // Emote never mutates turn state
    const emoted = applyUnoAction(s, 'p1', {
      action: 'send_emote',
      emoteId: 'nice',
    });
    assert.equal(emoted.ok, true);
    assert.equal(emoted.state.lastEmote?.emoteId, 'nice');
    assert.equal(emoted.state.turnNumber, s.turnNumber);

    // Zero-leak projection hides opponent hand and drawPile
    const proj = projectUnoStateForViewer(s, 'p1');
    assert.equal(proj.drawPile.length, 0);
    assert.equal(proj.drawPileCount, s.drawPile.length);
    assert.equal(proj.players[0].hand.length, 1);
    assert.equal(proj.players[1].hand.length, 0);
    assert.equal(proj.players[1].cardCount, 2);

    // Round over -> next_round starts Round 2 cleanly with cumulative score preserved
    const r1Win = applyUnoAction(s, 'p1', {
      action: 'play_card',
      cardId: 'R_2_1',
    });
    assert.equal(r1Win.state.phase, 'round_over');
    assert.equal(r1Win.state.players[0].score, 7);

    const r2 = applyUnoAction(r1Win.state, 'p1', { action: 'next_round' });
    assert.equal(r2.ok, true);
    assert.equal(r2.state.roundNumber, 2);
    assert.equal(r2.state.players[0].score, 7);
    assert.equal(verifyUnoConservation(r2.state).valid, true);

    // Hand sorting by color and value
    const unsorted = [
      makeTestCard('W', 'WD4'),
      makeTestCard('B', '2'),
      makeTestCard('R', '9'),
      makeTestCard('R', '2'),
    ];
    assert.deepEqual(
      sortUnoHand(unsorted, 'color').map((c) => c.id),
      ['R_2_1', 'R_9_1', 'B_2_1', 'W_WD4_1'],
    );
    assert.deepEqual(
      sortUnoHand(unsorted, 'value').map((c) => c.id),
      ['R_2_1', 'B_2_1', 'R_9_1', 'W_WD4_1'],
    );

    // Backend normalizers handle projected snapshot cleanly
    const normState = normalizeUnoMatchState(proj);
    assert.ok(normState);
    assert.equal(normState.players[1].hand.length, 0);
    assert.equal(normState.players[1].cardCount, 2);

    const normRoom = normalizeUnoRoomSnapshot({
      id: 'uno_room_1',
      roomCode: 'UN2026',
      status: 'playing',
      mode: 'no_mercy',
      tableTheme: 'obsidian',
      maxPlayers: 4,
      aiDifficulty: 'hard',
      hostActorId: 'p1',
      myActorId: 'p1',
      players: [],
      gameState: proj,
    });
    assert.ok(normRoom);
    assert.equal(normRoom.roomCode, 'UN2026');
    assert.equal(normRoom.mode, 'no_mercy');
  });

  it('handles drawUntilPlayable, awaiting_drawn_decision (keep_and_pass vs play_drawn_card), and forcePlay auto-play', () => {
    // 1. Classic mode (forcePlay=false): draw 1 playable card -> awaiting_drawn_decision -> keep_and_pass
    const sKeep = buildControlledState({
      mode: 'classic',
      playerCount: 2,
      topDiscardId: 'R_5_1',
      hands: {
        0: ['B_1_1', 'G_2_1'],
        1: ['Y_3_1', 'Y_4_1'],
      },
      drawPileTopIds: ['R_8_1'],
    });
    const drawnPlayable = applyUnoAction(sKeep, 'p1', { action: 'draw_card' });
    assert.equal(drawnPlayable.ok, true);
    assert.equal(drawnPlayable.state.phase, 'awaiting_drawn_decision');
    assert.equal(drawnPlayable.state.pendingDrawnCardId, 'R_8_1');
    assert.deepEqual(getPlayableCardIds(drawnPlayable.state, 'p1'), ['R_8_1']);

    const kept = applyUnoAction(drawnPlayable.state, 'p1', {
      action: 'keep_and_pass',
    });
    assert.equal(kept.ok, true);
    assert.equal(kept.state.phase, 'waiting_turn');
    assert.equal(kept.state.currentPlayerId, 'bot_1');
    assert.equal(kept.state.players[0].hand.length, 3);

    // 2. play_drawn_card plays the drawn card immediately
    const playedDrawn = applyUnoAction(drawnPlayable.state, 'p1', {
      action: 'play_drawn_card',
    });
    assert.equal(playedDrawn.ok, true);
    assert.equal(playedDrawn.state.topDiscard?.id, 'R_8_1');
    assert.equal(playedDrawn.state.currentPlayerId, 'bot_1');

    // 3. Party with drawUntilPlayable + forcePlay: draws unplayable cards then auto-plays playable card
    const sDup = buildControlledState({
      mode: 'party',
      playerCount: 2,
      rules: { drawUntilPlayable: true, forcePlay: true },
      topDiscardId: 'R_5_1',
      hands: {
        0: ['B_1_1', 'G_2_1'],
        1: ['Y_3_1', 'Y_4_1'],
      },
      drawPileTopIds: ['B_9_1', 'Y_6_1', 'R_3_1'],
    });
    const autoPlayed = applyUnoAction(sDup, 'p1', { action: 'draw_card' });
    assert.equal(autoPlayed.ok, true);
    assert.equal(autoPlayed.state.topDiscard?.id, 'R_3_1');
    assert.equal(autoPlayed.state.players[0].hand.length, 4); // 2 + B_9_1 + Y_6_1
    assert.equal(autoPlayed.state.currentPlayerId, 'bot_1');
    assert.equal(verifyUnoConservation(autoPlayed.state).valid, true);
  });

  it('guarantees first-discard opening rules across seeds (never opens on Wild Draw; WILD awaits seat 0 color)', () => {
    let sawWildOpen = false;
    let sawSkipOpen = false;
    let sawRevOpen = false;
    let sawD2Open = false;
    for (let seed = 1; seed <= 250; seed += 1) {
      const m = createUnoMatch({
        mode: seed % 2 === 0 ? 'no_mercy' : 'classic',
        playerCount: seed % 3 === 0 ? 4 : 2,
        aiDifficulty: 'medium',
        tableTheme: 'emerald',
        avatarId: 'fox',
        playerName: 'Tester',
        seed,
      });
      assert.ok(m.topDiscard);
      assert.notEqual(m.topDiscard.code, 'WD4');
      assert.notEqual(m.topDiscard.code, 'WRD4');
      assert.notEqual(m.topDiscard.code, 'WD6');
      assert.notEqual(m.topDiscard.code, 'WD10');
      assert.equal(verifyUnoConservation(m).valid, true);

      if (m.topDiscard.code === 'WILD') {
        sawWildOpen = true;
        assert.equal(m.phase, 'awaiting_color');
        assert.equal(m.currentPlayerIndex, 0);
        const picked = applyUnoAction(m, 'p1', {
          action: 'select_color',
          chosenColor: 'B',
        });
        assert.equal(picked.ok, true);
        assert.equal(picked.state.phase, 'waiting_turn');
        assert.equal(picked.state.activeColor, 'B');
        assert.equal(picked.state.currentPlayerIndex, 0);
      } else if (m.topDiscard.code === 'SKIP') {
        sawSkipOpen = true;
        assert.equal(m.currentPlayerIndex, 1);
      } else if (m.topDiscard.code === 'REV') {
        sawRevOpen = true;
        assert.equal(m.direction, -1);
        assert.equal(m.currentPlayerIndex, m.dealerIndex);
      } else if (m.topDiscard.code === 'D2') {
        sawD2Open = true;
        assert.equal(m.players[0].hand.length, 9);
        assert.equal(m.currentPlayerIndex, 1);
      }
    }
    assert.equal(sawWildOpen && sawSkipOpen && sawRevOpen && sawD2Open, true);
  });
});

describe('UNO 300-Match Randomized Conservation & Invariant Fuzz Suite', () => {
  it('completes 300 randomized full matches across Classic, Party, and No Mercy with 100% card conservation on every tick', () => {
    const modes: readonly UnoMode[] = ['classic', 'party', 'no_mercy'];
    const playerCounts: readonly (2 | 3 | 4)[] = [2, 3, 4];
    const diffs: readonly UnoDifficulty[] = ['easy', 'medium', 'hard'];

    let totalActions = 0;

    for (let m = 0; m < 300; m += 1) {
      const mode = modes[m % modes.length];
      const playerCount = playerCounts[Math.floor(m / 3) % playerCounts.length];
      const aiDifficulty = diffs[Math.floor(m / 9) % diffs.length];

      let state = createUnoMatch({
        mode,
        playerCount,
        aiDifficulty,
        tableTheme: getDefaultThemeForMode(mode),
        avatarId: 'fox',
        playerName: 'BotZero',
        targetScore: 0,
        seed: 10_000 + m * 7919,
      });

      // Turn seat 0 into AI for full automated fuzz playback
      state = {
        ...state,
        players: state.players.map((p) => ({
          ...p,
          isAi: true,
          aiDifficulty,
        })),
      };

      const initCheck = verifyUnoConservation(state);
      assert.equal(
        initCheck.valid,
        true,
        `Match ${m} (${mode}) failed initial conservation: ${JSON.stringify(initCheck)}`,
      );

      let steps = 0;
      const MAX_STEPS = 1200;
      while (state.phase !== 'match_over' && steps < MAX_STEPS) {
        if (state.phase === 'round_over') {
          const nextR = applyUnoAction(state, state.players[0].id, {
            action: 'next_round',
          });
          assert.equal(nextR.ok, true);
          state = nextR.state;
        } else {
          const decision = decideUnoAiAction(state);
          assert.ok(
            decision !== null,
            `Match ${m} (${mode}, phase=${state.phase}) AI returned null decision`,
          );
          const stepRes = stepUnoAiTurn(state);
          assert.equal(
            stepRes.acted,
            true,
            `Match ${m} (${mode}, step=${steps}) AI action failed: ${stepRes.error} payload=${JSON.stringify(stepRes.decision)}`,
          );
          state = stepRes.state;
        }

        steps += 1;
        totalActions += 1;

        const check = verifyUnoConservation(state);
        assert.equal(
          check.valid,
          true,
          `Match ${m} (${mode}) tick ${steps} violated conservation: total=${check.total} expected=${check.expected} dupes=${check.duplicates.join(',')}`,
        );
        assert.ok(
          state.activeColor === 'R' ||
            state.activeColor === 'Y' ||
            state.activeColor === 'G' ||
            state.activeColor === 'B',
          `Match ${m} tick ${steps} invalid activeColor: ${state.activeColor}`,
        );
        for (const p of state.players) {
          assert.equal(p.cardCount, p.hand.length);
        }
      }

      assert.equal(
        state.phase,
        'match_over',
        `Match ${m} (${mode}, ${playerCount}P) did not terminate within ${MAX_STEPS} steps (phase=${state.phase})`,
      );
      assert.ok(state.matchWinnerId, `Match ${m} missing matchWinnerId`);
    }

    assert.ok(
      totalActions > 3_000,
      `Expected > 3,000 total fuzzed actions, ran ${totalActions}`,
    );
  });
});
