'use client';

import { ArrowLeft, Search, Smile, Sticker, X } from 'lucide-react';
import React, {
  startTransition,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  type EmojiCategoryId,
  clearRecentEmojis,
  getEmojiLabel,
  getEmojisByCategory,
  loadRecentEmojis,
  RECENT_EMOJIS_STORAGE_KEY,
  recordRecentEmoji,
  searchEmojis,
} from '@/lib/chat/emojiCatalog';
import { computeTablistNextIndex } from '@/lib/chat/pickerGridNav';
import {
  getPersistedPickerState,
  getPickerScrollTop,
  setPickerScrollTop,
  updatePersistedPickerState,
} from '@/lib/chat/pickerState';
import {
  clearRecentStickers,
  loadRecentStickerKeys,
  RECENT_STICKERS_STORAGE_KEY,
  recordRecentSticker,
  resolveRecentStickers,
  searchStickers,
  STICKER_COOLDOWN_MS,
  useStickerCatalog,
} from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';

import { shouldPreventFocusStealOnMouseDown } from '@/components/chat/chatComposerHelpers';
import { PickerBackspaceButton } from '@/components/chat/picker/PickerBackspaceButton';
import { PickerEmojiTabPanel } from '@/components/chat/picker/PickerEmojiTabPanel';
import {
  type ActiveStickerPreview,
  PickerStickerTabPanel,
} from '@/components/chat/picker/PickerStickerTabPanel';
import type { StickerPreviewSource } from '@/components/chat/picker/StickerGrid';

import type { IChatSticker } from '@/types/model/chat';

export type ChatPickerTab = 'emoji' | 'sticker';

export interface ChatEmojiStickerPanelProps {
  mode?: 'composer' | 'reaction';
  layout?: 'popover' | 'inline';
  active: boolean;
  compact?: boolean;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: IChatSticker) => void;
  onBackspace?: () => void;
  onActiveTabChange?: (tab: ChatPickerTab) => void;
  stickerCooldownRemainingMs?: number;
  stickerCooldownTotalMs?: number;
  isSendingSticker?: boolean;
  closeOnEmojiSelect?: boolean;
  closeOnStickerSelect?: boolean;
  onClose?: () => void;
  onSearchFocusChange?: (focused: boolean) => void;
  onSearchActiveChange?: (active: boolean) => void;
}

