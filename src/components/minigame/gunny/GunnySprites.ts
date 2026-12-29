import { GUNNY_BOSSES, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { MapId } from '@/lib/minigame/gunny/types';
import { GUNNY_AVATARS, GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

/**
 * Pre-rendered bitmaps for everything the arena draws repeatedly. Outlined
 * text, radial glows and down-scaled artwork are expensive to rasterise, so
 * each is painted once and then only copied.
 */

export class GunnyImageCache {
  private cache = new Map<string, HTMLImageElement>();
  private ready = new Set<string>();

  public get(url: string): HTMLImageElement | null {
    if (typeof window === 'undefined' || !url) return null;
    const existing = this.cache.get(url);
    if (existing) return this.ready.has(url) ? existing : null;
    const img = new Image();
    img.decoding = 'async';
    this.cache.set(url, img);
    img.onload = () => {
      // Decode off the main thread now, not in the middle of the first draw.
      const done = () => {
        if (img.naturalWidth > 0) this.ready.add(url);
      };
      if (typeof img.decode === 'function') img.decode().then(done, done);
      else done();
    };
    img.src = url;
    return null;
  }

  public preloadAll(mapId: MapId): void {
    this.get(GUNNY_MAPS[mapId].backdropUrl);
    for (const a of Object.values(GUNNY_AVATARS)) this.get(a.spriteUrl);
    for (const w of Object.values(GUNNY_WEAPONS)) this.get(w.spriteUrl);
    for (const b of Object.values(GUNNY_BOSSES)) this.get(b.spriteUrl);
  }
}

export const gunnyImageCache = new GunnyImageCache();

export interface GunnySprite {
  canvas: HTMLCanvasElement;
  /** Size in world units, whatever the bitmap resolution is. */
  w: number;
  h: number;
}

const MAX_SPRITES = 260;
const sprites = new Map<string, GunnySprite>();

function sprite(
  key: string,
  w: number,
  h: number,
  scale: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): GunnySprite {
  const hit = sprites.get(key);
  if (hit) return hit;
  if (sprites.size >= MAX_SPRITES) {
    // Maps iterate in insertion order: drop the oldest quarter.
    const stale = Array.from(sprites.keys()).slice(0, MAX_SPRITES / 4);
    stale.forEach((k) => sprites.delete(k));
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingQuality = 'high';
    ctx.scale(canvas.width / w, canvas.height / h);
    paint(ctx);
  }
  const made: GunnySprite = { canvas, w, h };
  sprites.set(key, made);
  return made;
}

/** Text drawn with a fallback font must not stay cached. */
export function clearGunnyTextSprites(): void {
  Array.from(sprites.keys())
    .filter((key) => key.startsWith('text|'))
    .forEach((key) => sprites.delete(key));
}

let measureCtx: CanvasRenderingContext2D | null = null;

export interface GunnyTextStyle {
  weight: number;
  size: number;
  color: string;
  stroke: string;
  strokeWidth: number;
}

export function textSprite(
  text: string,
  style: GunnyTextStyle,
  scale: number,
): GunnySprite {
  const key = `text|${text}|${style.weight}|${style.size}|${style.color}|${style.stroke}|${style.strokeWidth}|${scale}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const font = `${style.weight} ${style.size}px Inter, system-ui, sans-serif`;
  measureCtx ??= document.createElement('canvas').getContext('2d');
  let width = text.length * style.size * 0.6;
  if (measureCtx) {
    measureCtx.font = font;
    width = measureCtx.measureText(text).width;
  }
  const w = Math.ceil(width + style.strokeWidth * 2 + 2);
  const h = Math.ceil(style.size * 1.45 + style.strokeWidth * 2);
  return sprite(key, w, h, scale, (ctx) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = style.strokeWidth;
    ctx.strokeStyle = style.stroke;
    ctx.strokeText(text, w / 2, h / 2);
    ctx.fillStyle = style.color;
    ctx.fillText(text, w / 2, h / 2);
  });
}

/** Draw a sprite centred on a point. */
export function drawCentered(
  ctx: CanvasRenderingContext2D,
  s: GunnySprite,
  x: number,
  y: number,
  zoom = 1,
): void {
  const w = s.w * zoom;
  const h = s.h * zoom;
  ctx.drawImage(s.canvas, x - w / 2, y - h / 2, w, h);
}

const DOT_BITMAP_PX = 48;

/** Solid disc of radius 1, stretched to whatever radius is needed. */
export function dotSprite(color: string): GunnySprite {
  return sprite(`dot|${color}`, 2, 2, DOT_BITMAP_PX / 2, (ctx) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(1, 1, 0.97, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Soft radial glow of radius 1, fading to transparent. */
export function glowSprite(
  stops: ReadonlyArray<readonly [number, string]>,
): GunnySprite {
  const key = `glow|${stops.map(([at, c]) => `${at}:${c}`).join(',')}`;
  return sprite(key, 2, 2, 64, (ctx) => {
    const grad = ctx.createRadialGradient(1, 1, 0.06, 1, 1, 1);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2, 2);
  });
}

export function drawDisc(
  ctx: CanvasRenderingContext2D,
  s: GunnySprite,
  x: number,
  y: number,
  radius: number,
): void {
  ctx.drawImage(s.canvas, x - radius, y - radius, radius * 2, radius * 2);
}

/** Artwork scaled down once to the size it is shown at. */
export function artSprite(
  url: string,
  w: number,
  h: number,
  scale: number,
): GunnySprite | null {
  const key = `art|${url}|${w}|${h}|${scale}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const img = gunnyImageCache.get(url);
  if (!img) return null;
  return sprite(key, w, h, scale, (ctx) => ctx.drawImage(img, 0, 0, w, h));
}
