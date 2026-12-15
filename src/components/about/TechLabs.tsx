'use client';

import {
  Activity,
  ChevronRight,
  Code2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  StepForward,
  Zap,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type {
  AboutLocale,
  IAboutCopy,
  IAboutTeamPayload,
  ITeamMemberProfile,
  TeamMemberKey,
} from '@/lib/about/team-data';
import { getRuntimeApiUrl, getRuntimeAppUrl } from '@/lib/runtime-config';
import { cn } from '@/lib/utils';

export interface ITechLabsProps {
  locale: AboutLocale;
  activeLab: TeamMemberKey;
  onSelectLab: (key: TeamMemberKey) => void;
  members: ITeamMemberProfile[];
  teamCv: IAboutTeamPayload;
  copy: IAboutCopy['labs'];
}

/* ============================================================================
 * Lab 1 Helpers: Harmonic Spring Oscillator & WCAG 2.2 Luminance/Contrast
 * ========================================================================== */

type SpringPresetKey = 'tactile' | 'snappy' | 'elastic' | 'crisp';

interface SpringConfig {
  k: number;
  c: number;
  m: number;
  tilt: number;
  blur: number;
  alpha: number;
}

const SPRING_PRESETS: Record<SpringPresetKey, SpringConfig> = {
  tactile: { k: 220, c: 22, m: 1.0, tilt: 14, blur: 0, alpha: 0.92 },
  snappy: { k: 420, c: 38, m: 0.6, tilt: 10, blur: 8, alpha: 0.88 },
  elastic: { k: 180, c: 10, m: 1.0, tilt: 20, blur: 12, alpha: 0.78 },
  crisp: { k: 300, c: 34, m: 1.0, tilt: 6, blur: 0, alpha: 0.94 },
};

const MASS_OPTIONS = [0.6, 1.0, 1.8] as const;

function simulateSpringStepResponse(k: number, c: number, m: number) {
  const duration = 1.2;
  const steps = 240;
  const dt = duration / steps;
  let x = 0;
  let v = 0;
  let peakX = 0;
  let lastUnsettledTime = 0;
  const samples: Array<{ t: number; x: number }> = [{ t: 0, x: 0 }];

  for (let i = 1; i <= steps; i += 1) {
    const accel = (k * (1 - x) - c * v) / m;
    v += accel * dt;
    x += v * dt;
    if (x > peakX) peakX = x;
    if (Math.abs(1 - x) > 0.02 || Math.abs(v) > 0.08) {
      lastUnsettledTime = i * dt;
    }
    if (i % 3 === 0) {
      samples.push({ t: i * dt, x });
    }
  }

  const dampingRatio = c / (2 * Math.sqrt(k * m));
  const overshootPct = Math.max(0, (peakX - 1) * 100);
  const settlingMs = Math.round(lastUnsettledTime * 1000);

  return { samples, dampingRatio, overshootPct, settlingMs };
}

function srgbChannelToLinear(c255: number): number {
  const s = Math.max(0, Math.min(1, c255 / 255));
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgb: [number, number, number]): number {
  return (
    0.2126 * srgbChannelToLinear(rgb[0]) +
    0.7152 * srgbChannelToLinear(rgb[1]) +
    0.0722 * srgbChannelToLinear(rgb[2])
  );
}

function blendRgbaOverRgb(
  fg: [number, number, number],
  alpha: number,
  bg: [number, number, number],
): [number, number, number] {
  const inv = 1 - alpha;
  return [
    fg[0] * alpha + bg[0] * inv,
    fg[1] * alpha + bg[1] * inv,
    fg[2] * alpha + bg[2] * inv,
  ];
}

function contrastRatio(
  rgbA: [number, number, number],
  rgbB: [number, number, number],
): number {
  const lA = relativeLuminance(rgbA);
  const lB = relativeLuminance(rgbB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

/* ============================================================================
 * Lab 1 Component: Phuoc Spring Physics, Optical Glass & Contrast Lab
 * ========================================================================== */

const PhuocSpringGlassLab = React.memo(function PhuocSpringGlassLab({
  copy,
  isDarkTheme,
}: {
  copy: IAboutCopy['labs']['phuoc'];
  isDarkTheme: boolean;
}) {
  const [preset, setPreset] = useState<SpringPresetKey | null>('tactile');
  const [k, setK] = useState<number>(SPRING_PRESETS.tactile.k);
  const [c, setC] = useState<number>(SPRING_PRESETS.tactile.c);
  const [m, setM] = useState<number>(SPRING_PRESETS.tactile.m);
  const [maxTilt, setMaxTilt] = useState<number>(SPRING_PRESETS.tactile.tilt);
  const [blurPx, setBlurPx] = useState<number>(SPRING_PRESETS.tactile.blur);
  const [alpha, setAlpha] = useState<number>(SPRING_PRESETS.tactile.alpha);
  const [previewDark, setPreviewDark] = useState<boolean>(isDarkTheme);
  const [segIndex, setSegIndex] = useState<number>(0);
  const [toggleOn, setToggleOn] = useState<boolean>(true);
  const [pressCount, setPressCount] = useState<number>(0);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const cardRectRef = useRef<DOMRect | null>(null);
  const paramsRef = useRef({ k, c, m, maxTilt });
  paramsRef.current = { k, c, m, maxTilt };

  // Spring-integrated 3D tilt & impulse state
  const springRef = useRef({
    rx: 0,
    ry: 0,
    scale: 1,
    vrx: 0,
    vry: 0,
    vScale: 0,
    targetRx: 0,
    targetRy: 0,
    targetScale: 1,
    dragging: false,
    rafId: 0,
    lastTs: 0,
  });

  useEffect(() => {
    setPreviewDark(isDarkTheme);
  }, [isDarkTheme]);

  const wakeSpringLoop = useCallback(() => {
    const s = springRef.current;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      s.rx = s.targetRx;
      s.ry = s.targetRy;
      s.scale = s.targetScale;
      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(900px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg) scale(${s.scale.toFixed(3)})`;
      }
      return;
    }

    if (s.rafId) return;
    s.lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - s.lastTs) / 1000));
      s.lastTs = now;
      const { k: pk, c: pc, m: pm } = paramsRef.current;

      // Semi-implicit Euler integration
      const substeps = 2;
      const h = dt / substeps;
      for (let i = 0; i < substeps; i += 1) {
        const arx = (pk * (s.targetRx - s.rx) - pc * s.vrx) / pm;
        const ary = (pk * (s.targetRy - s.ry) - pc * s.vry) / pm;
        const asc = (pk * (s.targetScale - s.scale) - pc * s.vScale) / pm;
        s.vrx += arx * h;
        s.vry += ary * h;
        s.vScale += asc * h;
        s.rx += s.vrx * h;
        s.ry += s.vry * h;
        s.scale += s.vScale * h;
      }

      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(900px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg) scale(${s.scale.toFixed(3)})`;
      }

      const settled =
        Math.abs(s.targetRx - s.rx) < 0.02 &&
        Math.abs(s.targetRy - s.ry) < 0.02 &&
        Math.abs(s.targetScale - s.scale) < 0.001 &&
        Math.abs(s.vrx) < 0.05 &&
        Math.abs(s.vry) < 0.05 &&
        Math.abs(s.vScale) < 0.01;

      if (!settled && !document.hidden) {
        s.rafId = window.requestAnimationFrame(step);
      } else {
        s.rafId = 0;
      }
    };

    s.rafId = window.requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    const s = springRef.current;
    return () => {
      if (s.rafId) {
        window.cancelAnimationFrame(s.rafId);
        s.rafId = 0;
      }
    };
  }, []);

  const applyPreset = (key: SpringPresetKey) => {
    const cfg = SPRING_PRESETS[key];
    setPreset(key);
    setK(cfg.k);
    setC(cfg.c);
    setM(cfg.m);
    setMaxTilt(cfg.tilt);
    setBlurPx(cfg.blur);
    setAlpha(cfg.alpha);
    // Give card a tactile spring kick so user immediately feels the preset
    springRef.current.vScale = -1.6;
    springRef.current.vry = 55;
    wakeSpringLoop();
  };

  const triggerSpringPulse = () => {
    setPressCount((prev) => prev + 1);
    springRef.current.vScale = -2.2;
    springRef.current.vrx = -38;
    wakeSpringLoop();
  };

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const invalidate = () => {
      cardRectRef.current = null;
    };
    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(invalidate)
        : null;
    resizeObs?.observe(el);
    window.addEventListener('scroll', invalidate, { passive: true });
    window.addEventListener('resize', invalidate, { passive: true });
    return () => {
      resizeObs?.disconnect();
      window.removeEventListener('scroll', invalidate);
      window.removeEventListener('resize', invalidate);
      cardRectRef.current = null;
    };
  }, []);

  const handleCardPointerEnter = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    cardRectRef.current = event.currentTarget.getBoundingClientRect();
  };

  const handleCardPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    let rect = cardRectRef.current;
    if (!rect) {
      rect = event.currentTarget.getBoundingClientRect();
      cardRectRef.current = rect;
    }
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    springRef.current.targetRy = nx * maxTilt;
    springRef.current.targetRx = -ny * maxTilt;
    wakeSpringLoop();
  };

  const handleCardPointerLeave = () => {
    springRef.current.targetRx = 0;
    springRef.current.targetRy = 0;
    springRef.current.targetScale = 1;
    wakeSpringLoop();
  };

  const curve = useMemo(() => simulateSpringStepResponse(k, c, m), [k, c, m]);

  // SVG polyline path (width=320, height=112, x=0..1.2s, y mapped 0..1.45)
  const svgPath = useMemo(() => {
    const w = 320;
    const h = 112;
    const padL = 12;
    const padR = 12;
    const padT = 12;
    const padB = 14;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    return curve.samples
      .map((pt, idx) => {
        const px = padL + (pt.t / 1.2) * plotW;
        const clampedX = Math.max(-0.15, Math.min(1.48, pt.x));
        const py = padT + plotH * (1 - clampedX / 1.45);
        return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');
  }, [curve.samples]);

  // Target y = 1.0 reference line in SVG coordinates
  const targetLineY = 12 + (112 - 26) * (1 - 1.0 / 1.45);

  // Live WCAG 2.2 Relative Luminance & Contrast against worst-case bright/dark backdrop patch
  const wcag = useMemo(() => {
    const surfaceRgb: [number, number, number] = previewDark
      ? [17, 24, 48] // #111830
      : [255, 255, 255]; // #ffffff
    const backdropOrbRgb: [number, number, number] = previewDark
      ? [110, 74, 214] // purple accent glow behind dark glass
      : [152, 166, 204]; // mid slate pattern behind light glass
    const textRgb: [number, number, number] = previewDark
      ? [245, 245, 247] // #f5f5f7
      : [29, 29, 31]; // #1d1d1f

    const composited = blendRgbaOverRgb(surfaceRgb, alpha, backdropOrbRgb);
    const ratio = contrastRatio(textRgb, composited);
    const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Fail';
    return { ratio, grade };
  }, [alpha, previewDark]);

  const cardSurfaceCss = previewDark
    ? `rgba(17, 24, 48, ${alpha.toFixed(2)})`
    : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;

  return (
    <div className="about-lab__grid">
      {/* Left: Sliders & Presets */}
      <div className="about-lab__controls">
        <div>
          <span className="about-arch3d__block-label">{copy.presetsLabel}</span>
          <div className="about-lab__presets">
            {(
              ['tactile', 'snappy', 'elastic', 'crisp'] as SpringPresetKey[]
            ).map((key) => (
              <button
                key={key}
                type="button"
                className={cn(
                  'about-lab__preset-btn',
                  preset === key && 'is-active',
                )}
                onClick={() => applyPreset(key)}
              >
                {copy.presets[key]}
              </button>
            ))}
          </div>
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-spring-k">
            <span>{copy.stiffnessLabel}</span>
            <strong className="about-tabular">k = {k}</strong>
          </label>
          <input
            id="lab-spring-k"
            type="range"
            min={60}
            max={480}
            step={10}
            value={k}
            onChange={(e) => {
              setPreset(null);
              setK(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-spring-c">
            <span>{copy.dampingLabel}</span>
            <strong className="about-tabular">c = {c}</strong>
          </label>
          <input
            id="lab-spring-c"
            type="range"
            min={4}
            max={48}
            step={1}
            value={c}
            onChange={(e) => {
              setPreset(null);
              setC(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <span>{copy.massLabel}</span>
          <div className="about-lab__segmented" role="group">
            {MASS_OPTIONS.map((massVal) => (
              <button
                key={massVal}
                type="button"
                className={cn(
                  'about-lab__seg-btn',
                  m === massVal && 'is-active',
                )}
                onClick={() => {
                  setPreset(null);
                  setM(massVal);
                }}
              >
                {massVal.toFixed(1)} kg
              </button>
            ))}
          </div>
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-spring-tilt">
            <span>{copy.tiltLabel}</span>
            <strong className="about-tabular">{maxTilt}°</strong>
          </label>
          <input
            id="lab-spring-tilt"
            type="range"
            min={0}
            max={24}
            step={1}
            value={maxTilt}
            onChange={(e) => {
              setPreset(null);
              setMaxTilt(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-spring-blur">
            <span>{copy.blurLabel}</span>
            <strong className="about-tabular">{blurPx}px</strong>
          </label>
          <input
            id="lab-spring-blur"
            type="range"
            min={0}
            max={32}
            step={1}
            value={blurPx}
            onChange={(e) => {
              setPreset(null);
              setBlurPx(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-spring-alpha">
            <span>{copy.alphaLabel}</span>
            <strong className="about-tabular">{alpha.toFixed(2)}</strong>
          </label>
          <input
            id="lab-spring-alpha"
            type="range"
            min={0.45}
            max={0.96}
            step={0.01}
            value={alpha}
            onChange={(e) => {
              setPreset(null);
              setAlpha(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <span>{copy.surfaceToggleLabel}</span>
          <div className="about-lab__segmented" role="group">
            <button
              type="button"
              className={cn('about-lab__seg-btn', !previewDark && 'is-active')}
              onClick={() => setPreviewDark(false)}
            >
              {copy.lightSurfaceLabel}
            </button>
            <button
              type="button"
              className={cn('about-lab__seg-btn', previewDark && 'is-active')}
              onClick={() => setPreviewDark(true)}
            >
              {copy.darkSurfaceLabel}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Interactive 3D Glass Preview + Spring Curve + WCAG 2.2 Ratio */}
      <div className="about-lab__stage">
        <div
          className={cn(
            'about-lab-spring__preview-wrap',
            previewDark ? 'is-surface-dark' : 'is-surface-light',
          )}
        >
          <div
            ref={cardRef}
            className="about-lab-spring__card"
            style={{
              backgroundColor: cardSurfaceCss,
              ...(blurPx > 0
                ? {
                    backdropFilter: `blur(${blurPx}px)`,
                    WebkitBackdropFilter: `blur(${blurPx}px)`,
                  }
                : {}),
            }}
            onPointerEnter={handleCardPointerEnter}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <div className="about-lab-spring__card-head">
              <div>
                <strong>{copy.preview.cardTitle}</strong>
                <span>{copy.preview.cardMeta}</span>
              </div>
              <span className="about-tabular">#{pressCount + 1}</span>
            </div>

            <div className="about-lab-spring__card-body">
              <div className="about-lab-spring__demo-pills" role="group">
                {copy.preview.segments.map((seg, idx) => (
                  <button
                    key={seg}
                    type="button"
                    className={cn(
                      'about-lab-spring__demo-pill',
                      segIndex === idx && 'is-active',
                    )}
                    onClick={() => {
                      setSegIndex(idx);
                      springRef.current.vry = (idx - 1) * 45;
                      wakeSpringLoop();
                    }}
                  >
                    {seg}
                  </button>
                ))}
              </div>

              <div className="about-lab-spring__card-actions">
                <button
                  type="button"
                  className="about-lab-spring__demo-btn"
                  onClick={triggerSpringPulse}
                >
                  {copy.preview.buttonLabel}
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={toggleOn}
                  className={cn(
                    'about-lab-spring__demo-toggle',
                    toggleOn && 'is-on',
                  )}
                  onClick={() => {
                    setToggleOn((v) => !v);
                    springRef.current.vScale = -1.2;
                    wakeSpringLoop();
                  }}
                >
                  <span>{copy.preview.toggleLabel}</span>
                </button>
              </div>
              <p className="about-lab-spring__drag-hint">
                {copy.preview.dragHint}
              </p>
            </div>
          </div>
        </div>

        {/* Live Telemetry Metrics + WCAG 2.2 Ratio */}
        <div className="about-lab__metrics-row">
          <div className="about-lab__metric-card">
            <span className="about-lab__metric-label">
              {copy.metrics.dampingRatio}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              ζ = {curve.dampingRatio.toFixed(2)}
            </strong>
          </div>
          <div className="about-lab__metric-card">
            <span className="about-lab__metric-label">
              {copy.metrics.overshoot}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              {curve.overshootPct.toFixed(1)}%
            </strong>
          </div>
          <div className="about-lab__metric-card">
            <span className="about-lab__metric-label">
              {copy.metrics.settlingTime}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              {curve.settlingMs} ms
            </strong>
          </div>
          <div className="about-lab__metric-card about-lab-spring__wcag-bar">
            <span className="about-lab__metric-label">
              {copy.metrics.contrastRatio}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              {wcag.ratio.toFixed(2)}:1
            </strong>
            <span
              className={cn(
                'about-lab-spring__wcag-badge',
                wcag.grade === 'AAA'
                  ? 'is-aaa'
                  : wcag.grade === 'AA'
                    ? 'is-aa'
                    : 'is-fail',
              )}
            >
              WCAG {wcag.grade}
            </span>
          </div>
        </div>

        {/* Live SVG Spring Step-Response Curve x(t) over 1.2s */}
        <div className="about-lab-spring__curve-box">
          <div className="about-lab-spring__curve-head">
            <span>{copy.preview.curveTitle}</span>
            <span className="about-tabular">0.0s - 1.2s</span>
          </div>
          <svg
            viewBox="0 0 320 112"
            className="about-lab-spring__curve-svg"
            role="img"
            aria-label={copy.preview.curveTitle}
          >
            <line
              x1="12"
              y1={targetLineY.toFixed(1)}
              x2="308"
              y2={targetLineY.toFixed(1)}
              stroke="currentColor"
              strokeOpacity="0.24"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <path
              d={svgPath}
              fill="none"
              stroke="var(--lab-accent, #6941c6)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * Lab 2 Component: Nguyen Rust/Tokio Async Pipeline & Concurrency Simulator
 * ========================================================================== */

type BackpressurePolicy = 'semaphore' | 'dropTail' | 'adaptiveShed';
type TokioPresetKey = 'blogRead' | 'sseFanout' | 'chatBurst' | 'coldCache';

interface TokioPresetConfig {
  load: number;
  workers: number;
  pool: number;
  cacheHit: number;
  policy: BackpressurePolicy;
}

const TOKIO_PRESETS: Record<TokioPresetKey, TokioPresetConfig> = {
  blogRead: {
    load: 2400,
    workers: 8,
    pool: 24,
    cacheHit: 86,
    policy: 'semaphore',
  },
  sseFanout: {
    load: 6800,
    workers: 16,
    pool: 32,
    cacheHit: 74,
    policy: 'adaptiveShed',
  },
  chatBurst: {
    load: 9200,
    workers: 8,
    pool: 16,
    cacheHit: 40,
    policy: 'dropTail',
  },
  coldCache: {
    load: 4800,
    workers: 4,
    pool: 12,
    cacheHit: 8,
    policy: 'semaphore',
  },
};

const WORKER_CHOICES = [2, 4, 8, 16] as const;

interface SimPacket {
  progress: number;
  speed: number;
  lane: 'cache' | 'db' | 'shed';
  jitterY: number;
}

interface LatencyPoint {
  p50: number;
  p95: number;
  p99: number;
}

interface TokioMetricsSnapshot {
  throughput: number;
  p50: number;
  p95: number;
  p99: number;
  queueDepth: number;
  poolUtil: number;
  shedRate: number;
  burstRemaining: number;
}

function percentileFromSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * p)),
  );
  return sorted[idx];
}

const NguyenTokioLab = React.memo(function NguyenTokioLab({
  copy,
  isDarkTheme,
}: {
  copy: IAboutCopy['labs']['nguyen'];
  isDarkTheme: boolean;
}) {
  const [preset, setPreset] = useState<TokioPresetKey | null>('blogRead');
  const [load, setLoad] = useState<number>(TOKIO_PRESETS.blogRead.load);
  const [workers, setWorkers] = useState<number>(
    TOKIO_PRESETS.blogRead.workers,
  );
  const [pool, setPool] = useState<number>(TOKIO_PRESETS.blogRead.pool);
  const [cacheHit, setCacheHit] = useState<number>(
    TOKIO_PRESETS.blogRead.cacheHit,
  );
  const [policy, setPolicy] = useState<BackpressurePolicy>(
    TOKIO_PRESETS.blogRead.policy,
  );
  const [paused, setPaused] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  const [metrics, setMetrics] = useState<TokioMetricsSnapshot>({
    throughput: 2400,
    p50: 1.8,
    p95: 7.4,
    p99: 11.2,
    queueDepth: 2,
    poolUtil: 14,
    shedRate: 0,
    burstRemaining: 0,
  });
  const [history, setHistory] = useState<LatencyPoint[]>(() =>
    Array.from({ length: 32 }, () => ({ p50: 1.8, p95: 7.2, p99: 11.0 })),
  );

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepOnceRef = useRef<(() => void) | null>(null);

  const configRef = useRef({
    load,
    workers,
    pool,
    cacheHit,
    policy,
    paused,
    isDarkTheme,
    stages: copy.pipelineStages,
  });
  configRef.current = {
    load,
    workers,
    pool,
    cacheHit,
    policy,
    paused,
    isDarkTheme,
    stages: copy.pipelineStages,
  };

  // Mutable simulation core (lives outside React render loop)
  const simRef = useRef({
    queueDepth: 0,
    burstTimer: 0,
    ringBuffer: new Float32Array(256),
    ringCursor: 0,
    ringFilled: 0,
    rngSeed: 1337,
    packets: [] as SimPacket[],
    lastMetrics: {
      throughput: 2400,
      p50: 1.8,
      p95: 7.4,
      p99: 11.2,
      queueDepth: 2,
      poolUtil: 14,
      shedRate: 0,
      burstRemaining: 0,
    },
  });

  const nextRand = () => {
    const s = simRef.current;
    s.rngSeed = (s.rngSeed * 1664525 + 1013904223) >>> 0;
    return s.rngSeed / 4294967296;
  };

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    if (mq.matches) setPaused(true);
    const onChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      if (e.matches) setPaused(true);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const wrap = canvasWrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 560;
    let height = 220;
    let dpr = 1;
    let isVisible = true;
    let rafId = 0;
    let lastTs = performance.now();
    let lastUiSync = 0;

    // Seed initial packets so static reduced-motion frame looks informative immediately
    const sim = simRef.current;
    if (sim.packets.length === 0) {
      for (let i = 0; i < 38; i += 1) {
        sim.packets.push({
          progress: (i * 0.026) % 1,
          speed: 0.45 + (i % 5) * 0.06,
          lane: i % 4 === 0 ? 'db' : 'cache',
          jitterY: ((i % 7) - 3) * 3.5,
        });
      }
    }

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(240, Math.floor(rect.width));
      height = Math.max(180, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    };

    const advanceSim = (dt: number) => {
      const cfg = configRef.current;
      const s = simRef.current;

      if (s.burstTimer > 0) {
        s.burstTimer = Math.max(0, s.burstTimer - dt);
      }

      const burstMult = s.burstTimer > 0 ? 3 : 1;
      const incomingRps = cfg.load * burstMult;
      const cacheRatio = cfg.cacheHit / 100;
      const cacheRps = incomingRps * cacheRatio;
      const dbArrivalRps = incomingRps * (1 - cacheRatio);

      const workerCapRps = cfg.workers * 920;
      const pgCapRps = cfg.pool * 135;
      const dbCapacityRps = Math.max(80, Math.min(workerCapRps, pgCapRps));

      const maxQueue =
        cfg.policy === 'semaphore'
          ? 820
          : cfg.policy === 'dropTail'
            ? 160
            : 220;

      const arrivedDb = dbArrivalRps * dt;
      const servedDbCap = dbCapacityRps * dt;
      let shedCount = 0;

      // Adaptive shed trims arrivals early once queuing wait exceeds 32ms
      const estWaitMs = (s.queueDepth / dbCapacityRps) * 1000;
      let admittedDb = arrivedDb;
      if (cfg.policy === 'adaptiveShed' && estWaitMs > 32) {
        const shedFrac = Math.min(0.88, (estWaitMs - 32) / 95);
        shedCount += arrivedDb * shedFrac;
        admittedDb -= arrivedDb * shedFrac;
      }

      s.queueDepth += admittedDb;
      if (s.queueDepth > maxQueue) {
        shedCount += s.queueDepth - maxQueue;
        s.queueDepth = maxQueue;
      }

      const servedDb = Math.min(s.queueDepth, servedDbCap);
      s.queueDepth = Math.max(0, s.queueDepth - servedDb);

      const servedDbRps = servedDb / Math.max(dt, 0.001);
      const shedRps = shedCount / Math.max(dt, 0.001);
      const totalThroughput = Math.round(cacheRps + servedDbRps);
      const shedRatePct =
        incomingRps > 0 ? Math.min(100, (shedRps / incomingRps) * 100) : 0;
      const poolUtilPct = Math.min(
        100,
        ((servedDbRps + (s.queueDepth > 1 ? pgCapRps * 0.15 : 0)) / pgCapRps) *
          100,
      );

      // Push 12 realistic latency samples into the 256-sample ring buffer
      const baseQueueMs = (s.queueDepth / dbCapacityRps) * 1000;
      for (let i = 0; i < 12; i += 1) {
        const u = nextRand();
        let sampleMs: number;
        if (u < cacheRatio) {
          // Cache fast-path (0.7ms - 2.4ms)
          sampleMs = 0.7 + nextRand() * 1.7 + (cfg.load / 12000) * 0.8;
        } else {
          // Tokio worker + PG query (4.5ms - 14ms + queueing wait + lognormal tail)
          const tailSpike = nextRand() > 0.9 ? nextRand() * 18 : 0;
          sampleMs = 4.6 + nextRand() * 7.8 + baseQueueMs + tailSpike;
        }
        s.ringBuffer[s.ringCursor] = sampleMs;
        s.ringCursor = (s.ringCursor + 1) % s.ringBuffer.length;
        if (s.ringFilled < s.ringBuffer.length) s.ringFilled += 1;
      }

      const valid = Array.from(s.ringBuffer.subarray(0, s.ringFilled)).sort(
        (a, b) => a - b,
      );
      const p50 = percentileFromSorted(valid, 0.5);
      const p95 = percentileFromSorted(valid, 0.95);
      const p99 = percentileFromSorted(valid, 0.99);

      s.lastMetrics = {
        throughput: totalThroughput,
        p50: Number(p50.toFixed(1)),
        p95: Number(p95.toFixed(1)),
        p99: Number(p99.toFixed(1)),
        queueDepth: Math.round(s.queueDepth),
        poolUtil: Math.round(poolUtilPct),
        shedRate: Number(shedRatePct.toFixed(1)),
        burstRemaining: Number(s.burstTimer.toFixed(1)),
      };

      // Update visual packets
      const targetPackets = Math.min(
        78,
        Math.max(18, Math.round(incomingRps / 160)),
      );
      while (s.packets.length < targetPackets) {
        const r = nextRand();
        const lane: SimPacket['lane'] =
          r < shedRatePct / 100
            ? 'shed'
            : r < shedRatePct / 100 + cacheRatio * (1 - shedRatePct / 100)
              ? 'cache'
              : 'db';
        s.packets.push({
          progress: nextRand() * 0.12,
          speed:
            lane === 'cache'
              ? 0.68 + nextRand() * 0.25
              : 0.36 + nextRand() * 0.16,
          lane,
          jitterY: (nextRand() - 0.5) * 18,
        });
      }
      if (s.packets.length > targetPackets) {
        s.packets.length = targetPackets;
      }

      const dbSlowdown = Math.max(0.28, 1 - Math.min(0.72, baseQueueMs / 120));
      for (let i = 0; i < s.packets.length; i += 1) {
        const pk = s.packets[i];
        const mult = pk.lane === 'db' ? dbSlowdown : 1;
        pk.progress += pk.speed * mult * dt;
        if (pk.progress >= 1) {
          pk.progress = 0;
          const r = nextRand();
          pk.lane =
            r < shedRatePct / 100
              ? 'shed'
              : r < shedRatePct / 100 + cacheRatio * (1 - shedRatePct / 100)
                ? 'cache'
                : 'db';
          pk.jitterY = (nextRand() - 0.5) * 18;
        }
      }
    };

    const drawPipeline = () => {
      const cfg = configRef.current;
      const mSnap = simRef.current.lastMetrics;
      const dark = cfg.isDarkTheme;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const ink = dark ? '#f5f5f7' : '#1d1d1f';
      const inkSub = dark ? '#94a3b8' : '#515154';
      const nodeBg = dark
        ? 'rgba(23, 32, 61, 0.92)'
        : 'rgba(245, 245, 247, 0.95)';
      const border = dark
        ? 'rgba(245, 245, 247, 0.16)'
        : 'rgba(9, 13, 31, 0.14)';
      const lineCol = dark
        ? 'rgba(148, 163, 184, 0.25)'
        : 'rgba(9, 13, 31, 0.18)';
      const cacheCol = dark ? '#34d399' : '#027a48';
      const dbCol = dark ? '#38bdf8' : '#026aa2';
      const shedCol = dark ? '#f87171' : '#c01048';

      const padX = Math.max(16, width * 0.04);
      const colW = width - padX * 2;
      const xRouter = padX + colW * 0.08;
      const xCache = padX + colW * 0.45;
      const xWorkers = padX + colW * 0.42;
      const xPg = padX + colW * 0.7;
      const xEgress = padX + colW * 0.92;

      const yMid = height * 0.52;
      const yTop = height * 0.24;
      const yBot = height * 0.74;

      // Connector paths
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2;

      // Router -> Cache -> Egress
      ctx.beginPath();
      ctx.moveTo(xRouter, yMid);
      ctx.quadraticCurveTo(xRouter + colW * 0.14, yTop, xCache, yTop);
      ctx.quadraticCurveTo(xEgress - colW * 0.14, yTop, xEgress, yMid);
      ctx.stroke();

      // Router -> Workers -> PG -> Egress
      ctx.beginPath();
      ctx.moveTo(xRouter, yMid);
      ctx.quadraticCurveTo(xRouter + colW * 0.12, yBot, xWorkers, yBot);
      ctx.lineTo(xPg, yBot);
      ctx.quadraticCurveTo(xEgress - colW * 0.08, yBot, xEgress, yMid);
      ctx.stroke();

      // Draw animated packets along curves
      const packets = simRef.current.packets;
      for (let i = 0; i < packets.length; i += 1) {
        const pk = packets[i];
        const t = pk.progress;
        let px = xRouter;
        let py = yMid;
        let col = dbCol;

        if (pk.lane === 'cache') {
          col = cacheCol;
          px = xRouter + (xEgress - xRouter) * t;
          const arch = Math.sin(t * Math.PI);
          py = yMid - (yMid - yTop) * arch + pk.jitterY * 0.35;
        } else if (pk.lane === 'shed') {
          col = shedCol;
          const st = Math.min(1, t * 2.2);
          px = xRouter + (xWorkers - xRouter) * st * 0.7;
          py = yMid + st * (height - yMid - 14);
        } else {
          col = dbCol;
          px = xRouter + (xEgress - xRouter) * t;
          const arch = Math.sin(t * Math.PI);
          py =
            yMid + (yBot - yMid) * Math.min(1, arch * 1.25) + pk.jitterY * 0.35;
        }

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, pk.lane === 'shed' ? 3.2 : 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw stage boxes
      const boxW = Math.min(110, Math.max(70, colW * 0.18));
      const boxH = 44;
      const drawStageBox = (
        cx: number,
        cy: number,
        title: string,
        sub: string,
        accent: string,
        fillPct?: number,
      ) => {
        const bx = cx - boxW * 0.5;
        const by = cy - boxH * 0.5;
        ctx.fillStyle = nodeBg;
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(bx, by, boxW, boxH, 10);
        } else {
          ctx.rect(bx, by, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();

        // Top accent bar
        ctx.fillStyle = accent;
        ctx.fillRect(bx + 8, by + 2, boxW - 16, 2.5);

        // Optional utilization bar
        if (typeof fillPct === 'number') {
          const barW = (boxW - 16) * Math.max(0, Math.min(1, fillPct / 100));
          ctx.fillStyle = fillPct > 85 ? shedCol : accent;
          ctx.globalAlpha = 0.25;
          ctx.fillRect(bx + 8, by + boxH - 8, barW, 4);
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = ink;
        ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, cx, cy - 6);

        ctx.fillStyle = inkSub;
        ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(sub, cx, cy + 9);
      };

      drawStageBox(
        xRouter,
        yMid,
        cfg.stages.router,
        `${Math.round(cfg.load * (mSnap.burstRemaining > 0 ? 3 : 1))}/s`,
        dbCol,
      );
      drawStageBox(
        xCache,
        yTop,
        cfg.stages.cache,
        `${cfg.cacheHit}% hit`,
        cacheCol,
        cfg.cacheHit,
      );
      drawStageBox(
        xWorkers,
        yBot,
        cfg.stages.workers,
        `${cfg.workers}x Tokio`,
        dbCol,
        Math.min(100, (mSnap.queueDepth / 180) * 100),
      );
      drawStageBox(
        xPg,
        yBot,
        cfg.stages.pgPool,
        `${cfg.pool} conns (${mSnap.poolUtil}%)`,
        mSnap.poolUtil > 88 ? shedCol : dbCol,
        mSnap.poolUtil,
      );
      drawStageBox(
        xEgress,
        yMid,
        cfg.stages.egress,
        mSnap.shedRate > 0 ? `${mSnap.shedRate}% 503` : '200 OK',
        mSnap.shedRate > 1 ? shedCol : cacheCol,
      );
    };

    const syncUiState = () => {
      const mSnap = { ...simRef.current.lastMetrics };
      setMetrics(mSnap);
      setHistory((prev) => [
        ...prev.slice(-39),
        { p50: mSnap.p50, p95: mSnap.p95, p99: mSnap.p99 },
      ]);
    };

    stepOnceRef.current = () => {
      advanceSim(0.08);
      drawPipeline();
      syncUiState();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      if (!configRef.current.paused) {
        advanceSim(dt);
      }
      drawPipeline();

      if (now - lastUiSync >= 400 && !configRef.current.paused) {
        lastUiSync = now;
        syncUiState();
      }

      if (isVisible && !document.hidden && !configRef.current.paused) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (configRef.current.paused) {
        drawPipeline();
        return;
      }
      if (!rafId && isVisible && !document.hidden) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    resize();
    advanceSim(0.05);
    drawPipeline();
    syncUiState();
    startLoop();

    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            drawPipeline();
          })
        : null;
    resizeObs?.observe(wrap);

    const interObs =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
              if (isVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0.02 },
          )
        : null;
    interObs?.observe(wrap);

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stepOnceRef.current = null;
      stopLoop();
      resizeObs?.disconnect();
      interObs?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [paused, isDarkTheme]);

  useEffect(() => {
    if (paused) {
      stepOnceRef.current?.();
    }
  }, [load, workers, pool, cacheHit, policy, paused]);

  const applyPreset = (key: TokioPresetKey) => {
    const cfg = TOKIO_PRESETS[key];
    setPreset(key);
    setLoad(cfg.load);
    setWorkers(cfg.workers);
    setPool(cfg.pool);
    setCacheHit(cfg.cacheHit);
    setPolicy(cfg.policy);
    if (paused) {
      window.setTimeout(() => stepOnceRef.current?.(), 0);
    }
  };

  const triggerBurst = () => {
    simRef.current.burstTimer = 2.6;
    if (paused) {
      stepOnceRef.current?.();
    }
  };

  const handleReset = () => {
    simRef.current.queueDepth = 0;
    simRef.current.burstTimer = 0;
    simRef.current.ringFilled = 0;
    simRef.current.ringCursor = 0;
    applyPreset('blogRead');
  };

  // Build rolling p50/p95/p99 SVG paths
  const chartData = useMemo(() => {
    const maxLat = Math.max(25, ...history.map((pt) => pt.p99));
    const w = 340;
    const h = 96;
    const padX = 10;
    const padY = 10;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;

    const toPath = (selector: (pt: LatencyPoint) => number) =>
      history
        .map((pt, idx) => {
          const x = padX + (idx / Math.max(1, history.length - 1)) * plotW;
          const y = padY + plotH * (1 - Math.min(1, selector(pt) / maxLat));
          return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    return {
      maxLat: Math.round(maxLat),
      p50Path: toPath((pt) => pt.p50),
      p95Path: toPath((pt) => pt.p95),
      p99Path: toPath((pt) => pt.p99),
    };
  }, [history]);

  return (
    <div className="about-lab__grid">
      {/* Left Controls */}
      <div className="about-lab__controls">
        <div>
          <span className="about-arch3d__block-label">{copy.presetsLabel}</span>
          <div className="about-lab__presets">
            {(
              [
                'blogRead',
                'sseFanout',
                'chatBurst',
                'coldCache',
              ] as TokioPresetKey[]
            ).map((key) => (
              <button
                key={key}
                type="button"
                className={cn(
                  'about-lab__preset-btn',
                  preset === key && 'is-active',
                )}
                onClick={() => applyPreset(key)}
              >
                {copy.presets[key]}
              </button>
            ))}
          </div>
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-tokio-load">
            <span>{copy.loadLabel}</span>
            <strong className="about-tabular">
              {load.toLocaleString('en-US')} req/s
            </strong>
          </label>
          <input
            id="lab-tokio-load"
            type="range"
            min={100}
            max={12000}
            step={100}
            value={load}
            onChange={(e) => {
              setPreset(null);
              setLoad(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <span>{copy.workersLabel}</span>
          <div className="about-lab__segmented" role="group">
            {WORKER_CHOICES.map((wVal) => (
              <button
                key={wVal}
                type="button"
                className={cn(
                  'about-lab__seg-btn',
                  workers === wVal && 'is-active',
                )}
                onClick={() => {
                  setPreset(null);
                  setWorkers(wVal);
                }}
              >
                {wVal}
              </button>
            ))}
          </div>
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-tokio-pool">
            <span>{copy.poolLabel}</span>
            <strong className="about-tabular">{pool} conns</strong>
          </label>
          <input
            id="lab-tokio-pool"
            type="range"
            min={4}
            max={64}
            step={4}
            value={pool}
            onChange={(e) => {
              setPreset(null);
              setPool(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <label htmlFor="lab-tokio-cache">
            <span>{copy.cacheHitLabel}</span>
            <strong className="about-tabular">{cacheHit}%</strong>
          </label>
          <input
            id="lab-tokio-cache"
            type="range"
            min={0}
            max={98}
            step={2}
            value={cacheHit}
            onChange={(e) => {
              setPreset(null);
              setCacheHit(Number(e.target.value));
            }}
            className="about-lab__slider"
          />
        </div>

        <div className="about-lab__control-row">
          <span>{copy.policyLabel}</span>
          <div className="about-lab__segmented" role="group">
            {(
              ['semaphore', 'dropTail', 'adaptiveShed'] as BackpressurePolicy[]
            ).map((pol) => (
              <button
                key={pol}
                type="button"
                className={cn(
                  'about-lab__seg-btn',
                  policy === pol && 'is-active',
                )}
                onClick={() => {
                  setPreset(null);
                  setPolicy(pol);
                }}
              >
                {copy.policies[pol]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Stage: Live Pipeline Canvas + Latency Percentiles Chart */}
      <div className="about-lab__stage">
        <div className="about-lab-tokio__toolbar">
          <button
            type="button"
            className={cn(
              'about-lab__action-btn is-primary',
              metrics.burstRemaining > 0 && 'is-active',
            )}
            onClick={triggerBurst}
          >
            <Zap size={14} aria-hidden="true" />
            <span>
              {copy.burstButtonLabel}
              {metrics.burstRemaining > 0
                ? ` (${metrics.burstRemaining.toFixed(1)}s)`
                : ''}
            </span>
          </button>

          <button
            type="button"
            className="about-lab__action-btn"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? (
              <Play size={14} aria-hidden="true" />
            ) : (
              <Pause size={14} aria-hidden="true" />
            )}
            <span>{paused ? copy.resumeLabel : copy.pauseLabel}</span>
          </button>

          {(paused || reducedMotion) && (
            <button
              type="button"
              className="about-lab__action-btn"
              onClick={() => stepOnceRef.current?.()}
            >
              <StepForward size={14} aria-hidden="true" />
              <span>Step</span>
            </button>
          )}

          <button
            type="button"
            className="about-lab__action-btn"
            onClick={handleReset}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>{copy.resetButtonLabel}</span>
          </button>
        </div>

        <div ref={canvasWrapRef} className="about-lab-tokio__canvas-wrap">
          <canvas
            ref={canvasRef}
            className="about-lab-tokio__canvas"
            role="img"
            aria-label={copy.title}
          />
        </div>

        {/* Real Ring-Buffer Metrics */}
        <div className="about-lab__metrics-row">
          <div className="about-lab__metric-card">
            <span className="about-lab__metric-label">
              {copy.metrics.throughput}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              {metrics.throughput.toLocaleString('en-US')} /s
            </strong>
          </div>
          <div className="about-lab__metric-card">
            <span className="about-lab__metric-label">
              {copy.metrics.p50} / {copy.metrics.p95} / {copy.metrics.p99}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              {metrics.p50} / {metrics.p95} / {metrics.p99} ms
            </strong>
          </div>
          <div className="about-lab__metric-card">
            <span className="about-lab__metric-label">
              {copy.metrics.queueDepth} / {copy.metrics.poolUtil}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              {metrics.queueDepth} · {metrics.poolUtil}%
            </strong>
          </div>
          <div className="about-lab__metric-card">
            <span className="about-lab__metric-label">
              {copy.metrics.shedRate}
            </span>
            <strong className="about-lab__metric-value about-tabular">
              {metrics.shedRate}%
            </strong>
          </div>
        </div>

        {/* Rolling 10Hz Latency Chart */}
        <div className="about-lab-tokio__chart-wrap">
          <div className="about-lab-tokio__legend">
            <span>
              <i style={{ background: '#34d399' }} /> {copy.metrics.p50}
            </span>
            <span>
              <i style={{ background: '#38bdf8' }} /> {copy.metrics.p95}
            </span>
            <span>
              <i style={{ background: '#f59e0b' }} /> {copy.metrics.p99}
            </span>
            <span className="about-tabular">max {chartData.maxLat}ms</span>
          </div>
          <svg
            viewBox="0 0 340 96"
            className="about-lab-tokio__chart-svg"
            role="img"
            aria-label="Rolling latency p50 p95 p99"
          >
            <path
              d={chartData.p99Path}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="1.8"
            />
            <path
              d={chartData.p95Path}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.8"
            />
            <path
              d={chartData.p50Path}
              fill="none"
              stroke="#34d399"
              strokeWidth="2.1"
            />
          </svg>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * Lab 3 Component: Hieu Code & Cafe Live Stack Inspector & Health Probe
 * ========================================================================== */

type ProbeStatus = 'idle' | 'checking' | 'healthy' | 'degraded' | 'offline';
type FlowKey = keyof IAboutCopy['labs']['hieu']['flows'];

interface EndpointProbeState {
  status: ProbeStatus;
  httpStatus: number | null;
  rttMs: number | null;
  historyMs: number[];
  uptimeSec: number | null;
  body: Record<string, unknown> | null;
  errorNote: string | null;
}

const INITIAL_PROBE: EndpointProbeState = {
  status: 'idle',
  httpStatus: null,
  rttMs: null,
  historyMs: [],
  uptimeSec: null,
  body: null,
  errorNote: null,
};

function sanitizePublicPayload(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const allowedKeys = ['status', 'uptime', 'name', 'timestamp', 'error'];
  const clean: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    const val = (raw as Record<string, unknown>)[key];
    if (
      typeof val === 'string' ||
      typeof val === 'number' ||
      typeof val === 'boolean'
    ) {
      clean[key] = val;
    }
  }
  return clean;
}

function formatDurationSec(secs: number | null): string {
  if (secs === null || !Number.isFinite(secs)) return '-';
  const whole = Math.max(0, Math.floor(secs));
  const days = Math.floor(whole / 86400);
  const hours = Math.floor((whole % 86400) / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const rem = whole % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m ${rem}s`;
  return `${mins}m ${rem}s`;
}

function summarizeRtt(list: number[]): string {
  if (list.length === 0) return '-';
  const sorted = [...list].sort((a, b) => a - b);
  const min = sorted[0];
  const p50 = sorted[Math.floor((sorted.length - 1) * 0.5)];
  const max = sorted[sorted.length - 1];
  return `${Math.round(min)} / ${Math.round(p50)} / ${Math.round(max)} ms`;
}

function renderSparklinePath(list: number[]): string {
  if (list.length === 0) return '';
  const maxVal = Math.max(20, ...list);
  const w = 136;
  const h = 30;
  return list
    .map((val, idx) => {
      const x = list.length === 1 ? w : (idx / (list.length - 1)) * (w - 6) + 3;
      const y = h - 4 - (Math.min(val, maxVal) / maxVal) * (h - 8);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

const HieuLiveStackProbeLab = React.memo(function HieuLiveStackProbeLab({
  copy,
  teamCv,
}: {
  copy: IAboutCopy['labs']['hieu'];
  teamCv: IAboutTeamPayload;
}) {
  const probeRootRef = useRef<HTMLDivElement | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const [webProbe, setWebProbe] = useState<EndpointProbeState>(INITIAL_PROBE);
  const [apiProbe, setApiProbe] = useState<EndpointProbeState>(INITIAL_PROBE);
  const [isProbing, setIsProbing] = useState(false);
  const [autoPoll, setAutoPoll] = useState(false);
  const [activeFlow, setActiveFlow] = useState<FlowKey>('ssrBlog');
  const [activeHop, setActiveHop] = useState<number>(0);
  const [showPayload, setShowPayload] = useState(false);
  const [lastProbeTime, setLastProbeTime] = useState<string | null>(null);

  const probeEndpoint = useCallback(
    async (
      url: string | null,
      prevHistory: number[],
    ): Promise<EndpointProbeState> => {
      if (!url) {
        return {
          status: 'offline',
          httpStatus: null,
          rttMs: null,
          historyMs: prevHistory,
          uptimeSec: null,
          body: null,
          errorNote: 'API URL not configured',
        };
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 5500);
      const t0 = performance.now();

      try {
        const res = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        const rttMs = Math.max(1, Math.round(performance.now() - t0));
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = sanitizePublicPayload(await res.json());
        } catch {
          parsed = null;
        }

        const nextHist = [...prevHistory.slice(-15), rttMs];
        const uptimeSec =
          parsed && typeof parsed.uptime === 'number' ? parsed.uptime : null;
        const ok = res.ok && parsed?.status !== 'unhealthy';

        return {
          status: ok ? 'healthy' : 'degraded',
          httpStatus: res.status,
          rttMs,
          historyMs: nextHist,
          uptimeSec,
          body: parsed,
          errorNote: ok ? null : `HTTP ${res.status}`,
        };
      } catch {
        return {
          status: 'offline',
          httpStatus: null,
          rttMs: null,
          historyMs: prevHistory,
          uptimeSec: null,
          body: null,
          errorNote: 'Network unreachable or CORS blocked',
        };
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [],
  );

  const webHistRef = useRef<number[]>([]);
  const apiHistRef = useRef<number[]>([]);
  webHistRef.current = webProbe.historyMs;
  apiHistRef.current = apiProbe.historyMs;

  const runLivePing = useCallback(async () => {
    setIsProbing(true);
    setWebProbe((prev) => ({ ...prev, status: 'checking' }));
    setApiProbe((prev) => ({ ...prev, status: 'checking' }));

    const apiBase = getRuntimeApiUrl();
    const apiHealthUrl = apiBase ? `${apiBase}/health` : null;

    const [nextWeb, nextApi] = await Promise.all([
      probeEndpoint('/api/health', webHistRef.current),
      probeEndpoint(apiHealthUrl, apiHistRef.current),
    ]);

    setWebProbe(nextWeb);
    setApiProbe(nextApi);
    setLastProbeTime(new Date().toLocaleTimeString());
    setIsProbing(false);
  }, [probeEndpoint]);

  useEffect(() => {
    const root = probeRootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.02 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!autoPoll) return;
    if (!document.hidden && isVisibleRef.current) {
      void runLivePing();
    }
    const timer = window.setInterval(() => {
      if (!document.hidden && isVisibleRef.current) {
        void runLivePing();
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoPoll, runLivePing]);

  const flowDef = copy.flows[activeFlow];
  const apiOriginDisplay = useMemo(() => {
    const raw = getRuntimeApiUrl();
    if (!raw) return 'Unconfigured';
    try {
      const u = new URL(raw);
      return `${u.origin}/health`;
    } catch {
      return '/health';
    }
  }, []);

  const sanitizedSnapshot = useMemo(() => {
    const appUrl = getRuntimeAppUrl();
    let appHost = 'window.location.origin';
    if (appUrl) {
      try {
        appHost = new URL(appUrl).host;
      } catch {
        appHost = 'configured';
      }
    }
    return JSON.stringify(
      {
        checkedAt: lastProbeTime,
        runtime: {
          appHost,
          apiEndpoint: apiOriginDisplay,
          hydratedPublicCvs: [
            teamCv.phuoc.hasPublicCv ? teamCv.phuoc.username : null,
            teamCv.nguyen.hasPublicCv ? teamCv.nguyen.username : null,
            teamCv.hieu.hasPublicCv ? teamCv.hieu.username : null,
          ].filter(Boolean),
        },
        nextWebHealth: {
          status: webProbe.status,
          httpStatus: webProbe.httpStatus,
          rttMs: webProbe.rttMs,
          payload: webProbe.body,
        },
        rustAxumHealth: {
          status: apiProbe.status,
          httpStatus: apiProbe.httpStatus,
          rttMs: apiProbe.rttMs,
          uptimeSec: apiProbe.uptimeSec,
          payload: apiProbe.body,
        },
      },
      null,
      2,
    );
  }, [apiOriginDisplay, apiProbe, lastProbeTime, teamCv, webProbe]);

  const statusClass = (st: ProbeStatus) =>
    st === 'healthy'
      ? 'is-ok'
      : st === 'degraded'
        ? 'is-degraded'
        : st === 'offline'
          ? 'is-offline'
          : 'is-idle';

  return (
    <div ref={probeRootRef} className="about-lab-probe">
      {/* Live Probe Toolbar */}
      <div className="about-lab-probe__toolbar">
        <button
          type="button"
          className="about-lab__action-btn is-primary"
          disabled={isProbing}
          onClick={() => void runLivePing()}
        >
          <RefreshCw
            size={14}
            className={isProbing ? 'animate-spin' : undefined}
            aria-hidden="true"
          />
          <span>{isProbing ? copy.pingingLabel : copy.pingButtonLabel}</span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={autoPoll}
          className={cn('about-lab__action-btn', autoPoll && 'is-active')}
          onClick={() => setAutoPoll((v) => !v)}
        >
          <Activity size={14} aria-hidden="true" />
          <span>{copy.autoPollLabel}</span>
        </button>

        <button
          type="button"
          className={cn('about-lab__action-btn', showPayload && 'is-active')}
          onClick={() => setShowPayload((v) => !v)}
        >
          <Code2 size={14} aria-hidden="true" />
          <span>{copy.metrics.payloadToggle}</span>
        </button>

        {lastProbeTime && (
          <span className="about-lab-probe__timestamp about-tabular">
            {lastProbeTime}
          </span>
        )}
      </div>

      {/* Real Health Probe Cards */}
      <div className="about-lab-probe__endpoints">
        {/* Card 1: TanStack Start Web Health */}
        <div
          className={cn('about-lab-probe__card', statusClass(webProbe.status))}
        >
          <div className="about-lab-probe__card-head">
            <div>
              <span
                className="about-lab-probe__status-dot"
                aria-hidden="true"
              />
              <strong>{copy.endpoints.webHealthLabel}</strong>
            </div>
            <span className="about-lab-probe__status-label">
              {copy.statusLabels[webProbe.status]}
            </span>
          </div>
          <code className="about-lab-probe__url">GET /api/health</code>

          <div className="about-lab-probe__stats">
            <div>
              <span>{copy.metrics.rtt}</span>
              <strong className="about-tabular">
                {webProbe.rttMs !== null ? `${webProbe.rttMs} ms` : '-'}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.httpStatus}</span>
              <strong className="about-tabular">
                {webProbe.httpStatus ?? '-'}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.minP50Max}</span>
              <strong className="about-tabular">
                {summarizeRtt(webProbe.historyMs)}
              </strong>
            </div>
          </div>

          {webProbe.historyMs.length > 0 ? (
            <svg
              viewBox="0 0 136 30"
              className="about-lab-probe__sparkline"
              aria-hidden="true"
            >
              <path
                d={renderSparklinePath(webProbe.historyMs)}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <p className="about-lab-probe__empty">
              {copy.metrics.emptyProbeHint}
            </p>
          )}
        </div>

        {/* Card 2: Rust Axum Backend Health */}
        <div
          className={cn('about-lab-probe__card', statusClass(apiProbe.status))}
        >
          <div className="about-lab-probe__card-head">
            <div>
              <span
                className="about-lab-probe__status-dot"
                aria-hidden="true"
              />
              <strong>{copy.endpoints.apiHealthLabel}</strong>
            </div>
            <span className="about-lab-probe__status-label">
              {copy.statusLabels[apiProbe.status]}
            </span>
          </div>
          <code className="about-lab-probe__url">GET {apiOriginDisplay}</code>

          <div className="about-lab-probe__stats">
            <div>
              <span>{copy.metrics.rtt}</span>
              <strong className="about-tabular">
                {apiProbe.rttMs !== null ? `${apiProbe.rttMs} ms` : '-'}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.httpStatus}</span>
              <strong className="about-tabular">
                {apiProbe.httpStatus ?? (apiProbe.errorNote ? 'ERR' : '-')}
              </strong>
            </div>
            <div>
              <span>{copy.metrics.uptime}</span>
              <strong className="about-tabular">
                {formatDurationSec(apiProbe.uptimeSec)}
              </strong>
            </div>
          </div>

          {apiProbe.historyMs.length > 0 ? (
            <svg
              viewBox="0 0 136 30"
              className="about-lab-probe__sparkline"
              aria-hidden="true"
            >
              <path
                d={renderSparklinePath(apiProbe.historyMs)}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <p className="about-lab-probe__empty">
              {apiProbe.errorNote || copy.metrics.emptyProbeHint}
            </p>
          )}
        </div>
      </div>

      {/* Interactive Request Flow Tracer */}
      <div className="about-lab-probe__tracer">
        <span className="about-arch3d__block-label">{copy.flowsLabel}</span>
        <div className="about-lab-probe__flow-tabs" role="tablist">
          {(
            ['ssrBlog', 'sseMessenger', 'oidcPkce', 'lynxAndroid'] as FlowKey[]
          ).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeFlow === key}
              className={cn(
                'about-lab-probe__flow-btn',
                activeFlow === key && 'is-active',
              )}
              onClick={() => {
                setActiveFlow(key);
                setActiveHop(0);
              }}
            >
              {copy.flows[key].label}
            </button>
          ))}
        </div>

        <p className="about-lab-probe__flow-summary">{flowDef.summary}</p>

        <div className="about-lab-probe__hops">
          {flowDef.hops.map((hop, idx) => (
            <React.Fragment key={hop}>
              <button
                type="button"
                className={cn(
                  'about-lab-probe__hop',
                  activeHop === idx && 'is-active',
                )}
                onClick={() => setActiveHop(idx)}
              >
                <span className="about-tabular">0{idx + 1}</span>
                <span>{hop}</span>
              </button>
              {idx < flowDef.hops.length - 1 && (
                <ChevronRight
                  size={15}
                  className="about-lab-probe__hop-arrow"
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Sanitized Runtime & Health JSON Inspector */}
      {showPayload && (
        <pre className="about-lab-probe__json">{sanitizedSnapshot}</pre>
      )}
    </div>
  );
});

/* ============================================================================
 * Main Equal 3-Tab Engineering Playground Container
 * ========================================================================== */

const TechLabs = React.memo(function TechLabs({
  activeLab,
  onSelectLab,
  members,
  teamCv,
  copy,
}: ITechLabsProps) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () =>
      setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => obs.disconnect();
  }, []);

  const activeMember = useMemo(
    () => members.find((m) => m.key === activeLab) ?? members[0],
    [members, activeLab],
  );

  const activeAccent = activeMember
    ? isDark
      ? activeMember.accentHexDark
      : activeMember.accentHexLight
    : '#6941c6';

  return (
    <div
      className="about-labs"
      style={{ '--lab-accent': activeAccent } as React.CSSProperties}
    >
      {/* Strictly Equal 3-Member Tab Switcher */}
      <div className="about-labs__tabs" role="tablist" aria-label={copy.title}>
        {members.map((member) => {
          const isActive = member.key === activeLab;
          const accent = isDark ? member.accentHexDark : member.accentHexLight;
          return (
            <button
              key={member.key}
              type="button"
              role="tab"
              id={`about-lab-tab-${member.key}`}
              aria-selected={isActive}
              aria-controls={`about-lab-panel-${member.key}`}
              style={{ '--lab-accent': accent } as React.CSSProperties}
              className={cn('about-labs__tab', isActive && 'is-active')}
              onClick={() => onSelectLab(member.key)}
            >
              <span className="about-labs__tab-dot" aria-hidden="true" />
              <span className="about-labs__tab-meta">
                <span className="about-labs__tab-owner">
                  {member.shortName} · {member.roleBadge}
                </span>
                <span className="about-labs__tab-title">
                  {copy.tabLabels[member.key]}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Engineering Lab Panel */}
      <div
        id={`about-lab-panel-${activeLab}`}
        role="tabpanel"
        aria-labelledby={`about-lab-tab-${activeLab}`}
        className="about-labs__panel"
      >
        <div className="about-labs__panel-head">
          <h3>{copy[activeLab].title}</h3>
          <p>{copy[activeLab].subtitle}</p>
        </div>

        {activeLab === 'phuoc' && (
          <PhuocSpringGlassLab copy={copy.phuoc} isDarkTheme={isDark} />
        )}
        {activeLab === 'nguyen' && (
          <NguyenTokioLab copy={copy.nguyen} isDarkTheme={isDark} />
        )}
        {activeLab === 'hieu' && (
          <HieuLiveStackProbeLab copy={copy.hieu} teamCv={teamCv} />
        )}
      </div>
    </div>
  );
});

export default TechLabs;
