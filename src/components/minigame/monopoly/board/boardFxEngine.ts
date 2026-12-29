import {
  COLOR_GROUP_ORDER,
  getGroupTileIndices,
} from '@/lib/minigame/monopoly/boardData';
import type {
  ColorGroup,
  GameEvent,
  MonopolyGameState,
  PropertyState,
} from '@/lib/minigame/monopoly/types';

import {
  emitCardMoodResolutionFx,
  emitCardSpotlightFx,
  emitRentWaivedShieldFx,
  emitVietnamQuickWinFireworks,
} from './boardCardFx';
import { getTileSlot } from './boardGeometry';

export interface CoinParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  radius: number;
  spinPhase: number;
  spinSpeed: number;
  age: number;
  maxAge: number;
}

export interface BezierCoinOrb {
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  ex: number;
  ey: number;
  delay: number;
  age: number;
  duration: number;
  radius: number;
  color: string;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  duration: number;
  delay: number;
  color: string;
  lineWidth: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  size: number;
  color: string;
  shape: 'dot' | 'dust' | 'confetti' | 'bolt';
  rot: number;
  vrot: number;
  age: number;
  maxAge: number;
}

export interface JailSlamEffect {
  x: number;
  y: number;
  size: number;
  age: number;
  duration: number;
}

export interface FxEngineState {
  coins: CoinParticle[];
  bezierOrbs: BezierCoinOrb[];
  rings: ShockwaveRing[];
  sparks: SparkParticle[];
  jailSlams: JailSlamEffect[];
  rafId: number | null;
  lastTime: number;
  width: number;
  height: number;
  dpr: number;
  visible: boolean;
}

const CONFETTI_COLORS = [
  '#F5DF94',
  '#D4AF37',
  '#10B981',
  '#EF4444',
  '#3B82F6',
  '#F59E0B',
  '#EC4899',
];

export function createFxEngineState(): FxEngineState {
  return {
    coins: [],
    bezierOrbs: [],
    rings: [],
    sparks: [],
    jailSlams: [],
    rafId: null,
    lastTime: 0,
    width: 0,
    height: 0,
    dpr: 1,
    visible: true,
  };
}

export function hasFxWork(eng: FxEngineState): boolean {
  return (
    eng.coins.length > 0 ||
    eng.bezierOrbs.length > 0 ||
    eng.rings.length > 0 ||
    eng.sparks.length > 0 ||
    eng.jailSlams.length > 0
  );
}

export function computeMonopolyKeys(
  properties: Record<number, PropertyState>,
): Set<string> {
  const keys = new Set<string>();
  for (const group of COLOR_GROUP_ORDER) {
    const indices = getGroupTileIndices(group);
    const firstOwner = properties[indices[0]]?.ownerId;
    if (!firstOwner) continue;
    let ownsAll = true;
    for (const idx of indices) {
      if (properties[idx]?.ownerId !== firstOwner) {
        ownsAll = false;
        break;
      }
    }
    if (ownsAll) {
      keys.add(`${firstOwner}:${group}`);
    }
  }
  return keys;
}

function pctToPx(
  pctX: number,
  pctY: number,
  w: number,
  h: number,
): { x: number; y: number } {
  return { x: (pctX / 100) * w, y: (pctY / 100) * h };
}

function getPlayerBoardPct(
  state: MonopolyGameState,
  playerId?: string | null,
): { x: number; y: number } | null {
  if (!playerId) return null;
  const p = state.players.find((item) => item.id === playerId);
  if (!p) return null;
  const slot = getTileSlot(p.position);
  return { x: slot.centerX, y: slot.centerY };
}

