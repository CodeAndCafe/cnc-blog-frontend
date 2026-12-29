'use client';

import { Lock, ShieldAlert, ShieldCheck, Ticket } from 'lucide-react';
import React from 'react';

import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import { getPlayerById } from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  JailEntrySource,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';

import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';

export interface JailEntryConfirmModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  submitting?: boolean;
  onAction: (action: ActionPayload) => void;
  onClose: () => void;
}

function getJailEntrySourceLabelVi(
  source: JailEntrySource,
  cardId?: string,
): string {
  switch (source) {
    case 'go_to_jail_tile':
      return 'Dừng ô Vào Tù (Ô 30)';
    case 'card':
      return cardId ? `Rút thẻ Vào Tù (${cardId})` : 'Rút thẻ Vào Tù';
    case 'three_doubles':
      return 'Tung đôi 3 lần liên tiếp';
    default:
      return 'Lệnh vào Nhà Tù';
  }
}

export function JailEntryConfirmModal({
  open,
  gameState,
  localPlayerId,
  submitting = false,
  onAction,
  onClose,
}: JailEntryConfirmModalProps) {
  const pending = gameState.pendingJailEntry;
  const player = getPlayerById(gameState, localPlayerId);

  if (!open || !pending || !player || pending.playerId !== player.id) {
    return null;
  }

  const goojfCount = Math.max(pending.goojfCount, player.goojfCards.length);
  const noRentInJail = Boolean(gameState.rules.noRentInJail);
  const sourceLabel = getJailEntrySourceLabelVi(pending.source, pending.cardId);

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      title="Xác Nhận Dùng Thẻ Ra Tù Miễn Phí"
      subtitle="Hệ thống không bao giờ tự động sử dụng thẻ của bạn. Hãy chọn dùng ngay hoặc giữ lại."
      accentColor="#DC2626"
      size="md"
      badge={
        <>
          <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Lệnh Vào Tù
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            Đang giữ {goojfCount} Thẻ Ra Tù Miễn Phí
          </span>
        </>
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
        {/* Why player is being sent to Jail */}
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wide text-rose-800 dark:text-rose-200">
              Nguyên nhân vào Nhà Tù
            </span>
            <span className="rounded-md bg-rose-600/20 px-2 py-0.5 text-[11px] font-bold text-rose-800 dark:text-rose-200">
              {sourceLabel}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-[var(--ink-primary)]">
            {pending.reasonVi}
          </p>
        </div>

        {/* Two Explicit Choices (>= 48px height) */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={submitting || goojfCount <= 0}
            onClick={() => {
              onAction({ type: 'confirm_jail_use_goojf' });
              onClose();
            }}
            className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-left text-white shadow-md shadow-emerald-600/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Ticket className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-extrabold">
                  Dùng Thẻ Ra Tù Miễn Phí Ngay
                </p>
                <p className="text-xs text-emerald-50/90">
                  Miễn vào Tù ngay lập tức, chuyển sang Thăm Tù (Ô 10) và tự do
                  di chuyển ở lượt sau.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-white/20 px-2.5 py-1 text-xs font-extrabold">
              Dùng 1/{goojfCount}
            </span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              onAction({ type: 'confirm_jail_enter' });
              onClose();
            }}
            className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-xl border border-orange-500/45 bg-[var(--surface-elevated)] px-4 py-3 text-left transition hover:border-orange-500 hover:bg-orange-500/10 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-700 dark:text-orange-300">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--ink-primary)]">
                  Giữ Lại Thẻ (Chấp Nhận Vào Tù)
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Cất Thẻ Ra Tù để dùng sau hoặc mang đi giao dịch. Nhân vật vào
                  Nhà Tù (Ô 10) an toàn.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-orange-500/40 bg-orange-500/15 px-2.5 py-1 text-xs font-extrabold text-orange-800 dark:text-orange-200">
              Giữ thẻ
            </span>
          </button>
        </div>

        {/* Rule-aware strategic hint */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {noRentInJail ? (
            <>
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <p>
                <strong className="text-amber-700 dark:text-amber-300">
                  Luật VN đang bật: Ở Tù không được thu tiền thuê đất.
                </strong>{' '}
                Dùng Thẻ Miễn Tù ngay sẽ giúp bạn bảo vệ dòng tiền thu thuê từ
                các bất động sản đang sở hữu.
              </p>
            </>
          ) : (
            <>
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <p>
                <strong className="text-[var(--ink-primary)]">
                  Gợi ý chiến thuật:
                </strong>{' '}
                Ở luật chuẩn bạn vẫn thu tiền thuê đất khi đang ở Tù. Giữ thẻ
                lại đôi khi rất có lợi ở cuối ván để tránh dừng vào khu Khách
                Sạn của đối thủ.
              </p>
            </>
          )}
        </div>
      </div>
    </CollectorDialogShell>
  );
}
