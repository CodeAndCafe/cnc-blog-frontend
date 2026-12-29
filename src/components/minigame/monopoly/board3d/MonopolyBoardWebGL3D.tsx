'use client';

import { Compass, RotateCw, Target } from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { BOARD_TILES, formatVndK } from '@/lib/minigame/monopoly/boardData';

import {
  type Board3DEngineHandle,
  type Board3DSyncSnapshot,
  type CalloutBannerState,
  type HoverTooltipState,
  type MonopolyBoardWebGL3DProps,
  isDocumentDarkTheme,
} from './board3dTypes';
import { createCanvas3DFallbackEngine } from './canvas3dFallback';
import { createWebGL2BoardEngine } from './webglBoardScene';

const DRAG_CLICK_THRESHOLD_PX = 6;
const IDLE_BREATH_INTERVAL_MS = 115; // ~8.5Hz subtle golden aura breath, ~0% idle CPU

const CALLOUT_VARIANT_CLASS: Record<CalloutBannerState['variant'], string> = {
  credit:
    'border-emerald-300/90 bg-emerald-950/95 text-emerald-100 shadow-emerald-950/60',
  debit: 'border-rose-300/90 bg-rose-950/95 text-rose-100 shadow-rose-950/60',
  gold: 'border-amber-300/95 bg-amber-950/95 text-amber-100 shadow-amber-950/60',
  crimson: 'border-red-300/95 bg-red-950/95 text-red-100 shadow-red-950/60',
  monopoly:
    'border-yellow-300 bg-gradient-to-r from-amber-950 via-yellow-900 to-amber-950 text-yellow-100 shadow-yellow-950/60',
  shield:
    'border-emerald-300 bg-gradient-to-r from-teal-950 via-emerald-900 to-teal-950 text-emerald-100 shadow-emerald-950/60',
};

