import type { MapSpec } from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

import {
  dotSprite,
  drawCentered,
  drawDisc,
  textSprite,
} from '@/components/minigame/gunny/GunnySprites';

const MAX_PARTICLES = 360;

/** Order does not matter for effects, so removal need not shift the array. */
function swapRemove<T>(list: T[], index: number): void {
  const last = list.pop();
  if (last !== undefined && index < list.length) list[index] = last;
}

const AMBIENT_LOOK: Record<
  MapSpec['atmosphere'],
  { color: string; radius: number }
> = {
  snow: { color: '#f0f9ff', radius: 0.75 },
  embers: { color: '#fb923c', radius: 0.65 },
  spores: { color: '#fde68a', radius: 0.7 },
  leaves: { color: '#4ade80', radius: 1.1 },
  clouds: { color: 'rgba(255, 255, 255, 0.25)', radius: 14 },
};

export interface GunnyParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'smoke' | 'debris' | 'ring' | 'ice' | 'petal';
  rotation: number;
  spin: number;
}

export interface GunnyLightningBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
}

export interface GunnyFloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  stroke: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface GunnyAmbientMote {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  phase: number;
  alpha: number;
}

export interface GunnyBannerFlash {
  title: string;
  subtitle: string;
  color: string;
  life: number;
  maxLife: number;
}

export class GunnyParticleSystem {
  public particles: GunnyParticle[] = [];
  public bolts: GunnyLightningBolt[] = [];
  public popups: GunnyFloatingPopup[] = [];
  public ambient: GunnyAmbientMote[] = [];
  public powBanner: GunnyBannerFlash | null = null;
  public bossBanner: GunnyBannerFlash | null = null;

  constructor() {
    this.initAmbient();
  }

  public initAmbient(): void {
    this.ambient = [];
    for (let i = 0; i < 42; i += 1) {
      this.ambient.push({
        x: Math.random() * GUNNY_WORLD.WORLD_WIDTH,
        y: Math.random() * GUNNY_WORLD.WORLD_HEIGHT,
        size: 2 + Math.random() * 4.5,
        speedX: 12 + Math.random() * 26,
        speedY: 8 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.5,
      });
    }
  }

  public triggerPowBanner(title: string, subtitle: string, color: string): void {
    this.powBanner = {
      title,
      subtitle,
      color,
      life: 0.95,
      maxLife: 0.95,
    };
  }

  public triggerBossBanner(title: string, subtitle: string, color = '#ef4444'): void {
    this.bossBanner = {
      title,
      subtitle,
      color,
      life: 1.5,
      maxLife: 1.5,
    };
  }

  public spawnPopup(
    x: number,
    y: number,
    text: string,
    color: string,
    options?: { scale?: number; subtext?: string; stroke?: string },
  ): void {
    this.popups.push({
      x,
      y,
      vy: -56,
      text,
      subtext: options?.subtext,
      color,
      stroke: options?.stroke ?? '#0f172a',
      scale: options?.scale ?? 1,
      life: 1.35,
      maxLife: 1.35,
    });
  }

