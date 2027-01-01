'use client';

import { useLocation } from '@tanstack/react-router';
import React, { startTransition, useEffect, useRef, useState } from 'react';

import { resolveSnowfallLayerConfig } from '@/lib/chat/snowfallLayer';

import {
  isSnowfallAboutSuppressed,
  shouldDrawSnowfallFrame,
  SNOWFALL_MIN_FRAME_INTERVAL_MS,
  SNOWFALL_SCROLL_PAUSE_MS,
} from '@/components/winter-snowfall-throttle';

import { useTheme } from '@/providers/theme-provider';

const MAX_DPR = 1.5;
const MOBILE_MAX_DPR = 1;
const MOBILE_BREAKPOINT_PX = 640;
const DESKTOP_LANE_BREAKPOINT_PX = 900;
const MOBILE_FLAKE_COUNT = 12;
const DESKTOP_FLAKE_COUNT = 34;
const MOBILE_FRAME_DELAY_MS = 44;
const DESKTOP_FRAME_DELAY_MS = 32;
const MAX_FRAME_DT_SEC = 0.08;
const SPRITE_SIZE = 64;
const DRAW_SCALE = 2.25;

type SnowLayer = 'far' | 'mid' | 'near';

interface SnowflakeParticle {
  x: number;
  y: number;
  depth: number;
  layer: SnowLayer;
  radius: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  opacityDark: number;
  opacityLight: number;
  rotation: number;
  spinSpeed: number;
  spriteIndex: 0 | 1 | 2 | 3;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createDarkOrbSprite(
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

function createLightPearlSprite(
  coreRadius: number,
  strokeWidth: number,
  strokeColor: string,
): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;

  const half = SPRITE_SIZE / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(42, 82, 136, 0.24)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2.0;

  const pearlFill = ctx.createRadialGradient(
    half - coreRadius * 0.2,
    half - coreRadius * 0.22,
    coreRadius * 0.08,
    half,
    half,
    coreRadius,
  );
  pearlFill.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pearlFill.addColorStop(0.36, 'rgba(232, 244, 255, 0.98)');
  pearlFill.addColorStop(0.72, 'rgba(154, 200, 242, 0.96)');
  pearlFill.addColorStop(1, 'rgba(104, 160, 220, 0.94)');

  ctx.beginPath();
  ctx.arc(half, half, coreRadius, 0, Math.PI * 2);
  ctx.fillStyle = pearlFill;
  ctx.fill();
  ctx.restore();

  // Crisp frosted winter-blue rim so small snow dots read cleanly against
  // bright white and cream light-mode themes without looking muddy.
  ctx.beginPath();
  ctx.arc(half, half, coreRadius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(72, 124, 188, 0.86)';
  ctx.lineWidth = strokeWidth + 2.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(half, half, coreRadius, 0, Math.PI * 2);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = strokeWidth;
  ctx.stroke();

  return sprite;
}

function strokeCrystalGeometry(
  ctx: CanvasRenderingContext2D,
  armLength: number,
  branchOffset: number,
  branchLength: number,
  mainWidth: number,
  branchWidth: number,
): void {
  const branchDx = branchLength * 0.72;
  const branchDy = branchLength * 0.72;

  ctx.lineWidth = mainWidth;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    ctx.moveTo(0, 0);
    ctx.lineTo(sin * armLength, -cos * armLength);
  }
  ctx.stroke();

  ctx.lineWidth = branchWidth;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.rotate((Math.PI / 3) * i);
    ctx.moveTo(0, -branchOffset);
    ctx.lineTo(-branchDx, -branchOffset - branchDy);
    ctx.moveTo(0, -branchOffset);
    ctx.lineTo(branchDx, -branchOffset - branchDy);
    ctx.restore();
  }
  ctx.stroke();
}

