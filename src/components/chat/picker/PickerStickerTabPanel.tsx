'use client';

import { Clock, SendHorizontal, Trash2, X } from 'lucide-react';
import React, { useRef } from 'react';

import { computeTablistNextIndex } from '@/lib/chat/pickerGridNav';
import { getLocalizedStickerLabel } from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';

import {
  StickerGrid,
  StickerPackIcon,
  type StickerPreviewSource,
} from '@/components/chat/picker/StickerGrid';

import type { IChatSticker, IChatStickerPack } from '@/types/model/chat';

export interface ActiveStickerPreview {
  sticker: IChatSticker;
  source: StickerPreviewSource;
}

export interface PickerStickerTabPanelProps {
  panelId: string;
  labelledBy?: string;
  isInline: boolean;
  compact: boolean;
  isSearchActive: boolean;
  trimmedQuery: string;
  activeLang: string;
  stickerPacks: readonly IChatStickerPack[];
  visibleStickerPack: IChatStickerPack | null;
  recentStickers: readonly IChatSticker[];
  searchedStickers: readonly IChatSticker[];
  isStickerCoolingDown: boolean;
  isStickerDisabled: boolean;
  cooldownSecondsLabel: string;
  cooldownTotalMs: number;
  cooldownBarCollapsed: boolean;
  stickerPreview: ActiveStickerPreview | null;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  firstResultBtnRef: React.MutableRefObject<HTMLButtonElement | null>;
  onScroll: () => void;
  onSelectStickerPack: (packId: string) => void;
  onClearRecentStickers: () => void;
  onPickSticker: (sticker: IChatSticker) => void;
  onPreviewStart: (sticker: IChatSticker, source: StickerPreviewSource) => void;
  onPreviewEnd: (source: StickerPreviewSource) => void;
  onDismissPreview: () => void;
  onPreserveFocusMouseDown?: React.MouseEventHandler<HTMLElement>;
  onPreserveFocusPointerDown?: React.PointerEventHandler<HTMLElement>;
}

