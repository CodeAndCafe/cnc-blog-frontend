'use client';

import { Sticker } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { computeGridNextIndex } from '@/lib/chat/pickerGridNav';
import { getLocalizedStickerLabel } from '@/lib/chat-stickers';

import type { IChatSticker } from '@/types/model/chat';

const LONG_PRESS_MS = 340;
const LONG_PRESS_MOVE_TOLERANCE_PX = 10;

export type StickerPreviewSource = 'hover' | 'longpress';

export interface StickerPackIconProps {
  src?: string;
  alt?: string;
  sizeClass?: string;
}

export const StickerPackIcon = React.memo(function StickerPackIcon({
  src,
  alt = '',
  sizeClass = 'h-6 w-6',
}: StickerPackIconProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-md bg-foreground/[0.08] text-[var(--color-05)] ${sizeClass}`}
      >
        <Sticker className="h-3.5 w-3.5" />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      width={24}
      height={24}
      loading="eager"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-md object-contain`}
    />
  );
});

interface StickerCellProps {
  sticker: IChatSticker;
  label: string;
  loadErrorLabel: string;
  disabled: boolean;
  isActive: boolean;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onFocusCell: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
  onPickSticker: (sticker: IChatSticker) => void;
  onPreviewStart?: (
    sticker: IChatSticker,
    source: StickerPreviewSource,
  ) => void;
  onPreviewEnd?: (source: StickerPreviewSource) => void;
  onPreserveFocusMouseDown?: React.MouseEventHandler<HTMLElement>;
  onPreserveFocusPointerDown?: React.PointerEventHandler<HTMLElement>;
}

