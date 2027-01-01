'use client';

import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import {
  applyTextareaCaret,
  type IComposerSelectionRange,
  resolveActiveSelectionRange,
} from '@/components/chat/chatComposerHelpers';
import type { ComposerDomAction } from '@/components/chat/composer/composerFsm';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface UseComposerCaretParams {
  conversationId: string | null;
  draft: string;
  composerRef: React.RefObject<HTMLTextAreaElement | null>;
  draftRef: React.MutableRefObject<string>;
  domAction: ComposerDomAction;
  domActionSeq: number;
  onSyncSelection?: (range: IComposerSelectionRange) => void;
}

export interface IResolvedComposerSelection {
  el: HTMLTextAreaElement | null;
  currentText: string;
  isElFocused: boolean;
  targetRange: IComposerSelectionRange;
}

export interface UseComposerCaretResult {
  selectionRangeRef: React.MutableRefObject<IComposerSelectionRange | null>;
  resolveCurrentSelection: () => IResolvedComposerSelection;
  syncSelectionRange: () => void;
}

/**
 * Executes deterministic DOM focus/caret/inputMode effects emitted by
 * `composerFsm.ts` synchronously inside `useLayoutEffect` with zero rAF loops
 * and zero stale-caret overwrite refs.
 */
export function useComposerCaret({
  conversationId,
  draft,
  composerRef,
  draftRef,
  domAction,
  domActionSeq,
  onSyncSelection,
}: UseComposerCaretParams): UseComposerCaretResult {
  const selectionRangeRef = useRef<IComposerSelectionRange | null>(null);
  const lastExecutedSeqRef = useRef<number>(0);

  const resolveCurrentSelection = useCallback((): IResolvedComposerSelection => {
    const el = composerRef.current;
    const currentText = draftRef.current;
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
  }, [composerRef, draftRef]);

  useIsomorphicLayoutEffect(() => {
    if (domActionSeq <= lastExecutedSeqRef.current) return;
    lastExecutedSeqRef.current = domActionSeq;

    const el = composerRef.current;
    if (!el) return;

    if (domAction.type === 'apply_caret') {
      const clamped = applyTextareaCaret(el, domAction.start, domAction.end, {
        focus: domAction.focus,
        scrollToEnd: domAction.scrollToEnd,
        inputMode: domAction.inputMode,
      });
      selectionRangeRef.current = clamped;
      return;
    }

    if (domAction.type === 'blur_composer') {
      el.removeAttribute('inputmode');
      if (typeof document !== 'undefined') {
        if (document.activeElement === el) {
          el.blur();
        } else if (
          document.activeElement instanceof HTMLElement &&
          document.activeElement.closest('[data-chat-emoji-tray="inline"]')
        ) {
          document.activeElement.blur();
        }
      }
      return;
    }

    if (domAction.type === 'focus_composer_native') {
      el.removeAttribute('inputmode');
      if (typeof document !== 'undefined' && document.activeElement !== el) {
        try {
          el.focus({ preventScroll: true });
        } catch {
          el.focus();
        }
      }
    }
  }, [composerRef, conversationId, domAction, domActionSeq, draft]);

  const syncSelectionRange = useCallback(() => {
    const el = composerRef.current;
    if (!el) return;
    const start =
      typeof el.selectionStart === 'number'
        ? el.selectionStart
        : el.value.length;
    const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
    const range = { start, end };
    selectionRangeRef.current = range;
    onSyncSelection?.(range);
  }, [composerRef, onSyncSelection]);

  return {
    selectionRangeRef,
    resolveCurrentSelection,
    syncSelectionRange,
  };
}
