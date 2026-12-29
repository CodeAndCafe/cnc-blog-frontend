'use client';

import { Home, Hotel, Sparkles, Ticket, TrainFront } from 'lucide-react';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';

import {
  BOARD_TILES,
  COLOR_GROUP_ORDER,
  formatVndK,
  getGroupTileIndices,
  getMortgagePrincipal,
  getTileBuildingLevel,
  getTileSpec,
  OWNABLE_TILE_INDICES,
} from '@/lib/minigame/monopoly';
import type {
  ColorGroup,
  MonopolyGameState,
  PlayerState,
  PropertyState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board';
import {
  getGroupAccentColor,
  getPlayerColor,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface MonopolyPlayerRailProps {
  gameState: MonopolyGameState;
  currentPlayerId: string | null;
  localPlayerId: string | null;
  onSelectTile: (tileId: number) => void;
}

interface PlayerPortfolioMetrics {
  ownedTiles: number[];
  netWorth: number;
  houses: number;
  hotels: number;
  railroads: number;
  monopolyGroups: ColorGroup[];
}

const CASH_ROLL_DURATION_MS = 420;
const DELTA_BADGE_TTL_MS = 2000;
const SHIMMER_TTL_MS = 1900;

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface RollingCashProps {
  value: number;
  className?: string;
}

/**
 * Smooth rAF-interpolated VND-K counter that writes directly to `textContent`
 * (zero React setState-per-frame, respects `prefers-reduced-motion`).
 */
const RollingCashValue = memo(function RollingCashValue({
  value,
  className,
}: RollingCashProps) {
  const elRef = useRef<HTMLElement | null>(null);
  const displayedRef = useRef<number>(value);

  useEffect(() => {
    const el = elRef.current;
    const from = displayedRef.current;
    const to = value;

    if (!el || from === to) {
      displayedRef.current = to;
      if (el) el.textContent = formatVndK(to);
      return;
    }

    if (
      prefersReducedMotionNow() ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      displayedRef.current = to;
      el.textContent = formatVndK(to);
      return;
    }

    let rafId = 0;
    const startTs = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTs) / CASH_ROLL_DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      displayedRef.current = current;
      if (elRef.current) {
        elRef.current.textContent = formatVndK(current);
      }
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        displayedRef.current = to;
        if (elRef.current) {
          elRef.current.textContent = formatVndK(to);
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [value]);

  return (
    <strong ref={elRef} className={className}>
      {formatVndK(value)}
    </strong>
  );
});

interface PlayerPortfolioCardProps {
  player: PlayerState;
  metrics: PlayerPortfolioMetrics;
  properties: Record<number, PropertyState>;
  isTurn: boolean;
  isLocal: boolean;
  noRentInJail: boolean;
  vietnamQuickWin: boolean;
  onSelectTile: (tileId: number) => void;
}

const PlayerPortfolioCard = memo(function PlayerPortfolioCard({
  player,
  metrics,
  properties,
  isTurn,
  isLocal,
  noRentInJail,
  vietnamQuickWin,
  onSelectTile,
}: PlayerPortfolioCardProps) {
  const color = getPlayerColor(player.seatIndex);

  const prevCashRef = useRef<number>(player.cash);
  const [cashDelta, setCashDelta] = useState<{
    amount: number;
    nonce: number;
  } | null>(null);

  const prevOwnedRef = useRef<Set<number>>(new Set(metrics.ownedTiles));
  const prevMonopolyCountRef = useRef<number>(metrics.monopolyGroups.length);
  const [shimmerTiles, setShimmerTiles] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const [monopolyBurst, setMonopolyBurst] = useState(false);

  // Detect cash change -> transient emerald (+2.000K) or crimson (-1.400K) badge
  useEffect(() => {
    const prev = prevCashRef.current;
    if (prev === player.cash) return;
    const diff = player.cash - prev;
    prevCashRef.current = player.cash;

    setCashDelta((current) => ({
      amount: diff,
      nonce: (current?.nonce ?? 0) + 1,
    }));

    const timer = window.setTimeout(() => {
      setCashDelta(null);
    }, DELTA_BADGE_TTL_MS);

    return () => window.clearTimeout(timer);
  }, [player.cash]);

  // Detect newly acquired deed or newly completed color Monopoly -> crisp deed shimmer
  useEffect(() => {
    const prevOwned = prevOwnedRef.current;
    const newlyAcquired: number[] = [];
    for (const idx of metrics.ownedTiles) {
      if (!prevOwned.has(idx)) {
        newlyAcquired.push(idx);
      }
    }
    prevOwnedRef.current = new Set(metrics.ownedTiles);

    const completedNewMonopoly =
      metrics.monopolyGroups.length > prevMonopolyCountRef.current;
    prevMonopolyCountRef.current = metrics.monopolyGroups.length;

    if (newlyAcquired.length === 0 && !completedNewMonopoly) {
      return;
    }

    const highlighted = new Set<number>(newlyAcquired);
    if (completedNewMonopoly) {
      for (const group of metrics.monopolyGroups) {
        for (const tileIdx of getGroupTileIndices(group)) {
          highlighted.add(tileIdx);
        }
      }
      setMonopolyBurst(true);
    }

    setShimmerTiles(highlighted);
    const timer = window.setTimeout(() => {
      setShimmerTiles(new Set());
      setMonopolyBurst(false);
    }, SHIMMER_TTL_MS);

    return () => window.clearTimeout(timer);
  }, [metrics.monopolyGroups, metrics.ownedTiles]);

  const monopolyGroupSet = useMemo(
    () => new Set<ColorGroup>(metrics.monopolyGroups),
    [metrics.monopolyGroups],
  );

  const showQuickWinRailroads = vietnamQuickWin && metrics.railroads > 0;
  const showMetaStrip =
    metrics.houses > 0 ||
    metrics.hotels > 0 ||
    metrics.monopolyGroups.length > 0 ||
    showQuickWinRailroads ||
    player.goojfCards.length > 0;

  return (
    <article
      className={cn(
        'overflow-hidden rounded-2xl border bg-[var(--surface-card)] transition-colors duration-200',
        player.bankrupt
          ? 'border-[var(--border-subtle)] opacity-55'
          : isTurn
            ? 'border-amber-500 shadow-md ring-2 ring-amber-500/25'
            : 'border-[var(--border-subtle)]',
      )}
    >
      {/* Top Player Color Strip with animated active-turn pulse */}
      <div
        className="relative h-1.5 w-full overflow-hidden"
        style={{ backgroundColor: color }}
      >
        {isTurn ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-200/90 to-transparent motion-safe:animate-pulse"
          />
        ) : null}
      </div>

      <div className="space-y-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <TokenAvatar
              tokenId={player.tokenId}
              playerColor={color}
              size={34}
              label={player.displayName}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="truncate text-xs font-extrabold text-[var(--ink-primary)] sm:text-sm">
                  {player.displayName}
                </p>
                {isLocal ? (
                  <span className="shrink-0 rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    Bạn
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[10px] text-[var(--ink-secondary)]">
                <span className="truncate">
                  {getTileSpec(player.position).shortNameVi}
                  {player.inJail ? ' · Đang ở Tù' : ''}
                </span>
                {player.inJail && noRentInJail ? (
                  <span className="shrink-0 rounded bg-amber-500/20 px-1 py-px text-[9px] font-bold text-amber-800 dark:text-amber-200">
                    Miễn thu thuê
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {player.bankrupt ? (
            <span className="shrink-0 rounded-full bg-rose-600/20 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 dark:text-rose-300">
              Phá sản
            </span>
          ) : isTurn ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-sm">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-slate-950 motion-safe:animate-ping"
              />
              Lượt đi
            </span>
          ) : null}
        </div>

        <div className="font-mono grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-elevated)] px-2.5 py-2 text-xs">
          <div className="min-w-0">
            <div className="flex min-h-[16px] items-center gap-1 font-sans">
              <span className="text-[10px] text-[var(--ink-muted)]">
                Tiền mặt
              </span>
              {cashDelta ? (
                <span
                  key={cashDelta.nonce}
                  className={cn(
                    'font-mono inline-flex items-center rounded-md border px-1 py-px text-[9px] font-extrabold leading-none shadow-sm transition-opacity',
                    cashDelta.amount > 0
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/45 bg-rose-500/15 text-rose-700 dark:text-rose-300',
                  )}
                >
                  {cashDelta.amount > 0
                    ? `+${formatVndK(cashDelta.amount)}`
                    : `-${formatVndK(Math.abs(cashDelta.amount))}`}
                </span>
              ) : null}
            </div>
            <RollingCashValue
              value={player.cash}
              className="block truncate text-emerald-700 dark:text-emerald-300"
            />
          </div>
          <div className="min-w-0 text-right">
            <span className="block min-h-[16px] font-sans text-[10px] text-[var(--ink-muted)]">
              Tài sản ròng
            </span>
            <RollingCashValue
              value={metrics.netWorth}
              className="block truncate text-[var(--ink-primary)]"
            />
          </div>
        </div>

        {/* Owned property color chips with deed shimmer & Monopoly badge */}
        <div className="flex flex-wrap items-center gap-1">
          {metrics.ownedTiles.slice(0, 14).map((idx) => {
            const tile = getTileSpec(idx);
            const prop = properties[idx];
            const isMonopolyTile = Boolean(
              tile.colorGroup && monopolyGroupSet.has(tile.colorGroup),
            );
            const isShimmering = shimmerTiles.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectTile(idx)}
                title={`${tile.nameVi}${prop?.mortgaged ? ' (Thế chấp)' : ''}${
                  isMonopolyTile ? ' · Bộ độc quyền' : ''
                }`}
                aria-label={`Xem sổ đỏ ${tile.nameVi}`}
                className={cn(
                  'relative h-4 w-4 rounded-sm border border-black/20 transition-transform duration-150 hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                  prop?.mortgaged && 'opacity-40 ring-1 ring-rose-500',
                  isMonopolyTile &&
                    !prop?.mortgaged &&
                    'ring-1 ring-amber-400 ring-offset-1 ring-offset-[var(--surface-card)]',
                  isShimmering &&
                    'scale-110 ring-2 ring-amber-300 motion-safe:animate-pulse',
                )}
                style={{ backgroundColor: getGroupAccentColor(tile) }}
              />
            );
          })}
          {metrics.ownedTiles.length > 14 ? (
            <span className="text-[10px] font-bold text-[var(--ink-secondary)]">
              +{metrics.ownedTiles.length - 14}
            </span>
          ) : null}
          {monopolyBurst ? (
            <span className="ml-auto inline-flex items-center gap-0.5 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-700 motion-safe:animate-pulse dark:text-amber-300">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              Độc quyền!
            </span>
          ) : null}
          {metrics.ownedTiles.length === 0 && !player.bankrupt ? (
            <span className="text-[10px] text-[var(--ink-muted)]">
              Chưa có sổ đỏ
            </span>
          ) : null}
        </div>

        {showMetaStrip ? (
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[var(--ink-secondary)]">
            {metrics.monopolyGroups.length > 0 ? (
              <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {vietnamQuickWin
                  ? `${metrics.monopolyGroups.length}/3 Bộ màu`
                  : `${metrics.monopolyGroups.length} Bộ màu`}
              </span>
            ) : null}
            {showQuickWinRailroads ? (
              <span className="inline-flex items-center gap-0.5 text-violet-700 dark:text-violet-300">
                <TrainFront className="h-3 w-3" aria-hidden="true" />
                {metrics.railroads}/4 Ga
              </span>
            ) : null}
            {metrics.houses > 0 ? <span>{metrics.houses} Nhà</span> : null}
            {metrics.hotels > 0 ? (
              <span>{metrics.hotels} Khách sạn</span>
            ) : null}
            {player.goojfCards.length > 0 ? (
              <span className="inline-flex items-center gap-0.5 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                <Ticket className="h-3 w-3" aria-hidden="true" />
                {player.goojfCards.length} Thẻ Ra Tù
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
});

export const MonopolyPlayerRail = memo(function MonopolyPlayerRail({
  gameState,
  currentPlayerId,
  localPlayerId,
  onSelectTile,
}: MonopolyPlayerRailProps) {
  // Single O(40) precomputation pass across all players instead of scanning properties 3x per player
  const metricsByPlayerId = useMemo(() => {
    const map = new Map<string, PlayerPortfolioMetrics>();
    for (const player of gameState.players) {
      map.set(player.id, {
        ownedTiles: [],
        netWorth: player.bankrupt ? 0 : player.cash,
        houses: 0,
        hotels: 0,
        railroads: 0,
        monopolyGroups: [],
      });
    }

    for (const idx of OWNABLE_TILE_INDICES) {
      const prop = gameState.properties[idx];
      if (!prop || !prop.ownerId) continue;
      const entry = map.get(prop.ownerId);
      if (!entry) continue;

      entry.ownedTiles.push(idx);
      if (prop.hotel) {
        entry.hotels += 1;
      } else {
        entry.houses += prop.houses;
      }

      const tile = BOARD_TILES[idx];
      if (tile.type === 'railroad') {
        entry.railroads += 1;
      }

      let assetAdd = 0;
      if (prop.mortgaged) {
        assetAdd += getMortgagePrincipal(idx);
      } else if (tile.price) {
        assetAdd += tile.price;
      }
      const level = getTileBuildingLevel(prop);
      if (level > 0 && tile.houseCost) {
        assetAdd += level * tile.houseCost;
      }
      if (entry.netWorth > 0 || assetAdd > 0) {
        // Bankrupt players own 0 tiles under rules, keep exact parity with computePlayerNetWorth
        entry.netWorth += assetAdd;
      }
    }

    // Ensure bankrupt players stay strictly 0 net worth
    for (const player of gameState.players) {
      if (player.bankrupt) {
        const entry = map.get(player.id);
        if (entry) entry.netWorth = 0;
      }
    }

    for (const group of COLOR_GROUP_ORDER) {
      const indices = getGroupTileIndices(group);
      const firstOwner = gameState.properties[indices[0]]?.ownerId;
      if (!firstOwner) continue;
      let complete = true;
      for (const idx of indices) {
        if (gameState.properties[idx]?.ownerId !== firstOwner) {
          complete = false;
          break;
        }
      }
      if (complete) {
        map.get(firstOwner)?.monopolyGroups.push(group);
      }
    }

    return map;
  }, [gameState.players, gameState.properties]);

  const noRentInJail = Boolean(gameState.rules.noRentInJail);
  const vietnamQuickWin = Boolean(gameState.rules.vietnamQuickWin);

  return (
    <aside
      aria-label="Danh sách người chơi và tài sản"
      className="order-2 space-y-2.5 lg:order-1 lg:col-span-3"
    >
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
          Tài Sản & Danh Mục
        </h2>
        <span className="inline-flex items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-0.5">
            <Home className="h-3 w-3 text-emerald-600" aria-hidden="true" />
            {gameState.bankHousesRemaining}
          </span>
          <span className="inline-flex items-center gap-0.5">
            <Hotel className="h-3 w-3 text-rose-600" aria-hidden="true" />
            {gameState.bankHotelsRemaining}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        {gameState.players.map((player) => {
          const metrics = metricsByPlayerId.get(player.id) ?? {
            ownedTiles: [],
            netWorth: 0,
            houses: 0,
            hotels: 0,
            railroads: 0,
            monopolyGroups: [],
          };
          const isTurn = currentPlayerId === player.id && !player.bankrupt;
          const isLocal = player.id === localPlayerId;

          return (
            <PlayerPortfolioCard
              key={player.id}
              player={player}
              metrics={metrics}
              properties={gameState.properties}
              isTurn={isTurn}
              isLocal={isLocal}
              noRentInJail={noRentInJail}
              vietnamQuickWin={vietnamQuickWin}
              onSelectTile={onSelectTile}
            />
          );
        })}
      </div>
    </aside>
  );
});
