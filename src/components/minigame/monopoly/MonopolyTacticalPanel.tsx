'use client';

import {
  AlertOctagon,
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  Coins,
  Dices,
  Gauge,
  Gavel,
  Handshake,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Scale,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Volume2,
  VolumeX,
  WifiOff,
  Zap,
} from 'lucide-react';
import React, { memo, useMemo } from 'react';

import {
  formatVndK,
  getTileSpec,
  hasMonopoly,
  playMonopolySfx,
} from '@/lib/minigame/monopoly';
import type { MonopolySfxName } from '@/lib/minigame/monopoly/soundFx';
import type {
  ActionPayload,
  BoardTileSpec,
  GameEvent,
  GameEventType,
  GamePhase,
  GameSpeed,
  MonopolyGameState,
  PlayerState,
  RoomSnapshot,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import {
  getModeLabelVi,
  getPhaseLabelVi,
  getPlayerColor,
} from '@/components/minigame/monopoly/monopolyUiHelpers';
import { MonopolyWaitingLobby } from '@/components/minigame/monopoly/MonopolyWaitingLobby';

const SPEED_OPTIONS: ReadonlyArray<{ id: GameSpeed; label: string }> = [
  { id: 'relaxed', label: 'Chậm' },
  { id: 'normal', label: 'Vừa' },
  { id: 'fast', label: 'Nhanh' },
];

export interface MonopolyArenaHeaderProps {
  gameState: MonopolyGameState;
  isOfflineMode: boolean;
  gameSpeed: GameSpeed;
  muted: boolean;
  onGameSpeedChange: (speed: GameSpeed) => void;
  onToggleMute: () => void;
  onLeave: () => void;
}

export const MonopolyArenaHeader = memo(function MonopolyArenaHeader({
  gameState,
  isOfflineMode,
  gameSpeed,
  muted,
  onGameSpeedChange,
  onToggleMute,
  onLeave,
}: MonopolyArenaHeaderProps) {
  const hasVnClassicRules = Boolean(
    gameState.rules.incomeTaxChoice ||
      gameState.rules.noRentInJail ||
      gameState.rules.skipAuctionOnDecline,
  );
  const hasVnQuickWin = Boolean(gameState.rules.vietnamQuickWin);
  const vnClassicTitle = [
    gameState.rules.incomeTaxChoice ? 'Thuế 2.000K / 10%' : null,
    gameState.rules.noRentInJail ? 'Ở Tù không thu thuê' : null,
    gameState.rules.skipAuctionOnDecline ? 'Bỏ qua đấu giá' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 shadow-sm sm:px-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/15 px-2.5 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-200">
          Vòng {gameState.roundNumber} · Lượt {gameState.turnNumber}
        </span>
        <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
          {getModeLabelVi(gameState.mode, gameState.botDifficulty)}
        </span>
        <span
          className={cn(
            'rounded-lg px-2.5 py-1 text-xs font-bold',
            gameState.ruleMode === 'official'
              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
              : 'bg-slate-500/15 text-[var(--ink-secondary)]',
          )}
        >
          {gameState.ruleMode === 'official' ? 'Luật Chuẩn' : 'Giao Hữu'}
        </span>
        {hasVnClassicRules ? (
          <span
            title={vnClassicTitle}
            className="rounded-lg border border-orange-500/40 bg-orange-500/15 px-2.5 py-1 text-xs font-bold text-orange-800 dark:text-orange-200"
          >
            Cổ Điển VN
          </span>
        ) : null}
        {hasVnQuickWin ? (
          <span
            title="Thắng nhanh: đủ 3 Bộ Màu hoặc đủ 4 Nhà Ga"
            className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-xs font-bold text-violet-800 dark:text-violet-200"
          >
            Thắng Nhanh
          </span>
        ) : null}
        {isOfflineMode ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-800 dark:text-amber-200">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            Ngoại tuyến
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div
          role="group"
          aria-label="Tốc độ trận đấu"
          className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5"
        >
          <span
            className="hidden items-center pl-2 pr-1 text-[11px] font-bold text-[var(--ink-secondary)] sm:inline-flex"
            aria-hidden="true"
          >
            <Gauge className="h-3.5 w-3.5 text-amber-600" />
          </span>
          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={gameSpeed === opt.id}
              onClick={() => onGameSpeedChange(opt.id)}
              className={cn(
                'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                gameSpeed === opt.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] transition hover:border-amber-500/50"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-rose-500" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onLeave}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Rời Phòng
        </button>
      </div>
    </header>
  );
});

function getTacticalPhaseLabelVi(phase: GamePhase): string {
  switch (phase) {
    case 'jail_entry_confirm':
      return 'Xác nhận Thẻ Ra Tù';
    case 'tax_choice':
      return 'Chọn cách nộp Thuế';
    case 'utility_card_roll':
      return 'Tung xúc xắc Tiện Ích (x10)';
    default:
      return getPhaseLabelVi(phase);
  }
}

export type ArenaModalTarget =
  | 'jail'
  | 'jailEntry'
  | 'tax'
  | 'liquidation'
  | 'victory';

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
  isChoreographyBusy?: boolean;
  compact?: boolean;
  onAction: (action: ActionPayload) => void;
  onOpenModal: (target: ArenaModalTarget) => void;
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
  isChoreographyBusy = false,
  compact = false,
  onAction,
  onOpenModal,
  onDismissCardOverlay,
}: PrimaryCtaProps) {
  if (gameState.phase === 'game_over') {
    return (
      <button
        type="button"
        onClick={() => onOpenModal('victory')}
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
        onClick={() => onOpenModal('liquidation')}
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
        onClick={() => onOpenModal('liquidation')}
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

  if (isChoreographyBusy && gameState.phase !== 'auction') {
    return (
      <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 text-xs font-bold text-amber-800 dark:text-amber-200">
        <Dices
          className="h-4 w-4 motion-safe:animate-pulse"
          aria-hidden="true"
        />
        <span className="truncate">Đang diễn hoạt nước đi...</span>
      </div>
    );
  }

  if (gameState.phase === 'jail_entry_confirm' && isMyExpectedAction) {
    return (
      <button
        type="button"
        disabled={submitting}
        onClick={() => onOpenModal('jailEntry')}
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-orange-600 px-4 text-sm font-extrabold text-white shadow-lg shadow-rose-600/25 hover:brightness-105 disabled:pointer-events-none disabled:opacity-50',
          TACTILE_CTA_MOTION,
        )}
      >
        <Ticket className="h-4 w-4" aria-hidden="true" />
        Xác Nhận Thẻ Miễn Tù
      </button>
    );
  }

  if (gameState.phase === 'tax_choice' && isMyExpectedAction) {
    return (
      <button
        type="button"
        disabled={submitting}
        onClick={() => onOpenModal('tax')}
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-105 disabled:pointer-events-none disabled:opacity-50',
          TACTILE_CTA_MOTION,
        )}
      >
        <Scale className="h-4 w-4" aria-hidden="true" />
        Chọn Cách Nộp Thuế
      </button>
    );
  }

  if (gameState.phase === 'utility_card_roll' && isMyExpectedAction) {
    return (
      <button
        type="button"
        disabled={submitting}
        onClick={() => onAction({ type: 'roll_utility_dice' })}
        className={cn(
          'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 px-4 text-xs font-extrabold text-white shadow-lg shadow-teal-600/25 hover:brightness-110 disabled:pointer-events-none disabled:opacity-50 sm:text-sm',
          TACTILE_CTA_MOTION,
        )}
      >
        <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Tung Xúc Xắc Công Ty Tiện Ích (x10)</span>
      </button>
    );
  }

  if (gameState.phase === 'jail_decision' && isMyExpectedAction) {
    return (
      <button
        type="button"
        onClick={() => onOpenModal('jail')}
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
    const skipAuction = Boolean(gameState.rules.skipAuctionOnDecline);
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
          <span className="truncate">
            {skipAuction ? 'Bỏ Qua (Không Đấu Giá)' : 'Đấu Giá Bắt Buộc'}
          </span>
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
        Nhận Thẻ & Áp Dụng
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

const SIMPLE_EVENT_SFX: Partial<Record<GameEventType, MonopolySfxName>> = {
  passed_go: 'go_jackpot',
  free_parking_won: 'go_jackpot',
  rent_paid: 'cash_register',
  debt_paid: 'cash_register',
  auction_started: 'auction_gavel',
  auction_won: 'auction_gavel',
  sent_to_jail: 'jail_clang',
  house_sold: 'build_thud',
  player_bankrupt: 'bankrupt_drop',
  vietnam_quick_win: 'vn_quick_win',
  game_over: 'victory_fanfare',
};

export function playMonopolyEventSfx(
  ev: GameEvent,
  state: MonopolyGameState,
): void {
  if (ev.type === 'property_bought') {
    const tile =
      typeof ev.tileIndex === 'number' ? getTileSpec(ev.tileIndex) : null;
    const mono =
      ev.actorId &&
      tile?.colorGroup &&
      hasMonopoly(state, ev.actorId, tile.colorGroup);
    playMonopolySfx(mono ? 'monopoly_fanfare' : 'cash_register');
  } else if (ev.type === 'house_built') {
    const isHotel =
      typeof ev.tileIndex === 'number' &&
      Boolean(state.properties[ev.tileIndex]?.hotel);
    playMonopolySfx(isHotel ? 'hotel_upgrade' : 'build_thud');
  } else {
    const cue = SIMPLE_EVENT_SFX[ev.type];
    if (cue) playMonopolySfx(cue);
  }
}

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
    case 'rent_waived':
      return {
        rowClass: 'border-teal-500/35 bg-teal-500/10 dark:border-teal-400/30',
        badgeClass: 'bg-teal-500/20 text-teal-800 dark:text-teal-200',
        tagLabel: 'MIỄN THUÊ',
        icon: <ShieldCheck className="h-3 w-3" aria-hidden="true" />,
      };
    case 'rent_paid':
    case 'tax_paid':
      return {
        rowClass: 'border-rose-500/30 bg-rose-500/5',
        badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
        tagLabel: ev.type === 'rent_paid' ? 'THUÊ' : 'THUẾ',
        icon: <Coins className="h-3 w-3" aria-hidden="true" />,
      };
    case 'tax_choice_prompt':
      return {
        rowClass: 'border-amber-500/35 bg-amber-500/10',
        badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-200',
        tagLabel: 'CHỌN THUẾ',
        icon: <Scale className="h-3 w-3" aria-hidden="true" />,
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
    case 'jail_entry_prompt':
      return {
        rowClass: 'border-orange-500/40 bg-orange-500/10',
        badgeClass: 'bg-orange-500/20 text-orange-800 dark:text-orange-200',
        tagLabel: 'THẺ TÙ',
        icon: <Ticket className="h-3 w-3" aria-hidden="true" />,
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
      if (ev.sentiment === 'positive') {
        return {
          rowClass: 'border-emerald-500/35 bg-emerald-500/10',
          badgeClass:
            'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200',
          tagLabel: 'LỘC PHÁT',
          icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
        };
      }
      if (ev.sentiment === 'negative') {
        return {
          rowClass: 'border-rose-500/35 bg-rose-500/10',
          badgeClass: 'bg-rose-500/20 text-rose-800 dark:text-rose-200',
          tagLabel: 'RỦI RO',
          icon: <AlertOctagon className="h-3 w-3" aria-hidden="true" />,
        };
      }
      return {
        rowClass: 'border-violet-500/30 bg-violet-500/5',
        badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
        tagLabel: 'LÁ BÀI',
        icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
      };
    case 'player_bankrupt':
      return {
        rowClass: 'border-rose-600/45 bg-rose-600/12',
        badgeClass: 'bg-rose-600/20 text-rose-700 dark:text-rose-300',
        tagLabel: 'PHÁ SẢN',
        icon: <AlertOctagon className="h-3 w-3" aria-hidden="true" />,
      };
    case 'vietnam_quick_win':
      return {
        rowClass:
          'border-amber-500/55 bg-gradient-to-r from-amber-500/15 to-yellow-500/10',
        badgeClass: 'bg-amber-500/25 text-amber-900 dark:text-amber-200',
        tagLabel: 'THẮNG NHANH',
        icon: <Trophy className="h-3 w-3" aria-hidden="true" />,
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
  onSelectTile,
  onOpenTrade,
  onOpenMyDeeds,
  ...ctaProps
}: MonopolyTacticalPanelProps) {
  const {
    gameState,
    localPlayer,
    isMyExpectedAction,
    buyTile,
    isChoreographyBusy = false,
  } = ctaProps;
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
  const maskedCardSeq =
    isChoreographyBusy && gameState.phase === 'card_reveal'
      ? (logEvents.find((e) => e.type === 'card_drawn')?.seq ?? null)
      : null;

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
              {getTacticalPhaseLabelVi(gameState.phase)}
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
        <MonopolyPrimaryCta {...ctaProps} />

        {/* Buy-tile mini summary */}
        {buyTile && isMyExpectedAction && !isChoreographyBusy ? (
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
            const isMaskedCard =
              maskedCardSeq !== null && ev.seq === maskedCardSeq;
            const tile =
              !isMaskedCard && typeof ev.tileIndex === 'number'
                ? getTileSpec(ev.tileIndex)
                : null;
            const visual: EventVisualMeta = isMaskedCard
              ? {
                  rowClass: 'border-amber-500/35 bg-amber-500/10',
                  badgeClass:
                    'bg-amber-500/20 text-amber-800 dark:text-amber-200',
                  tagLabel: 'QUAY THẺ',
                  icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
                }
              : getEventVisualMeta(ev);
            const isChestCard =
              ev.cardId?.startsWith('CC') ||
              (!ev.cardId &&
                gameState.lastDrawnCard?.card.deck === 'community_chest');
            const deckNameVi = isChestCard ? 'Khí Vận' : 'Cơ Hội';
            const displayMessage = isMaskedCard
              ? actor
                ? `${actor.displayName} đang rút lá bài ${deckNameVi}...`
                : `Đang rút lá bài ${deckNameVi}...`
              : ev.messageVi;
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
                    {displayMessage}
                    {tile && !displayMessage.includes(tile.shortNameVi)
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

export interface MonopolyMobileActionBarProps
  extends Omit<PrimaryCtaProps, 'compact'> {
  onOpenTrade: () => void;
  onOpenMyDeeds: () => void;
}

export const MonopolyMobileActionBar = memo(function MonopolyMobileActionBar({
  onOpenTrade,
  onOpenMyDeeds,
  ...ctaProps
}: MonopolyMobileActionBarProps) {
  return (
    <div className="bg-[var(--surface-card)]/95 fixed inset-x-0 bottom-0 z-40 border-t border-amber-500/40 p-3 shadow-2xl backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-2xl items-center gap-2">
        <div className="min-w-0 flex-1">
          <MonopolyPrimaryCta {...ctaProps} compact />
        </div>
        <button
          type="button"
          disabled={!ctaProps.localPlayer || ctaProps.localPlayer.bankrupt}
          onClick={onOpenTrade}
          aria-label="Mở Giao Dịch"
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-sky-600"
        >
          <Handshake className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpenMyDeeds}
          aria-label="Quản Lý Sổ Đỏ"
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-amber-600"
        >
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});

export interface MonopolyWaitingViewProps {
  room: RoomSnapshot;
  localPlayerId: string | null;
  starting: boolean;
  actionError: string | null;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

export const MonopolyWaitingView = memo(function MonopolyWaitingView({
  room,
  localPlayerId,
  starting,
  actionError,
  onStartGame,
  onLeaveRoom,
}: MonopolyWaitingViewProps) {
  return (
    <div className="space-y-4">
      {actionError ? (
        <div
          role="alert"
          className="mx-auto max-w-4xl rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-800 dark:text-rose-200"
        >
          {actionError}
        </div>
      ) : null}
      <MonopolyWaitingLobby
        room={room}
        localPlayerId={localPlayerId}
        starting={starting}
        onStartGame={onStartGame}
        onLeaveRoom={onLeaveRoom}
      />
    </div>
  );
});
