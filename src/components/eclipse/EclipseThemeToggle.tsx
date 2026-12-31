'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

import type {
  EclipseVortexDirection,
  EclipseVortexOptions,
} from '@/components/eclipse/eclipse-vortex-engine';

import { useTheme } from '@/providers/theme-provider';

export interface EclipseThemeToggleProps {
  size?: 'sm' | 'md';
  className?: string;
  value?: 'light' | 'dark';
  onChange?: () => void;
  ariaLabel?: string;
  title?: string;
}

type EclipseVortexModule =
  typeof import('@/components/eclipse/eclipse-vortex-engine');

const PHASE_RESET_MS = 740;

interface CraterSpec {
  cx: number;
  cy: number;
  r: number;
  rx?: number;
  ry?: number;
  depth: number;
}

// Eight layered lunar craters sculpted with right-edge sunlight and left-bowl highlights
const LUNAR_CRATERS: ReadonlyArray<CraterSpec> = [
  { cx: 70, cy: 36, r: 9.2, depth: 0.9 },
  { cx: 31, cy: 61, r: 8.4, depth: 0.85 },
  { cx: 52, cy: 52, r: 6.4, depth: 0.78 },
  { cx: 24, cy: 37, r: 5.5, depth: 0.72 },
  { cx: 55, cy: 76, r: 6.8, depth: 0.82 },
  { cx: 46, cy: 24, r: 4.5, depth: 0.68 },
  { cx: 76, cy: 63, r: 4.2, depth: 0.76 },
  { cx: 18, cy: 53, r: 3.6, depth: 0.64 },
];

let vortexModulePromise: Promise<EclipseVortexModule> | null = null;
let resolvedVortexModule: EclipseVortexModule | null = null;

function prefetchEclipseVortexEngine(): Promise<EclipseVortexModule> {
  if (resolvedVortexModule) {
    return Promise.resolve(resolvedVortexModule);
  }
  if (!vortexModulePromise) {
    vortexModulePromise = import('./eclipse-vortex-engine')
      .then((mod) => {
        resolvedVortexModule = mod;
        return mod;
      })
      .catch((error) => {
        vortexModulePromise = null;
        throw error;
      });
  }
  return vortexModulePromise;
}

function prefersReducedMotion(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function resolveCurrentEclipseDark(
  controlledValue: 'light' | 'dark' | undefined,
  resolvedTheme: 'light' | 'dark' | undefined,
): boolean {
  if (controlledValue === 'dark' || controlledValue === 'light') {
    return controlledValue === 'dark';
  }
  if (resolvedTheme === 'dark' || resolvedTheme === 'light') {
    return resolvedTheme === 'dark';
  }
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark');
  }
  return false;
}

function sanitizeSvgId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9_-]/g, '');
}

