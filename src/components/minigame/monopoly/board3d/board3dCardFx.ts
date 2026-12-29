import type { Vec3 } from '@/lib/about/math3d';
import type { CardSentiment } from '@/lib/minigame/monopoly/types';

import {
  CHANCE_DECK_POS,
  CHEST_DECK_POS,
  getTileWorldRect,
} from './board3dTypes';
import type {
  Board3DVfxController,
  FlyingCardFx,
  JailBarsFx,
  ParticleSlot,
  ShockwaveRing,
} from './webglBoardParticles';
import type { BoardCardSpotlight } from '../board/boardGeometry';

export function createParticlePool(size: number): ParticleSlot[] {
  const pool: ParticleSlot[] = [];
  for (let i = 0; i < size; i += 1) {
    pool.push({
      active: false,
      kind: 'coin',
      age: 0,
      life: 1,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      p0: [0, 0, 0],
      p1: [0, 0, 0],
      p2: [0, 0, 0],
      p3: [0, 0, 0],
      scale: 0.1,
      spin: 0,
      spinVel: 4,
      r: 1,
      g: 0.84,
      b: 0.25,
    });
  }
  return pool;
}

export function createRingPool(count = 16): ShockwaveRing[] {
  return Array.from({ length: count }, () => ({
    active: false,
    x: 0,
    z: 0,
    age: 0,
    life: 0.85,
    maxRadius: 1.5,
    r: 1,
    g: 0.84,
    b: 0.28,
  }));
}

export function createInitialFlyingCard(): FlyingCardFx {
  return {
    active: false,
    deck: 'chance',
    age: 0,
    life: 1.25,
    x: 0,
    y: 0,
    z: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    opacity: 0,
  };
}

export function createInitialJailBars(): JailBarsFx {
  return {
    dropY: 0,
    velY: 0,
    slamming: false,
    hasJailedPlayers: false,
    visibility: 0,
  };
}

const CHANCE_BEACON_RGB: Vec3 = [0.98, 0.62, 0.16];
const CHANCE_GOLD_RGB: Vec3 = [1.0, 0.88, 0.34];
const CHEST_BEACON_RGB: Vec3 = [0.16, 0.78, 0.98];
const CHEST_TEAL_RGB: Vec3 = [0.18, 0.9, 0.76];
const POSITIVE_EMERALD_RGB: Vec3 = [0.12, 0.88, 0.54];
const POSITIVE_GOLD_RGB: Vec3 = [1.0, 0.88, 0.32];
const NEGATIVE_CRIMSON_RGB: Vec3 = [0.96, 0.2, 0.28];
const NEGATIVE_VIOLET_RGB: Vec3 = [0.68, 0.28, 0.94];
const NEUTRAL_CYAN_RGB: Vec3 = [0.22, 0.82, 0.96];

export function getSpotlightDeckPos(
  deck: BoardCardSpotlight['deck'],
): readonly [number, number, number] {
  return deck === 'chance' ? CHANCE_DECK_POS : CHEST_DECK_POS;
}

export function getSpotlightColors(spotlight: BoardCardSpotlight): {
  tileRgb: Vec3;
  deckRgb: Vec3;
} {
  if (spotlight.stage === 'reveal') {
    if (spotlight.sentiment === 'positive') {
      return { tileRgb: POSITIVE_EMERALD_RGB, deckRgb: POSITIVE_GOLD_RGB };
    }
    if (spotlight.sentiment === 'negative') {
      return { tileRgb: NEGATIVE_CRIMSON_RGB, deckRgb: NEGATIVE_VIOLET_RGB };
    }
    return { tileRgb: NEUTRAL_CYAN_RGB, deckRgb: POSITIVE_GOLD_RGB };
  }
  if (spotlight.deck === 'chance') {
    return { tileRgb: CHANCE_BEACON_RGB, deckRgb: CHANCE_GOLD_RGB };
  }
  return { tileRgb: CHEST_BEACON_RGB, deckRgb: CHEST_TEAL_RGB };
}

/**
 * Dramatic 3D tile + deck spotlight beacon burst when landing on Co Hoi / Khi Van.
 */
export function emit3DCardSpotlightBurst(
  vfx: Board3DVfxController,
  spotlight: BoardCardSpotlight,
): void {
  const rect = getTileWorldRect(spotlight.tileIndex);
  const deckPos = getSpotlightDeckPos(spotlight.deck);
  const { tileRgb, deckRgb } = getSpotlightColors(spotlight);

  // Glowing beacon shockwaves over both landed tile and physical 3D deck
  vfx.spawnShockwave(rect.centerX, rect.centerZ, tileRgb, 1.9, 0.95);
  vfx.spawnShockwave(deckPos[0], deckPos[2], deckRgb, 2.15, 1.02);

  // Rising sparkle fountains over landed tile and deck stack
  vfx.spawnSparkBurst(rect.centerX, 0.24, rect.centerZ, tileRgb, 18, 1.05);
  vfx.spawnSparkBurst(deckPos[0], 0.36, deckPos[2], deckRgb, 22, 1.15);

  // Luminous energy stream gliding from landed tile into the physical 3D deck
  vfx.spawnBezierCoinBeam(
    [rect.centerX, rect.centerZ],
    [deckPos[0], deckPos[2]],
    tileRgb,
    10,
  );

  // Smooth Follow-Cam glide framing both the landed tile and the deck stack
  vfx.pendingCameraCue = {
    targetXZ: [
      (rect.centerX * 0.45 + deckPos[0] * 0.55) * 0.65,
      (rect.centerZ * 0.45 + deckPos[2] * 0.55) * 0.65,
    ],
    zoomOffset: -1.85,
    duration: 1.55,
  };
}

