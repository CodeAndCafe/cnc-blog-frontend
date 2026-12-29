'use client';

import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import {
  type IComposerSelectionRange,
  applyTextareaCaret,
  resolveActiveSelectionRange,
} from '@/components/chat/chatComposerHelpers';
import type { IPendingCaretRequest } from '@/components/chat/composer/types';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface UseComposerCaretParams {
  conversationId: string | null;
  draft: string;
  isEmojiTrayOpen: boolean;
  composerRef: React.RefObject<HTMLTextAreaElement>;
  draftsRef: React.MutableRefObject<Record<string, string>>;
}

export interface IResolvedComposerSelection {
  el: HTMLTextAreaElement | null;
  currentText: string;
  isElFocused: boolean;
  targetRange: IComposerSelectionRange;
}

export interface UseComposerCaretResult {
  selectionRangeRef: React.MutableRefObject<IComposerSelectionRange | null>;
  pendingCaretRef: React.MutableRefObject<IPendingCaretRequest | null>;
  pendingTrayDismissOnTapRef: React.MutableRefObject<boolean>;
  preserveCaretAfterTrayDismissRef: React.MutableRefObject<boolean>;
  dismissCaretRangeRef: React.MutableRefObject<IComposerSelectionRange | null>;
  cancelCaretRaf: () => void;
  scheduleCaretRaf: (fn: () => void) => void;
  clearPendingTrayDismiss: () => void;
  resolveCurrentSelection: (
    targetConvId: string | null,
  ) => IResolvedComposerSelection;
  syncSelectionRange: () => void;
}

export function useComposerCaret({
  conversationId,
  draft,
  isEmojiTrayOpen,
  composerRef,
  draftsRef,
}: UseComposerCaretParams): UseComposerCaretResult {
  const selectionRangeRef = useRef<IComposerSelectionRange | null>(null);
  const pendingCaretRef = useRef<IPendingCaretRequest | null>(null);
  const caretRafIdRef = useRef<number | null>(null);
  const pendingTrayDismissOnTapRef = useRef(false);
  const preserveCaretAfterTrayDismissRef = useRef(false);
  const dismissCaretRangeRef = useRef<IComposerSelectionRange | null>(null);

  const cancelCaretRaf = useCallback(() => {
    if (caretRafIdRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(caretRafIdRef.current);
    }
    caretRafIdRef.current = null;
  }, []);

  const scheduleCaretRaf = useCallback(
    (fn: () => void) => {
      if (typeof window === 'undefined') return;
      cancelCaretRaf();
      caretRafIdRef.current = window.requestAnimationFrame(() => {
        caretRafIdRef.current = null;
        fn();
      });
    },
    [cancelCaretRaf],
  );

  const clearPendingTrayDismiss = useCallback(() => {
    pendingTrayDismissOnTapRef.current = false;
    preserveCaretAfterTrayDismissRef.current = false;
    dismissCaretRangeRef.current = null;
  }, []);

  const resolveCurrentSelection = useCallback(
    (targetConvId: string | null): IResolvedComposerSelection => {
      const el = composerRef.current;
      const currentText = targetConvId
        ? (draftsRef.current[targetConvId] ?? '')
        : '';
      const isElFocused =
        typeof document !== 'undefined' &&
        el !== null &&
        document.activeElement === el;
      const targetRange = resolveActiveSelectionRange(
        el,
        isElFocused,
        currentText,
        selectionRangeRef.current,
      );
      return { el, currentText, isElFocused, targetRange };
    },
    [composerRef, draftsRef],
  );

  useIsomorphicLayoutEffect(() => {
    const pending = pendingCaretRef.current;
    if (!pending || pending.conversationId !== conversationId) return;
    const el = composerRef.current;
    if (!el) return;
    pendingCaretRef.current = null;

    applyTextareaCaret(el, pending.start, pending.end, {
      focus: pending.focus,
      scrollToEnd: pending.scrollToEnd,
      inputMode: pending.inputMode,
    });
  }, [composerRef, draft, conversationId, isEmojiTrayOpen]);

  const syncSelectionRange = useCallback(() => {
    if (preserveCaretAfterTrayDismissRef.current) return;
    const el = composerRef.current;
    if (!el) return;
    const start =
      typeof el.selectionStart === 'number'
        ? el.selectionStart
        : el.value.length;
    const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
    selectionRangeRef.current = { start, end };
  }, [composerRef]);

  return {
    selectionRangeRef,
    pendingCaretRef,
    pendingTrayDismissOnTapRef,
    preserveCaretAfterTrayDismissRef,
    dismissCaretRangeRef,
    cancelCaretRaf,
    scheduleCaretRaf,
    clearPendingTrayDismiss,
    resolveCurrentSelection,
    syncSelectionRange,
  };
}
