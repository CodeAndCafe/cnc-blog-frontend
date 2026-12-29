import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyKittensAction,
  buildKittensHazardCards,
  buildKittensSafeBaseDeck,
  canActorPlayNope,
  createKittensMatch,
  detectValidCombo,
  getDefaultKittensThemeForMode,
  getKittensCardBackUrl,
  KITTENS_ALL_CARD_CODES,
  KITTENS_AVATAR_LIST,
  KITTENS_EMOTE_LIST,
  KITTENS_MODE_LIST,
  KITTENS_POSTER_URL,
  KITTENS_TABLE_THEME_LIST,
  makeKittensCard,
  normalizeKittensHistoryPayload,
  normalizeKittensLeaderboardPayload,
  normalizeKittensMatchState,
  normalizeKittensRoomSnapshot,
  normalizeKittensRoomSummary,
  projectKittensStateForViewer,
  sortKittensHand,
  stepKittensAiTurn,
  verifyKittensConservation,
} from '@/lib/minigame/kittens';
import type {
  KittensCard,
  KittensCardCode,
  KittensDifficulty,
  KittensMatchState,
  KittensMode,
} from '@/lib/minigame/kittens/types';
import {
  buildMiniGameShareUrl,
  isValidMiniGameSlug,
  MINIGAME_BY_SLUG,
  MINIGAME_CATALOG,
  resolveMiniGameSearch,
} from '@/lib/minigame/registry';

/**
 * Helper building a conservation-valid deterministic match state with exact hands,
 * discardPile, and ordered top/bottom drawPile cards.
 */
function buildControlledMatch(opts: {
  mode: KittensMode;
  playerCount?: 2 | 3 | 4 | 5;
  hands: Record<number, KittensCard[]>;
  drawPile: KittensCard[];
  discardPile?: KittensCard[];
  currentPlayerIndex?: number;
  turnsRemaining?: number;
  seed?: number;
}): KittensMatchState {
  const playerCount = opts.playerCount ?? 3;
  const state = createKittensMatch({
    mode: opts.mode,
    playerCount,
    aiDifficulty: 'medium',
    tableTheme: getDefaultKittensThemeForMode(opts.mode),
    avatarId: 'bomber',
    playerName: 'Hero',
    seed: opts.seed ?? 99,
  });

  state.phase = 'waiting_turn';
  state.direction = 1;
  state.turnsRemaining = opts.turnsRemaining ?? 1;
  state.currentPlayerIndex = opts.currentPlayerIndex ?? 0;
  state.currentPlayerId = state.players[state.currentPlayerIndex].id;
  state.pendingAction = null;
  state.pendingActorId = null;
  state.pendingTargetId = null;
  state.pendingBombCard = null;
  state.pendingBombEndsTurn = false;
  state.pendingBuryCard = null;
  state.peekOwnerId = null;
  state.privatePeekCards = [];

  for (let i = 0; i < state.players.length; i += 1) {
    const hand = (opts.hands[i] ?? []).map((c) => ({ ...c }));
    state.players[i].hand = hand;
    state.players[i].cardCount = hand.length;
    state.players[i].alive = true;
    state.players[i].isBlind = false;
    state.players[i].isAi = false;
  }

  state.drawPile = opts.drawPile.map((c) => ({ ...c }));
  state.drawPileCount = state.drawPile.length;
  state.discardPile = (opts.discardPile ?? []).map((c) => ({ ...c }));
  state.discardCount = state.discardPile.length;
  state.totalDeckSize =
    state.drawPile.length +
    state.discardPile.length +
    state.players.reduce((acc, p) => acc + p.hand.length, 0);

  const top = state.drawPile[0] ?? null;
  state.topCardPublic =
    top && top.code === 'imploding_kitten' && top.faceUp ? { ...top } : null;
  state.explodingRemaining = state.drawPile.filter(
    (c) => c.code === 'exploding_kitten' || c.code === 'imploding_kitten',
  ).length;

  const check = verifyKittensConservation(state);
  assert.equal(
    check.valid,
    true,
    `Controlled state failed conservation: ${JSON.stringify(check)}`,
  );
  return state;
}

function resolveNopeWindow(state: KittensMatchState): KittensMatchState {
  assert.equal(state.phase, 'nope_window');
  const actor = state.pendingAction?.actorId ?? state.currentPlayerId;
  const res = applyKittensAction(state, actor, { action: 'resolve_nope' });
  assert.equal(res.ok, true, res.error);
  return res.state;
}

