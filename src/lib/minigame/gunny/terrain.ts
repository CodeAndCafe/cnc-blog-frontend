import type { CraterRecord, MapId } from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

const GRID_W = GUNNY_WORLD.GRID_W;
const GRID_H = GUNNY_WORLD.GRID_H;
const CELL = GUNNY_WORLD.CELL_SIZE;
const ROW_BYTES = GRID_W >> 3;
const TOTAL_BYTES = ROW_BYTES * GRID_H;

function clampInt(val: number, min: number, max: number): number {
  const n = Math.floor(val);
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

function hashCraterNoise(cx: number, cy: number, gx: number, gy: number): number {
  let h =
    Math.imul(Math.floor(cx) * 73856093, 1) ^
    Math.imul(Math.floor(cy) * 19349663, 1) ^
    Math.imul(gx * 83492791, 1) ^
    Math.imul(gy * 2971215073, 1);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 1000) / 1000;
}

export class GunnyTerrain {
  public readonly mapId: MapId;
  public readonly width = GUNNY_WORLD.WORLD_WIDTH;
  public readonly height = GUNNY_WORLD.WORLD_HEIGHT;
  public readonly gridW = GRID_W;
  public readonly gridH = GRID_H;
  public readonly cellSize = CELL;
  public readonly fore: Uint8Array;
  public readonly bedrock: Uint8Array;

  constructor(mapId: MapId) {
    this.mapId = mapId;
    this.fore = new Uint8Array(TOTAL_BYTES);
    this.bedrock = new Uint8Array(TOTAL_BYTES);
    this.generateBaseMap(mapId);
  }

  public clone(): GunnyTerrain {
    const copy = Object.create(GunnyTerrain.prototype) as GunnyTerrain;
    (copy as { mapId: MapId }).mapId = this.mapId;
    (copy as { width: number }).width = this.width;
    (copy as { height: number }).height = this.height;
    (copy as { gridW: number }).gridW = this.gridW;
    (copy as { gridH: number }).gridH = this.gridH;
    (copy as { cellSize: number }).cellSize = this.cellSize;
    (copy as { fore: Uint8Array }).fore = new Uint8Array(this.fore);
    (copy as { bedrock: Uint8Array }).bedrock = new Uint8Array(this.bedrock);
    return copy;
  }

  public setForeCell(gx: number, gy: number, solid: boolean): void {
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return;
    const byteIdx = gy * ROW_BYTES + (gx >> 3);
    const mask = 1 << (7 - (gx & 7));
    if (solid) this.fore[byteIdx] |= mask;
    else this.fore[byteIdx] &= ~mask;
  }

  public setBedrockCell(gx: number, gy: number, solid: boolean): void {
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return;
    const byteIdx = gy * ROW_BYTES + (gx >> 3);
    const mask = 1 << (7 - (gx & 7));
    if (solid) this.bedrock[byteIdx] |= mask;
    else this.bedrock[byteIdx] &= ~mask;
  }

  public isForeCell(gx: number, gy: number): boolean {
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    const byteIdx = gy * ROW_BYTES + (gx >> 3);
    return (this.fore[byteIdx] & (1 << (7 - (gx & 7)))) !== 0;
  }

  public isBedrockCell(gx: number, gy: number): boolean {
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    const byteIdx = gy * ROW_BYTES + (gx >> 3);
    return (this.bedrock[byteIdx] & (1 << (7 - (gx & 7)))) !== 0;
  }

  public isFore(wx: number, wy: number): boolean {
    return this.isForeCell(Math.floor(wx / CELL), Math.floor(wy / CELL));
  }

  public isBedrock(wx: number, wy: number): boolean {
    return this.isBedrockCell(Math.floor(wx / CELL), Math.floor(wy / CELL));
  }

  public isSolid(wx: number, wy: number): boolean {
    const gx = Math.floor(wx / CELL);
    const gy = Math.floor(wy / CELL);
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    const byteIdx = gy * ROW_BYTES + (gx >> 3);
    const mask = 1 << (7 - (gx & 7));
    return ((this.fore[byteIdx] | this.bedrock[byteIdx]) & mask) !== 0;
  }