export function spawnCoinFountain(
  eng: FxEngineState,
  pctX: number,
  pctY: number,
  count: number,
): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const origin = pctToPx(pctX, pctY, w, h);
  const scale = Math.max(0.75, w / 600);

  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.15;
    const speed = (165 + Math.random() * 195) * scale;
    eng.coins.push({
      x: origin.x + (Math.random() - 0.5) * 14,
      y: origin.y + (Math.random() - 0.5) * 8,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 540 * scale,
      radius: Math.max(3.8, w * 0.0082) * (0.85 + Math.random() * 0.35),
      spinPhase: Math.random() * Math.PI * 2,
      spinSpeed: 10 + Math.random() * 8,
      age: 0,
      maxAge: 1.15 + Math.random() * 0.5,
    });
  }

  for (let i = 0; i < 12; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = (55 + Math.random() * 115) * scale;
    eng.sparks.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 50 * scale,
      drag: 2.2,
      gravity: 90 * scale,
      size: Math.max(3.5, w * 0.008),
      color: i % 2 === 0 ? '#FEF08A' : '#F59E0B',
      shape: 'dot',
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 6,
      age: 0,
      maxAge: 0.8 + Math.random() * 0.4,
    });
  }
}

export function spawnBezierCoinStream(
  eng: FxEngineState,
  fromPct: { x: number; y: number },
  toPct: { x: number; y: number },
  orbCount: number,
  color: string,
): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const s = pctToPx(fromPct.x, fromPct.y, w, h);
  const e = pctToPx(toPct.x, toPct.y, w, h);
  const midX = (s.x + e.x) * 0.5;
  const midY = (s.y + e.y) * 0.5;
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  const dist = Math.hypot(dx, dy);
  const arcLift = Math.max(46, Math.min(130, dist * 0.34));
  const nx = dist > 1 ? -dy / dist : 0;
  const ny = dist > 1 ? dx / dist : -1;

  for (let i = 0; i < orbCount; i += 1) {
    const spread = (i / Math.max(1, orbCount - 1) - 0.5) * 28;
    eng.bezierOrbs.push({
      sx: s.x,
      sy: s.y,
      cx: midX + nx * (arcLift * 0.5 + spread),
      cy: midY + ny * (arcLift * 0.5) - arcLift * 0.65,
      ex: e.x,
      ey: e.y,
      delay: i * 0.042,
      age: 0,
      duration: 0.56 + Math.random() * 0.14,
      radius: Math.max(3.5, w * 0.0076),
      color,
    });
  }
}

export function spawnShockwave(
  eng: FxEngineState,
  pctX: number,
  pctY: number,
  color: string,
  radiusPct: number,
  doubleRing = true,
): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const pos = pctToPx(pctX, pctY, w, h);
  const maxR = (radiusPct / 100) * w;
  eng.rings.push({
    x: pos.x,
    y: pos.y,
    maxRadius: maxR,
    age: 0,
    duration: 0.78,
    delay: 0,
    color,
    lineWidth: 3.4,
  });
  if (doubleRing) {
    eng.rings.push({
      x: pos.x,
      y: pos.y,
      maxRadius: maxR * 1.24,
      age: 0,
      duration: 0.88,
      delay: 0.12,
      color,
      lineWidth: 2.2,
    });
  }
}

function spawnConstructionBurst(
  eng: FxEngineState,
  pctX: number,
  pctY: number,
  isHotel: boolean,
  isSell: boolean,
): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const origin = pctToPx(pctX, pctY, w, h);
  const scale = Math.max(0.75, w / 600);
  const dustCount = isHotel ? 14 : 9;

  for (let i = 0; i < dustCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = (32 + Math.random() * 78) * scale;
    eng.sparks.push({
      x: origin.x + (Math.random() - 0.5) * 10,
      y: origin.y + (Math.random() - 0.5) * 10,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 16 * scale,
      drag: 2.8,
      gravity: 20 * scale,
      size: Math.max(4, w * 0.011),
      color: isSell ? '#E7E5E4' : '#FEF3C7',
      shape: 'dust',
      rot: 0,
      vrot: 0,
      age: 0,
      maxAge: 0.52 + Math.random() * 0.25,
    });
  }

  const sparkleCount = isHotel ? 18 : 11;
  for (let i = 0; i < sparkleCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = (65 + Math.random() * 120) * scale;
    eng.sparks.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 35 * scale,
      drag: 2.4,
      gravity: 110 * scale,
      size: Math.max(3.5, w * (isHotel ? 0.01 : 0.0075)),
      color: isHotel
        ? i % 2 === 0
          ? '#FEF08A'
          : '#EF4444'
        : i % 2 === 0
          ? '#34D399'
          : '#F5DF94',
      shape: 'dot',
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 7,
      age: 0,
      maxAge: 0.62 + Math.random() * 0.3,
    });
  }

  if (isHotel) {
    spawnShockwave(eng, pctX, pctY, '#F59E0B', 9.5, true);
  }
}

