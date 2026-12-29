'use client';

import {
  AlertOctagon,
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  Coins,
  Dices,
  Gavel,
  Handshake,
  Home,
  KeyRound,
  Lock,
  ScrollText,
  Sparkles,
  Trophy,
} from 'lucide-react';
import React, { memo, useMemo } from 'react';

import { formatVndK, getTileSpec } from '@/lib/minigame/monopoly';
import type {
  ActionPayload,
  BoardTileSpec,
  GameEvent,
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

const TACTILE_CTA_MOTION =
  'transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-card)]';

export const MonopolyPrimaryCta = memo(function MonopolyPrimaryCta({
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
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-4 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-105',
          TACTILE_CTA_MOTION,
        )}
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
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 hover:bg-amber-400',
          TACTILE_CTA_MOTION,
        )}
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
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-extrabold text-white shadow-lg shadow-rose-600/25 hover:bg-rose-500',
          TACTILE_CTA_MOTION,
        )}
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
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-extrabold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-500',
          TACTILE_CTA_MOTION,
        )}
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
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 px-4 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/30 ring-1 ring-emerald-300/40 hover:brightness-110 disabled:pointer-events-none disabled:opacity-50',
          TACTILE_CTA_MOTION,
        )}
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
          className={cn(
            'inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-3 text-xs font-extrabold text-white shadow-lg shadow-emerald-600/25 hover:brightness-110 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm',
            TACTILE_CTA_MOTION,
          )}
        >
          <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Mua Đất ({formatVndK(price)})</span>
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => onAction({ type: 'decline_property' })}
          className={cn(
            'inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/55 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-800 hover:bg-amber-500/25 disabled:pointer-events-none disabled:opacity-50 dark:text-amber-200 sm:text-sm',
            TACTILE_CTA_MOTION,
          )}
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
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/25 hover:bg-amber-400 disabled:pointer-events-none disabled:opacity-50',
          TACTILE_CTA_MOTION,
        )}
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
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-500 disabled:pointer-events-none disabled:opacity-50',
          TACTILE_CTA_MOTION,
        )}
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
});

interface EventVisualMeta {
  rowClass: string;
  badgeClass: string;
  tagLabel?: string;
  icon: React.ReactNode;
}

function getEventVisualMeta(ev: GameEvent): EventVisualMeta {
  const isDoubles =
    ev.type === 'dice_rolled' && Boolean(ev.dice && ev.dice[0] === ev.dice[1]);

  if (isDoubles) {
    return {
      rowClass:
        'border-amber-500/40 bg-amber-500/10 dark:border-amber-400/35 dark:bg-amber-500/10',
      badgeClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
      tagLabel: 'ĐÔI',
      icon: <Dices className="h-3 w-3" aria-hidden="true" />,
    };
  }

  switch (ev.type) {
    case 'passed_go':
    case 'free_parking_won':
      return {
        rowClass:
          'border-emerald-500/35 bg-emerald-500/10 dark:border-emerald-400/30',
        badgeClass: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
        tagLabel: ev.type === 'passed_go' ? 'GO' : 'QUỸ',
        icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
      };
    case 'rent_paid':
    case 'tax_paid':
      return {
        rowClass: 'border-rose-500/30 bg-rose-500/5',
        badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
        tagLabel: ev.type === 'rent_paid' ? 'THUÊ' : 'THUẾ',
        icon: <Coins className="h-3 w-3" aria-hidden="true" />,
      };
    case 'property_bought':
      return {
        rowClass: 'border-emerald-500/25 bg-[var(--surface-elevated)]/85',
        badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        icon: <Home className="h-3 w-3" aria-hidden="true" />,
      };
    case 'house_built':
    case 'house_sold':
      return {
        rowClass: 'border-amber-500/30 bg-amber-500/5',
        badgeClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
        tagLabel: ev.type === 'house_built' ? 'XÂY' : undefined,
        icon: <Building2 className="h-3 w-3" aria-hidden="true" />,
      };
    case 'sent_to_jail':
      return {
        rowClass: 'border-orange-500/40 bg-orange-500/10',
        badgeClass: 'bg-orange-500/20 text-orange-700 dark:text-orange-300',
        tagLabel: 'TÙ',
        icon: <Lock className="h-3 w-3" aria-hidden="true" />,
      };
    case 'left_jail':
      return {
        rowClass: 'border-sky-500/30 bg-[var(--surface-elevated)]/80',
        badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
        icon: <KeyRound className="h-3 w-3" aria-hidden="true" />,
      };
    case 'auction_started':
    case 'auction_won':
      return {
        rowClass: 'border-amber-500/35 bg-amber-500/10',
        badgeClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
        tagLabel: 'ĐẤU GIÁ',
        icon: <Gavel className="h-3 w-3" aria-hidden="true" />,
      };
    case 'trade_proposed':
    case 'trade_accepted':
      return {
        rowClass: 'border-sky-500/30 bg-sky-500/5',
        badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
        icon: <Handshake className="h-3 w-3" aria-hidden="true" />,
      };
    case 'card_drawn':
      return {
        rowClass: 'border-violet-500/30 bg-violet-500/5',
        badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
        icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
      };
    case 'player_bankrupt':
      return {
        rowClass: 'border-rose-600/45 bg-rose-600/12',
        badgeClass: 'bg-rose-600/20 text-rose-700 dark:text-rose-300',
        tagLabel: 'PHÁ SẢN',
        icon: <AlertOctagon className="h-3 w-3" aria-hidden="true" />,
      };
    case 'game_over':
      return {
        rowClass: 'border-amber-500/55 bg-amber-500/15',
        badgeClass: 'bg-amber-500/25 text-amber-800 dark:text-amber-200',
        tagLabel: 'VÔ ĐỊCH',
        icon: <Trophy className="h-3 w-3" aria-hidden="true" />,
      };
    default:
      return {
        rowClass:
          'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/70',
        badgeClass: '',
        icon: null,
      };
  }
}