/**
 * Periodic upward magic sparks over tile & deck while spotlight stays active.
 */
export function emit3DCardSpotlightAmbientSparks(
  vfx: Board3DVfxController,
  spotlight: BoardCardSpotlight,
): void {
  const rect = getTileWorldRect(spotlight.tileIndex);
  const deckPos = getSpotlightDeckPos(spotlight.deck);
  const { tileRgb, deckRgb } = getSpotlightColors(spotlight);

  vfx.spawnSparkBurst(rect.centerX, 0.16, rect.centerZ, tileRgb, 4, 0.78);
  vfx.spawnSparkBurst(deckPos[0], 0.28, deckPos[2], deckRgb, 5, 0.86);
}

/**
 * Board-level Positive / Negative / Neutral 3D mood resolution explosion.
 */
export function emit3DCardMoodResolution(
  vfx: Board3DVfxController,
  tileIndex: number,
  sentiment: CardSentiment,
): void {
  const rect = getTileWorldRect(tileIndex);
  if (sentiment === 'positive') {
    vfx.spawnCoinFountain(rect.centerX, rect.centerZ, 28);
    vfx.spawnShockwave(
      rect.centerX,
      rect.centerZ,
      POSITIVE_EMERALD_RGB,
      2.2,
      1.0,
    );
    vfx.spawnShockwave(
      rect.centerX,
      rect.centerZ,
      POSITIVE_GOLD_RGB,
      2.7,
      1.15,
    );
    vfx.spawnSparkBurst(
      rect.centerX,
      0.32,
      rect.centerZ,
      POSITIVE_EMERALD_RGB,
      24,
      1.3,
    );
    return;
  }

  if (sentiment === 'negative') {
    vfx.spawnShockwave(
      rect.centerX,
      rect.centerZ,
      NEGATIVE_CRIMSON_RGB,
      2.3,
      1.02,
    );
    vfx.spawnShockwave(
      rect.centerX,
      rect.centerZ,
      NEGATIVE_VIOLET_RGB,
      2.85,
      1.18,
    );
    vfx.spawnSparkBurst(
      rect.centerX,
      0.38,
      rect.centerZ,
      NEGATIVE_CRIMSON_RGB,
      22,
      1.35,
    );
    vfx.spawnSparkBurst(
      rect.centerX,
      0.3,
      rect.centerZ,
      NEGATIVE_VIOLET_RGB,
      14,
      1.1,
    );
    return;
  }

  vfx.spawnShockwave(rect.centerX, rect.centerZ, NEUTRAL_CYAN_RGB, 2.0, 0.95);
  vfx.spawnSparkBurst(
    rect.centerX,
    0.28,
    rect.centerZ,
    NEUTRAL_CYAN_RGB,
    18,
    1.1,
  );
}

/**
 * VN Rule `rent_waived` emerald shield pop when property owner is in Jail.
 */
export function emit3DRentWaivedFx(
  vfx: Board3DVfxController,
  tileIndex: number,
): void {
  const rect = getTileWorldRect(tileIndex);
  vfx.spawnShockwave(
    rect.centerX,
    rect.centerZ,
    POSITIVE_EMERALD_RGB,
    2.0,
    0.95,
  );
  vfx.spawnSparkBurst(
    rect.centerX,
    0.26,
    rect.centerZ,
    CHEST_TEAL_RGB,
    18,
    1.05,
  );
  vfx.setCallout(
    'MIỄN THUÊ!',
    'CHỦ ĐANG Ở TÙ · MIỄN THUÊ!',
    'shield',
    [rect.centerX, 1.2, rect.centerZ],
    2.45,
  );
}

/**
 * Grand golden fireworks salvo for Vietnam Quick Win.
 */
export function emit3DVietnamQuickWinFx(vfx: Board3DVfxController): void {
  vfx.spawnShockwave(0, 0, POSITIVE_GOLD_RGB, 3.6, 1.2);
  vfx.spawnShockwave(0, 0, POSITIVE_EMERALD_RGB, 4.4, 1.35);
  vfx.spawnFireworkBurst();
  vfx.spawnFireworkBurst();
  vfx.spawnFireworkBurst();
  vfx.setCallout(
    'THẮNG NHANH VN!',
    'ĐỘC QUYỀN ĐỈNH CAO',
    'monopoly',
    [0, 1.5, 0],
    2.7,
  );
}