describe('Exploding Kittens Registry, Routing & Catalog Contracts', () => {
  it('registers kittens as 4th game while keeping ?room=CODE defaulting to monopoly', () => {
    assert.equal(MINIGAME_CATALOG.length, 4);
    assert.equal(isValidMiniGameSlug('kittens'), true);
    assert.equal(isValidMiniGameSlug('unknown'), false);
    assert.equal(
      MINIGAME_BY_SLUG.kittens.heroBanner,
      '/minigames/kittens/poster_kittens_studio_hd.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.kittens.trophyIcon,
      '/minigames/kittens/art_exploding_kitten.webp',
    );
    assert.equal(MINIGAME_BY_SLUG.kittens.accentTone, 'orange');

    assert.deepEqual(resolveMiniGameSearch({ room: 'ab1234' }), {
      game: 'monopoly',
      room: 'AB1234',
      tab: undefined,
    });
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'kittens',
        room: 'ek7788',
        tab: 'leaderboard',
      }),
      {
        game: 'kittens',
        room: 'EK7788',
        tab: 'leaderboard',
      },
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'kittens', 'ek7788'),
      'https://codeandcafe.com/mini-game?game=kittens&room=EK7788',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'monopoly', 'vn1234'),
      'https://codeandcafe.com/mini-game?room=VN1234',
    );
  });

  it('builds exact safe base decks, avatars, themes, emotes, and conserved deals for 2-5P', () => {
    assert.equal(
      KITTENS_POSTER_URL,
      '/minigames/kittens/poster_kittens_studio_hd.webp',
    );
    assert.equal(KITTENS_MODE_LIST.length, 3);
    assert.equal(KITTENS_AVATAR_LIST.length, 6);
    assert.equal(KITTENS_TABLE_THEME_LIST.length, 3);
    assert.equal(KITTENS_EMOTE_LIST.length, 6);
    assert.equal(KITTENS_ALL_CARD_CODES.length, 25);
    assert.equal(
      getKittensCardBackUrl('classic'),
      '/minigames/kittens/cardback_kittens_classic.webp',
    );
    assert.equal(
      getKittensCardBackUrl('chaos'),
      '/minigames/kittens/cardback_kittens_chaos.webp',
    );

    assert.equal(buildKittensSafeBaseDeck('classic').length, 46);
    assert.equal(buildKittensSafeBaseDeck('imploding').length, 65);
    assert.equal(buildKittensSafeBaseDeck('chaos').length, 78);

    assert.equal(buildKittensHazardCards('classic', 5).length, 4);
    assert.equal(buildKittensHazardCards('imploding', 2).length, 2);
    assert.equal(buildKittensHazardCards('imploding', 4).length, 3);
    assert.equal(buildKittensHazardCards('chaos', 4).length, 5);

    const modes: KittensMode[] = ['classic', 'imploding', 'chaos'];
    for (const mode of modes) {
      for (const n of [2, 3, 4, 5] as const) {
        const match = createKittensMatch({
          mode,
          playerCount: n,
          aiDifficulty: 'medium',
          tableTheme: getDefaultKittensThemeForMode(mode),
          avatarId: 'bomber',
          playerName: 'Tester',
          seed: 100 + n,
        });
        assert.equal(match.players.length, n);
        for (const p of match.players) {
          assert.equal(p.hand.length, 8);
          assert.equal(
            p.hand.some((c) => c.code === 'defuse'),
            true,
            `${mode} ${n}P player ${p.id} must start with 1 Defuse`,
          );
        }
        const check = verifyKittensConservation(match);
        assert.equal(check.valid, true, JSON.stringify(check));
      }
    }
  });
});

