'use client';

import {
  AlertOctagon,
  Building2,
  CheckCircle2,
  Coins,
  Handshake,
  Lock,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import React from 'react';

import { formatVndK, getTileSpec } from '@/lib/minigame/monopoly/boardData';
import {
  canDeclareBankruptcy,
  canMortgageTile,
  computeLiquidationValue,
  computeSellBuildingPlan,
  getMortgagePrincipal,
  getPlayerById,
  getPlayerOwnedTiles,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';

import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';
import { getGroupAccentColor } from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface LiquidationModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  submitting?: boolean;
  onAction: (action: ActionPayload) => void;
  onOpenTrade?: () => void;
  onClose?: () => void;
}

export function LiquidationModal({
  open,
  gameState,
  localPlayerId,
  submitting = false,
  onAction,
  onOpenTrade,
  onClose,
}: LiquidationModalProps) {
  const localPlayer = getPlayerById(gameState, localPlayerId);
  if (!open || !localPlayer) {
    return null;
  }

  const myTransfers = gameState.pendingMortgageTransfers.filter(
    (t) => t.playerId === localPlayer.id,
  );
  const myDebt =
    gameState.pendingDebt && gameState.pendingDebt.debtorId === localPlayer.id
      ? gameState.pendingDebt
      : null;

  // View B: 10% Mortgage Transfer Fee Resolution (prioritized when in mortgage_transfer phase or transfers exist without blocking debt)
  const isTransferView =
    myTransfers.length > 0 &&
    (gameState.phase === 'mortgage_transfer' || !myDebt);

  if (isTransferView) {
    return (
      <CollectorDialogShell
        open={open}
        onClose={onClose}
        disableEscape
        disableBackdropClose
        hideCloseButton
        title="Xử Lý Ô Đất Đang Thế Chấp (Phí 10%)"
        subtitle="Theo luật chuẩn, khi nhận ô đất đang thế chấp qua Giao Dịch hoặc Thừa Kế, bạn chọn nộp 10% lãi giữ thế chấp hoặc chuộc ngay 110%."
        accentColor="#D97706"
        size="lg"
        badge={
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            CÒN {myTransfers.length} Ô CẦN XỬ LÝ
          </span>
        }
        footer={
          <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
            <span>
              Tiền mặt hiện tại của bạn:{' '}
              <strong className="font-mono text-sm text-[var(--ink-primary)]">
                {formatVndK(localPlayer.cash)}
              </strong>
            </span>
            <span>Hoàn tất từng ô để tiếp tục ván đấu</span>
          </div>
        }
      >
        <div className="space-y-3">
          {myTransfers.map((transfer, index) => {
            const tile = getTileSpec(transfer.tileIndex);
            const accent = getGroupAccentColor(tile);
            const isNextInQueue =
              transfer.id === gameState.pendingMortgageTransfers[0]?.id;
            const canUnmortgageNow =
              isNextInQueue && localPlayer.cash >= transfer.unmortgageTotal110;
            return (
              <div
                key={transfer.id}
                className={
                  isNextInQueue
                    ? 'rounded-2xl border-2 border-amber-500/60 bg-[var(--surface-elevated)] p-4 shadow-sm'
                    : 'bg-[var(--surface-elevated)]/60 rounded-2xl border border-[var(--border-subtle)] p-4 opacity-70'
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded"
                      style={{ backgroundColor: accent }}
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">
                        {tile.nameVi}
                      </h3>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Nguồn:{' '}
                        {transfer.source === 'bankruptcy'
                          ? 'Thừa kế từ đối thủ phá sản'
                          : 'Nhận qua giao dịch'}
                        {' · '}Giá trị thế chấp gốc:{' '}
                        {formatVndK(transfer.mortgagePrincipal)}
                      </p>
                    </div>
                  </div>
                  {isNextInQueue ? (
                    <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">
                      Đang xử lý (#{index + 1})
                    </span>
                  ) : (
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      Chờ xử lý lần lượt
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={submitting || !isNextInQueue}
                    onClick={() =>
                      onAction({
                        type: 'resolve_mortgage_transfer',
                        transferId: transfer.id,
                        choice: 'keep_mortgaged',
                      })
                    }
                    className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-amber-500/50 bg-[var(--surface-card)] px-3.5 py-2 text-left text-xs font-bold text-amber-800 transition hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-45 dark:text-amber-200"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Nộp 10% lãi (giữ thế chấp)
                    </span>
                    <span className="font-mono font-extrabold">
                      -{formatVndK(transfer.transferFee10)}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting || !canUnmortgageNow}
                    onClick={() =>
                      onAction({
                        type: 'resolve_mortgage_transfer',
                        transferId: transfer.id,
                        choice: 'unmortgage_now',
                      })
                    }
                    className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-left text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Chuộc ngay 110% (gỡ thế chấp)
                    </span>
                    <span className="font-mono font-extrabold">
                      -{formatVndK(transfer.unmortgageTotal110)}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </CollectorDialogShell>
    );
  }

  // View A: Debt Resolution / Anti-Fake-Bankruptcy Liquidation
  if (!myDebt) {
    return null;
  }

  const creditor = getPlayerById(gameState, myDebt.creditorId);
  const creditorLabel = myDebt.creditorSplit?.length
    ? 'Các người chơi đang thi đấu'
    : creditor
      ? creditor.displayName
      : myDebt.goesToFreeParking
        ? 'Quỹ Đỗ Xe Miễn Phí'
        : 'Ngân Hàng';

  const shortfall = Math.max(0, myDebt.amount - localPlayer.cash);
  const canPayNow = localPlayer.cash >= myDebt.amount;
  const maxLiquidatable = computeLiquidationValue(gameState, localPlayer.id);
  const allowBankruptcy = canDeclareBankruptcy(gameState, localPlayer.id);
  const ownedTiles = getPlayerOwnedTiles(gameState, localPlayer.id);

  const sellableTiles = ownedTiles
    .map((idx) => ({
      idx,
      tile: getTileSpec(idx),
      plan: computeSellBuildingPlan(gameState, localPlayer.id, idx),
    }))
    .filter((entry) => entry.plan.allowed);

  const mortgageableTiles = ownedTiles
    .filter((idx) => canMortgageTile(gameState, localPlayer.id, idx))
    .map((idx) => ({
      idx,
      tile: getTileSpec(idx),
      principal: getMortgagePrincipal(idx),
    }));

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      disableEscape
      disableBackdropClose
      hideCloseButton
      title="Thanh Lý Tài Sản & Cứu Phá Sản"
      subtitle="Bán bớt nhà/khách sạn, thế chấp đất hoặc giao dịch để xoay đủ tiền thanh toán khoản nợ."
      accentColor="#DC2626"
      size="lg"
      badge={
        <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
          <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
          CẦN THANH TOÁN NỢ
        </span>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {onOpenTrade ? (
              <button
                type="button"
                disabled={submitting}
                onClick={onOpenTrade}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-500/45 bg-sky-500/10 px-4 text-xs font-bold text-sky-700 transition hover:bg-sky-500/20 dark:text-sky-300"
              >
                <Handshake className="h-4 w-4" aria-hidden="true" />
                Mở Giao Dịch Bán Đất
              </button>
            ) : null}

            <button
              type="button"
              disabled={submitting || !allowBankruptcy}
              onClick={() => onAction({ type: 'declare_bankruptcy' })}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-600/15 px-4 text-xs font-extrabold text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-300"
            >
              <AlertOctagon className="h-4 w-4" aria-hidden="true" />
              Tuyên Bố Phá Sản
            </button>
          </div>

          <button
            type="button"
            disabled={submitting || !canPayNow}
            onClick={() => onAction({ type: 'pay_debt' })}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Trả Nợ Ngay ({formatVndK(myDebt.amount)})
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Debt overview stats */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3">
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
              Khoản Nợ Phải Trả
            </p>
            <p className="font-mono mt-0.5 text-lg font-black text-rose-700 dark:text-rose-300">
              {formatVndK(myDebt.amount)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Tiền Mặt Hiện Có
            </p>
            <p className="font-mono mt-0.5 text-lg font-extrabold text-[var(--ink-primary)]">
              {formatVndK(localPlayer.cash)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            <p className="text-[11px] text-[var(--ink-secondary)]">Còn Thiếu</p>
            <p className="font-mono mt-0.5 text-lg font-extrabold text-amber-700 dark:text-amber-300">
              {formatVndK(shortfall)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Có Thể Thanh Lý Tối Đa
            </p>
            <p className="font-mono mt-0.5 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
              {formatVndK(maxLiquidatable)}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]">
          Chủ nợ:{' '}
          <strong className="text-[var(--ink-primary)]">{creditorLabel}</strong>{' '}
          · Lý do:{' '}
          <strong className="text-[var(--ink-primary)]">{myDebt.reason}</strong>
        </div>

        {/* Anti-fake-bankruptcy notice */}
        {!allowBankruptcy && !canPayNow ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              <strong>Luật Chống Phá Sản Giả:</strong> Tổng giá trị có thể thanh
              lý của bạn ({formatVndK(maxLiquidatable)}) vẫn lớn hơn hoặc bằng
              khoản nợ ({formatVndK(myDebt.amount)}). Hãy bán công trình hoặc
              thế chấp đất bên dưới để trả nợ.
            </span>
          </div>
        ) : allowBankruptcy ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/45 bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-200">
            <AlertOctagon
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              Tổng tài sản thanh lý tối đa ({formatVndK(maxLiquidatable)}) không
              đủ chi trả khoản nợ. Bạn có thể thương lượng Giao Dịch cứu cánh
              hoặc nhấn <strong>Tuyên Bố Phá Sản</strong>.
            </span>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/45 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              Bạn đã đủ tiền mặt! Nhấn <strong>Trả Nợ Ngay</strong> để hoàn tất
              và tiếp tục ván đấu.
            </span>
          </div>
        )}

        {/* Quick Sell Buildings */}
        {sellableTiles.length > 0 ? (
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              <Building2
                className="h-3.5 w-3.5 text-amber-600"
                aria-hidden="true"
              />
              Bán Công Trình (Hoàn 50% Giá Xây)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {sellableTiles.map(({ idx, tile, plan }) => (
                <button
                  key={idx}
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    onAction({ type: 'sell_house', tileIndex: idx })
                  }
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-[var(--surface-card)] px-3 py-2 text-left text-xs transition hover:bg-amber-500/10"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: getGroupAccentColor(tile) }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-bold text-[var(--ink-primary)]">
                      {tile.nameVi}
                    </span>
                  </div>
                  <span className="font-mono shrink-0 font-extrabold text-emerald-700 dark:text-emerald-300">
                    +{formatVndK(plan.refundAmount)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Quick Mortgage Properties */}
        {mortgageableTiles.length > 0 ? (
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              <Coins
                className="h-3.5 w-3.5 text-emerald-600"
                aria-hidden="true"
              />
              Thế Chấp Đất Trống (Nhận Ngay 50%)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {mortgageableTiles.map(({ idx, tile, principal }) => (
                <button
                  key={idx}
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    onAction({ type: 'mortgage_property', tileIndex: idx })
                  }
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-left text-xs transition hover:border-emerald-500/50 hover:bg-emerald-500/10"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: getGroupAccentColor(tile) }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-bold text-[var(--ink-primary)]">
                      {tile.nameVi}
                    </span>
                  </div>
                  <span className="font-mono shrink-0 font-extrabold text-emerald-700 dark:text-emerald-300">
                    +{formatVndK(principal)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </CollectorDialogShell>
  );
}
