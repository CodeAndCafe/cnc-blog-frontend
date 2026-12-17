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
import { useTranslation } from 'react-i18next';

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

import type { IChatSticker } from '@/types/model/chat';

export type ChatPickerTab = 'emoji' | 'sticker';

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
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ChatPickerTab>('emoji');
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [recentStickerKeys, setRecentStickerKeys] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] =
    useState<EmojiCategoryId>('smileys');
  const [activeStickerPackId, setActiveStickerPackId] =
    useState<string>('capybara');
  const [query, setQuery] = useState('');

  const supportsStickers = mode === 'composer' && Boolean(onSelectSticker);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const { packs: stickerPacks } = useStickerCatalog(
    supportsStickers && isOpen,
  );

  const setOpen = (next: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  useEffect(() => {
    const storedEmojis = loadRecentEmojis();
    const storedStickers = loadRecentStickerKeys();
    startTransition(() => {
      setRecentEmojis(storedEmojis);
      setRecentStickerKeys(storedStickers);
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const storedEmojis = loadRecentEmojis();
    const storedStickers = loadRecentStickerKeys();
    startTransition(() => {
      setRecentEmojis(storedEmojis);
      setRecentStickerKeys(storedStickers);
      setQuery('');
    });
  }, [isOpen]);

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
    setOpen(false);
  };

  const handlePickSticker = (sticker: IChatSticker) => {
    if (!onSelectSticker || isStickerDisabled) return;
    const updatedKeys = recordRecentSticker(sticker.packId, sticker.id);
    setRecentStickerKeys(updatedKeys);
    if (closeOnStickerSelect) {
      setOpen(false);
    }
    onSelectSticker(sticker);
  };

  const handleSwitchTab = (tab: ChatPickerTab) => {
    setActiveTab(tab);
    setQuery('');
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
          {/* Segmented Emoji / Sticker header (composer mode) */}
          {supportsStickers && (
            <div className="border-b border-foreground/15 px-2 pb-1.5 pt-2">
              <div
                role="tablist"
                aria-label={t('chat.pickerTabsAria')}
                className="grid grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'emoji'}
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
            </div>
          )}

          {/* Search input */}
          <div className="border-b border-foreground/15 p-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--color-05)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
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
                className="w-full rounded-xl border border-foreground/15 bg-muted/60 py-1.5 pl-8 pr-7 text-xs text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)]"
              />
              {query && (
                <button
                  type="button"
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
                  className="grid grid-cols-6 gap-1 border-b border-foreground/15 px-2 py-1.5"
                >
                  {EMOJI_CATEGORIES.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.id];
                    const active = activeCategory === cat.id;
                    const label = t(cat.labelKey);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        title={label}
                        aria-label={label}
                        onClick={() => setActiveCategory(cat.id)}
                        className={`flex h-7 items-center justify-center rounded-lg transition-colors ${
                          active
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
              <div className="px-2.5 pb-1 pt-1.5">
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
              <div className="max-h-52 overflow-y-auto px-2 pb-2">
                {visibleEmojis.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--color-05)]">
                    {trimmedQuery
                      ? t('chat.emojiNoResults')
                      : t('chat.emojiRecentEmpty')}
                  </p>
                ) : (
                  <div className="grid grid-cols-8 gap-0.5">
                    {visibleEmojis.map((item, idx) => (
                      <button
                        key={`${item.emoji}-${idx}`}
                        type="button"
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => handlePickEmoji(item.emoji)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none transition-transform hover:scale-110 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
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
                  className="border-b border-foreground/10 bg-primary/[0.06] px-2.5 py-1.5"
                >
                  <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-[var(--color-02)]">
                    <span>{t('chat.stickerCooldownHint')}</span>
                    <span className="tabular-nums">
                      {cooldownSecondsLabel}s
                    </span>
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
                  className="flex items-center gap-1 overflow-x-auto border-b border-foreground/15 px-2 py-1.5"
                >
                  {stickerPacks.map((pack) => {
                    const active = visibleStickerPack?.id === pack.id;
                    return (
                      <button
                        key={`pack-tab-${pack.id}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveStickerPackId(pack.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                          active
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
              <div className="max-h-64 space-y-2.5 overflow-y-auto px-2 py-2">
                {trimmedQuery ? (
                  <>
                    <div className="px-0.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                        {t('chat.emojiSearchResults', {
                          count: searchedStickers.length,
                        })}
                      </span>
                    </div>
                    {searchedStickers.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--color-05)]">
                        {t('chat.stickerNoResults')}
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-1.5">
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
                        <div className="flex items-center gap-1.5 px-0.5">
                          <Clock className="h-3 w-3 text-[var(--color-05)]" />
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                            {t('chat.emojiCatRecent')}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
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
                        <div className="flex items-center justify-between px-0.5">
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
                        <div className="grid grid-cols-4 gap-1.5">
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
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
