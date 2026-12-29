import {
  BOARD_TILES,
  COLOR_GROUP_ORDER,
  COLOR_GROUP_PALETTES,
  getGroupTileIndices,
  getTileSpec,
  MONOPOLY_CONSTANTS,
  OWNABLE_TILE_INDICES,
} from '@/lib/minigame/monopoly/boardData';
import type {
  ColorGroup,
  GameRulesConfig,
  MonopolyGameState,
  PlayerState,
  PropertyState,
  RuleMode,
} from '@/lib/minigame/monopoly/types';

export function isOwnableTile(tileIndex: number): boolean {
  const tile = getTileSpec(tileIndex);
  return (
    tile.type === 'property' ||
    tile.type === 'railroad' ||
    tile.type === 'utility'
  );
}

export function getRuleMode(rules: GameRulesConfig): RuleMode {
  if (
    !rules.freeParkingPot &&
    !rules.doubleGoSalary &&
    rules.turnLimit === 0
  ) {
    return 'official';
  }
  return 'house';
}

export function getTileBuildingLevel(prop: PropertyState | undefined): number {
  if (!prop) return 0;
  if (prop.hotel) return 5;
  return prop.houses;
}

export function getPlayerById(
  state: MonopolyGameState,
  playerId: string | null | undefined,
): PlayerState | undefined {
  if (!playerId) return undefined;
  return state.players.find((p) => p.id === playerId);
}

export function getActivePlayers(state: MonopolyGameState): PlayerState[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function getNextActivePlayerIndex(
  state: MonopolyGameState,
  fromIndex: number,
): number {
  const count = state.players.length;
  if (count === 0) return 0;
  for (let step = 1; step <= count; step += 1) {
    const idx = (fromIndex + step) % count;
    if (!state.players[idx].bankrupt) {
      return idx;
    }
  }
  return fromIndex;
}

export function getPlayerOwnedTiles(
  state: MonopolyGameState,
  playerId: string,
): number[] {
  const owned: number[] = [];
  for (const idx of OWNABLE_TILE_INDICES) {
    if (state.properties[idx]?.ownerId === playerId) {
      owned.push(idx);
    }
  }
  return owned;
}

export function hasMonopoly(
  state: MonopolyGameState,
  playerId: string,
  group: ColorGroup,
): boolean {
  const indices = getGroupTileIndices(group);
  for (const idx of indices) {
    if (state.properties[idx]?.ownerId !== playerId) {
      return false;
    }
  }
  return true;
}

export function countPlayerMonopolies(
  state: MonopolyGameState,
  playerId: string,
): number {
  let count = 0;
  for (const group of COLOR_GROUP_ORDER) {
    if (hasMonopoly(state, playerId, group)) {
      count += 1;
    }
  }
  return count;
}

export function groupHasAnyBuildings(
  state: MonopolyGameState,
  group: ColorGroup,
): boolean {
  const indices = getGroupTileIndices(group);
  for (const idx of indices) {
    const prop = state.properties[idx];
    if (prop && (prop.houses > 0 || prop.hotel)) {
      return true;
    }
  }
  return false;
}

export function groupHasAnyMortgaged(
  state: MonopolyGameState,
  group: ColorGroup,
): boolean {
  const indices = getGroupTileIndices(group);
  for (const idx of indices) {
    if (state.properties[idx]?.mortgaged) {
      return true;
    }
  }
  return false;
}

export function getMortgagePrincipal(tileIndex: number): number {
  const tile = getTileSpec(tileIndex);
  if (typeof tile.mortgageValue === 'number') {
    return tile.mortgageValue;
  }
  return typeof tile.price === 'number' ? Math.floor(tile.price / 2) : 0;
}

/**
 * 10% mortgage transfer fee (exact integer K on all 28 ownable Vietnamese tiles).
 */
export function getMortgageTransferFee(tileIndex: number): number {
  const principal = getMortgagePrincipal(tileIndex);
  return Math.ceil(principal * 0.1);
}

/**
 * Unmortgage cost = 110% of mortgage principal (55% of original property price).
 */
export function getUnmortgageCost(tileIndex: number): number {
  const principal = getMortgagePrincipal(tileIndex);
  return principal + getMortgageTransferFee(tileIndex);
}

export interface BuildCheckResult {
  allowed: boolean;
  reason?: string;
  cost: number;
  isHotelUpgrade: boolean;
}

export function canBuildOnTile(
  state: MonopolyGameState,
  playerId: string,
  tileIndex: number,
): BuildCheckResult {
  const tile = getTileSpec(tileIndex);
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);

  if (!player || player.bankrupt) {
    return { allowed: false, reason: 'player_inactive', cost: 0, isHotelUpgrade: false };
  }
  if (tile.type !== 'property' || !tile.colorGroup || !tile.houseCost || !prop) {
    return { allowed: false, reason: 'not_buildable', cost: 0, isHotelUpgrade: false };
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: 'not_owner', cost: tile.houseCost, isHotelUpgrade: false };
  }
  if (!hasMonopoly(state, playerId, tile.colorGroup)) {
    return { allowed: false, reason: 'no_monopoly', cost: tile.houseCost, isHotelUpgrade: false };
  }
  if (groupHasAnyMortgaged(state, tile.colorGroup)) {
    return { allowed: false, reason: 'group_mortgaged', cost: tile.houseCost, isHotelUpgrade: false };
  }
  if (prop.hotel) {
    return { allowed: false, reason: 'already_hotel', cost: tile.houseCost, isHotelUpgrade: false };
  }

  const level = getTileBuildingLevel(prop);
  const groupIndices = getGroupTileIndices(tile.colorGroup);
  let minLevel = 5;
  for (const idx of groupIndices) {
    minLevel = Math.min(minLevel, getTileBuildingLevel(state.properties[idx]));
  }
  if (level > minLevel) {
    return {
      allowed: false,
      reason: 'even_build_required',
      cost: tile.houseCost,
      isHotelUpgrade: level === 4,
    };
  }

  const isHotelUpgrade = level === 4;
  if (isHotelUpgrade) {
    if (state.bankHotelsRemaining < 1) {
      return { allowed: false, reason: 'bank_no_hotels', cost: tile.houseCost, isHotelUpgrade: true };
    }
  } else if (state.bankHousesRemaining < 1) {
    return { allowed: false, reason: 'bank_no_houses', cost: tile.houseCost, isHotelUpgrade: false };
  }

  if (player.cash < tile.houseCost) {
    return { allowed: false, reason: 'insufficient_cash', cost: tile.houseCost, isHotelUpgrade };
  }

  return { allowed: true, cost: tile.houseCost, isHotelUpgrade };
}