export const MonopolyBoardWebGL3D: React.FC<MonopolyBoardWebGL3DProps> =
  React.memo(
    ({
      gameState,
      activePlayerId,
      localPlayerId,
      selectedTileId,
      onSelectTile,
      recentEvents,
      isRollingDice = false,
      diceOverride = null,
      diceRollNonce = 0,
      onQuickRoll,
      canRoll = false,
      gameSpeed = 'normal',
      cardSpotlight,
      reducedMotion = false,
      followCamera,
      onFollowCameraChange,
      resetViewSignal = 0,
    }) => {
      const containerRef = useRef<HTMLDivElement | null>(null);
      const canvasRef = useRef<HTMLCanvasElement | null>(null);
      const engineRef = useRef<Board3DEngineHandle | null>(null);

      // Zero-setState HUD refs updated directly by the 3D engine
      const tooltipRef = useRef<HTMLDivElement | null>(null);
      const tooltipTitleRef = useRef<HTMLSpanElement | null>(null);
      const tooltipMetaRef = useRef<HTMLSpanElement | null>(null);
      const calloutRef = useRef<HTMLDivElement | null>(null);
      const calloutMainRef = useRef<HTMLSpanElement | null>(null);
      const calloutSubRef = useRef<HTMLSpanElement | null>(null);

      const [internalFollow, setInternalFollow] = useState<boolean>(
        followCamera ?? true,
      );
      const [fallbackMode, setFallbackMode] = useState<boolean>(false);
      const [engineKey, setEngineKey] = useState<number>(0);

      const effectiveFollow =
        typeof followCamera === 'boolean' ? followCamera : internalFollow;

      const resolvedActivePlayerId =
        activePlayerId ??
        gameState.players[gameState.currentPlayerIndex]?.id ??
        null;

      const ownerNameById = useMemo(() => {
        const map: Record<string, string> = {};
        for (const p of gameState.players) {
          map[p.id] = p.displayName;
        }
        return map;
      }, [gameState.players]);

      const snapshotRef = useRef<Board3DSyncSnapshot>({
        gameState,
        activePlayerId: resolvedActivePlayerId,
        localPlayerId: localPlayerId ?? null,
        selectedTileId,
        recentEvents,
        isRollingDice,
        diceOverride,
        diceRollNonce,
        canRoll,
        gameSpeed,
        cardSpotlight,
        reducedMotion,
        followCamera: effectiveFollow,
        isDark: isDocumentDarkTheme(),
      });

      const ownerNameRef = useRef(ownerNameById);
      ownerNameRef.current = ownerNameById;

      const onSelectTileRef = useRef(onSelectTile);
      onSelectTileRef.current = onSelectTile;

      const onQuickRollRef = useRef(onQuickRoll);
      onQuickRollRef.current = onQuickRoll;

      const isVisibleRef = useRef<boolean>(true);
      const isScrollingUntilRef = useRef<number>(0);
      const rafIdRef = useRef<number | null>(null);
      const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
      const wakeLoopRef = useRef<() => void>(() => undefined);
      const containerSizeRef = useRef<{ w: number; h: number }>({
        w: 640,
        h: 640,
      });

      // Pointer drag & two-finger pinch state (zero setState!)
      const pointersRef = useRef<Map<number, { x: number; y: number }>>(
        new Map(),
      );
      const dragRef = useRef<{
        active: boolean;
        pointerId: number;
        startX: number;
        startY: number;
        lastX: number;
        lastY: number;
        totalMoved: number;
        pinchDist: number | null;
      }>({
        active: false,
        pointerId: -1,
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        totalMoved: 0,
        pinchDist: null,
      });

      // Direct DOM update for Hover Tooltip (ZERO setState in rAF / pointermove!)
      const applyHoverTooltipDom = useCallback((hover: HoverTooltipState) => {
        const el = tooltipRef.current;
        if (!el) return;
        const snap = snapshotRef.current;
        if (!hover.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const titleEl = tooltipTitleRef.current;
        const metaEl = tooltipMetaRef.current;
        if (hover.isDiceTray) {
          if (titleEl) {
            titleEl.textContent = snap.canRoll
              ? 'Nhấn để Tung Xúc Xắc'
              : 'Khay Xúc Xắc 3D';
          }
          if (metaEl) {
            const d = snap.diceOverride ?? snap.gameState.lastDice ?? [3, 5];
            metaEl.textContent = `Tổng ${d[0] + d[1]} (${d[0]} + ${d[1]})`;
          }
        } else if (hover.tileId !== null) {
          const tile = BOARD_TILES[hover.tileId];
          if (!tile) {
            el.style.opacity = '0';
            return;
          }
          const prop = snap.gameState.properties[hover.tileId];
          const parts: string[] = [];
          if (typeof tile.price === 'number') {
            parts.push(formatVndK(tile.price));
          } else if (typeof tile.taxAmount === 'number') {
            parts.push(`Thuế ${formatVndK(tile.taxAmount)}`);
          }
          if (prop?.ownerId) {
            const owner = ownerNameRef.current[prop.ownerId] ?? 'Đã có chủ';
            parts.push(owner);
            if (prop.hotel) parts.push('1 Khách sạn');
            else if (prop.houses > 0) parts.push(`${prop.houses} Nhà`);
            if (prop.mortgaged) parts.push('Thế chấp');
          } else if (typeof tile.price === 'number') {
            parts.push('Chưa có chủ');
          }
          if (titleEl) titleEl.textContent = tile.nameVi;
          if (metaEl) metaEl.textContent = parts.join(' · ');
        }

        const cw = containerSizeRef.current.w;
        const clampedX = Math.max(92, Math.min(cw - 92, hover.screenX));
        const clampedY = Math.max(54, hover.screenY - 18);
        el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = '1';
      }, []);

      // Direct DOM update for 3D Projected Callout Banner (ZERO setState in rAF!)
      const applyCalloutDom = useCallback((callout: CalloutBannerState) => {
        const el = calloutRef.current;
        if (!el) return;
        if (!callout.visible || callout.opacity <= 0.02) {
          el.style.opacity = '0';
          return;
        }
        const cw = containerSizeRef.current.w;
        const ch = containerSizeRef.current.h;
        const cx = Math.max(76, Math.min(cw - 76, callout.screenX));
        const cy = Math.max(44, Math.min(ch - 64, callout.screenY));
        el.className = `pointer-events-none absolute left-0 top-0 z-20 flex flex-col items-center rounded-xl border px-3 py-1.5 text-center shadow-lg transition-none ${CALLOUT_VARIANT_CLASS[callout.variant]}`;
        el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = callout.opacity.toFixed(3);
        if (calloutMainRef.current) {
          const prefix =
            callout.variant === 'monopoly'
              ? '♛ '
              : callout.variant === 'shield'
                ? '🛡 '
                : '';
          calloutMainRef.current.textContent = `${prefix}${callout.text}`;
        }
        if (calloutSubRef.current) {
          calloutSubRef.current.textContent = callout.subText;
          calloutSubRef.current.style.display = callout.subText
            ? 'block'
            : 'none';
        }
      }, []);

      const requestWake = useCallback(() => {
        engineRef.current?.markDirty();
        wakeLoopRef.current();
      }, []);

      // Mount WebGL2 Engine (with automatic Canvas2D 3D software fallback)
      useEffect(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const darkNow = isDocumentDarkTheme();
        const callbacks = {
          onHoverChange: applyHoverTooltipDom,
          onCalloutChange: applyCalloutDom,
        };

        let engine: Board3DEngineHandle | null = null;
        if (!fallbackMode) {
          engine = createWebGL2BoardEngine(canvas, darkNow, callbacks);
        }
        if (!engine) {
          engine = createCanvas3DFallbackEngine(canvas, darkNow, callbacks);
          if (!fallbackMode) {
            setFallbackMode(true);
          }
        }

        engineRef.current = engine;
        engine.syncState({ ...snapshotRef.current, isDark: darkNow });

        const applyResize = () => {
          const rect = container.getBoundingClientRect();
          const w = Math.max(240, rect.width || 640);
          const h = Math.max(240, rect.height || w);
          containerSizeRef.current = { w, h };
          const rawDpr =
            typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
          const maxDpr = w < 768 ? 1.25 : 1.5;
          engine?.resize(w, h, Math.min(rawDpr, maxDpr));
        };

        applyResize();
        engine.stepAndRender(performance.now(), false);

        // ResizeObserver
        let ro: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(() => {
            applyResize();
            engine?.stepAndRender(performance.now(), false);
          });
          ro.observe(container);
        }

        // IntersectionObserver (offscreen pause)
        let io: IntersectionObserver | null = null;
        if (typeof IntersectionObserver !== 'undefined') {
          io = new IntersectionObserver(
            (entries) => {
              const visible = entries.some((e) => e.isIntersecting);
              isVisibleRef.current = visible;
              if (visible) {
                engine?.markDirty();
                wakeLoopRef.current();
              } else {
                if (rafIdRef.current !== null) {
                  window.cancelAnimationFrame(rafIdRef.current);
                  rafIdRef.current = null;
                }
                if (idleTimerRef.current !== null) {
                  clearTimeout(idleTimerRef.current);
                  idleTimerRef.current = null;
                }
              }
            },
            { threshold: 0.02 },
          );
          io.observe(container);
        }

        // Theme MutationObserver synced to all 14 Light & Dark theme presets
        let mo: MutationObserver | null = null;
        if (
          typeof MutationObserver !== 'undefined' &&
          typeof document !== 'undefined'
        ) {
          mo = new MutationObserver(() => {
            const nextDark = isDocumentDarkTheme();
            snapshotRef.current.isDark = nextDark;
            engine?.setTheme(nextDark);
            wakeLoopRef.current();
          });
          mo.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class', 'data-theme', 'style'],
          });
        }

        // WebGL2 context loss handler -> seamless Canvas2D 3D software fallback
        const onContextLost = (ev: Event) => {
          ev.preventDefault();
          if (!fallbackMode) {
            setFallbackMode(true);
            setEngineKey((k) => k + 1);
          }
        };
        canvas.addEventListener('webglcontextlost', onContextLost);

        // Passive scroll pause so page scroll stays silky at 60fps
        const onScroll = () => {
          isScrollingUntilRef.current = performance.now() + 90;
        };
        window.addEventListener('scroll', onScroll, { passive: true });

        // Smart rAF loop: full 60fps when animating, low-Hz breath timer when idle (~0% CPU), 0 calls when hidden/offscreen/reducedMotion
        const clearScheduled = () => {
          if (rafIdRef.current !== null) {
            window.cancelAnimationFrame(rafIdRef.current);
            rafIdRef.current = null;
          }
          if (idleTimerRef.current !== null) {
            clearTimeout(idleTimerRef.current);
            idleTimerRef.current = null;
          }
        };

        const tick = (now: number) => {
          rafIdRef.current = null;
          if (!engineRef.current) return;

          if (document.hidden || !isVisibleRef.current) {
            return;
          }

          if (now < isScrollingUntilRef.current) {
            idleTimerRef.current = setTimeout(() => {
              idleTimerRef.current = null;
              ensureLoop();
            }, 60);
            return;
          }

          const reduced = snapshotRef.current.reducedMotion;
          const animating = engineRef.current.stepAndRender(now, false);

          if (animating) {
            rafIdRef.current = window.requestAnimationFrame(tick);
          } else if (!reduced) {
            // Low-Hz gentle ambient shimmer without spinning a 60Hz idle rAF loop
            idleTimerRef.current = setTimeout(() => {
              idleTimerRef.current = null;
              if (
                !document.hidden &&
                isVisibleRef.current &&
                engineRef.current
              ) {
                rafIdRef.current = window.requestAnimationFrame(tick);
              }
            }, IDLE_BREATH_INTERVAL_MS);
          }
        };

        const ensureLoop = () => {
          if (document.hidden || !isVisibleRef.current) return;
          if (idleTimerRef.current !== null) {
            clearTimeout(idleTimerRef.current);
            idleTimerRef.current = null;
          }
          if (rafIdRef.current === null) {
            rafIdRef.current = window.requestAnimationFrame(tick);
          }
        };

        wakeLoopRef.current = ensureLoop;

        const onVisibilityChange = () => {
          if (document.hidden) {
            clearScheduled();
          } else {
            engine?.markDirty();
            ensureLoop();
          }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);

        ensureLoop();

        return () => {
          document.removeEventListener('visibilitychange', onVisibilityChange);
          window.removeEventListener('scroll', onScroll);
          canvas.removeEventListener('webglcontextlost', onContextLost);
          clearScheduled();
          wakeLoopRef.current = () => undefined;
          ro?.disconnect();
          io?.disconnect();
          mo?.disconnect();
          engine?.dispose();
          engineRef.current = null;
        };
      }, [applyCalloutDom, applyHoverTooltipDom, engineKey, fallbackMode]);

      // Sync latest React props into the running 3D engine (no context rebuild!)
      useEffect(() => {
        const nextSnap: Board3DSyncSnapshot = {
          gameState,
          activePlayerId: resolvedActivePlayerId,
          localPlayerId: localPlayerId ?? null,
          selectedTileId,
          recentEvents,
          isRollingDice,
          diceOverride,
          diceRollNonce,
          canRoll,
          gameSpeed,
          cardSpotlight,
          reducedMotion,
          followCamera: effectiveFollow,
          isDark: isDocumentDarkTheme(),
        };
        snapshotRef.current = nextSnap;
        const engine = engineRef.current;
        if (engine) {
          engine.syncState(nextSnap);
          wakeLoopRef.current();
        }
      }, [
        canRoll,
        cardSpotlight,
        diceOverride,
        diceRollNonce,
        effectiveFollow,
        gameSpeed,
        gameState,
        isRollingDice,
        localPlayerId,
        recentEvents,
        reducedMotion,
        resolvedActivePlayerId,
        selectedTileId,
      ]);

      // Respond to external resetViewSignal prop
      const lastResetSignalRef = useRef<number>(resetViewSignal);
      useEffect(() => {
        if (resetViewSignal !== lastResetSignalRef.current) {
          lastResetSignalRef.current = resetViewSignal;
          engineRef.current?.resetView();
          requestWake();
        }
      }, [resetViewSignal, requestWake]);

      // Non-passive wheel listener for smooth zoom without page jump
      useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const onWheel = (e: WheelEvent) => {
          e.preventDefault();
          const delta =
            Math.sign(e.deltaY) * Math.min(1.8, Math.abs(e.deltaY) * 0.012);
          engineRef.current?.zoomBy(delta);
          wakeLoopRef.current();
        };
        canvas.addEventListener('wheel', onWheel, { passive: false });
        return () => canvas.removeEventListener('wheel', onWheel);
      }, [engineKey]);

      const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.setPointerCapture(e.pointerId);
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointersRef.current.size === 1) {
          dragRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            totalMoved: 0,
            pinchDist: null,
          };
        } else if (pointersRef.current.size === 2) {
          const pts = Array.from(pointersRef.current.values());
          dragRef.current.pinchDist = Math.hypot(
            pts[1].x - pts[0].x,
            pts[1].y - pts[0].y,
          );
          dragRef.current.totalMoved = DRAG_CLICK_THRESHOLD_PX + 10;
        }
      };

      const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        const engine = engineRef.current;
        if (!canvas || !engine) return;

        if (pointersRef.current.has(e.pointerId)) {
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        // Two-finger pinch zoom
        if (pointersRef.current.size === 2) {
          const pts = Array.from(pointersRef.current.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (dragRef.current.pinchDist !== null) {
            const delta = (dragRef.current.pinchDist - dist) * 0.035;
            engine.zoomBy(delta);
            wakeLoopRef.current();
          }
          dragRef.current.pinchDist = dist;
          return;
        }

        // Single pointer orbit drag
        if (
          dragRef.current.active &&
          dragRef.current.pointerId === e.pointerId
        ) {
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          dragRef.current.totalMoved += Math.hypot(dx, dy);

          if (dragRef.current.totalMoved > 2) {
            engine.orbitBy(-dx * 0.0072, dy * 0.0056);
            engine.setHoveredPick(null, 0, 0);
            wakeLoopRef.current();
          }
          return;
        }

        // Desktop hover ray-picking
        if (e.pointerType === 'mouse') {
          const rect = canvas.getBoundingClientRect();
          const lx = e.clientX - rect.left;
          const ly = e.clientY - rect.top;
          const pick = engine.pickAt(lx, ly);
          engine.setHoveredPick(pick, lx, ly);
          wakeLoopRef.current();
          canvas.style.cursor =
            pick?.kind === 'tile' ||
            (pick?.kind === 'dice_tray' && snapshotRef.current.canRoll)
              ? 'pointer'
              : 'grab';
        }
      };

      const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        const engine = engineRef.current;
        pointersRef.current.delete(e.pointerId);
        if (canvas && canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }

        if (pointersRef.current.size < 2) {
          dragRef.current.pinchDist = null;
        }

        if (
          dragRef.current.active &&
          dragRef.current.pointerId === e.pointerId
        ) {
          const wasClick =
            dragRef.current.totalMoved <= DRAG_CLICK_THRESHOLD_PX;
          dragRef.current.active = false;
          if (wasClick && canvas && engine) {
            const rect = canvas.getBoundingClientRect();
            const lx = e.clientX - rect.left;
            const ly = e.clientY - rect.top;
            const pick = engine.pickAt(lx, ly);
            if (pick?.kind === 'tile') {
              onSelectTileRef.current(pick.tileId);
            } else if (
              pick?.kind === 'dice_tray' &&
              snapshotRef.current.canRoll
            ) {
              onQuickRollRef.current?.();
            }
          }
        }
      };

      const handlePointerLeave = () => {
        engineRef.current?.setHoveredPick(null, 0, 0);
        wakeLoopRef.current();
      };

      const handleToggleFollow = () => {
        const next = !effectiveFollow;
        setInternalFollow(next);
        onFollowCameraChange?.(next);
        requestWake();
      };

      const handleRotate90 = () => {
        engineRef.current?.rotateQuarterTurn();
        requestWake();
      };

      const handleResetCamera = () => {
        engineRef.current?.resetView();
        requestWake();
      };

      const displayedDice = diceOverride ?? gameState.lastDice ?? [3, 5];
      const diceTotal = displayedDice[0] + displayedDice[1];
      const isDoubles =
        Boolean(diceOverride && diceOverride[0] === diceOverride[1]) ||
        (!diceOverride &&
          Boolean(gameState.lastDice) &&
          gameState.lastDiceWasDoubles);

      return (
        <div
          ref={containerRef}
          className="relative aspect-square w-full select-none overflow-hidden rounded-[20px] border border-amber-500/35 bg-[radial-gradient(ellipse_at_50%_45%,rgba(19,70,54,0.22),rgba(10,16,22,0.06)_72%,transparent)] shadow-xl dark:bg-[radial-gradient(ellipse_at_50%_45%,rgba(22,86,66,0.34),rgba(5,9,14,0.55)_76%)]"
          role="region"
          aria-label="Bàn cờ 3D WebGL2 Tỷ Phú Việt Nam 40 ô"
        >
          {/* Main 3D WebGL2 / Canvas2D Software Fallback Surface */}
          <canvas
            key={engineKey}
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
            aria-label="Khung hình 3D bàn cờ. Kéo để xoay góc nhìn, cuộn để thu phóng, nhấn vào ô đất để xem Sổ Đỏ."
          />

          {/* Compact Top-Right 3D Camera Quick Pills (>= 44x44px hit targets) */}
          <div
            className="pointer-events-auto absolute right-2.5 top-2.5 z-10 flex flex-wrap items-center justify-end gap-1.5"
            role="toolbar"
            aria-label="Điều khiển góc nhìn 3D"
          >
            <button
              type="button"
              onClick={handleToggleFollow}
              aria-pressed={effectiveFollow}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                effectiveFollow
                  ? 'border-amber-400/80 bg-emerald-950/95 text-amber-200'
                  : 'border-amber-500/40 bg-white/95 text-stone-800 hover:bg-amber-50 dark:bg-stone-900/95 dark:text-stone-100 dark:hover:bg-stone-800'
              }`}
              title="Tự động theo dõi lượt đi và xúc xắc"
            >
              <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Tự động theo dõi</span>
            </button>

            <button
              type="button"
              onClick={handleRotate90}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-white/95 px-3 text-xs font-semibold text-stone-800 shadow-md transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:bg-stone-900/95 dark:text-stone-100 dark:hover:bg-stone-800"
              aria-label="Xoay bàn cờ 90 độ"
              title="Xoay 90°"
            >
              <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Xoay 90°</span>
            </button>

            <button
              type="button"
              onClick={handleResetCamera}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-white/95 px-3 text-xs font-semibold text-stone-800 shadow-md transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:bg-stone-900/95 dark:text-stone-100 dark:hover:bg-stone-800"
              aria-label="Đặt lại góc nhìn mặc định"
              title="Đặt lại góc nhìn"
            >
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Đặt lại góc nhìn</span>
            </button>
          </div>

          {/* Bottom Center Quick Roll CTA / Live Dice Readout Pill */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex items-center justify-center px-3">
            {canRoll && onQuickRoll ? (
              <button
                type="button"
                onClick={onQuickRoll}
                disabled={isRollingDice}
                className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full border border-amber-300 bg-gradient-to-r from-emerald-900 via-emerald-800 to-emerald-900 px-5 py-2 text-sm font-bold text-amber-100 shadow-lg transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98] disabled:opacity-60"
              >
                <span>{isRollingDice ? 'Đang tung...' : 'Tung Xúc Xắc'}</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/70 bg-stone-950/95 px-4 py-1.5 text-xs font-semibold text-amber-100 shadow-lg">
                <span>
                  {isRollingDice
                    ? 'Đang tung xúc xắc...'
                    : isDoubles
                      ? `Tung Đôi ${displayedDice[0]}-${displayedDice[1]} (${diceTotal})`
                      : `Xúc xắc: ${displayedDice[0]} + ${displayedDice[1]} = ${diceTotal}`}
                </span>
              </div>
            )}
          </div>

          {/* Zero-setState Projected Hover Tooltip */}
          <div
            ref={tooltipRef}
            style={{ opacity: 0, pointerEvents: 'none' }}
            className="pointer-events-none absolute left-0 top-0 z-20 flex max-w-[240px] flex-col rounded-xl border border-amber-300/80 bg-stone-950/95 px-3 py-1.5 text-center shadow-xl"
            aria-hidden="true"
          >
            <span
              ref={tooltipTitleRef}
              className="truncate text-xs font-bold text-amber-100"
            />
            <span
              ref={tooltipMetaRef}
              className="truncate text-[11px] font-medium text-stone-300"
            />
          </div>

          {/* Zero-setState Projected 3D Event Callout Banner */}
          <div
            ref={calloutRef}
            style={{ opacity: 0, pointerEvents: 'none' }}
            className="pointer-events-none absolute left-0 top-0 z-20"
            aria-hidden="true"
          >
            <span
              ref={calloutMainRef}
              className="text-sm font-black tracking-wide"
            />
            <span
              ref={calloutSubRef}
              className="text-[10px] font-bold uppercase tracking-wider opacity-90"
            />
          </div>

          {/* Accessible Keyboard & Screen-Reader Tile Inspector Fallback */}
          <div className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:bottom-16 focus-within:left-3 focus-within:z-30 focus-within:flex focus-within:max-w-[280px] focus-within:items-center focus-within:gap-2 focus-within:rounded-xl focus-within:border focus-within:border-amber-400 focus-within:bg-stone-950/95 focus-within:p-2 focus-within:text-amber-100">
            <label
              htmlFor="mg-3d-a11y-tile-select"
              className="whitespace-nowrap text-xs font-semibold"
            >
              Chọn ô đất:
            </label>
            <select
              id="mg-3d-a11y-tile-select"
              value={selectedTileId ?? ''}
              onChange={(ev) => {
                const val = Number(ev.target.value);
                if (Number.isInteger(val) && val >= 0 && val < 40) {
                  onSelectTile(val);
                }
              }}
              className="min-h-[44px] rounded-lg border border-amber-500/50 bg-stone-900 px-2 text-xs text-amber-50"
            >
              <option value="">40 ô trên bàn</option>
              {BOARD_TILES.map((tile) => (
                <option key={tile.index} value={tile.index}>
                  {tile.index}. {tile.nameVi}
                </option>
              ))}
            </select>
          </div>
        </div>
      );
    },
  );

MonopolyBoardWebGL3D.displayName = 'MonopolyBoardWebGL3D';

export default MonopolyBoardWebGL3D;