const StickerCell = React.memo(function StickerCell({
  sticker,
  label,
  loadErrorLabel,
  disabled,
  isActive,
  buttonRef,
  onFocusCell,
  onKeyDown,
  onPickSticker,
  onPreviewStart,
  onPreviewEnd,
  onPreserveFocusMouseDown,
  onPreserveFocusPointerDown,
}: StickerCellProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    setErrored(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [sticker.url]);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearLongPress();
    };
  }, [clearLongPress]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPreserveFocusPointerDown?.(e);
    if (disabled) return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      clearLongPress();
      pressOriginRef.current = { x: e.clientX, y: e.clientY };
      longPressTimerRef.current = setTimeout(() => {
        longPressTimerRef.current = null;
        suppressNextClickRef.current = true;
        onPreviewStart?.(sticker, 'longpress');
      }, LONG_PRESS_MS);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const origin = pressOriginRef.current;
    if (!origin) return;
    const dx = Math.abs(e.clientX - origin.x);
    const dy = Math.abs(e.clientY - origin.y);
    if (
      dx > LONG_PRESS_MOVE_TOLERANCE_PX ||
      dy > LONG_PRESS_MOVE_TOLERANCE_PX
    ) {
      clearLongPress();
    }
  };

  const handlePointerEnd = () => {
    clearLongPress();
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      e.preventDefault();
      return;
    }
    onPreviewEnd?.('hover');
    onPickSticker(sticker);
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      role="option"
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      disabled={disabled}
      data-chat-sticker-btn={`${sticker.packId}:${sticker.id}`}
      title={errored ? `${label} (${loadErrorLabel})` : label}
      aria-label={errored ? `${label} (${loadErrorLabel})` : label}
      onFocus={onFocusCell}
      onMouseDown={onPreserveFocusMouseDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onMouseEnter={() => {
        if (!disabled) {
          onPreviewStart?.(sticker, 'hover');
        }
      }}
      onMouseLeave={() => {
        onPreviewEnd?.('hover');
      }}
      onContextMenu={(e) => {
        if (pressOriginRef.current) {
          e.preventDefault();
        }
      }}
      onKeyDown={onKeyDown}
      onClick={handleClick}
      className="group relative flex aspect-square min-h-[64px] w-full min-w-[64px] select-none items-center justify-center rounded-xl p-1 transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
    >
      {!loaded && !errored && (
        <span
          aria-hidden="true"
          data-sticker-shimmer="true"
          className="absolute inset-1.5 animate-pulse rounded-xl bg-foreground/[0.08]"
        />
      )}
      {errored || !sticker.url ? (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-foreground/20 bg-muted/40 px-1 text-center text-[var(--color-05)]">
          <Sticker className="h-5 w-5 shrink-0 opacity-70" aria-hidden="true" />
          <span className="line-clamp-2 text-[10px] font-medium leading-tight">
            {label}
          </span>
        </span>
      ) : (
        <img
          ref={imgRef}
          src={sticker.url}
          alt={label}
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false);
            setErrored(true);
          }}
          className={`h-16 w-16 bg-transparent object-contain transition-[transform,opacity] duration-150 group-hover:scale-105 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </button>
  );
});

export interface StickerGridProps {
  stickers: readonly IChatSticker[];
  keyPrefix: string;
  resetKey: string;
  activeLang: string;
  ariaLabel: string;
  loadErrorLabel: string;
  gridClassName: string;
  disabled: boolean;
  onPickSticker: (sticker: IChatSticker) => void;
  onPreviewStart?: (
    sticker: IChatSticker,
    source: StickerPreviewSource,
  ) => void;
  onPreviewEnd?: (source: StickerPreviewSource) => void;
  onPreserveFocusMouseDown?: React.MouseEventHandler<HTMLElement>;
  onPreserveFocusPointerDown?: React.PointerEventHandler<HTMLElement>;
  firstButtonRef?: React.MutableRefObject<HTMLButtonElement | null>;
}

function measureStickerColumns(container: HTMLDivElement | null): number {
  if (!container || typeof window === 'undefined') return 4;
  const computed = window.getComputedStyle(container).gridTemplateColumns;
  if (computed && computed !== 'none') {
    const cols = computed.trim().split(/\s+/).filter(Boolean).length;
    if (cols > 0) return cols;
  }
  return Math.max(1, Math.floor(container.clientWidth / 72));
}

/**
 * Single reusable sticker grid shared across Search Results, Recent Stickers,
 * and Pack Stickers, with fixed aspect-ratio shimmer, graceful error fallback,
 * hover / long-press preview, and WAI-ARIA roving tabindex navigation.
 */
export const StickerGrid = React.memo(function StickerGrid({
  stickers,
  keyPrefix,
  resetKey,
  activeLang,
  ariaLabel,
  loadErrorLabel,
  gridClassName,
  disabled,
  onPickSticker,
  onPreviewStart,
  onPreviewEnd,
  onPreserveFocusMouseDown,
  onPreserveFocusPointerDown,
  firstButtonRef,
}: StickerGridProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveIndex(0);
  }, [resetKey]);

  const safeActiveIndex =
    stickers.length > 0 ? Math.min(activeIndex, stickers.length - 1) : 0;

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
    const cols = measureStickerColumns(gridRef.current);
    const nextIdx = computeGridNextIndex(idx, e.key, stickers.length, cols);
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
      data-chat-sticker-grid={keyPrefix}
      onMouseDown={onPreserveFocusMouseDown}
      className={`touch-pan-y ${gridClassName}`}
    >
      {stickers.map((sticker, idx) => {
        const label = getLocalizedStickerLabel(sticker, activeLang);
        const isActive = idx === safeActiveIndex;
        return (
          <StickerCell
            key={`${keyPrefix}-${sticker.packId}:${sticker.id}`}
            sticker={sticker}
            label={label}
            loadErrorLabel={loadErrorLabel}
            disabled={disabled}
            isActive={isActive}
            buttonRef={(el) => {
              buttonRefs.current[idx] = el;
              if (firstButtonRef && idx === 0) {
                firstButtonRef.current = el;
              }
            }}
            onFocusCell={() => setActiveIndex(idx)}
            onKeyDown={(e) => handleCellKeyDown(e, idx)}
            onPickSticker={onPickSticker}
            onPreviewStart={onPreviewStart}
            onPreviewEnd={onPreviewEnd}
            onPreserveFocusMouseDown={onPreserveFocusMouseDown}
            onPreserveFocusPointerDown={onPreserveFocusPointerDown}
          />
        );
      })}
    </div>
  );
});

export default StickerGrid;
