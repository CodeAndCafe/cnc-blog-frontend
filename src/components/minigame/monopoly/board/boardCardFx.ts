import type {
  CardDeckType,
  CardSentiment,
} from '@/lib/minigame/monopoly/types';

import {
  type FxEngineState,
  spawnBezierCoinStream,
  spawnCoinFountain,
  spawnShockwave,
} from './boardFxEngine';
import { DECK_BOARD_PCT, getTileSlot } from './boardGeometry';

function pctToPx(
  pctX: number,
  pctY: number,
  w: number,
  h: number,
): { x: number; y: number } {
  return { x: (pctX / 100) * w, y: (pctY / 100) * h };
}

function spawnRisingMagicSparks(
  eng: FxEngineState,
  pctX: number,
  pctY: number,
  colors: readonly string[],
  count: number,
  spreadPx = 18,
): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const origin = pctToPx(pctX, pctY, w, h);
  const scale = Math.max(0.75, w / 600);

  for (let i = 0; i < count; i += 1) {
    const drift = (Math.random() - 0.5) * 62 * scale;
    const rise = -(68 + Math.random() * 118) * scale;
    eng.sparks.push({
      x: origin.x + (Math.random() - 0.5) * spreadPx * scale,
      y: origin.y + (Math.random() - 0.5) * spreadPx * 0.65 * scale,
      vx: drift,
      vy: rise,
      drag: 1.5,
      gravity: 16 * scale,
      size: Math.max(3.6, w * 0.0085) * (0.85 + Math.random() * 0.45),
      color: colors[i % colors.length],
      shape: 'dot',
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 7,
      age: 0,
      maxAge: 0.78 + Math.random() * 0.42,
    });
  }
}

/**
 * Dramatic Tile & Deck Spotlight Glow burst when landing on Co Hoi / Khi Van.
 * Illuminates both the landed tile and the matching 5-layer physical deck.
 */
export function emitCardSpotlightFx(
  eng: FxEngineState,
  deck: CardDeckType,
  tileIndex: number,
): void {
  const slot = getTileSlot(tileIndex);
  const deckPct = DECK_BOARD_PCT[deck];
  const isChance = deck === 'chance';

  const primaryRing = isChance ? '#F59E0B' : '#0EA5E9';
  const accentRing = isChance ? '#EF4444' : '#14B8A6';
  const sparkPalette = isChance
    ? ['#FEF08A', '#F59E0B', '#FB7185', '#FDE68A']
    : ['#BAE6FD', '#38BDF8', '#2DD4BF', '#FEF08A'];

  spawnShockwave(eng, slot.centerX, slot.centerY, primaryRing, 11.2, true);
  spawnShockwave(eng, deckPct.x, deckPct.y, accentRing, 12.8, true);

  spawnRisingMagicSparks(eng, slot.centerX, slot.centerY, sparkPalette, 16, 22);
  spawnRisingMagicSparks(eng, deckPct.x, deckPct.y, sparkPalette, 20, 34);

  // Luminous golden/sapphire energy ribbon flowing from landed tile to deck
  spawnBezierCoinStream(
    eng,
    { x: slot.centerX, y: slot.centerY },
    deckPct,
    7,
    isChance ? '#F59E0B' : '#38BDF8',
  );
}

/**
 * Lightweight periodic shimmer sparks emitted while a card spotlight stays active.
 */
export function emitCardSpotlightAmbientSpark(
  eng: FxEngineState,
  deck: CardDeckType,
  tileIndex: number,
): void {
  const slot = getTileSlot(tileIndex);
  const deckPct = DECK_BOARD_PCT[deck];
  const palette =
    deck === 'chance'
      ? ['#FEF08A', '#F59E0B', '#F87171']
      : ['#E0F2FE', '#38BDF8', '#2DD4BF'];

  spawnRisingMagicSparks(eng, slot.centerX, slot.centerY, palette, 3, 16);
  spawnRisingMagicSparks(eng, deckPct.x, deckPct.y, palette, 4, 28);
}

/**
 * Board-level Positive / Negative / Neutral mood resolution explosion at tile.
 */
