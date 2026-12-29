'use client';

import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Check,
  Handshake,
  Lock,
  RefreshCw,
  Send,
  Ticket,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import {
  COLOR_GROUP_PALETTES,
  formatVndK,
  getTileSpec,
} from '@/lib/minigame/monopoly/boardData';
import {
  canTradeTile,
  getMortgageTransferFee,
  getPlayerById,
  getPlayerOwnedTiles,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  MonopolyGameState,
  PlayerState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board';
import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';
import {
  getGroupAccentColor,
  getPlayerColor,
  getTileCategoryLabelVi,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface TradeModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  submitting?: boolean;
  onAction: (action: ActionPayload) => void;
  onClose: () => void;
}

export function TradeModal({
  open,
  gameState,
  localPlayerId,
  submitting = false,
  onAction,
  onClose,
}: TradeModalProps) {
  const localPlayer = getPlayerById(gameState, localPlayerId);
  const opponents = useMemo(
    () =>
      gameState.players.filter((p) => !p.bankrupt && p.id !== localPlayerId),
    [gameState.players, localPlayerId],
  );

  const [targetId, setTargetId] = useState<string>('');
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);
  const [offerCash, setOfferCash] = useState<number>(0);
  const [requestCash, setRequestCash] = useState<number>(0);
  const [offerGoojf, setOfferGoojf] = useState<number>(0);
  const [requestGoojf, setRequestGoojf] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    if (opponents.length > 0 && !opponents.some((o) => o.id === targetId)) {
      setTargetId(opponents[0].id);
      setOfferTiles([]);
      setRequestTiles([]);
      setOfferCash(0);
      setRequestCash(0);
      setOfferGoojf(0);
      setRequestGoojf(0);
    }
  }, [open, opponents, targetId]);

  const activeTrade =
    gameState.activeTrade && gameState.activeTrade.status === 'pending'
      ? gameState.activeTrade
      : null;

  const targetPlayer = useMemo(
    () => opponents.find((o) => o.id === targetId) ?? opponents[0] ?? null,
    [opponents, targetId],
  );

  const myTiles = useMemo(
    () => (localPlayer ? getPlayerOwnedTiles(gameState, localPlayer.id) : []),
    [gameState, localPlayer],
  );

  const targetTiles = useMemo(
    () => (targetPlayer ? getPlayerOwnedTiles(gameState, targetPlayer.id) : []),
    [gameState, targetPlayer],
  );

  if (!open || !localPlayer) {
    return null;
  }

  const toggleTile = (
    tileIdx: number,
    list: number[],
    setter: React.Dispatch<React.SetStateAction<number[]>>,
  ) => {
    setter(
      list.includes(tileIdx)
        ? list.filter((i) => i !== tileIdx)
        : [...list, tileIdx],
    );
  };

  const resetFormForTarget = (nextTargetId: string) => {
    setTargetId(nextTargetId);
    setOfferTiles([]);
    setRequestTiles([]);
    setOfferCash(0);
    setRequestCash(0);
    setOfferGoojf(0);
    setRequestGoojf(0);
  };

  const handleCounterTrade = () => {
    if (!activeTrade) return;
    const otherId = activeTrade.fromPlayerId;
    setTargetId(otherId);
    // Swap perspective: what they requested from me becomes what I offer, and vice versa
    setOfferTiles(activeTrade.requestTiles);
    setRequestTiles(activeTrade.offerTiles);
    setOfferCash(Math.min(activeTrade.requestCash, localPlayer.cash));
    setRequestCash(activeTrade.offerCash);
    setOfferGoojf(
      Math.min(activeTrade.requestGoojf, localPlayer.goojfCards.length),
    );
    setRequestGoojf(activeTrade.offerGoojf);
    onAction({ type: 'reject_trade', tradeId: activeTrade.id });
  };

  const hasOfferSide = offerTiles.length > 0 || offerCash > 0 || offerGoojf > 0;
  const hasRequestSide =
    requestTiles.length > 0 || requestCash > 0 || requestGoojf > 0;
  const canSubmitProposal =
    Boolean(targetPlayer) &&
    !submitting &&
    (hasOfferSide || hasRequestSide) &&
    offerCash <= localPlayer.cash &&
    requestCash <= (targetPlayer?.cash ?? 0);

  const handleSubmit = () => {
    if (!targetPlayer || !canSubmitProposal) return;
    onAction({
      type: 'propose_trade',
      toPlayerId: targetPlayer.id,
      offerCash,
      requestCash,
      offerTiles,
      requestTiles,
      offerGoojf,
      requestGoojf,
    });
    setOfferTiles([]);
    setRequestTiles([]);
    setOfferCash(0);
    setRequestCash(0);
    setOfferGoojf(0);
    setRequestGoojf(0);
  };

  const renderTileList = (
    owner: PlayerState,
    tileIndices: number[],
    selected: number[],
    onToggle: (idx: number) => void,
    isIncomingSide: boolean,
  ) => {
    if (tileIndices.length === 0) {
      return (
        <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-center text-xs text-[var(--ink-muted)]">
          Chưa sở hữu ô đất nào.
        </p>
      );
    }

    return (
      <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
        {tileIndices.map((idx) => {
          const tile = getTileSpec(idx);
          const prop = gameState.properties[idx];
          const tradable = canTradeTile(gameState, owner.id, idx);
          const isChecked = selected.includes(idx);
          const accent = getGroupAccentColor(tile);
          const group = tile.colorGroup
            ? COLOR_GROUP_PALETTES[tile.colorGroup]
            : null;
          const transferFee = getMortgageTransferFee(idx);

          return (
            <button
              key={idx}
              type="button"
              disabled={!tradable}
              onClick={() => onToggle(idx)}
              className={cn(
                'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition',
                !tradable
                  ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--surface-elevated)] opacity-50'
                  : isChecked
                    ? 'border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-amber-500/45',
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-sm border border-black/15"
                  style={{ backgroundColor: accent }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate font-bold text-[var(--ink-primary)]">
                    {tile.nameVi}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="text-[var(--ink-secondary)]">
                      {getTileCategoryLabelVi(tile)} ·{' '}
                      {formatVndK(tile.price ?? 0)}
                    </span>
                    {!tradable ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 font-bold text-rose-700 dark:text-rose-300">
                        <Building2 className="h-2.5 w-2.5" aria-hidden="true" />
                        Bán hết nhà nhóm màu trước
                      </span>
                    ) : null}
                    {prop?.mortgaged ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-800 dark:text-amber-200">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        Phí 10% chuyển nhượng ({formatVndK(transferFee)})
                        {isIncomingSide ? ' khi nhận' : ''}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[10px] font-bold',
                  isChecked
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-[var(--border-strong)] bg-transparent',
                )}
                aria-hidden="true"
              >
                {isChecked ? <Check className="h-3.5 w-3.5" /> : null}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  // Pending trade review banner if there is an active proposal
  const pendingFrom = activeTrade
    ? getPlayerById(gameState, activeTrade.fromPlayerId)
    : undefined;
  const pendingTo = activeTrade
    ? getPlayerById(gameState, activeTrade.toPlayerId)
    : undefined;
  const isRecipient = Boolean(
    activeTrade && activeTrade.toPlayerId === localPlayerId,
  );
  const isProposer = Boolean(
    activeTrade && activeTrade.fromPlayerId === localPlayerId,
  );

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      title={
        activeTrade ? 'Đề Nghị Giao Dịch Đang Chờ' : 'Bàn Đàm Phán Giao Dịch'
      }
      subtitle="Trao đổi đất trống, tiền mặt và Thẻ Ra Tù Miễn Phí với đối thủ theo luật chuẩn."
      accentColor="#0284C7"
      size="xl"
      badge={
        <span className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
          <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
          GIAO DỊCH SONG PHƯƠNG
        </span>
      }
      footer={
        activeTrade ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {isRecipient ? (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    onAction({ type: 'reject_trade', tradeId: activeTrade.id })
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-sm font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Từ Chối
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCounterTrade}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 text-sm font-bold text-amber-800 transition hover:bg-amber-500/25 dark:text-amber-200"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Đề Nghị Lại (Counter)
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    onAction({ type: 'accept_trade', tradeId: activeTrade.id });
                    onClose();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Chấp Nhận Giao Dịch
                </button>
              </>
            ) : isProposer ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  onAction({ type: 'cancel_trade', tradeId: activeTrade.id })
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-sm font-bold text-rose-700 dark:text-rose-300"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Hủy Đề Nghị
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 text-sm font-semibold"
              >
                Đóng
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--ink-secondary)]">
              Nhóm màu đang có Nhà/Khách Sạn sẽ tự động khóa theo luật chuẩn.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 text-sm font-semibold text-[var(--ink-primary)]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!canSubmitProposal}
                onClick={handleSubmit}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Gửi Đề Nghị Giao Dịch
              </button>
            </div>
          </div>
        )
      }
    >
      {activeTrade && pendingFrom && pendingTo ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Proposer gives */}
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-4">
              <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-3">
                <TokenAvatar
                  tokenId={pendingFrom.tokenId}
                  playerColor={getPlayerColor(pendingFrom.seatIndex)}
                  size={34}
                  label={pendingFrom.displayName}
                />
                <div>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    Bên đề nghị đưa ra
                  </p>
                  <p className="text-sm font-bold text-[var(--ink-primary)]">
                    {pendingFrom.displayName}
                    {pendingFrom.id === localPlayerId ? ' (Bạn)' : ''}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {activeTrade.offerCash > 0 ? (
                  <p className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                    Tiền mặt: {formatVndK(activeTrade.offerCash)}
                  </p>
                ) : null}
                {activeTrade.offerGoojf > 0 ? (
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Thẻ Ra Tù Miễn Phí: {activeTrade.offerGoojf} thẻ
                  </p>
                ) : null}
                {activeTrade.offerTiles.length > 0 ? (
                  <div className="space-y-1.5">
                    {activeTrade.offerTiles.map((idx) => {
                      const tile = getTileSpec(idx);
                      const prop = gameState.properties[idx];
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                        >
                          <span className="font-bold">{tile.nameVi}</span>
                          {prop?.mortgaged ? (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                              Thế chấp · Phí 10% (
                              {formatVndK(getMortgageTransferFee(idx))})
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {activeTrade.offerCash === 0 &&
                activeTrade.offerGoojf === 0 &&
                activeTrade.offerTiles.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">
                    Không đưa thêm tài sản nào.
                  </p>
                ) : null}
              </div>
            </div>

            {/* Recipient gives */}
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4">
              <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-3">
                <TokenAvatar
                  tokenId={pendingTo.tokenId}
                  playerColor={getPlayerColor(pendingTo.seatIndex)}
                  size={34}
                  label={pendingTo.displayName}
                />
                <div>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    Bên nhận đổi lại
                  </p>
                  <p className="text-sm font-bold text-[var(--ink-primary)]">
                    {pendingTo.displayName}
                    {pendingTo.id === localPlayerId ? ' (Bạn)' : ''}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {activeTrade.requestCash > 0 ? (
                  <p className="font-mono text-sm font-extrabold text-amber-700 dark:text-amber-300">
                    Tiền mặt: {formatVndK(activeTrade.requestCash)}
                  </p>
                ) : null}
                {activeTrade.requestGoojf > 0 ? (
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Thẻ Ra Tù Miễn Phí: {activeTrade.requestGoojf} thẻ
                  </p>
                ) : null}
                {activeTrade.requestTiles.length > 0 ? (
                  <div className="space-y-1.5">
                    {activeTrade.requestTiles.map((idx) => {
                      const tile = getTileSpec(idx);
                      const prop = gameState.properties[idx];
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                        >
                          <span className="font-bold">{tile.nameVi}</span>
                          {prop?.mortgaged ? (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                              Thế chấp · Phí 10% (
                              {formatVndK(getMortgageTransferFee(idx))})
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {activeTrade.requestCash === 0 &&
                activeTrade.requestGoojf === 0 &&
                activeTrade.requestTiles.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">
                    Không yêu cầu tài sản đổi lại.
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              Lưu ý: Mọi ô đất đang thế chấp sau khi giao dịch sẽ mở hộp thoại
              để bên nhận chọn nộp 10% lãi chuyển nhượng hoặc chuộc ngay 110%.
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Counterparty selector */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              Chọn Đối Tác Đàm Phán
            </p>
            <div className="flex flex-wrap gap-2">
              {opponents.map((opp) => {
                const selected = opp.id === targetPlayer?.id;
                const oppTileCount = getPlayerOwnedTiles(
                  gameState,
                  opp.id,
                ).length;
                return (
                  <button
                    key={opp.id}
                    type="button"
                    onClick={() => resetFormForTarget(opp.id)}
                    className={cn(
                      'flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition',
                      selected
                        ? 'border-sky-500 bg-sky-500/15 ring-2 ring-sky-500/30'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-sky-500/40',
                    )}
                  >
                    <TokenAvatar
                      tokenId={opp.tokenId}
                      playerColor={getPlayerColor(opp.seatIndex)}
                      size={30}
                      label={opp.displayName}
                    />
                    <div>
                      <p className="font-bold text-[var(--ink-primary)]">
                        {opp.displayName}
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        {formatVndK(opp.cash)} · {oppTileCount} ô đất
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Split-table composer */}
          {targetPlayer ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Left: Local Player Offers */}
              <div className="space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                    Bạn Đưa Ra ({localPlayer.displayName})
                  </h3>
                  <span className="font-mono text-xs font-bold text-[var(--ink-secondary)]">
                    Có {formatVndK(localPlayer.cash)}
                  </span>
                </div>

                {/* Cash input + slider */}
                <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="trade-offer-cash" className="font-semibold">
                      Tiền mặt đưa ra
                    </label>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {formatVndK(offerCash)}
                    </span>
                  </div>
                  <input
                    id="trade-offer-cash"
                    type="range"
                    min={0}
                    max={Math.max(0, localPlayer.cash)}
                    step={50}
                    value={offerCash}
                    onChange={(e) => setOfferCash(Number(e.target.value))}
                    className="w-full accent-emerald-600"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, localPlayer.cash)}
                      step={50}
                      value={offerCash}
                      onChange={(e) =>
                        setOfferCash(
                          Math.max(
                            0,
                            Math.min(
                              localPlayer.cash,
                              Number(e.target.value) || 0,
                            ),
                          ),
                        )
                      }
                      aria-label="Nhập số tiền bạn đưa ra (K)"
                      className="font-mono min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setOfferCash(0)}
                      className="min-h-[44px] shrink-0 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold"
                    >
                      0K
                    </button>
                  </div>
                </div>

                {/* GOOJF toggle */}
                {localPlayer.goojfCards.length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setOfferGoojf((prev) =>
                        prev >= localPlayer.goojfCards.length ? 0 : prev + 1,
                      )
                    }
                    className={cn(
                      'flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 text-xs font-bold transition',
                      offerGoojf > 0
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Ticket className="h-4 w-4" aria-hidden="true" />
                      Thẻ Ra Tù Miễn Phí (Bạn có {localPlayer.goojfCards.length}
                      )
                    </span>
                    <span>Đưa: {offerGoojf}</span>
                  </button>
                ) : null}

                {/* Properties */}
                {renderTileList(
                  localPlayer,
                  myTiles,
                  offerTiles,
                  (idx) => toggleTile(idx, offerTiles, setOfferTiles),
                  false,
                )}
              </div>

              {/* Right: Request from Counterparty */}
              <div className="space-y-3 rounded-2xl border border-amber-500/35 bg-amber-500/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-amber-800 dark:text-amber-200">
                    Bạn Muốn Nhận ({targetPlayer.displayName})
                  </h3>
                  <span className="font-mono text-xs font-bold text-[var(--ink-secondary)]">
                    Có {formatVndK(targetPlayer.cash)}
                  </span>
                </div>

                {/* Cash input + slider */}
                <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="trade-request-cash"
                      className="font-semibold"
                    >
                      Tiền mặt yêu cầu
                    </label>
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                      {formatVndK(requestCash)}
                    </span>
                  </div>
                  <input
                    id="trade-request-cash"
                    type="range"
                    min={0}
                    max={Math.max(0, targetPlayer.cash)}
                    step={50}
                    value={requestCash}
                    onChange={(e) => setRequestCash(Number(e.target.value))}
                    className="w-full accent-amber-600"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, targetPlayer.cash)}
                      step={50}
                      value={requestCash}
                      onChange={(e) =>
                        setRequestCash(
                          Math.max(
                            0,
                            Math.min(
                              targetPlayer.cash,
                              Number(e.target.value) || 0,
                            ),
                          ),
                        )
                      }
                      aria-label="Nhập số tiền bạn muốn nhận (K)"
                      className="font-mono min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setRequestCash(0)}
                      className="min-h-[44px] shrink-0 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold"
                    >
                      0K
                    </button>
                  </div>
                </div>

                {/* GOOJF toggle */}
                {targetPlayer.goojfCards.length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setRequestGoojf((prev) =>
                        prev >= targetPlayer.goojfCards.length ? 0 : prev + 1,
                      )
                    }
                    className={cn(
                      'flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 text-xs font-bold transition',
                      requestGoojf > 0
                        ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Ticket className="h-4 w-4" aria-hidden="true" />
                      Thẻ Ra Tù Miễn Phí (Họ có {targetPlayer.goojfCards.length}
                      )
                    </span>
                    <span>Yêu cầu: {requestGoojf}</span>
                  </button>
                ) : null}

                {/* Properties */}
                {renderTileList(
                  targetPlayer,
                  targetTiles,
                  requestTiles,
                  (idx) => toggleTile(idx, requestTiles, setRequestTiles),
                  true,
                )}
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--ink-secondary)]">
              Không còn đối thủ hoạt động để giao dịch.
            </p>
          )}

          {/* Exchange summary strip */}
          {targetPlayer ? (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs">
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                Đưa: {offerTiles.length} đất · {formatVndK(offerCash)}
                {offerGoojf > 0 ? ` · ${offerGoojf} thẻ Ra Tù` : ''}
              </span>
              <ArrowLeftRight
                className="h-4 w-4 text-amber-500"
                aria-hidden="true"
              />
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                Nhận: {requestTiles.length} đất · {formatVndK(requestCash)}
                {requestGoojf > 0 ? ` · ${requestGoojf} thẻ Ra Tù` : ''}
              </span>
            </div>
          ) : null}
        </div>
      )}
    </CollectorDialogShell>
  );
}
