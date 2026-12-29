'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import { computeGridNextIndex } from '@/lib/chat/pickerGridNav';

export interface EmojiGridItem {
  emoji: string;
  label: string;
}

export interface EmojiGridProps {
  items: readonly EmojiGridItem[];
  resetKey: string;
  ariaLabel: string;
  gridClassName: string;
  onPickEmoji: (emoji: string) => void;
  onPreserveFocusMouseDown?: React.MouseEventHandler<HTMLElement>;
  onPreserveFocusPointerDown?: React.PointerEventHandler<HTMLElement>;
  firstButtonRef?: React.MutableRefObject<HTMLButtonElement | null>;
}

function measureGridColumns(container: HTMLDivElement | null): number {
  if (!container || typeof window === 'undefined') return 6;
  const computed = window.getComputedStyle(container).gridTemplateColumns;
  if (computed && computed !== 'none') {
    const cols = computed.trim().split(/\s+/).filter(Boolean).length;
    if (cols > 0) return cols;
  }
  return Math.max(1, Math.floor(container.clientWidth / 44));
}

export const EmojiGrid = React.memo(function EmojiGrid({
  items,
  resetKey,
  ariaLabel,
  gridClassName,
  onPickEmoji,
  onPreserveFocusMouseDown,
  onPreserveFocusPointerDown,
  firstButtonRef,
}: EmojiGridProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveIndex(0);
  }, [resetKey]);

  const safeActiveIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  const focusCell = useCallback((nextIdx: number) => {
    setActiveIndex(nextIdx);
    const btn = buttonRefs.current[nextIdx];
    if (btn) {
      btn.focus({ preventScroll: false });
      btn.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, []);

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const cols = measureGridColumns(gridRef.current);
    const nextIdx = computeGridNextIndex(idx, e.key, items.length, cols);
    if (nextIdx !== null) {
      e.preventDefault();
      focusCell(nextIdx);
    }
  };

  return (
    <div
      ref={gridRef}
      role="listbox"
      aria-label={ariaLabel}
      data-chat-emoji-grid="true"
      onMouseDown={onPreserveFocusMouseDown}
      className={`touch-pan-y ${gridClassName}`}
    >
      {items.map((item, idx) => {
        const isActive = idx === safeActiveIndex;
        return (
          <button
            key={`${item.emoji}-${idx}`}
            ref={(el) => {
              buttonRefs.current[idx] = el;
              if (firstButtonRef && idx === 0) {
                firstButtonRef.current = el;
              }
            }}
            type="button"
            role="option"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            data-chat-emoji-btn={item.emoji}
            title={item.label}
            aria-label={item.label}
            onFocus={() => setActiveIndex(idx)}
            onMouseDown={onPreserveFocusMouseDown}
            onPointerDown={onPreserveFocusPointerDown}
            onKeyDown={(e) => handleCellKeyDown(e, idx)}
            onClick={() => onPickEmoji(item.emoji)}
            className="flex h-11 min-h-[44px] w-full min-w-[44px] select-none items-center justify-center rounded-xl text-[22px] leading-none transition-transform hover:scale-110 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] active:scale-95"
          >
            {item.emoji}
          </button>
        );
      })}
    </div>
  );
});

export default EmojiGrid;
