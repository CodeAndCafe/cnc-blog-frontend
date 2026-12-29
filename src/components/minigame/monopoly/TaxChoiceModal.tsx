'use client';

import { Banknote, Percent, Scale, Sparkles } from 'lucide-react';
import React from 'react';

import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import { getPlayerById } from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';

export interface TaxChoiceModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  submitting?: boolean;
  onAction: (action: ActionPayload) => void;
  onClose: () => void;
}

export function TaxChoiceModal({
  open,
  gameState,
  localPlayerId,
  submitting = false,
  onAction,
  onClose,
}: TaxChoiceModalProps) {
  const pending = gameState.pendingTaxChoice;
  const player = getPlayerById(gameState, localPlayerId);

  if (!open || !pending || !player || pending.playerId !== player.id) {
    return null;
  }

  const { fixedAmount, percentAmount } = pending;
  const fixedCheaper = fixedAmount < percentAmount;
  const percentCheaper = percentAmount < fixedAmount;
  const savings = Math.abs(fixedAmount - percentAmount);

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      title="Chọn Cách Nộp Thuế Thu Nhập"
      subtitle="Luật Cờ Tỷ Phú Việt Nam (Sato / Phương Nga) tại Ô 04: chọn nộp mức cố định hoặc 10% tổng tài sản."
      accentColor="#D97706"
      size="md"
      badge={
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
          <Scale className="h-3.5 w-3.5" aria-hidden="true" />Ô 04 · Thuế Thu
          Nhập VN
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
            Xem bàn cờ trước
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Savings summary strip */}
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-amber-900 dark:text-amber-200">
              So sánh 2 phương án nộp thuế
            </span>
            {savings > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2.5 py-0.5 font-extrabold text-emerald-800 dark:text-emerald-200">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Tiết kiệm {formatVndK(savings)}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">
            {percentCheaper
              ? `Chọn 10% Tổng Tài Sản (${formatVndK(percentAmount)}) sẽ rẻ hơn mức cố định ${formatVndK(fixedAmount)}.`
              : fixedCheaper
                ? `Chọn nộp cố định ${formatVndK(fixedAmount)} sẽ rẻ hơn 10% Tổng Tài Sản (${formatVndK(percentAmount)}).`
                : `Cả hai phương án đều bằng ${formatVndK(fixedAmount)}.`}
          </p>
        </div>

        {/* Classic VN Tax Choices (>= 48px touch height) */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              onAction({ type: 'choose_income_tax', taxChoice: 'fixed' });
              onClose();
            }}
            className={cn(
              'flex min-h-[68px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45',
              fixedCheaper
                ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/35 hover:bg-emerald-500/15'
                : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/60 hover:bg-amber-500/10',
            )}
          >
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                  fixedCheaper
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                )}
              >
                <Banknote className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-extrabold text-[var(--ink-primary)]">
                    Nộp cố định {formatVndK(fixedAmount)}
                  </p>
                  {fixedCheaper ? (
                    <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      Tiết kiệm hơn
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Trả mức thuế ấn định chuẩn không phụ thuộc vào số lượng bất
                  động sản.
                </p>
              </div>
            </div>
            <span className="font-mono shrink-0 text-sm font-extrabold text-rose-700 dark:text-rose-300">
              -{formatVndK(fixedAmount)}
            </span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              onAction({ type: 'choose_income_tax', taxChoice: 'percent' });
              onClose();
            }}
            className={cn(
              'flex min-h-[68px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45',
              percentCheaper
                ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/35 hover:bg-emerald-500/15'
                : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/60 hover:bg-amber-500/10',
            )}
          >
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                  percentCheaper
                    ? 'bg-emerald-600 text-white'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
                )}
              >
                <Percent className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-extrabold text-[var(--ink-primary)]">
                    Nộp 10% Tổng Tài Sản
                  </p>
                  {percentCheaper ? (
                    <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      Tiết kiệm hơn
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Tính 10% trên tiền mặt và giá trị đất/nhà hiện có: đúng{' '}
                  <strong className="font-mono text-[var(--ink-primary)]">
                    {formatVndK(percentAmount)}
                  </strong>
                  .
                </p>
              </div>
            </div>
            <span className="font-mono shrink-0 text-sm font-extrabold text-rose-700 dark:text-rose-300">
              -{formatVndK(percentAmount)}
            </span>
          </button>
        </div>

        {gameState.rules.freeParkingPot ? (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
            Quỹ Đỗ Xe Miễn Phí đang bật: khoản thuế bạn nộp sẽ được cộng vào hũ
            thưởng tại Ô 20.
          </p>
        ) : null}
      </div>
    </CollectorDialogShell>
  );
}
