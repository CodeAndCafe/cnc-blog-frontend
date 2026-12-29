'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  Clock,
  Coffee,
  Hand,
  Heart,
  Laptop,
  Search,
  Smile,
  Sticker,
  X,
} from 'lucide-react';
import React, { startTransition, useEffect, useMemo, useState } from 'react';

import {
  type EmojiCategoryId,
  EMOJI_CATEGORIES,
  getEmojisByCategory,
  loadRecentEmojis,
  recordRecentEmoji,
  searchEmojis,
} from '@/lib/chat/emojiCatalog';
import {
  getLocalizedStickerLabel,
  loadRecentStickerKeys,
  recordRecentSticker,
  resolveRecentStickers,
  searchStickers,
  STICKER_COOLDOWN_MS,
  useStickerCatalog,
} from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';

import { shouldPreventFocusStealOnMouseDown } from '@/components/chat/chatComposerHelpers';

import type { IChatSticker } from '@/types/model/chat';

export type ChatPickerTab = 'emoji' | 'sticker';

export interface ChatEmojiStickerPanelProps {
  mode?: 'composer' | 'reaction';
  layout?: 'popover' | 'inline';
  active: boolean;
  compact?: boolean;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: IChatSticker) => void;
  stickerCooldownRemainingMs?: number;
  stickerCooldownTotalMs?: number;
  isSendingSticker?: boolean;
  closeOnEmojiSelect?: boolean;
  closeOnStickerSelect?: boolean;
  onClose?: () => void;
  onSearchFocusChange?: (focused: boolean) => void;
}

export interface ChatEmojiPickerPopoverProps {
  mode?: 'composer' | 'reaction';
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: IChatSticker) => void;
  stickerCooldownRemainingMs?: number;
  stickerCooldownTotalMs?: number;
  isSendingSticker?: boolean;
  closeOnStickerSelect?: boolean;
  trigger: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  disabled?: boolean;
}

const CATEGORY_ICONS: Record<
  EmojiCategoryId,
  React.ComponentType<{ className?: string }>
> = {
  recent: Clock,
  smileys: Smile,
  gestures: Hand,
  hearts: Heart,
  food: Coffee,
  tech: Laptop,
};

