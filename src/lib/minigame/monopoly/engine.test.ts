import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { resolveSnowfallLayerConfig } from '@/lib/chat/snowfallLayer';
import { extractCoreLocaleSlice, extractRouteLocaleSlice } from '@/lib/i18n/core-extract';
import {
  type MonopolyGameState,
  type MonopolyRng,
  applyMonopolyAction,
  BOARD_ARTWORK,
  BOARD_TILES,
  calculateRent,
  canBuildOnTile,
  canDeclareBankruptcy,
  CARD_BY_ID,
  CHANCE_CARDS,
  COMMUNITY_CHEST_CARDS,
  computeLiquidationValue,
  createMonopolyGame,
  createSeededRng,
  formatVndK,
  getExpectedActorId,
  getMonopolyRoom,
  getMortgageTransferFee,
  getRuleMode,
  getTotalBankInventoryCheck,
  getUnmortgageCost,
  initOrFetchGuestSession,
  MONOPOLY_CONSTANTS,
  normalizeBackendGameState,
  normalizeRoomSnapshot,
  resolveCardSentiment,
  serializeActionForBackend,
  stepBotOnce,
  TOKEN_SPECS,
  VN_RULE_PRESETS,
} from '@/lib/minigame/monopoly';
import { isReservedUsername } from '@/lib/seo/site';

import { isSnowfallMiniGameSuppressed } from '@/components/winter-snowfall-throttle';

function createQueuedDiceRng(rolls: number[]): MonopolyRng {
  let idx = 0;
  return {
    next: () => 0.42,
    rollDie: () => {
      const val = rolls[idx % rolls.length] ?? 1;
      idx += 1;
      return val;
    },
  };
}

function createTwoPlayerTestGame(rng?: MonopolyRng): MonopolyGameState {
  return createMonopolyGame({
    skipRollOff: true,
    rng: rng ?? createSeededRng(101),
    players: [
      { id: 'p1', playerType: 'user', displayName: 'An', tokenId: 'nonla' },
      { id: 'p2', playerType: 'guest', displayName: 'Bình', tokenId: 'dragon' },
    ],
  });
}

function createThreePlayerTestGame(rng?: MonopolyRng): MonopolyGameState {
  return createMonopolyGame({
    skipRollOff: true,
    rng: rng ?? createSeededRng(202),
    players: [
      { id: 'p1', playerType: 'user', displayName: 'An', tokenId: 'nonla' },
      { id: 'p2', playerType: 'guest', displayName: 'Bình', tokenId: 'dragon' },
      { id: 'p3', playerType: 'bot', displayName: 'Chi', tokenId: 'coffee' },
    ],
  });
}

function collectJsonKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return prefix ? [prefix] : [];
  }
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...collectJsonKeys(v, next));
    } else {
      out.push(next);
    }
  }
  return out.sort();
}

describe('Vietnamese Monopoly 40-tile board data, decks, tokens, and assets', () => {
  it('defines exact 40 Vietnamese tiles, 16 Chance, 16 Community Chest, 6 tokens, and valid WebP paths', () => {
    assert.equal(BOARD_TILES.length, 40);
    assert.equal(BOARD_TILES[0].nameVi, 'Bắt Đầu');
    assert.equal(BOARD_TILES[1].nameVi, 'Chợ Nổi Cái Răng');
    assert.equal(BOARD_TILES[21].nameVi, 'Sa Pa - Fansipan');
    assert.equal(BOARD_TILES[39].nameVi, 'Landmark 81');
    assert.equal(BOARD_TILES[39].price, 4000);
    assert.deepEqual(BOARD_TILES[39].rents, [500, 2000, 6000, 14000, 17000, 20000]);

    assert.equal(CHANCE_CARDS.length, 16);
    assert.equal(COMMUNITY_CHEST_CARDS.length, 16);
    assert.equal(TOKEN_SPECS.length, 6);

    assert.equal(formatVndK(15_000), '15.000K');
    assert.equal(formatVndK(2_500, { compact: true }), '2,5 Tr');
    assert.equal(formatVndK(2_500, { compact: true, locale: 'en' }), '2.5M');

    const publicDir = path.resolve(process.cwd(), 'public');
    for (const artPath of Object.values(BOARD_ARTWORK)) {
      assert.equal(
        fs.existsSync(path.join(publicDir, artPath)),
        true,
        `Missing artwork on disk: ${artPath}`,
      );
    }
    for (const token of TOKEN_SPECS) {
      assert.equal(
        fs.existsSync(path.join(publicDir, token.imagePath)),
        true,
        `Missing token artwork on disk: ${token.imagePath}`,
      );
    }
    for (const tile of BOARD_TILES) {
      if (tile.artworkPath) {
        assert.equal(
          fs.existsSync(path.join(publicDir, tile.artworkPath)),
          true,
          `Missing tile artwork on disk: ${tile.artworkPath}`,
        );
      }
    }
  });
});