function spawnLightningSparks(
  eng: FxEngineState,
  pctX: number,
  pctY: number,
): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const origin = pctToPx(pctX, pctY, w, h);
  const scale = Math.max(0.75, w / 600);

  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.25;
    const spd = (115 + Math.random() * 95) * scale;
    eng.sparks.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      drag: 3.1,
      gravity: 0,
      size: Math.max(5, w * 0.013),
      color: i % 2 === 0 ? '#FEF08A' : '#F59E0B',
      shape: 'bolt',
      rot: a,
      vrot: 0,
      age: 0,
      maxAge: 0.48 + Math.random() * 0.2,
    });
  }
}

export interface EmitFxEventOptions {
  /** When true, card_drawn defers glow/mood FX to controlled `cardSpotlight`. */
  deferCardFxToSpotlight?: boolean;
}

export function emitFxForEvent(
  eng: FxEngineState,
  gameState: MonopolyGameState,
  ev: GameEvent,
  options?: EmitFxEventOptions,
): boolean {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const tilePct =
    typeof ev.tileIndex === 'number'
      ? {
          x: getTileSlot(ev.tileIndex).centerX,
          y: getTileSlot(ev.tileIndex).centerY,
        }
      : (getPlayerBoardPct(gameState, ev.actorId) ?? { x: 50, y: 50 });

  switch (ev.type) {
    case 'passed_go': {
      const goSlot = getTileSlot(0);
      spawnCoinFountain(eng, goSlot.centerX, goSlot.centerY, 22);
      spawnShockwave(eng, goSlot.centerX, goSlot.centerY, '#10B981', 10.5);
      return true;
    }
    case 'free_parking_won': {
      const fpSlot = getTileSlot(20);
      spawnCoinFountain(eng, fpSlot.centerX, fpSlot.centerY, 28);
      spawnShockwave(eng, fpSlot.centerX, fpSlot.centerY, '#F59E0B', 12.5);
      return true;
    }
    case 'rent_paid': {
      const ownerId =
        ev.targetId ??
        (typeof ev.tileIndex === 'number'
          ? gameState.properties[ev.tileIndex]?.ownerId
          : null);
      const ownerPct = getPlayerBoardPct(gameState, ownerId) ?? {
        x: 50,
        y: 50,
      };
      const amt = ev.amount ?? 0;
      const orbCount = amt >= 800 ? 15 : amt >= 300 ? 12 : 9;
      spawnBezierCoinStream(eng, tilePct, ownerPct, orbCount, '#F59E0B');
      if (amt >= 450) {
        spawnShockwave(eng, tilePct.x, tilePct.y, '#EF4444', 10, true);
      }
      return true;
    }
    case 'tax_paid': {
      const destPct = gameState.rules.freeParkingPot
        ? { x: getTileSlot(20).centerX, y: getTileSlot(20).centerY }
        : { x: 50, y: 50 };
      spawnBezierCoinStream(eng, tilePct, destPct, 10, '#F59E0B');
      return true;
    }
    case 'property_bought':
    case 'auction_won': {
      spawnBezierCoinStream(eng, tilePct, { x: 50, y: 50 }, 9, '#F5DF94');
      spawnShockwave(eng, tilePct.x, tilePct.y, '#10B981', 9.5, true);
      return true;
    }
    case 'auction_started': {
      spawnShockwave(eng, tilePct.x, tilePct.y, '#EF4444', 9.5, false);
      return true;
    }
    case 'house_built': {
      const isHotel =
        typeof ev.tileIndex === 'number' &&
        Boolean(gameState.properties[ev.tileIndex]?.hotel);
      spawnConstructionBurst(eng, tilePct.x, tilePct.y, isHotel, false);
      return true;
    }
    case 'house_sold': {
      spawnConstructionBurst(eng, tilePct.x, tilePct.y, false, true);
      return true;
    }
    case 'dice_rolled': {
      if (ev.dice && ev.dice[0] === ev.dice[1]) {
        spawnShockwave(eng, 50, 50, '#F59E0B', 17, true);
        spawnLightningSparks(eng, 50, 50);
        return true;
      }
      return false;
    }
    case 'rent_waived': {
      emitRentWaivedShieldFx(eng, tilePct.x, tilePct.y);
      return true;
    }
    case 'vietnam_quick_win': {
      emitVietnamQuickWinFireworks(eng);
      return true;
    }
    case 'card_drawn': {
      // When parent controls `cardSpotlight` during deferred `card_reveal`,
      // wait for `cardSpotlight.stage` ('glow' / 'reveal') so dice & token hop settle first.
      if (gameState.phase === 'card_reveal') {
        if (options?.deferCardFxToSpotlight) {
          return false;
        }
        const deck =
          gameState.lastDrawnCard?.card.deck ??
          (ev.cardId?.startsWith('CC') ? 'community_chest' : 'chance');
        const spotTile =
          typeof ev.tileIndex === 'number'
            ? ev.tileIndex
            : (gameState.lastDrawnCard?.tileIndex ??
              gameState.players.find((p) => p.id === ev.actorId)?.position ??
              7);
        emitCardSpotlightFx(eng, deck, spotTile);
        return true;
      }
      const sentiment =
        ev.sentiment ??
        gameState.lastDrawnCard?.sentiment ??
        gameState.lastDrawnCard?.card.sentiment;
      if (sentiment) {
        emitCardMoodResolutionFx(eng, tilePct.x, tilePct.y, sentiment);
        return true;
      }
      const drawn = gameState.lastDrawnCard?.card;
      if (
        drawn &&
        (drawn.effect === 'collect_bank' ||
          drawn.effect === 'collect_each_player')
      ) {
        spawnCoinFountain(eng, tilePct.x, tilePct.y, 18);
        return true;
      }
      if (drawn && drawn.effect === 'pay_bank') {
        spawnBezierCoinStream(eng, tilePct, { x: 50, y: 50 }, 8, '#F59E0B');
        return true;
      }
      return false;
    }
    case 'sent_to_jail': {
      const cellPos = pctToPx(8.85, 91.6, w, h);
      eng.jailSlams.push({
        x: cellPos.x,
        y: cellPos.y,
        size: Math.max(40, w * 0.095),
        age: 0,
        duration: 1.45,
      });
      spawnShockwave(eng, 8.85, 91.6, '#DC2626', 11.5, true);
      return true;
    }
    case 'player_bankrupt': {
      spawnShockwave(eng, tilePct.x, tilePct.y, '#DC2626', 14.5, true);
      return true;
    }
    default:
      return false;
  }
}

