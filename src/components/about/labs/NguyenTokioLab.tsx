'use client';

import { Pause, Play, RotateCcw, StepForward, Zap } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { IAboutCopy } from '@/lib/about/team-data';
import { cn } from '@/lib/utils';

import {
  advanceTokioSim,
  type BackpressurePolicy,
  buildLatencyChartPaths,
  createInitialTokioSimState,
  drawTokioPipeline,
  type LatencyPoint,
  seedInitialPackets,
  TOKIO_PRESETS,
  type TokioMetricsSnapshot,
  type TokioPresetKey,
  type TokioSimConfig,
  WORKER_CHOICES,
} from './tokio-sim';

/* ============================================================================
 * Lab 2 Component: Nguyen Go/Valkey Async Pipeline & Concurrency Simulator
 * ========================================================================== */

export const NguyenTokioLab = React.memo(function NguyenTokioLab({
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

  const configRef = useRef<TokioSimConfig>({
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
  const simRef = useRef(createInitialTokioSimState());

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
    seedInitialPackets(simRef.current);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(240, Math.floor(rect.width));
      height = Math.max(180, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    };

    const drawPipeline = () => {
      drawTokioPipeline(
        ctx,
        simRef.current,
        configRef.current,
        width,
        height,
        dpr,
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
      advanceTokioSim(simRef.current, configRef.current, 0.08);
      drawPipeline();
      syncUiState();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      if (!configRef.current.paused) {
        advanceTokioSim(simRef.current, configRef.current, dt);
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
    advanceTokioSim(simRef.current, configRef.current, 0.05);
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
  const chartData = useMemo(() => buildLatencyChartPaths(history), [history]);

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