export interface MonopolyTacticalPanelProps
  extends Omit<PrimaryCtaProps, 'compact'> {
  onSelectTile: (tileIndex: number) => void;
  onOpenTrade: () => void;
  onOpenMyDeeds: () => void;
}

export const MonopolyTacticalPanel = memo(function MonopolyTacticalPanel({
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
  // O(1) actor lookup map for the entire event log ticker
  const playerById = useMemo(() => {
    const map = new Map<string, PlayerState>();
    for (const p of gameState.players) {
      map.set(p.id, p);
    }
    return map;
  }, [gameState.players]);

  const logEvents = useMemo(
    () => [...gameState.events].reverse().slice(0, 35),
    [gameState.events],
  );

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
              className="mt-2 inline-flex min-h-[32px] items-center text-[11px] font-bold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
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
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-sky-500/50 active:scale-[0.98] disabled:opacity-45"
          >
            <Handshake className="h-4 w-4 text-sky-600" aria-hidden="true" />
            Giao Dịch
          </button>
          <button
            type="button"
            onClick={onOpenMyDeeds}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-amber-500/50 active:scale-[0.98]"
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
            const actor = ev.actorId ? playerById.get(ev.actorId) : undefined;
            const tile =
              typeof ev.tileIndex === 'number'
                ? getTileSpec(ev.tileIndex)
                : null;
            const visual = getEventVisualMeta(ev);
            return (
              <li
                key={ev.seq}
                className={cn(
                  'flex items-start gap-2 rounded-xl border px-2.5 py-2',
                  visual.rowClass,
                )}
              >
                {visual.icon ? (
                  <span
                    className={cn(
                      'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md',
                      visual.badgeClass,
                    )}
                    aria-hidden="true"
                  >
                    {visual.icon}
                  </span>
                ) : (
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: actor
                        ? getPlayerColor(actor.seatIndex)
                        : '#D97706',
                    }}
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1 leading-relaxed text-[var(--ink-primary)]">
                  {visual.tagLabel ? (
                    <span
                      className={cn(
                        'mr-1.5 inline-block rounded px-1.5 py-px align-middle text-[9px] font-extrabold tracking-wide',
                        visual.badgeClass,
                      )}
                    >
                      {visual.tagLabel}
                    </span>
                  ) : null}
                  <span>
                    {ev.messageVi}
                    {tile && !ev.messageVi.includes(tile.shortNameVi)
                      ? ` (${tile.shortNameVi})`
                      : ''}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
});