export function emitMonopolyBurst(eng: FxEngineState, group: ColorGroup): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const indices = getGroupTileIndices(group);
  indices.forEach((tileIdx, idx) => {
    const slot = getTileSlot(tileIdx);
    const pos = pctToPx(slot.centerX, slot.centerY, w, h);
    eng.rings.push({
      x: pos.x,
      y: pos.y,
      maxRadius: w * 0.095,
      age: 0,
      duration: 0.75,
      delay: idx * 0.09,
      color: '#F5DF94',
      lineWidth: 3.2,
    });
    for (let s = 0; s < 8; s += 1) {
      const a = (s / 8) * Math.PI * 2;
      eng.sparks.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(a) * 90,
        vy: Math.sin(a) * 90,
        drag: 2.5,
        gravity: 20,
        size: Math.max(4, w * 0.009),
        color: s % 2 === 0 ? '#FEF08A' : '#D4AF37',
        shape: 'dot',
        rot: a,
        vrot: 4,
        age: 0,
        maxAge: 0.72,
      });
    }
  });
}

export function emitVictoryFireworks(eng: FxEngineState): void {
  const w = eng.width || 600;
  const h = eng.height || 600;
  const scale = Math.max(0.75, w / 600);
  const origins: readonly [number, number][] = [
    [28, 30],
    [72, 30],
    [50, 48],
    [34, 66],
    [66, 66],
  ];

  origins.forEach(([oxPct, oyPct], idx) => {
    const pos = pctToPx(oxPct, oyPct, w, h);
    eng.rings.push({
      x: pos.x,
      y: pos.y,
      maxRadius: w * 0.14,
      age: 0,
      duration: 0.85,
      delay: idx * 0.18,
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      lineWidth: 3,
    });
    for (let i = 0; i < 22; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = (80 + Math.random() * 190) * scale;
      eng.sparks.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 70 * scale,
        drag: 1.4,
        gravity: 210 * scale,
        size: Math.max(4.5, w * 0.011),
        color:
          CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        shape: i % 4 === 0 ? 'dot' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        age: -idx * 0.18,
        maxAge: 1.75 + Math.random() * 0.75,
      });
    }
  });
}