export interface SellPlanTileChange {
  tileIndex: number;
  fromLevel: number;
  toLevel: number;
}

export interface SellBuildingPlan {
  allowed: boolean;
  reason?: string;
  changes: SellPlanTileChange[];
  refundAmount: number;
  bankHousesDelta: number;
  bankHotelsDelta: number;
  usedShortageLiquidation: boolean;
}

/**
 * Computes a rule-accurate building sale plan for `tileIndex`.
 * Handles standard even selling (houses -> -1 house, hotel -> 4 houses if Bank has >= 4 houses)
 * AND official housing-shortage hotel downgrade: when Bank lacks 4 houses, computes the highest
 * evenly balanced level (<= 3, or down to 0) supported by `bankHousesRemaining`, demolishing the
 * hotel (and sibling buildings evenly if needed) and refunding 50% of every demolished level.
 */
export function computeSellBuildingPlan(
  state: MonopolyGameState,
  playerId: string,
  tileIndex: number,
  requestedTargetLevel?: number,
): SellBuildingPlan {
  const deny = (reason: string): SellBuildingPlan => ({
    allowed: false,
    reason,
    changes: [],
    refundAmount: 0,
    bankHousesDelta: 0,
    bankHotelsDelta: 0,
    usedShortageLiquidation: false,
  });

  const tile = getTileSpec(tileIndex);
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);

  if (!player || player.bankrupt) return deny('player_inactive');
  if (tile.type !== 'property' || !tile.colorGroup || !tile.houseCost || !prop) {
    return deny('not_buildable');
  }
  if (prop.ownerId !== playerId) return deny('not_owner');

  const level = getTileBuildingLevel(prop);
  if (level <= 0) return deny('no_buildings');

  const groupIndices = getGroupTileIndices(tile.colorGroup);
  const currentLevels = groupIndices.map((idx) =>
    getTileBuildingLevel(state.properties[idx]),
  );
  const maxLevel = Math.max(...currentLevels);

  if (level < maxLevel) {
    return deny('even_sell_required');
  }

  const refundPerStep = Math.floor(tile.houseCost / 2);

  // Selling 1 regular house (1..4 -> level - 1): always returns 1 house to bank.
  if (level < 5) {
    return {
      allowed: true,
      changes: [{ tileIndex, fromLevel: level, toLevel: level - 1 }],
      refundAmount: refundPerStep,
      bankHousesDelta: 1,
      bankHotelsDelta: 0,
      usedShortageLiquidation: false,
    };
  }

  // Selling a hotel (level === 5):
  // Standard case: bank has >= 4 houses available AND user did not explicitly request lower target.
  const canNormalDowngrade = state.bankHousesRemaining >= 4;
  if (
    canNormalDowngrade &&
    (requestedTargetLevel === undefined || requestedTargetLevel === 4)
  ) {
    return {
      allowed: true,
      changes: [{ tileIndex, fromLevel: 5, toLevel: 4 }],
      refundAmount: refundPerStep,
      bankHousesDelta: -4,
      bankHotelsDelta: 1,
      usedShortageLiquidation: false,
    };
  }

  // Housing-shortage downgrade (or explicit lower targetLevel 0..3):
  // Find the target uniform/balanced group level supported by Bank houses!
  // We test candidate target levels for `tileIndex` from high (3) down to 0.
  const candidates: number[] =
    requestedTargetLevel !== undefined &&
    requestedTargetLevel >= 0 &&
    requestedTargetLevel <= 3
      ? [requestedTargetLevel]
      : [3, 2, 1, 0];

  for (const target of candidates) {
    // To preserve the even-building invariant (max - min <= 1) across the color group:
    // Any sibling tile with level > target + 1 must also be reduced to <= target + 1
    // (or down to `target` if sibling is a hotel and bank cannot supply houses!).
    // Evaluate both: (a) keep siblings at min(siblingLevel, target + 1) if feasible,
    // (b) lower all tiles in group to `target` uniformly.
    const tryStrategies: Array<number[]> = [
      groupIndices.map((idx, i) => {
        if (idx === tileIndex) return target;
        const cur = currentLevels[i];
        return Math.min(cur, target + 1);
      }),
      groupIndices.map((idx, i) => {
        if (idx === tileIndex) return target;
        const cur = currentLevels[i];
        return Math.min(cur, target);
      }),
    ];

    for (const nextLevels of tryStrategies) {
      let currentHousesUsed = 0;
      let nextHousesUsed = 0;
      let currentHotelsUsed = 0;
      let nextHotelsUsed = 0;
      let totalLevelsSold = 0;
      const changes: SellPlanTileChange[] = [];

      for (let i = 0; i < groupIndices.length; i += 1) {
        const fromL = currentLevels[i];
        const toL = nextLevels[i];
        if (fromL === 5) currentHotelsUsed += 1;
        else currentHousesUsed += fromL;

        if (toL === 5) nextHotelsUsed += 1;
        else nextHousesUsed += toL;

        if (toL < fromL) {
          totalLevelsSold += fromL - toL;
          changes.push({
            tileIndex: groupIndices[i],
            fromLevel: fromL,
            toLevel: toL,
          });
        }
      }

      const netHousesNeededFromBank = nextHousesUsed - currentHousesUsed;
      const maxAfter = Math.max(...nextLevels);
      const minAfter = Math.min(...nextLevels);

      if (
        changes.length > 0 &&
        maxAfter - minAfter <= 1 &&
        netHousesNeededFromBank <= state.bankHousesRemaining
      ) {
        return {
          allowed: true,
          changes,
          refundAmount: totalLevelsSold * refundPerStep,
          bankHousesDelta: -netHousesNeededFromBank,
          bankHotelsDelta: currentHotelsUsed - nextHotelsUsed,
          usedShortageLiquidation: !canNormalDowngrade || target < 4,
        };
      }
    }
  }

  return deny('bank_shortage_unresolved');
}

