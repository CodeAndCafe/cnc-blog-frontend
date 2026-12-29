import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { TOKEN_BY_ID } from '@/lib/minigame/monopoly/boardData';
import { playMonopolySfx } from '@/lib/minigame/monopoly/soundFx';
import type { GameSpeed, PlayerState } from '@/lib/minigame/monopoly/types';

import {
  BOARD_MEDIA,
  buildPerimeterPathTiles,
  getGameSpeedMultiplier,
  getPlayerAccentColor,
  getTokenBoardCoord,
  getTokenFinalLandingPauseMs,
  getTokenHopStepMs,
} from './boardGeometry';
import { TokenVectorFallback } from './TokenAvatar';

export interface BoardTokenLayerProps {
  players: PlayerState[];
  activePlayerId?: string | null;
  localPlayerId?: string | null;
  gameSpeed?: GameSpeed;
  reducedMotion?: boolean;
}

interface HopStep {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  durationMs: number;
  isJailArc: boolean;
  stepIndex: number;
  isFinal: boolean;
}

interface TokenMotionState {
  currentX: number;
  currentY: number;
  lastTile: number;
  lastInJail: boolean;
  queue: HopStep[];
  stepElapsedMs: number;
  settleUntil: number;
  sparkleUntil: number;
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const BoardTokenLayer: React.FC<BoardTokenLayerProps> = React.memo(
  ({
    players,
    activePlayerId,
    localPlayerId,
    gameSpeed = 'normal',
    reducedMotion = false,
  }) => {
    const [failedImages, setFailedImages] = useState<Record<string, boolean>>(
      {},
    );
    const layerRef = useRef<HTMLDivElement | null>(null);
    const layerSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
    const isVisibleRef = useRef<boolean>(true);
    const resumeLoopRef = useRef<() => void>(() => undefined);
    const tokenNodeMapRef = useRef<Record<string, HTMLDivElement | null>>({});
    const shadowNodeMapRef = useRef<Record<string, HTMLSpanElement | null>>({});
    const bodyNodeMapRef = useRef<Record<string, HTMLSpanElement | null>>({});
    const sparkleNodeMapRef = useRef<Record<string, HTMLSpanElement | null>>(
      {},
    );
    const motionMapRef = useRef<Record<string, TokenMotionState>>({});
    const rafIdRef = useRef<number | null>(null);
    const lastFrameRef = useRef<number>(0);

    const livePlayers = useMemo(
      () => players.filter((p) => !p.bankrupt),
      [players],
    );

    // Compute exact non-overlapping destination slot for every live player
    const targetCoords = useMemo(() => {
      const groups = new Map<string, PlayerState[]>();
      for (const p of livePlayers) {
        const key = `${p.position}:${p.inJail ? 'jail' : 'free'}`;
        const list = groups.get(key) ?? [];
        list.push(p);
        groups.set(key, list);
      }

      const map: Record<string, { x: number; y: number }> = {};
      groups.forEach((list) => {
        list.forEach((player, idx) => {
          map[player.id] = getTokenBoardCoord(
            player.position,
            player.inJail,
            idx,
            list.length,
          );
        });
      });
      return map;
    }, [livePlayers]);

    const applyTokenTransform = (
      id: string,
      pctX: number,
      pctY: number,
    ): void => {
      const wrapper = tokenNodeMapRef.current[id];
      if (!wrapper) return;
      const { w, h } = layerSizeRef.current;
      if (w > 0 && h > 0) {
        const pxX = (pctX / 100) * w;
        const pxY = (pctY / 100) * h;
        wrapper.style.transform = `translate3d(${pxX.toFixed(1)}px, ${pxY.toFixed(1)}px, 0)`;
      }
    };

    const syncAllTokenPositions = (): void => {
      const motionMap = motionMapRef.current;
      for (const player of livePlayers) {
        const st = motionMap[player.id];
        const coord = st
          ? { x: st.currentX, y: st.currentY }
          : (targetCoords[player.id] ?? { x: 93.6, y: 93.6 });
        applyTokenTransform(player.id, coord.x, coord.y);
      }
    };

    const syncAllTokenPositionsRef = useRef<() => void>(() => undefined);
    syncAllTokenPositionsRef.current = syncAllTokenPositions;

    // Track container pixel size for pure compositor translate3d(Xpx, Ypx, 0)
    useIsomorphicLayoutEffect(() => {
      const layer = layerRef.current;
      if (!layer) return;

      const measure = () => {
        const w = layer.clientWidth;
        const h = layer.clientHeight;
        if (w > 0 && h > 0) {
          layerSizeRef.current = { w, h };
          syncAllTokenPositionsRef.current();
        }
      };

      measure();

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(measure);
        ro.observe(layer);
      }

      let io: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            const wasVisible = isVisibleRef.current;
            isVisibleRef.current = entry.isIntersecting;
            if (!entry.isIntersecting && rafIdRef.current !== null) {
              window.cancelAnimationFrame(rafIdRef.current);
              rafIdRef.current = null;
            } else if (entry.isIntersecting && !wasVisible) {
              resumeLoopRef.current();
            }
          },
          { threshold: 0.02 },
        );
        io.observe(layer);
      }

