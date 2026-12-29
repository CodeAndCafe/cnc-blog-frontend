import {
  computePlayerNetWorth,
  countPlayerBuildings,
  countPlayerMonopolies,
  getPlayerOwnedTiles,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  BotDifficulty,
  FinalStanding,
  GameMode,
  MonopolyGameState,
  RuleMode,
} from '@/lib/minigame/monopoly/types';

export interface ScoreCalculationInput {
  netWorth: number;
  placement: number;
  totalPlayers: number;
  bankruptciesInflicted: number;
  monopoliesCount: number;
  housesOwned?: number;
  hotelsOwned?: number;
  totalTurns: number;
  mode: GameMode;
  ruleMode: RuleMode;
  botDifficulty: BotDifficulty;
  humanPlayerCount?: number;
}

export function getModeScoreMultiplier(
  mode: GameMode,
  botDifficulty: BotDifficulty,
  humanPlayerCount = 1,
): number {
  if ((mode === 'online_pvp' || mode === 'online_mixed') && humanPlayerCount >= 2) {
    return 1.25;
  }
  if (botDifficulty === 'hard') return 1.15;
  if (botDifficulty === 'easy') return 0.85;
  return 1.0;
}

export function getRuleScoreMultiplier(ruleMode: RuleMode): number {
  return ruleMode === 'official' ? 1.0 : 0.8;
}

/**
 * Authoritative Monopoly match score formula matching backend `scoring.go` 1:1:
 * (NetWorth + WinBonus + EliminationBonus + TurnEfficiencyBonus + MonopolyCraftBonus)
 *   * ModeMultiplier * RuleMultiplier
 */
export function calculatePlayerScore(input: ScoreCalculationInput): number {
  let winBonus = 0;
  if (input.placement === 1) {
    winBonus = 10_000;
  } else if (input.placement === 2 && input.totalPlayers >= 3) {
    winBonus = 3_000;
  } else if (input.placement === 3 && input.totalPlayers >= 4) {
    winBonus = 1_000;
  }

  const eliminationBonus = Math.max(0, input.bankruptciesInflicted) * 2_500;
  const turnEfficiencyBonus =
    input.placement === 1 && input.totalTurns < 120
      ? (120 - input.totalTurns) * 50
      : 0;
  const craftBonus =
    Math.max(0, input.monopoliesCount) * 1_500 +
    Math.max(0, input.hotelsOwned ?? 0) * 500 +
    Math.max(0, input.housesOwned ?? 0) * 150;

  const baseScore = Math.max(
    0,
    input.netWorth +
      winBonus +
      eliminationBonus +
      turnEfficiencyBonus +
      craftBonus,
  );

  const mult =
    getModeScoreMultiplier(
      input.mode,
      input.botDifficulty,
      input.humanPlayerCount,
    ) * getRuleScoreMultiplier(input.ruleMode);

  return Math.max(0, Math.round(baseScore * mult));
}

export interface EloDeltaInput {
  playerElo: number;
  opponentAvgElo: number;
  placement: number;
  totalPlayers: number;
  mode: GameMode;
  ruleMode: RuleMode;
  botDifficulty?: BotDifficulty;
  humanPlayerCount?: number;
}

export function calculateEloDelta(input: EloDeltaInput): number {
  const actualScore =
    input.totalPlayers <= 1
      ? 1
      : (input.totalPlayers - input.placement) / (input.totalPlayers - 1);
  const expectedScore =
    1 / (1 + Math.pow(10, (input.opponentAvgElo - input.playerElo) / 400));

  let kFactor = 32.0;
  if (input.ruleMode !== 'official') {
    kFactor *= 0.75;
  }
  const humans = input.humanPlayerCount ?? (input.mode === 'solo_ai' ? 1 : 2);
  if (input.mode === 'solo_ai' || humans < 2) {
    kFactor *= 0.8;
  }

  let delta = Math.round(kFactor * (actualScore - expectedScore));
  if (input.placement === 1 && delta <= 0) {
    delta = 1;
  }
  return delta;
}

export function computeFinalStandings(
  state: MonopolyGameState,
  forcedWinnerId?: string | null,
): FinalStanding[] {
  const totalPlayers = state.players.length;
  const humanPlayerCount = state.players.filter(
    (p) => p.playerType !== 'bot',
  ).length;

  const ranked = [...state.players].sort((a, b) => {
    if (forcedWinnerId) {
      if (a.id === forcedWinnerId && b.id !== forcedWinnerId) return -1;
      if (b.id === forcedWinnerId && a.id !== forcedWinnerId) return 1;
    }
    if (a.bankrupt !== b.bankrupt) {
      return a.bankrupt ? 1 : -1;
    }
    if (!a.bankrupt && !b.bankrupt) {
      const worthDiff =
        computePlayerNetWorth(state, b.id) - computePlayerNetWorth(state, a.id);
      if (worthDiff !== 0) return worthDiff;
      if (b.cash !== a.cash) return b.cash - a.cash;
      const propDiff =
        getPlayerOwnedTiles(state, b.id).length -
        getPlayerOwnedTiles(state, a.id).length;
      if (propDiff !== 0) return propDiff;
      return a.seatIndex - b.seatIndex;
    }
    const orderA = a.bankruptOrder ?? 0;
    const orderB = b.bankruptOrder ?? 0;
    if (orderB !== orderA) return orderB - orderA;
    return a.seatIndex - b.seatIndex;
  });

  const baseElo = 1200;
  const botTargetElo =
    state.botDifficulty === 'hard'
      ? 1450
      : state.botDifficulty === 'easy'
        ? 1000
        : 1200;

  return ranked.map((player, index) => {
    const placement = index + 1;
    const netWorth = player.bankrupt ? 0 : computePlayerNetWorth(state, player.id);
    const propertiesOwned = player.bankrupt
      ? 0
      : getPlayerOwnedTiles(state, player.id).length;
    const monopoliesCount = player.bankrupt
      ? 0
      : countPlayerMonopolies(state, player.id);
    const { houses, hotels } = player.bankrupt
      ? { houses: 0, hotels: 0 }
      : countPlayerBuildings(state, player.id);

    const score = calculatePlayerScore({
      netWorth,
      placement,
      totalPlayers,
      bankruptciesInflicted: player.bankruptciesInflicted,
      monopoliesCount,
      housesOwned: houses,
      hotelsOwned: hotels,
      totalTurns: state.turnNumber,
      mode: state.mode,
      ruleMode: state.ruleMode,
      botDifficulty: state.botDifficulty,
      humanPlayerCount,
    });

    const eloDelta =
      player.playerType === 'bot'
        ? 0
        : calculateEloDelta({
            playerElo: baseElo,
            opponentAvgElo: state.mode === 'solo_ai' ? botTargetElo : baseElo,
            placement,
            totalPlayers,
            mode: state.mode,
            ruleMode: state.ruleMode,
            botDifficulty: state.botDifficulty,
            humanPlayerCount,
          });

    return {
      playerId: player.id,
      playerType: player.playerType,
      displayName: player.displayName,
      tokenId: player.tokenId,
      placement,
      netWorth,
      finalCash: Math.max(0, player.cash),
      propertiesOwned,
      monopoliesCount,
      bankruptciesInflicted: player.bankruptciesInflicted,
      score,
      eloDelta,
    };
  });
}
