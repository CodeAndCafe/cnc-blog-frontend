import React, { useEffect, useRef } from 'react';

import type {
  ColorGroup,
  GameEvent,
  GameSpeed,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';

import {
  emitCardMoodResolutionFx,
  emitCardSpotlightAmbientSpark,
  emitCardSpotlightFx,
} from './boardCardFx';
import {
  type FxEngineState,
  computeMonopolyKeys,
  createFxEngineState,
  emitFxForEvent,
  emitMonopolyBurst,
  emitVictoryFireworks,
  hasFxWork,
  stepAndDrawFxFrame,
} from './boardFxEngine';
import { type BoardCardSpotlight, getTileSlot } from './boardGeometry';

export interface BoardFxCanvasProps {
  gameState: MonopolyGameState;
  recentEvents: GameEvent[];
  gameSpeed?: GameSpeed;
  cardSpotlight?: BoardCardSpotlight | null;
  reducedMotion?: boolean;
}

function isReducedMotionActive(reducedMotion: boolean): boolean {
  return (
    reducedMotion ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

export const BoardFxCanvas: React.FC<BoardFxCanvasProps> = React.memo(
  ({ gameState, recentEvents, cardSpotlight, reducedMotion = false }) => {
    const isSpotlightControlled = cardSpotlight !== undefined;
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const seenSeqsRef = useRef<Set<number> | null>(null);
    const prevMonopoliesRef = useRef<Set<string> | null>(null);
    const prevPhaseRef = useRef<string>(gameState.phase);
    const lastSpotlightSigRef = useRef<string>('');
    const activeSpotlightRef = useRef<BoardCardSpotlight | null>(null);
    const spotlightSparkCooldownRef = useRef<number>(0);
    const reducedMotionRef = useRef<boolean>(reducedMotion);
    const engineRef = useRef<FxEngineState>(createFxEngineState());
    const kickLoopRef = useRef<() => void>(() => undefined);

    reducedMotionRef.current = reducedMotion;

    // Canvas DPR-capped lifecycle + ResizeObserver + IntersectionObserver + visibility pause
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const eng = engineRef.current;

      const syncCanvasSize = () => {
        const rect = canvas.getBoundingClientRect();
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        if (w <= 0 || h <= 0) return;

        const isMobile =
          typeof window !== 'undefined' && window.innerWidth <= 768;
        const rawDpr =
          typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const dpr = Math.min(rawDpr, isMobile ? 1 : 1.5);
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);

        if (
          canvas.width !== targetW ||
          canvas.height !== targetH ||
          eng.dpr !== dpr
        ) {
          canvas.width = targetW;
          canvas.height = targetH;
          eng.width = w;
          eng.height = h;
          eng.dpr = dpr;
        }
      };

      const hasSpotlightAmbient = (): boolean => {
        const spot = activeSpotlightRef.current;
        return Boolean(
          spot &&
            (spot.stage === 'glow' || spot.stage === 'roulette') &&
            !isReducedMotionActive(reducedMotionRef.current),
        );
      };

      const tick = (now: number) => {
        eng.rafId = null;
        if (
          (typeof document !== 'undefined' && document.hidden) ||
          !eng.visible
        ) {
          return;
        }

        const dt = eng.lastTime
          ? Math.min(0.05, Math.max(0.004, (now - eng.lastTime) / 1000))
          : 0.016;
        eng.lastTime = now;

        const spot = activeSpotlightRef.current;
        if (
          spot &&
          (spot.stage === 'glow' || spot.stage === 'roulette') &&
          !isReducedMotionActive(reducedMotionRef.current)
        ) {
          spotlightSparkCooldownRef.current -= dt;
          if (spotlightSparkCooldownRef.current <= 0) {
            emitCardSpotlightAmbientSpark(eng, spot.deck, spot.tileIndex);
            spotlightSparkCooldownRef.current = 0.24;
          }
        }

        stepAndDrawFxFrame(ctx, eng, dt);

        if (hasFxWork(eng) || hasSpotlightAmbient()) {
          eng.rafId = window.requestAnimationFrame(tick);
        } else {
          // 0% CPU sleep when all particle queues are empty
          eng.lastTime = 0;
        }
      };

      const startLoop = () => {
        syncCanvasSize();
        if ((!hasFxWork(eng) && !hasSpotlightAmbient()) || eng.rafId !== null) {
          return;
        }
        if (
          (typeof document !== 'undefined' && document.hidden) ||
          !eng.visible
        ) {
          return;
        }
        eng.lastTime = 0;
        eng.rafId = window.requestAnimationFrame(tick);
      };

      kickLoopRef.current = startLoop;
      syncCanvasSize();

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(syncCanvasSize);
        ro.observe(canvas);
      }

      let io: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            eng.visible = entry.isIntersecting;
            if (!eng.visible && eng.rafId !== null) {
              window.cancelAnimationFrame(eng.rafId);
              eng.rafId = null;
            } else if (
              eng.visible &&
              (hasFxWork(eng) || hasSpotlightAmbient())
            ) {
              startLoop();
            }
          },
          { threshold: 0.02 },
        );
        io.observe(canvas);
      }

      const onVisibility = () => {
        if (document.hidden) {
          if (eng.rafId !== null) {
            window.cancelAnimationFrame(eng.rafId);
            eng.rafId = null;
          }
        } else if (hasFxWork(eng) || hasSpotlightAmbient()) {
          startLoop();
        }
      };

      document.addEventListener('visibilitychange', onVisibility);
      return () => {
        document.removeEventListener('visibilitychange', onVisibility);
        ro?.disconnect();
        io?.disconnect();
        if (eng.rafId !== null) {
          window.cancelAnimationFrame(eng.rafId);
          eng.rafId = null;
        }
      };
    }, []);

    // Spotlight tile & deck glow + Positive/Negative card reveal explosions
    useEffect(() => {
      activeSpotlightRef.current = cardSpotlight ?? null;
      if (!cardSpotlight) {
        lastSpotlightSigRef.current = '';
        return;
      }

      if (isReducedMotionActive(reducedMotion)) return;

      const sig = `${cardSpotlight.deck}:${cardSpotlight.tileIndex}:${cardSpotlight.stage}:${cardSpotlight.sentiment ?? ''}`;
      if (sig === lastSpotlightSigRef.current) return;
      lastSpotlightSigRef.current = sig;

      const canvas = canvasRef.current;
      const eng = engineRef.current;
      if (canvas && (eng.width <= 0 || eng.height <= 0)) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          eng.width = Math.round(rect.width);
          eng.height = Math.round(rect.height);
        }
      }

      if (
        cardSpotlight.stage === 'glow' ||
        cardSpotlight.stage === 'roulette'
      ) {
        emitCardSpotlightFx(eng, cardSpotlight.deck, cardSpotlight.tileIndex);
        spotlightSparkCooldownRef.current = 0.22;
        kickLoopRef.current();
      } else if (cardSpotlight.stage === 'reveal') {
        const slot = getTileSlot(cardSpotlight.tileIndex);
        const sentiment =
          cardSpotlight.sentiment ??
          gameState.lastDrawnCard?.sentiment ??
          gameState.lastDrawnCard?.card.sentiment ??
          'neutral';
        emitCardMoodResolutionFx(eng, slot.centerX, slot.centerY, sentiment);
        kickLoopRef.current();
      }
    }, [
      cardSpotlight,
      gameState.lastDrawnCard?.card.sentiment,
      gameState.lastDrawnCard?.sentiment,
      reducedMotion,
    ]);

    // Trigger VFX automatically from newly arriving recentEvents
    useEffect(() => {
      if (seenSeqsRef.current === null) {
        seenSeqsRef.current = new Set(recentEvents.map((e) => e.seq));
        return;
      }

      if (isReducedMotionActive(reducedMotion)) {
        for (const ev of recentEvents) {
          seenSeqsRef.current.add(ev.seq);
        }
        return;
      }

      const canvas = canvasRef.current;
      const eng = engineRef.current;
      if (canvas && (eng.width <= 0 || eng.height <= 0)) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          eng.width = Math.round(rect.width);
          eng.height = Math.round(rect.height);
        }
      }

      let spawnedAny = false;
      for (const ev of recentEvents) {
        if (seenSeqsRef.current.has(ev.seq)) continue;
        seenSeqsRef.current.add(ev.seq);
        if (
          emitFxForEvent(eng, gameState, ev, {
            deferCardFxToSpotlight: isSpotlightControlled,
          })
        ) {
          spawnedAny = true;
        }
      }

      if (spawnedAny) {
        kickLoopRef.current();
      }
    }, [gameState, isSpotlightControlled, recentEvents, reducedMotion]);

    // Newly completed Color Monopolies -> golden shockwaves + sparkles
    useEffect(() => {
      const current = computeMonopolyKeys(gameState.properties);
      if (prevMonopoliesRef.current === null) {
        prevMonopoliesRef.current = current;
        return;
      }

      if (!isReducedMotionActive(reducedMotion)) {
        const prevSet = prevMonopoliesRef.current;
        let spawned = false;
        current.forEach((key) => {
          if (prevSet.has(key)) return;
          const group = key.split(':')[1] as ColorGroup;
          emitMonopolyBurst(engineRef.current, group);
          spawned = true;
        });
        if (spawned) {
          kickLoopRef.current();
        }
      }

      prevMonopoliesRef.current = current;
    }, [gameState.properties, reducedMotion]);

    // Victory fireworks & confetti bursts on game_over
    useEffect(() => {
      const wasGameOver = prevPhaseRef.current === 'game_over';
      prevPhaseRef.current = gameState.phase;
      if (wasGameOver || gameState.phase !== 'game_over') return;
      if (isReducedMotionActive(reducedMotion)) return;

      emitVictoryFireworks(engineRef.current);
      kickLoopRef.current();
    }, [gameState.phase, reducedMotion]);

    return (
      <canvas ref={canvasRef} className="mg-fx-canvas" aria-hidden="true" />
    );
  },
);

BoardFxCanvas.displayName = 'BoardFxCanvas';
