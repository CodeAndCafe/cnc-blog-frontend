'use client';

import {
  AlertOctagon,
  BookOpen,
  Bot,
  CheckCircle2,
  Coins,
  Dices,
  Gavel,
  Handshake,
  KeyRound,
  Lock,
  ScrollText,
  Trophy,
} from 'lucide-react';
import React from 'react';

import { formatVndK, getTileSpec } from '@/lib/minigame/monopoly';
import type {
  ActionPayload,
  BoardTileSpec,
  MonopolyGameState,
  PlayerState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import {
  getPhaseLabelVi,
  getPlayerColor,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface PrimaryCtaProps {
  gameState: MonopolyGameState;
  localPlayer: PlayerState | undefined;
  currentPlayer: PlayerState | undefined;
  expectedActor: PlayerState | undefined;
  isMyExpectedAction: boolean;
  buyTile: BoardTileSpec | null;
  hasLocalDebt: boolean;
  hasLocalMortgageTransfer: boolean;
  submitting: boolean;
  compact?: boolean;
  onAction: (action: ActionPayload) => void;
  onOpenJail: () => void;
  onOpenLiquidation: () => void;
  onOpenVictory: () => void;
  onDismissCardOverlay: () => void;
}

export function MonopolyPrimaryCta({
  gameState,
  localPlayer,
  currentPlayer,
  expectedActor,
  isMyExpectedAction,
  buyTile,
  hasLocalDebt,
  hasLocalMortgageTransfer,
  submitting,
  compact = false,
  onAction,
  onOpenJail,
  onOpenLiquidation,
  onOpenVictory,
  onDismissCardOverlay,
}: PrimaryCtaProps) {
  if (gameState.phase === 'game_over') {
    return (
      <button
        type="button"
        onClick={onOpenVictory}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-md transition hover:bg-amber-400"
      >
        <Trophy className="h-4 w-4" aria-hidden="true" />
        Xem Bảng Tổng Kết
      </button>
    );
  }

  if (hasLocalMortgageTransfer) {
    return (
      <button
        type="button"
        onClick={onOpenLiquidation}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-md"
      >
        <Lock className="h-4 w-4" aria-hidden="true" />
        Xử Lý Ô Thế Chấp 10%
      </button>
    );
  }

  if (hasLocalDebt) {
    return (
      <button
        type="button"
        onClick={onOpenLiquidation}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-extrabold text-white shadow-md"
      >
        <AlertOctagon className="h-4 w-4" aria-hidden="true" />
        Thanh Lý Trả Nợ ({formatVndK(gameState.pendingDebt?.amount ?? 0)})
      </button>
    );
  }

  if (gameState.phase === 'jail_decision' && isMyExpectedAction) {
    return (
      <button
        type="button"
        onClick={onOpenJail}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-extrabold text-white shadow-md hover:bg-orange-700"
      >
        <KeyRound className="h-4 w-4" aria-hidden="true" />
        Giải Quyết Nhà Tù
      </button>
    );
  }

  if (gameState.phase === 'pre_roll' && isMyExpectedAction) {
    return (
      <button
        type="button"
        disabled={submitting}
        onClick={() => onAction({ type: 'roll_dice' })}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
      >
        <Dices className="h-5 w-5" aria-hidden="true" />
        {gameState.canRollAgain ? 'Tung Lại (Đôi!)' : 'Tung Xúc Xắc'}
      </button>
    );
  }

  if (gameState.phase === 'buy_decision' && isMyExpectedAction && buyTile) {
    const price = buyTile.price ?? 0;
    const canAfford = (localPlayer?.cash ?? 0) >= price;
    return (
      <div
        className={cn('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-1')}
      >
        <button
          type="button"
          disabled={submitting || !canAfford}
          onClick={() => onAction({ type: 'buy_property' })}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
        >
          <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Mua Đất ({formatVndK(price)})</span>
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => onAction({ type: 'decline_property' })}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/55 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-800 transition hover:bg-amber-500/25 dark:text-amber-200 sm:text-sm"
        >
          <Gavel className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Đấu Giá Bắt Buộc</span>
        </button>
      </div>
    );
  }

  if (gameState.phase === 'card_reveal' && isMyExpectedAction) {
    return (
      <button
        type="button"
        disabled={submitting}
        onClick={() => {
          onDismissCardOverlay();
          onAction({ type: 'acknowledge_card' });
        }}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-md"
      >
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        Tiếp Tục Sau Lá Bài
      </button>
    );
  }

  if (gameState.phase === 'turn_end' && isMyExpectedAction) {
    return (
      <button
        type="button"
        disabled={submitting}
        onClick={() => onAction({ type: 'end_turn' })}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50"
      >
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        Kết Thúc Lượt
      </button>
    );
  }

  return (
    <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--ink-secondary)]">
      {expectedActor?.playerType === 'bot' ? (
        <Bot
          className="h-4 w-4 animate-pulse text-emerald-600"
          aria-hidden="true"
        />
      ) : null}
      <span className="truncate">
        Đang tới lượt{' '}
        <strong>
          {expectedActor?.displayName ?? currentPlayer?.displayName}
        </strong>
        ...
      </span>
    </div>
  );
}

