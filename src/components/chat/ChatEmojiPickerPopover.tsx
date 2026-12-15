'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Clock, Coffee, Hand, Heart, Laptop, Search, Smile, X } from 'lucide-react';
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

export interface ChatEmojiPickerPopoverProps {
  mode?: 'composer' | 'reaction';
  onSelectEmoji: (emoji: string) => void;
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
  trigger,
  open: controlledOpen,
  onOpenChange,
  side = 'top',
  align = 'start',
  sideOffset = 8,
  disabled = false,
}: ChatEmojiPickerPopoverProps) {
  const { t } = useTranslation();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] =
    useState<EmojiCategoryId>('smileys');
  const [query, setQuery] = useState('');

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  useEffect(() => {
    const stored = loadRecentEmojis();
    startTransition(() => {
      setRecentEmojis(stored);
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const stored = loadRecentEmojis();
    startTransition(() => {
      setRecentEmojis(stored);
      setQuery('');
    });
  }, [isOpen]);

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

  const handlePick = (emoji: string) => {
    const updatedRecent = recordRecentEmoji(emoji);
    setRecentEmojis(updatedRecent);
    onSelectEmoji(emoji);
    setOpen(false);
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
          className="z-50 w-[min(312px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-foreground/20 bg-[var(--color-11)] text-[var(--color-01)] shadow-[var(--shadow-popover)] outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {/* Search input */}
          <div className="border-b border-foreground/15 p-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--color-05)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('chat.emojiSearchPlaceholder')}
                aria-label={t('chat.emojiSearchPlaceholder')}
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
                ? t('chat.emojiSearchResults', { count: visibleEmojis.length })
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
                    onClick={() => handlePick(item.emoji)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none transition-transform hover:scale-110 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