export const EclipseThemeToggle = React.memo(function EclipseThemeToggle({
  size = 'md',
  className,
  value,
  onChange,
  ariaLabel,
  title,
}: EclipseThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const rawId = useId();
  const svgPrefix = `cnc-ec-${sanitizeSvgId(rawId)}`;
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const orbAnchorRef = useRef<HTMLSpanElement | null>(null);
  const phaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [phase, setPhase] = useState<EclipseVortexDirection | undefined>(
    undefined,
  );
  const [settledClick, setSettledClick] = useState(false);

  useEffect(() => {
    return () => {
      if (phaseTimerRef.current !== null) {
        clearTimeout(phaseTimerRef.current);
        phaseTimerRef.current = null;
      }
    };
  }, []);

  // Controlled value drives ARIA immediately; uncontrolled waits for provider's
  // resolvedTheme (undefined on SSR) so initial hydration always matches SSR.
  const isDarkForAria =
    value !== undefined ? value === 'dark' : resolvedTheme === 'dark';

  const handlePrefetch = useCallback(() => {
    if (prefersReducedMotion()) return;
    void prefetchEclipseVortexEngine();
  }, []);

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'touch') return;
      setSettledClick(false);
    },
    [],
  );

  const handleBlur = useCallback(() => {
    setSettledClick(false);
  }, []);

  const handleClick = useCallback(() => {
    setSettledClick(true);
    const currentlyDark = resolveCurrentEclipseDark(value, resolvedTheme);
    const nextMode: 'light' | 'dark' = currentlyDark ? 'light' : 'dark';
    const direction: EclipseVortexDirection =
      nextMode === 'dark' ? 'to-dark' : 'to-light';

    const reducedMotion = prefersReducedMotion();

    if (!reducedMotion && typeof window !== 'undefined') {
      const orbEl = orbAnchorRef.current ?? buttonRef.current;
      const rect = orbEl?.getBoundingClientRect();
      const originX =
        rect && rect.width > 0
          ? rect.left + rect.width / 2
          : window.innerWidth / 2;
      const originY =
        rect && rect.height > 0
          ? rect.top + rect.height / 2
          : window.innerHeight / 2;
      const orbRadius =
        rect && rect.width > 0 && rect.height > 0
          ? Math.max(8, Math.min(rect.width, rect.height) / 2)
          : size === 'sm'
            ? 12
            : 15;

      const vortexOpts: EclipseVortexOptions = {
        direction,
        originX,
        originY,
        orbRadius,
        anchorEl: orbEl,
      };

      setPhase(direction);
      if (phaseTimerRef.current !== null) {
        clearTimeout(phaseTimerRef.current);
      }
      phaseTimerRef.current = setTimeout(() => {
        phaseTimerRef.current = null;
        setPhase(undefined);
      }, PHASE_RESET_MS);

      if (resolvedVortexModule) {
        resolvedVortexModule.triggerEclipseVortex(vortexOpts);
      } else {
        void prefetchEclipseVortexEngine().then((mod) => {
          mod.triggerEclipseVortex(vortexOpts);
        });
      }
    } else {
      setPhase(undefined);
    }

    if (onChange) {
      onChange();
    } else {
      setTheme(nextMode);
    }
  }, [onChange, resolvedTheme, setTheme, size, value]);

  const computedAriaLabel =
    ariaLabel ??
    (isDarkForAria ? 'Switch to light mode' : 'Switch to dark mode');
  const computedTitle = title ?? (isDarkForAria ? 'Light mode' : 'Dark mode');

  const rootClassName = [
    'cnc-eclipse-toggle',
    size === 'sm' ? 'cnc-eclipse-toggle--sm' : 'cnc-eclipse-toggle--md',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const clipId = `${svgPrefix}-clip`;
  const baseGradId = `${svgPrefix}-base`;
  const mariaGradId = `${svgPrefix}-maria`;
  const rimGradId = `${svgPrefix}-rim`;
  const umbraGradId = `${svgPrefix}-umbra`;
  const craterGradId = `${svgPrefix}-crater`;

  return (
    <button
      ref={buttonRef}
      type="button"
      role="switch"
      aria-checked={isDarkForAria}
      aria-label={computedAriaLabel}
      title={computedTitle}
      data-eclipse-size={size}
      data-eclipse-mode={value}
      data-eclipse-phase={phase}
      data-eclipse-settled-click={settledClick ? '1' : undefined}
      suppressHydrationWarning
      onPointerEnter={handlePrefetch}
      onPointerLeave={handlePointerLeave}
      onFocus={handlePrefetch}
      onBlur={handleBlur}
      onPointerDown={handlePrefetch}
      onClick={handleClick}
      className={rootClassName}
    >
      <span className="cnc-eclipse-track" aria-hidden="true">
        <span className="cnc-eclipse-sun-spill" />
        <span className="cnc-eclipse-stars">
          <span className="cnc-eclipse-star cnc-eclipse-star--1" />
          <span className="cnc-eclipse-star cnc-eclipse-star--2" />
          <span className="cnc-eclipse-star cnc-eclipse-star--3" />
          <span className="cnc-eclipse-star cnc-eclipse-star--4" />
          <span className="cnc-eclipse-star cnc-eclipse-star--5" />
          <span className="cnc-eclipse-star cnc-eclipse-star--6" />
        </span>
      </span>

      <span
        ref={orbAnchorRef}
        className="cnc-eclipse-anchor"
        aria-hidden="true"
      />

      <span className="cnc-eclipse-corona" aria-hidden="true" />

      <span className="cnc-eclipse-sun" aria-hidden="true">
        <span className="cnc-eclipse-sun-crescent" />
      </span>

      <span className="cnc-eclipse-moon" aria-hidden="true">
        <svg
          className="cnc-eclipse-moon-svg"
          viewBox="0 0 100 100"
          focusable="false"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <circle cx="50" cy="50" r="50" />
            </clipPath>

            <radialGradient id={baseGradId} cx="62%" cy="38%" r="68%">
              <stop offset="0%" stopColor="#e5e7ec" />
              <stop offset="46%" stopColor="#bfc3cc" />
              <stop offset="80%" stopColor="#9499a6" />
              <stop offset="100%" stopColor="#727784" />
            </radialGradient>

            <radialGradient id={mariaGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#5e6370" stopOpacity="0.46" />
              <stop offset="68%" stopColor="#6a6f7d" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#6a6f7d" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={rimGradId} cx="96%" cy="48%" r="54%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="32%" stopColor="#fff9df" stopOpacity="0.92" />
              <stop offset="62%" stopColor="#fef08a" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={umbraGradId} cx="36%" cy="36%" r="72%">
              <stop offset="0%" stopColor="#1b2030" />
              <stop offset="52%" stopColor="#0f1321" />
              <stop offset="100%" stopColor="#070910" />
            </radialGradient>

            <linearGradient
              id={craterGradId}
              x1="100%"
              y1="35%"
              x2="0%"
              y2="65%"
            >
              <stop offset="0%" stopColor="#525663" stopOpacity="0.72" />
              <stop offset="48%" stopColor="#858a97" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.78" />
            </linearGradient>
          </defs>

          <g clipPath={`url(#${clipId})`}>
            {/* Base 3D lunar sphere */}
            <circle cx="50" cy="50" r="50" fill={`url(#${baseGradId})`} />

            {/* Subtle basalt lunar maria patches */}
            <ellipse
              cx="34"
              cy="44"
              rx="23"
              ry="19"
              fill={`url(#${mariaGradId})`}
            />
            <ellipse
              cx="56"
              cy="68"
              rx="20"
              ry="14"
              fill={`url(#${mariaGradId})`}
            />
            <ellipse
              cx="45"
              cy="25"
              rx="15"
              ry="11"
              fill={`url(#${mariaGradId})`}
            />

            {/* Eight sculpted 3D craters lit from the right */}
            {LUNAR_CRATERS.map((crater, idx) => (
              <g key={idx}>
                <circle
                  cx={crater.cx + 0.8}
                  cy={crater.cy + 0.4}
                  r={crater.r * 1.08}
                  fill="#ffffff"
                  fillOpacity={0.28 * crater.depth}
                />
                <circle
                  cx={crater.cx}
                  cy={crater.cy}
                  r={crater.r}
                  fill={`url(#${craterGradId})`}
                  fillOpacity={0.86 * crater.depth}
                />
                <circle
                  cx={crater.cx + crater.r * 0.14}
                  cy={crater.cy - crater.r * 0.06}
                  r={crater.r * 0.68}
                  fill="#6e7381"
                  fillOpacity={0.28 * crater.depth}
                />
              </g>
            ))}

            {/* Warm right-edge sunlight rim from adjacent Sun (Light mode) */}
            <circle
              className="cnc-eclipse-moon-sunlit"
              cx="50"
              cy="50"
              r="50"
              fill={`url(#${rimGradId})`}
            />

            {/* Deep umbral eclipse charcoal overlay (Dark mode, faint craters stay visible) */}
            <circle
              className="cnc-eclipse-moon-umbra"
              cx="50"
              cy="50"
              r="50"
              fill={`url(#${umbraGradId})`}
            />

            {/* Razor-sharp inner silver-cream corona edge highlight (Dark mode) */}
            <circle
              className="cnc-eclipse-moon-corona-rim"
              cx="50"
              cy="50"
              r="48.5"
              fill="none"
              stroke="#fffbef"
              strokeOpacity="0.62"
              strokeWidth="2.2"
            />
          </g>
        </svg>
      </span>
    </button>
  );
});

export default EclipseThemeToggle;
