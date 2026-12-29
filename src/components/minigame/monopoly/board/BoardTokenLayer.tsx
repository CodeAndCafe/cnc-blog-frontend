import React, { useEffect, useMemo, useRef, useState } from 'react';

import { TOKEN_BY_ID } from '@/lib/minigame/monopoly/boardData';
import type { PlayerState } from '@/lib/minigame/monopoly/types';

import {
  BOARD_MEDIA,
  getPlayerAccentColor,
  getTokenBoardCoord,
} from './boardGeometry';
import { TokenVectorFallback } from './TokenAvatar';

export interface BoardTokenLayerProps {
  players: PlayerState[];
  activePlayerId?: string | null;
  localPlayerId?: string | null;
  reducedMotion?: boolean;
}

interface HopStep {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  durationMs: number;
}

interface TokenMotionState {
  currentX: number;
  currentY: number;
  lastTile: number;
  lastInJail: boolean;
  queue: HopStep[];
  stepElapsedMs: number;
  sparkleUntil: number;
}

function buildHopTilePath(
  fromTile: number,
  toTile: number,
  toInJail: boolean,
): number[] {
  if (fromTile === toTile) return [];
  if (toInJail && toTile === 10) {
    return [10];
  }

  const forwardDist = (toTile - fromTile + 40) % 40;
  const backwardDist = (fromTile - toTile + 40) % 40;

  // Handle "Go Back 3 Spaces" card cleanly backwards
  if (backwardDist <= 4 && backwardDist < forwardDist) {
    const steps: number[] = [];
    for (let s = 1; s <= backwardDist; s += 1) {
      steps.push((fromTile - s + 40) % 40);
    }
    return steps;
  }

  // Normal dice roll or medium advance: step tile-by-tile
  if (forwardDist <= 14) {
    const steps: number[] = [];
    for (let s = 1; s <= forwardDist; s += 1) {
      steps.push((fromTile + s) % 40);
    }
    return steps;
  }

  // Long Chance/Community Chest teleport: 8 smooth express hops along the perimeter
  const sampleCount = 8;
  const steps: number[] = [];
  for (let i = 1; i <= sampleCount; i += 1) {
    const t = Math.round((forwardDist * i) / sampleCount);
    const tile = (fromTile + t) % 40;
    if (steps[steps.length - 1] !== tile) {
      steps.push(tile);
    }
  }
  if (steps[steps.length - 1] !== toTile) {
    steps.push(toTile);
  }
  return steps;
}