describe('All 15 Official Monopoly Rules & 15 Edge Cases', () => {
  it('1. resolves turn-order roll-off with tie re-rolls', () => {
    // p1 rolls 3+3=6, p2 rolls 4+2=6 (tie!), tie-breaker: p1 rolls 1+1=2, p2 rolls 5+6=11 -> p2 goes first!
    const rng = createQueuedDiceRng([3, 3, 4, 2, 1, 1, 5, 6]);
    const state = createMonopolyGame({
      rng,
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An' },
        { id: 'p2', playerType: 'guest', displayName: 'Bình' },
      ],
    });
    assert.equal(state.players[0].id, 'p2');
    assert.equal(state.players[0].seatIndex, 0);
    assert.equal(state.players[1].id, 'p1');
    assert.ok(state.events.filter((e) => e.type === 'roll_off').length >= 4);
  });

  it('2 & 3. enforces doubles extra turn, 3rd consecutive doubles -> Jail BEFORE moving (NO GO salary), and GO salary rules', () => {
    let state = createTwoPlayerTestGame();
    state.players[0].position = 37;
    const startingCash = state.players[0].cash;

    // 1st doubles: 1+1 = 2 -> lands on Landmark 81 (39)
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 1]));
    assert.equal(state.players[0].position, 39);
    assert.equal(state.players[0].doublesCount, 1);
    assert.equal(state.canRollAgain, true);
    assert.equal(state.phase, 'buy_decision');

    // Buy Landmark 81 -> returns to pre_roll because doubles!
    state = applyMonopolyAction(state, 'p1', { type: 'buy_property' });
    assert.equal(state.phase, 'pre_roll');
    assert.equal(state.players[0].cash, startingCash - 4000);

    // 2nd doubles: 2+2 = 4 -> passes GO (39 + 4 = 43 -> tile 3), collects +2000K!
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([2, 2]));
    assert.equal(state.players[0].position, 3);
    assert.equal(state.players[0].cash, startingCash - 4000 + 2000);
    assert.equal(state.players[0].doublesCount, 2);

    // Decline tile 3 and pass auction quickly to resume doubles roll
    state = applyMonopolyAction(state, 'p1', { type: 'decline_property' });
    state = applyMonopolyAction(state, 'p1', { type: 'auction_pass' });
    state = applyMonopolyAction(state, 'p2', { type: 'auction_pass' });
    assert.equal(state.phase, 'pre_roll');

    // Place p1 on tile 38 before 3rd doubles -> MUST go straight to Jail WITHOUT moving across GO!
    state.players[0].position = 38;
    const cashBeforeThirdDoubles = state.players[0].cash;
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([4, 4]));
    assert.equal(state.players[0].inJail, true);
    assert.equal(state.players[0].position, MONOPOLY_CONSTANTS.JAIL_TILE);
    assert.equal(state.players[0].cash, cashBeforeThirdDoubles, '3rd doubles must NOT collect GO salary');
    assert.equal(state.canRollAgain, false);
    assert.equal(state.phase, 'turn_end');
  });

  it('4. runs Mandatory Auction starting at 10K with decliner & jailed players eligible, and unsold on 0 bids', () => {
    let state = createThreePlayerTestGame();
    state.players[1].inJail = true;
    state.players[1].position = 10;

    // p1 lands on tile 3 (Dat Mui Ca Mau) and declines purchase
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(state.phase, 'buy_decision');
    state = applyMonopolyAction(state, 'p1', { type: 'decline_property' });
    assert.equal(state.phase, 'auction');
    assert.deepEqual(state.activeAuction?.activeBidderIds, ['p1', 'p2', 'p3']);

    // Decliner p1 bids 10K, Jailed player p2 outbids 50K, p3 passes, p1 passes -> p2 wins while in Jail!
    state = applyMonopolyAction(state, 'p1', { type: 'auction_bid', amount: 10 });
    state = applyMonopolyAction(state, 'p2', { type: 'auction_bid', amount: 50 });
    state = applyMonopolyAction(state, 'p3', { type: 'auction_pass' });
    state = applyMonopolyAction(state, 'p1', { type: 'auction_pass' });

    assert.equal(state.phase, 'turn_end');
    assert.equal(state.properties[3].ownerId, 'p2');
    assert.equal(state.players[1].cash, MONOPOLY_CONSTANTS.STARTING_CASH - 50);
  });

  it('5. computes exact rent: monopoly 2x even with mortgaged sibling, Railroads & Utilities counting mortgaged, CH06/07 2x RR, CH08 new 2d6*100K', () => {
    let state = createTwoPlayerTestGame();
    // Monopoly brown (1 & 3) owned by p2, with tile 3 mortgaged -> tile 1 STILL charges 2x base rent (40K)!
    state.properties[1].ownerId = 'p2';
    state.properties[3].ownerId = 'p2';
    state.properties[3].mortgaged = true;
    assert.equal(calculateRent(state, 1, 5), 40);
    assert.equal(calculateRent(state, 3, 5), 0);

    // Railroads: p2 owns 3 railroads (5, 15, 25) with 25 mortgaged -> landing on 5 pays 3-RR rent (1000K)!
    state.properties[5].ownerId = 'p2';
    state.properties[15].ownerId = 'p2';
    state.properties[25].ownerId = 'p2';
    state.properties[25].mortgaged = true;
    assert.equal(calculateRent(state, 5, 6), 1_000);
    assert.equal(calculateRent(state, 25, 6), 0);

    // Utilities: p2 owns both 12 & 28 with 28 mortgaged -> landing on 12 pays 100x dice!
    state.properties[12].ownerId = 'p2';
    state.properties[28].ownerId = 'p2';
    state.properties[28].mortgaged = true;
    assert.equal(calculateRent(state, 12, 8), 800);

    // CH06 Nearest Railroad from tile 36 -> pauses in card_reveal first, then on acknowledge_card
    // passes GO (+2000K) to Ga Ha Noi (tile 5) and pays 2x RR rent (2000K)!
    state.players[0].position = 34;
    state.chanceDeck = ['CH06'];
    const p1CashBefore = state.players[0].cash;
    const p2CashBefore = state.players[1].cash;
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 1]));
    assert.equal(state.phase, 'card_reveal');
    assert.equal(state.players[0].position, 36, 'Deferred card_reveal must not move player before acknowledge_card');
    assert.equal(state.lastDrawnCard?.card.id, 'CH06');
    assert.equal(state.lastDrawnCard?.sentiment, 'negative');
    state = applyMonopolyAction(state, 'p1', { type: 'acknowledge_card' });
    assert.equal(state.players[0].position, 5);
    assert.equal(state.players[0].cash, p1CashBefore + 2000 - 2000);
    assert.equal(state.players[1].cash, p2CashBefore + 2000);

    // CH08 Nearest Utility from tile 36 -> pauses in card_reveal, then on acknowledge_card moves to tile 12 (+2000K),
    // enters utility_card_roll, rolls fresh dice [5,5]=10 -> pays 1000K,
    // and fresh doubles [5,5] must NOT increment doublesCount or grant extra roll!
    state = createTwoPlayerTestGame();
    state.properties[12].ownerId = 'p2';
    state.players[0].position = 33;
    state.chanceDeck = ['CH08'];
    const c1 = state.players[0].cash;
    const c2 = state.players[1].cash;
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(state.phase, 'card_reveal');
    assert.equal(state.lastDrawnCard?.card.id, 'CH08');
    state = applyMonopolyAction(state, 'p1', { type: 'acknowledge_card' });
    assert.equal(state.players[0].position, 12);
    assert.equal(state.phase, 'utility_card_roll');
    assert.equal(state.pendingUtilityRoll, true);
    state = applyMonopolyAction(state, 'p1', { type: 'roll_utility_dice' }, createQueuedDiceRng([5, 5]));
    assert.equal(state.pendingUtilityRoll, false);
    assert.equal(state.players[0].cash, c1 + 2000 - 1000);
    assert.equal(state.players[1].cash, c2 + 1000);
    assert.equal(state.canRollAgain, false, 'CH08 utility roll doubles must NOT grant extra turn');
    assert.equal(state.players[0].doublesCount, 0);
  });

  it('6. enforces strict 32-house / 12-hotel bank supply, even building, and hotel downgrade under housing shortage', () => {
    let state = createTwoPlayerTestGame();
    // Give p1 brown monopoly (1 & 3)
    state.properties[1].ownerId = 'p1';
    state.properties[3].ownerId = 'p1';
    state.players[0].cash = 50_000;

    // Cannot build if any tile in group is mortgaged
    state.properties[3].mortgaged = true;
    assert.equal(canBuildOnTile(state, 'p1', 1).allowed, false);
    state.properties[3].mortgaged = false;

    // Even build: build 1 on tile 1 -> cannot build 2nd on tile 1 before tile 3 has 1
    state = applyMonopolyAction(state, 'p1', { type: 'build_house', tileIndex: 1 });
    assert.equal(canBuildOnTile(state, 'p1', 1).reason, 'even_build_required');

    // Build both up to Hotels (4 houses each -> upgrade both to Hotel)
    for (let i = 0; i < 3; i += 1) {
      state = applyMonopolyAction(state, 'p1', { type: 'build_house', tileIndex: 3 });
      state = applyMonopolyAction(state, 'p1', { type: 'build_house', tileIndex: 1 });
    }
    state = applyMonopolyAction(state, 'p1', { type: 'build_house', tileIndex: 3 });
    assert.equal(state.properties[1].houses, 4);
    assert.equal(state.properties[3].houses, 4);
    assert.equal(state.bankHousesRemaining, 24);

    // Upgrade tile 1 to Hotel -> consumes 1 hotel, returns 4 houses to bank!
    state = applyMonopolyAction(state, 'p1', { type: 'build_house', tileIndex: 1 });
    assert.equal(state.properties[1].hotel, true);
    assert.equal(state.properties[1].houses, 0);
    assert.equal(state.bankHotelsRemaining, 11);
    assert.equal(state.bankHousesRemaining, 28);

    // Upgrade tile 3 to Hotel as well
    state = applyMonopolyAction(state, 'p1', { type: 'build_house', tileIndex: 3 });
    assert.equal(state.properties[3].hotel, true);
    assert.equal(state.bankHotelsRemaining, 10);
    assert.equal(state.bankHousesRemaining, 32);

    // Simulate housing shortage: put 32 houses on other properties so bankHousesRemaining = 0!
    const otherTiles = [6, 8, 9, 11, 13, 14, 16, 18];
    for (const idx of otherTiles) {
      state.properties[idx].ownerId = 'p2';
      state.properties[idx].houses = 4;
    }
    state.bankHousesRemaining = 0;
    const invBefore = getTotalBankInventoryCheck(state);
    assert.equal(invBefore.housesValid, true);
    assert.equal(invBefore.hotelsValid, true);

    // Downgrade Hotel on tile 1 with 0 bank houses available -> must liquidate BOTH hotels evenly to 0 houses!
    const cashBeforeSell = state.players[0].cash;
    state = applyMonopolyAction(state, 'p1', { type: 'sell_house', tileIndex: 1 });
    assert.equal(state.properties[1].hotel, false);
    assert.equal(state.properties[1].houses, 0);
    assert.equal(state.properties[3].hotel, false);
    assert.equal(state.properties[3].houses, 0);
    assert.equal(state.bankHotelsRemaining, 12);
    assert.equal(state.bankHousesRemaining, 0);
    // 10 total building levels demolished * 250K (50% of 500K) = +2,500K refund!
    assert.equal(state.players[0].cash, cashBeforeSell + 2_500);
    const invAfter = getTotalBankInventoryCheck(state);
    assert.equal(invAfter.housesValid, true);
    assert.equal(invAfter.hotelsValid, true);
  });

  it('7. enforces 10% Mortgage Transfer Interest Fee on trade & cascade bankruptcy on creditor inheritance', () => {
    let state = createTwoPlayerTestGame();
    state.properties[39].ownerId = 'p1'; // Landmark 81: mortgage 2000K, 10% fee = 200K, 110% = 2200K
    state.properties[39].mortgaged = true;
    assert.equal(getMortgageTransferFee(39), 200);
    assert.equal(getUnmortgageCost(39), 2200);

    // Trade mortgaged Landmark 81 to p2 -> triggers pending mortgage_transfer!
    state = applyMonopolyAction(state, 'p1', {
      type: 'propose_trade',
      toPlayerId: 'p2',
      offerCash: 0,
      requestCash: 100,
      offerTiles: [39],
      requestTiles: [],
      offerGoojf: 0,
      requestGoojf: 0,
    });
    const tradeId = state.activeTrade?.id ?? '';
    assert.ok(tradeId);
    state = applyMonopolyAction(state, 'p2', { type: 'accept_trade', tradeId });
    assert.equal(state.phase, 'mortgage_transfer');
    assert.equal(state.pendingMortgageTransfers.length, 1);

    // p2 chooses unmortgage_now -> pays 2200K and property becomes unmortgaged!
    const p2CashBefore = state.players[1].cash;
    const transferId = state.pendingMortgageTransfers[0].id;
    state = applyMonopolyAction(state, 'p2', {
      type: 'resolve_mortgage_transfer',
      transferId,
      choice: 'unmortgage_now',
    });
    assert.equal(state.properties[39].mortgaged, false);
    assert.equal(state.players[1].cash, p2CashBefore - 2200);
    assert.equal(state.phase, 'pre_roll');

    // Cascade Bankruptcy test (3 players): p1 owes p2 500K, goes bankrupt to p2 holding mortgaged Landmark 81 (10% fee = 200K),
    // while p2 has 50K cash and no other assets -> p2 inherits mortgaged tile, cannot pay 200K 10% fee -> cascade bankrupts to Bank!
    let cascade = createThreePlayerTestGame();
    cascade.properties[39].ownerId = 'p1';
    cascade.properties[39].mortgaged = true;
    cascade.players[0].cash = 0;
    cascade.players[1].cash = 50;
    cascade.phase = 'debt_resolution';
    cascade.pendingDebt = {
      id: 'd_cascade',
      debtorId: 'p1',
      creditorId: 'p2',
      amount: 500,
      reason: 'Rent',
      resumePhase: 'turn_end',
    };

    cascade = applyMonopolyAction(cascade, 'p1', { type: 'declare_bankruptcy' });
    assert.equal(cascade.players[0].bankrupt, true);
    assert.equal(cascade.phase, 'mortgage_transfer');
    assert.equal(cascade.pendingMortgageTransfers[0].playerId, 'p2');

    const mtId = cascade.pendingMortgageTransfers[0].id;
    cascade = applyMonopolyAction(cascade, 'p2', {
      type: 'resolve_mortgage_transfer',
      transferId: mtId,
      choice: 'keep_mortgaged',
    });
    assert.equal(cascade.phase, 'debt_resolution');
    assert.equal(cascade.pendingDebt?.debtorId, 'p2');
    assert.equal(cascade.pendingDebt?.amount, 200);
    assert.equal(canDeclareBankruptcy(cascade, 'p2'), true);

    cascade = applyMonopolyAction(cascade, 'p2', { type: 'declare_bankruptcy' });
    assert.equal(cascade.players[1].bankrupt, true);
    assert.equal(cascade.phase, 'game_over');
    assert.equal(cascade.winnerId, 'p3');
  });

  it('8. supports all 3 Jail exit paths, exact GOOJF deck return, no extra turn on jail doubles, and 3rd failed roll forced bail', () => {
    // Path A: Pay 500K bail before roll -> doubles grants extra roll!
    let s1 = createTwoPlayerTestGame();
    s1.players[0].inJail = true;
    s1.players[0].position = 10;
    s1.phase = 'jail_decision';
    s1 = applyMonopolyAction(s1, 'p1', { type: 'pay_jail_bail' });
    assert.equal(s1.players[0].inJail, false);
    assert.equal(s1.phase, 'pre_roll');
    s1 = applyMonopolyAction(s1, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([2, 2]));
    assert.equal(s1.canRollAgain, true, 'Doubles after paying bail must grant extra turn');

    // Path B: Use GOOJF card -> returns to exact origin deck (CH10 -> chanceDeck)
    let s2 = createTwoPlayerTestGame();
    s2.chanceDeck = s2.chanceDeck.filter((id) => id !== 'CH10');
    s2.players[0].goojfCards = ['chance'];
    s2.players[0].inJail = true;
    s2.players[0].position = 10;
    s2.phase = 'jail_decision';
    s2 = applyMonopolyAction(s2, 'p1', { type: 'use_jail_card' });
    assert.equal(s2.players[0].inJail, false);
    assert.equal(s2.players[0].goojfCards.length, 0);
    assert.equal(s2.chanceDeck.includes('CH10'), true);

    // Path C: Roll doubles in Jail -> leaves Jail, moves, NO extra turn!
    let s3 = createTwoPlayerTestGame();
    s3.players[0].inJail = true;
    s3.players[0].position = 10;
    s3.phase = 'jail_decision';
    s3 = applyMonopolyAction(s3, 'p1', { type: 'roll_jail_doubles' }, createQueuedDiceRng([3, 3]));
    assert.equal(s3.players[0].inJail, false);
    assert.equal(s3.players[0].position, 16);
    assert.equal(s3.canRollAgain, false, 'Rolling doubles to exit Jail grants NO extra turn');

    // Path D: 3rd failed roll -> forced 500K bail + move by that exact roll!
    let s4 = createTwoPlayerTestGame();
    s4.players[0].inJail = true;
    s4.players[0].jailTurns = 2;
    s4.players[0].position = 10;
    s4.phase = 'jail_decision';
    const cashBefore = s4.players[0].cash;
    s4 = applyMonopolyAction(s4, 'p1', { type: 'roll_jail_doubles' }, createQueuedDiceRng([1, 3]));
    assert.equal(s4.players[0].inJail, false);
    assert.equal(s4.players[0].position, 14);
    assert.equal(s4.players[0].cash, cashBefore - 500);
  });

  it('9. executes CH11 tile 36 -> 33 Khi Van double card_reveal pause, locked CH13 repairs, and multi-creditor CH15 bankruptcy', () => {
    // CH11 chain draw: tile 36 -> pause #1 (CH11) -> acknowledge -> tile 33 (Khi Van) -> pause #2 (CC02) -> acknowledge -> +2000K!
    let s1 = createTwoPlayerTestGame();
    s1.players[0].position = 33;
    s1.chanceDeck = ['CH11'];
    s1.communityDeck = ['CC02'];
    const cashStart = s1.players[0].cash;
    s1 = applyMonopolyAction(s1, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(s1.phase, 'card_reveal');
    assert.equal(s1.lastDrawnCard?.card.id, 'CH11');
    assert.equal(s1.lastDrawnCard?.tileIndex, 36);
    assert.equal(s1.players[0].position, 36);
    // Block trade/end_turn during card_reveal
    assert.throws(() => applyMonopolyAction(s1, 'p1', { type: 'end_turn' }));
    // Acknowledge CH11 -> moves back 3 to tile 33 (Khi Van) and pauses a 2nd time!
    s1 = applyMonopolyAction(s1, 'p1', { type: 'acknowledge_card' });
    assert.equal(s1.players[0].position, 33);
    assert.equal(s1.phase, 'card_reveal');
    assert.equal(s1.lastDrawnCard?.card.id, 'CC02');
    assert.equal(s1.lastDrawnCard?.tileIndex, 33);
    assert.equal(s1.lastDrawnCard?.sentiment, 'positive');
    assert.equal(s1.players[0].cash, cashStart, 'CC02 cash must not apply until 2nd acknowledge_card');
    s1 = applyMonopolyAction(s1, 'p1', { type: 'acknowledge_card' });
    assert.equal(s1.players[0].cash, cashStart + 2000);
    assert.equal(s1.phase, 'turn_end');

    // CH13 repair fee locked at draw time (selling houses during debt_resolution cannot reduce debt!)
    let s2 = createTwoPlayerTestGame();
    s2.properties[1].ownerId = 'p1';
    s2.properties[3].ownerId = 'p1';
    s2.properties[1].houses = 4;
    s2.properties[3].houses = 4;
    s2.bankHousesRemaining = 24;
    s2.players[0].cash = 100;
    s2.players[0].position = 4;
    s2.chanceDeck = ['CH13']; // 8 houses * 250K = 2000K locked!
    s2 = applyMonopolyAction(s2, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(s2.phase, 'card_reveal');
    s2 = applyMonopolyAction(s2, 'p1', { type: 'acknowledge_card' });
    assert.equal(s2.phase, 'debt_resolution');
    assert.equal(s2.pendingDebt?.amount, 2000);
    assert.equal(s2.pendingDebt?.cardLocked, true);
    s2 = applyMonopolyAction(s2, 'p1', { type: 'sell_house', tileIndex: 1 });
    assert.equal(s2.pendingDebt?.amount, 2000, 'Locked CH13 repair fee must NOT decrease when houses are sold');

    // CH15 Chairman multi-creditor bankruptcy: splits cash among opponents and auctions debtor properties!
    let s3 = createThreePlayerTestGame();
    s3.players[0].position = 4;
    s3.players[0].cash = 200;
    s3.properties[1].ownerId = 'p1';
    s3.properties[1].mortgaged = true;
    s3.chanceDeck = ['CH15']; // 500K * 2 opponents = 1000K debt (> 200K liquidation value)
    const p2Before = s3.players[1].cash;
    const p3Before = s3.players[2].cash;
    s3 = applyMonopolyAction(s3, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(s3.phase, 'card_reveal');
    s3 = applyMonopolyAction(s3, 'p1', { type: 'acknowledge_card' });
    assert.equal(s3.phase, 'debt_resolution');
    assert.equal(s3.pendingDebt?.creditorSplit?.length, 2);
    s3 = applyMonopolyAction(s3, 'p1', { type: 'declare_bankruptcy' });
    assert.equal(s3.players[0].bankrupt, true);
    assert.equal(s3.players[1].cash, p2Before + 100);
    assert.equal(s3.players[2].cash, p3Before + 100);
    assert.equal(s3.phase, 'auction', 'Multi-creditor bankruptcy must auction unmortgaged properties');
    assert.equal(s3.activeAuction?.tileIndex, 1);
    assert.equal(s3.properties[1].mortgaged, false);
  });

  it('10 & 11. blocks trading color groups with buildings, blocks fake bankruptcy, and runs sequential Bank Bankruptcy auctions', () => {
    let state = createThreePlayerTestGame();
    state.properties[1].ownerId = 'p1';
    state.properties[3].ownerId = 'p1';
    state.properties[1].houses = 1;
    state.bankHousesRemaining = 31;

    // Trading tile 3 forbidden while sibling tile 1 has a house!
    assert.throws(() => {
      applyMonopolyAction(state, 'p1', {
        type: 'propose_trade',
        toPlayerId: 'p2',
        offerCash: 0,
        requestCash: 100,
        offerTiles: [3],
        requestTiles: [],
        offerGoojf: 0,
        requestGoojf: 0,
      });
    });

    // Anti-fake-bankruptcy: p1 owes Bank 2000K, has cash 100K + properties worth > 2000K -> MUST block bankruptcy!
    state.players[0].cash = 100;
    state.properties[39].ownerId = 'p1'; // mortgage value 2000K!
    state.phase = 'debt_resolution';
    state.pendingDebt = {
      id: 'd_fake',
      debtorId: 'p1',
      creditorId: null,
      amount: 2000,
      reason: 'Thuế Thu Nhập',
      resumePhase: 'turn_end',
    };
    assert.ok(computeLiquidationValue(state, 'p1') >= 2000);
    assert.equal(canDeclareBankruptcy(state, 'p1'), false);
    assert.throws(() => {
      applyMonopolyAction(state, 'p1', { type: 'declare_bankruptcy' });
    });

    // Increase debt to 5000K so bankruptcy IS legal -> sequential Bank Auctions for tiles [1, 3, 39]!
    state.pendingDebt.amount = 5000;
    assert.equal(canDeclareBankruptcy(state, 'p1'), true);
    state = applyMonopolyAction(state, 'p1', { type: 'declare_bankruptcy' });
    assert.equal(state.players[0].bankrupt, true);
    assert.equal(state.bankHousesRemaining, 32, 'Bankruptcy must return debtor houses to Bank');
    assert.equal(state.phase, 'auction');
    assert.equal(state.activeAuction?.tileIndex, 1);
    assert.deepEqual(state.activeAuction?.queueRemainingTileIndices, [3, 39]);

    // Resolve auction #1 -> immediately advances to auction #2 (tile 3)!
    state = applyMonopolyAction(state, 'p2', { type: 'auction_bid', amount: 100 });
    state = applyMonopolyAction(state, 'p3', { type: 'auction_pass' });
    assert.equal(state.properties[1].ownerId, 'p2');
    assert.equal(state.phase, 'auction');
    assert.equal(state.activeAuction?.tileIndex, 3);
  });

  it('12. supports optional house rules (freeParkingPot, doubleGoSalary, turnLimit) and Backend Adapter roundtrip', () => {
    let state = createMonopolyGame({
      skipRollOff: true,
      rules: { freeParkingPot: true, doubleGoSalary: true, turnLimit: 60 },
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An' },
        { id: 'p2', playerType: 'guest', displayName: 'Bình' },
      ],
    });
    assert.equal(state.ruleMode, 'house');

    // Land on Income Tax (tile 4) -> 2000K enters Free Parking pot!
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 3]));
    assert.equal(state.freeParkingPot, 2000);
    state = applyMonopolyAction(state, 'p1', { type: 'end_turn' });

    // p2 lands on Free Parking (tile 20) -> collects 2000K pot!
    state.players[1].position = 16;
    const p2Before = state.players[1].cash;
    state = applyMonopolyAction(state, 'p2', { type: 'roll_dice' }, createQueuedDiceRng([1, 3]));
    assert.equal(state.players[1].cash, p2Before + 2000);
    assert.equal(state.freeParkingPot, 0);

    // Double GO Salary on exact land (pos 36 + 4 = 0 -> +4000K!)
    state = applyMonopolyAction(state, 'p2', { type: 'end_turn' });
    state.players[0].position = 36;
    const p1Before = state.players[0].cash;
    state = applyMonopolyAction(state, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 3]));
    assert.equal(state.players[0].position, 0);
    assert.equal(state.players[0].cash, p1Before + 4000);

    // Backend Adapter checks
    const goPayload = {
      id: 'g1',
      mode: 'online',
      phase: 'buy_or_auction',
      currentPlayerIdx: 0,
      bankHouses: 30,
      bankHotels: 11,
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An', tokenId: 'nonla', cash: 12000, position: 1 },
      ],
      properties: {
        '1': { tileId: 1, ownerId: 'p1', houses: 5, mortgaged: false },
      },
      pendingBuyTileId: 3,
      events: [{ seq: 1, type: 'dice_rolled', message: 'Test' }],
    };
    const normalized = normalizeBackendGameState(goPayload);
    assert.ok(normalized);
    assert.equal(normalized.phase, 'buy_decision');
    assert.equal(normalized.bankHousesRemaining, 30);
    assert.equal(normalized.properties[1].hotel, true);
    assert.equal(normalized.properties[1].houses, 0);
    assert.equal(normalized.pendingBuyTileIndex, 3);
    assert.deepEqual(serializeActionForBackend({ type: 'pay_jail_bail' }), { type: 'pay_bail' });
    assert.deepEqual(serializeActionForBackend({ type: 'build_house', tileIndex: 39 }), {
      type: 'build_house',
      tileId: 39,
    });
  });

  it('13. verifies 1:1 Go card IDs, Go event normalization, CC09 multi-debtor queue, CH15 unmortgaged split, asset/trade debt guards, and JSON 404 online handling', async () => {
    // 1. Verify exact 1:1 Go cards_vn.go alignment on CH09/CH12 and CC11/CC12/CC13
    assert.equal(CARD_BY_ID.CH09.effect, 'collect_bank');
    assert.equal(CARD_BY_ID.CH09.amount, 500);
    assert.equal(CARD_BY_ID.CH12.effect, 'go_to_jail');
    assert.equal(CARD_BY_ID.CC11.effect, 'pay_bank');
    assert.equal(CARD_BY_ID.CC11.amount, 500);
    assert.equal(CARD_BY_ID.CC12.effect, 'collect_bank');
    assert.equal(CARD_BY_ID.CC12.amount, 250);
    assert.equal(CARD_BY_ID.CC13.effect, 'pay_bank');
    assert.equal(CARD_BY_ID.CC13.amount, 1000);

    // 2. Defensive Go event type normalization & room isPrivate field
    const normalizedEventsState = normalizeBackendGameState({
      id: 'g2',
      phase: 'post_roll',
      players: [{ id: 'p1', playerType: 'user', displayName: 'An', tokenId: 'nonla', cash: 10000, position: 0 }],
      properties: {},
      events: [
        { seq: 1, type: 'go_salary', message: 'GO' },
        { seq: 2, type: 'rent_charged', message: 'Rent' },
        { seq: 3, type: 'build_house', message: 'Build' },
        { seq: 4, type: 'sell_house_shortage', message: 'Sell' },
        { seq: 5, type: 'mortgage', message: 'Mort' },
        { seq: 6, type: 'unmortgage', message: 'Unmort' },
        { seq: 7, type: 'mortgage_transfer_fee', message: 'Fee' },
        { seq: 8, type: 'auction_no_bids', message: 'Unsold' },
        { seq: 9, type: 'jail_bail_paid', message: 'Bail' },
        { seq: 10, type: 'bankruptcy_creditor', message: 'Bankrupt' },
        { seq: 11, type: 'free_parking_pot', message: 'Pot' },
        { seq: 12, type: 'tax_due', message: 'Tax' },
      ],
    });
    assert.deepEqual(
      normalizedEventsState?.events.map((e) => e.type),
      [
        'passed_go',
        'rent_paid',
        'house_built',
        'house_sold',
        'property_mortgaged',
        'property_unmortgaged',
        'mortgage_transfer_resolved',
        'auction_unsold',
        'left_jail',
        'player_bankrupt',
        'free_parking_won',
        'tax_paid',
      ],
    );
    const privRoom = normalizeRoomSnapshot({ id: 'r1', code: 'ABC123', isPrivate: true, players: [] });
    assert.equal(privRoom?.isPrivate, true);

    // 3. CC09 Birthday multi-debtor queue: BOTH broke opponents settle sequentially!
    let cc09 = createThreePlayerTestGame();
    cc09.players[0].position = 14;
    cc09.players[1].cash = 20;
    cc09.players[2].cash = 30;
    cc09.communityDeck = ['CC09'];
    cc09 = applyMonopolyAction(cc09, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(cc09.phase, 'card_reveal');
    cc09 = applyMonopolyAction(cc09, 'p1', { type: 'acknowledge_card' });
    assert.equal(cc09.phase, 'debt_resolution');
    assert.equal(cc09.pendingDebt?.debtorId, 'p2');
    assert.equal(cc09.pendingDebtQueue?.length, 1);
    assert.equal(cc09.pendingDebtQueue?.[0].debtorId, 'p3');
    // p2 goes bankrupt -> p3's queued debt activates automatically!
    cc09 = applyMonopolyAction(cc09, 'p2', { type: 'declare_bankruptcy' });
    assert.equal(cc09.players[1].bankrupt, true);
    assert.equal(cc09.phase, 'debt_resolution');
    assert.equal(cc09.pendingDebt?.debtorId, 'p3');
    // p3 goes bankrupt -> p1 is sole survivor -> game_over!
    cc09 = applyMonopolyAction(cc09, 'p3', { type: 'declare_bankruptcy' });
    assert.equal(cc09.phase, 'game_over');
    assert.equal(cc09.winnerId, 'p1');

    // 4. CH15 Multi-creditor bankruptcy mortgages unmortgaged tiles into creditor payout pool before bank auctions!
    let ch15 = createThreePlayerTestGame();
    ch15.players[0].position = 4;
    ch15.players[0].cash = 200;
    ch15.properties[1].ownerId = 'p1'; // unmortgaged Brown (mortgage = 300K) -> liquidation = 500K < 1000K debt!
    ch15.properties[1].mortgaged = false;
    ch15.chanceDeck = ['CH15'];
    const p2Start = ch15.players[1].cash;
    const p3Start = ch15.players[2].cash;
    ch15 = applyMonopolyAction(ch15, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(ch15.phase, 'card_reveal');
    ch15 = applyMonopolyAction(ch15, 'p1', { type: 'acknowledge_card' });
    ch15 = applyMonopolyAction(ch15, 'p1', { type: 'declare_bankruptcy' });
    // 200K cash + 300K mortgage value = 500K split evenly = +250K each!
    assert.equal(ch15.players[1].cash, p2Start + 250);
    assert.equal(ch15.players[2].cash, p3Start + 250);
    assert.equal(ch15.phase, 'auction');
    assert.equal(ch15.properties[1].mortgaged, false);

    // 5. Asset build/unmortgage guards + debtor trade during debt_resolution & asset mgmt in buy_decision
    let guard = createTwoPlayerTestGame();
    guard.properties[1].ownerId = 'p1';
    guard.properties[3].ownerId = 'p1';
    guard.properties[5].ownerId = 'p1';
    guard.properties[5].mortgaged = true;
    // Allowed during buy_decision!
    guard.phase = 'buy_decision';
    guard.pendingBuyTileIndex = 6;
    guard = applyMonopolyAction(guard, 'p1', { type: 'build_house', tileIndex: 1 });
    assert.equal(guard.properties[1].houses, 1);

    // Blocked during debt_resolution, while debtor trade IS allowed to raise cash!
    guard.players[0].cash = 100;
    guard.phase = 'debt_resolution';
    guard.pendingDebt = {
      id: 'd_guard',
      debtorId: 'p1',
      creditorId: null,
      amount: 1000,
      reason: 'Tax',
      resumePhase: 'turn_end',
    };
    assert.throws(() =>
      applyMonopolyAction(guard, 'p1', { type: 'build_house', tileIndex: 3 }),
    );
    assert.throws(() =>
      applyMonopolyAction(guard, 'p1', { type: 'unmortgage_property', tileIndex: 5 }),
    );
    // Debtor proposes trade selling tile 5 (mortgaged) for 1500K cash to pay debt
    guard = applyMonopolyAction(guard, 'p1', {
      type: 'propose_trade',
      toPlayerId: 'p2',
      offerCash: 0,
      requestCash: 1500,
      offerTiles: [5],
      requestTiles: [],
      offerGoojf: 0,
      requestGoojf: 0,
    });
    assert.equal(guard.phase, 'trade_pending');
    const trId = guard.activeTrade?.id ?? '';
    guard = applyMonopolyAction(guard, 'p2', { type: 'accept_trade', tradeId: trId });
    assert.equal(guard.phase, 'debt_resolution');
    assert.equal(guard.players[0].cash, 1600);
    guard = applyMonopolyAction(guard, 'p1', { type: 'pay_debt' });
    // After debt paid, p2's pending 10% mortgage transfer for tile 5 activates cleanly (zero deadlock!)
    assert.equal(guard.phase, 'mortgage_transfer');
    assert.equal(guard.pendingMortgageTransfers[0]?.playerId, 'p2');

    // 6. JSON 404 is treated as online domain error (NOT offline), and stale guest token triggers POST re-provision!
    const origFetch = globalThis.fetch;
    let callIdx = 0;
    globalThis.fetch = (async (_input: unknown, init?: { method?: string }) => {
      callIdx += 1;
      if (init?.method === 'GET' && callIdx === 1) {
        return new Response(JSON.stringify({ message: 'Guest not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            profile: { id: 'g_fresh', displayName: 'Fresh Guest', avatarSeed: 'seed1' },
            guestToken: 'tok_fresh',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ message: 'Room not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const guestRes = await initOrFetchGuestSession({ guestToken: 'stale_tok' });
      assert.equal(guestRes.offline, false);
      assert.equal(guestRes.profile.id, 'g_fresh');
      assert.equal(guestRes.guestToken, 'tok_fresh');

      const missingRoom = await getMonopolyRoom('ZZZZZZ');
      assert.equal(missingRoom.offline, false);
      assert.equal(missingRoom.room, null);
      assert.equal(missingRoom.error, 'Room not found');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
  it('14. enforces explicit jail_entry_confirm (NEVER auto-uses GOOJF) across all 3 triggers: Tile 30, CH12/CC06, and 3rd doubles', () => {
    // Trigger 1: Tile 30 Go To Jail -> Use GOOJF -> Tile 10 Just Visiting, inJail=false, returns card to origin deck
    let t1 = createTwoPlayerTestGame();
    t1.chanceDeck = t1.chanceDeck.filter((id) => id !== 'CH10');
    t1.players[0].goojfCards = ['chance'];
    t1.players[0].position = 27;
    t1 = applyMonopolyAction(t1, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(t1.phase, 'jail_entry_confirm');
    assert.equal(t1.pendingJailEntry?.source, 'go_to_jail_tile');
    assert.equal(t1.pendingJailEntry?.goojfCount, 1);
    assert.equal(t1.players[0].goojfCards.length, 1, 'GOOJF must NOT be auto-consumed');
    assert.equal(t1.events.some((e) => e.type === 'jail_entry_prompt'), true);
    // Block trading away GOOJF during jail_entry_confirm!
    assert.throws(() =>
      applyMonopolyAction(t1, 'p1', {
        type: 'propose_trade',
        toPlayerId: 'p2',
        offerCash: 0,
        requestCash: 100,
        offerTiles: [],
        requestTiles: [],
        offerGoojf: 1,
        requestGoojf: 0,
      }),
    );
    t1 = applyMonopolyAction(t1, 'p1', { type: 'confirm_jail_use_goojf' });
    assert.equal(t1.phase, 'turn_end');
    assert.equal(t1.players[0].inJail, false);
    assert.equal(t1.players[0].position, MONOPOLY_CONSTANTS.JAIL_TILE);
    assert.equal(t1.players[0].goojfCards.length, 0);
    assert.equal(t1.chanceDeck.includes('CH10'), true);
    assert.equal(t1.pendingJailEntry, null);

    // Trigger 2: Card CC06 Go To Jail -> Keep GOOJF -> enters Jail with card preserved!
    let t2 = createTwoPlayerTestGame();
    t2.communityDeck = ['CC06'];
    t2.players[0].goojfCards = ['community_chest'];
    t2.players[0].position = 0;
    t2 = applyMonopolyAction(t2, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 1]));
    assert.equal(t2.phase, 'card_reveal');
    t2 = applyMonopolyAction(t2, 'p1', { type: 'acknowledge_card' });
    assert.equal(t2.phase, 'jail_entry_confirm');
    assert.equal(t2.pendingJailEntry?.source, 'card');
    assert.equal(t2.pendingJailEntry?.cardId, 'CC06');
    t2 = applyMonopolyAction(t2, 'p1', { type: 'confirm_jail_enter' });
    assert.equal(t2.phase, 'turn_end');
    assert.equal(t2.players[0].inJail, true);
    assert.equal(t2.players[0].position, MONOPOLY_CONSTANTS.JAIL_TILE);
    assert.deepEqual(t2.players[0].goojfCards, ['community_chest']);
    assert.equal(t2.events.some((e) => e.type === 'sent_to_jail'), true);

    // Trigger 3: 3rd consecutive doubles -> prompts jail_entry_confirm!
    let t3 = createTwoPlayerTestGame();
    t3.players[0].goojfCards = ['chance'];
    t3.players[0].doublesCount = 2;
    t3.players[0].position = 38;
    const cashBefore = t3.players[0].cash;
    t3 = applyMonopolyAction(t3, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([3, 3]));
    assert.equal(t3.phase, 'jail_entry_confirm');
    assert.equal(t3.pendingJailEntry?.source, 'three_doubles');
    assert.equal(t3.players[0].cash, cashBefore, '3rd doubles must never grant GO salary');
    t3 = applyMonopolyAction(t3, 'p1', { type: 'confirm_jail_use_goojf' });
    assert.equal(t3.players[0].inJail, false);
    assert.equal(t3.players[0].position, 10);
    assert.equal(t3.canRollAgain, false);
  });

  it('15. implements all 4 Authentic Vietnamese Rules, dynamic card sentiments, getRuleMode purity, and Backend Adapter parity', () => {
    // A. Rule mode purity across all 7 toggles
    assert.equal(getRuleMode(VN_RULE_PRESETS[0].rules), 'official');
    assert.equal(getRuleMode(VN_RULE_PRESETS[1].rules), 'house');
    assert.equal(getRuleMode(VN_RULE_PRESETS[2].rules), 'house');
    assert.equal(
      getRuleMode({ freeParkingPot: false, doubleGoSalary: false, turnLimit: 0, incomeTaxChoice: true }),
      'house',
    );
    assert.equal(
      getRuleMode({ freeParkingPot: false, doubleGoSalary: false, turnLimit: 35 }),
      'house',
    );

    // B. All 32 cards tagged + dynamic resolveCardSentiment
    for (const card of [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS]) {
      assert.ok(
        card.sentiment === 'positive' || card.sentiment === 'negative' || card.sentiment === 'neutral',
        `Card ${card.id} missing valid sentiment`,
      );
    }
    const sentState = createTwoPlayerTestGame();
    sentState.players[0].position = 7;
    assert.equal(resolveCardSentiment(sentState, CARD_BY_ID.CH04, 'p1'), 'positive', 'Unowned Landmark 81 is positive');
    sentState.properties[39].ownerId = 'p2';
    assert.equal(resolveCardSentiment(sentState, CARD_BY_ID.CH04, 'p1'), 'negative', 'Opponent unmortgaged Landmark 81 is negative');
    sentState.properties[39].mortgaged = true;
    assert.equal(resolveCardSentiment(sentState, CARD_BY_ID.CH04, 'p1'), 'neutral', 'Opponent mortgaged without passing GO is neutral');
    assert.equal(resolveCardSentiment(sentState, CARD_BY_ID.CH11, 'p1'), 'negative', 'CH11 from tile 7 lands on tile 4 tax -> negative');
    sentState.players[0].position = 36;
    assert.equal(resolveCardSentiment(sentState, CARD_BY_ID.CH11, 'p1'), 'neutral', 'CH11 from tile 36 lands on tile 33 Khi Van -> neutral');

    // C. incomeTaxChoice (Tile 04: 2,000K fixed vs 10% net worth)
    let taxState = createMonopolyGame({
      skipRollOff: true,
      rules: { incomeTaxChoice: true },
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An' },
        { id: 'p2', playerType: 'guest', displayName: 'Bình' },
      ],
    });
    taxState = applyMonopolyAction(taxState, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 3]));
    assert.equal(taxState.phase, 'tax_choice');
    assert.equal(taxState.pendingTaxChoice?.fixedAmount, 2_000);
    assert.equal(taxState.pendingTaxChoice?.percentAmount, 1_500);
    assert.throws(() => applyMonopolyAction(taxState, 'p1', { type: 'end_turn' }));
    taxState = applyMonopolyAction(taxState, 'p1', { type: 'choose_income_tax', taxChoice: 'percent' });
    assert.equal(taxState.players[0].cash, 15_000 - 1_500);
    assert.equal(taxState.phase, 'turn_end');

    // D. noRentInJail: owner in Jail waives rent and emits rent_waived
    let jailRent = createMonopolyGame({
      skipRollOff: true,
      rules: { noRentInJail: true },
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An' },
        { id: 'p2', playerType: 'guest', displayName: 'Bình' },
      ],
    });
    jailRent.properties[3].ownerId = 'p2';
    jailRent.players[1].inJail = true;
    jailRent.players[1].position = 10;
    assert.equal(calculateRent(jailRent, 3, 3), 0);
    const cashBeforeRent = jailRent.players[0].cash;
    jailRent = applyMonopolyAction(jailRent, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(jailRent.players[0].cash, cashBeforeRent);
    assert.equal(jailRent.events.some((e) => e.type === 'rent_waived'), true);
    assert.equal(jailRent.phase, 'turn_end');

    // E. skipAuctionOnDecline: declining unowned property skips auction directly to turn_end
    let skipAuc = createMonopolyGame({
      skipRollOff: true,
      rules: { skipAuctionOnDecline: true },
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An' },
        { id: 'p2', playerType: 'guest', displayName: 'Bình' },
      ],
    });
    skipAuc = applyMonopolyAction(skipAuc, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(skipAuc.phase, 'buy_decision');
    skipAuc = applyMonopolyAction(skipAuc, 'p1', { type: 'decline_property' });
    assert.equal(skipAuc.phase, 'turn_end');
    assert.equal(skipAuc.activeAuction, null);

    // F. vietnamQuickWin: instant win on 4 Railroads OR 3 Color Monopolies (even if opponent has higher net worth!)
    let qwRR = createMonopolyGame({
      skipRollOff: true,
      rules: { vietnamQuickWin: true },
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An' },
        { id: 'p2', playerType: 'guest', displayName: 'Bình' },
      ],
    });
    qwRR.properties[5].ownerId = 'p1';
    qwRR.properties[15].ownerId = 'p1';
    qwRR.properties[25].ownerId = 'p1';
    qwRR.players[0].cash = 4_000; // Lower net worth than p2 (15,000K)
    qwRR.players[0].position = 32;
    qwRR = applyMonopolyAction(qwRR, 'p1', { type: 'roll_dice' }, createQueuedDiceRng([1, 2]));
    assert.equal(qwRR.phase, 'buy_decision');
    qwRR = applyMonopolyAction(qwRR, 'p1', { type: 'buy_property' });
    assert.equal(qwRR.phase, 'game_over');
    assert.equal(qwRR.winnerId, 'p1');
    assert.equal(qwRR.standings[0]?.playerId, 'p1');
    assert.equal(qwRR.events.some((e) => e.type === 'vietnam_quick_win'), true);

    // 3 Color Monopolies quick win via trade
    let qwMono = createMonopolyGame({
      skipRollOff: true,
      rules: { vietnamQuickWin: true },
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An' },
        { id: 'p2', playerType: 'guest', displayName: 'Bình' },
      ],
    });
    for (const idx of [1, 3, 6, 8, 9, 37]) qwMono.properties[idx].ownerId = 'p1';
    qwMono.properties[39].ownerId = 'p2';
    qwMono = applyMonopolyAction(qwMono, 'p1', {
      type: 'propose_trade',
      toPlayerId: 'p2',
      offerCash: 1000,
      requestCash: 0,
      offerTiles: [],
      requestTiles: [39],
      offerGoojf: 0,
      requestGoojf: 0,
    });
    const qwTradeId = qwMono.activeTrade?.id ?? '';
    assert.ok(qwTradeId);
    qwMono = applyMonopolyAction(qwMono, 'p2', { type: 'accept_trade', tradeId: qwTradeId });
    assert.equal(qwMono.phase, 'game_over');
    assert.equal(qwMono.winnerId, 'p1');

    // G. Backend Adapter parity for new phases, rules, sentiment, and actions
    const adapted = normalizeBackendGameState({
      id: 'g_vn',
      phase: 'jail_entry_confirm',
      rules: {
        freeParkingPot: true,
        doubleGoSalary: true,
        turnLimit: 35,
        incomeTaxChoice: true,
        noRentInJail: true,
        skipAuctionOnDecline: true,
        vietnamQuickWin: true,
      },
      players: [{ id: 'p1', playerType: 'user', displayName: 'An', tokenId: 'nonla', cash: 10000, position: 30 }],
      properties: {},
      pendingJailEntry: { playerId: 'p1', source: 'go_to_jail_tile', reasonVi: 'Ô 30', goojfCount: 1 },
      pendingTaxChoice: { playerId: 'p1', tileIndex: 4, fixedAmount: 2000, percentAmount: 1000 },
      pendingUtilityRoll: false,
      lastDrawnCard: { card: { id: 'CH04' }, playerId: 'p1', sentiment: 'negative', tileIndex: 7 },
      events: [{ seq: 1, type: 'no_rent_owner_in_jail', message: 'Waived' }],
    });
    assert.ok(adapted);
    assert.equal(adapted.phase, 'jail_entry_confirm');
    assert.equal(adapted.rules.turnLimit, 35);
    assert.equal(adapted.rules.vietnamQuickWin, true);
    assert.equal(adapted.pendingJailEntry?.source, 'go_to_jail_tile');
    assert.equal(adapted.pendingTaxChoice?.percentAmount, 1000);
    assert.equal(adapted.lastDrawnCard?.sentiment, 'negative');
    assert.equal(adapted.events[0]?.type, 'rent_waived');
    assert.deepEqual(serializeActionForBackend({ type: 'confirm_jail_use_goojf' }), { type: 'confirm_jail_use_goojf' });
    assert.deepEqual(serializeActionForBackend({ type: 'confirm_jail_enter' }), { type: 'confirm_jail_enter' });
    assert.deepEqual(serializeActionForBackend({ type: 'choose_income_tax', taxChoice: 'percent' }), {
      type: 'choose_income_tax',
      taxChoice: 'percent',
    });
    assert.deepEqual(serializeActionForBackend({ type: 'roll_utility_dice' }), { type: 'roll_utility_dice' });
  });
});

describe('Stress Simulation: 100 Full AI Monopoly Games with 0 Deadlocks & 0 Bank-Supply Violations', () => {
  it('completes 100 simulated 2-4 player AI matches cleanly across official and VN rules presets', () => {
    const difficulties = ['easy', 'medium', 'hard'] as const;
    let totalActions = 0;

    for (let gameIdx = 0; gameIdx < 100; gameIdx += 1) {
      const rng = createSeededRng(10_000 + gameIdx * 97);
      const playerCount = 2 + (gameIdx % 3); // 2, 3, or 4 players
      const diff = difficulties[gameIdx % difficulties.length];
      const rules =
        gameIdx % 4 === 0
          ? { ...VN_RULE_PRESETS[2].rules } // ZingPlay Quick Win (35 turns)
          : gameIdx % 4 === 1
            ? { ...VN_RULE_PRESETS[1].rules, turnLimit: 60 as const } // VN Classic
            : {
                freeParkingPot: gameIdx % 5 === 0,
                doubleGoSalary: gameIdx % 7 === 0,
                incomeTaxChoice: gameIdx % 3 === 0,
                noRentInJail: gameIdx % 6 === 0,
                skipAuctionOnDecline: gameIdx % 8 === 0,
                vietnamQuickWin: gameIdx % 9 === 0,
                turnLimit: (gameIdx < 50 ? 100 : 60) as 0 | 35 | 60 | 100,
              };

      let state = createMonopolyGame({
        rng,
        mode: 'solo_ai',
        botDifficulty: diff,
        rules,
        players: Array.from({ length: playerCount }, (_, idx) => ({
          id: `bot_${idx + 1}`,
          playerType: 'bot' as const,
          displayName: `Bot ${idx + 1}`,
          botDifficulty: diff,
        })),
      });

      let steps = 0;
      const MAX_STEPS = 2_400;
      while (state.phase !== 'game_over' && steps < MAX_STEPS) {
        const expected = getExpectedActorId(state);
        assert.ok(expected, `Game ${gameIdx} stuck with no expected actor in phase ${state.phase}`);
        const stepped = stepBotOnce(state, rng);
        assert.ok(stepped, `Game ${gameIdx} bot ${expected} returned null action in phase ${state.phase}`);
        state = stepped.state;
        steps += 1;
        totalActions += 1;

        // Bank inventory invariant MUST hold after EVERY single action!
        const inv = getTotalBankInventoryCheck(state);
        assert.equal(
          inv.housesValid,
          true,
          `Game ${gameIdx} step ${steps}: invalid house inventory (${inv.housesOnBoard} + ${state.bankHousesRemaining})`,
        );
        assert.equal(
          inv.hotelsValid,
          true,
          `Game ${gameIdx} step ${steps}: invalid hotel inventory (${inv.hotelsOnBoard} + ${state.bankHotelsRemaining})`,
        );

        // Cash non-negativity invariant
        for (const p of state.players) {
          assert.ok(p.cash >= 0, `Game ${gameIdx} step ${steps}: negative cash for ${p.id}: ${p.cash}`);
        }
      }

      assert.equal(
        state.phase,
        'game_over',
        `Game ${gameIdx} did not finish within ${MAX_STEPS} steps (turn=${state.turnNumber}, phase=${state.phase})`,
      );
      assert.ok(state.winnerId, `Game ${gameIdx} finished without winnerId`);
      assert.equal(state.standings.length, playerCount);
    }

    assert.ok(totalActions > 5_000, `Expected substantial simulation steps, got ${totalActions}`);
  });
});

describe('Route, Nav, SEO, Snowfall Suppression, i18n Parity & Hygiene Invariants', () => {
  it('enforces 100% 3-locale key parity for nav/header/footer/minigame and ZERO em/en-dashes', () => {
    const root = process.cwd();
    const vi = JSON.parse(fs.readFileSync(path.join(root, 'src/locales/vi.json'), 'utf8')) as Record<string, unknown>;
    const en = JSON.parse(fs.readFileSync(path.join(root, 'src/locales/en.json'), 'utf8')) as Record<string, unknown>;
    const ja = JSON.parse(fs.readFileSync(path.join(root, 'src/locales/ja.json'), 'utf8')) as Record<string, unknown>;

    for (const section of ['nav', 'header', 'footer', 'minigame'] as const) {
      const viKeys = collectJsonKeys(vi[section]);
      const enKeys = collectJsonKeys(en[section]);
      const jaKeys = collectJsonKeys(ja[section]);
      assert.deepEqual(enKeys, viKeys, `Locale key mismatch in en.${section}`);
      assert.deepEqual(jaKeys, viKeys, `Locale key mismatch in ja.${section}`);
    }

    // Core slice includes nav.miniGame; /mini-game slice includes full minigame namespace
    const coreSlice = extractCoreLocaleSlice(vi);
    assert.equal((coreSlice.nav as Record<string, unknown>).miniGame, 'Mini Game');
    const routeSlice = extractRouteLocaleSlice(vi, '/mini-game');
    assert.ok(routeSlice.minigame);

    // Zero em/en-dashes in all 3 locale files
    for (const locFile of ['src/locales/vi.json', 'src/locales/en.json', 'src/locales/ja.json']) {
      const raw = fs.readFileSync(path.join(root, locFile), 'utf8');
      assert.equal(/[\u2013\u2014]/.test(raw), false, `Found em/en dash in ${locFile}`);
    }
  });

  it('verifies reserved username, snowfall suppression, lean Header bundle, zero dashes, and <= 1000 lines', () => {
    assert.equal(isReservedUsername('mini-game'), true);
    assert.equal(isReservedUsername('MINI-GAME'), true);
    assert.equal(resolveSnowfallLayerConfig('/mini-game').shouldAnimate, false);
    assert.equal(isSnowfallMiniGameSuppressed('/mini-game'), true);
    assert.equal(isSnowfallMiniGameSuppressed('/'), false);

    const root = process.cwd();
    const headerSrc = fs.readFileSync(path.join(root, 'src/templates/Header.tsx'), 'utf8');
    const footerSrc = fs.readFileSync(path.join(root, 'src/templates/Footer.tsx'), 'utf8');
    const viteCfgSrc = fs.readFileSync(path.join(root, 'vite.config.mts'), 'utf8');
    assert.equal(headerSrc.includes('lucide-react'), false, 'Header must not eagerly import lucide-react');
    assert.equal(headerSrc.includes('lib/minigame'), false, 'Header must not eagerly import minigame engine');
    assert.equal(headerSrc.includes('/mini-game'), true);
    assert.equal(headerSrc.includes("t('header.miniGame')"), true);
    assert.equal(footerSrc.includes("t('footer.miniGame')"), true);
    assert.equal(viteCfgSrc.includes('nav: fullLocale.nav'), true);

    const ownedFiles = [
      'src/lib/minigame/monopoly/types.ts',
      'src/lib/minigame/monopoly/boardData.ts',
      'src/lib/minigame/monopoly/tilesData.ts',
      'src/lib/minigame/monopoly/cardsData.ts',
      'src/lib/minigame/monopoly/rulesHelpers.ts',
      'src/lib/minigame/monopoly/scoring.ts',
      'src/lib/minigame/monopoly/engineHelpers.ts',
      'src/lib/minigame/monopoly/engineMovement.ts',
      'src/lib/minigame/monopoly/engineTradeAndAssets.ts',
      'src/lib/minigame/monopoly/engine.ts',
      'src/lib/minigame/monopoly/aiBot.ts',
      'src/lib/minigame/monopoly/guestSession.ts',
      'src/lib/minigame/monopoly/backendAdapter.ts',
      'src/lib/minigame/monopoly/api.ts',
      'src/lib/minigame/monopoly/soundFx.ts',
      'src/lib/minigame/monopoly/index.ts',
      'src/components/minigame/MiniGameHub.tsx',
      'src/components/minigame/RulesEncyclopedia.tsx',
      'src/components/minigame/MiniGamePage.tsx',
      'src/routes/mini-game.tsx',
      'src/lib/chat/snowfallLayer.ts',
      'src/components/winter-snowfall-throttle.ts',
      'src/templates/Header.tsx',
      'src/templates/HeaderMobileDrawer.tsx',
      'src/templates/Footer.tsx',
    ];

    for (const rel of ownedFiles) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      const lines = src.split(/\r?\n/).length;
      assert.ok(lines <= 1000, `${rel} exceeded 1000 lines (${lines})`);
      assert.equal(/[\u2013\u2014]/.test(src), false, `Found em/en dash in ${rel}`);
    }
  });
});