export function ChatEmojiStickerPanel({
  mode = 'composer',
  layout = 'popover',
  active,
  compact = false,
  onSelectEmoji,
  onSelectSticker,
  onBackspace,
  onActiveTabChange,
  stickerCooldownRemainingMs = 0,
  stickerCooldownTotalMs = STICKER_COOLDOWN_MS,
  isSendingSticker = false,
  closeOnEmojiSelect = layout === 'popover',
  closeOnStickerSelect = true,
  onClose,
  onSearchFocusChange,
  onSearchActiveChange,
}: ChatEmojiStickerPanelProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const instanceId = useId();

  const initialPersisted = useMemo(() => getPersistedPickerState(), []);
  const [activeTab, setActiveTab] = useState<ChatPickerTab>(
    () => initialPersisted.activeTab,
  );
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [recentStickerKeys, setRecentStickerKeys] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState<EmojiCategoryId>(
    () => initialPersisted.activeCategory,
  );
  const [activeStickerPackId, setActiveStickerPackId] = useState<string>(
    () => initialPersisted.activeStickerPackId,
  );
  const [query, setQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [stickerPreview, setStickerPreview] =
    useState<ActiveStickerPreview | null>(null);
  const [cooldownBarCollapsed, setCooldownBarCollapsed] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const firstResultBtnRef = useRef<HTMLButtonElement | null>(null);
  const topTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prevCoolingDownRef = useRef(false);

  const supportsStickers = mode === 'composer' && Boolean(onSelectSticker);
  const isInline = layout === 'inline';
  const effectiveTab: ChatPickerTab = supportsStickers ? activeTab : 'emoji';
  const trimmedQuery = query.trim();
  const isSearchActive = isSearchFocused || trimmedQuery.length > 0;
  const isCompactInlineSearch = isInline && isSearchActive;

  const { packs: stickerPacks } = useStickerCatalog(supportsStickers && active);

  useEffect(() => {
    if (!active) return;
    onActiveTabChange?.(effectiveTab);
  }, [active, effectiveTab, onActiveTabChange]);

  useEffect(() => {
    onSearchActiveChange?.(isSearchActive);
  }, [isSearchActive, onSearchActiveChange]);

  useEffect(() => {
    const syncRecents = () => {
      const storedEmojis = loadRecentEmojis();
      const storedStickers = loadRecentStickerKeys();
      startTransition(() => {
        setRecentEmojis(storedEmojis);
        setRecentStickerKeys(storedStickers);
      });
    };
    syncRecents();

    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === RECENT_EMOJIS_STORAGE_KEY ||
        event.key === RECENT_STICKERS_STORAGE_KEY
      ) {
        syncRecents();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (!active) {
      setStickerPreview(null);
      setIsSearchFocused(false);
      onSearchFocusChange?.(false);
      return;
    }
    const storedEmojis = loadRecentEmojis();
    const storedStickers = loadRecentStickerKeys();
    const persisted = getPersistedPickerState();
    startTransition(() => {
      setRecentEmojis(storedEmojis);
      setRecentStickerKeys(storedStickers);
      setActiveTab(persisted.activeTab);
      setActiveCategory(persisted.activeCategory);
      setActiveStickerPackId(persisted.activeStickerPackId);
      setQuery('');
      setStickerPreview(null);
    });
  }, [active, onSearchFocusChange]);

  const scrollKey = trimmedQuery
    ? `${effectiveTab}:search`
    : effectiveTab === 'emoji'
      ? `emoji:${activeCategory}`
      : `sticker:${activeStickerPackId}`;

  useEffect(() => {
    if (!active) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const saved = trimmedQuery ? 0 : getPickerScrollTop(scrollKey);
    const rafId = window.requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = saved;
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [active, scrollKey, trimmedQuery]);

  const handleScrollContainer = useCallback(() => {
    if (trimmedQuery) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    setPickerScrollTop(scrollKey, el.scrollTop);
  }, [scrollKey, trimmedQuery]);

  const isStickerCoolingDown = stickerCooldownRemainingMs > 0;
  useEffect(() => {
    if (isStickerCoolingDown && !prevCoolingDownRef.current) {
      setCooldownBarCollapsed(false);
      const rafId = window.requestAnimationFrame(() => {
        setCooldownBarCollapsed(true);
      });
      prevCoolingDownRef.current = true;
      return () => window.cancelAnimationFrame(rafId);
    }
    if (!isStickerCoolingDown) {
      prevCoolingDownRef.current = false;
      setCooldownBarCollapsed(false);
    }
  }, [isStickerCoolingDown, stickerCooldownTotalMs]);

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
        label: getEmojiLabel(emoji),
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

  const isStickerDisabled = isStickerCoolingDown || isSendingSticker;
  const cooldownSecondsLabel = (stickerCooldownRemainingMs / 1000).toFixed(1);

  const handlePickEmoji = useCallback(
    (emoji: string) => {
      const updatedRecent = recordRecentEmoji(emoji);
      setRecentEmojis(updatedRecent);
      onSelectEmoji(emoji);
      if (closeOnEmojiSelect) {
        onClose?.();
      }
    },
    [closeOnEmojiSelect, onClose, onSelectEmoji],
  );

  const handlePickSticker = useCallback(
    (sticker: IChatSticker) => {
      if (!onSelectSticker || isStickerDisabled) return;
      setStickerPreview(null);
      const updatedKeys = recordRecentSticker(sticker.packId, sticker.id);
      setRecentStickerKeys(updatedKeys);
      if (closeOnStickerSelect) {
        onClose?.();
      }
      onSelectSticker(sticker);
    },
    [closeOnStickerSelect, isStickerDisabled, onClose, onSelectSticker],
  );

  const handleSwitchTab = useCallback((tab: ChatPickerTab) => {
    setActiveTab(tab);
    setStickerPreview(null);
    updatePersistedPickerState({ activeTab: tab });
  }, []);

  const handleSelectCategory = useCallback((category: EmojiCategoryId) => {
    setActiveCategory(category);
    updatePersistedPickerState({ activeCategory: category });
  }, []);

  const handleSelectStickerPack = useCallback((packId: string) => {
    setActiveStickerPackId(packId);
    setStickerPreview(null);
    updatePersistedPickerState({ activeStickerPackId: packId });
  }, []);

  const handleClearRecentEmojis = useCallback(() => {
    setRecentEmojis(clearRecentEmojis());
  }, []);

  const handleClearRecentStickers = useCallback(() => {
    setRecentStickerKeys(clearRecentStickers());
  }, []);

  const handlePreviewStart = useCallback(
    (sticker: IChatSticker, source: StickerPreviewSource) => {
      setStickerPreview((prev) => {
        if (prev?.source === 'longpress' && source === 'hover') {
          return prev;
        }
        return { sticker, source };
      });
    },
    [],
  );

  const handlePreviewEnd = useCallback((source: StickerPreviewSource) => {
    setStickerPreview((prev) => {
      if (!prev) return null;
      if (source === 'hover' && prev.source === 'longpress') return prev;
      return null;
    });
  }, []);

  const handleDismissPreview = useCallback(() => {
    setStickerPreview(null);
  }, []);

  const handleExitSearch = useCallback(() => {
    setQuery('');
    setIsSearchFocused(false);
    onSearchFocusChange?.(false);
    searchInputRef.current?.blur();
  }, [onSearchFocusChange]);

  const handlePreserveFocusMouseDown = useMemo(
    () =>
      mode === 'composer'
        ? (e: React.MouseEvent<HTMLElement>) => {
            if (shouldPreventFocusStealOnMouseDown(e.target, mode)) {
              e.preventDefault();
            }
          }
        : undefined,
    [mode],
  );

  const handlePreserveFocusPointerDown = useMemo(
    () =>
      mode === 'composer'
        ? (e: React.PointerEvent<HTMLElement>) => {
            if (shouldPreventFocusStealOnMouseDown(e.target, mode)) {
              e.preventDefault();
            }
          }
        : undefined,
    [mode],
  );

  const handleTopTabsKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const nextIdx = computeTablistNextIndex(idx, e.key, 2);
    if (nextIdx === null) return;
    e.preventDefault();
    handleSwitchTab(nextIdx === 0 ? 'emoji' : 'sticker');
    topTabRefs.current[nextIdx]?.focus();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (firstResultBtnRef.current) {
        e.preventDefault();
        firstResultBtnRef.current.focus();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (query) {
        setQuery('');
      } else if (isCompactInlineSearch) {
        handleExitSearch();
      } else {
        onClose?.();
      }
    }
  };

  const emojiTabId = `${instanceId}-tab-emoji`;
  const stickerTabId = `${instanceId}-tab-sticker`;
  const emojiPanelId = `${instanceId}-panel-emoji`;
  const stickerPanelId = `${instanceId}-panel-sticker`;

  const backspaceAria = t('chat.emojiBackspaceAria', {
    defaultValue: 'Delete character',
  });
  const backspaceTitle = t('chat.emojiBackspaceTitle', {
    defaultValue: 'Backspace (hold to repeat)',
  });

  return (
    <div
      data-chat-picker-panel="true"
      data-picker-search-compact={isCompactInlineSearch ? 'true' : 'false'}
      className={
        isInline
          ? 'relative flex h-full min-h-0 w-full flex-col'
          : 'relative flex flex-col'
      }
    >
      {/* Top Header: Segmented Emoji / Sticker + Backspace + Close */}
      {!isCompactInlineSearch &&
        (supportsStickers || (isInline && (onBackspace || onClose))) && (
          <div
            onMouseDown={handlePreserveFocusMouseDown}
            className="flex shrink-0 items-center gap-1 border-b border-foreground/15 px-1.5 py-1"
          >
            {supportsStickers && (
              <div
                role="tablist"
                aria-label={t('chat.pickerTabsAria')}
                className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-muted/70 p-0.5"
              >
                <button
                  ref={(el) => {
                    topTabRefs.current[0] = el;
                  }}
                  id={emojiTabId}
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'emoji'}
                  aria-controls={emojiPanelId}
                  tabIndex={effectiveTab === 'emoji' ? 0 : -1}
                  onMouseDown={handlePreserveFocusMouseDown}
                  onPointerDown={handlePreserveFocusPointerDown}
                  onKeyDown={(e) => handleTopTabsKeyDown(e, 0)}
                  onClick={() => handleSwitchTab('emoji')}
                  className={`inline-flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
                    effectiveTab === 'emoji'
                      ? 'bg-[var(--surface-card)] text-[var(--color-02)] shadow-sm'
                      : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                  }`}
                >
                  <Smile className="h-4 w-4" aria-hidden="true" />
                  <span>{t('chat.pickerTabEmoji')}</span>
                </button>
                <button
                  ref={(el) => {
                    topTabRefs.current[1] = el;
                  }}
                  id={stickerTabId}
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'sticker'}
                  aria-controls={stickerPanelId}
                  tabIndex={effectiveTab === 'sticker' ? 0 : -1}
                  onMouseDown={handlePreserveFocusMouseDown}
                  onPointerDown={handlePreserveFocusPointerDown}
                  onKeyDown={(e) => handleTopTabsKeyDown(e, 1)}
                  onClick={() => handleSwitchTab('sticker')}
                  className={`inline-flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
                    effectiveTab === 'sticker'
                      ? 'bg-[var(--surface-card)] text-[var(--color-02)] shadow-sm'
                      : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                  }`}
                >
                  <Sticker className="h-4 w-4" aria-hidden="true" />
                  <span>{t('chat.pickerTabSticker')}</span>
                </button>
              </div>
            )}

            {onBackspace && mode === 'composer' && (
              <PickerBackspaceButton
                onBackspace={onBackspace}
                ariaLabel={backspaceAria}
                title={backspaceTitle}
                preserveFocus={mode === 'composer'}
              />
            )}

            {isInline && onClose && (
              <button
                type="button"
                data-chat-picker-close="true"
                onMouseDown={handlePreserveFocusMouseDown}
                onPointerDown={handlePreserveFocusPointerDown}
                onClick={onClose}
                title={t('chat.emojiTrayCloseAria')}
                aria-label={t('chat.emojiTrayCloseAria')}
                className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

      {/* Search bar */}
      <div
        className={`flex shrink-0 items-center gap-1 border-b border-foreground/15 ${
          isInline ? 'px-1.5 py-1' : 'p-1.5'
        }`}
      >
        {isCompactInlineSearch && (
          <button
            type="button"
            data-chat-picker-exit-search="true"
            onMouseDown={handlePreserveFocusMouseDown}
            onPointerDown={handlePreserveFocusPointerDown}
            onClick={handleExitSearch}
            title={t('chat.pickerExitSearchAria', {
              defaultValue: 'Exit search',
            })}
            aria-label={t('chat.pickerExitSearchAria', {
              defaultValue: 'Exit search',
            })}
            className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <div className="relative flex min-w-0 flex-1 items-center">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--color-05)]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            data-chat-picker-search="true"
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              setIsSearchFocused(true);
              onSearchFocusChange?.(true);
            }}
            onBlur={() => {
              setIsSearchFocused(false);
              onSearchFocusChange?.(false);
            }}
            onKeyDown={handleSearchKeyDown}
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
            className={`h-11 min-h-[44px] w-full rounded-xl border border-foreground/15 bg-muted/60 pl-9 pr-11 text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] ${
              isInline ? 'text-base sm:text-xs' : 'text-xs'
            }`}
          />
          {query && (
            <button
              type="button"
              data-chat-picker-clear-search="true"
              onMouseDown={handlePreserveFocusMouseDown}
              onPointerDown={handlePreserveFocusPointerDown}
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label={t('chat.emojiClearSearchAria')}
              className="absolute right-0 top-1/2 inline-flex h-11 min-h-[44px] w-11 min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {isCompactInlineSearch && supportsStickers && (
          <button
            type="button"
            data-chat-picker-compact-tab-toggle="true"
            onMouseDown={handlePreserveFocusMouseDown}
            onPointerDown={handlePreserveFocusPointerDown}
            onClick={() =>
              handleSwitchTab(effectiveTab === 'emoji' ? 'sticker' : 'emoji')
            }
            title={
              effectiveTab === 'emoji'
                ? t('chat.pickerTabSticker')
                : t('chat.pickerTabEmoji')
            }
            aria-label={
              effectiveTab === 'emoji'
                ? t('chat.pickerTabSticker')
                : t('chat.pickerTabEmoji')
            }
            className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-muted/70 text-[var(--color-02)] transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
          >
            {effectiveTab === 'emoji' ? (
              <Sticker className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Smile className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}

        {isCompactInlineSearch && onBackspace && mode === 'composer' && (
          <PickerBackspaceButton
            onBackspace={onBackspace}
            ariaLabel={backspaceAria}
            title={backspaceTitle}
            preserveFocus={mode === 'composer'}
          />
        )}
      </div>

      {effectiveTab === 'emoji' ? (
        <PickerEmojiTabPanel
          panelId={emojiPanelId}
          labelledBy={supportsStickers ? emojiTabId : undefined}
          isInline={isInline}
          isSearchActive={isSearchActive}
          trimmedQuery={trimmedQuery}
          activeCategory={activeCategory}
          recentEmojisCount={recentEmojis.length}
          visibleEmojis={visibleEmojis}
          scrollContainerRef={scrollContainerRef}
          firstResultBtnRef={firstResultBtnRef}
          onScroll={handleScrollContainer}
          onSelectCategory={handleSelectCategory}
          onClearRecents={handleClearRecentEmojis}
          onPickEmoji={handlePickEmoji}
          onPreserveFocusMouseDown={handlePreserveFocusMouseDown}
          onPreserveFocusPointerDown={handlePreserveFocusPointerDown}
        />
      ) : (
        <PickerStickerTabPanel
          panelId={stickerPanelId}
          labelledBy={supportsStickers ? stickerTabId : undefined}
          isInline={isInline}
          compact={compact}
          isSearchActive={isSearchActive}
          trimmedQuery={trimmedQuery}
          activeLang={activeLang}
          stickerPacks={stickerPacks}
          visibleStickerPack={visibleStickerPack}
          recentStickers={recentStickers}
          searchedStickers={searchedStickers}
          isStickerCoolingDown={isStickerCoolingDown}
          isStickerDisabled={isStickerDisabled}
          cooldownSecondsLabel={cooldownSecondsLabel}
          cooldownTotalMs={stickerCooldownTotalMs}
          cooldownBarCollapsed={cooldownBarCollapsed}
          stickerPreview={stickerPreview}
          scrollContainerRef={scrollContainerRef}
          firstResultBtnRef={firstResultBtnRef}
          onScroll={handleScrollContainer}
          onSelectStickerPack={handleSelectStickerPack}
          onClearRecentStickers={handleClearRecentStickers}
          onPickSticker={handlePickSticker}
          onPreviewStart={handlePreviewStart}
          onPreviewEnd={handlePreviewEnd}
          onDismissPreview={handleDismissPreview}
          onPreserveFocusMouseDown={handlePreserveFocusMouseDown}
          onPreserveFocusPointerDown={handlePreserveFocusPointerDown}
        />
      )}
    </div>
  );
}

export default ChatEmojiStickerPanel;
