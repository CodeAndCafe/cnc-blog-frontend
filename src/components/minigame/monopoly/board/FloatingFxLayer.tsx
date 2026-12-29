import React, { useEffect, useRef, useState } from 'react';

import {
  COLOR_GROUP_ORDER,
  formatVndK,
  getGroupTileIndices,
} from '@/lib/minigame/monopoly/boardData';
import type {
  ColorGroup,
  GameEvent,
  GameSpeed,
  MonopolyGameState,
  PropertyState,
} from '@/lib/minigame/monopoly/types';

import { getGameSpeedMultiplier, getTileSlot } from './boardGeometry';

export interface FloatingFxLayerProps {
  gameState: MonopolyGameState;
  recentEvents: GameEvent[];
  gameSpeed?: GameSpeed;
  reducedMotion?: boolean;
}

type FxVariant =
  | 'credit'
  | 'debit'
  | 'gold'
  | 'crimson'
  | 'monopoly'
  | 'shield';

interface FxPopup {
  id: string;
  text: string;
  subText?: string;
  variant: FxVariant;
  x: number;
  y: number;
  durationMs: number;
  expiresAt: number;
}

const BASE_POPUP_LIFETIME_MS = 2200;

function computePopupLifetimeMs(gameSpeed?: GameSpeed): number {
  const mult = getGameSpeedMultiplier(gameSpeed);
  // Keep fast mode still readable while letting relaxed mode linger gently
  const clampedMult = Math.max(0.8, Math.min(1.22, mult));
  return Math.round(BASE_POPUP_LIFETIME_MS * clampedMult);
}

function computeMonopolyKeys(
  properties: Record<number, PropertyState>,
): Set<string> {
  const keys = new Set<string>();
  for (const group of COLOR_GROUP_ORDER) {
    const indices = getGroupTileIndices(group);
    const firstOwner = properties[indices[0]]?.ownerId;
    if (!firstOwner) continue;
    let ownsAll = true;
    for (const idx of indices) {
      if (properties[idx]?.ownerId !== firstOwner) {
        ownsAll = false;
        break;
      }
    }
    if (ownsAll) {
      keys.add(`${firstOwner}:${group}`);
    }
  }
  return keys;
}

function eventToFxPopups(ev: GameEvent, durationMs: number): FxPopup[] {
  const expiresAt = Date.now() + durationMs;
  const tileCoord =
    typeof ev.tileIndex === 'number'
      ? {
          x: getTileSlot(ev.tileIndex).centerX,
          y: getTileSlot(ev.tileIndex).centerY,
        }
      : { x: 50, y: 48 };

  switch (ev.type) {
    case 'passed_go':
      return [
        {
          id: `fx-${ev.seq}-go`,
          text: `+${formatVndK(ev.amount ?? 2_000)}`,
          subText: 'LƯƠNG BẮT ĐẦU',
          variant: 'credit',
          x: getTileSlot(0).centerX,
          y: getTileSlot(0).centerY - 4,
          durationMs,
          expiresAt,
        },
      ];
    case 'rent_paid':
      return [
        {
          id: `fx-${ev.seq}-rent`,
          text: `-${formatVndK(ev.amount ?? 0)}`,
          subText: 'TIỀN THUÊ',
          variant: 'debit',
          x: tileCoord.x,
          y: tileCoord.y,
          durationMs,
          expiresAt,
        },
      ];
    case 'rent_waived':
      return [
        {
          id: `fx-${ev.seq}-waived`,
          text: 'MIỄN THUÊ!',
          subText: 'CHỦ ĐANG Ở TÙ · MIỄN THUÊ!',
          variant: 'shield',
          x: tileCoord.x,
          y: tileCoord.y,
          durationMs: durationMs + 300,
          expiresAt: expiresAt + 300,
        },
      ];
    case 'tax_paid':
      return [
        {
          id: `fx-${ev.seq}-tax`,
          text: `-${formatVndK(ev.amount ?? 0)}`,
          subText: 'NỘP THUẾ',
          variant: 'debit',
          x: tileCoord.x,
          y: tileCoord.y,
          durationMs,
          expiresAt,
        },
      ];
    case 'free_parking_won':
      return [
        {
          id: `fx-${ev.seq}-fp`,
          text: `+${formatVndK(ev.amount ?? 0)}`,
          subText: 'QUỸ ĐỖ XE!',
          variant: 'gold',
          x: getTileSlot(20).centerX,
          y: getTileSlot(20).centerY + 4,
          durationMs,
          expiresAt,
        },
      ];
    case 'property_bought':
    case 'auction_won':
      return [
        {
          id: `fx-${ev.seq}-buy`,
          text: `-${formatVndK(ev.amount ?? 0)}`,
          subText: ev.type === 'auction_won' ? 'THẮNG ĐẤU GIÁ!' : 'ĐÃ SỞ HỮU!',
          variant: 'gold',
          x: tileCoord.x,
          y: tileCoord.y,
          durationMs,
          expiresAt,
        },
      ];
    case 'house_built':
      return [
        {
          id: `fx-${ev.seq}-build`,
          text: 'XÂY DỰNG!',
          subText: ev.amount ? `-${formatVndK(ev.amount)}` : undefined,
          variant: 'credit',
          x: tileCoord.x,
          y: tileCoord.y,
          durationMs,
          expiresAt,
        },
      ];
    case 'house_sold':
      return [
        {
          id: `fx-${ev.seq}-sell`,
          text: ev.amount ? `+${formatVndK(ev.amount)}` : 'BÁN NHÀ',
          subText: 'THU HỒI VỐN',
          variant: 'gold',
          x: tileCoord.x,
          y: tileCoord.y,
          durationMs,
          expiresAt,
        },
      ];
    case 'dice_rolled':
      if (ev.dice && ev.dice[0] === ev.dice[1]) {
        return [
          {
            id: `fx-${ev.seq}-dbl`,
            text: 'TUNG ĐÔI!',
            subText: `${ev.dice[0]} + ${ev.dice[1]}`,
            variant: 'gold',
            x: 50,
            y: 44,
            durationMs,
            expiresAt,
          },
        ];
      }
      return [];
    case 'sent_to_jail':
      return [
        {
          id: `fx-${ev.seq}-jail`,
          text: 'VÀO TÙ!',
          variant: 'crimson',
          x: getTileSlot(10).centerX + 3,
          y: getTileSlot(10).centerY - 4,
          durationMs,
          expiresAt,
        },
      ];
    case 'player_bankrupt':
      return [
        {
          id: `fx-${ev.seq}-bk`,
          text: 'PHÁ SẢN!',
          variant: 'crimson',
          x: tileCoord.x,
          y: tileCoord.y,
          durationMs,
          expiresAt,
        },
      ];
    case 'vietnam_quick_win':
      return [
        {
          id: `fx-${ev.seq}-vnwin`,
          text: 'THẮNG NHANH VN!',
          subText: 'ĐỘC QUYỀN ĐỈNH CAO',
          variant: 'monopoly',
          x: 50,
          y: 42,
          durationMs: durationMs + 500,
          expiresAt: expiresAt + 500,
        },
      ];
    default:
      return [];
  }
}