function createCrystalSprite(isDark: boolean): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;

  const half = SPRITE_SIZE / 2;
  const armLength = 27;
  const branchOffset = 15.5;
  const branchLength = 8.0;

  ctx.save();
  ctx.translate(half, half);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (isDark) {
    ctx.strokeStyle = 'rgba(224, 240, 255, 0.48)';
    strokeCrystalGeometry(ctx, armLength, branchOffset, branchLength, 5.0, 3.8);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
    strokeCrystalGeometry(ctx, armLength, branchOffset, branchLength, 3.0, 2.3);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.save();
    ctx.shadowColor = 'rgba(42, 82, 136, 0.24)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.6;
    ctx.strokeStyle = 'rgba(62, 116, 184, 0.92)';
    strokeCrystalGeometry(ctx, armLength, branchOffset, branchLength, 8.2, 6.4);
    ctx.restore();

    ctx.strokeStyle = 'rgba(98, 156, 220, 0.96)';
    strokeCrystalGeometry(ctx, armLength, branchOffset, branchLength, 5.4, 4.1);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    strokeCrystalGeometry(ctx, armLength, branchOffset, branchLength, 2.0, 1.5);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return sprite;
}

function buildThemeSprites(isDark: boolean): HTMLCanvasElement[] {
  if (isDark) {
    return [
      createDarkOrbSprite([
        [0, 'rgba(255, 255, 255, 1)'],
        [0.56, 'rgba(255, 255, 255, 0.92)'],
        [0.78, 'rgba(224, 240, 255, 0.52)'],
        [0.96, 'rgba(224, 240, 255, 0)'],
      ]),
      createDarkOrbSprite([
        [0, 'rgba(255, 255, 255, 1)'],
        [0.58, 'rgba(248, 252, 255, 0.9)'],
        [0.8, 'rgba(224, 240, 255, 0.54)'],
        [0.97, 'rgba(224, 240, 255, 0)'],
      ]),
      createDarkOrbSprite([
        [0, 'rgba(255, 255, 255, 0.98)'],
        [0.54, 'rgba(234, 246, 255, 0.88)'],
        [0.78, 'rgba(224, 240, 255, 0.44)'],
        [0.96, 'rgba(224, 240, 255, 0)'],
      ]),
      createCrystalSprite(true),
    ];
  }

  // Light mode: crisp frosted sky-ice flakes with bright white core so flakes
  // stay unmistakably legible on white and cream themes without chunky blobs.
  return [
    createLightPearlSprite(21, 5.6, 'rgba(64, 118, 186, 0.94)'),
    createLightPearlSprite(22, 5.0, 'rgba(72, 128, 196, 0.92)'),
    createLightPearlSprite(21, 4.6, 'rgba(84, 140, 204, 0.9)'),
    createCrystalSprite(false),
  ];
}

function pickSpawnX(width: number, layer: SnowLayer): number {
  if (width >= DESKTOP_LANE_BREAKPOINT_PX) {
    const marginChance = layer === 'near' ? 0.44 : 0.24;
    if (Math.random() < marginChance) {
      const leftSide = Math.random() < 0.5;
      return leftSide
        ? Math.random() * width * 0.24
        : width * (0.76 + Math.random() * 0.24);
    }
    return Math.random() * width;
  }

  if (Math.random() < 0.2) {
    const leftSide = Math.random() < 0.5;
    return leftSide
      ? Math.random() * width * 0.18
      : width * (0.82 + Math.random() * 0.18);
  }
  return Math.random() * width;
}

function getReadingZoneAlphaScale(x: number, y: number, width: number): number {
  const verticalFactor = smoothstep(64, 108, y);
  if (verticalFactor <= 0.001) {
    return 1;
  }

  const nx = width > 0 ? x / width : 0.5;

  if (width >= DESKTOP_LANE_BREAKPOINT_PX) {
    const enterLeft = smoothstep(0.18, 0.26, nx);
    const enterRight = 1 - smoothstep(0.74, 0.82, nx);
    const inCenterLane = enterLeft * enterRight;
    return 1 - inCenterLane * verticalFactor * 0.24;
  }

  const inMobileBody =
    smoothstep(0.05, 0.16, nx) * (1 - smoothstep(0.84, 0.95, nx));
  return 1 - inMobileBody * verticalFactor * 0.14;
}

