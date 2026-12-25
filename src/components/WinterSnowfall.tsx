'use client';

import React, { startTransition, useEffect, useRef, useState } from 'react';

import { useTheme } from '@/providers/theme-provider';

const MAX_DPR = 1.5;
const MOBILE_BREAKPOINT_PX = 640;
const MOBILE_FLAKE_COUNT = 52;
const DESKTOP_FLAKE_COUNT = 62;
const MAX_FRAME_DT_SEC = 0.05;
const SPRITE_SIZE = 32;

interface SnowflakeParticle {
  x: number;
  y: number;
  depth: number;
  radius: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  opacity: number;
  rotation: number;
  spinSpeed: number;
  spriteIndex: 0 | 1 | 2 | 3;
}

function createSoftOrbSprite(
  stops: ReadonlyArray<readonly [number, string]>,
): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;

  const half = SPRITE_SIZE / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) {
    gradient.addColorStop(offset, color);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return sprite;
}

function createCrystalSprite(isDark: boolean): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;

  const half = SPRITE_SIZE / 2;

  const halo = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (isDark) {
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    halo.addColorStop(0.45, 'rgba(186, 230, 253, 0.24)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
  } else {
    halo.addColorStop(0, 'rgba(240, 249, 255, 0.72)');
    halo.addColorStop(0.5, 'rgba(104, 158, 218, 0.28)');
    halo.addColorStop(1, 'rgba(104, 158, 218, 0)');
  }
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  ctx.save();
  ctx.translate(half, half);
  ctx.lineCap = 'round';
  ctx.strokeStyle = isDark
    ? 'rgba(240, 249, 255, 0.94)'
    : 'rgba(66, 122, 188, 0.88)';
  ctx.lineWidth = isDark ? 1.5 : 1.7;

  const armLength = half * 0.68;
  const branchOffset = armLength * 0.56;
  const branchLength = armLength * 0.28;

  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -armLength);
    ctx.moveTo(0, -branchOffset);
    ctx.lineTo(-branchLength * 0.75, -branchOffset - branchLength * 0.75);
    ctx.moveTo(0, -branchOffset);
    ctx.lineTo(branchLength * 0.75, -branchOffset - branchLength * 0.75);
    ctx.stroke();
  }

  ctx.fillStyle = isDark
    ? 'rgba(255, 255, 255, 0.98)'
    : 'rgba(244, 250, 255, 0.98)';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return sprite;
}

function buildThemeSprites(isDark: boolean): HTMLCanvasElement[] {
  if (isDark) {
    return [
      createSoftOrbSprite([
        [0, 'rgba(255, 255, 255, 0.98)'],
        [0.34, 'rgba(248, 252, 255, 0.84)'],
        [0.64, 'rgba(219, 234, 254, 0.32)'],
        [1, 'rgba(219, 234, 254, 0)'],
      ]),
      createSoftOrbSprite([
        [0, 'rgba(232, 245, 255, 0.98)'],
        [0.36, 'rgba(186, 230, 253, 0.82)'],
        [0.68, 'rgba(125, 211, 252, 0.3)'],
        [1, 'rgba(125, 211, 252, 0)'],
      ]),
      createSoftOrbSprite([
        [0, 'rgba(245, 250, 255, 0.95)'],
        [0.38, 'rgba(224, 242, 254, 0.76)'],
        [0.72, 'rgba(191, 219, 254, 0.24)'],
        [1, 'rgba(191, 219, 254, 0)'],
      ]),
      createCrystalSprite(true),
    ];
  }

  // Light mode: cool frosted icy blue-slate flakes with bright snow core for
  // crisp visibility against bright themes (Apple Glass, Espresso, Matcha).
  return [
    createSoftOrbSprite([
      [0, 'rgba(246, 251, 255, 0.98)'],
      [0.3, 'rgba(124, 174, 226, 0.84)'],
      [0.54, 'rgba(72, 130, 196, 0.68)'],
      [0.8, 'rgba(116, 168, 224, 0.2)'],
      [1, 'rgba(116, 168, 224, 0)'],
    ]),
    createSoftOrbSprite([
      [0, 'rgba(236, 247, 255, 0.96)'],
      [0.32, 'rgba(104, 160, 218, 0.82)'],
      [0.58, 'rgba(64, 118, 184, 0.62)'],
      [0.82, 'rgba(104, 160, 218, 0.18)'],
      [1, 'rgba(104, 160, 218, 0)'],
    ]),
    createSoftOrbSprite([
      [0, 'rgba(240, 248, 255, 0.95)'],
      [0.35, 'rgba(92, 146, 204, 0.78)'],
      [0.6, 'rgba(76, 128, 186, 0.52)'],
      [0.84, 'rgba(118, 168, 220, 0.16)'],
      [1, 'rgba(118, 168, 220, 0)'],
    ]),
    createCrystalSprite(false),
  ];
}

