'use client';

import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useChatKeyboardHeight } from '@/hooks/useChatKeyboardScroll';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface UseComposerViewportParams {
  conversationId: string | null;
  compact: boolean;
  isDesktop: boolean;
  draft: string;
  isLeftActionsExpanded: boolean;
  isComposing: boolean;
  composerRef: React.RefObject<HTMLTextAreaElement | null>;
}

export interface UseComposerViewportResult {
  isCoarsePointer: boolean;
  shouldSuppressSoftKeyboard: boolean;
  trayHeight: number;
}

const MIN_COMPOSER_BAR_RESERVE_PX = 76;
const MIN_SEARCH_TRAY_HEIGHT_PX = 216;
const SINGLE_LINE_TEXTAREA_HEIGHT_PX = 44;

/**
 * Computes effective tray height while guaranteeing that inline mobile search
 * never crushes the scrollable emoji/sticker result grid below >= 140px.
 */
export function computeEffectiveTrayHeight({
  isKeyboardOverlay,
  isTraySearchFocused,
  mobileViewportHeight,
  trayHeight,
}: {
  isKeyboardOverlay: boolean;
  isTraySearchFocused: boolean;
  mobileViewportHeight: number | null;
  trayHeight: number;
}): number {
  if (isKeyboardOverlay && isTraySearchFocused && mobileViewportHeight) {
    const maxSafeHeight = Math.max(
      196,
      mobileViewportHeight - MIN_COMPOSER_BAR_RESERVE_PX,
    );
    const desiredSearchHeight = Math.max(
      MIN_SEARCH_TRAY_HEIGHT_PX,
      Math.floor(mobileViewportHeight * 0.58),
    );
    return Math.min(maxSafeHeight, Math.max(trayHeight, desiredSearchHeight));
  }
  return trayHeight;
}

function countNewlines(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) count += 1;
  }
  return count;
}

function keepCaretLineVisible(
  el: HTMLTextAreaElement,
  knownScrollHeight?: number,
): void {
  if (typeof document === 'undefined' || document.activeElement !== el) return;
  const scrollHeight = knownScrollHeight ?? el.scrollHeight;
  const clientHeight = el.clientHeight;
  if (scrollHeight <= clientHeight) return;

  const selEnd =
    typeof el.selectionEnd === 'number' ? el.selectionEnd : el.value.length;
  if (selEnd >= el.value.length) {
    el.scrollTop = scrollHeight;
    return;
  }

  const beforeCaret = el.value.slice(0, selEnd);
  const totalLines = Math.max(1, el.value.split('\n').length);
  const caretLineIndex = beforeCaret.split('\n').length - 1;
  const approxLineHeight = scrollHeight / totalLines;
  const approxCaretTop = caretLineIndex * approxLineHeight;
  const approxCaretBottom = approxCaretTop + approxLineHeight;

  if (approxCaretTop < el.scrollTop) {
    el.scrollTop = Math.max(0, Math.floor(approxCaretTop));
  } else if (approxCaretBottom > el.scrollTop + clientHeight) {
    el.scrollTop = Math.min(
      scrollHeight - clientHeight,
      Math.ceil(approxCaretBottom - clientHeight),
    );
  }
}

export function useComposerViewport({
  conversationId,
  compact,
  isDesktop,
  draft,
  isLeftActionsExpanded,
  isComposing,
  composerRef,
}: UseComposerViewportParams): UseComposerViewportResult {
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

  const lastAppliedHeightRef = useRef<number>(0);
  const lastTextLengthRef = useRef<number>(0);
  const lastNewlineCountRef = useRef<number>(0);

  const { trayHeight } = useChatKeyboardHeight({
    isMobile: !isDesktop,
    desktopHeight: compact ? 264 : 300,
    mobileMaxHeight: compact ? 340 : 420,
    active: Boolean(conversationId),
  });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(pointer: coarse) and (hover: none)');
    const syncPointer = () => {
      setIsCoarsePointer(mq.matches);
    };
    syncPointer();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncPointer);
      return () => mq.removeEventListener('change', syncPointer);
    }
    mq.addListener(syncPointer);
    return () => mq.removeListener(syncPointer);
  }, []);

  // Avoid `height = 'auto'` + forced synchronous reflow on every single keystroke:
  // when typing forward on an already-sized textarea whose scrollHeight has not grown,
  // zero style mutations are written (keeping per-keystroke layout cost near 0ms).
  const syncTextareaHeight = useCallback(
    (forceRemeasure = false) => {
      const el = composerRef.current;
      if (!el) return;
      const value = el.value;
      if (!value) {
        if (lastAppliedHeightRef.current !== 0 || el.style.height !== '') {
          el.style.height = '';
          lastAppliedHeightRef.current = 0;
        }
        lastTextLengthRef.current = 0;
        lastNewlineCountRef.current = 0;
        return;
      }

      const maxPx = compact ? 96 : 128;
      const nextLen = value.length;
      const nextNewlines = countNewlines(value);
      const prevHeight = lastAppliedHeightRef.current;
      const didShrink =
        nextLen < lastTextLengthRef.current ||
        nextNewlines < lastNewlineCountRef.current;

      lastTextLengthRef.current = nextLen;
      lastNewlineCountRef.current = nextNewlines;

      if (!forceRemeasure && !didShrink) {
        const currentScrollHeight = el.scrollHeight;
        const baselineHeight =
          prevHeight > 0 ? prevHeight : SINGLE_LINE_TEXTAREA_HEIGHT_PX;
        if (currentScrollHeight <= baselineHeight) {
          if (prevHeight === 0) {
            lastAppliedHeightRef.current = baselineHeight;
          }
          keepCaretLineVisible(el, currentScrollHeight);
          return;
        }
        const grownHeight = Math.min(currentScrollHeight, maxPx);
        if (grownHeight !== prevHeight) {
          el.style.height = `${grownHeight}px`;
          lastAppliedHeightRef.current = grownHeight;
        }
        keepCaretLineVisible(el, currentScrollHeight);
        return;
      }

      if (
        !forceRemeasure &&
        didShrink &&
        prevHeight <= SINGLE_LINE_TEXTAREA_HEIGHT_PX
      ) {
        keepCaretLineVisible(el);
        return;
      }

      el.style.height = 'auto';
      const measuredScrollHeight = el.scrollHeight;
      const nextHeight = Math.min(measuredScrollHeight, maxPx);
      el.style.height = `${nextHeight}px`;
      lastAppliedHeightRef.current = nextHeight;
      keepCaretLineVisible(el, measuredScrollHeight);
    },
    [compact, composerRef],
  );

  // Synchronous pre-paint auto-grow with zero rAF flicker; guarded safely when
  // draft is unchanged during active IME composition.
  useIsomorphicLayoutEffect(() => {
    if (
      isComposing &&
      composerRef.current &&
      composerRef.current.value === draft
    ) {
      return;
    }
    syncTextareaHeight(false);
  }, [
    composerRef,
    draft,
    conversationId,
    compact,
    isLeftActionsExpanded,
    isComposing,
    syncTextareaHeight,
  ]);

  // Re-measure whenever the textarea width changes (left-actions toggle or viewport resize)
  useEffect(() => {
    const el = composerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0 && Math.abs(nextWidth - lastWidth) >= 1) {
        lastWidth = nextWidth;
        syncTextareaHeight(true);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [composerRef, conversationId, syncTextareaHeight]);

  return {
    isCoarsePointer,
    shouldSuppressSoftKeyboard: !isDesktop || isCoarsePointer,
    trayHeight,
  };
}