function createSnowflake(
  width: number,
  height: number,
  index: number,
  total: number,
  spawnAtTop: boolean,
): SnowflakeParticle {
  const layerRatio = (index + 0.5) / Math.max(1, total);
  const layer: SnowLayer =
    layerRatio < 0.36 ? 'far' : layerRatio < 0.68 ? 'mid' : 'near';
  const depth = Math.min(1, Math.max(0, layerRatio));

  const radius =
    layer === 'near'
      ? 3.8 + Math.random() * 1.6
      : layer === 'mid'
        ? 2.3 + Math.random() * 0.9
        : 1.5 + Math.random() * 0.7;

  const speedY =
    layer === 'near'
      ? 30 + Math.random() * 14
      : layer === 'mid'
        ? 22 + Math.random() * 12
        : 14 + Math.random() * 10;

  const opacityDark =
    layer === 'near'
      ? 0.68 + Math.random() * 0.16
      : layer === 'mid'
        ? 0.54 + Math.random() * 0.18
        : 0.4 + Math.random() * 0.16;

  const opacityLight =
    layer === 'near'
      ? 0.8 + Math.random() * 0.14
      : layer === 'mid'
        ? 0.68 + Math.random() * 0.16
        : 0.56 + Math.random() * 0.16;

  const spriteIndex: 0 | 1 | 2 | 3 =
    layer === 'near' ? 3 : layer === 'mid' ? (Math.random() < 0.55 ? 1 : 2) : 0;

  return {
    x: pickSpawnX(width, layer),
    y: spawnAtTop ? -radius * 2.5 - Math.random() * 44 : Math.random() * height,
    depth,
    layer,
    radius,
    speedY,
    driftX: -3.2 + Math.random() * 7.6,
    swayAmp: (5.5 + Math.random() * 9.5) * (0.5 + depth * 0.5),
    swayFreq: 0.3 + Math.random() * 0.45,
    swayPhase: Math.random() * Math.PI * 2,
    opacityDark,
    opacityLight,
    rotation: Math.random() * Math.PI * 2,
    spinSpeed: layer === 'near' ? (Math.random() - 0.5) * 0.42 : 0,
    spriteIndex,
  };
}

function getTargetFlakeCount(width: number): number {
  return width < MOBILE_BREAKPOINT_PX
    ? MOBILE_FLAKE_COUNT
    : DESKTOP_FLAKE_COUNT;
}