describe('Exploding Kittens Core Cards, Actions & Nope/Yup Chains', () => {
  it('handles Skip, Super Skip, Reverse, Attack stacking, and Targeted Attack', () => {
    let s = buildControlledMatch({
      mode: 'chaos',
      playerCount: 3,
      hands: {
        0: [
          makeKittensCard('attack', 1),
          makeKittensCard('targeted_attack', 1),
          makeKittensCard('reverse', 1),
        ],
        1: [makeKittensCard('attack', 2), makeKittensCard('skip', 1)],
        2: [makeKittensCard('super_skip', 1), makeKittensCard('tacocat', 1)],
      },
      drawPile: [makeKittensCard('tacocat', 2), makeKittensCard('tacocat', 3)],
    });

    // P0 plays Attack -> P1 gets 2 turns
    let res = applyKittensAction(s, 'p1', {
      action: 'play_card',
      cardId: 'attack_1',
    });
    assert.equal(res.ok, true);
    s = resolveNopeWindow(res.state);
    assert.equal(s.currentPlayerId, 'bot_1');
    assert.equal(s.turnsRemaining, 2);

    // P1 plays Skip -> reduces stacked turns 2 -> 1 (still P1)
    res = applyKittensAction(s, 'bot_1', {
      action: 'play_card',
      cardId: 'skip_1',
    });
    assert.equal(res.ok, true);
    s = resolveNopeWindow(res.state);
    assert.equal(s.currentPlayerId, 'bot_1');
    assert.equal(s.turnsRemaining, 1);

    // P1 plays Attack -> P2 gets 2 turns; now P2 uses Super Skip to clear ALL
    res = applyKittensAction(s, 'bot_1', {
      action: 'play_card',
      cardId: 'attack_2',
    });
    assert.equal(res.ok, true);
    s = resolveNopeWindow(res.state);
    assert.equal(s.currentPlayerId, 'bot_2');
    assert.equal(s.turnsRemaining, 2);

    res = applyKittensAction(s, 'bot_2', {
      action: 'play_card',
      cardId: 'super_skip_1',
    });
    assert.equal(res.ok, true);
    s = resolveNopeWindow(res.state);
    assert.equal(s.currentPlayerId, 'p1');
    assert.equal(s.turnsRemaining, 1);

    // P0 plays Targeted Attack on P2 (bot_2) -> jumps directly to bot_2 with 2 turns
    res = applyKittensAction(s, 'p1', {
      action: 'play_card',
      cardId: 'targeted_attack_1',
      targetPlayerId: 'bot_2',
    });
    assert.equal(res.ok, true);
    s = resolveNopeWindow(res.state);
    assert.equal(s.currentPlayerId, 'bot_2');
    assert.equal(s.turnsRemaining, 2);

    // Test Reverse direction flip on 3P match
    s.currentPlayerIndex = 0;
    s.currentPlayerId = 'p1';
    s.turnsRemaining = 1;
    res = applyKittensAction(s, 'p1', {
      action: 'play_card',
      cardId: 'reverse_1',
    });
    assert.equal(res.ok, true);
    s = resolveNopeWindow(res.state);
    assert.equal(s.direction, -1);
    assert.equal(s.currentPlayerId, 'bot_2');
    assert.equal(verifyKittensConservation(s).valid, true);
  });

  it('stacks Attack 2 -> 4 -> 6 when chained without skipping', () => {
    let s = buildControlledMatch({
      mode: 'classic',
      playerCount: 3,
      hands: {
        0: [makeKittensCard('attack', 1)],
        1: [makeKittensCard('attack', 2)],
        2: [makeKittensCard('attack', 3)],
      },
      drawPile: [makeKittensCard('tacocat', 1)],
    });

    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', { action: 'play_card', cardId: 'attack_1' })
        .state,
    );
    assert.equal(s.currentPlayerId, 'bot_1');
    assert.equal(s.turnsRemaining, 2);

    s = resolveNopeWindow(
      applyKittensAction(s, 'bot_1', {
        action: 'play_card',
        cardId: 'attack_2',
      }).state,
    );
    assert.equal(s.currentPlayerId, 'bot_2');
    assert.equal(s.turnsRemaining, 4);

    s = resolveNopeWindow(
      applyKittensAction(s, 'bot_2', {
        action: 'play_card',
        cardId: 'attack_3',
      }).state,
    );
    assert.equal(s.currentPlayerId, 'p1');
    assert.equal(s.turnsRemaining, 6);
  });

  it('handles Nope -> Yup -> Nope stack chain and early pass_nope resolution', () => {
    let s = buildControlledMatch({
      mode: 'classic',
      playerCount: 3,
      hands: {
        0: [makeKittensCard('skip', 1), makeKittensCard('nope', 1)],
        1: [makeKittensCard('nope', 2)],
        2: [makeKittensCard('nope', 3)],
      },
      drawPile: [makeKittensCard('tacocat', 1)],
    });

    // P0 plays Skip
    let res = applyKittensAction(s, 'p1', {
      action: 'play_card',
      cardId: 'skip_1',
    });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.phase, 'nope_window');
    assert.equal(canActorPlayNope(s, 'p1'), false); // caster can't Nope own play
    assert.equal(canActorPlayNope(s, 'bot_1'), true);

    // P1 slaps NOPE (count = 1 -> cancelled)
    res = applyKittensAction(s, 'bot_1', { action: 'play_nope' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.pendingAction?.nopeCount, 1);
    assert.equal(canActorPlayNope(s, 'p1'), true); // original caster CAN Yup!

    // P0 counters with YUP (count = 2 -> live again)
    res = applyKittensAction(s, 'p1', { action: 'play_nope' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.pendingAction?.nopeCount, 2);

    // P2 slaps NOPE (count = 3 -> cancelled again!)
    res = applyKittensAction(s, 'bot_2', { action: 'play_nope' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.pendingAction?.nopeCount, 3);

    // Both P0 and P1 pass_nope -> immediately resolves as CANCELLED!
    res = applyKittensAction(s, 'p1', { action: 'pass_nope' });
    assert.equal(res.ok, true);
    assert.equal(res.state.phase, 'nope_window');
    res = applyKittensAction(res.state, 'bot_1', { action: 'pass_nope' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.phase, 'waiting_turn');
    assert.equal(s.currentPlayerId, 'p1'); // Skip was cancelled, still P0's turn!
    assert.equal(s.nopesPlayed, 3);
    assert.equal(verifyKittensConservation(s).valid, true);
  });

  it('executes See Future, Alter Future reorder, Shuffle, Draw Bottom, Swap Top/Bottom, Bury, and Catomic Bomb', () => {
    let s = buildControlledMatch({
      mode: 'chaos',
      playerCount: 2,
      hands: {
        0: [
          makeKittensCard('see_future', 1),
          makeKittensCard('alter_future', 1),
          makeKittensCard('swap_top_bottom', 1),
          makeKittensCard('shuffle', 1),
          makeKittensCard('bury', 1),
          makeKittensCard('catomic_bomb', 1),
          makeKittensCard('draw_bottom', 1),
        ],
        1: [makeKittensCard('defuse', 1)],
      },
      drawPile: [
        makeKittensCard('tacocat', 1),
        makeKittensCard('exploding_kitten', 1),
        makeKittensCard('catermelon', 1),
        makeKittensCard('beard_cat', 1),
      ],
    });

    // 1. See Future -> privatePeekCards has top 3
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'see_future_1',
      }).state,
    );
    assert.equal(s.peekOwnerId, 'p1');
    assert.deepEqual(
      s.privatePeekCards.map((c) => c.id),
      ['tacocat_1', 'exploding_kitten_1', 'catermelon_1'],
    );
    s = applyKittensAction(s, 'p1', { action: 'dismiss_peek' }).state;
    assert.equal(s.privatePeekCards.length, 0);

    // 2. Alter Future -> reject bad permutation, accept valid reorder
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'alter_future_1',
      }).state,
    );
    assert.equal(s.phase, 'awaiting_alter_future');
    const badPerm = applyKittensAction(s, 'p1', {
      action: 'commit_alter_future',
      orderedCardIds: ['tacocat_1', 'tacocat_1', 'catermelon_1'],
    });
    assert.equal(badPerm.ok, false);
    const goodPerm = applyKittensAction(s, 'p1', {
      action: 'commit_alter_future',
      orderedCardIds: ['catermelon_1', 'tacocat_1', 'exploding_kitten_1'],
    });
    assert.equal(goodPerm.ok, true);
    s = goodPerm.state;
    assert.equal(s.drawPile[0].id, 'catermelon_1');
    assert.equal(s.drawPile[2].id, 'exploding_kitten_1');

    // 3. Swap Top & Bottom
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'swap_top_bottom_1',
      }).state,
    );
    assert.equal(s.drawPile[0].id, 'beard_cat_1');
    assert.equal(s.drawPile[s.drawPile.length - 1].id, 'catermelon_1');

    // 4. Bury safe top card (beard_cat_1) at index 2 -> ends P0 turn
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', { action: 'play_card', cardId: 'bury_1' })
        .state,
    );
    assert.equal(s.phase, 'awaiting_bury_place');
    assert.equal(s.pendingBuryCard?.id, 'beard_cat_1');
    assert.equal(verifyKittensConservation(s).valid, true);
    s = applyKittensAction(s, 'p1', {
      action: 'place_bury',
      insertIndex: 2,
    }).state;
    assert.equal(s.drawPile[2].id, 'beard_cat_1');
    assert.equal(s.currentPlayerId, 'bot_1');

    // Give turn back to P0 for Catomic Bomb + Shuffle + Draw Bottom
    s.currentPlayerIndex = 0;
    s.currentPlayerId = 'p1';
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'catomic_bomb_1',
      }).state,
    );
    assert.equal(s.drawPile[0].code, 'exploding_kitten');
    assert.equal(s.currentPlayerId, 'bot_1');

    // P0 Shuffle & Draw Bottom
    s.currentPlayerIndex = 0;
    s.currentPlayerId = 'p1';
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'shuffle_1',
      }).state,
    );
    const expectedBottomId = s.drawPile[s.drawPile.length - 1].id;
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'draw_bottom_1',
      }).state,
    );
    if (expectedBottomId !== 'exploding_kitten_1') {
      assert.equal(
        s.players[0].hand.some((c) => c.id === expectedBottomId),
        true,
      );
    }
    assert.equal(verifyKittensConservation(s).valid, true);
  });
});