      return () => {
        ro?.disconnect();
        io?.disconnect();
      };
    }, []);

    useEffect(() => {
      const layer = layerRef.current;
      if (layer && layer.clientWidth > 0 && layer.clientHeight > 0) {
        layerSizeRef.current = { w: layer.clientWidth, h: layer.clientHeight };
      }

      const prefersReduced =
        reducedMotion ||
        (typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      const motionMap = motionMapRef.current;
      const activeIds = new Set(livePlayers.map((p) => p.id));

      for (const id of Object.keys(motionMap)) {
        if (!activeIds.has(id)) {
          delete motionMap[id];
        }
      }

      let hasPendingMotion = false;

      for (const player of livePlayers) {
        const dest = targetCoords[player.id] ?? { x: 93.6, y: 93.6 };
        const existing = motionMap[player.id];

        if (!existing) {
          motionMap[player.id] = {
            currentX: dest.x,
            currentY: dest.y,
            lastTile: player.position,
            lastInJail: player.inJail,
            queue: [],
            stepElapsedMs: 0,
            settleUntil: 0,
            sparkleUntil: 0,
          };
          applyTokenTransform(player.id, dest.x, dest.y);
          continue;
        }

        const tileChanged = existing.lastTile !== player.position;
        const jailChanged = existing.lastInJail !== player.inJail;
        const slotShifted =
          Math.hypot(dest.x - existing.currentX, dest.y - existing.currentY) >
          0.15;

        if (prefersReduced) {
          existing.currentX = dest.x;
          existing.currentY = dest.y;
          existing.lastTile = player.position;
          existing.lastInJail = player.inJail;
          existing.queue = [];
          existing.stepElapsedMs = 0;
          existing.settleUntil = 0;
          existing.sparkleUntil = 0;
          applyTokenTransform(player.id, dest.x, dest.y);
          continue;
        }

        if (tileChanged || jailChanged) {
          const isJailJump = player.inJail && player.position === 10;
          const pathTiles = buildPerimeterPathTiles(
            existing.lastTile,
            player.position,
            player.inJail,
          );
          const queue: HopStep[] = [];
          let cursorX = existing.currentX;
          let cursorY = existing.currentY;

          const speedMult = getGameSpeedMultiplier(gameSpeed);
          if (pathTiles.length === 0) {
            queue.push({
              fromX: cursorX,
              fromY: cursorY,
              toX: dest.x,
              toY: dest.y,
              durationMs: Math.round(190 * speedMult),
              isJailArc: false,
              stepIndex: 0,
              isFinal: true,
            });
          } else {
            const stepDur = getTokenHopStepMs(
              pathTiles.length,
              isJailJump,
              gameSpeed,
            );
            const finalLandingBonus = getTokenFinalLandingPauseMs(gameSpeed);
            pathTiles.forEach((tileIdx, stepIdx) => {
              const isFinal = stepIdx === pathTiles.length - 1;
              const waypoint = isFinal
                ? dest
                : getTokenBoardCoord(tileIdx, false, 0, 1);
              queue.push({
                fromX: cursorX,
                fromY: cursorY,
                toX: waypoint.x,
                toY: waypoint.y,
                durationMs: isFinal ? stepDur + finalLandingBonus : stepDur,
                isJailArc: isJailJump,
                stepIndex: stepIdx,
                isFinal,
              });
              cursorX = waypoint.x;
              cursorY = waypoint.y;
            });
          }

          existing.queue = queue;
          existing.stepElapsedMs = 0;
          existing.settleUntil = 0;
          existing.lastTile = player.position;
          existing.lastInJail = player.inJail;
          hasPendingMotion = true;
        } else if (slotShifted && existing.queue.length === 0) {
          existing.queue = [
            {
              fromX: existing.currentX,
              fromY: existing.currentY,
              toX: dest.x,
              toY: dest.y,
              durationMs: Math.round(170 * getGameSpeedMultiplier(gameSpeed)),
              isJailArc: false,
              stepIndex: -1,
              isFinal: true,
            },
          ];
          existing.stepElapsedMs = 0;
          hasPendingMotion = true;
        } else if (
          existing.queue.length > 0 ||
          existing.settleUntil > 0 ||
          existing.sparkleUntil > 0
        ) {
          hasPendingMotion = true;
        } else {
          applyTokenTransform(player.id, existing.currentX, existing.currentY);
        }
      }

      if (!hasPendingMotion || prefersReduced) {
        return;
      }

      const tick = (now: number) => {
        rafIdRef.current = null;
        if (
          (typeof document !== 'undefined' && document.hidden) ||
          !isVisibleRef.current
        ) {
          return;
        }

        const dtMs = lastFrameRef.current
          ? Math.min(48, Math.max(4, now - lastFrameRef.current))
          : 16;
        lastFrameRef.current = now;

        let anyActive = false;

        for (const [id, st] of Object.entries(motionMap)) {
          const body = bodyNodeMapRef.current[id];
          const shadow = shadowNodeMapRef.current[id];
          const sparkle = sparkleNodeMapRef.current[id];

          if (st.queue.length > 0) {
            anyActive = true;
            const step = st.queue[0];
            st.stepElapsedMs += dtMs;
            const rawT = Math.min(1, st.stepElapsedMs / step.durationMs);

            // Smooth ease-in-out cubic horizontally along board edge
            const easeT =
              rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
            const x = step.fromX + (step.toX - step.fromX) * easeT;
            const y = step.fromY + (step.toY - step.fromY) * easeT;

            // Generous parabolic lift + tactile squash-and-stretch
            const hopArc = Math.sin(rawT * Math.PI);
            const maxLift = step.isJailArc ? 38 : 26;
            const liftPx = hopArc * maxLift;

            let scaleX = 1;
            let scaleY = 1;
            if (rawT < 0.14) {
              // Brief launch anticipation squash
              const p = Math.sin((rawT / 0.14) * Math.PI);
              scaleX = 1 + 0.11 * p;
              scaleY = 1 - 0.11 * p;
            } else if (rawT > 0.86) {
              // Touchdown impact squash
              const p = (rawT - 0.86) / 0.14;
              scaleX = 1 + 0.16 * p;
              scaleY = 1 - 0.16 * p;
            } else {
              // Mid-air vertical stretch
              scaleX = 1 - 0.08 * hopArc;
              scaleY = 1 + 0.13 * hopArc;
            }

            const dx = step.toX - step.fromX;
            const leanDeg =
              Math.max(-9, Math.min(9, dx * 0.65)) * hopArc * (1 - rawT * 0.4);

            st.currentX = x;
            st.currentY = y;
            applyTokenTransform(id, x, y);

            if (body) {
              body.style.transform = `translate3d(0, ${(-liftPx).toFixed(1)}px, 0) rotate(${leanDeg.toFixed(1)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
            }
            if (shadow) {
              const sx = 1 + hopArc * 0.34;
              const sy = 1 - hopArc * 0.22;
              const op = Math.max(0.14, 0.52 - hopArc * 0.28);
              shadow.style.transform = `scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`;
              shadow.style.opacity = op.toFixed(2);
            }

            if (rawT >= 1) {
              if (step.stepIndex >= 0 && !step.isJailArc) {
                playMonopolySfx('token_step', { stepIndex: step.stepIndex });
              }
              st.queue.shift();
              st.stepElapsedMs = 0;
              if (st.queue.length === 0) {
                const settleDur = Math.round(
                  260 * getGameSpeedMultiplier(gameSpeed),
                );
                st.settleUntil = now + settleDur;
                st.sparkleUntil =
                  now + Math.round(520 * getGameSpeedMultiplier(gameSpeed));
              }
            }
          } else if (st.settleUntil > now) {
            // Elastic spring rebound after final tile touchdown
            anyActive = true;
            const settleDur = Math.round(
              260 * getGameSpeedMultiplier(gameSpeed),
            );
            const prog = Math.max(
              0,
              Math.min(1, 1 - (st.settleUntil - now) / settleDur),
            );
            const decay = Math.exp(-5.5 * prog);
            const osc = Math.cos(prog * Math.PI * 2.2) * decay;
            const sx = 1 + 0.15 * osc;
            const sy = 1 - 0.15 * osc;
            if (body) {
              body.style.transform = `translate3d(0, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
            }
            if (shadow) {
              shadow.style.transform = `scale(${(1 + 0.1 * osc).toFixed(2)}, 1)`;
              shadow.style.opacity = '0.5';
            }
          } else if (st.settleUntil > 0) {
            st.settleUntil = 0;
            if (body) {
              body.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';
            }
            if (shadow) {
              shadow.style.transform = 'scale(1, 1)';
              shadow.style.opacity = '0.5';
            }
          }

          if (sparkle) {
            if (st.sparkleUntil > now) {
              anyActive = true;
              const remain = (st.sparkleUntil - now) / 460;
              const prog = 1 - remain;
              sparkle.style.opacity = (remain * 0.95).toFixed(2);
              sparkle.style.transform = `scale(${(0.55 + prog * 1.35).toFixed(2)})`;
            } else if (st.sparkleUntil > 0) {
              st.sparkleUntil = 0;
              sparkle.style.opacity = '0';
            }
          }
        }

        if (anyActive) {
          rafIdRef.current = window.requestAnimationFrame(tick);
        }
      };

      const startLoop = () => {
        lastFrameRef.current = 0;
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
        }
        rafIdRef.current = window.requestAnimationFrame(tick);
      };

      resumeLoopRef.current = () => {
        const hasPending = Object.values(motionMap).some(
          (st) =>
            st.queue.length > 0 || st.settleUntil > 0 || st.sparkleUntil > 0,
        );
        if (hasPending) startLoop();
      };

      const onVisibility = () => {
        if (document.hidden) {
          if (rafIdRef.current !== null) {
            window.cancelAnimationFrame(rafIdRef.current);
            rafIdRef.current = null;
          }
        } else {
          resumeLoopRef.current();
        }
      };

      startLoop();
      document.addEventListener('visibilitychange', onVisibility);
      return () => {
        resumeLoopRef.current = () => undefined;
        document.removeEventListener('visibilitychange', onVisibility);
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      };
    }, [gameSpeed, livePlayers, targetCoords, reducedMotion]);

    return (
      <div
        ref={layerRef}
        className="mg-token-layer"
        aria-label="Quân cờ người chơi trên bàn"
      >
        {livePlayers.map((player, idx) => {
          const accent = getPlayerAccentColor(player, idx);
          const spec = TOKEN_BY_ID[player.tokenId] ?? TOKEN_BY_ID.nonla;
          const imgSrc = BOARD_MEDIA.tokens[player.tokenId] ?? spec.imagePath;
          const isActive = player.id === activePlayerId;
          const isLocal = player.id === localPlayerId;

          return (
            <div
              key={player.id}
              ref={(node) => {
                tokenNodeMapRef.current[player.id] = node;
              }}
              className={`mg-board-token ${
                isActive ? 'mg-board-token--active' : ''
              } ${isLocal ? 'mg-board-token--local' : ''} ${
                player.inJail ? 'mg-board-token--jailed' : ''
              }`}
              style={
                {
                  '--mg-token-accent': accent,
                } as React.CSSProperties
              }
              title={`${player.displayName} (${spec.nameVi})${
                player.inJail ? ' - Đang ở Tù' : ''
              }`}
            >
              <div className="mg-board-token-anchor">
                {/* Active-turn compositor-only rotating golden halo ring */}
                {isActive ? (
                  <span className="mg-board-token-halo" aria-hidden="true" />
                ) : null}

                {/* Landing sparkle ring */}
                <span
                  ref={(node) => {
                    sparkleNodeMapRef.current[player.id] = node;
                  }}
                  className="mg-board-token-sparkle"
                  aria-hidden="true"
                />

                {/* Directional ground contact shadow (stays flat on board) */}
                <span
                  ref={(node) => {
                    shadowNodeMapRef.current[player.id] = node;
                  }}
                  className="mg-board-token-shadow"
                  aria-hidden="true"
                />

                {/* Upright counter-tilted 3D pedestal figurine */}
                <span className="mg-board-token-upright">
                  <span
                    ref={(node) => {
                      bodyNodeMapRef.current[player.id] = node;
                    }}
                    className="mg-board-token-body"
                  >
                    <span
                      className="mg-board-token-pedestal"
                      aria-hidden="true"
                    />
                    {failedImages[player.tokenId] ? (
                      <TokenVectorFallback tokenId={player.tokenId} size={34} />
                    ) : (
                      <img
                        src={imgSrc}
                        alt={`${player.displayName} - ${spec.nameVi}`}
                        width={36}
                        height={36}
                        loading="eager"
                        decoding="async"
                        draggable={false}
                        className="mg-board-token-img"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [player.tokenId]: true,
                          }))
                        }
                      />
                    )}
                  </span>

                  {/* Floating micro-tag for active turn */}
                  {isActive ? (
                    <span className="mg-board-token-tag" aria-hidden="true">
                      {player.displayName.slice(0, 10)}
                    </span>
                  ) : null}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  },
);

BoardTokenLayer.displayName = 'BoardTokenLayer';
