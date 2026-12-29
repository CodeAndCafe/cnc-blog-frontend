'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { IAboutCopy } from '@/lib/about/team-data';
import { cn } from '@/lib/utils';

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

export const PhuocSpringGlassLab = React.memo(function PhuocSpringGlassLab({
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
