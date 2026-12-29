import React, { useEffect, useRef } from 'react';

import type { GameSpeed } from '@/lib/minigame/monopoly/types';

import { getGameSpeedMultiplier } from './boardGeometry';
import {
  type CachedDiceGradients,
  type DiePhysics,
  type LandingRing,
  type LightningSpark,
  clampFaceValue,
  createCachedDiceGradients,
  DICE_CUBE_SCALE_W_RATIO,
  DICE_MAX_ELEVATION,
  DICE_REST_Y_RATIO,
  DICE_SIZE_DIMENSIONS,
  makeInitialDie,
  nearestAngleTarget,
  renderDiceScene,
  targetAnglesForFace,
} from './dice3dRenderer';

export interface Dice3DCanvasProps {
  dice: [number, number];
  rolling: boolean;
  /** Optional monotonic roll trigger so local and remote SSE PvP rolls always animate cleanly. */
  diceRollNonce?: number;
  isDoubles?: boolean;
  size?: 'sm' | 'md' | 'lg';
  gameSpeed?: GameSpeed;
  onRollClick?: () => void;
  disabled?: boolean;
  reducedMotion?: boolean;
}

const GRAVITY = -20.5;
const RESTITUTION = 0.48;

export const Dice3DCanvas: React.FC<Dice3DCanvasProps> = React.memo(
  ({
    dice,
    rolling,
    diceRollNonce,
    isDoubles = false,
    size = 'md',
    gameSpeed = 'normal',
    onRollClick,
    disabled = false,
    reducedMotion = false,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const gradCacheRef = useRef<CachedDiceGradients | null>(null);
    const backingRef = useRef<{ w: number; h: number; dpr: number }>({
      w: 0,
      h: 0,
      dpr: 1,
    });
    const isVisibleRef = useRef<boolean>(true);
    const resumeLoopRef = useRef<() => void>(() => undefined);
    const prevNonceRef = useRef<number | undefined>(diceRollNonce);
    const dims = DICE_SIZE_DIMENSIONS[size];
    const [dieA, dieB] = dice;

    const stateRef = useRef<{
      dicePhys: [DiePhysics, DiePhysics];
      rolling: boolean;
      isDoubles: boolean;
      doublesBurst: number;
      rings: LandingRing[];
      sparks: LightningSpark[];
      tumbleHold: number;
      reducedMotion: boolean;
      rafId: number | null;
      lastTime: number;
    }>({
      dicePhys: [makeInitialDie(dice[0], 0), makeInitialDie(dice[1], 1)],
      rolling,
      isDoubles,
      doublesBurst: 0,
      rings: [],
      sparks: [],
      tumbleHold: 0,
      reducedMotion,
      rafId: null,
      lastTime: 0,
    });

    // Pause animation loop cleanly when offscreen via IntersectionObserver
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || typeof IntersectionObserver === 'undefined') return;
      const io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          const wasVisible = isVisibleRef.current;
          isVisibleRef.current = entry.isIntersecting;
          if (!entry.isIntersecting && stateRef.current.rafId !== null) {
            window.cancelAnimationFrame(stateRef.current.rafId);
            stateRef.current.rafId = null;
          } else if (entry.isIntersecting && !wasVisible) {
            resumeLoopRef.current();
          }
        },
        { threshold: 0.02 },
      );
      io.observe(canvas);
      return () => io.disconnect();
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (!gradCacheRef.current || gradCacheRef.current.ctx !== ctx) {
        gradCacheRef.current = createCachedDiceGradients(ctx);
      }
      const grads = gradCacheRef.current;

      const prefersReduced =
        reducedMotion ||
        (typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      const isMobileViewport =
        typeof window !== 'undefined' && window.innerWidth <= 768;
      const rawDpr =
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const dpr = Math.min(rawDpr, isMobileViewport ? 1 : 1.5);
      const targetW = Math.round(dims.w * dpr);
      const targetH = Math.round(dims.h * dpr);

      // NEVER reassign canvas.width / canvas.height unless dimensions or DPR actually changed
      if (
        backingRef.current.w !== targetW ||
        backingRef.current.h !== targetH ||
        backingRef.current.dpr !== dpr
      ) {
        canvas.width = targetW;
        canvas.height = targetH;
        backingRef.current = { w: targetW, h: targetH, dpr };
      }

      const st = stateRef.current;
      const wasRolling = st.rolling;
      st.rolling = rolling;
      st.isDoubles = isDoubles;
      st.reducedMotion = prefersReduced;

      const d0 = clampFaceValue(dieA);
      const d1 = clampFaceValue(dieB);
      const valueChanged =
        st.dicePhys[0].value !== d0 || st.dicePhys[1].value !== d1;
      const nonceChanged =
        typeof diceRollNonce === 'number' &&
        diceRollNonce !== prevNonceRef.current;
      prevNonceRef.current = diceRollNonce;

      const t0 = targetAnglesForFace(d0, 0);
      const t1 = targetAnglesForFace(d1, 1);
      st.dicePhys[0].value = d0;
      st.dicePhys[1].value = d1;

      const speedMult = getGameSpeedMultiplier(gameSpeed);
      const launchPhysicsToss = (holdSeconds: number) => {
        const p0 = st.dicePhys[0];
        const p1 = st.dicePhys[1];
        p0.elevation = 0.22;
        p0.vz = 5.0;
        p0.offsetX = -0.32;
        p0.offsetY = 0.09;
        p0.vx = 1.38;
        p0.vy = -0.34;
        p0.bounces = 0;
        p0.vrx = 11.4;
        p0.vry = 14.2;
        p0.vrz = 7.6;

        p1.elevation = 0.28;
        p1.vz = 5.5;
        p1.offsetX = 0.34;
        p1.offsetY = -0.09;
        p1.vx = -1.44;
        p1.vy = 0.36;
        p1.bounces = 0;
        p1.vrx = -12.6;
        p1.vry = 12.8;
        p1.vrz = -8.4;

        st.tumbleHold = holdSeconds;
      };

      const spawnDoublesFlare = () => {
        st.doublesBurst = 1.0;
        st.rings.push({
          cx: dims.w * 0.5,
          cy: dims.h * 0.56,
          progress: 0,
          isDoubles: true,
        });
        st.sparks = Array.from({ length: 12 }, (_, idx) => ({
          angle: (idx / 12) * Math.PI * 2 + 0.15,
          radius: dims.h * 0.12,
          speed: dims.w * (0.42 + (idx % 3) * 0.12),
          life: 1,
        }));
      };

      const lockTargets = () => {
        st.dicePhys[0].targetRx = nearestAngleTarget(st.dicePhys[0].rx, t0.rx);
        st.dicePhys[0].targetRy = nearestAngleTarget(st.dicePhys[0].ry, t0.ry);
        st.dicePhys[0].targetRz = nearestAngleTarget(st.dicePhys[0].rz, t0.rz);
        st.dicePhys[1].targetRx = nearestAngleTarget(st.dicePhys[1].rx, t1.rx);
        st.dicePhys[1].targetRy = nearestAngleTarget(st.dicePhys[1].ry, t1.ry);
        st.dicePhys[1].targetRz = nearestAngleTarget(st.dicePhys[1].rz, t1.rz);
      };

      if (prefersReduced) {
        st.dicePhys[0] = makeInitialDie(d0, 0);
        st.dicePhys[1] = makeInitialDie(d1, 1);
        st.doublesBurst = 0;
        st.rings = [];
        st.sparks = [];
        st.tumbleHold = 0;
      } else if (rolling) {
        if (!wasRolling || nonceChanged) {
          launchPhysicsToss(0.5);
        }
      } else if (nonceChanged || valueChanged) {
        if (!wasRolling) {
          launchPhysicsToss(0.54);
        }
        lockTargets();
        if (isDoubles) spawnDoublesFlare();
      } else if (wasRolling) {
        lockTargets();
        if (isDoubles) spawnDoublesFlare();
      }

      const paint = () => {
        renderDiceScene(
          ctx,
          dims,
          dpr,
          st.dicePhys,
          st.doublesBurst,
          st.rings,
          st.sparks,
          grads,
        );
      };

      const tick = (now: number) => {
        st.rafId = null;
        if (
          (typeof document !== 'undefined' && document.hidden) ||
          !isVisibleRef.current
        ) {
          return;
        }

        const rawDt = st.lastTime
          ? Math.min(0.05, Math.max(0.004, (now - st.lastTime) / 1000))
          : 0.016;
        st.lastTime = now;
        // Scale physics step cleanly by gameSpeed so normal settles ~1,050ms
        const dt = rawDt / speedMult;

        let stillAnimating = false;
        const cubeScale = dims.w * DICE_CUBE_SCALE_W_RATIO;
        const cy = dims.h * DICE_REST_Y_RATIO;
        const gap = dims.w * 0.225;
        const baseCenters = [dims.w * 0.5 - gap, dims.w * 0.5 + gap];

        if (st.tumbleHold > 0) {
          st.tumbleHold = Math.max(0, st.tumbleHold - dt);
        }

        const activeTumble = st.rolling || st.tumbleHold > 0;

        if (!st.reducedMotion) {
          for (let i = 0; i < 2; i += 1) {
            const die = st.dicePhys[i];
            const target = i === 0 ? t0 : t1;

            if (
              activeTumble ||
              die.elevation > 0.004 ||
              Math.abs(die.vz) > 0.18
            ) {
              stillAnimating = true;
              die.vz += GRAVITY * dt;
              die.elevation += die.vz * dt;
              if (die.elevation > DICE_MAX_ELEVATION) {
                die.elevation = DICE_MAX_ELEVATION;
                if (die.vz > 0) die.vz = 0;
              }

              if (die.elevation <= 0) {
                die.elevation = 0;
                if (activeTumble) {
                  die.vz = 4.9 + i * 0.55;
                  die.vx = (i === 0 ? -1 : 1) * 0.52;
                  st.rings.push({
                    cx: baseCenters[i] + die.offsetX * cubeScale,
                    cy: cy + cubeScale * 1.05,
                    progress: 0,
                    isDoubles: false,
                  });
                } else if (die.bounces < 3 && Math.abs(die.vz) > 1.05) {
                  die.bounces += 1;
                  die.vz = Math.abs(die.vz) * RESTITUTION;
                  die.vx += (i === 0 ? -0.42 : 0.42) / die.bounces;
                  die.vrx *= 0.48;
                  die.vry *= 0.48;
                  die.vrz *= 0.48;
                  st.rings.push({
                    cx: baseCenters[i] + die.offsetX * cubeScale,
                    cy: cy + cubeScale * 1.08,
                    progress: 0,
                    isDoubles: false,
                  });
                } else {
                  die.vz = 0;
                  die.bounces = 3;
                }
              }
            }

            const springPos = 1 - Math.exp(-8.5 * dt);
            die.offsetX += die.vx * dt;
            die.offsetY += die.vy * dt;
            die.vx *= Math.exp(-6.2 * dt);
            die.vy *= Math.exp(-6.2 * dt);
            if (!activeTumble) {
              die.offsetX *= 1 - springPos;
              die.offsetY *= 1 - springPos;
            } else {
              die.offsetX = Math.max(-0.42, Math.min(0.42, die.offsetX));
              die.offsetY = Math.max(-0.26, Math.min(0.26, die.offsetY));
            }

            if (activeTumble) {
              stillAnimating = true;
              die.rx += die.vrx * dt;
              die.ry += die.vry * dt;
              die.rz += die.vrz * dt;
              die.targetRx = nearestAngleTarget(die.rx, target.rx);
              die.targetRy = nearestAngleTarget(die.ry, target.ry);
              die.targetRz = nearestAngleTarget(die.rz, target.rz);
            } else {
              const lockRate = die.bounces >= 1 ? 8.8 : 4.6;
              const springRot = 1 - Math.exp(-lockRate * dt);
              const drx = die.targetRx - die.rx;
              const dry = die.targetRy - die.ry;
              const drz = die.targetRz - die.rz;
              die.rx += drx * springRot;
              die.ry += dry * springRot;
              die.rz += drz * springRot;

              if (
                Math.abs(drx) > 0.004 ||
                Math.abs(dry) > 0.004 ||
                Math.abs(drz) > 0.004 ||
                Math.abs(die.offsetX) > 0.004 ||
                Math.abs(die.offsetY) > 0.004 ||
                die.elevation > 0.004
              ) {
                stillAnimating = true;
              } else {
                die.rx = die.targetRx;
                die.ry = die.targetRy;
                die.rz = die.targetRz;
                die.offsetX = 0;
                die.offsetY = 0;
                die.elevation = 0;
              }
            }
          }

          for (let i = st.rings.length - 1; i >= 0; i -= 1) {
            st.rings[i].progress += dt * (st.rings[i].isDoubles ? 1.55 : 2.3);
            if (st.rings[i].progress >= 1) st.rings.splice(i, 1);
            else stillAnimating = true;
          }

          for (let i = st.sparks.length - 1; i >= 0; i -= 1) {
            const sp = st.sparks[i];
            sp.radius += sp.speed * dt;
            sp.life -= dt * 2.1;
            if (sp.life <= 0) st.sparks.splice(i, 1);
            else stillAnimating = true;
          }

          if (st.doublesBurst > 0.01) {
            st.doublesBurst = Math.max(0, st.doublesBurst - dt * 1.25);
            stillAnimating = true;
          }
        }

        paint();

        if (stillAnimating) {
          st.rafId = window.requestAnimationFrame(tick);
        } else {
          st.lastTime = 0;
        }
      };

      const startLoop = () => {
        st.lastTime = 0;
        if (st.rafId !== null) window.cancelAnimationFrame(st.rafId);
        st.rafId = window.requestAnimationFrame(tick);
      };

      const resumeIfPending = () => {
        if (
          !prefersReduced &&
          isVisibleRef.current &&
          !(typeof document !== 'undefined' && document.hidden) &&
          (st.rolling ||
            st.tumbleHold > 0 ||
            st.rings.length > 0 ||
            st.sparks.length > 0 ||
            st.doublesBurst > 0 ||
            st.dicePhys[0].elevation > 0.004 ||
            st.dicePhys[1].elevation > 0.004)
        ) {
          startLoop();
        }
      };
      resumeLoopRef.current = resumeIfPending;

      const onVisibilityChange = () => {
        if (document.hidden) {
          if (st.rafId !== null) {
            window.cancelAnimationFrame(st.rafId);
            st.rafId = null;
          }
        } else {
          resumeIfPending();
        }
      };

      paint();
      const needsMotion =
        !prefersReduced &&
        (rolling ||
          st.tumbleHold > 0 ||
          valueChanged ||
          nonceChanged ||
          wasRolling ||
          st.rings.length > 0 ||
          st.doublesBurst > 0);
      if (needsMotion) {
        startLoop();
      }

      document.addEventListener('visibilitychange', onVisibilityChange);
      return () => {
        resumeLoopRef.current = () => undefined;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (st.rafId !== null) {
          window.cancelAnimationFrame(st.rafId);
          st.rafId = null;
        }
      };
    }, [
      dieA,
      dieB,
      rolling,
      diceRollNonce,
      isDoubles,
      dims,
      gameSpeed,
      reducedMotion,
    ]);

    const total = clampFaceValue(dice[0]) + clampFaceValue(dice[1]);
    const ariaLabel = rolling
      ? 'Đang tung xúc xắc'
      : `Xúc xắc: ${dice[0]} và ${dice[1]}, tổng ${total}${
          isDoubles ? ' (Tung đôi)' : ''
        }`;

    const isInteractive = Boolean(onRollClick);

    return (
      <div
        className={`mg-dice-tray mg-dice-tray--${size} ${
          isInteractive ? 'mg-dice-tray--interactive' : ''
        } ${isDoubles && !rolling ? 'mg-dice-tray--doubles' : ''} ${
          rolling ? 'mg-dice-tray--rolling' : ''
        } ${disabled ? 'mg-dice-tray--disabled' : ''}`}
        role={isInteractive ? undefined : 'img'}
        aria-label={isInteractive ? undefined : ariaLabel}
      >
        <canvas
          ref={canvasRef}
          width={dims.w}
          height={dims.h}
          style={{ width: `${dims.w}px`, height: `${dims.h}px` }}
          className="mg-dice-canvas"
          aria-hidden={isInteractive ? true : undefined}
        />
        {isInteractive ? (
          <button
            type="button"
            className="mg-dice-hit-btn"
            onClick={onRollClick}
            disabled={disabled}
            aria-label={
              disabled ? ariaLabel : `${ariaLabel}. Nhấn để tung xúc xắc`
            }
          />
        ) : null}
      </div>
    );
  },
);

Dice3DCanvas.displayName = 'Dice3DCanvas';
