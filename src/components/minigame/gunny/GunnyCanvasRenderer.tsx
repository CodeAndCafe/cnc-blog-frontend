import { GUNNY_BOSSES } from '@/lib/minigame/gunny/maps';
import type {
  GunnyActorState,
  GunnyCrystalWall,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_AVATARS, GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

import {
  type GunnyTextStyle,
  artSprite,
  drawCentered,
  drawDisc,
  glowSprite,
  textSprite,
} from '@/components/minigame/gunny/GunnySprites';

const AURA_GLOW = [
  [0, 'rgba(254, 240, 138, 1)'],
  [0.55, 'rgba(249, 115, 22, 0.55)'],
  [1, 'rgba(249, 115, 22, 0)'],
] as const;

const PLATE_STROKE = 'rgba(15, 23, 42, 0.92)';

export function renderCrystalWalls(
  ctx: CanvasRenderingContext2D,
  walls: readonly GunnyCrystalWall[],
  timeSec: number,
): void {
  for (const wall of walls) {
    if (wall.hp <= 0) continue;
    const x = wall.x - wall.width / 2;
    const y = wall.y - wall.height;
    const hpRatio = Math.max(0, wall.hp / Math.max(1, wall.maxHp));

    ctx.save();
    const grad = ctx.createLinearGradient(x, y, x + wall.width, wall.y);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
    grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(1, 'rgba(14, 116, 144, 0.92)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(x, wall.y);
    ctx.lineTo(x + 2, y + 18);
    ctx.lineTo(wall.x, y);
    ctx.lineTo(x + wall.width - 2, y + 22);
    ctx.lineTo(x + wall.width, wall.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const shimmerY = y + ((timeSec * 80) % wall.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 6, shimmerY);
    ctx.lineTo(x + wall.width - 6, Math.max(y + 10, shimmerY - 18));
    ctx.stroke();

    if (hpRatio < 0.75) {
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wall.x - 8, y + wall.height * 0.45);
      ctx.lineTo(wall.x + 4, y + wall.height * 0.55);
      ctx.lineTo(wall.x - 5, y + wall.height * 0.68);
      ctx.stroke();
    }

    const barW = 54;
    const barX = wall.x - barW / 2;
    const barY = y - 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(barX, barY, barW, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(barX + 1, barY + 1, (barW - 2) * hpRatio, 6);
    ctx.restore();
  }
}

export function renderActor(
  ctx: CanvasRenderingContext2D,
  actor: GunnyActorState,
  options: {
    x: number;
    y: number;
    isActive: boolean;
    isMine: boolean;
    myTeam: 1 | 2;
    aimAngle: number;
    aimPower: number;
    isCharging: boolean;
    timeSec: number;
    /** Bitmap pixels per world unit for cached sprites. */
    spriteScale: number;
  },
): void {
  if (!actor.alive) return;

  const isEnemyHidden =
    actor.statuses.hideTurns > 0 && actor.team !== options.myTeam;
  if (isEnemyHidden) return;

  const { x, y, timeSec } = options;
  const isBoss = actor.playerType === 'boss';
  const isMinion = actor.playerType === 'minion';
  const breath = Math.sin(timeSec * 3.4 + x * 0.02) * 0.035;

  ctx.save();
  if (actor.statuses.hideTurns > 0) {
    ctx.globalAlpha = 0.42;
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.ellipse(
    x,
    y + 2,
    isBoss ? 52 : isMinion ? 18 : 22,
    isBoss ? 11 : 6,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  if (actor.dander >= GUNNY_WORLD.MAX_DANDER || actor.powActive) {
    const baseAlpha = ctx.globalAlpha;
    ctx.globalAlpha = baseAlpha * (0.55 + Math.sin(timeSec * 9) * 0.3);
    drawDisc(ctx, glowSprite(AURA_GLOW), x, y - 28, isBoss ? 86 : 44);
    ctx.globalAlpha = baseAlpha;
  }

  if (actor.statuses.noHoleTurns > 0) {
    ctx.strokeStyle = 'rgba(20, 184, 166, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 20, 32, Math.PI, 0, true);
    ctx.stroke();
  }

  if (options.isActive && !isBoss && !isMinion) {
    renderAimProtractor(
      ctx,
      actor,
      x,
      y - 24,
      options.aimAngle,
      options.isCharging ? options.aimPower : 0,
      timeSec,
      options.spriteScale,
    );
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 - breath * 0.5, 1 + breath);

  if (isBoss && actor.bossId) {
    const bossSpec = GUNNY_BOSSES[actor.bossId];
    const drawW = bossSpec.hitboxHalfW * 2.55;
    const drawH = bossSpec.hitboxHeight * 1.28;
    const sprite = artSprite(
      bossSpec.spriteUrl,
      drawW,
      drawH,
      options.spriteScale,
    );
    ctx.save();
    if (actor.facing === 1) ctx.scale(-1, 1);
    if (sprite) {
      ctx.drawImage(sprite.canvas, -drawW / 2, -drawH + 8, drawW, drawH);
    } else {
      drawBossFallback(ctx, bossSpec.accentColor, drawW, drawH);
    }
    ctx.restore();
  } else if (isMinion) {
    drawMinionSprite(ctx, actor.minionKind ?? 'worker_ant', actor.facing, timeSec);
  } else {
    const avatarSpec = GUNNY_AVATARS[actor.avatarId];
    const weaponSpec = GUNNY_WEAPONS[actor.weaponId];
    const scale = options.spriteScale;
    const avatarImg = artSprite(avatarSpec.spriteUrl, 66, 66, scale);
    const weaponImg = artSprite(weaponSpec.spriteUrl, 36, 36, scale);

    ctx.save();
    if (actor.facing === -1) ctx.scale(-1, 1);
    if (avatarImg) {
      ctx.drawImage(avatarImg.canvas, -33, -64, 66, 66);
    } else {
      drawChibiFallback(ctx, avatarSpec.accentColor, actor.team);
    }
    ctx.restore();

    const aimAngle = options.isActive ? options.aimAngle : actor.angle;
    ctx.save();
    ctx.translate(actor.facing * 12, -24);
    if (actor.facing === -1) ctx.scale(-1, 1);
    ctx.rotate((-aimAngle * Math.PI) / 180);
    if (weaponImg) {
      ctx.drawImage(weaponImg.canvas, -10, -18, 36, 36);
    } else {
      ctx.fillStyle = weaponSpec.accentColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-4, -7, 26, 14, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  if (actor.statuses.frozenTurns > 0) {
    ctx.save();
    const h = isBoss ? 128 : 54;
    const w = isBoss ? 116 : 48;
    ctx.fillStyle = 'rgba(103, 232, 249, 0.42)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h + 4, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (actor.statuses.burnTurns > 0) {
    ctx.save();
    for (let i = 0; i < 4; i += 1) {
      const fx = x + Math.sin(timeSec * 10 + i * 1.7) * 14;
      const fy = y - 14 - ((timeSec * 36 + i * 11) % 34);
      ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#fde047';
      ctx.beginPath();
      ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (actor.bossRageState === 'charging' && actor.bossWeakPointRect) {
    const wp = actor.bossWeakPointRect;
    const cx = wp.x + wp.width / 2;
    const cy = wp.y + wp.height / 2;
    const pulseR = 28 + Math.sin(timeSec * 12) * 6;
    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - pulseR - 8, cy);
    ctx.lineTo(cx + pulseR + 8, cy);
    ctx.moveTo(cx, cy - pulseR - 8);
    ctx.lineTo(cx, cy + pulseR + 8);
    ctx.stroke();

    drawCentered(
      ctx,
      textSprite(
        'ĐIỂM YẾU! BẮN NGAY!',
        {
          weight: 900,
          size: 13,
          color: '#fef08a',
          stroke: '#0f172a',
          strokeWidth: 4,
        },
        options.spriteScale,
      ),
      cx,
      cy - pulseR - 17,
    );
    ctx.restore();
  }

  renderActorHudPlate(
    ctx,
    actor,
    x,
    y,
    isBoss,
    options.isActive,
    timeSec,
    options.spriteScale,
  );
  ctx.restore();
}

function renderAimProtractor(
  ctx: CanvasRenderingContext2D,
  actor: GunnyActorState,
  cx: number,
  cy: number,
  aimAngle: number,
  chargingPower: number,
  timeSec: number,
  spriteScale: number,
): void {
  const weapon = GUNNY_WEAPONS[actor.weaponId];
  const r = 54;
  ctx.save();
  ctx.translate(cx, cy);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  const startRad =
    actor.facing === 1
      ? (-weapon.maxAngle * Math.PI) / 180
      : (-(180 - weapon.minAngle) * Math.PI) / 180;
  const endRad =
    actor.facing === 1
      ? (-weapon.minAngle * Math.PI) / 180
      : (-(180 - weapon.maxAngle) * Math.PI) / 180;

  ctx.fillStyle = 'rgba(34, 197, 94, 0.24)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r, startRad, endRad);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, startRad, endRad);
  ctx.stroke();

  const worldAngleRad =
    ((actor.facing === 1 ? -aimAngle : -(180 - aimAngle)) * Math.PI) / 180;
  const cos = Math.cos(worldAngleRad);
  const sin = Math.sin(worldAngleRad);

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cos * (r + 12), sin * (r + 12));
  ctx.stroke();

  const sightLen = 84 + chargingPower * 0.7;
  ctx.fillStyle =
    actor.turnBuffs.ballMode === 'fly'
      ? '#38bdf8'
      : actor.turnBuffs.ballMode === 'frost'
        ? '#67e8f9'
        : actor.powActive
          ? '#fde047'
          : '#ffffff';
  for (let d = r + 20; d <= r + sightLen; d += 14) {
    const dotSize = Math.max(1.5, 3.6 - (d - r) * 0.015);
    ctx.globalAlpha = Math.max(0.25, 0.9 - (d - r) / (sightLen + 40));
    ctx.beginPath();
    ctx.arc(cos * d, sin * d, dotSize, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  const bx = actor.facing * 42;
  const by = 22;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(bx - 21, by - 11, 42, 22, 6);
  ctx.fill();
  ctx.stroke();

  drawCentered(
    ctx,
    textSprite(
      `${Math.round(aimAngle)}°`,
      {
        weight: 800,
        size: 12,
        color: '#fef08a',
        stroke: 'rgba(15, 23, 42, 0)',
        strokeWidth: 1,
      },
      spriteScale,
    ),
    bx,
    by + 0.5,
  );

  const bob = Math.sin(timeSec * 6) * 4;
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -68 + bob);
  ctx.lineTo(-9, -81 + bob);
  ctx.lineTo(9, -81 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function renderActorHudPlate(
  ctx: CanvasRenderingContext2D,
  actor: GunnyActorState,
  x: number,
  y: number,
  isBoss: boolean,
  isActive: boolean,
  timeSec: number,
  spriteScale: number,
): void {
  const plateY = y + 14;
  const barW = isBoss ? 116 : 62;
  const barH = isBoss ? 10 : 7;
  const hpRatio = Math.max(0, Math.min(1, actor.hp / Math.max(1, actor.maxHp)));

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x - barW / 2 - 1, plateY - 1, barW + 2, barH + 2, 4);
  ctx.fill();

  if (hpRatio > 0) {
    ctx.fillStyle =
      actor.team === 1
        ? hpRatio > 0.35
          ? '#22c55e'
          : '#f97316'
        : isBoss
          ? '#ef4444'
          : '#f43f5e';
    ctx.beginPath();
    ctx.roundRect(x - barW / 2, plateY, barW * hpRatio, barH, 3);
    ctx.fill();
  }

  const nameStyle: GunnyTextStyle = {
    weight: isBoss ? 800 : 700,
    size: isBoss ? 13 : 11,
    color: isActive ? '#fef08a' : actor.team === 1 ? '#bfdbfe' : '#fecaca',
    stroke: PLATE_STROKE,
    strokeWidth: 3.5,
  };
  drawCentered(
    ctx,
    textSprite(
      isActive ? `★ ${actor.displayName}` : actor.displayName,
      nameStyle,
      spriteScale,
    ),
    x,
    plateY + barH + 3 + nameStyle.size / 2,
  );

  const { statuses } = actor;
  const badges: string[] = [];
  if (statuses.frozenTurns > 0) badges.push('❄ BĂNG');
  if (statuses.burnTurns > 0) badges.push('🔥 ĐỐT');
  if (statuses.sealTurns > 0) badges.push('🔒 PHONG ẤN');
  if (statuses.noHoleTurns > 0) badges.push('🛡 MIỄN HỐ');
  if (statuses.hideTurns > 0) badges.push('👁 ẨN');

  if (badges.length > 0) {
    drawCentered(
      ctx,
      textSprite(
        badges.join(' '),
        {
          weight: 800,
          size: 10,
          color: '#f8fafc',
          stroke: PLATE_STROKE,
          strokeWidth: 3.5,
        },
        spriteScale,
      ),
      x,
      y - (isBoss ? 142 : 76) + Math.sin(timeSec * 4) * 2 + 5,
    );
  }
}

export function renderProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  style: 'normal' | 'pow' | 'fly' | 'frost' | 'acid' | 'boss_cannon',
  weaponId: WeaponId,
  timeSec: number,
): void {
  const weapon = GUNNY_WEAPONS[weaponId];
  const angle = Math.atan2(vy, vx);
  ctx.save();
  ctx.translate(x, y);

  if (style === 'fly') {
    ctx.rotate(angle);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'frost') {
    ctx.rotate(timeSec * 8);
    ctx.fillStyle = '#67e8f9';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * 12;
      const py = Math.sin(a) * 12;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const r = style === 'pow' ? 14 : style === 'boss_cannon' ? 12 : 9;
    const glow =
      style === 'acid'
        ? '#bef264'
        : style === 'pow'
          ? '#fef08a'
          : weapon.trailColor;
    drawDisc(
      ctx,
      glowSprite([
        [0, glow],
        [1, 'rgba(255,255,255,0)'],
      ]),
      0,
      0,
      r * 2.2,
    );

    ctx.rotate(timeSec * 12);
    ctx.fillStyle =
      style === 'acid'
        ? '#84cc16'
        : style === 'boss_cannon'
          ? '#ef4444'
          : weapon.ballColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.3, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawChibiFallback(
  ctx: CanvasRenderingContext2D,
  accent: string,
  team: 1 | 2,
): void {
  ctx.fillStyle = accent;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-14, -28, 28, 24, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -39, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = team === 1 ? '#2563eb' : '#dc2626';
  ctx.beginPath();
  ctx.arc(0, -44, 15, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(6, -39, 2.5, 0, Math.PI * 2);
  ctx.arc(12, -39, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawBossFallback(
  ctx: CanvasRenderingContext2D,
  accent: string,
  w: number,
  h: number,
): void {
  ctx.fillStyle = accent;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-w * 0.36, -h * 0.85, w * 0.72, h * 0.82, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(-24, -h * 0.84);
  ctx.lineTo(-16, -h * 0.98);
  ctx.lineTo(0, -h * 0.88);
  ctx.lineTo(16, -h * 0.98);
  ctx.lineTo(24, -h * 0.84);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(-16, -h * 0.62, 6, 0, Math.PI * 2);
  ctx.arc(10, -h * 0.62, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawMinionSprite(
  ctx: CanvasRenderingContext2D,
  kind: 'worker_ant' | 'gulu_guard' | 'bombling',
  facing: -1 | 1,
  timeSec: number,
): void {
  ctx.save();
  if (facing === -1) ctx.scale(-1, 1);
  if (kind === 'bombling') {
    const pulse = 1 + Math.sin(timeSec * 14) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -18, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(6, -20, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(-4, -36, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = kind === 'worker_ant' ? '#b45309' : '#eab308';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, -20, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(7, -20, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
