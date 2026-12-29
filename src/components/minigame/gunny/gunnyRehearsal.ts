import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { MapId } from '@/lib/minigame/gunny/types';

import { renderProjectile } from '@/components/minigame/gunny/GunnyCanvasRenderer';
import { GunnyParticleSystem } from '@/components/minigame/gunny/GunnyParticles';

const STAGE_W = 900;
const STAGE_H = 420;

const BALL_STYLES = [
  'normal',
  'pow',
  'fly',
  'frost',
  'acid',
  'boss_cannon',
] as const;

/**
 * Draws every combat effect once, out of sight, while the match is opening.
 *
 * The GPU compiles a shader the first time it meets a new kind of drawing and
 * holds back all frames meanwhile. Left alone, that is a freeze of 150 to 250
 * milliseconds in the first explosion and again in the first POW banner.
 */
export function rehearseGunnyEffects(
  target: CanvasRenderingContext2D,
  mapId: MapId,
  pixelScale: number,
): void {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(STAGE_W * pixelScale);
  canvas.height = Math.round(STAGE_H * pixelScale);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const map = GUNNY_MAPS[mapId];
  const effects = new GunnyParticleSystem();
  BALL_STYLES.forEach((style, i) => {
    const x = 90 + i * 140;
    effects.spawnTrail(x, 90, style, '#fde047');
    effects.spawnExplosion(x, 260, 40, style, map.palette.soilMid);
  });
  effects.spawnLightningStrike(300, 360);
  effects.spawnHealAura(500, 200);
  effects.spawnPopup(450, 120, '-123', '#facc15', {
    scale: 1.28,
    subtext: 'BẠO KÍCH!',
    stroke: '#991b1b',
  });
  effects.triggerPowBanner('POW!!', map.nameVi, '#f97316');

  // Once while fading in and once fully opaque: those are different shaders.
  for (const elapsedSec of [0.05, 0.3]) {
    effects.update(elapsedSec, map, 0);
    // Off the pixel grid and scaled, as under the moving battle camera.
    const zoom = pixelScale * 0.93;
    ctx.setTransform(zoom, 0, 0, zoom, 0.37, 0.61);
    BALL_STYLES.forEach((style, i) => {
      renderProjectile(ctx, 90 + i * 140, 60, 240, -90, style, 'luudan', 0.4);
    });
    effects.renderWorldEffects(ctx, 1);
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
    effects.renderScreenBanners(ctx, STAGE_W, STAGE_H, pixelScale);
  }

  // Copying it makes the browser really carry the drawing out. The next frame
  // paints over the copy.
  target.drawImage(canvas, 0, 0, 1, 1);
}