  public spawnTrail(
    x: number,
    y: number,
    style: 'normal' | 'pow' | 'fly' | 'frost' | 'acid' | 'boss_cannon',
    color: string,
  ): void {
    const count = style === 'pow' ? 3 : 1;
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 28,
        vy: (Math.random() - 0.5) * 28 - 10,
        size: style === 'pow' ? 6 + Math.random() * 5 : 3.5 + Math.random() * 3,
        color:
          style === 'frost'
            ? '#67e8f9'
            : style === 'acid'
              ? '#a3e635'
              : style === 'fly'
                ? '#e0f2fe'
                : color,
        alpha: 0.85,
        life: style === 'pow' ? 0.42 : 0.28,
        maxLife: style === 'pow' ? 0.42 : 0.28,
        gravity: style === 'fly' ? 10 : -20,
        kind: style === 'frost' ? 'ice' : 'spark',
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 6,
      });
    }
  }

  public spawnExplosion(
    x: number,
    y: number,
    radius: number,
    style: 'normal' | 'pow' | 'fly' | 'frost' | 'acid' | 'boss_cannon',
    soilColor = '#92400e',
  ): void {
    const scale = Math.max(0.7, Math.min(1.8, radius / 38));

    // Expanding shockwave ring
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: Math.max(18, radius * 0.45),
      color:
        style === 'frost'
          ? '#38bdf8'
          : style === 'acid'
            ? '#84cc16'
            : style === 'pow'
              ? '#fde047'
              : '#fb923c',
      alpha: 0.92,
      life: 0.36,
      maxLife: 0.36,
      gravity: 0,
      kind: 'ring',
      rotation: 0,
      spin: Math.max(220, radius * 6.5),
    });

    if (style === 'frost') {
      for (let i = 0; i < 24; i += 1) {
        const ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
        const spd = 80 + Math.random() * 210;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          size: 5 + Math.random() * 6,
          color: i % 2 === 0 ? '#bae6fd' : '#22d3ee',
          alpha: 0.95,
          life: 0.65 + Math.random() * 0.25,
          maxLife: 0.9,
          gravity: 340,
          kind: 'ice',
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 9,
        });
      }
      return;
    }

    // Fireball sparks
    const sparkCount = Math.round(22 * scale);
    for (let i = 0; i < sparkCount; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (70 + Math.random() * 280) * scale;
      const palette =
        style === 'acid'
          ? ['#bef264', '#84cc16', '#4d7c0f']
          : style === 'pow'
            ? ['#fef08a', '#f97316', '#ef4444', '#ffffff']
            : ['#fde047', '#fb923c', '#ef4444'];
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        size: (4 + Math.random() * 6.5) * scale,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 360,
        kind: 'spark',
        rotation: 0,
        spin: 0,
      });
    }

    // Rising smoke plumes
    const smokeCount = Math.round(11 * scale);
    for (let i = 0; i < smokeCount; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 80;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: -30 - Math.random() * 75,
        size: (11 + Math.random() * 14) * scale,
        color: i % 2 === 0 ? '#334155' : '#64748b',
        alpha: 0.52,
        life: 0.75 + Math.random() * 0.45,
        maxLife: 1.2,
        gravity: -35,
        kind: 'smoke',
        rotation: 0,
        spin: 0,
      });
    }

    // Terrain soil/brick chunks
    const debrisCount = Math.round(14 * scale);
    for (let i = 0; i < debrisCount; i += 1) {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 110 + Math.random() * 240;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 4 + Math.random() * 5,
        color: i % 3 === 0 ? '#1e293b' : soilColor,
        alpha: 0.96,
        life: 0.7 + Math.random() * 0.4,
        maxLife: 1.1,
        gravity: 680,
        kind: 'debris',
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 12,
      });
    }
  }

  public spawnLightningStrike(x: number, y: number): void {
    const pts: Array<{ x: number; y: number }> = [];
    const topY = Math.max(0, y - 360);
    const steps = 9;
    for (let i = 0; i <= steps; i += 1) {
      const frac = i / steps;
      pts.push({
        x: x + (i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 46),
        y: topY + (y - topY) * frac,
      });
    }
    this.bolts.push({ points: pts, life: 0.34, maxLife: 0.34 });
  }

  public spawnHealAura(x: number, y: number): void {
    for (let i = 0; i < 18; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 48,
        y: y - Math.random() * 42,
        vx: (Math.random() - 0.5) * 24,
        vy: -45 - Math.random() * 55,
        size: 4 + Math.random() * 4,
        color: i % 2 === 0 ? '#34d399' : '#fef08a',
        alpha: 0.95,
        life: 0.8 + Math.random() * 0.35,
        maxLife: 1.15,
        gravity: -25,
        kind: 'petal',
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 4,
      });
    }
  }

  public update(dt: number, mapSpec: MapSpec, wind: number): void {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        swapRemove(this.particles, i);
        continue;
      }
      if (p.kind === 'ring') {
        p.size += p.spin * dt;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.spin * dt;
      }
    }

    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }

    for (let i = this.bolts.length - 1; i >= 0; i -= 1) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.96;
    }

    if (this.powBanner) {
      this.powBanner.life -= dt;
      if (this.powBanner.life <= 0) this.powBanner = null;
    }
    if (this.bossBanner) {
      this.bossBanner.life -= dt;
      if (this.bossBanner.life <= 0) this.bossBanner = null;
    }

    // Update ambient atmosphere particles
    const windVel = wind * 26;
    for (const m of this.ambient) {
      m.phase += dt * 1.8;
      if (mapSpec.atmosphere === 'embers' || mapSpec.atmosphere === 'spores') {
        m.x += (windVel * 0.45 + Math.sin(m.phase) * 14) * dt;
        m.y -= m.speedY * dt;
      } else if (mapSpec.atmosphere === 'clouds') {
        m.x += (m.speedX * 0.65 + windVel * 0.35) * dt;
      } else {
        m.x += (windVel * 0.75 + Math.sin(m.phase) * 18) * dt;
        m.y += m.speedY * dt;
      }

      if (m.x < -30) m.x = GUNNY_WORLD.WORLD_WIDTH + 25;
      if (m.x > GUNNY_WORLD.WORLD_WIDTH + 30) m.x = -25;
      if (m.y < -30) m.y = GUNNY_WORLD.WORLD_HEIGHT + 25;
      if (m.y > GUNNY_WORLD.WORLD_HEIGHT + 30) m.y = -25;
    }
  }

  public renderAmbient(ctx: CanvasRenderingContext2D, mapSpec: MapSpec): void {
    const look = AMBIENT_LOOK[mapSpec.atmosphere];
    const dot = dotSprite(look.color);
    ctx.save();
    for (const m of this.ambient) {
      ctx.globalAlpha = m.alpha;
      const r = m.size * look.radius;
      if (mapSpec.atmosphere === 'leaves') {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.phase);
        ctx.drawImage(dot.canvas, -r, -r * 0.45, r * 2, r * 0.9);
        ctx.restore();
      } else if (mapSpec.atmosphere === 'clouds') {
        const ry = m.size * 5;
        ctx.drawImage(dot.canvas, m.x - r, m.y * 0.45 - ry, r * 2, ry * 2);
      } else {
        drawDisc(ctx, dot, m.x, m.y, r);
      }
    }
    ctx.restore();
  }

  public renderWorldEffects(
    ctx: CanvasRenderingContext2D,
    spriteScale: number,
  ): void {
    if (
      this.particles.length === 0 &&
      this.bolts.length === 0 &&
      this.popups.length === 0
    ) {
      return;
    }
    ctx.save();
    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.alpha * ratio;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, 7 * ratio);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'debris' || p.kind === 'ice') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.85);
        ctx.restore();
      } else {
        drawDisc(
          ctx,
          dotSprite(p.color),
          p.x,
          p.y,
          p.kind === 'smoke'
            ? p.size * (1.35 - ratio * 0.35)
            : Math.max(1.2, p.size * ratio),
        );
      }
    }

    // Lightning bolts
    for (const bolt of this.bolts) {
      const ratio = bolt.life / bolt.maxLife;
      ctx.globalAlpha = ratio;
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      bolt.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    for (const pop of this.popups) {
      const ratio = pop.life / pop.maxLife;
      const zoom = pop.scale * (ratio > 0.85 ? 1 + (1 - ratio) * 2.2 : 1);
      ctx.globalAlpha = ratio < 0.25 ? ratio / 0.25 : 1;
      drawCentered(
        ctx,
        textSprite(
          pop.text,
          {
            weight: 900,
            size: 26,
            color: pop.color,
            stroke: pop.stroke,
            strokeWidth: 5,
          },
          spriteScale,
        ),
        pop.x,
        pop.y,
        zoom,
      );
      if (pop.subtext) {
        drawCentered(
          ctx,
          textSprite(
            pop.subtext,
            {
              weight: 800,
              size: 13,
              color: '#fef08a',
              stroke: pop.stroke,
              strokeWidth: 3.5,
            },
            spriteScale,
          ),
          pop.x,
          pop.y - 24 * zoom,
          zoom,
        );
      }
    }
    ctx.restore();
  }

  public renderScreenBanners(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    pixelScale: number,
  ): void {
    const active = this.powBanner ?? this.bossBanner;
    if (!active) return;

    const ratio = active.life / active.maxLife;
    const enter = Math.min(1, (1 - ratio) * 6);
    const exit = ratio < 0.2 ? ratio / 0.2 : 1;
    const alpha = Math.min(enter, exit);

    ctx.save();
    ctx.globalAlpha = alpha;
    const bandY = viewH * 0.26;
    const bandH = Math.min(108, viewH * 0.22);

    const grad = ctx.createLinearGradient(0, bandY - bandH / 2, viewW, bandY + bandH / 2);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    grad.addColorStop(0.2, 'rgba(15, 23, 42, 0.86)');
    grad.addColorStop(0.5, active.color);
    grad.addColorStop(0.8, 'rgba(15, 23, 42, 0.86)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, bandY - bandH / 2, viewW, bandH);

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, bandY - bandH / 2);
    ctx.lineTo(viewW, bandY - bandH / 2);
    ctx.moveTo(0, bandY + bandH / 2);
    ctx.lineTo(viewW, bandY + bandH / 2);
    ctx.stroke();

    drawCentered(
      ctx,
      textSprite(
        active.title,
        {
          weight: 900,
          size: Math.round(Math.max(24, Math.min(44, viewW * 0.045))),
          color: '#ffffff',
          stroke: '#0f172a',
          strokeWidth: 6,
        },
        pixelScale,
      ),
      viewW / 2,
      bandY - 12,
    );
    drawCentered(
      ctx,
      textSprite(
        active.subtitle,
        {
          weight: 700,
          size: Math.round(Math.max(12, Math.min(18, viewW * 0.02))),
          color: '#fef08a',
          stroke: '#0f172a',
          strokeWidth: 4,
        },
        pixelScale,
      ),
      viewW / 2,
      bandY + 22,
    );
    ctx.restore();
  }
}
