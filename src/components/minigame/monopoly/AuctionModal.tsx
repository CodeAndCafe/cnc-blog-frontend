'use client';

import { Check, Clock, Gavel, HandCoins, Layers, XCircle } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import {
  COLOR_GROUP_PALETTES,
  formatVndK,
  getTileSpec,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import {
  getMortgagePrincipal,
  getPlayerById,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board';
import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';
import {
  getGroupAccentColor,
  getPlayerColor,
  getTileCategoryLabelVi,
  getTileIllustration,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface AuctionModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  submitting?: boolean;
  onAction: (action: ActionPayload) => void;
  onClose?: () => void;
}

const INCREMENT_CHIPS = [10, 50, 100, 250, 500] as const;

export function AuctionModal({
  open,
  gameState,
  localPlayerId,
  submitting = false,
  onAction,
  onClose,
}: AuctionModalProps) {
  const auction = gameState.activeAuction;
  const auctionId = auction?.id ?? null;
  const auctionMinNextBid = auction?.minNextBid ?? null;
  const [customBid, setCustomBid] = useState<string>('');

  useEffect(() => {
    if (auctionId === null || auctionMinNextBid === null) return;
    setCustomBid(String(auctionMinNextBid));
  }, [auctionId, auctionMinNextBid]);

  const bidHistory = useMemo(() => {
    if (!auction) return [];
    return gameState.events
      .filter(
        (ev) =>
          ev.tileIndex === auction.tileIndex &&
          (ev.type === 'auction_started' ||
            ev.type === 'auction_bid' ||
            ev.type === 'auction_pass'),
      )
      .slice(-8)
      .reverse();
  }, [auction, gameState.events]);

  if (!auction || !open) {
    return null;
  }

  const tile = getTileSpec(auction.tileIndex);
  const group = tile.colorGroup ? COLOR_GROUP_PALETTES[tile.colorGroup] : null;
  const accentColor = getGroupAccentColor(tile);
  const highestBidder = getPlayerById(gameState, auction.highestBidderId);
  const currentBidder = getPlayerById(gameState, auction.currentBidderId);
  const localPlayer = getPlayerById(gameState, localPlayerId);
  const isLocalTurn = Boolean(
    localPlayerId && auction.currentBidderId === localPlayerId,
  );
  const localCash = localPlayer?.cash ?? 0;

  const parsedCustomBid = Math.round(Number(customBid) || 0);
  const canPlaceCustomBid =
    isLocalTurn &&
    !submitting &&
    parsedCustomBid >= auction.minNextBid &&
    parsedCustomBid <= localCash;

  const handleQuickBid = (increment: number) => {
    if (!isLocalTurn || submitting) return;
    const base = auction.currentBid > 0 ? auction.currentBid : 0;
    const nextAmount = Math.max(auction.minNextBid, base + increment);
    if (nextAmount <= localCash) {
      onAction({ type: 'auction_bid', amount: nextAmount });
    }
  };

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      disableEscape={isLocalTurn}
      disableBackdropClose={isLocalTurn}
      hideCloseButton={isLocalTurn}
      title={`Phiên Đấu Giá: ${tile.nameVi}`}
      subtitle={
        auction.reason === 'bank_bankruptcy'
          ? 'Ngân Hàng thanh lý tài sản từ người chơi phá sản, mọi người chơi đều được tham gia.'
          : 'Luật chuẩn: từ chối mua đất trống sẽ lập tức mở đấu giá công khai từ 10K.'
      }
      accentColor={accentColor}
      size="lg"
      badge={
        <>
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">
            <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
            ĐẤU GIÁ BẮT BUỘC
          </span>
          {auction.queueRemainingTileIndices.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-200">
              <Layers className="h-3 w-3" aria-hidden="true" />
              Còn +{auction.queueRemainingTileIndices.length} tài sản chờ đấu
              giá
            </span>
          ) : null}
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Property showcase & current podium bid */}
        <div className="space-y-3 lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-amber-500/35 bg-[var(--surface-elevated)]">
            <div className="relative aspect-[16/9] w-full bg-slate-900">
              <img
                src={getTileIllustration(tile)}
                alt={tile.nameVi}
                width={480}
                height={270}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 text-white">
                <span
                  className="inline-block rounded px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: accentColor,
                    color: group ? group.textHex : '#FFFFFF',
                  }}
                >
                  {getTileCategoryLabelVi(tile)}
                </span>
                <p className="mt-1 text-base font-extrabold">{tile.nameVi}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 divide-x divide-[var(--border-subtle)] text-center text-xs">
              <div className="p-2.5">
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  Giá Gốc
                </p>
                <p className="font-bold text-[var(--ink-primary)]">
                  {formatVndK(tile.price ?? 0)}
                </p>
              </div>
              <div className="p-2.5">
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  Thế Chấp 50%
                </p>
                <p className="font-bold text-[var(--ink-primary)]">
                  {formatVndK(getMortgagePrincipal(tile.index))}
                </p>
              </div>
            </div>
          </div>

          {/* Current Highest Bid Podium */}
          <div className="rounded-xl border border-amber-500/45 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 p-4 text-white shadow-md">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              Giá Cao Nhất Hiện Tại
            </p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <p className="font-mono text-3xl font-black tracking-tight text-amber-300">
                {auction.currentBid > 0
                  ? formatVndK(auction.currentBid)
                  : 'Chưa đặt'}
              </p>
              <span className="text-xs text-emerald-200">
                Tối thiểu tiếp: {formatVndK(auction.minNextBid)}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2">
              {highestBidder ? (
                <>
                  <TokenAvatar
                    tokenId={highestBidder.tokenId}
                    playerColor={getPlayerColor(highestBidder.seatIndex)}
                    size={30}
                    label={highestBidder.displayName}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] uppercase text-emerald-200">
                      Đang dẫn đầu
                    </p>
                    <p className="truncate text-sm font-bold">
                      {highestBidder.displayName}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-emerald-100">
                  Mở bát từ {formatVndK(MONOPOLY_CONSTANTS.AUCTION_MIN_BID)} để
                  sở hữu ngay!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Bidders status, bidding controls, and live bid log */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          {/* Active & Passed Bidders */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              Trạng Thái Người Tham Gia Đấu Giá
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {gameState.players
                .filter((p) => !p.bankrupt)
                .map((player) => {
                  const isPassed = auction.passedPlayerIds.includes(player.id);
                  const isTurn = auction.currentBidderId === player.id;
                  const isLeading = auction.highestBidderId === player.id;
                  return (
                    <div
                      key={player.id}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition',
                        isTurn
                          ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                          : isPassed
                            ? 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] opacity-60'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <TokenAvatar
                          tokenId={player.tokenId}
                          playerColor={getPlayerColor(player.seatIndex)}
                          size={28}
                          label={player.displayName}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[var(--ink-primary)]">
                            {player.displayName}
                            {player.id === localPlayerId ? ' (Bạn)' : ''}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--ink-secondary)]">
                            {formatVndK(player.cash)}
                          </p>
                        </div>
                      </div>

                      {isTurn ? (
                        <span className="shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                          Đến lượt
                        </span>
                      ) : isPassed ? (
                        <span className="shrink-0 rounded-full bg-slate-500/20 px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                          Đã bỏ
                        </span>
                      ) : isLeading ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-600/20 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Dẫn đầu
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] text-[var(--ink-muted)]">
                          Chờ lượt
                        </span>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Interactive Bidding Panel */}
          {isLocalTurn ? (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                  <HandCoins className="h-4 w-4" aria-hidden="true" />
                  Lượt bạn ra giá!
                </p>
                <span className="font-mono text-xs font-bold text-[var(--ink-primary)]">
                  Tiền mặt của bạn: {formatVndK(localCash)}
                </span>
              </div>

              {/* Quick increment chips */}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {INCREMENT_CHIPS.map((inc) => {
                  const nextAmt = Math.max(
                    auction.minNextBid,
                    (auction.currentBid > 0 ? auction.currentBid : 0) + inc,
                  );
                  const disabled = submitting || nextAmt > localCash;
                  return (
                    <button
                      key={inc}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleQuickBid(inc)}
                      className="min-h-[44px] rounded-xl border border-emerald-600/40 bg-[var(--surface-card)] px-2 text-xs font-extrabold text-emerald-700 shadow-sm transition hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 dark:text-emerald-300"
                    >
                      +{formatVndK(inc)}
                    </button>
                  );
                })}
              </div>

              {/* Custom bid input + Submit + Pass */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <input
                    type="number"
                    min={auction.minNextBid}
                    max={localCash}
                    step={10}
                    value={customBid}
                    onChange={(e) => setCustomBid(e.target.value)}
                    aria-label="Nhập mức giá đấu (đơn vị K)"
                    className="font-mono min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 pr-10 text-sm font-bold text-[var(--ink-primary)] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--ink-muted)]">
                    K
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!canPlaceCustomBid}
                  onClick={() =>
                    onAction({ type: 'auction_bid', amount: parsedCustomBid })
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Gavel className="h-4 w-4" aria-hidden="true" />
                  Đặt Giá
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => onAction({ type: 'auction_pass' })}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-sm font-bold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Bỏ Lượt
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
              <Clock
                className="h-5 w-5 shrink-0 animate-pulse"
                aria-hidden="true"
              />
              <span>
                Đang chờ{' '}
                <strong>
                  {currentBidder?.displayName ?? 'người chơi tiếp theo'}
                </strong>{' '}
                đưa ra quyết định đấu giá...
              </span>
            </div>
          )}

          {/* Live Bid History */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              Diễn Biến Đấu Giá
            </p>
            {bidHistory.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--ink-muted)]">
                Phiên đấu giá vừa bắt đầu. Chưa có lượt trả giá nào.
              </p>
            ) : (
              <ul className="mt-2 max-h-32 space-y-1.5 overflow-y-auto text-xs">
                {bidHistory.map((ev) => (
                  <li
                    key={ev.seq}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-card)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                  >
                    <span>{ev.messageVi}</span>
                    {typeof ev.amount === 'number' && ev.amount > 0 ? (
                      <span className="font-mono shrink-0 font-bold text-emerald-700 dark:text-emerald-300">
                        {formatVndK(ev.amount)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </CollectorDialogShell>
  );
}
