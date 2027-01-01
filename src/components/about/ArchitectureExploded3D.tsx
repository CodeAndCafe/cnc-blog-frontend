'use client';

import { Layers, RotateCcw } from 'lucide-react';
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
  IArchitectureLayer,
  ITeamMemberProfile,
  StackLayerId,
  TeamMemberKey,
} from '@/lib/about/team-data';
import { whenProgramsReady } from '@/lib/about/webgl2/gl-program';
import { cn } from '@/lib/utils';

import { ArchInspectorPanel } from './arch3d/ArchInspectorPanel';
import {
  ARCH_UI_FALLBACK,
  CAMERA_PRESETS,
  type CameraPreset,
  LAYER_COLORS,
} from './arch3d/constants';
import { startArchProgram } from './arch3d/gl-resources';
import { mountArch3DViewport } from './arch3d/viewport-controller';

/** Start the 3D scene about one screen before it scrolls into view. */
const SCENE_START_MARGIN = '900px 0px';

export interface IArchitectureExploded3DProps {
  locale: AboutLocale;
  layers: IArchitectureLayer[];
  selectedLayerId: StackLayerId;
  onSelectLayer: (id: StackLayerId) => void;
  members: ITeamMemberProfile[];
  copy: IAboutCopy['architecture'];
}

