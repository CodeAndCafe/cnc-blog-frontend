import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type { CraterRecord, MapId, MapSpec } from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

import { gunnyImageCache } from '@/components/minigame/gunny/GunnySprites';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [120, 120, 120];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function makeCanvas(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

const sameCrater = (a: CraterRecord, b: CraterRecord): boolean =>
  a.x === b.x && a.y === b.y && a.radius === b.radius;

/**
 * The battlefield as one ready-to-copy bitmap. Craters repaint only the patch
 * they touch, and a crater list that merely grew is never replayed from zero.
 */
export class TerrainCanvasSurface {
  /** Soil and bedrock already combined. */
  public readonly canvas: HTMLCanvasElement;
  /** First row holding any ground; everything above is empty. */
  public topY = 0;

  private readonly out: CanvasRenderingContext2D | null;
  private readonly fore: HTMLCanvasElement;
  private readonly foreCtx: CanvasRenderingContext2D | null;
  private readonly baseFore: HTMLCanvasElement;
  private readonly baseBed: HTMLCanvasElement;
  private carved: CraterRecord[] = [];

  constructor(baseTerrain: GunnyTerrain) {
    const w = GUNNY_WORLD.WORLD_WIDTH;
    const h = GUNNY_WORLD.WORLD_HEIGHT;
    const composed = makeCanvas(w, h);
    this.canvas = composed.canvas;
    this.out = composed.ctx;
    const fore = makeCanvas(w, h);
    this.fore = fore.canvas;
    this.foreCtx = fore.ctx;
    this.baseFore = makeCanvas(baseTerrain.gridW, baseTerrain.gridH).canvas;
    this.baseBed = makeCanvas(baseTerrain.gridW, baseTerrain.gridH).canvas;
    this.paintBase(baseTerrain);
    this.resetToBase();
  }

  private paintBase(terrain: GunnyTerrain): void {
    const mapSpec = GUNNY_MAPS[terrain.mapId];
    const p = mapSpec.palette;
    const crustTop = hexToRgb(p.crustTop);
    const crustHi = hexToRgb(p.crustHighlight);
    const soilMid = hexToRgb(p.soilMid);
    const soilDeep = hexToRgb(p.soilDeep);
    const bedBase = hexToRgb(p.bedrockBase);
    const bedHi = hexToRgb(p.bedrockHighlight);

    const gw = terrain.gridW;
    const gh = terrain.gridH;
    const sForeCtx = this.baseFore.getContext('2d');
    const sBedCtx = this.baseBed.getContext('2d');
    if (!sForeCtx || !sBedCtx) return;
    const foreImg = sForeCtx.createImageData(gw, gh);
    const fData = foreImg.data;

    const bedImg = sBedCtx.createImageData(gw, gh);
    const bData = bedImg.data;

    let topRow: number = gh;
    for (let gy = 0; gy < gh; gy += 1) {
      for (let gx = 0; gx < gw; gx += 1) {
        const pxIdx = (gy * gw + gx) * 4;
        if (gy < topRow && terrain.isSolid(gx * 2, gy * 2)) topRow = gy;
        if (terrain.isForeCell(gx, gy)) {
          let depth = 0;
          for (let k = 1; k <= 8; k += 1) {
            if (gy - k < 0 || !terrain.isForeCell(gx, gy - k)) {
              depth = k;
              break;
            }
          }
          const strataNoise =
            Math.sin(gx * 0.14 + gy * 0.08) * 0.5 +
            Math.cos(gx * 0.05 - gy * 0.22) * 0.5;
          let r = soilMid[0];
          let g = soilMid[1];
          let b = soilMid[2];

          if (depth === 1 || depth === 2) {
            r = crustHi[0];
            g = crustHi[1];
            b = crustHi[2];
          } else if (depth > 0 && depth <= 7) {
            const blend = (depth - 2) / 5;
            r = Math.round(crustTop[0] * (1 - blend) + soilMid[0] * blend);
            g = Math.round(crustTop[1] * (1 - blend) + soilMid[1] * blend);
            b = Math.round(crustTop[2] * (1 - blend) + soilMid[2] * blend);
          } else {
            const deepRatio = Math.min(
              1,
              Math.max(0, (gy - 220) / 170 + strataNoise * 0.18),
            );
            const band = ((gx + gy * 2) % 13 < 2 ? 12 : 0) + strataNoise * 16;
            r = Math.round(
              soilMid[0] * (1 - deepRatio) + soilDeep[0] * deepRatio + band,
            );
            g = Math.round(
              soilMid[1] * (1 - deepRatio) + soilDeep[1] * deepRatio + band * 0.8,
            );
            b = Math.round(
              soilMid[2] * (1 - deepRatio) + soilDeep[2] * deepRatio + band * 0.6,
            );
          }
          fData[pxIdx] = Math.max(0, Math.min(255, r));
          fData[pxIdx + 1] = Math.max(0, Math.min(255, g));
          fData[pxIdx + 2] = Math.max(0, Math.min(255, b));
          fData[pxIdx + 3] = 255;
        }

        if (terrain.isBedrockCell(gx, gy)) {
          const isEdge =
            !terrain.isBedrockCell(gx, gy - 1) ||
            !terrain.isBedrockCell(gx - 1, gy) ||
            !terrain.isBedrockCell(gx + 1, gy);
          const diagRib = (gx + gy) % 10 < 2;
          const rivet = gx % 16 === 4 && gy % 16 === 4;
          const tint = isEdge || rivet ? 1 : diagRib ? 0.5 : 0;
          bData[pxIdx] = Math.round(bedBase[0] * (1 - tint) + bedHi[0] * tint);
          bData[pxIdx + 1] = Math.round(bedBase[1] * (1 - tint) + bedHi[1] * tint);
          bData[pxIdx + 2] = Math.round(bedBase[2] * (1 - tint) + bedHi[2] * tint);
          bData[pxIdx + 3] = 255;
        }
      }
    }

    sForeCtx.putImageData(foreImg, 0, 0);
    sBedCtx.putImageData(bedImg, 0, 0);
    this.topY = Math.max(0, topRow * terrain.cellSize - 2);
  }

  private resetToBase(): void {
    this.carved = [];
    const { width, height } = this.canvas;
    if (this.foreCtx) {
      this.foreCtx.clearRect(0, 0, width, height);
      this.foreCtx.drawImage(this.baseFore, 0, 0, width, height);
    }
    this.compose(0, 0, width, height);
  }

  /** Repaint one patch of the combined bitmap. Coordinates are even. */
  private compose(x: number, y: number, w: number, h: number): void {
    if (!this.out || w <= 0 || h <= 0) return;
    this.out.clearRect(x, y, w, h);
    this.out.drawImage(this.fore, x, y, w, h, x, y, w, h);
    this.out.drawImage(this.baseBed, x / 2, y / 2, w / 2, h / 2, x, y, w, h);
  }

  /** Dig one hole and undo it, so the GPU has done it before it matters. */
  public rehearse(): void {
    this.carveCrater({ x: 400, y: 600, radius: 40 });
    this.resetToBase();
  }

  public syncCraters(craters: readonly CraterRecord[]): void {
    const grew =
      this.carved.length <= craters.length &&
      this.carved.every((c, i) => sameCrater(c, craters[i]));
    if (!grew) this.resetToBase();
    for (let i = this.carved.length; i < craters.length; i += 1) {
      this.carveCrater(craters[i]);
    }
  }

  public carveCrater(crater: CraterRecord): void {
    const { x: cx, y: cy, radius } = crater;
    this.carved.push({ x: cx, y: cy, radius });
    const ctx = this.foreCtx;
    if (radius <= 0 || !ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const rimGrad = ctx.createRadialGradient(
      cx,
      cy,
      Math.max(2, radius * 0.65),
      cx,
      cy,
      radius + 14,
    );
    rimGrad.addColorStop(0, 'rgba(18, 10, 6, 0.96)');
    rimGrad.addColorStop(0.58, 'rgba(54, 21, 10, 0.82)');
    rimGrad.addColorStop(1, 'rgba(54, 21, 10, 0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    const segs = 24;
    for (let i = 0; i <= segs; i += 1) {
      const ang = (i / segs) * Math.PI * 2;
      const jitter =
        Math.sin(ang * 5 + cx * 0.13 + cy * 0.07) * Math.min(4.5, radius * 0.1);
      const r = radius + jitter;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const pad = radius + 18;
    const x0 = Math.max(0, Math.floor((cx - pad) / 2) * 2);
    const y0 = Math.max(0, Math.floor((cy - pad) / 2) * 2);
    const x1 = Math.min(this.canvas.width, Math.ceil((cx + pad) / 2) * 2);
    const y1 = Math.min(this.canvas.height, Math.ceil((cy + pad) / 2) * 2);
    this.compose(x0, y0, x1 - x0, y1 - y0);
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    const h = this.canvas.height - this.topY;
    const w = this.canvas.width;
    ctx.drawImage(this.canvas, 0, this.topY, w, h, 0, this.topY, w, h);
  }
}

/**
 * The painted sky, scaled to the viewport once per resize instead of being
 * resampled from the full artwork on every frame.
 */
export class GunnyBackdropLayer {
  private bitmap: HTMLCanvasElement | null = null;
  private key = '';
  private drawW = 0;
  private drawH = 0;

  /** Covers the whole viewport. `ctx` is in CSS pixels. */
  public draw(
    ctx: CanvasRenderingContext2D,
    mapSpec: MapSpec,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    pixelScale: number,
    timeSec: number,
  ): void {
    const img = gunnyImageCache.get(mapSpec.backdropUrl);
    if (!img) {
      renderFallbackSky(ctx, mapSpec, camX, viewW, viewH, timeSec);
      return;
    }
    const key = `${mapSpec.id}|${viewW}|${viewH}|${pixelScale}`;
    if (key !== this.key || !this.bitmap) {
      this.key = key;
      this.rebuild(img, viewW, viewH, pixelScale);
    }
    if (!this.bitmap) return;
    const parallaxX =
      (camX / GUNNY_WORLD.WORLD_WIDTH - 0.5) * -(this.drawW - viewW) * 0.7;
    const parallaxY =
      (camY / GUNNY_WORLD.WORLD_HEIGHT - 0.5) * -(this.drawH - viewH) * 0.45;
    ctx.drawImage(
      this.bitmap,
      (viewW - this.drawW) / 2 + parallaxX,
      (viewH - this.drawH) / 2 + parallaxY,
      this.drawW,
      this.drawH,
    );
  }

  private rebuild(
    img: HTMLImageElement,
    viewW: number,
    viewH: number,
    pixelScale: number,
  ): void {
    const cover =
      Math.max(viewW / img.naturalWidth, viewH / img.naturalHeight) * 1.08;
    this.bitmap = document.createElement('canvas');
    this.bitmap.width = Math.ceil(img.naturalWidth * cover * pixelScale);
    this.bitmap.height = Math.ceil(img.naturalHeight * cover * pixelScale);
    this.drawW = this.bitmap.width / pixelScale;
    this.drawH = this.bitmap.height / pixelScale;
    const ctx = this.bitmap.getContext('2d', { alpha: false });
    if (!ctx) return;
    const { width, height } = this.bitmap;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
    shade.addColorStop(0.75, 'rgba(15, 23, 42, 0.04)');
    shade.addColorStop(1, 'rgba(15, 23, 42, 0.36)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }
}

function renderFallbackSky(
  ctx: CanvasRenderingContext2D,
  mapSpec: MapSpec,
  camX: number,
  viewW: number,
  viewH: number,
  timeSec: number,
): void {
  const p = mapSpec.palette;
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.55, p.skyMid);
  sky.addColorStop(1, p.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  const sunX = viewW * 0.78 - (camX - 800) * 0.04;
  const sunY = viewH * 0.22;
  const glow = ctx.createRadialGradient(
    sunX,
    sunY,
    12,
    sunX,
    sunY,
    viewW * 0.24,
  );
  glow.addColorStop(0, 'rgba(255, 250, 220, 0.72)');
  glow.addColorStop(0.4, p.ambientGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  for (let x = 0; x <= viewW + 40; x += 40) {
    const h =
      viewH * 0.62 +
      Math.sin((x + camX * 0.12) * 0.008) * 48 +
      Math.cos((x + camX * 0.06) * 0.02) * 22;
    ctx.lineTo(x, h);
  }
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + timeSec * 14) % (viewW + 260)) - 130;
    const cy = viewH * (0.16 + i * 0.09);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 92, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderAbyssMist(
  ctx: CanvasRenderingContext2D,
  mapId: MapId,
  timeSec: number,
): void {
  const grad = ctx.createLinearGradient(
    0,
    GUNNY_WORLD.ABYSS_Y - 70,
    0,
    GUNNY_WORLD.WORLD_HEIGHT,
  );
  if (mapId === 'volcano') {
    grad.addColorStop(0, 'rgba(234, 88, 12, 0)');
    grad.addColorStop(0.65, 'rgba(234, 88, 12, 0.55)');
    grad.addColorStop(1, 'rgba(254, 215, 170, 0.92)');
  } else if (mapId === 'icepeak') {
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(1, 'rgba(186, 230, 253, 0.55)');
  } else {
    grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, GUNNY_WORLD.ABYSS_Y - 70, GUNNY_WORLD.WORLD_WIDTH, 95);

  if (mapId === 'volcano') {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= GUNNY_WORLD.WORLD_WIDTH; x += 24) {
      const y = GUNNY_WORLD.ABYSS_Y - 4 + Math.sin(x * 0.03 + timeSec * 4) * 4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}