export function ChatEmojiStickerPanel({
  mode = 'composer',
  layout = 'popover',
  active,
  compact = false,
  onSelectEmoji,
  onSelectSticker,
  stickerCooldownRemainingMs = 0,
  stickerCooldownTotalMs = STICKER_COOLDOWN_MS,
  isSendingSticker = false,
  closeOnEmojiSelect = layout === 'popover',
  closeOnStickerSelect = true,
  onClose,
  onSearchFocusChange,
}: ChatEmojiStickerPanelProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const [activeTab, setActiveTab] = useState<ChatPickerTab>('emoji');
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [recentStickerKeys, setRecentStickerKeys] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] =
    useState<EmojiCategoryId>('smileys');
  const [activeStickerPackId, setActiveStickerPackId] =
    useState<string>('capybara');
  const [query, setQuery] = useState('');

  const supportsStickers = mode === 'composer' && Boolean(onSelectSticker);
  const isInline = layout === 'inline';

  const { packs: stickerPacks } = useStickerCatalog(supportsStickers && active);

  useEffect(() => {
    const storedEmojis = loadRecentEmojis();
    const storedStickers = loadRecentStickerKeys();
    startTransition(() => {
      setRecentEmojis(storedEmojis);
      setRecentStickerKeys(storedStickers);
    });
  }, []);

  useEffect(() => {
    if (!active) return;
    const storedEmojis = loadRecentEmojis();
    const storedStickers = loadRecentStickerKeys();
    startTransition(() => {
      setRecentEmojis(storedEmojis);
      setRecentStickerKeys(storedStickers);
      setQuery('');
    });
  }, [active]);

  const effectiveTab: ChatPickerTab = supportsStickers ? activeTab : 'emoji';
  const trimmedQuery = query.trim();

  const visibleEmojis = useMemo(() => {
    if (trimmedQuery) {
      return searchEmojis(trimmedQuery).map((item) => ({
        emoji: item.emoji,
        label: item.name,
      }));
    }
    if (activeCategory === 'recent') {
      return recentEmojis.map((emoji) => ({
        emoji,
        label: emoji,
      }));
    }
    return getEmojisByCategory(activeCategory).map((item) => ({
      emoji: item.emoji,
      label: item.name,
    }));
  }, [trimmedQuery, activeCategory, recentEmojis]);

  const recentStickers = useMemo(
    () => resolveRecentStickers(stickerPacks, recentStickerKeys),
    [stickerPacks, recentStickerKeys],
  );

  const searchedStickers = useMemo(
    () => (trimmedQuery ? searchStickers(stickerPacks, trimmedQuery) : []),
    [stickerPacks, trimmedQuery],
  );

  const visibleStickerPack = useMemo(
    () =>
      stickerPacks.find((pack) => pack.id === activeStickerPackId) ??
      stickerPacks[0] ??
      null,
    [stickerPacks, activeStickerPackId],
  );

  const isStickerCoolingDown = stickerCooldownRemainingMs > 0;
  const isStickerDisabled = isStickerCoolingDown || isSendingSticker;
  const cooldownProgressPct =
    isStickerCoolingDown && stickerCooldownTotalMs > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (stickerCooldownRemainingMs / stickerCooldownTotalMs) * 100,
          ),
        )
      : 0;
  const cooldownSecondsLabel = (stickerCooldownRemainingMs / 1000).toFixed(1);

  const handlePickEmoji = (emoji: string) => {
    const updatedRecent = recordRecentEmoji(emoji);
    setRecentEmojis(updatedRecent);
    onSelectEmoji(emoji);
    if (closeOnEmojiSelect) {
      onClose?.();
    }
  };

  const handlePickSticker = (sticker: IChatSticker) => {
    if (!onSelectSticker || isStickerDisabled) return;
    const updatedKeys = recordRecentSticker(sticker.packId, sticker.id);
    setRecentStickerKeys(updatedKeys);
    if (closeOnStickerSelect) {
      onClose?.();
    }
    onSelectSticker(sticker);
  };

  const handleSwitchTab = (tab: ChatPickerTab) => {
    setActiveTab(tab);
    setQuery('');
  };

  const handlePreserveFocusMouseDown =
    mode === 'composer'
      ? (e: React.MouseEvent<HTMLElement>) => {
          if (shouldPreventFocusStealOnMouseDown(e.target, mode)) {
            e.preventDefault();
          }
        }
      : undefined;

  const emojiGridClassName = isInline
    ? compact
      ? 'grid grid-cols-8 gap-0.5'
      : 'grid grid-cols-8 gap-1 sm:grid-cols-[repeat(auto-fill,minmax(40px,1fr))]'
    : 'grid grid-cols-8 gap-0.5';

  const stickerGridClassName = isInline
    ? compact
      ? 'grid grid-cols-4 gap-1.5'
      : 'grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(76px,1fr))]'
    : 'grid grid-cols-4 gap-1.5';

  return (
    <div
      className={
        isInline ? 'flex h-full min-h-0 w-full flex-col' : 'flex flex-col'
      }
    >
      {/* Segmented Emoji / Sticker header (composer mode) */}
      {supportsStickers && (
        <div
          onMouseDown={handlePreserveFocusMouseDown}
          className="flex shrink-0 items-center gap-1.5 border-b border-foreground/15 px-2 pb-1.5 pt-2"
        >
          <div
            role="tablist"
            aria-label={t('chat.pickerTabsAria')}
            className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'emoji'}
              onMouseDown={handlePreserveFocusMouseDown}
              onClick={() => handleSwitchTab('emoji')}
              className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                effectiveTab === 'emoji'
                  ? 'bg-[var(--surface-card)] text-[var(--color-02)] shadow-sm'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              <Smile className="h-3.5 w-3.5" />
              <span>{t('chat.pickerTabEmoji')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'sticker'}
              onMouseDown={handlePreserveFocusMouseDown}
              onClick={() => handleSwitchTab('sticker')}
              className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                effectiveTab === 'sticker'
                  ? 'bg-[var(--surface-card)] text-[var(--color-02)] shadow-sm'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              <Sticker className="h-3.5 w-3.5" />
              <span>{t('chat.pickerTabSticker')}</span>
            </button>
          </div>

          {isInline && onClose && (
            <button
              type="button"
              onMouseDown={handlePreserveFocusMouseDown}
              onClick={onClose}
              title={t('chat.emojiTrayCloseAria')}
              aria-label={t('chat.emojiTrayCloseAria')}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Search input */}
      <div
        className={`shrink-0 border-b border-foreground/15 ${
          isInline ? 'px-2 py-1.5' : 'p-2'
        }`}
      >
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--color-05)]" />
          <input
            type="text"
            value={query}
            data-chat-picker-search="true"
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => onSearchFocusChange?.(true)}
            onBlur={() => onSearchFocusChange?.(false)}
            placeholder={
              effectiveTab === 'sticker'
                ? t('chat.stickerSearchPlaceholder')
                : t('chat.emojiSearchPlaceholder')
            }
            aria-label={
              effectiveTab === 'sticker'
                ? t('chat.stickerSearchPlaceholder')
                : t('chat.emojiSearchPlaceholder')
            }
            className={`w-full rounded-xl border border-foreground/15 bg-muted/60 py-1 pl-8 pr-7 text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] ${
              isInline ? 'text-base sm:py-1.5 sm:text-xs' : 'py-1.5 text-xs'
            }`}
          />
          {query && (
            <button
              type="button"
              onMouseDown={handlePreserveFocusMouseDown}
              onClick={() => setQuery('')}
              aria-label={t('chat.emojiClearSearchAria')}
              className="absolute right-2 rounded-full p-0.5 text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {effectiveTab === 'emoji' ? (
        <>
          {/* Category tabs */}
          {!trimmedQuery && (
            <div
              role="tablist"
              aria-label={t('chat.emojiCategoriesAria')}
              onMouseDown={handlePreserveFocusMouseDown}
              className="grid shrink-0 grid-cols-6 gap-1 border-b border-foreground/15 px-2 py-1"
            >
              {EMOJI_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                const activeCat = activeCategory === cat.id;
                const label = t(cat.labelKey);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={activeCat}
                    title={label}
                    aria-label={label}
                    onMouseDown={handlePreserveFocusMouseDown}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`flex h-7 items-center justify-center rounded-lg transition-colors ${
                      activeCat
                        ? 'bg-primary/15 text-[var(--color-02)]'
                        : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Section header */}
          <div
            onMouseDown={handlePreserveFocusMouseDown}
            className="shrink-0 px-2.5 pb-1 pt-1.5"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
              {trimmedQuery
                ? t('chat.emojiSearchResults', {
                    count: visibleEmojis.length,
                  })
                : t(
                    EMOJI_CATEGORIES.find((c) => c.id === activeCategory)
                      ?.labelKey || 'chat.emojiCatSmileys',
                  )}
            </span>
          </div>

          {/* Emoji grid */}
          <div
            className={
              isInline
                ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2'
                : 'max-h-52 overflow-y-auto px-2 pb-2'
            }
          >
            {visibleEmojis.length === 0 ? (
              <p
                onMouseDown={handlePreserveFocusMouseDown}
                className="py-6 text-center text-xs text-[var(--color-05)]"
              >
                {trimmedQuery
                  ? t('chat.emojiNoResults')
                  : t('chat.emojiRecentEmpty')}
              </p>
            ) : (
              <div
                onMouseDown={handlePreserveFocusMouseDown}
                className={emojiGridClassName}
              >
                {visibleEmojis.map((item, idx) => (
                  <button
                    key={`${item.emoji}-${idx}`}
                    type="button"
                    data-chat-emoji-btn={item.emoji}
                    title={item.label}
                    aria-label={item.label}
                    onMouseDown={handlePreserveFocusMouseDown}
                    onClick={() => handlePickEmoji(item.emoji)}
                    className={`flex items-center justify-center rounded-lg leading-none transition-transform hover:scale-110 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
                      isInline && !compact
                        ? 'h-9 w-full text-xl'
                        : 'h-8 w-full text-lg'
                    }`}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Cooldown progress bar (anti-spam indicator) */}
          {isStickerCoolingDown && (
            <div
              role="status"
              onMouseDown={handlePreserveFocusMouseDown}
              className="shrink-0 border-b border-foreground/10 bg-primary/[0.06] px-2.5 py-1.5"
            >
              <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-[var(--color-02)]">
                <span>{t('chat.stickerCooldownHint')}</span>
                <span className="tabular-nums">{cooldownSecondsLabel}s</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-foreground/10">
                <div
                  style={{ width: `${cooldownProgressPct}%` }}
                  className="h-full rounded-full bg-[var(--color-02)] transition-[width] duration-75 ease-linear"
                />
              </div>
            </div>
          )}

          {/* Sticker pack selector bar */}
          {!trimmedQuery && stickerPacks.length > 1 && (
            <div
              role="tablist"
              aria-label={t('chat.pickerTabSticker')}
              onMouseDown={handlePreserveFocusMouseDown}
              className="flex shrink-0 items-center gap-1 overflow-x-auto overscroll-x-contain scroll-smooth border-b border-foreground/15 px-2 py-1 [scrollbar-width:thin]"
            >
              {stickerPacks.map((pack) => {
                const activePack = visibleStickerPack?.id === pack.id;
                return (
                  <button
                    key={`pack-tab-${pack.id}`}
                    type="button"
                    role="tab"
                    aria-selected={activePack}
                    onMouseDown={handlePreserveFocusMouseDown}
                    onClick={(e) => {
                      setActiveStickerPackId(pack.id);
                      e.currentTarget.scrollIntoView?.({
                        inline: 'nearest',
                        block: 'nearest',
                        behavior: 'smooth',
                      });
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                      activePack
                        ? 'bg-primary/15 text-[var(--color-02)]'
                        : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
                    }`}
                  >
                    {pack.iconUrl && (
                      <img
                        src={pack.iconUrl}
                        alt=""
                        aria-hidden="true"
                        width={18}
                        height={18}
                        loading="eager"
                        decoding="async"
                        className="h-[18px] w-[18px] shrink-0 object-contain"
                      />
                    )}
                    <span className="whitespace-nowrap">{pack.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Sticker grid body */}
          <div
            className={
              isInline
                ? 'min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-2 py-2'
                : 'max-h-64 space-y-2.5 overflow-y-auto px-2 py-2'
            }
          >
            {trimmedQuery ? (
              <>
                <div
                  onMouseDown={handlePreserveFocusMouseDown}
                  className="px-0.5"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                    {t('chat.emojiSearchResults', {
                      count: searchedStickers.length,
                    })}
                  </span>
                </div>
                {searchedStickers.length === 0 ? (
                  <p
                    onMouseDown={handlePreserveFocusMouseDown}
                    className="py-6 text-center text-xs text-[var(--color-05)]"
                  >
                    {t('chat.stickerNoResults')}
                  </p>
                ) : (
                  <div
                    onMouseDown={handlePreserveFocusMouseDown}
                    className={stickerGridClassName}
                  >
                    {searchedStickers.map((sticker) => {
                      const label = getLocalizedStickerLabel(
                        sticker,
                        activeLang,
                      );
                      return (
                        <button
                          key={`${sticker.packId}:${sticker.id}`}
                          type="button"
                          disabled={isStickerDisabled}
                          title={label}
                          aria-label={label}
                          onMouseDown={handlePreserveFocusMouseDown}
                          onClick={() => handlePickSticker(sticker)}
                          className="group flex aspect-square items-center justify-center rounded-xl p-1 transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                        >
                          <img
                            src={sticker.url}
                            alt={label}
                            width={64}
                            height={64}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            className="h-16 w-16 bg-transparent object-contain transition-transform duration-150 group-hover:scale-105"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Recently used stickers row */}
                {recentStickers.length > 0 && (
                  <div className="space-y-1.5">
                    <div
                      onMouseDown={handlePreserveFocusMouseDown}
                      className="flex items-center gap-1.5 px-0.5"
                    >
                      <Clock className="h-3 w-3 text-[var(--color-05)]" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                        {t('chat.emojiCatRecent')}
                      </span>
                    </div>
                    <div
                      onMouseDown={handlePreserveFocusMouseDown}
                      className={stickerGridClassName}
                    >
                      {recentStickers.slice(0, 4).map((sticker) => {
                        const label = getLocalizedStickerLabel(
                          sticker,
                          activeLang,
                        );
                        return (
                          <button
                            key={`recent-${sticker.packId}:${sticker.id}`}
                            type="button"
                            disabled={isStickerDisabled}
                            title={label}
                            aria-label={label}
                            onMouseDown={handlePreserveFocusMouseDown}
                            onClick={() => handlePickSticker(sticker)}
                            className="group flex aspect-square items-center justify-center rounded-xl p-1 transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                          >
                            <img
                              src={sticker.url}
                              alt={label}
                              width={64}
                              height={64}
                              loading="lazy"
                              decoding="async"
                              draggable={false}
                              className="h-16 w-16 bg-transparent object-contain transition-transform duration-150 group-hover:scale-105"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Active sticker pack */}
                {visibleStickerPack && (
                  <div key={visibleStickerPack.id} className="space-y-1.5">
                    <div
                      onMouseDown={handlePreserveFocusMouseDown}
                      className="flex items-center justify-between px-0.5"
                    >
                      <div className="flex items-center gap-1.5">
                        {visibleStickerPack.iconUrl && (
                          <img
                            src={visibleStickerPack.iconUrl}
                            alt={visibleStickerPack.name}
                            width={16}
                            height={16}
                            loading="lazy"
                            decoding="async"
                            className="h-4 w-4 object-contain"
                          />
                        )}
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                          {visibleStickerPack.name}
                        </span>
                      </div>
                      <span className="text-[10px] tabular-nums text-[var(--color-05)]">
                        {visibleStickerPack.stickers.length}
                      </span>
                    </div>
                    <div
                      onMouseDown={handlePreserveFocusMouseDown}
                      className={stickerGridClassName}
                    >
                      {visibleStickerPack.stickers.map((sticker) => {
                        const label = getLocalizedStickerLabel(
                          sticker,
                          activeLang,
                        );
                        return (
                          <button
                            key={`${visibleStickerPack.id}:${sticker.id}`}
                            type="button"
                            disabled={isStickerDisabled}
                            title={label}
                            aria-label={label}
                            onMouseDown={handlePreserveFocusMouseDown}
                            onClick={() => handlePickSticker(sticker)}
                            className="group flex aspect-square items-center justify-center rounded-xl p-1 transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                          >
                            <img
                              src={sticker.url}
                              alt={label}
                              width={64}
                              height={64}
                              loading="lazy"
                              decoding="async"
                              draggable={false}
                              className="h-16 w-16 bg-transparent object-contain transition-transform duration-150 group-hover:scale-105"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function ChatEmojiPickerPopover({
  mode = 'composer',
  onSelectEmoji,
  onSelectSticker,
  stickerCooldownRemainingMs = 0,
  stickerCooldownTotalMs = STICKER_COOLDOWN_MS,
  isSendingSticker = false,
  closeOnStickerSelect = true,
  trigger,
  open: controlledOpen,
  onOpenChange,
  side = 'top',
  align = 'start',
  sideOffset = 8,
  disabled = false,
}: ChatEmojiPickerPopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  if (disabled) {
    return <>{trigger}</>;
  }

  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          onCloseAutoFocus={(e) => {
            if (mode === 'composer') {
              // Composer restores focus & caret explicitly via requestAnimationFrame
              e.preventDefault();
            }
          }}
          className={`${
            mode === 'reaction' ? 'z-[85]' : 'z-50'
          } w-[min(324px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-foreground/20 bg-[var(--color-11)] text-[var(--color-01)] shadow-[var(--shadow-popover)] outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95`}
        >
          <ChatEmojiStickerPanel
            mode={mode}
            layout="popover"
            active={isOpen}
            onSelectEmoji={onSelectEmoji}
            onSelectSticker={onSelectSticker}
            stickerCooldownRemainingMs={stickerCooldownRemainingMs}
            stickerCooldownTotalMs={stickerCooldownTotalMs}
            isSendingSticker={isSendingSticker}
            closeOnEmojiSelect={true}
            closeOnStickerSelect={closeOnStickerSelect}
            onClose={() => setOpen(false)}
          />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