const ArchitectureExploded3D = React.memo(function ArchitectureExploded3D({
  locale,
  layers,
  selectedLayerId,
  onSelectLayer,
  members,
  copy,
}: IArchitectureExploded3DProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRectRef = useRef<DOMRect | null>(null);
  const lastCursorRef = useRef<string>('grab');
  const tagRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [explodePct, setExplodePct] = useState<number>(58);
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [canvasBackend, setCanvasBackend] = useState<'webgl2' | '2d'>('webgl2');
  const [rendererLabel, setRendererLabel] = useState<'WebGL2' | 'Canvas2D 3D'>(
    'WebGL2',
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const explodeRef = useRef(0.58);
  const selectedIdRef = useRef<StackLayerId>(selectedLayerId);
  const hoveredIdRef = useRef<StackLayerId | null>(null);
  const onSelectLayerRef = useRef(onSelectLayer);
  const layersRef = useRef(layers);
  const cameraTargetRef = useRef({ ...CAMERA_PRESETS.iso });
  const renderOnceRef = useRef<(() => void) | null>(null);
  const pickRef = useRef<
    ((x: number, y: number) => StackLayerId | null) | null
  >(null);

  explodeRef.current = explodePct / 100;
  selectedIdRef.current = selectedLayerId;
  onSelectLayerRef.current = onSelectLayer;
  layersRef.current = layers;

  const pointerRef = useRef({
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

  const ui = ARCH_UI_FALLBACK[locale] ?? ARCH_UI_FALLBACK.vi;

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? layers[0],
    [layers, selectedLayerId],
  );

  const memberByKey = useMemo(() => {
    const map = {} as Record<TeamMemberKey, ITeamMemberProfile | undefined>;
    for (const m of members) {
      map[m.key] = m;
    }
    return map;
  }, [members]);

  useEffect(() => {
    renderOnceRef.current?.();
  }, [explodePct, selectedLayerId]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const canvas = canvasRef.current;
    if (!viewport || !canvas) return;

    let cleanup: (() => void) | null = null;
    const mount = (program: ReturnType<typeof startArchProgram>) => {
      cleanup = mountArch3DViewport({
        viewport,
        canvas,
        program,
        explodeRef,
        selectedIdRef,
        hoveredIdRef,
        layersRef,
        cameraTargetRef,
        canvasRectRef,
        tagRefs,
        renderOnceRef,
        pickRef,
        onDarkChange: setIsDark,
        onRendererLabelChange: setRendererLabel,
        onFallbackTo2D: () => setCanvasBackend('2d'),
      });
    };
    const start = () => {
      if (canvasBackend === '2d') {
        mount(null);
        return;
      }
      const program = startArchProgram(canvas);
      if (!program) {
        setCanvasBackend('2d');
        return;
      }
      cleanup = whenProgramsReady([program], () => mount(program));
    };

    if (typeof IntersectionObserver === 'undefined') {
      start();
      return () => cleanup?.();
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        start();
      },
      { rootMargin: SCENE_START_MARGIN },
    );
    observer.observe(viewport);

    return () => {
      observer.disconnect();
      cleanup?.();
    };
  }, [canvasBackend]);

  const applyPreset = useCallback((next: CameraPreset) => {
    setPreset(next);
    cameraTargetRef.current = { ...CAMERA_PRESETS[next] };
    renderOnceRef.current?.();
  }, []);

  const handleReset = useCallback(() => {
    setPreset('iso');
    setExplodePct(58);
    cameraTargetRef.current = { ...CAMERA_PRESETS.iso };
    renderOnceRef.current?.();
  }, []);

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
      const st = pointerRef.current;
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
      const st = pointerRef.current;
      if (st.active && st.pointerId === event.pointerId) {
        const dx = event.clientX - st.lastX;
        const dy = event.clientY - st.lastY;
        const totalDx = Math.abs(event.clientX - st.startX);
        const totalDy = Math.abs(event.clientY - st.startY);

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
        if (st.moved > 3 && !isDragging) setIsDragging(true);

        cameraTargetRef.current.az -= dx * 0.008;
        if (!st.isTouch) {
          cameraTargetRef.current.el = Math.max(
            -0.35,
            Math.min(1.26, cameraTargetRef.current.el + dy * 0.006),
          );
        }
        renderOnceRef.current?.();
        return;
      }

      if (event.pointerType === 'mouse' && pickRef.current) {
        let rect = canvasRectRef.current;
        if (!rect) {
          rect = event.currentTarget.getBoundingClientRect();
          canvasRectRef.current = rect;
        }
        const hit = pickRef.current(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        hoveredIdRef.current = hit;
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
      const st = pointerRef.current;
      if (!st.active || st.pointerId !== event.pointerId) return;

      const wasClick = st.moved < 6;
      if (st.captured) {
        try {
          event.currentTarget.releasePointerCapture?.(event.pointerId);
        } catch {
          // Ignore
        }
      }
      st.active = false;
      st.captured = false;
      setIsDragging(false);

      if (wasClick && pickRef.current) {
        const rect =
          canvasRectRef.current ?? event.currentTarget.getBoundingClientRect();
        canvasRectRef.current = rect;
        const hit = pickRef.current(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        if (hit) {
          onSelectLayerRef.current(hit);
        }
      }
    },
    [],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      hoveredIdRef.current = null;
      if (lastCursorRef.current !== 'grab') {
        lastCursorRef.current = 'grab';
        event.currentTarget.style.cursor = 'grab';
      }
    },
    [],
  );

  const explodeLabel = copy.explodeLabel || ui.explode;
  const presetLabels = {
    iso: copy.presets?.isometric || ui.iso,
    side: copy.presets?.side || ui.side,
    top: copy.presets?.top || ui.top,
    reset: copy.presets?.reset || ui.reset,
  };
  const inspectorLabels = {
    protocol: copy.inspector?.protocolLabel || ui.protocol,
    stack: copy.inspector?.stackLabel || ui.stack,
    decision: copy.inspector?.decisionLabel || ui.decision,
    owners: copy.inspector?.contributorsLabel || ui.owners,
    layerAria:
      copy.inspector?.layerSelectAriaLabel || 'Code & Cafe architecture layers',
  };

  return (
    <div className="about-arch3d">
      {/* Left Column: 3D Exploded Viewport + Slider + Layer Pills */}
      <div className="about-arch3d__stage-col">
        <div ref={viewportRef} className="about-arch3d__viewport">
          <canvas
            key={canvasBackend}
            ref={canvasRef}
            className={cn('about-arch3d__canvas', isDragging && 'is-dragging')}
            role="img"
            aria-label={ui.canvasAria}
            onPointerEnter={handlePointerEnter}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            onPointerLeave={handlePointerLeave}
          />

          {/* Camera Preset Pills */}
          <div className="about-arch3d__presets" role="group">
            <button
              type="button"
              className={cn(
                'about-arch3d__preset-btn',
                preset === 'iso' && 'is-active',
              )}
              onClick={() => applyPreset('iso')}
            >
              {presetLabels.iso}
            </button>
            <button
              type="button"
              className={cn(
                'about-arch3d__preset-btn',
                preset === 'side' && 'is-active',
              )}
              onClick={() => applyPreset('side')}
            >
              {presetLabels.side}
            </button>
            <button
              type="button"
              className={cn(
                'about-arch3d__preset-btn',
                preset === 'top' && 'is-active',
              )}
              onClick={() => applyPreset('top')}
            >
              {presetLabels.top}
            </button>
            <button
              type="button"
              className="about-arch3d__preset-btn"
              onClick={handleReset}
              aria-label={presetLabels.reset}
              title={presetLabels.reset}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{presetLabels.reset}</span>
            </button>
          </div>

          <div className="about-arch3d__engine-pill">
            <Layers size={13} aria-hidden="true" />
            <span>{rendererLabel}</span>
          </div>

          {/* Projected Plate Code Tags */}
          <div className="about-arch3d__plate-tags">
            {layers.map((layer) => {
              const active = layer.id === selectedLayerId;
              const palette = LAYER_COLORS[layer.id] ?? LAYER_COLORS.clients;
              const accent = isDark ? palette.hexDark : palette.hexLight;
              return (
                <button
                  key={layer.id}
                  ref={(el) => {
                    tagRefs.current[layer.id] = el;
                  }}
                  type="button"
                  style={{ '--plate-accent': accent } as React.CSSProperties}
                  className={cn(
                    'about-arch3d__plate-tag',
                    active && 'is-active',
                  )}
                  onClick={() => onSelectLayer(layer.id)}
                >
                  {layer.code}
                </button>
              );
            })}
          </div>
        </div>

        {/* Continuous Explode Depth Slider + Accessible 5-Layer Pills */}
        <div className="about-arch3d__controls">
          <div className="about-arch3d__explode-control">
            <label htmlFor="about-arch-explode-slider">
              <span>{explodeLabel}</span>
              <strong className="about-tabular">{explodePct}%</strong>
            </label>
            <input
              id="about-arch-explode-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={explodePct}
              onChange={(e) => setExplodePct(Number(e.target.value))}
              className="about-arch3d__slider"
            />
          </div>

          <div
            className="about-arch3d__layer-pills"
            role="tablist"
            aria-label={inspectorLabels.layerAria}
          >
            {layers.map((layer) => {
              const active = layer.id === selectedLayerId;
              const palette = LAYER_COLORS[layer.id] ?? LAYER_COLORS.clients;
              const accent = isDark ? palette.hexDark : palette.hexLight;
              return (
                <button
                  key={layer.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  style={{ '--plate-accent': accent } as React.CSSProperties}
                  className={cn(
                    'about-arch3d__layer-pill',
                    active && 'is-active',
                  )}
                  onClick={() => onSelectLayer(layer.id)}
                >
                  <span className="about-arch3d__layer-idx">{layer.code}</span>
                  <span className="about-arch3d__layer-name">
                    {layer.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Paired Technical Inspector Panel */}
      {selectedLayer && (
        <ArchInspectorPanel
          selectedLayer={selectedLayer}
          memberByKey={memberByKey}
          isDark={isDark}
          labels={{
            protocol: inspectorLabels.protocol,
            stack: inspectorLabels.stack,
            decision: inspectorLabels.decision,
            owners: inspectorLabels.owners,
          }}
        />
      )}
    </div>
  );
});

export default ArchitectureExploded3D;