export interface MonopolyTacticalPanelProps
  extends Omit<PrimaryCtaProps, 'compact'> {
  onSelectTile: (tileIndex: number) => void;
  onOpenTrade: () => void;
  onOpenMyDeeds: () => void;
}

export function MonopolyTacticalPanel({
  gameState,
  localPlayer,
  currentPlayer,
  expectedActor,
  isMyExpectedAction,
  buyTile,
  hasLocalDebt,
  hasLocalMortgageTransfer,
  submitting,
  onAction,
  onOpenJail,
  onOpenLiquidation,
  onOpenVictory,
  onDismissCardOverlay,
  onSelectTile,
  onOpenTrade,
  onOpenMyDeeds,
}: MonopolyTacticalPanelProps) {
  const logEvents = [...gameState.events].reverse().slice(0, 35);

  return (
    <aside
      aria-label="Bảng điều khiển chiến thuật và nhật ký"
      className="order-3 space-y-4 lg:col-span-3"
    >
      {/* Tactical Command Panel */}
      <div className="space-y-3 rounded-2xl border-2 border-amber-500/35 bg-[var(--surface-card)] p-4 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Trạng Thái Lượt Đấu
            </p>
            <p className="text-sm font-extrabold text-[var(--ink-primary)]">
              {getPhaseLabelVi(gameState.phase)}
            </p>
          </div>
          {gameState.lastDice ? (
            <div className="font-mono rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-right text-xs font-extrabold">
              <span>
                {gameState.lastDice[0]} + {gameState.lastDice[1]} ={' '}
                {gameState.lastDice[0] + gameState.lastDice[1]}
              </span>
              {gameState.lastDiceWasDoubles ? (
                <span className="block font-sans text-[10px] text-amber-600 dark:text-amber-300">
                  TUNG ĐÔI!
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Contextual Primary CTA */}
        <MonopolyPrimaryCta
          gameState={gameState}
          localPlayer={localPlayer}
          currentPlayer={currentPlayer}
          expectedActor={expectedActor}
          isMyExpectedAction={isMyExpectedAction}
          buyTile={buyTile}
          hasLocalDebt={hasLocalDebt}
          hasLocalMortgageTransfer={hasLocalMortgageTransfer}
          submitting={submitting}
          onAction={onAction}
          onOpenJail={onOpenJail}
          onOpenLiquidation={onOpenLiquidation}
          onOpenVictory={onOpenVictory}
          onDismissCardOverlay={onDismissCardOverlay}
        />

        {/* Buy-tile mini summary */}
        {buyTile && isMyExpectedAction ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
            <p className="font-bold text-[var(--ink-primary)]">
              {buyTile.nameVi}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
              {buyTile.subtitleVi} · Giá {formatVndK(buyTile.price ?? 0)}
            </p>
            <button
              type="button"
              onClick={() => onSelectTile(buyTile.index)}
              className="mt-2 text-[11px] font-bold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
            >
              Xem chi tiết bảng giá Sổ Đỏ
            </button>
          </div>
        ) : null}

        {/* Quick Tools */}
        <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            disabled={
              !localPlayer ||
              localPlayer.bankrupt ||
              gameState.phase === 'game_over'
            }
            onClick={onOpenTrade}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-sky-500/50 disabled:opacity-45"
          >
            <Handshake className="h-4 w-4 text-sky-600" aria-hidden="true" />
            Giao Dịch
          </button>
          <button
            type="button"
            onClick={onOpenMyDeeds}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-amber-500/50"
          >
            <BookOpen className="h-4 w-4 text-amber-600" aria-hidden="true" />
            Quản Lý Sổ Đỏ
          </button>
        </div>
      </div>

      {/* Live Event Log Ticker */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
        <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
          <ScrollText
            className="h-3.5 w-3.5 text-emerald-600"
            aria-hidden="true"
          />
          Nhật Ký Diễn Biến
        </h3>
        <ul className="mt-3 max-h-[340px] space-y-2 overflow-y-auto pr-1 text-xs">
          {logEvents.map((ev) => {
            const actor = gameState.players.find((p) => p.id === ev.actorId);
            const tile =
              typeof ev.tileIndex === 'number'
                ? getTileSpec(ev.tileIndex)
                : null;
            return (
              <li
                key={ev.seq}
                className="bg-[var(--surface-elevated)]/70 flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] px-2.5 py-2"
              >
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: actor
                      ? getPlayerColor(actor.seatIndex)
                      : '#D97706',
                  }}
                  aria-hidden="true"
                />
                <span className="leading-relaxed text-[var(--ink-primary)]">
                  {ev.messageVi}
                  {tile && !ev.messageVi.includes(tile.shortNameVi)
                    ? ` (${tile.shortNameVi})`
                    : ''}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