describe('Exploding Kittens Special Combos, Defuse, Imploding, Streaking & Curse', () => {
  it('validates and executes Pair, Triple (hit & miss), and Five-Card combos including Feral Cat wildcards', () => {
    const taco1 = makeKittensCard('tacocat', 1);
    const taco2 = makeKittensCard('tacocat', 2);
    const feral1 = makeKittensCard('feral_cat', 1);
    const feral2 = makeKittensCard('feral_cat', 2);
    const skip1 = makeKittensCard('skip', 1);
    const favor1 = makeKittensCard('favor', 1);
    const melon1 = makeKittensCard('catermelon', 1);

    assert.equal(detectValidCombo([taco1, taco2]), 'pair');
    assert.equal(detectValidCombo([taco1, feral1]), 'pair');
    assert.equal(detectValidCombo([feral1, feral2]), 'pair');
    assert.equal(detectValidCombo([skip1, feral1]), null); // feral only wildcards cats
    assert.equal(detectValidCombo([taco1, taco2, feral1]), 'triple');
    assert.equal(detectValidCombo([taco1, feral1, feral2]), 'triple');
    assert.equal(detectValidCombo([taco1, melon1, feral1]), null);
    assert.equal(
      detectValidCombo([taco1, feral1, skip1, favor1, melon1]),
      'five',
    );
    assert.equal(detectValidCombo([taco1, taco2, skip1, favor1, melon1]), null);

    let s = buildControlledMatch({
      mode: 'imploding',
      playerCount: 2,
      hands: {
        0: [
          taco1,
          feral1,
          makeKittensCard('catermelon', 2),
          makeKittensCard('catermelon', 3),
          feral2,
          skip1,
          favor1,
          makeKittensCard('reverse', 1),
          makeKittensCard('shuffle', 1),
          makeKittensCard('see_future', 1),
        ],
        1: [makeKittensCard('defuse', 1), makeKittensCard('nope', 1)],
      },
      drawPile: [makeKittensCard('beard_cat', 1)],
      discardPile: [makeKittensCard('defuse', 2)],
    });

    // Pair steal (tacocat_1 + feral_cat_1)
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_combo',
        cardIds: ['tacocat_1', 'feral_cat_1'],
        comboKind: 'pair',
        targetPlayerId: 'bot_1',
      }).state,
    );
    assert.equal(s.players[1].hand.length, 1);

    // Triple demand (catermelon_2 + catermelon_3 + feral_cat_2) demanding whatever bot_1 still has
    const remainingCode = s.players[1].hand[0].code as KittensCardCode;
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_combo',
        cardIds: ['catermelon_2', 'catermelon_3', 'feral_cat_2'],
        comboKind: 'triple',
        targetPlayerId: 'bot_1',
        requestedCode: remainingCode,
      }).state,
    );
    assert.equal(s.players[1].hand.length, 0);

    // Five-card distinct combo reviving defuse_2 from discardPile
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_combo',
        cardIds: [
          'skip_1',
          'favor_1',
          'reverse_1',
          'shuffle_1',
          'see_future_1',
        ],
        comboKind: 'five',
        discardCardId: 'defuse_2',
      }).state,
    );
    assert.equal(
      s.players[0].hand.some((c) => c.id === 'defuse_2'),
      true,
    );
    assert.equal(verifyKittensConservation(s).valid, true);
  });

  it('handles Defuse secret placement and Imploding Kitten 2-phase unavoidable KO', () => {
    let s = buildControlledMatch({
      mode: 'imploding',
      playerCount: 2,
      hands: {
        0: [makeKittensCard('defuse', 1)],
        1: [
          makeKittensCard('defuse', 2),
          makeKittensCard('streaking_kitten', 1),
        ],
      },
      drawPile: [
        makeKittensCard('exploding_kitten', 1),
        makeKittensCard('imploding_kitten', 1, false),
        makeKittensCard('tacocat', 1),
      ],
    });

    // P0 draws Exploding Kitten -> Defuses and inserts at index 1
    let res = applyKittensAction(s, 'p1', { action: 'draw_card' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.phase, 'awaiting_defuse_place');
    assert.equal(s.defusesUsed, 1);
    assert.equal(verifyKittensConservation(s).valid, true);

    res = applyKittensAction(s, 'p1', { action: 'place_bomb', insertIndex: 1 });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.drawPile[1].id, 'exploding_kitten_1');
    assert.equal(s.currentPlayerId, 'bot_1');

    // P1 draws face-down Imploding Kitten -> flips faceUp=true and places on TOP (index 0)
    res = applyKittensAction(s, 'bot_1', { action: 'draw_card' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.phase, 'awaiting_imploding_place');
    assert.equal(s.pendingBombCard?.faceUp, true);

    res = applyKittensAction(s, 'bot_1', {
      action: 'place_imploding',
      insertIndex: 0,
    });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.topCardPublic?.id, 'imploding_kitten_1');
    assert.equal(s.topCardPublic?.faceUp, true);
    assert.equal(s.bombChancePct, 100);

    // Give P0 a Defuse + Streaking Kitten to prove face-up Imploding STILL KOs unavoidably!
    s.currentPlayerIndex = 1;
    s.currentPlayerId = 'bot_1';
    res = applyKittensAction(s, 'bot_1', { action: 'draw_card' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.phase, 'match_over');
    assert.equal(s.winnerId, 'p1');
    assert.equal(s.players[1].alive, false);
    assert.equal(s.players[1].eliminatedBy, 'imploding_kitten');
    assert.equal(verifyKittensConservation(s).valid, true);
  });

  it('handles Streaking Kitten bomb-hold, bomb theft explosion, and Streaking Kitten loss trigger', () => {
    let s = buildControlledMatch({
      mode: 'chaos',
      playerCount: 3,
      hands: {
        0: [
          makeKittensCard('streaking_kitten', 1),
          makeKittensCard('tacocat', 1),
        ],
        1: [
          makeKittensCard('catermelon', 1),
          makeKittensCard('catermelon', 2),
          makeKittensCard('catermelon', 3),
        ],
        2: [makeKittensCard('favor', 1), makeKittensCard('defuse', 1)],
      },
      drawPile: [
        makeKittensCard('exploding_kitten', 1),
        makeKittensCard('beard_cat', 1),
      ],
    });

    // 1. P0 holds Streaking Kitten and draws Exploding Kitten -> survives silently!
    const res = applyKittensAction(s, 'p1', { action: 'draw_card' });
    assert.equal(res.ok, true);
    s = res.state;
    assert.equal(s.players[0].alive, true);
    assert.equal(
      s.players[0].hand.some((c) => c.code === 'exploding_kitten'),
      true,
    );
    assert.equal(s.currentPlayerId, 'bot_1');

    // 2. P1 plays Triple combo to steal Streaking Kitten from P0 -> P0 immediately explodes!
    s = resolveNopeWindow(
      applyKittensAction(s, 'bot_1', {
        action: 'play_combo',
        cardIds: ['catermelon_1', 'catermelon_2', 'catermelon_3'],
        comboKind: 'triple',
        targetPlayerId: 'p1',
        requestedCode: 'streaking_kitten',
      }).state,
    );
    assert.equal(s.players[0].alive, false);
    assert.equal(s.players[0].eliminatedBy, 'exploding_kitten');
    assert.equal(s.currentPlayerId, 'bot_1'); // Turn stays with active player P1!
    assert.equal(verifyKittensConservation(s).valid, true);

    // 3. Test Favor gifting a held Exploding Kitten -> recipient with Defuse enters awaiting_defuse_place
    let s2 = buildControlledMatch({
      mode: 'chaos',
      playerCount: 2,
      hands: {
        0: [makeKittensCard('favor', 1), makeKittensCard('defuse', 1)],
        1: [
          makeKittensCard('streaking_kitten', 1),
          makeKittensCard('exploding_kitten', 1),
        ],
      },
      drawPile: [makeKittensCard('tacocat', 1)],
    });

    s2 = resolveNopeWindow(
      applyKittensAction(s2, 'p1', {
        action: 'play_card',
        cardId: 'favor_1',
        targetPlayerId: 'bot_1',
      }).state,
    );
    assert.equal(s2.phase, 'awaiting_favor_give');

    s2 = applyKittensAction(s2, 'bot_1', {
      action: 'give_favor_card',
      cardId: 'exploding_kitten_1',
    }).state;
    assert.equal(s2.phase, 'awaiting_defuse_place');
    assert.equal(s2.pendingActorId, 'p1');
    assert.equal(s2.pendingBombEndsTurn, false);

    s2 = applyKittensAction(s2, 'p1', {
      action: 'place_bomb',
      insertIndex: 0,
    }).state;
    assert.equal(s2.phase, 'waiting_turn');
    assert.equal(s2.currentPlayerId, 'p1'); // Didn't end P0's turn since it came from Favor!
    assert.equal(verifyKittensConservation(s2).valid, true);
  });

  it('enforces Curse of the Cat Butt blind hand masking and Zero-Leak projection', () => {
    let s = buildControlledMatch({
      mode: 'chaos',
      playerCount: 2,
      hands: {
        0: [
          makeKittensCard('curse_cat_butt', 1),
          makeKittensCard('see_future', 1),
          makeKittensCard('skip', 1),
        ],
        1: [makeKittensCard('tacocat', 1), makeKittensCard('defuse', 1)],
      },
      drawPile: [
        makeKittensCard('catermelon', 1),
        makeKittensCard('exploding_kitten', 1),
      ],
    });

    // P0 casts Curse of the Cat Butt on P1 and See Future on self
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'curse_cat_butt_1',
        targetPlayerId: 'bot_1',
      }).state,
    );
    assert.equal(s.players[1].isBlind, true);

    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_card',
        cardId: 'see_future_1',
      }).state,
    );

    // Zero-Leak check for P1 (victim, blind, not peekOwner)
    const p1View = projectKittensStateForViewer(s, 'bot_1');
    assert.equal(p1View.drawPile.length, 0);
    assert.equal(p1View.seed, 0);
    assert.equal(p1View.rngState, 0);
    assert.equal(p1View.players[0].hand.length, 0);
    assert.equal(p1View.privatePeekCards.length, 0);
    assert.equal(p1View.topCardPublic, null);
    assert.equal(p1View.players[1].hand.length, 2);
    assert.equal(
      p1View.players[1].hand.every(
        (c) => c.code === 'blind' && c.blindHidden === true,
      ),
      true,
    );

    // Zero-Leak check for P0 (peekOwner, not blind)
    const p0View = projectKittensStateForViewer(s, 'p1');
    assert.equal(p0View.drawPile.length, 0);
    assert.equal(p0View.players[1].hand.length, 0);
    assert.equal(p0View.privatePeekCards.length, 2);

    // P0 skips -> P1 blind-plays unplayable tacocat_1 (wasted!), then safely draws to clear isBlind
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', { action: 'play_card', cardId: 'skip_1' })
        .state,
    );
    assert.equal(s.currentPlayerId, 'bot_1');

    s = applyKittensAction(s, 'bot_1', {
      action: 'play_card',
      cardId: 'tacocat_1',
    }).state;
    assert.equal(s.players[1].isBlind, true);
    assert.equal(
      s.discardPile.some((c) => c.id === 'tacocat_1'),
      true,
    );

    s = applyKittensAction(s, 'bot_1', { action: 'draw_card' }).state;
    assert.equal(s.players[1].isBlind, false);
    assert.equal(verifyKittensConservation(s).valid, true);
  });

  it('sorts hands deterministically and normalizes Go backend DTO payloads safely', () => {
    const sorted = sortKittensHand([
      makeKittensCard('tacocat', 1),
      makeKittensCard('attack', 1),
      makeKittensCard('defuse', 1),
      makeKittensCard('nope', 1),
    ]);
    assert.deepEqual(
      sorted.map((c) => c.code),
      ['defuse', 'nope', 'attack', 'tacocat'],
    );

    const snap = normalizeKittensRoomSnapshot({
      room: {
        id: 'room-1',
        roomCode: 'EK2026',
        status: 'playing',
        mode: 'chaos',
        tableTheme: 'bomb_bunker',
        maxPlayers: 5,
        aiDifficulty: 'hard',
        hostActorId: 'p1',
        myActorId: 'p1',
        players: [
          {
            id: 'p1',
            seatIndex: 0,
            playerType: 'user',
            playerId: 'u1',
            displayName: 'Hieu',
            avatarId: 'king',
            isHost: true,
            isAi: false,
            ready: true,
            connected: true,
          },
        ],
        gameState: {
          matchId: 'm1',
          mode: 'chaos',
          phase: 'nope_window',
          turnTimeoutSec: 30,
          nopeWindowMs: 4000,
          drawPileCount: 10,
          explodingRemaining: 3,
          discardPile: [{ id: 'skip_1', code: 'skip' }],
          pendingAction: {
            kind: 'combo_pair',
            actorId: 'p1',
            lastActorId: 'bot_1',
            cardIds: ['tacocat_1', 'tacocat_2'],
            targetPlayerId: 'bot_1',
            nopeCount: 1,
            nopeChain: [
              {
                actorId: 'bot_1',
                actorName: 'Bot',
                cardId: 'nope_1',
                isYup: false,
              },
            ],
            passedActorIds: [],
            deadlineMs: 999999,
          },
          pendingFavor: { requesterId: 'p1', targetId: 'bot_1' },
          pendingBombCode: 'exploding_kitten',
          privatePeekCards: [{ id: 'defuse_2', code: 'defuse' }],
          players: [
            {
              id: 'p1',
              alive: true,
              hand: [
                { id: 'defuse_1', code: 'defuse' },
                { id: 'blind_0', code: 'blind', category: 'blind' },
              ],
            },
          ],
        },
        version: 4,
      },
    });
    assert.ok(snap);
    assert.equal(snap.roomCode, 'EK2026');
    assert.equal(snap.gameState?.bombChancePct, 30);
    assert.equal(snap.gameState?.rules.turnTimeoutSec, 30);
    assert.equal(snap.gameState?.pendingAction?.kind, 'play_combo');
    assert.equal(snap.gameState?.pendingAction?.comboKind, 'pair');
    assert.equal(snap.gameState?.pendingAction?.lastInterrupterId, 'bot_1');
    assert.deepEqual(snap.gameState?.pendingAction?.nopeChainActorIds, [
      'bot_1',
    ]);
    assert.equal(snap.gameState?.pendingActorId, 'p1');
    assert.equal(snap.gameState?.pendingTargetId, 'bot_1');
    assert.equal(snap.gameState?.pendingBombCard?.code, 'exploding_kitten');
    assert.equal(snap.gameState?.peekOwnerId, 'p1');
    assert.equal(snap.gameState?.players[0].hand[0].code, 'defuse');
    assert.equal(snap.gameState?.players[0].hand[1].blindHidden, true);

    const summary = normalizeKittensRoomSummary({
      id: 'room-1',
      roomCode: 'EK2026',
      mode: 'imploding',
      maxPlayers: 4,
      players: [{ displayName: 'HostCat', isHost: true, isAi: false }],
    });
    assert.equal(summary?.hostName, 'HostCat');

    const lb = normalizeKittensLeaderboardPayload(
      {
        entries: [{ playerId: 'u1', displayName: 'KingCat', eloRating: 1380 }],
        total: 1,
      },
      { mode: 'all', filter: 'all', limit: 20, offset: 0 },
    );
    assert.equal(lb.entries[0].eloRating, 1380);

    const hist = normalizeKittensHistoryPayload([
      {
        id: 'h1',
        roomCode: 'EK11',
        mode: 'classic',
        finalRank: 1,
        eloDelta: 24,
      },
    ]);
    assert.equal(hist[0].survived, true);
    assert.equal(normalizeKittensMatchState(null), null);
  });

  it('handles Bury hazard draw, Shuffle preserving faceUp Imploding, second-bomb Streaking overflow, Triple miss, and Emotes', () => {
    // 1. Bury draws an Exploding Kitten -> triggers Defuse immediately instead of awaiting_bury_place
    let s = buildControlledMatch({
      mode: 'chaos',
      playerCount: 2,
      hands: {
        0: [
          makeKittensCard('bury', 1),
          makeKittensCard('defuse', 1),
          makeKittensCard('shuffle', 1),
          makeKittensCard('tacocat', 1),
          makeKittensCard('tacocat', 2),
          makeKittensCard('tacocat', 3),
        ],
        1: [
          makeKittensCard('streaking_kitten', 1),
          makeKittensCard('exploding_kitten', 1),
          makeKittensCard('defuse', 2),
        ],
      },
      drawPile: [
        makeKittensCard('exploding_kitten', 2),
        makeKittensCard('imploding_kitten', 1, true),
        makeKittensCard('beard_cat', 1),
      ],
    });

    // Emote works in any phase
    const emoteRes = applyKittensAction(s, 'p1', {
      action: 'send_emote',
      emoteId: 'evil',
    });
    assert.equal(emoteRes.ok, true);
    assert.equal(emoteRes.state.lastEmote?.emoteId, 'evil');
    s = emoteRes.state;

    // Triple combo MISS (demanding rainbow_ralph which bot_1 does not hold)
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', {
        action: 'play_combo',
        cardIds: ['tacocat_1', 'tacocat_2', 'tacocat_3'],
        comboKind: 'triple',
        targetPlayerId: 'bot_1',
        requestedCode: 'rainbow_ralph',
      }).state,
    );
    assert.equal(s.lastCallout?.kind, 'combo_miss');
    assert.equal(s.players[1].hand.length, 3);

    // Shuffle preserves faceUp=true on imploding_kitten_1
    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', { action: 'play_card', cardId: 'shuffle_1' })
        .state,
    );
    const implodingAfterShuffle = s.drawPile.find(
      (c) => c.id === 'imploding_kitten_1',
    );
    assert.equal(implodingAfterShuffle?.faceUp, true);

    // Move exploding_kitten_2 to top so Bury draws a hazard directly
    const ekIdx = s.drawPile.findIndex((c) => c.id === 'exploding_kitten_2');
    const [ek2] = s.drawPile.splice(ekIdx, 1);
    s.drawPile.unshift(ek2);

    s = resolveNopeWindow(
      applyKittensAction(s, 'p1', { action: 'play_card', cardId: 'bury_1' })
        .state,
    );
    assert.equal(s.phase, 'awaiting_defuse_place');

    // Place bomb with random (-1) index -> passes turn to bot_1
    s = applyKittensAction(s, 'p1', {
      action: 'place_bomb',
      insertIndex: -1,
    }).state;
    assert.equal(s.phase, 'waiting_turn');
    assert.equal(s.currentPlayerId, 'bot_1');

    // Put exploding_kitten_2 on top for bot_1 (who ALREADY holds streaking_kitten + exploding_kitten_1!)
    // Drawing a SECOND exploding_kitten must trigger Defuse (cannot hold 2 bombs!)
    const ek2Idx = s.drawPile.findIndex((c) => c.id === 'exploding_kitten_2');
    const [ek2Top] = s.drawPile.splice(ek2Idx, 1);
    s.drawPile.unshift(ek2Top);

    const drawSecond = applyKittensAction(s, 'bot_1', { action: 'draw_card' });
    assert.equal(drawSecond.ok, true);
    assert.equal(drawSecond.state.phase, 'awaiting_defuse_place');
    assert.equal(verifyKittensConservation(drawSecond.state).valid, true);
  });
});

