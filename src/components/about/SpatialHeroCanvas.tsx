'use client';

import { Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { createCanvas2DHeroFallback } from '@/lib/about/canvas2d-hero-fallback';
import type {
  AboutLocale,
  ITeamMemberProfile,
  TeamMemberKey,
} from '@/lib/about/team-data';
import {
  createWebGL2HeroEngine,
  HERO_ENGINEERS,
  type HeroNodeId,
  type HeroRenderMode,
  type IHeroEngine,
  startHeroPrograms,
  whenProgramsReady,
} from '@/lib/about/webgl2-hero-engine';
import { cn } from '@/lib/utils';

import { HERO_UI_COPY } from './hero-ui-copy';
import { createFrameBudget } from './scroll-activity';

export type { HeroRenderMode };

export interface ISpatialHeroCanvasProps {
  locale: AboutLocale;
  scrollProgressRef: React.MutableRefObject<number>;
  selectedMember: TeamMemberKey | null;
  onSelectMember?: (key: TeamMemberKey) => void;
  onJumpToLab?: (key: TeamMemberKey) => void;
  onJumpToArchitecture?: () => void;
  members: ITeamMemberProfile[];
}

const RENDER_MODES: HeroRenderMode[] = ['solid', 'wireframe', 'points'];

const SpatialHeroCanvas = React.memo(function SpatialHeroCanvas({
  locale,
  scrollProgressRef,
  selectedMember,
  onSelectMember,
  onJumpToLab,
  onJumpToArchitecture,
  members,
}: ISpatialHeroCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRectRef = useRef<DOMRect | null>(null);
  const lastCursorRef = useRef<string>('grab');
  const engineRef = useRef<IHeroEngine | null>(null);
  const renderOnceRef = useRef<(() => void) | null>(null);

  const [renderMode, setRenderMode] = useState<HeroRenderMode>('solid');
  const [canvasBackend, setCanvasBackend] = useState<'webgl2' | '2d'>('webgl2');
  const [isDragging, setIsDragging] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const renderModeRef = useRef<HeroRenderMode>(renderMode);
  const selectedMemberRef = useRef<TeamMemberKey | null>(selectedMember);
  renderModeRef.current = renderMode;
  selectedMemberRef.current = selectedMember;

  // Direct DOM refs for projected anchors & 4Hz telemetry (ZERO React setState in rAF)
  const anchorElRefs = useRef<Record<HeroNodeId, HTMLButtonElement | null>>({
    core: null,
    phuoc: null,
    nguyen: null,
    hieu: null,
  });

  const telemetryRefs = useRef<{
    renderer: HTMLSpanElement | null;
    fps: HTMLSpanElement | null;
    frameMs: HTMLSpanElement | null;
    verts: HTMLSpanElement | null;
    tris: HTMLSpanElement | null;
    draws: HTMLSpanElement | null;
    dpr: HTMLSpanElement | null;
    angles: HTMLSpanElement | null;
  }>({
    renderer: null,
    fps: null,
    frameMs: null,
    verts: null,
    tris: null,
    draws: null,
    dpr: null,
    angles: null,
  });

  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: number;
    isTouch: boolean;
    captured: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: 0,
    isTouch: false,
    captured: false,
  });

  const onSelectMemberRef = useRef(onSelectMember);
  const onJumpToArchitectureRef = useRef(onJumpToArchitecture);
  onSelectMemberRef.current = onSelectMember;
  onJumpToArchitectureRef.current = onJumpToArchitecture;

  const ui = HERO_UI_COPY[locale] ?? HERO_UI_COPY.vi;

  const memberMap = useMemo(() => {
    const map = {} as Record<TeamMemberKey, ITeamMemberProfile | undefined>;
    for (const m of members) {
      map[m.key] = m;
    }
    return map;
  }, [members]);

  const activeMemberProfile = selectedMember ? memberMap[selectedMember] : null;

  const telemetryDirtyRef = useRef(false);

  // Keep engine synced with React state changes
  useEffect(() => {
    engineRef.current?.setMode(renderMode);
    telemetryDirtyRef.current = true;
    renderOnceRef.current?.();
  }, [renderMode]);

  useEffect(() => {
    engineRef.current?.setSelectedNode(selectedMember);
    renderOnceRef.current?.();
  }, [selectedMember]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let currentDark = document.documentElement.classList.contains('dark');
    if (currentDark) {
      React.startTransition(() => setIsDark(true));
    }

    let reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const initialRect = container.getBoundingClientRect();
    let isVisible =
      initialRect.bottom > 0 && initialRect.top < (window.innerHeight || 900);
    let disposed = false;
    let bootRafId = 0;
    let bootTimerId: number | null = null;
    let firstDrawRafId = 0;
    let cancelProgramWait: (() => void) | null = null;
    let frameTimerId: number | null = null;
    let scrollResumeTimerId: number | null = null;
    let rafId = 0;
    let lastTs = performance.now();
    let lastAnchorSyncTs = 0;
    let lastTelemetryTs = 0;
    const frameBudget = createFrameBudget();
    let currentWidth = 1;
    let currentHeight = 1;
    const isLowPowerHardware =
      typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4;

    const mountEngine = (created: IHeroEngine | null): IHeroEngine | null => {
      engineRef.current?.dispose();
      if (created) {
        created.setMode(renderModeRef.current);
        created.setSelectedNode(selectedMemberRef.current);
        created.setScrollProgress(scrollProgressRef.current);
      }
      engineRef.current = created;
      return created;
    };

    type AnchorDomCache = {
      visible: boolean;
      x: number;
      y: number;
      transform: string;
      opacity: string;
      zIndex: string;
      pointerEvents: string;
    };
    const emptyAnchor = (): AnchorDomCache => ({
      visible: false,
      x: Number.NaN,
      y: Number.NaN,
      transform: '',
      opacity: '',
      zIndex: '',
      pointerEvents: '',
    });
    const lastAnchors: Record<HeroNodeId, AnchorDomCache> = {
      core: emptyAnchor(),
      phuoc: emptyAnchor(),
      nguyen: emptyAnchor(),
      hieu: emptyAnchor(),
    };

    const lastTelemetry = {
      renderer: '',
      fps: '',
      frameMs: '',
      verts: '',
      tris: '',
      draws: '',
      dpr: '',
      angles: '',
    };

    const setTelemetryText = (
      el: HTMLSpanElement | null,
      key: keyof typeof lastTelemetry,
      next: string,
    ) => {
      if (el && lastTelemetry[key] !== next) {
        lastTelemetry[key] = next;
        el.textContent = next;
      }
    };

    const syncAnchorsDom = (eng: IHeroEngine) => {
      const list = eng.getAnchors();
      const padX = Math.min(72, currentWidth * 0.16);
      const padTop = 62;
      const padBot = 62;

      for (let i = 0; i < list.length; i += 1) {
        const a = list[i];
        const el = anchorElRefs.current[a.id];
        if (!el) continue;

        const prev = lastAnchors[a.id];
        if (!a.visible) {
          if (prev.visible || prev.opacity !== '0') {
            el.style.opacity = '0';
            prev.opacity = '0';
          }
          if (prev.pointerEvents !== 'none') {
            el.style.pointerEvents = 'none';
            prev.pointerEvents = 'none';
          }
          prev.visible = false;
          continue;
        }

        const cx = Math.max(padX, Math.min(currentWidth - padX, a.x));
        const cy = Math.max(padTop, Math.min(currentHeight - padBot, a.y));
        const depthOpacity = Math.max(0.76, Math.min(1, 1.15 - a.depth * 0.25));
        const nextOpacity = depthOpacity.toFixed(2);
        const nextZIndex = String(Math.round((1 - a.depth) * 10) + 2);

        if (
          !prev.visible ||
          Number.isNaN(prev.x) ||
          Math.abs(cx - prev.x) >= 0.5 ||
          Math.abs(cy - prev.y) >= 0.5
        ) {
          const qx = (Math.round(cx * 2) / 2).toFixed(1);
          const qy = (Math.round(cy * 2) / 2).toFixed(1);
          const nextTransform = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, -50%)`;
          if (prev.transform !== nextTransform) {
            el.style.transform = nextTransform;
            prev.transform = nextTransform;
          }
          prev.x = cx;
          prev.y = cy;
        }

        if (prev.opacity !== nextOpacity) {
          el.style.opacity = nextOpacity;
          prev.opacity = nextOpacity;
        }
        if (prev.zIndex !== nextZIndex) {
          el.style.zIndex = nextZIndex;
          prev.zIndex = nextZIndex;
        }
        if (prev.pointerEvents !== 'auto') {
          el.style.pointerEvents = 'auto';
          prev.pointerEvents = 'auto';
        }
        prev.visible = true;
      }
    };

    const syncTelemetryDom = (eng: IHeroEngine) => {
      const t = eng.getTelemetry();
      const r = telemetryRefs.current;
      setTelemetryText(r.renderer, 'renderer', t.rendererLabel);
      setTelemetryText(r.fps, 'fps', String(t.fps));
      setTelemetryText(r.frameMs, 'frameMs', `${t.frameMs.toFixed(1)}ms`);
      setTelemetryText(r.verts, 'verts', t.verts.toLocaleString('en-US'));
      setTelemetryText(r.tris, 'tris', t.tris.toLocaleString('en-US'));
      setTelemetryText(r.draws, 'draws', String(t.drawCalls));
      setTelemetryText(r.dpr, 'dpr', `${t.dpr}x`);
      setTelemetryText(
        r.angles,
        'angles',
        `${t.azimuthDeg}°/${t.elevationDeg}°`,
      );
    };

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      canvasRectRef.current = canvas.getBoundingClientRect();
      currentWidth = Math.max(1, Math.floor(rect.width));
      currentHeight = Math.max(1, Math.floor(rect.height));
      const dprCap = currentWidth < 768 ? 1.25 : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      engineRef.current?.resize(currentWidth, currentHeight, dpr);
    };

    const invalidateCanvasRect = () => {
      canvasRectRef.current = null;
    };

    const drawStaticFrame = () => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.setScrollProgress(scrollProgressRef.current);
      eng.renderFrame(0.016, false);
      syncAnchorsDom(eng);
      syncTelemetryDom(eng);
    };

    renderOnceRef.current = () => {
      if (reducedMotion || !rafId) {
        drawStaticFrame();
      }
    };

    const scheduleNextTick = () => {
      if (
        disposed ||
        reducedMotion ||
        !isVisible ||
        document.hidden ||
        scrollResumeTimerId !== null ||
        rafId !== 0 ||
        frameTimerId !== null
      ) {
        return;
      }
      const paceMs =
        !pointerStateRef.current.active &&
        (currentWidth < 768 || isLowPowerHardware)
          ? 36
          : 0;
      if (paceMs > 0) {
        frameTimerId = window.setTimeout(() => {
          frameTimerId = null;
          if (
            disposed ||
            !isVisible ||
            document.hidden ||
            scrollResumeTimerId !== null
          ) {
            return;
          }
          rafId = window.requestAnimationFrame(tick);
        }, paceMs);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      const eng = engineRef.current;
      if (
        !eng ||
        !isVisible ||
        document.hidden ||
        disposed ||
        scrollResumeTimerId !== null
      ) {
        return;
      }

      const dt = Math.min(0.06, Math.max(0.001, (now - lastTs) / 1000));
      frameBudget.sample(now - lastTs);
      lastTs = now;

      eng.setScrollProgress(scrollProgressRef.current);
      eng.renderFrame(dt, !reducedMotion);

      if (pointerStateRef.current.active || now - lastAnchorSyncTs >= 48) {
        lastAnchorSyncTs = now;
        syncAnchorsDom(eng);
      }

      if (telemetryDirtyRef.current || now - lastTelemetryTs >= 300) {
        telemetryDirtyRef.current = false;
        lastTelemetryTs = now;
        syncTelemetryDom(eng);
      }

      scheduleNextTick();
    };

    const startLoop = () => {
      if (disposed || !engineRef.current || scrollResumeTimerId !== null) {
        return;
      }
      if (reducedMotion) {
        drawStaticFrame();
        return;
      }
      if (!rafId && frameTimerId === null && isVisible && !document.hidden) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (frameTimerId !== null) {
        window.clearTimeout(frameTimerId);
        frameTimerId = null;
      }
    };

    // Defer WebGL2 context creation past first paint and split context setup
    // from initial frame draw so hydration and LCP complete smoothly.
    const bootEngine = () => {
      bootTimerId = null;
      if (disposed) return;
      if (canvasBackend === '2d') {
        showEngine(createCanvas2DHeroFallback(canvas, currentDark));
        return;
      }
      const programs = startHeroPrograms(canvas);
      if (!programs) {
        setCanvasBackend('2d');
        return;
      }
      cancelProgramWait = whenProgramsReady(Object.values(programs), () =>
        showEngine(createWebGL2HeroEngine(canvas, currentDark, programs)),
      );
    };

    const showEngine = (created: IHeroEngine | null) => {
      if (!mountEngine(created)) {
        if (canvasBackend === 'webgl2') {
          setCanvasBackend('2d');
        }
        return;
      }
      resizeCanvas();
      firstDrawRafId = window.requestAnimationFrame(() => {
        firstDrawRafId = 0;
        if (disposed || !engineRef.current) return;
        drawStaticFrame();
        if (isVisible && !document.hidden && scrollResumeTimerId === null) {
          startLoop();
        }
      });
    };

    bootRafId = window.requestAnimationFrame(() => {
      bootRafId = 0;
      if (disposed) return;
      bootTimerId = window.setTimeout(bootEngine, 60);
    });

    const onContextLost = (event: Event) => {
      event.preventDefault();
      stopLoop();
      if (canvasBackend === 'webgl2') {
        setCanvasBackend('2d');
      }
    };

    canvas.addEventListener('webglcontextlost', onContextLost);

    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resizeCanvas();
            if (reducedMotion || !rafId) drawStaticFrame();
          })
        : null;
    resizeObs?.observe(container);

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
    interObs?.observe(container);

    const themeObs = new MutationObserver(() => {
      currentDark = document.documentElement.classList.contains('dark');
      setIsDark(currentDark);
      engineRef.current?.setTheme(currentDark);
      if (reducedMotion || !rafId) drawStaticFrame();
    });
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme-preset'],
    });

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        drawStaticFrame();
      } else {
        startLoop();
      }
    };
    motionMq.addEventListener?.('change', onMotionChange);

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    const onScrollPause = () => {
      invalidateCanvasRect();
      if (rafId && frameBudget.hasHeadroom()) return;
      stopLoop();
      if (scrollResumeTimerId !== null) {
        window.clearTimeout(scrollResumeTimerId);
      }
      scrollResumeTimerId = window.setTimeout(() => {
        scrollResumeTimerId = null;
        if (!disposed && isVisible && !document.hidden) {
          startLoop();
        }
      }, 140);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('scroll', onScrollPause, { passive: true });
    window.addEventListener('resize', invalidateCanvasRect, { passive: true });

    return () => {
      disposed = true;
      if (bootRafId) {
        window.cancelAnimationFrame(bootRafId);
        bootRafId = 0;
      }
      if (firstDrawRafId) {
        window.cancelAnimationFrame(firstDrawRafId);
        firstDrawRafId = 0;
      }
      if (bootTimerId !== null) {
        window.clearTimeout(bootTimerId);
        bootTimerId = null;
      }
      cancelProgramWait?.();
      if (scrollResumeTimerId !== null) {
        window.clearTimeout(scrollResumeTimerId);
        scrollResumeTimerId = null;
      }
      renderOnceRef.current = null;
      canvasRectRef.current = null;
      stopLoop();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      resizeObs?.disconnect();
      interObs?.disconnect();
      themeObs.disconnect();
      motionMq.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('scroll', onScrollPause);
      window.removeEventListener('resize', invalidateCanvasRect);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [scrollProgressRef, canvasBackend]);

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      canvasRectRef.current = event.currentTarget.getBoundingClientRect();
    },
    [],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      canvasRectRef.current = event.currentTarget.getBoundingClientRect();
      const st = pointerStateRef.current;
      st.active = true;
      st.pointerId = event.pointerId;
      st.startX = event.clientX;
      st.startY = event.clientY;
      st.lastX = event.clientX;
      st.lastY = event.clientY;
      st.moved = 0;
      st.isTouch = event.pointerType === 'touch';
      st.captured = false;

      if (!st.isTouch) {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        st.captured = true;
      }
    },
    [],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const eng = engineRef.current;
      if (!eng) return;
      const st = pointerStateRef.current;

      if (st.active && st.pointerId === event.pointerId) {
        const dx = event.clientX - st.lastX;
        const dy = event.clientY - st.lastY;
        const totalDx = Math.abs(event.clientX - st.startX);
        const totalDy = Math.abs(event.clientY - st.startY);

        // On touch devices, preserve vertical page scrolling (`touch-action: pan-y`)
        if (st.isTouch && !st.captured) {
          if (totalDy > 10 && totalDy > totalDx) {
            st.active = false;
            return;
          }
          if (totalDx > 8 && totalDx >= totalDy) {
            event.currentTarget.setPointerCapture?.(event.pointerId);
            st.captured = true;
            setIsDragging(true);
          } else {
            return;
          }
        }

        st.lastX = event.clientX;
        st.lastY = event.clientY;
        st.moved += Math.hypot(dx, dy);

        if (st.moved > 3 && !isDragging) {
          setIsDragging(true);
        }

        eng.orbitDelta(-dx * 0.0075, st.isTouch ? 0 : dy * 0.0055);
        renderOnceRef.current?.();
        return;
      }

      // Hover ray-picking on mouse
      if (event.pointerType === 'mouse') {
        let rect = canvasRectRef.current;
        if (!rect) {
          rect = event.currentTarget.getBoundingClientRect();
          canvasRectRef.current = rect;
        }
        const hit = eng.pickAt(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        eng.setHoveredNode(hit);
        const nextCursor = hit ? 'pointer' : 'grab';
        if (lastCursorRef.current !== nextCursor) {
          lastCursorRef.current = nextCursor;
          event.currentTarget.style.cursor = nextCursor;
        }
      }
    },
    [isDragging],
  );

  const handlePointerUpOrCancel = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const st = pointerStateRef.current;
      if (!st.active || st.pointerId !== event.pointerId) return;

      const wasClick = st.moved < 6;
      if (st.captured) {
        try {
          event.currentTarget.releasePointerCapture?.(event.pointerId);
        } catch {
          // Ignore if capture already released
        }
      }
      st.active = false;
      st.captured = false;
      setIsDragging(false);

      if (wasClick && engineRef.current) {
        const rect =
          canvasRectRef.current ?? event.currentTarget.getBoundingClientRect();
        canvasRectRef.current = rect;
        const hit = engineRef.current.pickAt(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        if (hit === 'core') {
          onJumpToArchitectureRef.current?.();
        } else if (hit) {
          onSelectMemberRef.current?.(hit);
        }
      }
    },
    [],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      engineRef.current?.setHoveredNode(null);
      if (lastCursorRef.current !== 'grab') {
        lastCursorRef.current = 'grab';
        event.currentTarget.style.cursor = 'grab';
      }
    },
    [],
  );

  const handleZoom = useCallback((delta: number) => {
    engineRef.current?.zoomBy(delta);
    renderOnceRef.current?.();
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current?.resetCamera();
    renderOnceRef.current?.();
  }, []);

  return (
    <div
      ref={containerRef}
      className="about-hero3d"
      style={{ contain: 'layout paint style', transform: 'translateZ(0)' }}
    >
      <canvas
        key={canvasBackend}
        ref={canvasRef}
        className={cn('about-hero3d__canvas', isDragging && 'is-dragging')}
        role="img"
        aria-label={ui.canvasAria}
        onPointerEnter={handlePointerEnter}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onPointerLeave={handlePointerLeave}
      />

      {/* Floating Top Glass HUD: Render Mode Switcher & Camera Controls */}
      <div className="about-hero3d__hud-top">
        <div
          className="about-hero3d__modes"
          role="group"
          aria-label={ui.modeGroupAria}
        >
          {RENDER_MODES.map((m) => (
            <button
              key={m}
              type="button"
              className={cn(
                'about-hero3d__mode-btn',
                renderMode === m && 'is-active',
              )}
              aria-pressed={renderMode === m}
              onClick={() => setRenderMode(m)}
            >
              {ui.modes[m]}
            </button>
          ))}
        </div>

        <div className="about-hero3d__cam-controls">
          <button
            type="button"
            className="about-hero3d__cam-btn"
            aria-label={ui.zoomIn}
            title={ui.zoomIn}
            onClick={() => handleZoom(-0.75)}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="about-hero3d__cam-btn"
            aria-label={ui.zoomOut}
            title={ui.zoomOut}
            onClick={() => handleZoom(0.75)}
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="about-hero3d__cam-btn"
            aria-label={ui.resetCam}
            title={ui.resetCam}
            onClick={handleReset}
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Projected Crisp DOM Node Pills (Zero ctx.measureText, Keyboard Accessible) */}
      <div className="about-hero3d__anchors">
        <button
          ref={(el) => {
            anchorElRefs.current.core = el;
          }}
          type="button"
          className="about-hero3d__node-pill about-hero3d__node-pill--core"
          onMouseEnter={() => engineRef.current?.setHoveredNode('core')}
          onMouseLeave={() => engineRef.current?.setHoveredNode(null)}
          onClick={() => onJumpToArchitecture?.()}
        >
          <span className="about-hero3d__node-dot" aria-hidden="true" />
          <span className="about-hero3d__node-name">{ui.coreLabel}</span>
          <span className="about-hero3d__node-role">{ui.coreSub}</span>
        </button>

        {HERO_ENGINEERS.map((spec) => {
          const profile = memberMap[spec.id];
          const accent = isDark
            ? profile?.accentHexDark || spec.darkHex
            : profile?.accentHexLight || spec.lightHex;
          const isSel = selectedMember === spec.id;
          return (
            <button
              key={spec.id}
              ref={(el) => {
                anchorElRefs.current[spec.id] = el;
              }}
              type="button"
              style={{ '--node-accent': accent } as React.CSSProperties}
              className={cn(
                'about-hero3d__node-pill',
                `about-hero3d__node-pill--${spec.id}`,
                isSel && 'is-selected',
              )}
              aria-pressed={isSel}
              onMouseEnter={() => engineRef.current?.setHoveredNode(spec.id)}
              onMouseLeave={() => engineRef.current?.setHoveredNode(null)}
              onClick={() => onSelectMember?.(spec.id)}
            >
              <span className="about-hero3d__node-dot" aria-hidden="true" />
              <span className="about-hero3d__node-name">
                {profile?.shortName ?? spec.id}
              </span>
              <span className="about-hero3d__node-role">
                {profile?.roleBadge ?? ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Contextual Floating Action Pill for Selected Engineer */}
      {activeMemberProfile && (
        <div
          className="about-hero3d__selection-card"
          style={
            {
              '--node-accent': isDark
                ? activeMemberProfile.accentHexDark
                : activeMemberProfile.accentHexLight,
            } as React.CSSProperties
          }
        >
          <span className="about-hero3d__node-dot" aria-hidden="true" />
          <span className="about-hero3d__node-name">
            {activeMemberProfile.fullName}
          </span>
          <span className="about-hero3d__node-role">
            {activeMemberProfile.roleBadge}
          </span>
          {onJumpToLab && (
            <button
              type="button"
              className="about-hero3d__jump-btn"
              onClick={() => onJumpToLab(activeMemberProfile.key)}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>{ui.openLab}</span>
            </button>
          )}
        </div>
      )}

      {/* Bottom 4Hz Direct-DOM Monospace Telemetry HUD */}
      <div className="about-hero3d__telemetry" aria-label="3D Engine Telemetry">
        <span className="about-hero3d__renderer-badge">
          <span className="about-hero3d__node-dot" aria-hidden="true" />
          <span
            ref={(el) => {
              telemetryRefs.current.renderer = el;
            }}
          >
            WebGL2
          </span>
        </span>
        <span className="about-hero3d__metric">
          <span className="about-hero3d__metric-k">FPS</span>
          <span
            className="about-hero3d__metric-v about-hero3d__metric-v--sm"
            ref={(el) => {
              telemetryRefs.current.fps = el;
            }}
          >
            60
          </span>
        </span>
        <span className="about-hero3d__metric about-hero3d__metric--detail">
          <span className="about-hero3d__metric-k">MS</span>
          <span
            className="about-hero3d__metric-v about-hero3d__metric-v--md"
            ref={(el) => {
              telemetryRefs.current.frameMs = el;
            }}
          >
            16.6ms
          </span>
        </span>
        <span className="about-hero3d__metric">
          <span className="about-hero3d__metric-k">VERTS</span>
          <span
            className="about-hero3d__metric-v about-hero3d__metric-v--lg"
            ref={(el) => {
              telemetryRefs.current.verts = el;
            }}
          >
            0
          </span>
        </span>
        <span className="about-hero3d__metric">
          <span className="about-hero3d__metric-k">TRIS</span>
          <span
            className="about-hero3d__metric-v about-hero3d__metric-v--lg"
            ref={(el) => {
              telemetryRefs.current.tris = el;
            }}
          >
            0
          </span>
        </span>
        <span className="about-hero3d__metric about-hero3d__metric--detail">
          <span className="about-hero3d__metric-k">DRAWS</span>
          <span
            className="about-hero3d__metric-v about-hero3d__metric-v--sm"
            ref={(el) => {
              telemetryRefs.current.draws = el;
            }}
          >
            0
          </span>
        </span>
        <span className="about-hero3d__metric about-hero3d__metric--detail">
          <span className="about-hero3d__metric-k">DPR</span>
          <span
            className="about-hero3d__metric-v about-hero3d__metric-v--sm"
            ref={(el) => {
              telemetryRefs.current.dpr = el;
            }}
          >
            1x
          </span>
        </span>
        <span className="about-hero3d__metric about-hero3d__metric--detail">
          <span className="about-hero3d__metric-k">AZ/EL</span>
          <span
            className="about-hero3d__metric-v about-hero3d__metric-v--angles"
            ref={(el) => {
              telemetryRefs.current.angles = el;
            }}
          >
            24°/19°
          </span>
        </span>
        <span className="about-hero3d__hint">{ui.dragHint}</span>
      </div>
    </div>
  );
});

export default SpatialHeroCanvas;