  public isRectSolidQuick(
    wx: number,
    wy: number,
    halfW = 3,
    halfH = 3,
  ): boolean {
    return (
      this.isSolid(wx, wy) ||
      this.isSolid(wx - halfW, wy - halfH) ||
      this.isSolid(wx + halfW, wy - halfH) ||
      this.isSolid(wx - halfW, wy + halfH) ||
      this.isSolid(wx + halfW, wy + halfH)
    );
  }

  public digCrater(cx: number, cy: number, radiusPx: number): number {
    if (radiusPx <= 0) return 0;
    const rCells = Math.ceil((radiusPx + 4) / CELL);
    const gcx = Math.floor(cx / CELL);
    const gcy = Math.floor(cy / CELL);
    const minGx = clampInt(gcx - rCells, 0, GRID_W - 1);
    const maxGx = clampInt(gcx + rCells, 0, GRID_W - 1);
    const minGy = clampInt(gcy - rCells, 0, GRID_H - 1);
    const maxGy = clampInt(gcy + rCells, 0, GRID_H - 1);

    let cleared = 0;
    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const wy = gy * CELL + 1;
      const dy = wy - cy;
      const dy2 = dy * dy;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        if (!this.isForeCell(gx, gy)) continue;
        const wx = gx * CELL + 1;
        const dx = wx - cx;
        const dist = Math.sqrt(dx * dx + dy2);
        const jitter =
          (hashCraterNoise(cx, cy, gx, gy) - 0.5) * Math.min(7, radiusPx * 0.16);
        if (dist <= radiusPx + jitter) {
          this.setForeCell(gx, gy, false);
          cleared += 1;
        }
      }
    }
    return cleared;
  }

  public applyCraters(craters: readonly CraterRecord[]): void {
    for (const c of craters) {
      this.digCrater(c.x, c.y, c.radius);
    }
  }

  public findGroundY(wx: number, startY: number): number | null {
    const x = Math.max(4, Math.min(this.width - 5, Math.round(wx)));
    const y0 = Math.max(0, Math.floor(startY));
    for (let y = y0; y < GUNNY_WORLD.ABYSS_Y; y += CELL) {
      if (this.isSolid(x, y) || this.isSolid(x - 2, y) || this.isSolid(x + 2, y)) {
        return y;
      }
    }
    return null;
  }

  public findSurfaceNear(wx: number, hintY: number): number | null {
    const x = Math.max(8, Math.min(this.width - 9, Math.round(wx)));
    const y = Math.max(20, Math.min(GUNNY_WORLD.ABYSS_Y - 2, Math.round(hintY)));

    // If inside terrain, step upward to reach air
    if (this.isSolid(x, y)) {
      let up = y;
      while (up > 20 && this.isSolid(x, up)) {
        up -= CELL;
      }
      if (up > 20) return up + CELL;
    }

    // Otherwise scan down to floor
    return this.findGroundY(x, y);
  }

  public stepWalk(
    x: number,
    y: number,
    direction: -1 | 1,
  ): { x: number; y: number; moved: boolean; fellIntoAbyss: boolean } {
    const nextX = x + direction * GUNNY_WORLD.STEP_X;
    if (nextX < 28 || nextX > this.width - 28) {
      return { x, y, moved: false, fellIntoAbyss: false };
    }

    // Scan from y - MAX_CLIMB_Y down to y + MAX_DROP_STEP_Y for surface transitions
    const minScanY = Math.max(20, Math.round(y - GUNNY_WORLD.MAX_CLIMB_Y));
    const maxScanY = Math.min(
      GUNNY_WORLD.ABYSS_Y - 1,
      Math.round(y + GUNNY_WORLD.MAX_DROP_STEP_Y),
    );

    let foundY: number | null = null;
    for (let sy = minScanY; sy <= maxScanY; sy += 1) {
      const hasFloor =
        this.isSolid(nextX, sy) ||
        this.isSolid(nextX - 1, sy) ||
        this.isSolid(nextX + 1, sy);
      const airAbove =
        !this.isSolid(nextX, sy - 4) && !this.isSolid(nextX, sy - 14);
      if (hasFloor && airAbove) {
        foundY = sy;
        break;
      }
    }

    if (foundY !== null) {
      if (Math.abs(foundY - y) > GUNNY_WORLD.MAX_CLIMB_Y && foundY < y) {
        return { x, y, moved: false, fellIntoAbyss: false };
      }
      return { x: nextX, y: foundY, moved: true, fellIntoAbyss: false };
    }

    // Check if there is a steep wall blocking climbing
    if (this.isSolid(nextX, y - GUNNY_WORLD.MAX_CLIMB_Y)) {
      return { x, y, moved: false, fellIntoAbyss: false };
    }

    // Otherwise actor stepped off an edge: drop straight down
    const landed = this.findGroundY(nextX, y + 2);
    if (landed === null) {
      return {
        x: nextX,
        y: GUNNY_WORLD.ABYSS_Y,
        moved: true,
        fellIntoAbyss: true,
      };
    }
    return { x: nextX, y: landed, moved: true, fellIntoAbyss: false };
  }

  public measureFloorThickness(wx: number, wy: number): number {
    let solidPx = 0;
    let started = false;
    for (let y = Math.floor(wy); y < GUNNY_WORLD.ABYSS_Y; y += CELL) {
      if (this.isBedrock(wx, y)) return 999;
      if (this.isFore(wx, y)) {
        started = true;
        solidPx += CELL;
      } else if (started) {
        break;
      }
    }
    return solidPx;
  }

  private fillRect(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    layer: 'fore' | 'bedrock',
  ): void {
    const gx0 = clampInt(x0 / CELL, 0, GRID_W - 1);
    const gx1 = clampInt(x1 / CELL, 0, GRID_W - 1);
    const gy0 = clampInt(y0 / CELL, 0, GRID_H - 1);
    const gy1 = clampInt(y1 / CELL, 0, GRID_H - 1);
    for (let gy = gy0; gy <= gy1; gy += 1) {
      for (let gx = gx0; gx <= gx1; gx += 1) {
        if (layer === 'fore') this.setForeCell(gx, gy, true);
        else this.setBedrockCell(gx, gy, true);
      }
    }
  }

  private fillCurveBand(
    xStart: number,
    xEnd: number,
    topFn: (wx: number) => number,
    bottomFn: (wx: number) => number,
    layer: 'fore' | 'bedrock',
  ): void {
    const gx0 = clampInt(xStart / CELL, 0, GRID_W - 1);
    const gx1 = clampInt(xEnd / CELL, 0, GRID_W - 1);
    for (let gx = gx0; gx <= gx1; gx += 1) {
      const wx = gx * CELL;
      const topY = topFn(wx);
      const botY = bottomFn(wx);
      const gy0 = clampInt(topY / CELL, 0, GRID_H - 1);
      const gy1 = clampInt(botY / CELL, 0, GRID_H - 1);
      for (let gy = gy0; gy <= gy1; gy += 1) {
        if (layer === 'fore') this.setForeCell(gx, gy, true);
        else this.setBedrockCell(gx, gy, true);
      }
    }
  }

  private carveEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
  ): void {
    const gx0 = clampInt((cx - rx) / CELL, 0, GRID_W - 1);
    const gx1 = clampInt((cx + rx) / CELL, 0, GRID_W - 1);
    const gy0 = clampInt((cy - ry) / CELL, 0, GRID_H - 1);
    const gy1 = clampInt((cy + ry) / CELL, 0, GRID_H - 1);
    for (let gy = gy0; gy <= gy1; gy += 1) {
      const dy = (gy * CELL - cy) / ry;
      for (let gx = gx0; gx <= gx1; gx += 1) {
        const dx = (gx * CELL - cx) / rx;
        if (dx * dx + dy * dy <= 1) {
          this.setForeCell(gx, gy, false);
        }
      }
    }
  }

  private generateBaseMap(mapId: MapId): void {
    switch (mapId) {
      case 'bridge':
        this.buildBridgeMap();
        break;
      case 'gulu':
        this.buildGuluMap();
        break;
      case 'antcave':
        this.buildAntCaveMap();
        break;
      case 'icepeak':
        this.buildIcePeakMap();
        break;
      case 'volcano':
        this.buildVolcanoMap();
        break;
    }
  }

  private buildBridgeMap(): void {
    // Left cliff: diggable top terrace + outer bedrock anchor
    this.fillCurveBand(
      40,
      410,
      (x) => 475 + Math.sin(x * 0.015) * 14 + (x > 330 ? (x - 330) * 0.45 : 0),
      (x) => 700 - Math.max(0, (x - 240) * 0.72),
      'fore',
    );
    this.fillRect(40, 620, 210, 720, 'bedrock');

    // Right cliff: mirror of left cliff
    this.fillCurveBand(
      1190,
      1560,
      (x) =>
        475 +
        Math.sin((1600 - x) * 0.015) * 14 +
        (x < 1270 ? (1270 - x) * 0.45 : 0),
      (x) => 700 - Math.max(0, (1360 - x) * 0.72),
      'fore',
    );
    this.fillRect(1390, 620, 1560, 720, 'bedrock');

    // Iconic thin 72px suspended catenary bridge (100% diggable for Pit-KOs!)
    this.fillCurveBand(
      365,
      1235,
      (x) => {
        const norm = (x - 800) / 435;
        return 546 - (1 - norm * norm) * 28 + Math.sin(x * 0.03) * 3;
      },
      (x) => {
        const norm = (x - 800) / 435;
        return 618 - (1 - norm * norm) * 28;
      },
      'fore',
    );

    // Small decorative central arch stone island above bridge
    this.fillCurveBand(
      715,
      885,
      (x) => 480 + Math.abs(x - 800) * 0.42,
      () => 552,
      'fore',
    );
  }

  private buildGuluMap(): void {
    // Left royal courtyard
    this.fillCurveBand(
      50,
      545,
      (x) => 538 + Math.sin(x * 0.014) * 12,
      (x) => 790 - Math.max(0, (x - 420) * 1.1),
      'fore',
    );
    this.fillRect(60, 690, 390, 790, 'bedrock');

    // Thin moat bridge
    this.fillCurveBand(
      525,
      725,
      (x) => 552 + Math.sin(x * 0.02) * 4,
      () => 622,
      'fore',
    );

    // Central stone citadel arch terrace
    this.fillCurveBand(
      705,
      1060,
      (x) => 486 + Math.cos((x - 880) * 0.015) * 14,
      () => 730,
      'fore',
    );
    this.carveEllipse(882, 710, 118, 96);

    // Right elevated throne for Boss Gulu King
    this.fillCurveBand(
      1040,
      1550,
      (x) => 488 + Math.sin(x * 0.012) * 10,
      () => 810,
      'fore',
    );
    this.fillRect(1080, 640, 1540, 810, 'bedrock');
  }

  private buildAntCaveMap(): void {
    // Left lower chamber ledge
    this.fillCurveBand(
      45,
      565,
      (x) => 555 + Math.sin(x * 0.018) * 14,
      (x) => 780 - Math.max(0, (x - 460) * 1.2),
      'fore',
    );
    this.fillRect(55, 690, 340, 780, 'bedrock');

    // Mid-left elevated amber shelf (staggered honeycomb ledge)
    this.fillCurveBand(
      310,
      625,
      (x) => 448 + Math.sin(x * 0.025) * 8,
      () => 508,
      'fore',
    );

    // Central amber chasm bridge (thin 82px diggable)
    this.fillCurveBand(
      545,
      910,
      (x) => 586 + Math.sin(x * 0.02) * 10,
      () => 668,
      'fore',
    );

    // Upper central stalactite island
    this.fillCurveBand(
      685,
      965,
      (x) => 430 + Math.abs(x - 825) * 0.14,
      () => 488,
      'fore',
    );

    // Ant Queen brood chamber (right side with bedrock base)
    this.fillCurveBand(
      890,
      1555,
      (x) =>
        x < 1120
          ? 568 - (x - 890) * 0.35
          : 488 + Math.sin(x * 0.014) * 10,
      () => 805,
      'fore',
    );
    this.fillRect(1110, 615, 1550, 805, 'bedrock');
  }

  private buildIcePeakMap(): void {
    // Left alpine snow spire
    this.fillCurveBand(
      45,
      510,
      (x) => 502 + Math.sin(x * 0.018) * 16 - (x > 370 ? (x - 370) * 0.28 : 0),
      (x) => 720 - Math.max(0, (x - 310) * 0.95),
      'fore',
    );
    this.fillRect(55, 635, 250, 725, 'bedrock');

    // Right alpine snow spire
    this.fillCurveBand(
      1090,
      1555,
      (x) =>
        502 +
        Math.sin((1600 - x) * 0.018) * 16 -
        (x < 1230 ? (1230 - x) * 0.28 : 0),
      (x) => 720 - Math.max(0, (1290 - x) * 0.95),
      'fore',
    );
    this.fillRect(1350, 635, 1545, 725, 'bedrock');

    // Floating crystalline central glacier island
    this.fillCurveBand(
      585,
      1015,
      (x) => 456 + Math.cos((x - 800) * 0.015) * 14,
      (x) => 552 - Math.abs(x - 800) * 0.12,
      'fore',
    );

    // Twin thin icy bridges linking peaks to glacier
    this.fillCurveBand(
      475,
      610,
      () => 520,
      () => 578,
      'fore',
    );
    this.fillCurveBand(
      990,
      1125,
      () => 520,
      () => 578,
      'fore',
    );
  }

  private buildVolcanoMap(): void {
    // Left obsidian bastion
    this.fillCurveBand(
      45,
      515,
      (x) => 522 + Math.sin(x * 0.016) * 14,
      (x) => 770 - Math.max(0, (x - 360) * 1.05),
      'fore',
    );
    this.fillRect(55, 650, 315, 770, 'bedrock');

    // Left narrow basalt bridge over magma pit
    this.fillCurveBand(
      495,
      745,
      (x) => 544 + Math.sin(x * 0.025) * 6,
      () => 618,
      'fore',
    );

    // Central volcanic obsidian spire
    this.fillCurveBand(
      725,
      895,
      (x) => 478 + Math.abs(x - 810) * 0.24,
      () => 680,
      'fore',
    );
    this.fillRect(775, 595, 845, 680, 'bedrock');

    // Right basalt bridge
    this.fillCurveBand(
      875,
      1090,
      (x) => 538 + Math.sin(x * 0.025) * 6,
      () => 612,
      'fore',
    );

    // Mathias's Dark Magma Throne (bedrock core under boss)
    this.fillCurveBand(
      1070,
      1555,
      (x) => 498 + Math.sin(x * 0.014) * 12,
      () => 810,
      'fore',
    );
    this.fillRect(1095, 625, 1545, 810, 'bedrock');
  }
}

const baseTerrainCache = new Map<MapId, GunnyTerrain>();

/** Fresh, caller-owned terrain. The pristine map is generated once per map id. */
export function buildMapTerrain(
  mapId: MapId,
  craters?: readonly CraterRecord[],
): GunnyTerrain {
  let base = baseTerrainCache.get(mapId);
  if (!base) {
    base = new GunnyTerrain(mapId);
    baseTerrainCache.set(mapId, base);
  }
  const terrain = base.clone();
  if (craters && craters.length > 0) {
    terrain.applyCraters(craters);
  }
  return terrain;
}
