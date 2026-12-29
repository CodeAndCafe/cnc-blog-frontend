import {
  CHANCE_CARDS,
  COMMUNITY_CHEST_CARDS,
} from '@/lib/minigame/monopoly/boardData';
import type {
  GameSpeed,
  MonopolyCardSpec,
} from '@/lib/minigame/monopoly/types';

import { getGameSpeedMultiplier } from './boardGeometry';

/**
 * Cubic-decelerating base intervals (ms) at `normal` speed summing to ~1,318ms
 * across 14 visible random cards (13 deceleration ticks -> final lock).
 */
export const BASE_ROULETTE_DELAYS_MS: readonly number[] = [
  40, 43, 47, 52, 59, 68, 79, 93, 110, 132, 160, 195, 240,
];

export interface CardRouletteStep {
  card: MonopolyCardSpec;
  delayMs: number;
  progress: number;
  stepIndex: number;
}

export interface CardRoulettePlan {
  steps: CardRouletteStep[];
  totalSpinMs: number;
  lockFlashMs: number;
  flipDurationMs: number;
}

/**
 * Builds a deterministic-length random card roulette sequence drawing real
 * candidates from `CHANCE_CARDS` or `COMMUNITY_CHEST_CARDS` with no consecutive
 * duplicates and always locking onto the true `drawnCard` on the final step.
 */
export function buildCardRoulettePlan(
  drawnCard: MonopolyCardSpec,
  gameSpeed?: GameSpeed,
  rng: () => number = Math.random,
): CardRoulettePlan {
  const mult = getGameSpeedMultiplier(gameSpeed);
  const pool =
    drawnCard.deck === 'chance' ? CHANCE_CARDS : COMMUNITY_CHEST_CARDS;
  const decoys = pool.filter((item) => item.id !== drawnCard.id);

  // Fisher-Yates shuffle decoys using provided rng
  const shuffled = [...decoys];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  const totalTicks = BASE_ROULETTE_DELAYS_MS.length;
  const steps: CardRouletteStep[] = [];
  let totalSpinMs = 0;

  for (let i = 0; i < totalTicks; i += 1) {
    const candidate = shuffled[i % shuffled.length] ?? drawnCard;
    const delayMs = Math.max(24, Math.round(BASE_ROULETTE_DELAYS_MS[i] * mult));
    totalSpinMs += delayMs;
    steps.push({
      card: candidate,
      delayMs,
      progress: i / totalTicks,
      stepIndex: i,
    });
  }

  // Final locked step always resolves onto the exact drawn card
  steps.push({
    card: drawnCard,
    delayMs: 0,
    progress: 1,
    stepIndex: totalTicks,
  });

  return {
    steps,
    totalSpinMs,
    lockFlashMs: Math.round(170 * mult),
    flipDurationMs: Math.round(580 * Math.max(0.75, Math.min(1.2, mult))),
  };
}
