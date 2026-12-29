import type { Vec3 } from '@/lib/about/math3d';
import {
  COLOR_GROUP_ORDER,
  getGroupTileIndices,
} from '@/lib/minigame/monopoly/boardData';
import type {
  ColorGroup,
  GameEvent,
  GameSpeed,
  MonopolyGameState,
  PlayerState,
  PropertyState,
} from '@/lib/minigame/monopoly/types';

import {
  type BoardCardSpotlight,
  type TileEdge,
  getTokenBoardCoord,
  TILE_GRID_SLOTS,
} from '../board/boardGeometry';

/* ============================================================================
 * Public Component Contract
 * ========================================================================== */

export interface MonopolyBoardWebGL3DProps {
  gameState: MonopolyGameState;
  activePlayerId?: string | null;
  localPlayerId?: string | null;
  selectedTileId: number | null;
  onSelectTile: (tileId: number) => void;
  recentEvents: GameEvent[];
  isRollingDice?: boolean;
  diceOverride?: [number, number] | null;
  diceRollNonce?: number;
  onQuickRoll?: () => void;
  canRoll?: boolean;
  gameSpeed?: GameSpeed;
  cardSpotlight?: BoardCardSpotlight | null;
  reducedMotion?: boolean;
  followCamera?: boolean;
  onFollowCameraChange?: (follow: boolean) => void;
  resetViewSignal?: number;
}

/* ============================================================================
 * World Coordinate System Constants
 * ========================================================================== */

/** Playing surface spans [-5.0, +5.0] in X and Z; y = 0 is top tabletop plane. */
export const BOARD_SIZE_WORLD = 10.0;
export const BOARD_HALF_WORLD = BOARD_SIZE_WORLD * 0.5;
export const PLINTH_HALF_WORLD = 5.56;
export const PLINTH_DEPTH_WORLD = 0.54;

/** Matches 11x11 grid ratio `1.55fr repeat(9, 1fr) 1.55fr` (total = 12.10). */
export const CORNER_FR = 1.55;
export const TOTAL_FR = CORNER_FR * 2 + 9;
export const CORNER_WORLD = (CORNER_FR / TOTAL_FR) * BOARD_SIZE_WORLD;
export const SIDE_WORLD = (1 / TOTAL_FR) * BOARD_SIZE_WORLD;
export const INNER_HALF_WORLD = BOARD_HALF_WORLD - CORNER_WORLD;
export const DICE_TRAY_RADIUS_WORLD = 1.62;

export const CHANCE_DECK_POS: Vec3 = [-1.98, 0.01, -1.62];
export const CHANCE_DECK_ROT_Y = 0.52;
export const CHEST_DECK_POS: Vec3 = [1.98, 0.01, 1.62];
export const CHEST_DECK_ROT_Y = -0.52;

export interface TileWorldRect {
  index: number;
  edge: TileEdge;
  isCorner: boolean;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  /** Outward-to-center facing yaw angle for 3D buildings on this tile. */
  facingYaw: number;
}

export interface BuildingSlotTransform {
  x: number;
  z: number;
  yaw: number;
}

export type PickResult =
  | { kind: 'tile'; tileId: number }
  | { kind: 'dice_tray' }
  | null;

export interface HoverTooltipState {
  visible: boolean;
  tileId: number | null;
  screenX: number;
  screenY: number;
  isDiceTray: boolean;
}

export interface CalloutBannerState {
  visible: boolean;
  text: string;
  subText: string;
  variant: 'credit' | 'debit' | 'gold' | 'crimson' | 'monopoly' | 'shield';
  screenX: number;
  screenY: number;
  opacity: number;
}

export interface Board3DSyncSnapshot {
  gameState: MonopolyGameState;
  activePlayerId: string | null;
  localPlayerId: string | null;
  selectedTileId: number | null;
  recentEvents: GameEvent[];
  isRollingDice: boolean;
  diceOverride: [number, number] | null;
  diceRollNonce: number;
  canRoll: boolean;
  gameSpeed?: GameSpeed;
  cardSpotlight?: BoardCardSpotlight | null;
  reducedMotion: boolean;
  followCamera: boolean;
  isDark: boolean;
}