export function canMortgageTile(
  state: MonopolyGameState,
  playerId: string,
  tileIndex: number,
): boolean {
  const tile = getTileSpec(tileIndex);
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt || !prop || prop.ownerId !== playerId) {
    return false;
  }
  if (prop.mortgaged) return false;
  if (tile.colorGroup && groupHasAnyBuildings(state, tile.colorGroup)) {
    return false;
  }
  return true;
}

export function canUnmortgageTile(
  state: MonopolyGameState,
  playerId: string,
  tileIndex: number,
): boolean {
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt || !prop || prop.ownerId !== playerId) {
    return false;
  }
  if (!prop.mortgaged) return false;
  return player.cash >= getUnmortgageCost(tileIndex);
}

export interface RentCalculationOverrides {
  railroadMultiplier?: number;
  utilityOverrideMultiplier?: number;
}

/**
 * Official Monopoly rent calculation:
 * - Mortgaged tiles collect 0 rent.
 * - Complete color group doubles base rent on unimproved unmortgaged tiles even if a sibling tile is mortgaged.
 * - Railroads count ALL owned railroads (including mortgaged ones) for the 1/2/3/4 multiplier, 0 if landed tile itself is mortgaged.
 * - Utilities count ALL owned utilities (including mortgaged ones) for 40x / 100x dice, 0 if landed tile itself is mortgaged.
 * - Chance overrides: nearest RR = 2x rent; nearest Utility = new 2d6 * 100K.
 */
