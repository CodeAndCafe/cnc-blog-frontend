'use client';

import { Link } from '@tanstack/react-router';
import {
  Award,
  Crown,
  LogIn,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import React from 'react';

import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import { computeFinalStandings } from '@/lib/minigame/monopoly/scoring';
import type { MonopolyGameState } from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board';
import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';
import {
  getModeLabelVi,
  getPlayerColor,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface VictorySummaryModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  isGuestViewer: boolean;
  onPlayAgain: () => void;
  onGoLeaderboard: () => void;
  onClose: () => void;
}

const CONFETTI_DOTS = [
  { left: '6%', delay: '0s', color: '#F59E0B' },
  { left: '15%', delay: '0.2s', color: '#10B981' },
  { left: '26%', delay: '0.45s', color: '#FBBF24' },
  { left: '38%', delay: '0.15s', color: '#34D399' },
  { left: '52%', delay: '0.35s', color: '#F97316' },
  { left: '66%', delay: '0.1s', color: '#F59E0B' },
  { left: '78%', delay: '0.5s', color: '#10B981' },
  { left: '89%', delay: '0.25s', color: '#FDE047' },
] as const;

export function VictorySummaryModal({
  open,
  gameState,
  localPlayerId,
  isGuestViewer,
  onPlayAgain,
  onGoLeaderboard,
  onClose,
}: VictorySummaryModalProps) {
  if (!open || gameState.phase !== 'game_over') {
    return null;
  }

  const standings =
    gameState.standings.length > 0
      ? gameState.standings
      : computeFinalStandings(gameState);

  const winner = standings[0];
  const localStanding = standings.find((s) => s.playerId === localPlayerId);
  const localWon = Boolean(localStanding && localStanding.placement === 1);

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      title={localWon ? 'Chúc Mừng! Bạn Là Tỷ Phú!' : 'Tổng Kết Ván Đấu'}
      subtitle={`${getModeLabelVi(gameState.mode, gameState.botDifficulty)} · ${
        gameState.ruleMode === 'official'
          ? 'Luật Chuẩn Xếp Hạng'
          : 'Luật Nhà Giao Hữu'
      } · ${gameState.turnNumber} lượt`}
      accentColor="#D97706"
      size="lg"
      badge={
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          HOÀN TẤT TRẬN ĐẤU
        </span>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onGoLeaderboard}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 text-sm font-bold text-amber-800 transition hover:bg-amber-500/20 dark:text-amber-200"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Về Bảng Xếp Hạng
          </button>

          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Chơi Ván Mới
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Winner Hero Banner with subtle celebration dots */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 p-5 text-white shadow-lg">
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden"
            aria-hidden="true"
          >
            {CONFETTI_DOTS.map((dot, i) => (
              <span
                key={i}
                className="absolute top-2 h-2 w-2 rounded-full opacity-75 motion-safe:animate-bounce"
                style={{
                  left: dot.left,
                  backgroundColor: dot.color,
                  animationDelay: dot.delay,
                }}
              />
            ))}
          </div>

          <div className="relative z-10 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <img
              src="/minigames/monopoly/trophy-gold.webp"
              alt="Cúp Vàng Tỷ Phú"
              width={96}
              height={96}
              className="h-24 w-24 shrink-0 rounded-2xl border border-amber-400/40 bg-slate-950/40 object-contain p-1.5 shadow-md"
            />
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Crown className="h-4 w-4" aria-hidden="true" />
                Nhà Vô Địch Ván Đấu
              </p>
              <h3 className="mt-1 truncate text-2xl font-black tracking-tight">
                {winner?.displayName ?? 'Tỷ Phú Việt Nam'}
              </h3>
              {winner ? (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className="font-mono rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold text-amber-200">
                    Tài sản ròng: {formatVndK(winner.netWorth)}
                  </span>
                  <span className="font-mono rounded-lg bg-emerald-500/25 px-2.5 py-1 text-xs font-bold text-emerald-200">
                    Điểm xếp hạng: {winner.score.toLocaleString('vi-VN')}
                  </span>
                </div>
              ) : null}
            </div>

            {localStanding ? (
              <div className="shrink-0 rounded-xl border border-amber-400/40 bg-slate-950/55 px-4 py-3 text-center backdrop-blur-sm">
                <p className="text-[11px] uppercase tracking-wider text-emerald-200">
                  Kết Quả Của Bạn
                </p>
                <p className="mt-0.5 text-lg font-black text-amber-300">
                  Hạng #{localStanding.placement}
                </p>
                <p
                  className={cn(
                    'font-mono mt-0.5 inline-flex items-center gap-1 text-xs font-extrabold',
                    localStanding.eloDelta >= 0
                      ? 'text-emerald-300'
                      : 'text-rose-300',
                  )}
                >
                  {localStanding.eloDelta >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {localStanding.eloDelta >= 0
                    ? `+${localStanding.eloDelta}`
                    : localStanding.eloDelta}{' '}
                  ELO
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Ranked Standings Breakdown */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Bảng Tổng Sắp & Phân Tích Tài Sản
          </h4>
          <div className="space-y-2">
            {standings.map((entry) => {
              const player = gameState.players.find(
                (p) => p.id === entry.playerId,
              );
              const assetValue = Math.max(0, entry.netWorth - entry.finalCash);
              const isLocal = entry.playerId === localPlayerId;
              return (
                <div
                  key={entry.playerId}
                  className={cn(
                    'flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between',
                    isLocal
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'font-mono flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-black',
                        entry.placement === 1
                          ? 'bg-amber-400 text-slate-950'
                          : entry.placement === 2
                            ? 'bg-slate-300 text-slate-900'
                            : entry.placement === 3
                              ? 'bg-orange-400/80 text-slate-950'
                              : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                      )}
                    >
                      #{entry.placement}
                    </span>

                    <TokenAvatar
                      tokenId={entry.tokenId}
                      playerColor={getPlayerColor(
                        player?.seatIndex ?? entry.placement - 1,
                      )}
                      size={36}
                      label={entry.displayName}
                    />

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[var(--ink-primary)]">
                          {entry.displayName}
                          {isLocal ? ' (Bạn)' : ''}
                        </p>
                        <span className="rounded-md bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                          {entry.playerType === 'user'
                            ? 'Thành viên'
                            : entry.playerType === 'guest'
                              ? 'Khách'
                              : 'Bot AI'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                        Tiền mặt: {formatVndK(entry.finalCash)} · Đất & Nhà:{' '}
                        {formatVndK(assetValue)} · {entry.propertiesOwned} ô ·{' '}
                        {entry.monopoliesCount} bộ màu
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-2 sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] uppercase text-[var(--ink-muted)]">
                        Tài sản ròng
                      </p>
                      <p className="font-mono text-sm font-extrabold text-[var(--ink-primary)]">
                        {formatVndK(entry.netWorth)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase text-[var(--ink-muted)]">
                        Điểm / ELO
                      </p>
                      <p className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                        {entry.score.toLocaleString('vi-VN')}
                        {entry.playerType !== 'bot' ? (
                          <span
                            className={cn(
                              'ml-1.5 text-xs',
                              entry.eloDelta >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400',
                            )}
                          >
                            (
                            {entry.eloDelta >= 0
                              ? `+${entry.eloDelta}`
                              : entry.eloDelta}
                            )
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Guest Claim CTA */}
        {isGuestViewer ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Sparkles
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300"
                aria-hidden="true"
              />
              <div className="text-xs">
                <p className="font-bold text-[var(--ink-primary)]">
                  Lưu vĩnh viễn thành tích & điểm ELO của bạn!
                </p>
                <p className="mt-0.5 text-[var(--ink-secondary)]">
                  Đăng nhập tài khoản Code & Cafe để gộp toàn bộ chiến thắng từ
                  phiên Khách vào hồ sơ chính thức.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              search={{ redirect: '/mini-game' }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Đăng Nhập Lưu Điểm
            </Link>
          </div>
        ) : null}
      </div>
    </CollectorDialogShell>
  );
}