export function emitCardMoodResolutionFx(
  eng: FxEngineState,
  pctX: number,
  pctY: number,
  sentiment: CardSentiment,
): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const origin = pctToPx(pctX, pctY, w, h);
  const scale = Math.max(0.75, w / 600);

  if (sentiment === 'positive') {
    // Radiant emerald-gold star & coin fountain
    spawnCoinFountain(eng, pctX, pctY, 22);
    spawnShockwave(eng, pctX, pctY, '#10B981', 12.2, true);
    spawnShockwave(eng, pctX, pctY, '#F5DF94', 14.4, false);
    spawnRisingMagicSparks(
      eng,
      pctX,
      pctY,
      ['#FEF08A', '#34D399', '#F59E0B', '#6EE7B7'],
      26,
      26,
    );
    return;
  }

  if (sentiment === 'negative') {
    // Crimson lightning shockwave + crackling bolts + dark ember burst
    spawnShockwave(eng, pctX, pctY, '#DC2626', 12.8, true);
    spawnShockwave(eng, pctX, pctY, '#7C3AED', 15.0, false);

    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = (115 + Math.random() * 115) * scale;
      eng.sparks.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        drag: 2.7,
        gravity: 0,
        size: Math.max(5.5, w * 0.014),
        color: i % 3 === 0 ? '#FCA5A5' : i % 2 === 0 ? '#EF4444' : '#C084FC',
        shape: 'bolt',
        rot: angle,
        vrot: 0,
        age: 0,
        maxAge: 0.62 + Math.random() * 0.26,
      });
    }

    for (let i = 0; i < 20; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 125) * scale;
      eng.sparks.push({
        x: origin.x + (Math.random() - 0.5) * 18 * scale,
        y: origin.y + (Math.random() - 0.5) * 14 * scale,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 48 * scale,
        drag: 1.8,
        gravity: 230 * scale,
        size: Math.max(3.8, w * 0.0085),
        color: i % 3 === 0 ? '#7F1D1D' : i % 2 === 0 ? '#F97316' : '#DC2626',
        shape: i % 3 === 0 ? 'dust' : 'dot',
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 8,
        age: 0,
        maxAge: 0.85 + Math.random() * 0.4,
      });
    }
    return;
  }

  // Neutral: royal amber-cyan compass halo + sparkles
  spawnShockwave(eng, pctX, pctY, '#06B6D4', 11.0, true);
  spawnRisingMagicSparks(
    eng,
    pctX,
    pctY,
    ['#67E8F9', '#F5DF94', '#38BDF8'],
    16,
    22,
  );
}

/**
 * Emerald protective shield pop for VN rule `rent_waived` (owner in Jail).
 */
export function emitRentWaivedShieldFx(
  eng: FxEngineState,
  pctX: number,
  pctY: number,
): void {
  spawnShockwave(eng, pctX, pctY, '#10B981', 10.8, true);
  spawnRisingMagicSparks(
    eng,
    pctX,
    pctY,
    ['#34D399', '#A7F3D0', '#5EEAD4', '#FEF08A'],
    16,
    20,
  );
}

/**
 * Grand golden fireworks salvo for Vietnam Quick Win (3 Monopolies / 4 Stations).
 */
export function emitVietnamQuickWinFireworks(eng: FxEngineState): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const scale = Math.max(0.75, w / 600);
  const origins: readonly [number, number][] = [
    [22, 24],
    [78, 24],
    [50, 38],
    [26, 72],
    [74, 72],
    [50, 56],
  ];
  const palette = ['#FEF08A', '#F5DF94', '#D4AF37', '#10B981', '#EF4444'];

  origins.forEach(([oxPct, oyPct], idx) => {
    const pos = pctToPx(oxPct, oyPct, w, h);
    eng.rings.push({
      x: pos.x,
      y: pos.y,
      maxRadius: w * 0.165,
      age: 0,
      duration: 0.95,
      delay: idx * 0.16,
      color: idx % 2 === 0 ? '#F5DF94' : '#10B981',
      lineWidth: 3.4,
    });
    for (let i = 0; i < 24; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = (95 + Math.random() * 210) * scale;
      eng.sparks.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 78 * scale,
        drag: 1.35,
        gravity: 200 * scale,
        size: Math.max(4.8, w * 0.0115),
        color: palette[i % palette.length],
        shape: i % 3 === 0 ? 'dot' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        age: -idx * 0.16,
        maxAge: 1.9 + Math.random() * 0.75,
      });
    }
  });
}