function createSnowflake(
  width: number,
  height: number,
  index: number,
  total: number,
  spawnAtTop: boolean,
): SnowflakeParticle {
  // Stratified depth so near, mid, and far layers remain balanced
  const layerRatio = (index + Math.random()) / Math.max(1, total);
  const depth = Math.min(1, Math.max(0, layerRatio));
  const isNear = depth > 0.74;
  const isMid = depth > 0.36 && !isNear;

  const radius = isNear
    ? 4.2 + Math.random() * 2.4
    : isMid
      ? 2.8 + Math.random() * 1.6
      : 1.7 + Math.random() * 1.1;

  const speedY = isNear
    ? 44 + Math.random() * 22
    : isMid
      ? 28 + Math.random() * 16
      : 16 + Math.random() * 12;

  const opacity = isNear
    ? 0.76 + Math.random() * 0.2
    : isMid
      ? 0.56 + Math.random() * 0.22
      : 0.38 + Math.random() * 0.2;

  const spriteIndex: 0 | 1 | 2 | 3 =
    isNear && Math.random() < 0.55
      ? 3
      : (Math.floor(Math.random() * 3) as 0 | 1 | 2);

  return {
    x: Math.random() * width,
    y: spawnAtTop ? -radius * 2 - Math.random() * 48 : Math.random() * height,
    depth,
    radius,
    speedY,
    driftX: -5 + Math.random() * 13,
    swayAmp: (10 + Math.random() * 18) * (0.55 + depth * 0.65),
    swayFreq: 0.45 + Math.random() * 0.7,
    swayPhase: Math.random() * Math.PI * 2,
    opacity,
    rotation: Math.random() * Math.PI * 2,
    spinSpeed: (Math.random() - 0.5) * 0.55,
    spriteIndex,
  };
}

function getTargetFlakeCount(width: number): number {
  return width < MOBILE_BREAKPOINT_PX
    ? MOBILE_FLAKE_COUNT
    : DESKTOP_FLAKE_COUNT;
}