describe('Exploding Kittens 300-Match Randomized Conservation Fuzz Suite', () => {
  it('completes 300 full randomized matches (Classic/Imploding/Chaos, 2P-5P) with 100% card conservation on every tick', () => {
    const modes: readonly KittensMode[] = ['classic', 'imploding', 'chaos'];
    const diffs: readonly KittensDifficulty[] = ['easy', 'medium', 'hard'];
    let totalSteps = 0;

    for (let matchIdx = 0; matchIdx < 300; matchIdx += 1) {
      const mode = modes[matchIdx % modes.length];
      const playerCount = ((matchIdx % 4) + 2) as 2 | 3 | 4 | 5;
      const diff = diffs[matchIdx % diffs.length];

      let state = createKittensMatch({
        mode,
        playerCount,
        aiDifficulty: diff,
        tableTheme: getDefaultKittensThemeForMode(mode),
        avatarId: 'bomber',
        playerName: 'BotZero',
        seed: 202600 + matchIdx * 17,
      });

      // Make seat 0 AI as well so the whole match runs autonomously
      state.players[0].isAi = true;
      state.players[0].aiDifficulty = diff;

      const initCheck = verifyKittensConservation(state);
      assert.equal(
        initCheck.valid,
        true,
        `Match ${matchIdx} init conservation failed: ${JSON.stringify(initCheck)}`,
      );

      let steps = 0;
      let virtualNow = state.turnStartedAtMs + 100;
      while (state.phase !== 'match_over' && steps < 1200) {
        virtualNow += 500;
        const stepRes = stepKittensAiTurn(state, virtualNow);
        assert.equal(
          stepRes.acted,
          true,
          `Match ${matchIdx} (${mode}, ${playerCount}P) stalled at step ${steps}, phase=${state.phase}: ${stepRes.error}`,
        );
        state = stepRes.state;
        steps += 1;
        totalSteps += 1;

        const check = verifyKittensConservation(state);
        assert.equal(
          check.valid,
          true,
          `Match ${matchIdx} (${mode}, ${playerCount}P) step ${steps} conservation failed: ${JSON.stringify(check)}`,
        );
      }

      assert.equal(
        state.phase,
        'match_over',
        `Match ${matchIdx} (${mode}, ${playerCount}P) did not finish within 1200 steps`,
      );
      assert.ok(state.winnerId, `Match ${matchIdx} missing winnerId`);
      assert.equal(state.standings.length, playerCount);
      assert.equal(state.standings[0].rank, 1);
      assert.equal(state.standings[0].survived, true);
    }

    assert.ok(
      totalSteps >= 3000,
      `Expected >= 3000 total fuzz steps, got ${totalSteps}`,
    );
  });
});