export function calculateRent(
  state: MonopolyGameState,
  tileIndex: number,
  diceTotal: number,
  overrides?: RentCalculationOverrides,
): number {
  const tile = getTileSpec(tileIndex);
  const prop = state.properties[tileIndex];
  if (!prop || !prop.ownerId || prop.mortgaged) {
    return 0;
  }

  const owner = getPlayerById(state, prop.ownerId);
  if (!owner || owner.bankrupt) {
    return 0;
  }

  if (tile.type === 'property' && tile.rents && tile.colorGroup) {
    if (prop.hotel) return tile.rents[5];
    if (prop.houses > 0) return tile.rents[prop.houses];
    const base = tile.rents[0];
    return hasMonopoly(state, prop.ownerId, tile.colorGroup) ? base * 2 : base;
  }

  if (tile.type === 'railroad') {
    let ownedCount = 0;
    for (const rrIdx of MONOPOLY_CONSTANTS.RAILROAD_TILES) {
      if (state.properties[rrIdx]?.ownerId === prop.ownerId) {
        ownedCount += 1;
      }
    }
    const baseRent =
      MONOPOLY_CONSTANTS.RAILROAD_RENTS[
        Math.max(0, Math.min(ownedCount - 1, 3))
      ];
    const mult = overrides?.railroadMultiplier ?? 1;
    return baseRent * mult;
  }

  if (tile.type === 'utility') {
    if (overrides?.utilityOverrideMultiplier) {
      return diceTotal * overrides.utilityOverrideMultiplier;
    }
    let ownedCount = 0;
    for (const uIdx of MONOPOLY_CONSTANTS.UTILITY_TILES) {
      if (state.properties[uIdx]?.ownerId === prop.ownerId) {
        ownedCount += 1;
      }
    }
    const mult =
      ownedCount >= 2
        ? MONOPOLY_CONSTANTS.UTILITY_BOTH_MULTIPLIER
        : MONOPOLY_CONSTANTS.UTILITY_SINGLE_MULTIPLIER;
    return diceTotal * mult;
  }

  return 0;
}

/**
 * Total cash a player can raise by selling every building (50%) and mortgaging
 * every unmortgaged property (50%). Used to block voluntary fake bankruptcy.
 */
