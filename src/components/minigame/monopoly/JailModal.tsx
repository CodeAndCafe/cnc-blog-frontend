'use client';

import { Dices, KeyRound, ShieldCheck, Ticket, Wallet } from 'lucide-react';
import React from 'react';

import {
  formatVndK,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import { getPlayerById } from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';

export interface JailModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  submitting?: boolean;
  onAction: (action: ActionPayload) => void;
  onClose: () => void;
}

export function JailModal({
  open,
  gameState,
  localPlayerId,
  submitting = false,
  onAction,
  onClose,
}: JailModalProps) {
  const player = getPlayerById(gameState, localPlayerId);
  if (!open || !player || !player.inJail) {
    return null;
  }

  const currentJailTurn = Math.min(
    player.jailTurns + 1,
    MONOPOLY_CONSTANTS.MAX_JAIL_TURNS,
  );
  const canPayBail = player.cash >= MONOPOLY_CONSTANTS.JAIL_BAIL;
  const goojfCount = player.goojfCards.length;
  const isFinalJailTurn = currentJailTurn >= MONOPOLY_CONSTANTS.MAX_JAIL_TURNS;

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      title="Giải Quyết Nhà Tù"
      subtitle="Chọn 1 trong 3 cách chuẩn quốc tế để rời Nhà Tù trong lượt này."
      accentColor="#EA580C"
      size="md"
      badge={
        <span className="inline-flex items-center gap-1 rounded-md bg-orange-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Lượt ở Tù {currentJailTurn} / {MONOPOLY_CONSTANTS.MAX_JAIL_TURNS}
        </span>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--ink-secondary)]">
            Tiền mặt hiện tại:{' '}
            <strong className="font-mono text-[var(--ink-primary)]">
              {formatVndK(player.cash)}
            </strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--ink-primary)] transition hover:border-amber-500/50"
          >
            Xem bàn cờ / Quản lý sổ đỏ trước
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Turn progress strip */}
        <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-orange-900 dark:text-orange-200">
              Tiến độ giam giữ tại Ô 10 (Nhà Tù)
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold',
                    step <= currentJailTurn
                      ? 'bg-orange-600 text-white'
                      : 'border border-orange-500/40 bg-[var(--surface-card)] text-[var(--ink-muted)]',
                  )}
                >
                  {step}
                </span>
              ))}
            </div>
          </div>
          {isFinalJailTurn ? (
            <p className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
              Đây là lượt thứ 3 trong Tù: nếu tung không ra đôi, bạn sẽ tự động
              phải nộp bảo lãnh {formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL)} và di
              chuyển theo số điểm vừa tung.
            </p>
          ) : (
            <p className="mt-2 text-xs text-orange-900/80 dark:text-orange-200/85">
              Bạn còn {MONOPOLY_CONSTANTS.MAX_JAIL_TURNS - currentJailTurn + 1}{' '}
              cơ hội tung đôi trước khi bắt buộc nộp bảo lãnh 500K.
            </p>
          )}
        </div>

        {/* 3 Official Jail Exit Options */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={submitting || !canPayBail}
            onClick={() => {
              onAction({ type: 'pay_jail_bail' });
              onClose();
            }}
            className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border border-amber-500/45 bg-[var(--surface-elevated)] px-4 py-3 text-left transition hover:border-amber-500 hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--ink-primary)]">
                  Nộp Bảo Lãnh {formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL)}
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Ra Tù ngay lập tức và tung xúc xắc đi bình thường (vẫn được
                  thưởng tung đôi).
                </p>
              </div>
            </div>
            <span className="font-mono shrink-0 text-xs font-extrabold text-amber-700 dark:text-amber-300">
              -{formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL)}
            </span>
          </button>

          <button
            type="button"
            disabled={submitting || goojfCount === 0}
            onClick={() => {
              onAction({ type: 'use_jail_card' });
              onClose();
            }}
            className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border border-emerald-500/45 bg-[var(--surface-elevated)] px-4 py-3 text-left transition hover:border-emerald-500 hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Ticket className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--ink-primary)]">
                  Dùng Thẻ Ra Tù Miễn Phí
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Miễn phí bảo lãnh và tung xúc xắc ngay. Bạn đang giữ{' '}
                  {goojfCount} thẻ.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-600/15 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {goojfCount} thẻ
            </span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              onAction({ type: 'roll_jail_doubles' });
              onClose();
            }}
            className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-left text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Dices className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-extrabold">
                  Tung Đôi Ra Tù Miễn Phí
                </p>
                <p className="text-xs text-emerald-100">
                  Ra hai mặt giống nhau sẽ thoát Tù và di chuyển ngay (không
                  được tung thêm lượt).
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-white/20 px-2.5 py-1 text-xs font-extrabold">
              Tung ngay
            </span>
          </button>
        </div>

        {/* Official reassurance note */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <p>
            <strong>Quyền lợi chuẩn khi đang ở Tù:</strong> Bạn vẫn thu đủ tiền
            thuê đất, tham gia Đấu Giá, mở Giao Dịch, Xây/Bán nhà và Thế
            chấp/Chuộc đất hoàn toàn bình thường.
          </p>
        </div>
      </div>
    </CollectorDialogShell>
  );
}