export interface Board3DEngineCallbacks {
  onHoverChange?: (hover: HoverTooltipState) => void;
  onCalloutChange?: (callout: CalloutBannerState) => void;
  onManualOrbitStart?: () => void;
}

export interface Board3DEngineHandle {
  readonly backend: 'webgl2' | 'canvas2d';
  resize(width: number, height: number, dpr: number): void;
  syncState(snapshot: Board3DSyncSnapshot): void;
  stepAndRender(nowMs: number, isIdleFrame: boolean): boolean;
  orbitBy(deltaYaw: number, deltaPitch: number): void;
  zoomBy(deltaDistance: number): void;
  rotateQuarterTurn(): void;
  resetView(): void;
  setTheme(isDark: boolean): void;
  pickAt(localX: number, localY: number): PickResult;
  setHoveredPick(pick: PickResult, screenX: number, screenY: number): void;
  markDirty(): void;
  dispose(): void;
}

/* ============================================================================
 * Geometry Mapping Utilities
 * ========================================================================== */

export function boardPctToWorldXZ(
  pctX: number,
  pctY: number,
): [number, number] {
  return [
    (pctX / 100 - 0.5) * BOARD_SIZE_WORLD,
    (pctY / 100 - 0.5) * BOARD_SIZE_WORLD,
  ];
}

function trackBoundsWorld(track1Based: number): [number, number] {
  if (track1Based === 1) {
    return [-BOARD_HALF_WORLD, -BOARD_HALF_WORLD + CORNER_WORLD];
  }
  if (track1Based === 11) {
    return [BOARD_HALF_WORLD - CORNER_WORLD, BOARD_HALF_WORLD];
  }
  const start =
    -BOARD_HALF_WORLD + CORNER_WORLD + (track1Based - 2) * SIDE_WORLD;
  return [start, start + SIDE_WORLD];
}

function buildTileWorldRects(): readonly TileWorldRect[] {
  const rects: TileWorldRect[] = [];
  for (let i = 0; i < 40; i += 1) {
    const slot = TILE_GRID_SLOTS[i];
    const [minX, maxX] = trackBoundsWorld(slot.gridColumn);
    const [minZ, maxZ] = trackBoundsWorld(slot.gridRow);
    let facingYaw = 0;
    if (slot.edge === 'bottom') facingYaw = 0;
    else if (slot.edge === 'top') facingYaw = Math.PI;
    else if (slot.edge === 'left') facingYaw = Math.PI * 0.5;
    else if (slot.edge === 'right') facingYaw = -Math.PI * 0.5;

    rects.push({
      index: i,
      edge: slot.edge,
      isCorner: slot.isCorner,
      minX,
      maxX,
      minZ,
      maxZ,
      centerX: (minX + maxX) * 0.5,
      centerZ: (minZ + maxZ) * 0.5,
      width: maxX - minX,
      depth: maxZ - minZ,
      facingYaw,
    });
  }
  return rects;
}

export const TILE_WORLD_RECTS: readonly TileWorldRect[] = buildTileWorldRects();

export function getTileWorldRect(tileIndex: number): TileWorldRect {
  const norm = ((tileIndex % 40) + 40) % 40;
  return TILE_WORLD_RECTS[norm];
}

/**
 * Returns exact XZ coordinates along a property tile's color band for
 * 1..4 houses or 1 centered hotel.
 */
export function getTileBuildingSlots(
  tileIndex: number,
  count: number,
  isHotel: boolean,
): BuildingSlotTransform[] {
  const rect = getTileWorldRect(tileIndex);
  if (rect.isCorner) return [];

  const slots: BuildingSlotTransform[] = [];
  const total = isHotel ? 1 : Math.min(4, Math.max(0, count));
  if (total === 0) return slots;

  const bandOffset = CORNER_WORLD * 0.375;
  const span = SIDE_WORLD * 0.72;

  for (let i = 0; i < total; i += 1) {
    const frac = total === 1 ? 0 : i / (total - 1) - 0.5;
    const along = frac * span;

    if (rect.edge === 'bottom') {
      slots.push({
        x: rect.centerX + along,
        z: rect.centerZ - bandOffset,
        yaw: 0,
      });
    } else if (rect.edge === 'top') {
      slots.push({
        x: rect.centerX - along,
        z: rect.centerZ + bandOffset,
        yaw: Math.PI,
      });
    } else if (rect.edge === 'left') {
      slots.push({
        x: rect.centerX + bandOffset,
        z: rect.centerZ + along,
        yaw: Math.PI * 0.5,
      });
    } else if (rect.edge === 'right') {
      slots.push({
        x: rect.centerX - bandOffset,
        z: rect.centerZ - along,
        yaw: -Math.PI * 0.5,
      });
    }
  }
  return slots;
}