export function computeLiquidationValue(
  state: MonopolyGameState,
  playerId: string,
): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;

  let total = Math.max(0, player.cash);
  for (const idx of OWNABLE_TILE_INDICES) {
    const prop = state.properties[idx];
    if (!prop || prop.ownerId !== playerId) continue;
    const tile = BOARD_TILES[idx];
    const level = getTileBuildingLevel(prop);
    if (level > 0 && tile.houseCost) {
      total += level * Math.floor(tile.houseCost / 2);
    }
    if (!prop.mortgaged) {
      total += getMortgagePrincipal(idx);
    }
  }
  return total;
}

/**
 * Anti-fake-bankruptcy invariant: a player may declare bankruptcy ONLY if they have
 * an active pending debt that exceeds their maximum possible liquidation value.
 */
export function canDeclareBankruptcy(
  state: MonopolyGameState,
  playerId: string,
): boolean {
  if (!state.pendingDebt || state.pendingDebt.debtorId !== playerId) {
    return false;
  }
  return computeLiquidationValue(state, playerId) < state.pendingDebt.amount;
}

export function computePlayerNetWorth(
  state: MonopolyGameState,
  playerId: string,
): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;

  let worth = player.cash;
  for (const idx of OWNABLE_TILE_INDICES) {
    const prop = state.properties[idx];
    if (!prop || prop.ownerId !== playerId) continue;
    const tile = BOARD_TILES[idx];
    if (prop.mortgaged) {
      worth += getMortgagePrincipal(idx);
    } else if (tile.price) {
      worth += tile.price;
    }
    const level = getTileBuildingLevel(prop);
    if (level > 0 && tile.houseCost) {
      worth += level * tile.houseCost;
    }
  }
  return worth;
}

export function countPlayerBuildings(
  state: MonopolyGameState,
  playerId: string,
): { houses: number; hotels: number } {
  let houses = 0;
  let hotels = 0;
  for (const idx of OWNABLE_TILE_INDICES) {
    const prop = state.properties[idx];
    if (!prop || prop.ownerId !== playerId) continue;
    if (prop.hotel) hotels += 1;
    else houses += prop.houses;
  }
  return { houses, hotels };
}

export function canTradeTile(
  state: MonopolyGameState,
  ownerId: string,
  tileIndex: number,
): boolean {
  const tile = getTileSpec(tileIndex);
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== ownerId) return false;
  // Official rule: no property in a color group may be traded while ANY tile in that group has buildings.
  if (tile.colorGroup && groupHasAnyBuildings(state, tile.colorGroup)) {
    return false;
  }
  return true;
}

export function findNearestTileForward(
  fromPosition: number,
  candidates: readonly number[],
): { targetTile: number; passedGo: boolean } {
  for (const candidate of candidates) {
    if (candidate > fromPosition) {
      return { targetTile: candidate, passedGo: false };
    }
  }
  return { targetTile: candidates[0], passedGo: true };
}

export function getTotalBankInventoryCheck(state: MonopolyGameState): {
  housesOnBoard: number;
  hotelsOnBoard: number;
  housesValid: boolean;
  hotelsValid: boolean;
} {
  let housesOnBoard = 0;
  let hotelsOnBoard = 0;
  for (const idx of OWNABLE_TILE_INDICES) {
    const prop = state.properties[idx];
    if (!prop) continue;
    if (prop.hotel) hotelsOnBoard += 1;
    else housesOnBoard += prop.houses;
  }
  const housesValid =
    housesOnBoard + state.bankHousesRemaining ===
      MONOPOLY_CONSTANTS.MAX_BANK_HOUSES &&
    state.bankHousesRemaining >= 0 &&
    housesOnBoard <= MONOPOLY_CONSTANTS.MAX_BANK_HOUSES;
  const hotelsValid =
    hotelsOnBoard + state.bankHotelsRemaining ===
      MONOPOLY_CONSTANTS.MAX_BANK_HOTELS &&
    state.bankHotelsRemaining >= 0 &&
    hotelsOnBoard <= MONOPOLY_CONSTANTS.MAX_BANK_HOTELS;
  return { housesOnBoard, hotelsOnBoard, housesValid, hotelsValid };
}

export function getColorGroupPalette(group: ColorGroup) {
  return COLOR_GROUP_PALETTES[group];
}