const WinterSnowfall = React.memo(function WinterSnowfall() {
  const { isWinterSeason, snowfallEnabled, resolvedTheme } = useTheme();
  const pathname = useLocation({ select: (location) => location.pathname });
  const layerConfig = resolveSnowfallLayerConfig(pathname);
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

  const isAboutSuppressed = isSnowfallAboutSuppressed(pathname);
  const shouldRender =
    mounted &&
    isWinterSeason &&
    snowfallEnabled &&
    !prefersReducedMotion &&
    layerConfig.shouldAnimate &&
    !isAboutSuppressed;

  useEffect(() => {
    // Drawing the sprites stalls the GPU for up to 80 ms the first time, so
    // routes without snow must not pay for it.
    if (!shouldRender) return;
    if (spriteThemeDarkRef.current === isDarkTheme && spritesRef.current) {
      return;
    }
    spritesRef.current = buildThemeSprites(isDarkTheme);
    spriteThemeDarkRef.current = isDarkTheme;
  }, [isDarkTheme, shouldRender]);

  useEffect(() => {
    if (!shouldRender || typeof window === 'undefined') {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);
    let dpr = Math.min(
      window.devicePixelRatio || 1,
      width < MOBILE_BREAKPOINT_PX ? MOBILE_MAX_DPR : MAX_DPR,
    );

    const configureCanvasSize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const dprLimit = width < MOBILE_BREAKPOINT_PX ? MOBILE_MAX_DPR : MAX_DPR;
      dpr = Math.min(window.devicePixelRatio || 1, dprLimit);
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
    let frameTimerId: number | null = null;
    let scrollResumeTimerId: number | null = null;
    let resizeRafId: number | null = null;
    let lastDrawTimestamp = 0;
    let scrollingUntil = 0;
    let elapsedSec = 0;

    const scheduleNextFrame = () => {
      if (
        document.hidden ||
        rafId !== null ||
        frameTimerId !== null ||
        scrollResumeTimerId !== null
      ) {
        return;
      }
      const delayMs =
        width < MOBILE_BREAKPOINT_PX
          ? MOBILE_FRAME_DELAY_MS
          : DESKTOP_FRAME_DELAY_MS;
      frameTimerId = window.setTimeout(() => {
        frameTimerId = null;
        if (document.hidden || scrollResumeTimerId !== null) return;
        rafId = window.requestAnimationFrame(renderFrame);
      }, delayMs);
    };

    const renderFrame = (timestamp: number) => {
      rafId = null;
      if (document.hidden || scrollResumeTimerId !== null) {
        return;
      }

      const minInterval =
        width < MOBILE_BREAKPOINT_PX
          ? MOBILE_FRAME_DELAY_MS
          : SNOWFALL_MIN_FRAME_INTERVAL_MS;
      if (
        !shouldDrawSnowfallFrame(
          timestamp,
          lastDrawTimestamp,
          scrollingUntil,
          minInterval,
        )
      ) {
        scheduleNextFrame();
        return;
      }

      const dt =
        lastDrawTimestamp > 0
          ? Math.min((timestamp - lastDrawTimestamp) / 1000, MAX_FRAME_DT_SEC)
          : minInterval / 1000;
      lastDrawTimestamp = timestamp;
      elapsedSec += dt;

      const sprites = spritesRef.current;
      const darkNow = isDarkRef.current;
      const isCompactViewport = width < MOBILE_BREAKPOINT_PX;
      ctx.clearRect(0, 0, width, height);

      if (sprites && sprites.length > 0) {
        const globalWind = Math.sin(elapsedSec * 0.16) * 4.5;
        const entryFade = Math.min(1, elapsedSec / 0.35);

        for (let i = 0; i < flakes.length; i += 1) {
          const flake = flakes[i];
          flake.y += flake.speedY * dt;
          const swayVelocity =
            Math.cos(elapsedSec * flake.swayFreq + flake.swayPhase) *
            flake.swayAmp *
            flake.swayFreq;
          flake.x +=
            (flake.driftX +
              globalWind * (0.4 + flake.depth * 0.5) +
              swayVelocity) *
            dt;
          flake.rotation += flake.spinSpeed * dt;

          const pad = flake.radius * 2.4;
          if (flake.y > height + pad) {
            flake.y = -pad;
            flake.x = pickSpawnX(width, flake.layer);
          }
          if (flake.x < -pad) {
            flake.x = width + pad;
          } else if (flake.x > width + pad) {
            flake.x = -pad;
          }

          const drawSize = flake.radius * DRAW_SCALE;
          const halfDraw = drawSize * 0.5;
          const sprite = sprites[flake.spriteIndex] ?? sprites[0];
          const baseOpacity = darkNow ? flake.opacityDark : flake.opacityLight;
          const laneScale = getReadingZoneAlphaScale(flake.x, flake.y, width);

          ctx.globalAlpha = baseOpacity * laneScale * entryFade;
          if (flake.spriteIndex === 3 && !isCompactViewport) {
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

      scheduleNextFrame();
    };

    const startLoop = () => {
      if (
        rafId !== null ||
        frameTimerId !== null ||
        document.hidden ||
        scrollResumeTimerId !== null
      ) {
        return;
      }
      lastDrawTimestamp = 0;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (frameTimerId !== null) {
        window.clearTimeout(frameTimerId);
        frameTimerId = null;
      }
    };

    const handleScroll = () => {
      scrollingUntil = performance.now() + SNOWFALL_SCROLL_PAUSE_MS;
      stopLoop();
      if (scrollResumeTimerId !== null) {
        window.clearTimeout(scrollResumeTimerId);
      }
      scrollResumeTimerId = window.setTimeout(() => {
        scrollResumeTimerId = null;
        startLoop();
      }, SNOWFALL_SCROLL_PAUSE_MS);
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
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    startLoop();

    return () => {
      stopLoop();
      if (scrollResumeTimerId !== null) {
        window.clearTimeout(scrollResumeTimerId);
        scrollResumeTimerId = null;
      }
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [shouldRender]);

  if (!shouldRender) {
    return null;
  }

  const zIndexClass = layerConfig.isMessengerRoute ? '-z-10' : 'z-[5]';

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-winter-snowfall="active"
      data-winter-snowfall-layer={layerConfig.layerState}
      className={`cv-no-print pointer-events-none fixed inset-0 ${zIndexClass} h-full w-full select-none print:hidden`}
    />
  );
});

export default WinterSnowfall;