export const FloatingFxLayer: React.FC<FloatingFxLayerProps> = React.memo(
  ({
    gameState,
    recentEvents,
    gameSpeed = 'normal',
    reducedMotion = false,
  }) => {
    const [popups, setPopups] = useState<FxPopup[]>([]);
    const seenSeqsRef = useRef<Set<number> | null>(null);
    const prevMonopoliesRef = useRef<Set<string> | null>(null);
    const durationMs = computePopupLifetimeMs(gameSpeed);

    // Track new events without replaying historical events on initial mount
    useEffect(() => {
      if (seenSeqsRef.current === null) {
        seenSeqsRef.current = new Set(recentEvents.map((e) => e.seq));
        return;
      }

      if (reducedMotion) {
        for (const ev of recentEvents) {
          seenSeqsRef.current.add(ev.seq);
        }
        return;
      }

      const fresh: FxPopup[] = [];
      for (const ev of recentEvents) {
        if (seenSeqsRef.current.has(ev.seq)) continue;
        seenSeqsRef.current.add(ev.seq);
        fresh.push(...eventToFxPopups(ev, durationMs));
      }

      if (fresh.length > 0) {
        setPopups((prev) => [...prev, ...fresh].slice(-8));
      }
    }, [durationMs, recentEvents, reducedMotion]);

    // Detect newly completed color-group monopolies for crown sparkle FX
    useEffect(() => {
      const current = computeMonopolyKeys(gameState.properties);
      if (prevMonopoliesRef.current === null) {
        prevMonopoliesRef.current = current;
        return;
      }

      if (!reducedMotion) {
        const gained: FxPopup[] = [];
        const prevSet = prevMonopoliesRef.current;
        const expiresAt = Date.now() + durationMs;
        current.forEach((key) => {
          if (!prevSet.has(key)) {
            const group = key.split(':')[1] as ColorGroup;
            const indices = getGroupTileIndices(group);
            const midTile =
              indices[Math.floor(indices.length / 2)] ?? indices[0];
            const slot = getTileSlot(midTile);
            gained.push({
              id: `fx-mono-${key}-${expiresAt}`,
              text: 'ĐỘC QUYỀN!',
              subText: 'X2 TIỀN THUÊ',
              variant: 'monopoly',
              x: slot.centerX,
              y: slot.centerY,
              durationMs,
              expiresAt,
            });
          }
        });
        if (gained.length > 0) {
          setPopups((prev) => [...prev, ...gained].slice(-8));
        }
      }

      prevMonopoliesRef.current = current;
    }, [durationMs, gameState.properties, reducedMotion]);

    // Exact single scheduled expiry timer (zero 500ms polling churn)
    useEffect(() => {
      if (popups.length === 0) return;
      let earliest = popups[0].expiresAt;
      for (let i = 1; i < popups.length; i += 1) {
        if (popups[i].expiresAt < earliest) {
          earliest = popups[i].expiresAt;
        }
      }
      const delayMs = Math.max(16, earliest - Date.now() + 20);
      const timer = window.setTimeout(() => {
        const now = Date.now();
        setPopups((prev) => prev.filter((item) => item.expiresAt > now));
      }, delayMs);
      return () => window.clearTimeout(timer);
    }, [popups]);

    if (popups.length === 0) {
      return null;
    }

    return (
      <div className="mg-fx-layer" aria-hidden="true">
        {popups.map((fx) => (
          <div
            key={fx.id}
            className={`mg-fx-pop mg-fx-pop--${fx.variant}`}
            style={
              {
                left: `${fx.x}%`,
                top: `${fx.y}%`,
                '--mg-fx-pop-dur': `${fx.durationMs}ms`,
              } as React.CSSProperties
            }
          >
            <span className="mg-fx-pop-main">
              {fx.variant === 'monopoly'
                ? '♛ '
                : fx.variant === 'shield'
                  ? '🛡 '
                  : ''}
              {fx.text}
            </span>
            {fx.subText ? (
              <span className="mg-fx-pop-sub">{fx.subText}</span>
            ) : null}
          </div>
        ))}
      </div>
    );
  },
);

FloatingFxLayer.displayName = 'FloatingFxLayer';
