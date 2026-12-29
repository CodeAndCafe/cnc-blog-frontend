'use client';

import { Home, Hotel, Ticket } from 'lucide-react';
import React from 'react';

import {
  computePlayerNetWorth,
  countPlayerBuildings,
  formatVndK,
  getPlayerOwnedTiles,
  getTileSpec,
} from '@/lib/minigame/monopoly';
import type { MonopolyGameState } from '@/lib/minigame/monopoly/types';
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

export function MonopolyPlayerRail({
  gameState,
  currentPlayerId,
  localPlayerId,
  onSelectTile,
}: MonopolyPlayerRailProps) {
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
          const color = getPlayerColor(player.seatIndex);
          const isTurn = currentPlayerId === player.id && !player.bankrupt;
          const isLocal = player.id === localPlayerId;
          const netWorth = computePlayerNetWorth(gameState, player.id);
          const ownedTiles = getPlayerOwnedTiles(gameState, player.id);
          const buildings = countPlayerBuildings(gameState, player.id);

          return (
            <article
              key={player.id}
              className={cn(
                'overflow-hidden rounded-2xl border bg-[var(--surface-card)] transition',
                player.bankrupt
                  ? 'border-[var(--border-subtle)] opacity-55'
                  : isTurn
                    ? 'border-amber-500 shadow-md ring-2 ring-amber-500/25'
                    : 'border-[var(--border-subtle)]',
              )}
            >
              <div className="h-1 w-full" style={{ backgroundColor: color }} />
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
                      <p className="text-[10px] text-[var(--ink-secondary)]">
                        {getTileSpec(player.position).shortNameVi}
                        {player.inJail ? ' · Đang ở Tù' : ''}
                      </p>
                    </div>
                  </div>

                  {player.bankrupt ? (
                    <span className="shrink-0 rounded-full bg-rose-600/20 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 dark:text-rose-300">
                      Phá sản
                    </span>
                  ) : isTurn ? (
                    <span className="shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                      Lượt đi
                    </span>
                  ) : null}
                </div>

                <div className="font-mono grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-elevated)] px-2.5 py-2 text-xs">
                  <div>
                    <span className="block font-sans text-[10px] text-[var(--ink-muted)]">
                      Tiền mặt
                    </span>
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {formatVndK(player.cash)}
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="block font-sans text-[10px] text-[var(--ink-muted)]">
                      Tài sản ròng
                    </span>
                    <strong className="text-[var(--ink-primary)]">
                      {formatVndK(netWorth)}
                    </strong>
                  </div>
                </div>

                {/* Owned property color chips */}
                <div className="flex flex-wrap items-center gap-1">
                  {ownedTiles.slice(0, 14).map((idx) => {
                    const tile = getTileSpec(idx);
                    const prop = gameState.properties[idx];
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onSelectTile(idx)}
                        title={`${tile.nameVi}${prop?.mortgaged ? ' (Thế chấp)' : ''}`}
                        aria-label={`Xem sổ đỏ ${tile.nameVi}`}
                        className={cn(
                          'h-4 w-4 rounded-sm border border-black/20 transition hover:scale-125',
                          prop?.mortgaged && 'opacity-40 ring-1 ring-rose-500',
                        )}
                        style={{ backgroundColor: getGroupAccentColor(tile) }}
                      />
                    );
                  })}
                  {ownedTiles.length > 14 ? (
                    <span className="text-[10px] font-bold text-[var(--ink-secondary)]">
                      +{ownedTiles.length - 14}
                    </span>
                  ) : null}
                  {ownedTiles.length === 0 && !player.bankrupt ? (
                    <span className="text-[10px] text-[var(--ink-muted)]">
                      Chưa có sổ đỏ
                    </span>
                  ) : null}
                </div>

                {buildings.houses > 0 ||
                buildings.hotels > 0 ||
                player.goojfCards.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[var(--ink-secondary)]">
                    {buildings.houses > 0 ? (
                      <span>{buildings.houses} Nhà</span>
                    ) : null}
                    {buildings.hotels > 0 ? (
                      <span>{buildings.hotels} Khách sạn</span>
                    ) : null}
                    {player.goojfCards.length > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-300">
                        <Ticket className="h-3 w-3" aria-hidden="true" />
                        {player.goojfCards.length} Thẻ Ra Tù
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </aside>
  );
}
