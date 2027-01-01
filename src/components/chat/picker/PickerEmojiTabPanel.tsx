'use client';

import {
  Cat,
  Clock,
  Coffee,
  Compass,
  Flag,
  Hand,
  Heart,
  Laptop,
  Smile,
  Trash2,
} from 'lucide-react';
import React, { useRef } from 'react';

import {
  EMOJI_CATEGORIES,
  type EmojiCategoryId,
} from '@/lib/chat/emojiCatalog';
import { computeTablistNextIndex } from '@/lib/chat/pickerGridNav';
import { useTranslation } from '@/lib/i18n/engine';

import {
  EmojiGrid,
  type EmojiGridItem,
} from '@/components/chat/picker/EmojiGrid';

const CATEGORY_ICONS: Record<
  EmojiCategoryId,
  React.ComponentType<{ className?: string }>
> = {
  recent: Clock,
  smileys: Smile,
  gestures: Hand,
  hearts: Heart,
  animals: Cat,
  food: Coffee,
  activities: Compass,
  tech: Laptop,
  flags: Flag,
};

export interface PickerEmojiTabPanelProps {
  panelId: string;
  labelledBy?: string;
  isInline: boolean;
  isSearchActive: boolean;
  trimmedQuery: string;
  activeCategory: EmojiCategoryId;
  recentEmojisCount: number;
  visibleEmojis: readonly EmojiGridItem[];
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  firstResultBtnRef: React.MutableRefObject<HTMLButtonElement | null>;
  onScroll: () => void;
  onSelectCategory: (category: EmojiCategoryId) => void;
  onClearRecents: () => void;
  onPickEmoji: (emoji: string) => void;
  onPreserveFocusMouseDown?: React.MouseEventHandler<HTMLElement>;
  onPreserveFocusPointerDown?: React.PointerEventHandler<HTMLElement>;
}

const EMOJI_GRID_CLASS =
  'grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-0.5';

export const PickerEmojiTabPanel = React.memo(function PickerEmojiTabPanel({
  panelId,
  labelledBy,
  isInline,
  isSearchActive,
  trimmedQuery,
  activeCategory,
  recentEmojisCount,
  visibleEmojis,
  scrollContainerRef,
  firstResultBtnRef,
  onScroll,
  onSelectCategory,
  onClearRecents,
  onPickEmoji,
  onPreserveFocusMouseDown,
  onPreserveFocusPointerDown,
}: PickerEmojiTabPanelProps) {
  const { t } = useTranslation();
  const categoryTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleCategoryTabsKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const nextIdx = computeTablistNextIndex(
      idx,
      e.key,
      EMOJI_CATEGORIES.length,
    );
    if (nextIdx === null) return;
    e.preventDefault();
    const nextCategory = EMOJI_CATEGORIES[nextIdx];
    onSelectCategory(nextCategory.id);
    const nextBtn = categoryTabRefs.current[nextIdx];
    nextBtn?.focus();
    nextBtn?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  };

  const activeCategoryMeta = EMOJI_CATEGORIES.find(
    (c) => c.id === activeCategory,
  );
  const activeCategoryLabel = activeCategoryMeta
    ? t(activeCategoryMeta.labelKey, {
        defaultValue: activeCategoryMeta.defaultLabel,
      })
    : t('chat.emojiCatSmileys', { defaultValue: 'Smileys' });

  return (
    <div
      id={panelId}
      role="tabpanel"
      aria-labelledby={labelledBy}
      className="flex min-h-0 flex-1 flex-col"
    >
      {/* Category tabs (>= 44x44px horizontal scrollable tablist) */}
      {!isSearchActive && (
        <div
          role="tablist"
          aria-label={t('chat.emojiCategoriesAria')}
          onMouseDown={onPreserveFocusMouseDown}
          className="flex shrink-0 touch-pan-x items-center gap-0.5 overflow-x-auto overscroll-x-contain scroll-smooth border-b border-foreground/15 px-1.5 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {EMOJI_CATEGORIES.map((cat, idx) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const activeCat = activeCategory === cat.id;
            const label = t(cat.labelKey, {
              defaultValue: cat.defaultLabel,
            });
            return (
              <button
                key={cat.id}
                ref={(el) => {
                  categoryTabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={activeCat}
                tabIndex={activeCat ? 0 : -1}
                title={label}
                aria-label={label}
                onMouseDown={onPreserveFocusMouseDown}
                onPointerDown={onPreserveFocusPointerDown}
                onKeyDown={(e) => handleCategoryTabsKeyDown(e, idx)}
                onClick={(e) => {
                  onSelectCategory(cat.id);
                  e.currentTarget.scrollIntoView?.({
                    inline: 'nearest',
                    block: 'nearest',
                    behavior: 'smooth',
                  });
                }}
                className={`inline-flex h-11 min-h-[44px] min-w-[44px] flex-1 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
                  activeCat
                    ? 'bg-primary/15 text-[var(--color-02)]'
                    : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable Emoji Body */}
      <div
        ref={scrollContainerRef}
        onScroll={onScroll}
        data-chat-picker-scroll-region="emoji"
        className={
          isInline
            ? 'min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-2 pb-2 pt-1'
            : 'max-h-60 touch-pan-y overflow-y-auto overscroll-contain px-2 pb-2 pt-1'
        }
      >
        <div
          onMouseDown={onPreserveFocusMouseDown}
          className="mb-1 flex items-center justify-between px-0.5"
        >
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
            {trimmedQuery
              ? t('chat.emojiSearchResults', {
                  count: visibleEmojis.length,
                })
              : activeCategoryLabel}
          </span>
          {!trimmedQuery &&
            activeCategory === 'recent' &&
            recentEmojisCount > 0 && (
              <button
                type="button"
                data-chat-clear-recent-emojis="true"
                onMouseDown={onPreserveFocusMouseDown}
                onPointerDown={onPreserveFocusPointerDown}
                onClick={onClearRecents}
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
            )}
        </div>

        {visibleEmojis.length === 0 ? (
          <p
            onMouseDown={onPreserveFocusMouseDown}
            className="py-6 text-center text-xs text-[var(--color-05)]"
          >
            {trimmedQuery
              ? t('chat.emojiNoResults')
              : t('chat.emojiRecentEmpty')}
          </p>
        ) : (
          <EmojiGrid
            items={visibleEmojis}
            resetKey={trimmedQuery ? `q:${trimmedQuery}` : activeCategory}
            ariaLabel={
              trimmedQuery
                ? t('chat.emojiSearchResults', {
                    count: visibleEmojis.length,
                  })
                : activeCategoryLabel
            }
            gridClassName={EMOJI_GRID_CLASS}
            onPickEmoji={onPickEmoji}
            onPreserveFocusMouseDown={onPreserveFocusMouseDown}
            onPreserveFocusPointerDown={onPreserveFocusPointerDown}
            firstButtonRef={firstResultBtnRef}
          />
        )}
      </div>
    </div>
  );
});

export default PickerEmojiTabPanel;