const WinterSnowfall = React.memo(function WinterSnowfall() {
  const { snowfallEnabled, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<HTMLCanvasElement[] | null>(null);
  const spriteThemeDarkRef = useRef<boolean | null>(null);
  const isDarkRef = useRef<boolean>(false);

  const isDarkTheme =
    resolvedTheme !== undefined
      ? resolvedTheme === 'dark'
      : typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark');
  isDarkRef.current = isDarkTheme;

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });

    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncReducedMotion = () => {
      startTransition(() => {
        setPrefersReducedMotion(mediaQuery.matches);
      });
    };

    syncReducedMotion();
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', syncReducedMotion);
      return () => mediaQuery.removeEventListener('change', syncReducedMotion);
    }
    mediaQuery.addListener(syncReducedMotion);
    return () => mediaQuery.removeListener(syncReducedMotion);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (spriteThemeDarkRef.current === isDarkTheme && spritesRef.current) {
      return;
    }
    spritesRef.current = buildThemeSprites(isDarkTheme);
    spriteThemeDarkRef.current = isDarkTheme;
  }, [isDarkTheme]);

  const shouldRender = mounted && snowfallEnabled && !prefersReducedMotion;

  useEffect(() => {
    if (!shouldRender || typeof window === 'undefined') {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    const configureCanvasSize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    configureCanvasSize();

    const initialCount = getTargetFlakeCount(width);
    const flakes: SnowflakeParticle[] = Array.from(
      { length: initialCount },
      (_, idx) => createSnowflake(width, height, idx, initialCount, false),
    );

    if (
      !spritesRef.current ||
      spriteThemeDarkRef.current !== isDarkRef.current
    ) {
      spritesRef.current = buildThemeSprites(isDarkRef.current);
      spriteThemeDarkRef.current = isDarkRef.current;
    }

    let rafId: number | null = null;
    let resizeRafId: number | null = null;
    let lastTimestamp = 0;
    let elapsedSec = 0;

    const renderFrame = (timestamp: number) => {
      rafId = null;
      if (document.hidden) {
        return;
      }

      const dt =
        lastTimestamp > 0
          ? Math.min((timestamp - lastTimestamp) / 1000, MAX_FRAME_DT_SEC)
          : 0.016;
      lastTimestamp = timestamp;
      elapsedSec += dt;

      const sprites = spritesRef.current;
      ctx.clearRect(0, 0, width, height);

      if (sprites && sprites.length > 0) {
        const globalWind = Math.sin(elapsedSec * 0.22) * 8;

        for (let i = 0; i < flakes.length; i += 1) {
          const flake = flakes[i];
          flake.y += flake.speedY * dt;
          const swayVelocity =
            Math.cos(elapsedSec * flake.swayFreq + flake.swayPhase) *
            flake.swayAmp *
            flake.swayFreq;
          flake.x +=
            (flake.driftX +
              globalWind * (0.45 + flake.depth * 0.55) +
              swayVelocity) *
            dt;
          flake.rotation += flake.spinSpeed * dt;

          const pad = flake.radius * 2.6;
          if (flake.y > height + pad) {
            flake.y = -pad;
            flake.x = Math.random() * width;
          }
          if (flake.x < -pad) {
            flake.x = width + pad;
          } else if (flake.x > width + pad) {
            flake.x = -pad;
          }

          const drawSize = flake.radius * 3.1;
          const halfDraw = drawSize * 0.5;
          const sprite = sprites[flake.spriteIndex] ?? sprites[0];

          ctx.globalAlpha = flake.opacity;
          if (flake.spriteIndex === 3) {
            ctx.save();
            ctx.translate(flake.x, flake.y);
            ctx.rotate(flake.rotation);
            ctx.drawImage(sprite, -halfDraw, -halfDraw, drawSize, drawSize);
            ctx.restore();
          } else {
            ctx.drawImage(
              sprite,
              flake.x - halfDraw,
              flake.y - halfDraw,
              drawSize,
              drawSize,
            );
          }
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (rafId !== null || document.hidden) return;
      lastTimestamp = 0;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handleResize = () => {
      if (resizeRafId !== null) return;
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = null;
        const prevWidth = width;
        const prevHeight = height;
        configureCanvasSize();

        const scaleX = prevWidth > 0 ? width / prevWidth : 1;
        const scaleY = prevHeight > 0 ? height / prevHeight : 1;
        for (let i = 0; i < flakes.length; i += 1) {
          flakes[i].x = (((flakes[i].x * scaleX) % width) + width) % width;
          flakes[i].y = (((flakes[i].y * scaleY) % height) + height) % height;
        }

        const nextCount = getTargetFlakeCount(width);
        if (flakes.length < nextCount) {
          for (let i = flakes.length; i < nextCount; i += 1) {
            flakes.push(createSnowflake(width, height, i, nextCount, false));
          }
        } else if (flakes.length > nextCount) {
          flakes.length = nextCount;
        }
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleResize, { passive: true });
    startLoop();

    return () => {
      stopLoop();
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [shouldRender]);

  if (!shouldRender) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-winter-snowfall="active"
      className="cv-no-print pointer-events-none fixed inset-0 z-[42] h-full w-full select-none print:hidden"
    />
  );
});

export default WinterSnowfall;
