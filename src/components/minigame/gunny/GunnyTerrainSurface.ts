import { GUNNY_BOSSES, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type { CraterRecord, MapId, MapSpec } from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_AVATARS, GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

export class GunnyImageCache {
  private cache = new Map<string, HTMLImageElement>();
  private loaded = new Set<string>();
  private failed = new Set<string>();

  public get(url: string): HTMLImageElement | null {
    if (typeof window === 'undefined' || !url) return null;
    if (this.failed.has(url)) return null;
    const existing = this.cache.get(url);
    if (existing) {
      return this.loaded.has(url) && existing.naturalWidth > 0 ? existing : null;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      this.loaded.add(url);
    };
    img.onerror = () => {
      this.failed.add(url);
    };
    img.src = url;
    this.cache.set(url, img);
    return null;
  }

  public preloadAll(mapId: MapId): void {
    const mapSpec = GUNNY_MAPS[mapId];
    this.get(mapSpec.backdropUrl);
    for (const a of Object.values(GUNNY_AVATARS)) this.get(a.spriteUrl);
    for (const w of Object.values(GUNNY_WEAPONS)) this.get(w.spriteUrl);
    for (const b of Object.values(GUNNY_BOSSES)) this.get(b.spriteUrl);
  }
}

export const gunnyImageCache = new GunnyImageCache();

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

export class TerrainCanvasSurface {
  public readonly foreCanvas: HTMLCanvasElement;
  public readonly bedrockCanvas: HTMLCanvasElement;
  private readonly baseForeCanvas: HTMLCanvasElement;
  private readonly baseForeCtx: CanvasRenderingContext2D | null;
  private readonly foreCtx: CanvasRenderingContext2D | null;
  private readonly bedrockCtx: CanvasRenderingContext2D | null;

  constructor(baseTerrain: GunnyTerrain) {
    this.baseForeCanvas = document.createElement('canvas');
    this.baseForeCanvas.width = GUNNY_WORLD.WORLD_WIDTH;
    this.baseForeCanvas.height = GUNNY_WORLD.WORLD_HEIGHT;
    this.baseForeCtx = this.baseForeCanvas.getContext('2d');

    this.foreCanvas = document.createElement('canvas');
    this.foreCanvas.width = GUNNY_WORLD.WORLD_WIDTH;
    this.foreCanvas.height = GUNNY_WORLD.WORLD_HEIGHT;
    this.foreCtx = this.foreCanvas.getContext('2d');

    this.bedrockCanvas = document.createElement('canvas');
    this.bedrockCanvas.width = GUNNY_WORLD.WORLD_WIDTH;
    this.bedrockCanvas.height = GUNNY_WORLD.WORLD_HEIGHT;
    this.bedrockCtx = this.bedrockCanvas.getContext('2d');

    this.rebuildBaseFromTerrain(baseTerrain);
  }

  public rebuildBaseFromTerrain(terrain: GunnyTerrain): void {
    if (!this.baseForeCtx || !this.foreCtx || !this.bedrockCtx) return;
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
    const smallFore = document.createElement('canvas');
    smallFore.width = gw;
    smallFore.height = gh;
    const sForeCtx = smallFore.getContext('2d');
    if (!sForeCtx) return;
    const foreImg = sForeCtx.createImageData(gw, gh);
    const fData = foreImg.data;

    const smallBed = document.createElement('canvas');
    smallBed.width = gw;
    smallBed.height = gh;
    const sBedCtx = smallBed.getContext('2d');
    if (!sBedCtx) return;
    const bedImg = sBedCtx.createImageData(gw, gh);
    const bData = bedImg.data;

    for (let gy = 0; gy < gh; gy += 1) {
      for (let gx = 0; gx < gw; gx += 1) {
        const pxIdx = (gy * gw + gx) * 4;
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

    this.baseForeCtx.clearRect(
      0,
      0,
      this.baseForeCanvas.width,
      this.baseForeCanvas.height,
    );
    this.baseForeCtx.imageSmoothingEnabled = false;
    this.baseForeCtx.drawImage(
      smallFore,
      0,
      0,
      this.baseForeCanvas.width,
      this.baseForeCanvas.height,
    );

    this.foreCtx.clearRect(0, 0, this.foreCanvas.width, this.foreCanvas.height);
    this.foreCtx.drawImage(this.baseForeCanvas, 0, 0);

    this.bedrockCtx.clearRect(
      0,
      0,
      this.bedrockCanvas.width,
      this.bedrockCanvas.height,
    );
    this.bedrockCtx.imageSmoothingEnabled = false;
    this.bedrockCtx.drawImage(
      smallBed,
      0,
      0,
      this.bedrockCanvas.width,
      this.bedrockCanvas.height,
    );
  }

  public syncCraters(craters: readonly CraterRecord[]): void {
    if (!this.foreCtx) return;
    this.foreCtx.save();
    this.foreCtx.globalCompositeOperation = 'source-over';
    this.foreCtx.clearRect(0, 0, this.foreCanvas.width, this.foreCanvas.height);
    this.foreCtx.drawImage(this.baseForeCanvas, 0, 0);
    this.foreCtx.restore();
    for (const c of craters) {
      this.carveCraterVisual(c.x, c.y, c.radius);
    }
  }

  public carveCraterVisual(cx: number, cy: number, radius: number): void {
    if (radius <= 0 || !this.foreCtx) return;
    this.foreCtx.save();
    this.foreCtx.globalCompositeOperation = 'source-atop';
    const rimGrad = this.foreCtx.createRadialGradient(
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
    this.foreCtx.fillStyle = rimGrad;
    this.foreCtx.beginPath();
    this.foreCtx.arc(cx, cy, radius + 14, 0, Math.PI * 2);
    this.foreCtx.fill();

    this.foreCtx.globalCompositeOperation = 'destination-out';
    this.foreCtx.beginPath();
    const segs = 24;
    for (let i = 0; i <= segs; i += 1) {
      const ang = (i / segs) * Math.PI * 2;
      const jitter =
        Math.sin(ang * 5 + cx * 0.13 + cy * 0.07) * Math.min(4.5, radius * 0.1);
      const r = radius + jitter;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) this.foreCtx.moveTo(px, py);
      else this.foreCtx.lineTo(px, py);
    }
    this.foreCtx.closePath();
    this.foreCtx.fill();
    this.foreCtx.restore();
  }
}

export function renderBackdrop(
  ctx: CanvasRenderingContext2D,
  mapSpec: MapSpec,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  timeSec: number,
): void {
  const img = gunnyImageCache.get(mapSpec.backdropUrl);
  if (img) {
    const scale =
      Math.max(viewW / img.naturalWidth, viewH / img.naturalHeight) * 1.08;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const parallaxX =
      (camX / GUNNY_WORLD.WORLD_WIDTH - 0.5) * -(drawW - viewW) * 0.7;
    const parallaxY =
      (camY / GUNNY_WORLD.WORLD_HEIGHT - 0.5) * -(drawH - viewH) * 0.45;
    ctx.drawImage(
      img,
      (viewW - drawW) / 2 + parallaxX,
      (viewH - drawH) / 2 + parallaxY,
      drawW,
      drawH,
    );
    const shade = ctx.createLinearGradient(0, 0, 0, viewH);
    shade.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
    shade.addColorStop(0.75, 'rgba(15, 23, 42, 0.04)');
    shade.addColorStop(1, 'rgba(15, 23, 42, 0.36)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, viewW, viewH);
    return;
  }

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