/**
 * Computes non-overlapping world XZ positions for all live players.
 */
export function computePlayerWorldCoords(
  players: readonly PlayerState[],
): Record<string, [number, number]> {
  const live = players.filter((p) => !p.bankrupt);
  const groups = new Map<string, PlayerState[]>();
  for (const p of live) {
    const key = `${p.position}:${p.inJail ? 'jail' : 'free'}`;
    const list = groups.get(key);
    if (list) list.push(p);
    else groups.set(key, [p]);
  }

  const out: Record<string, [number, number]> = {};
  groups.forEach((list) => {
    list.forEach((player, idx) => {
      const pct = getTokenBoardCoord(
        player.position,
        player.inJail,
        idx,
        list.length,
      );
      out[player.id] = boardPctToWorldXZ(pct.x, pct.y);
    });
  });
  return out;
}

/**
 * Builds perimeter-following tile steps so tokens ALWAYS hop around corners
 * and never cut chords diagonally across the center felt.
 */
export function buildHopTilePath3D(
  fromTile: number,
  toTile: number,
  toInJail: boolean,
): number[] {
  const start = ((fromTile % 40) + 40) % 40;
  const end = ((toTile % 40) + 40) % 40;
  if (start === end) return [];
  if (toInJail && end === 10) {
    return [10];
  }

  const forward = (end - start + 40) % 40;
  const backward = (start - end + 40) % 40;

  if (backward <= 4 && backward < forward) {
    const steps: number[] = [];
    for (let s = 1; s <= backward; s += 1) {
      steps.push((start - s + 40) % 40);
    }
    return steps;
  }

  // Step tile-by-tile up to 14; for longer teleports keep corners intact!
  if (forward <= 14) {
    const steps: number[] = [];
    for (let s = 1; s <= forward; s += 1) {
      steps.push((start + s) % 40);
    }
    return steps;
  }

  const steps: number[] = [];
  const stride = forward > 26 ? 3 : 2;
  for (let d = 1; d <= forward; d += 1) {
    const tile = (start + d) % 40;
    const isCorner = tile % 10 === 0;
    if (isCorner || d === forward || d % stride === 0) {
      if (steps[steps.length - 1] !== tile) {
        steps.push(tile);
      }
    }
  }
  return steps;
}

export function computeMonopolyMap(
  properties: Record<number, PropertyState>,
): Partial<Record<ColorGroup, string>> {
  const map: Partial<Record<ColorGroup, string>> = {};
  for (const group of COLOR_GROUP_ORDER) {
    const indices = getGroupTileIndices(group);
    const firstOwner = properties[indices[0]]?.ownerId;
    if (!firstOwner) continue;
    let complete = true;
    for (const idx of indices) {
      if (properties[idx]?.ownerId !== firstOwner) {
        complete = false;
        break;
      }
    }
    if (complete) {
      map[group] = firstOwner;
    }
  }
  return map;
}

export function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r / 255, g / 255, b / 255];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return [0.83, 0.68, 0.22];
}

export function pickBoardXZ(x: number, z: number): PickResult {
  if (
    x < -BOARD_HALF_WORLD ||
    x > BOARD_HALF_WORLD ||
    z < -BOARD_HALF_WORLD ||
    z > BOARD_HALF_WORLD
  ) {
    return null;
  }

  // Center dice medallion hit check
  if (Math.hypot(x, z) <= DICE_TRAY_RADIUS_WORLD) {
    return { kind: 'dice_tray' };
  }

  // Perimeter 40 tiles hit check
  for (let i = 0; i < 40; i += 1) {
    const r = TILE_WORLD_RECTS[i];
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return { kind: 'tile', tileId: r.index };
    }
  }

  return null;
}

export function isDocumentDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  if (root.classList.contains('dark')) return true;
  const attr = root.getAttribute('data-theme');
  if (attr && attr.toLowerCase().includes('dark')) return true;
  return false;
}
