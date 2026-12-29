'use client';

import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { shouldGuardCompositionEnter } from '@/components/chat/composer/composerFsm';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface UseImeCompositionGuardOptions {
  /**
   * When true, listens to document-level compositionstart/compositionend events
   * in capture phase so hooks whose host input only forwards `onKeyDown` still
   * receive full Safari/WebKit Vietnamese & Japanese IME Enter protection.
   */
  trackDocumentComposition?: boolean;
}

export function useImeCompositionGuard(
  opts?: UseImeCompositionGuardOptions,
) {
  const isComposingRef = useRef(false);
  const lastCompositionEndMsRef = useRef(0);
  const trackDoc = Boolean(opts?.trackDocumentComposition);

  const onCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const onCompositionEnd = useCallback(() => {
    isComposingRef.current = false;
    lastCompositionEndMsRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (!trackDoc || typeof document === 'undefined') return;
    const handleDocStart = () => {
      isComposingRef.current = true;
    };
    const handleDocEnd = () => {
      isComposingRef.current = false;
      lastCompositionEndMsRef.current = Date.now();
    };
    document.addEventListener('compositionstart', handleDocStart, true);
    document.addEventListener('compositionend', handleDocEnd, true);
    return () => {
      document.removeEventListener('compositionstart', handleDocStart, true);
      document.removeEventListener('compositionend', handleDocEnd, true);
    };
  }, [trackDoc]);

  const isImeEnterGuarded = useCallback(
    (e: React.KeyboardEvent<HTMLElement>): boolean => {
      return shouldGuardCompositionEnter({
        isComposing: isComposingRef.current,
        lastCompositionEndMs: lastCompositionEndMsRef.current,
        nativeIsComposing: Boolean(e.nativeEvent.isComposing),
        keyCode: (e.nativeEvent as KeyboardEvent).keyCode,
        nowMs: Date.now(),
      });
    },
    [],
  );

  return {
    isComposingRef,
    onCompositionStart,
    onCompositionEnd,
    isImeEnterGuarded,
  };
}

/**
 * Synchronous pre-paint multiline auto-grow for comment & composer textareas.
 * Automatically re-measures on value change AND container width resize.
 */
export function useAutoGrowTextarea(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxHeightPx = 180,
): void {
  const syncHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (!el.value) {
      el.style.height = '';
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxHeightPx)}px`;
  }, [maxHeightPx, ref]);

  useIsomorphicLayoutEffect(() => {
    syncHeight();
  }, [value, syncHeight]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0 && Math.abs(nextWidth - lastWidth) >= 1) {
        lastWidth = nextWidth;
        syncHeight();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, syncHeight]);
}