export const PickerStickerTabPanel = React.memo(function PickerStickerTabPanel({
  panelId,
  labelledBy,
  isInline,
  compact,
  isSearchActive,
  trimmedQuery,
  activeLang,
  stickerPacks,
  visibleStickerPack,
  recentStickers,
  searchedStickers,
  isStickerCoolingDown,
  isStickerDisabled,
  cooldownSecondsLabel,
  cooldownTotalMs,
  cooldownBarCollapsed,
  stickerPreview,
  scrollContainerRef,
  firstResultBtnRef,
  onScroll,
  onSelectStickerPack,
  onClearRecentStickers,
  onPickSticker,
  onPreviewStart,
  onPreviewEnd,
  onDismissPreview,
  onPreserveFocusMouseDown,
  onPreserveFocusPointerDown,
}: PickerStickerTabPanelProps) {
  const { t } = useTranslation();
  const packTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handlePackTabsKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const nextIdx = computeTablistNextIndex(idx, e.key, stickerPacks.length);
    if (nextIdx === null) return;
    e.preventDefault();
    const nextPack = stickerPacks[nextIdx];
    onSelectStickerPack(nextPack.id);
    const nextBtn = packTabRefs.current[nextIdx];
    nextBtn?.focus();
    nextBtn?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  };

  const stickerGridClassName = isInline
    ? compact
      ? 'grid grid-cols-4 gap-1.5'
      : 'grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(76px,1fr))]'
    : 'grid grid-cols-4 gap-1.5';

  const loadErrorLabel = t('chat.stickerLoadError', {
    defaultValue: 'Sticker unavailable',
  });

  return (
    <div
      id={panelId}
      role="tabpanel"
      aria-labelledby={labelledBy}
      className="relative flex min-h-0 flex-1 flex-col"
    >
      {/* CSS-driven cooldown progress bar (zero 20Hz churn) */}
      {isStickerCoolingDown && (
        <div
          role="status"
          onMouseDown={onPreserveFocusMouseDown}
          className="shrink-0 border-b border-foreground/10 bg-primary/[0.06] px-2.5 py-1.5"
        >
          <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-[var(--color-02)]">
            <span>{t('chat.stickerCooldownHint')}</span>
            <span className="tabular-nums">{cooldownSecondsLabel}s</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-foreground/10">
            <div
              style={{
                transform: cooldownBarCollapsed ? 'scaleX(0)' : 'scaleX(1)',
                transformOrigin: 'left center',
                transition: cooldownBarCollapsed
                  ? `transform ${Math.max(100, cooldownTotalMs)}ms linear`
                  : 'none',
              }}
              className="h-full w-full rounded-full bg-[var(--color-02)]"
            />
          </div>
        </div>
      )}

      {/* Sticker pack switcher bar using real pack.iconUrl thumbnails (>= 44x44px) */}
      {!isSearchActive && stickerPacks.length > 1 && (
        <div
          role="tablist"
          aria-label={t('chat.pickerTabSticker')}
          onMouseDown={onPreserveFocusMouseDown}
          className="flex shrink-0 touch-pan-x items-center gap-1 overflow-x-auto overscroll-x-contain scroll-smooth border-b border-foreground/15 px-1.5 py-0.5 [scrollbar-width:thin]"
        >
          {stickerPacks.map((pack, idx) => {
            const activePack = visibleStickerPack?.id === pack.id;
            const packAria = t('chat.stickerPackCountAria', {
              name: pack.name,
              count: pack.stickers.length,
              defaultValue: `${pack.name} (${pack.stickers.length} stickers)`,
            });
            return (
              <button
                key={`pack-tab-${pack.id}`}
                ref={(el) => {
                  packTabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={activePack}
                tabIndex={activePack ? 0 : -1}
                title={packAria}
                aria-label={packAria}
                onMouseDown={onPreserveFocusMouseDown}
                onPointerDown={onPreserveFocusPointerDown}
                onKeyDown={(e) => handlePackTabsKeyDown(e, idx)}
                onClick={(e) => {
                  onSelectStickerPack(pack.id);
                  e.currentTarget.scrollIntoView?.({
                    inline: 'nearest',
                    block: 'nearest',
                    behavior: 'smooth',
                  });
                }}
                className={`inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
                  activePack
                    ? 'bg-primary/15 text-[var(--color-02)]'
                    : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
                }`}
              >
                <StickerPackIcon
                  src={pack.iconUrl}
                  alt=""
                  sizeClass="h-6 w-6"
                />
                <span className="whitespace-nowrap">{pack.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Sticker scrollable grid body */}
      <div
        ref={scrollContainerRef}
        onScroll={onScroll}
        data-chat-picker-scroll-region="sticker"
        className={
          isInline
            ? 'min-h-0 flex-1 touch-pan-y space-y-2.5 overflow-y-auto overscroll-contain px-2 py-2'
            : 'max-h-64 touch-pan-y space-y-2.5 overflow-y-auto overscroll-contain px-2 py-2'
        }
      >
        {trimmedQuery ? (
          <>
            <div onMouseDown={onPreserveFocusMouseDown} className="px-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                {t('chat.emojiSearchResults', {
                  count: searchedStickers.length,
                })}
              </span>
            </div>
            {searchedStickers.length === 0 ? (
              <p
                onMouseDown={onPreserveFocusMouseDown}
                className="py-6 text-center text-xs text-[var(--color-05)]"
              >
                {t('chat.stickerNoResults')}
              </p>
            ) : (
              <StickerGrid
                stickers={searchedStickers}
                keyPrefix="search"
                resetKey={`q:${trimmedQuery}`}
                activeLang={activeLang}
                ariaLabel={t('chat.emojiSearchResults', {
                  count: searchedStickers.length,
                })}
                loadErrorLabel={loadErrorLabel}
                gridClassName={stickerGridClassName}
                disabled={isStickerDisabled}
                onPickSticker={onPickSticker}
                onPreviewStart={onPreviewStart}
                onPreviewEnd={onPreviewEnd}
                onPreserveFocusMouseDown={onPreserveFocusMouseDown}
                onPreserveFocusPointerDown={onPreserveFocusPointerDown}
                firstButtonRef={firstResultBtnRef}
              />
            )}
          </>
        ) : (
          <>
            {/* Recently used stickers (all MAX_RECENT_STICKERS = 8 shown!) */}
            {recentStickers.length > 0 && (
              <div className="space-y-1.5">
                <div
                  onMouseDown={onPreserveFocusMouseDown}
                  className="flex items-center justify-between px-0.5"
                >
                  <div className="flex items-center gap-1.5">
                    <Clock
                      className="h-3 w-3 text-[var(--color-05)]"
                      aria-hidden="true"
                    />
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                      {t('chat.emojiCatRecent')}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-chat-clear-recent-stickers="true"
                    onMouseDown={onPreserveFocusMouseDown}
                    onPointerDown={onPreserveFocusPointerDown}
                    onClick={onClearRecentStickers}
                    aria-label={t('chat.emojiClearRecentsAria', {
                      defaultValue: 'Clear recent items',
                    })}
                    className="inline-flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {t('chat.emojiClearRecents', { defaultValue: 'Clear' })}
                    </span>
                  </button>
                </div>
                <StickerGrid
                  stickers={recentStickers}
                  keyPrefix="recent"
                  resetKey="recent"
                  activeLang={activeLang}
                  ariaLabel={t('chat.emojiCatRecent')}
                  loadErrorLabel={loadErrorLabel}
                  gridClassName={stickerGridClassName}
                  disabled={isStickerDisabled}
                  onPickSticker={onPickSticker}
                  onPreviewStart={onPreviewStart}
                  onPreviewEnd={onPreviewEnd}
                  onPreserveFocusMouseDown={onPreserveFocusMouseDown}
                  onPreserveFocusPointerDown={onPreserveFocusPointerDown}
                />
              </div>
            )}

            {/* Active sticker pack */}
            {visibleStickerPack && (
              <div key={visibleStickerPack.id} className="space-y-1.5">
                <div
                  onMouseDown={onPreserveFocusMouseDown}
                  className="flex items-center justify-between px-0.5"
                >
                  <div className="flex items-center gap-1.5">
                    <StickerPackIcon
                      src={visibleStickerPack.iconUrl}
                      alt=""
                      sizeClass="h-4 w-4"
                    />
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                      {visibleStickerPack.name}
                    </span>
                  </div>
                  <span className="text-[10px] tabular-nums text-[var(--color-05)]">
                    {visibleStickerPack.stickers.length}
                  </span>
                </div>
                <StickerGrid
                  stickers={visibleStickerPack.stickers}
                  keyPrefix={visibleStickerPack.id}
                  resetKey={visibleStickerPack.id}
                  activeLang={activeLang}
                  ariaLabel={visibleStickerPack.name}
                  loadErrorLabel={loadErrorLabel}
                  gridClassName={stickerGridClassName}
                  disabled={isStickerDisabled}
                  onPickSticker={onPickSticker}
                  onPreviewStart={onPreviewStart}
                  onPreviewEnd={onPreviewEnd}
                  onPreserveFocusMouseDown={onPreserveFocusMouseDown}
                  onPreserveFocusPointerDown={onPreserveFocusPointerDown}
                  firstButtonRef={firstResultBtnRef}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Hover / Long-press Sticker Preview Card before sending */}
      {stickerPreview && (
        <div
          data-chat-sticker-preview={stickerPreview.source}
          onMouseDown={onPreserveFocusMouseDown}
          onClick={
            stickerPreview.source === 'longpress' ? onDismissPreview : undefined
          }
          className={
            stickerPreview.source === 'longpress'
              ? 'absolute inset-0 z-20 flex items-center justify-center bg-black/35 p-3 backdrop-blur-[2px] animate-in fade-in-0'
              : 'pointer-events-none absolute inset-x-2 bottom-2 z-20 flex justify-center animate-in fade-in-0 zoom-in-95'
          }
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`bg-[var(--color-11)]/95 flex items-center gap-3 rounded-2xl border border-foreground/20 p-2.5 text-[var(--color-01)] shadow-xl backdrop-blur-md ${
              stickerPreview.source === 'longpress'
                ? 'w-full max-w-[260px] flex-col text-center'
                : 'max-w-full'
            }`}
          >
            <img
              src={stickerPreview.sticker.url}
              alt={getLocalizedStickerLabel(stickerPreview.sticker, activeLang)}
              width={stickerPreview.source === 'longpress' ? 112 : 64}
              height={stickerPreview.source === 'longpress' ? 112 : 64}
              decoding="async"
              draggable={false}
              className={
                stickerPreview.source === 'longpress'
                  ? 'h-28 w-28 object-contain'
                  : 'h-16 w-16 shrink-0 object-contain'
              }
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[var(--color-01)]">
                {getLocalizedStickerLabel(stickerPreview.sticker, activeLang)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--color-05)]">
                {t('chat.stickerPreviewHint', {
                  defaultValue: 'Tap to send this sticker',
                })}
              </p>
            </div>
            {stickerPreview.source === 'longpress' && (
              <div className="flex w-full items-center gap-2 pt-1">
                <button
                  type="button"
                  onMouseDown={onPreserveFocusMouseDown}
                  onPointerDown={onPreserveFocusPointerDown}
                  onClick={onDismissPreview}
                  aria-label={t('chat.emojiTrayCloseAria')}
                  className="inline-flex h-11 min-h-[44px] min-w-[44px] flex-1 items-center justify-center rounded-xl border border-foreground/15 bg-muted/60 px-3 text-xs font-semibold text-[var(--color-01)] hover:bg-foreground/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={isStickerDisabled}
                  onMouseDown={onPreserveFocusMouseDown}
                  onPointerDown={onPreserveFocusPointerDown}
                  onClick={() => onPickSticker(stickerPreview.sticker)}
                  className="inline-flex h-11 min-h-[44px] min-w-[44px] flex-[2] items-center justify-center gap-1.5 rounded-xl bg-[var(--color-02)] px-4 text-xs font-semibold text-[hsl(var(--primary-foreground))] hover:opacity-90 disabled:opacity-45"
                >
                  <SendHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {t('chat.stickerPreviewSend', { defaultValue: 'Send' })}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default PickerStickerTabPanel;
