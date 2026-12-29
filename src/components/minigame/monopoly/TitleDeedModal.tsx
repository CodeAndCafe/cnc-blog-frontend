'use client';

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Coins,
  Gavel,
  Home,
  Hotel,
  Lock,
  ShieldAlert,
  Train,
  Unlock,
  Zap,
} from 'lucide-react';
import React from 'react';

import {
  COLOR_GROUP_PALETTES,
  formatVndK,
  getGroupTileIndices,
  getTileSpec,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import {
  canBuildOnTile,
  canMortgageTile,
  canUnmortgageTile,
  computeSellBuildingPlan,
  getMortgagePrincipal,
  getMortgageTransferFee,
  getPlayerById,
  getUnmortgageCost,
  hasMonopoly,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  ActionPayload,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board';
import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';
import {
  getBuildDeniedReasonVi,
  getGroupAccentColor,
  getPlayerColor,
  getRegionLabelVi,
  getSellDeniedReasonVi,
  getTileCategoryLabelVi,
  getTileIllustration,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface TitleDeedModalProps {
  open: boolean;
  tileIndex: number | null;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  canManageAssets: boolean;
  submitting?: boolean;
  onSelectTile: (tileIndex: number) => void;
  onAction: (action: ActionPayload) => void;
  onClose: () => void;
}

export function TitleDeedModal({
  open,
  tileIndex,
  gameState,
  localPlayerId,
  canManageAssets,
  submitting = false,
  onSelectTile,
  onAction,
  onClose,
}: TitleDeedModalProps) {
  if (tileIndex === null || tileIndex < 0 || tileIndex >= 40) {
    return null;
  }

  const tile = getTileSpec(tileIndex);
  const prop = gameState.properties[tileIndex];
  const owner = prop?.ownerId
    ? getPlayerById(gameState, prop.ownerId)
    : undefined;
  const localPlayer = localPlayerId
    ? getPlayerById(gameState, localPlayerId)
    : undefined;
  const isOwner = Boolean(localPlayerId && prop?.ownerId === localPlayerId);
  const group = tile.colorGroup ? COLOR_GROUP_PALETTES[tile.colorGroup] : null;
  const accentColor = getGroupAccentColor(tile);
  const ownerHasMonopoly =
    owner && tile.colorGroup
      ? hasMonopoly(gameState, owner.id, tile.colorGroup)
      : false;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const canBuyHere =
    gameState.phase === 'buy_decision' &&
    gameState.pendingBuyTileIndex === tileIndex &&
    Boolean(localPlayerId && currentPlayer?.id === localPlayerId);

  const siblingIndices: readonly number[] = tile.colorGroup
    ? getGroupTileIndices(tile.colorGroup)
    : tile.type === 'railroad'
      ? MONOPOLY_CONSTANTS.RAILROAD_TILES
      : tile.type === 'utility'
        ? MONOPOLY_CONSTANTS.UTILITY_TILES
        : [];

  const buildCheck =
    isOwner && localPlayerId
      ? canBuildOnTile(gameState, localPlayerId, tileIndex)
      : null;
  const sellPlan =
    isOwner && localPlayerId
      ? computeSellBuildingPlan(gameState, localPlayerId, tileIndex)
      : null;
  const canMortgage =
    isOwner && localPlayerId
      ? canMortgageTile(gameState, localPlayerId, tileIndex)
      : false;
  const canUnmortgage =
    isOwner && localPlayerId
      ? canUnmortgageTile(gameState, localPlayerId, tileIndex)
      : false;

  const mortgagePrincipal = getMortgagePrincipal(tileIndex);
  const unmortgageCost = getUnmortgageCost(tileIndex);
  const transferFee10 = getMortgageTransferFee(tileIndex);

  const ownerRailroadCount =
    owner && tile.type === 'railroad'
      ? MONOPOLY_CONSTANTS.RAILROAD_TILES.filter(
          (idx) => gameState.properties[idx]?.ownerId === owner.id,
        ).length
      : 0;
  const ownerUtilityCount =
    owner && tile.type === 'utility'
      ? MONOPOLY_CONSTANTS.UTILITY_TILES.filter(
          (idx) => gameState.properties[idx]?.ownerId === owner.id,
        ).length
      : 0;

  const activePropertyRow = (() => {
    if (!prop || !owner || prop.mortgaged) return -1;
    if (prop.hotel) return 6;
    if (prop.houses > 0) return prop.houses + 1;
    return ownerHasMonopoly ? 1 : 0;
  })();

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      title={tile.nameVi}
      subtitle={
        tile.subtitleVi ??
        `Ô #${String(tile.index).padStart(2, '0')} · ${getRegionLabelVi(tile.region)}`
      }
      accentColor={accentColor}
      size="md"
      badge={
        <>
          <span
            className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold"
            style={{
              backgroundColor: accentColor,
              color: group ? group.textHex : '#FFFFFF',
            }}
          >
            {getTileCategoryLabelVi(tile)}
          </span>
          {tile.region ? (
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
              {getRegionLabelVi(tile.region)}
            </span>
          ) : null}
          {prop?.mortgaged ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
              <Lock className="h-3 w-3" aria-hidden="true" />
              ĐANG THẾ CHẤP
            </span>
          ) : null}
        </>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs font-medium text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1">
              <Home
                className="h-3.5 w-3.5 text-emerald-600"
                aria-hidden="true"
              />
              Nhà còn:{' '}
              <strong className="text-[var(--ink-primary)]">
                {gameState.bankHousesRemaining}/32
              </strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Hotel className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              Khách sạn:{' '}
              <strong className="text-[var(--ink-primary)]">
                {gameState.bankHotelsRemaining}/12
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition hover:border-amber-500/50"
          >
            Đóng Sổ Đỏ
          </button>
        </div>
      }
    >
      <div className="space-y-3.5">
        {/* Regional luxury illustration banner */}
        <div className="relative h-36 w-full overflow-hidden rounded-xl border border-amber-500/30 bg-slate-900 sm:h-40">
          <img
            src={getTileIllustration(tile)}
            alt={tile.nameVi}
            width={640}
            height={160}
            className="h-full w-full object-cover"
          />
          <div className="from-slate-950/92 absolute inset-0 bg-gradient-to-t via-slate-950/40 to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-end justify-between gap-2 text-white">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Giấy Chứng Nhận Quyền Sở Hữu
              </p>
              <p className="text-lg font-extrabold leading-tight">
                {tile.nameVi}
              </p>
            </div>
            {typeof tile.price === 'number' ? (
              <div className="rounded-lg border border-amber-400/40 bg-slate-950/75 px-3 py-1 text-right backdrop-blur-sm">
                <p className="text-[10px] uppercase tracking-wider text-amber-200">
                  Giá Niêm Yết
                </p>
                <p className="text-sm font-extrabold text-amber-300">
                  {formatVndK(tile.price)}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Sibling tile switcher for quick navigation across color group / stations / utilities */}
        {siblingIndices.length > 1 ? (
          <div className="flex flex-wrap gap-1.5">
            {siblingIndices.map((idx) => {
              const sibTile = getTileSpec(idx);
              const sibProp = gameState.properties[idx];
              const isCurrent = idx === tileIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectTile(idx)}
                  className={cn(
                    'min-h-[44px] flex-1 rounded-xl border px-2.5 py-1.5 text-left text-xs transition',
                    isCurrent
                      ? 'border-amber-500 bg-amber-500/15 font-bold text-[var(--ink-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-amber-500/40',
                  )}
                >
                  <div className="truncate font-semibold">
                    {sibTile.shortNameVi}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10px]">
                    {sibProp?.mortgaged ? (
                      <span className="font-bold text-rose-600 dark:text-rose-400">
                        Thế chấp
                      </span>
                    ) : sibProp?.hotel ? (
                      <span className="font-bold text-amber-600 dark:text-amber-300">
                        Khách sạn
                      </span>
                    ) : sibProp && sibProp.houses > 0 ? (
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {sibProp.houses} Nhà
                      </span>
                    ) : sibProp?.ownerId ? (
                      <span>Đã có chủ</span>
                    ) : (
                      <span>Vô chủ</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Owner summary bar */}
        {prop ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            {owner ? (
              <div className="flex items-center gap-2.5">
                <TokenAvatar
                  tokenId={owner.tokenId}
                  playerColor={getPlayerColor(owner.seatIndex)}
                  size={36}
                  label={owner.displayName}
                />
                <div>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    Chủ sở hữu hiện tại
                  </p>
                  <p className="text-sm font-bold text-[var(--ink-primary)]">
                    {owner.displayName}
                    {isOwner ? ' (Bạn)' : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Ô đất vô
                chủ, sẵn sàng mua hoặc đấu giá
              </div>
            )}

            {ownerHasMonopoly ? (
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                Đủ Bộ Độc Quyền (x2 Thuê Gốc)
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Rent schedule */}
        {tile.type === 'property' && tile.rents ? (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)]">
              <span>Bảng Giá Tiền Thuê Sổ Đỏ</span>
              {tile.houseCost ? (
                <span className="text-emerald-700 dark:text-emerald-300">
                  Xây 1 Nhà / KS: {formatVndK(tile.houseCost)}
                </span>
              ) : null}
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {[
                { label: 'Đất trống (chưa đủ bộ màu)', amount: tile.rents[0] },
                {
                  label: 'Đất trống (Độc quyền trọn bộ màu x2)',
                  amount: tile.rents[0] * 2,
                },
                { label: 'Có 1 Nhà', amount: tile.rents[1] },
                { label: 'Có 2 Nhà', amount: tile.rents[2] },
                { label: 'Có 3 Nhà', amount: tile.rents[3] },
                { label: 'Có 4 Nhà', amount: tile.rents[4] },
                { label: 'Có 1 Khách Sạn', amount: tile.rents[5] },
              ].map((row, idx) => {
                const isActive = idx === activePropertyRow;
                return (
                  <div
                    key={row.label}
                    className={cn(
                      'flex items-center justify-between px-3.5 py-2',
                      isActive
                        ? 'bg-emerald-600/15 font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                        : 'text-[var(--ink-secondary)]',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {isActive ? (
                        <span
                          className="h-2 w-2 rounded-full bg-emerald-500"
                          aria-hidden="true"
                        />
                      ) : null}
                      {row.label}
                    </span>
                    <span className="font-mono font-bold text-[var(--ink-primary)]">
                      {formatVndK(row.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {tile.type === 'railroad' ? (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)]">
              <Train className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Bảng Giá Thuê Hệ Thống Nhà Ga Bắc Nam
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {MONOPOLY_CONSTANTS.RAILROAD_RENTS.map((rent, idx) => {
                const count = idx + 1;
                const isActive =
                  !prop?.mortgaged && ownerRailroadCount === count;
                return (
                  <div
                    key={count}
                    className={cn(
                      'flex items-center justify-between px-3.5 py-2',
                      isActive
                        ? 'bg-emerald-600/15 font-bold text-emerald-800 dark:text-emerald-200'
                        : 'text-[var(--ink-secondary)]',
                    )}
                  >
                    <span>Sở hữu {count} Nhà Ga</span>
                    <span className="font-mono font-bold text-[var(--ink-primary)]">
                      {formatVndK(rent)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {tile.type === 'utility' ? (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)]">
              <Zap className="h-4 w-4 text-amber-500" aria-hidden="true" />
              Bảng Giá Thuê Công Ty Tiện Ích
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {[
                {
                  count: 1,
                  label: 'Sở hữu 1 Công Ty (Điện hoặc Nước)',
                  formula: '40K x tổng 2 xúc xắc',
                },
                {
                  count: 2,
                  label: 'Sở hữu cả 2 Công Ty (Điện & Nước)',
                  formula: '100K x tổng 2 xúc xắc',
                },
              ].map((row) => {
                const isActive =
                  !prop?.mortgaged && ownerUtilityCount === row.count;
                return (
                  <div
                    key={row.count}
                    className={cn(
                      'flex items-center justify-between px-3.5 py-2.5',
                      isActive
                        ? 'bg-emerald-600/15 font-bold text-emerald-800 dark:text-emerald-200'
                        : 'text-[var(--ink-secondary)]',
                    )}
                  >
                    <span>{row.label}</span>
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {row.formula}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Mortgage economics summary for ownable tiles */}
        {prop ? (
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
              <p className="text-[11px] text-[var(--ink-secondary)]">
                Thế chấp (+50%)
              </p>
              <p className="mt-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                +{formatVndK(mortgagePrincipal)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
              <p className="text-[11px] text-[var(--ink-secondary)]">
                Chuộc đất (-55%)
              </p>
              <p className="mt-0.5 font-bold text-amber-700 dark:text-amber-300">
                -{formatVndK(unmortgageCost)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
              <p className="text-[11px] text-[var(--ink-secondary)]">
                Phí chuyển 10%
              </p>
              <p className="mt-0.5 font-bold text-[var(--ink-primary)]">
                {formatVndK(transferFee10)}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 text-sm text-[var(--ink-secondary)]">
            {tile.taxAmount ? (
              <p>
                Khi dừng vào ô này, người chơi phải nộp{' '}
                <strong className="text-rose-600 dark:text-rose-400">
                  {formatVndK(tile.taxAmount)}
                </strong>
                .
              </p>
            ) : (
              <p>
                {tile.subtitleVi ??
                  'Ô sự kiện đặc biệt trên bàn cờ Ai Là Tỷ Phú?.'}
              </p>
            )}
          </div>
        )}

        {/* Buy / Auction quick CTA if standing on this unowned tile */}
        {canBuyHere && typeof tile.price === 'number' ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              Bạn đang dừng tại ô này. Chọn mua ngay hoặc mở Đấu Giá Bắt Buộc:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={
                  submitting || !localPlayer || localPlayer.cash < tile.price
                }
                onClick={() => {
                  onAction({ type: 'buy_property' });
                  onClose();
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Coins className="h-4 w-4" aria-hidden="true" />
                Mua Đất ({formatVndK(tile.price)})
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  onAction({ type: 'decline_property' });
                  onClose();
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-[var(--surface-card)] px-4 text-sm font-bold text-amber-800 transition hover:bg-amber-500/10 dark:text-amber-200"
              >
                <Gavel className="h-4 w-4" aria-hidden="true" />
                Đấu Giá Bắt Buộc
              </button>
            </div>
          </div>
        ) : null}

        {/* Owner Management Panel */}
        {isOwner && prop ? (
          <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                <Building2
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
                Quản Lý Tài Sản Của Bạn
              </h3>
              {!canManageAssets ? (
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Tạm khóa trong lúc chờ xử lý sự kiện khác
                </span>
              ) : null}
            </div>

            {/* Build / Sell for colored properties */}
            {tile.type === 'property' && buildCheck && sellPlan ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={
                      submitting || !canManageAssets || !buildCheck.allowed
                    }
                    onClick={() => onAction({ type: 'build_house', tileIndex })}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {buildCheck.isHotelUpgrade ? (
                      <Hotel className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Home className="h-4 w-4" aria-hidden="true" />
                    )}
                    {buildCheck.isHotelUpgrade
                      ? `Nâng Khách Sạn (-${formatVndK(buildCheck.cost)})`
                      : `Xây 1 Nhà (-${formatVndK(buildCheck.cost)})`}
                  </button>

                  <button
                    type="button"
                    disabled={
                      submitting || !canManageAssets || !sellPlan.allowed
                    }
                    onClick={() => onAction({ type: 'sell_house', tileIndex })}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-[var(--surface-card)] px-3.5 text-xs font-bold text-amber-800 transition hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-45 dark:text-amber-200"
                  >
                    {prop.hotel ? 'Hạ Khách Sạn' : 'Bán 1 Nhà'}
                    {sellPlan.allowed
                      ? ` (+${formatVndK(sellPlan.refundAmount)})`
                      : ''}
                  </button>
                </div>

                {/* Shortage liquidation explanation if bank lacks 4 houses */}
                {sellPlan.allowed && sellPlan.usedShortageLiquidation ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Kho Ngân Hàng hiện chỉ còn {gameState.bankHousesRemaining}{' '}
                      Nhà (không đủ 4 Nhà để tách Khách Sạn). Hệ thống sẽ thanh
                      lý đều {sellPlan.changes.length} ô và hoàn ngay{' '}
                      <strong>+{formatVndK(sellPlan.refundAmount)}</strong>.
                    </span>
                  </div>
                ) : null}

                {/* Helpful feedback when build or sell is blocked */}
                {!buildCheck.allowed && buildCheck.reason ? (
                  <p className="flex items-start gap-1.5 text-xs text-[var(--ink-secondary)]">
                    <ShieldAlert
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>{getBuildDeniedReasonVi(buildCheck.reason)}</span>
                  </p>
                ) : null}
                {!sellPlan.allowed &&
                sellPlan.reason &&
                sellPlan.reason !== 'no_buildings' ? (
                  <p className="flex items-start gap-1.5 text-xs text-[var(--ink-secondary)]">
                    <ShieldAlert
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>{getSellDeniedReasonVi(sellPlan.reason)}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Mortgage / Unmortgage controls */}
            <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2.5">
              {!prop.mortgaged ? (
                <button
                  type="button"
                  disabled={submitting || !canManageAssets || !canMortgage}
                  onClick={() =>
                    onAction({ type: 'mortgage_property', tileIndex })
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-45 dark:text-rose-300"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Thế Chấp Nhận +{formatVndK(mortgagePrincipal)}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || !canManageAssets || !canUnmortgage}
                  onClick={() =>
                    onAction({ type: 'unmortgage_property', tileIndex })
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  Chuộc Đất (-{formatVndK(unmortgageCost)})
                </button>
              )}
            </div>
            {!prop.mortgaged && !canMortgage ? (
              <p className="text-[11px] text-[var(--ink-secondary)]">
                Cần bán hết Nhà và Khách Sạn trong toàn bộ nhóm màu trước khi
                thế chấp ô này.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </CollectorDialogShell>
  );
}