export const BoardTokenLayer: React.FC<BoardTokenLayerProps> = ({
  players,
  activePlayerId,
  localPlayerId,
  reducedMotion = false,
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const tokenNodeMapRef = useRef<Record<string, HTMLDivElement | null>>({});
  const shadowNodeMapRef = useRef<Record<string, HTMLSpanElement | null>>({});
  const bodyNodeMapRef = useRef<Record<string, HTMLSpanElement | null>>({});
  const sparkleNodeMapRef = useRef<Record<string, HTMLSpanElement | null>>({});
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

  useEffect(() => {
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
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
          sparkleUntil: 0,
        };
        const el = tokenNodeMapRef.current[player.id];
        if (el) {
          el.style.left = `${dest.x}%`;
          el.style.top = `${dest.y}%`;
        }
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
        const el = tokenNodeMapRef.current[player.id];
        if (el) {
          el.style.left = `${dest.x}%`;
          el.style.top = `${dest.y}%`;
        }
        continue;
      }

      if (tileChanged || jailChanged) {
        const pathTiles = buildHopTilePath(
          existing.lastTile,
          player.position,
          player.inJail,
        );
        const queue: HopStep[] = [];
        let cursorX = existing.currentX;
        let cursorY = existing.currentY;

        if (pathTiles.length === 0) {
          queue.push({
            fromX: cursorX,
            fromY: cursorY,
            toX: dest.x,
            toY: dest.y,
            durationMs: 180,
          });
        } else {
          const stepDur = pathTiles.length > 8 ? 92 : 115;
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
              durationMs: isFinal ? stepDur + 30 : stepDur,
            });
            cursorX = waypoint.x;
            cursorY = waypoint.y;
          });
        }

        existing.queue = queue;
        existing.stepElapsedMs = 0;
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
            durationMs: 160,
          },
        ];
        existing.stepElapsedMs = 0;
        hasPendingMotion = true;
      } else if (existing.queue.length > 0) {
        hasPendingMotion = true;
      }
    }

    if (!hasPendingMotion || prefersReduced) {
      return;
    }

    const tick = (now: number) => {
      rafIdRef.current = null;
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      const dtMs = lastFrameRef.current
        ? Math.min(48, Math.max(4, now - lastFrameRef.current))
        : 16;
      lastFrameRef.current = now;

      let anyActive = false;

      for (const [id, st] of Object.entries(motionMap)) {
        const wrapper = tokenNodeMapRef.current[id];
        const body = bodyNodeMapRef.current[id];
        const shadow = shadowNodeMapRef.current[id];
        const sparkle = sparkleNodeMapRef.current[id];

        if (st.queue.length > 0) {
          anyActive = true;
          const step = st.queue[0];
          st.stepElapsedMs += dtMs;
          const rawT = Math.min(1, st.stepElapsedMs / step.durationMs);
          // Smooth ease-out-quad horizontally, parabolic sine arc vertically
          const easeT = 1 - (1 - rawT) * (1 - rawT);
          const x = step.fromX + (step.toX - step.fromX) * easeT;
          const y = step.fromY + (step.toY - step.fromY) * easeT;
          const hopArc = Math.sin(rawT * Math.PI);

          st.currentX = x;
          st.currentY = y;

          if (wrapper) {
            wrapper.style.left = `${x}%`;
            wrapper.style.top = `${y}%`;
          }
          if (body) {
            const liftPx = hopArc * 17;
            const scale = 1 + hopArc * 0.14;
            body.style.transform = `translate3d(0, ${-liftPx.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
          }
          if (shadow) {
            const sx = 1 + hopArc * 0.28;
            const op = 0.48 - hopArc * 0.22;
            shadow.style.transform = `scale(${sx.toFixed(2)}, ${(
              1 -
              hopArc * 0.18
            ).toFixed(2)})`;
            shadow.style.opacity = op.toFixed(2);
          }

          if (rawT >= 1) {
            st.queue.shift();
            st.stepElapsedMs = 0;
            if (st.queue.length === 0) {
              st.sparkleUntil = now + 420;
              if (body) body.style.transform = 'translate3d(0, 0, 0) scale(1)';
              if (shadow) {
                shadow.style.transform = 'scale(1, 1)';
                shadow.style.opacity = '0.45';
              }
            }
          }
        }

        if (sparkle) {
          if (st.sparkleUntil > now) {
            anyActive = true;
            const remain = (st.sparkleUntil - now) / 420;
            const prog = 1 - remain;
            sparkle.style.opacity = remain.toFixed(2);
            sparkle.style.transform = `scale(${(0.6 + prog * 1.15).toFixed(2)})`;
          } else {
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

    const onVisibility = () => {
      if (document.hidden) {
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [livePlayers, targetCoords, reducedMotion]);

  return (
    <div className="mg-token-layer" aria-label="Quân cờ người chơi trên bàn">
      {livePlayers.map((player, idx) => {
        const coord = targetCoords[player.id] ?? { x: 93.6, y: 93.6 };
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
                left: `${coord.x}%`,
                top: `${coord.y}%`,
                '--mg-token-accent': accent,
              } as React.CSSProperties
            }
            title={`${player.displayName} (${spec.nameVi})${
              player.inJail ? ' - Đang ở Tù' : ''
            }`}
          >
            {/* Landing sparkle ring */}
            <span
              ref={(node) => {
                sparkleNodeMapRef.current[player.id] = node;
              }}
              className="mg-board-token-sparkle"
              aria-hidden="true"
            />
            {/* Ground shadow */}
            <span
              ref={(node) => {
                shadowNodeMapRef.current[player.id] = node;
              }}
              className="mg-board-token-shadow"
              aria-hidden="true"
            />
            {/* Token figurine body */}
            <span
              ref={(node) => {
                bodyNodeMapRef.current[player.id] = node;
              }}
              className="mg-board-token-body"
            >
              <span className="mg-board-token-pedestal" aria-hidden="true" />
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
          </div>
        );
      })}
    </div>
  );
};