export function stepAndDrawFxFrame(
  ctx: CanvasRenderingContext2D,
  eng: FxEngineState,
  dt: number,
): void {
  const w = eng.width;
  const h = eng.height;
  if (w <= 0 || h <= 0) return;

  ctx.save();
  ctx.setTransform(eng.dpr, 0, 0, eng.dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // 1. Expanding multi-ring impact shockwaves
  for (let i = eng.rings.length - 1; i >= 0; i -= 1) {
    const ring = eng.rings[i];
    ring.age += dt;
    if (ring.age < ring.delay) continue;
    const elapsed = ring.age - ring.delay;
    if (elapsed >= ring.duration) {
      eng.rings.splice(i, 1);
      continue;
    }
    const t = elapsed / ring.duration;
    const easeOut = 1 - Math.pow(1 - t, 3);
    const radius = Math.max(2, ring.maxRadius * easeOut);
    const alpha = (1 - t) * (1 - t) * 0.88;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - t * 0.55));
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.22;
    ctx.fillStyle = ring.color;
    ctx.fill();
    ctx.restore();
  }

  // 2. Curved Bezier coin transfer streams
  for (let i = eng.bezierOrbs.length - 1; i >= 0; i -= 1) {
    const orb = eng.bezierOrbs[i];
    orb.age += dt;
    if (orb.age < orb.delay) continue;
    const elapsed = orb.age - orb.delay;
    if (elapsed >= orb.duration) {
      eng.rings.push({
        x: orb.ex,
        y: orb.ey,
        maxRadius: Math.max(14, w * 0.032),
        age: 0,
        duration: 0.32,
        delay: 0,
        color: orb.color,
        lineWidth: 2,
      });
      eng.bezierOrbs.splice(i, 1);
      continue;
    }
    const t = elapsed / orb.duration;
    const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const inv = 1 - easeT;
    const px =
      inv * inv * orb.sx + 2 * inv * easeT * orb.cx + easeT * easeT * orb.ex;
    const py =
      inv * inv * orb.sy + 2 * inv * easeT * orb.cy + easeT * easeT * orb.ey;

    for (let s = 3; s >= 1; s -= 1) {
      const tt = Math.max(0, easeT - s * 0.055);
      const tinv = 1 - tt;
      const tx =
        tinv * tinv * orb.sx + 2 * tinv * tt * orb.cx + tt * tt * orb.ex;
      const ty =
        tinv * tinv * orb.sy + 2 * tinv * tt * orb.cy + tt * tt * orb.ey;
      ctx.beginPath();
      ctx.arc(tx, ty, orb.radius * (1 - s * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = orb.color;
      ctx.globalAlpha = (0.45 - s * 0.11) * (1 - t * 0.25);
      ctx.fill();
    }

    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.arc(px, py, orb.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#F5DF94';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#92400E';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      px - orb.radius * 0.28,
      py - orb.radius * 0.28,
      orb.radius * 0.34,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 3. Spinning gold coin fountains
  for (let i = eng.coins.length - 1; i >= 0; i -= 1) {
    const c = eng.coins[i];
    c.age += dt;
    if (c.age >= c.maxAge) {
      eng.coins.splice(i, 1);
      continue;
    }
    c.vy += c.gravity * dt;
    c.vx *= 1 - 0.9 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.spinPhase += c.spinSpeed * dt;

    const life = 1 - c.age / c.maxAge;
    const alpha = life < 0.25 ? life / 0.25 : 1;
    const flipScale = Math.max(0.18, Math.abs(Math.cos(c.spinPhase)));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(c.x, c.y);
    ctx.beginPath();
    ctx.ellipse(0, 0, c.radius * flipScale, c.radius, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#EAB308';
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = '#92400E';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      c.radius * 0.65 * flipScale,
      c.radius * 0.65,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
    ctx.restore();
  }

  // 4. Construction dust, sparkles, lightning bolts & victory confetti
  for (let i = eng.sparks.length - 1; i >= 0; i -= 1) {
    const p = eng.sparks[i];
    p.age += dt;
    if (p.age < 0) continue;
    if (p.age >= p.maxAge) {
      eng.sparks.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    const damp = Math.max(0, 1 - p.drag * dt);
    p.vx *= damp;
    p.vy *= damp;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;

    const remain = 1 - p.age / p.maxAge;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remain * 1.4);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);

    if (p.shape === 'confetti') {
      const sway = Math.cos(p.age * 9 + p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(
        -p.size * 0.5,
        -p.size * 0.3 * sway,
        p.size,
        Math.max(2, Math.abs(p.size * 0.6 * sway)),
      );
    } else if (p.shape === 'dust') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1.4 - remain * 0.5), 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = remain * 0.42;
      ctx.fill();
    } else if (p.shape === 'bolt') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(0, -p.size * 0.45);
      ctx.lineTo(p.size, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      const s = p.size * (0.65 + remain * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.3, -s * 0.3);
      ctx.lineTo(s, 0);
      ctx.lineTo(s * 0.3, s * 0.3);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.3, s * 0.3);
      ctx.lineTo(-s, 0);
      ctx.lineTo(-s * 0.3, -s * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 5. Slamming Iron Jail Bars + Crimson Strobe Flash over Tile 10
  for (let i = eng.jailSlams.length - 1; i >= 0; i -= 1) {
    const slam = eng.jailSlams[i];
    slam.age += dt;
    if (slam.age >= slam.duration) {
      eng.jailSlams.splice(i, 1);
      continue;
    }

    const t = slam.age / slam.duration;
    const half = slam.size * 0.5;
    const left = slam.x - half;
    const top = slam.y - half;

    let dropProgress = 1;
    let recoilPx = 0;
    if (t < 0.2) {
      const p = t / 0.2;
      dropProgress = p * p;
    } else if (t < 0.34) {
      const p = (t - 0.2) / 0.14;
      recoilPx = -Math.sin(p * Math.PI) * slam.size * 0.08;
    }

    const fadeAlpha = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
    ctx.save();
    ctx.globalAlpha = fadeAlpha;

    if (t >= 0.18 && t <= 0.62) {
      const strobe = Math.abs(Math.sin((t - 0.18) * Math.PI * 5));
      ctx.fillStyle = `rgba(220, 38, 38, ${(0.38 * strobe * fadeAlpha).toFixed(3)})`;
      ctx.fillRect(left - 4, top - 4, slam.size + 8, slam.size + 8);
    }

    ctx.beginPath();
    ctx.rect(left - 2, top - slam.size * 0.15, slam.size + 4, slam.size * 1.2);
    ctx.clip();

    const barOffsetY = -slam.size * (1 - dropProgress) + recoilPx;
    const barCount = 5;
    const barWidth = Math.max(2.5, slam.size * 0.075);

    for (let b = 0; b < barCount; b += 1) {
      const bx = left + ((b + 0.5) / barCount) * slam.size - barWidth * 0.5;
      ctx.fillStyle = '#1C1917';
      ctx.fillRect(bx, top + barOffsetY, barWidth, slam.size);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.fillRect(
        bx + 0.8,
        top + barOffsetY,
        Math.max(1, barWidth * 0.28),
        slam.size,
      );
    }

    const beamH = Math.max(3, slam.size * 0.09);
    ctx.fillStyle = '#292524';
    ctx.fillRect(left, top + barOffsetY, slam.size, beamH);
    ctx.fillRect(left, top + slam.size - beamH + barOffsetY, slam.size, beamH);
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left, top + barOffsetY, slam.size, slam.size);
    ctx.restore();
  }

  ctx.restore();
}
