'use client';

import type React from 'react';
import { useEffect, useState } from 'react';

import { useChatKeyboardHeight } from '@/hooks/useChatKeyboardScroll';

export interface UseComposerViewportParams {
  conversationId: string | null;
  compact: boolean;
  isDesktop: boolean;
  draft: string;
  composerRef: React.RefObject<HTMLTextAreaElement>;
}

export interface UseComposerViewportResult {
  shouldSuppressSoftKeyboard: boolean;
  trayHeight: number;
}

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
    return Math.min(
      trayHeight,
      Math.max(156, Math.floor(mobileViewportHeight * 0.44)),
    );
  }
  return trayHeight;
}

export function useComposerViewport({
  conversationId,
  compact,
  isDesktop,
  draft,
  composerRef,
}: UseComposerViewportParams): UseComposerViewportResult {
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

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

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    if (!draft) {
      el.style.height = '';
      return;
    }
    const maxPx = compact ? 96 : 128;
    const rafId = window.requestAnimationFrame(() => {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
      if (
        typeof document !== 'undefined' &&
        document.activeElement === el &&
        el.selectionStart === el.value.length &&
        el.selectionEnd === el.value.length
      ) {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [composerRef, draft, conversationId, compact]);

  return {
    shouldSuppressSoftKeyboard: !isDesktop || isCoarsePointer,
    trayHeight,
  };
}
