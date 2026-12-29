'use client';

import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type IComposerSelectionRange,
  applyTextareaCaret,
  insertTextAtSelection,
  resolveComposerInputMode,
  shouldExpandLeftActionsOnBlur,
} from '@/components/chat/chatComposerHelpers';
import { useComposerCaret } from '@/components/chat/composer/useComposerCaret';

export interface UseComposerEmojiTrayParams {
  conversationId: string | null;
  draft: string;
  isSending: boolean;
  isKeyboardOverlay: boolean;
  shouldSuppressSoftKeyboard: boolean;
  composerRef: React.RefObject<HTMLTextAreaElement>;
  draftsRef: React.MutableRefObject<Record<string, string>>;
  setDraftsByConversation: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
  onFocus: () => void;
  onTrayOpen: () => void;
  onTrayOpenChange?: (open: boolean) => void;
}

export interface UseComposerEmojiTrayResult {
  isEmojiTrayOpen: boolean;
  isEmojiTrayOpenRef: React.MutableRefObject<boolean>;
  isTraySearchFocused: boolean;
  setIsTraySearchFocused: React.Dispatch<React.SetStateAction<boolean>>;
  isLeftActionsExpanded: boolean;
  setIsLeftActionsExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  composerInputMode: 'none' | undefined;
  selectionRangeRef: React.MutableRefObject<IComposerSelectionRange | null>;
  syncSelectionRange: () => void;
  handleDraftChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  handleCloseEmojiTray: (options?: { restoreFocus?: boolean }) => void;
  handleCloseEmojiTrayFromTray: () => void;
  handleToggleEmojiTray: () => void;
  handleTextareaDirectInteract: () => void;
  handleTextareaDirectCancel: () => void;
  handleTextareaClick: () => void;
  handleTextareaFocus: () => void;
  handleTextareaBlur: () => void;
  handleInsertEmoji: (emoji: string) => void;
}

export function useComposerEmojiTray({
  conversationId,
  draft,
  isSending,
  isKeyboardOverlay,
  shouldSuppressSoftKeyboard,
  composerRef,
  draftsRef,
  setDraftsByConversation,
  onFocus,
  onTrayOpen,
  onTrayOpenChange,
}: UseComposerEmojiTrayParams): UseComposerEmojiTrayResult {
  const [isEmojiTrayOpen, setIsEmojiTrayOpen] = useState(false);
  const [isTraySearchFocused, setIsTraySearchFocused] = useState(false);
  const [isLeftActionsExpanded, setIsLeftActionsExpanded] = useState(true);
  const isEmojiTrayOpenRef = useRef(false);

  const {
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
  } = useComposerCaret({
    conversationId,
    draft,
    isEmojiTrayOpen,
    composerRef,
    draftsRef,
  });

  const composerInputMode = resolveComposerInputMode(
    isEmojiTrayOpen,
    shouldSuppressSoftKeyboard,
  );

  useEffect(() => {
    cancelCaretRaf();
    pendingCaretRef.current = null;
    clearPendingTrayDismiss();
    isEmojiTrayOpenRef.current = false;
    composerRef.current?.removeAttribute('inputmode');
    setIsEmojiTrayOpen(false);
    setIsTraySearchFocused(false);
    selectionRangeRef.current = null;
    const nextDraft = conversationId
      ? (draftsRef.current[conversationId] || '').trim()
      : '';
    setIsLeftActionsExpanded(!nextDraft);
    onTrayOpenChange?.(false);
  }, [
    cancelCaretRaf,
    clearPendingTrayDismiss,
    composerRef,
    conversationId,
    draftsRef,
    onTrayOpenChange,
    pendingCaretRef,
    selectionRangeRef,
  ]);

  useEffect(() => {
    onTrayOpenChange?.(isEmojiTrayOpen);
  }, [isEmojiTrayOpen, onTrayOpenChange]);

  useEffect(() => {
    return () => {
      cancelCaretRaf();
      onTrayOpenChange?.(false);
    };
  }, [cancelCaretRaf, onTrayOpenChange]);

  const handleDraftChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (!conversationId) return;
      clearPendingTrayDismiss();
      const nextVal = e.target.value;
      draftsRef.current = {
        ...draftsRef.current,
        [conversationId]: nextVal,
      };
      selectionRangeRef.current = {
        start: e.target.selectionStart ?? nextVal.length,
        end: e.target.selectionEnd ?? nextVal.length,
      };
      if (isLeftActionsExpanded) {
        setIsLeftActionsExpanded(false);
      }
      setDraftsByConversation((prev) => ({
        ...prev,
        [conversationId]: nextVal,
      }));
    },
    [
      clearPendingTrayDismiss,
      conversationId,
      draftsRef,
      isLeftActionsExpanded,
      selectionRangeRef,
      setDraftsByConversation,
    ],
  );

  const handleCloseEmojiTray = useCallback(
    (options?: { restoreFocus?: boolean }) => {
      const { el, currentText, targetRange } =
        resolveCurrentSelection(conversationId);
      selectionRangeRef.current = targetRange;

      cancelCaretRaf();
      clearPendingTrayDismiss();
      isEmojiTrayOpenRef.current = false;
      el?.removeAttribute('inputmode');

      const shouldRestoreFocus =
        options?.restoreFocus ?? !shouldSuppressSoftKeyboard;

      if (shouldRestoreFocus && conversationId) {
        pendingCaretRef.current = {
          conversationId,
          start: targetRange.start,
          end: targetRange.end,
          focus: true,
          scrollToEnd: targetRange.end >= currentText.length,
          inputMode: null,
        };
      } else {
        pendingCaretRef.current = null;
      }

      setIsEmojiTrayOpen(false);
      setIsTraySearchFocused(false);

      if (!shouldRestoreFocus) {
        if (
          el &&
          typeof document !== 'undefined' &&
          document.activeElement === el
        ) {
          el.blur();
        } else if (
          typeof document !== 'undefined' &&
          document.activeElement instanceof HTMLElement &&
          document.activeElement.closest('[data-chat-emoji-tray="inline"]')
        ) {
          document.activeElement.blur();
        }
        if (shouldExpandLeftActionsOnBlur(currentText, false)) {
          setIsLeftActionsExpanded(true);
        }
      }
    },
    [
      cancelCaretRaf,
      clearPendingTrayDismiss,
      conversationId,
      pendingCaretRef,
      resolveCurrentSelection,
      selectionRangeRef,
      shouldSuppressSoftKeyboard,
    ],
  );

  const handleCloseEmojiTrayFromTray = useCallback(() => {
    handleCloseEmojiTray({ restoreFocus: !shouldSuppressSoftKeyboard });
  }, [handleCloseEmojiTray, shouldSuppressSoftKeyboard]);

  const handleToggleEmojiTray = useCallback(() => {
    if (!conversationId || isSending) return;
    if (isEmojiTrayOpenRef.current) {
      handleCloseEmojiTray({ restoreFocus: !shouldSuppressSoftKeyboard });
      return;
    }

    const { el, currentText, isElFocused, targetRange } =
      resolveCurrentSelection(conversationId);
    selectionRangeRef.current = targetRange;

    cancelCaretRaf();
    clearPendingTrayDismiss();
    isEmojiTrayOpenRef.current = true;
    setIsLeftActionsExpanded(false);

    if (shouldSuppressSoftKeyboard) {
      if (el) {
        el.setAttribute('inputmode', 'none');
        if (isKeyboardOverlay || isElFocused) {
          el.blur();
        }
      }
      setIsEmojiTrayOpen(true);
      onTrayOpen();

      scheduleCaretRaf(() => {
        if (!isEmojiTrayOpenRef.current) return;
        const inputEl = composerRef.current;
        if (!inputEl) return;
        applyTextareaCaret(inputEl, targetRange.start, targetRange.end, {
          focus: true,
          scrollToEnd: targetRange.end >= inputEl.value.length,
          inputMode: 'none',
        });
      });
      return;
    }

    setIsEmojiTrayOpen(true);
    onTrayOpen();
    if (el) {
      applyTextareaCaret(el, targetRange.start, targetRange.end, {
        focus: true,
        scrollToEnd: targetRange.end >= currentText.length,
        inputMode: null,
      });
    }
  }, [
    cancelCaretRaf,
    clearPendingTrayDismiss,
    composerRef,
    conversationId,
    handleCloseEmojiTray,
    isKeyboardOverlay,
    isSending,
    onTrayOpen,
    resolveCurrentSelection,
    scheduleCaretRaf,
    selectionRangeRef,
    shouldSuppressSoftKeyboard,
  ]);

  const handleTextareaDirectInteract = useCallback(() => {
    if (!shouldSuppressSoftKeyboard || !isEmojiTrayOpenRef.current) return;
    if (pendingTrayDismissOnTapRef.current) return;
    const { el, targetRange } = resolveCurrentSelection(conversationId);

    cancelCaretRaf();
    // Remove inputmode synchronously on pointerdown/touchstart so the browser treats
    // this tap as a normal text tap and summons the OS soft keyboard, while deferring
    // the tray collapse until onClick so the composer does not shift down underneath
    // the user's finger before touchend/mousedown hits the textarea.
    pendingTrayDismissOnTapRef.current = true;
    preserveCaretAfterTrayDismissRef.current = true;
    dismissCaretRangeRef.current = targetRange;
    selectionRangeRef.current = targetRange;

    el?.removeAttribute('inputmode');
  }, [
    cancelCaretRaf,
    conversationId,
    dismissCaretRangeRef,
    pendingTrayDismissOnTapRef,
    preserveCaretAfterTrayDismissRef,
    resolveCurrentSelection,
    selectionRangeRef,
    shouldSuppressSoftKeyboard,
  ]);

  const handleTextareaDirectCancel = useCallback(() => {
    if (!pendingTrayDismissOnTapRef.current) return;
    clearPendingTrayDismiss();
    if (shouldSuppressSoftKeyboard && isEmojiTrayOpenRef.current) {
      composerRef.current?.setAttribute('inputmode', 'none');
    }
  }, [
    clearPendingTrayDismiss,
    composerRef,
    pendingTrayDismissOnTapRef,
    shouldSuppressSoftKeyboard,
  ]);

  const handleTextareaClick = useCallback(() => {
    if (pendingTrayDismissOnTapRef.current) {
      const target = dismissCaretRangeRef.current;
      pendingTrayDismissOnTapRef.current = false;
      isEmojiTrayOpenRef.current = false;
      const inputEl = composerRef.current;
      const currentText = conversationId
        ? (draftsRef.current[conversationId] ?? '')
        : '';
      const resolvedTarget = target ?? {
        start: currentText.length,
        end: currentText.length,
      };

      inputEl?.removeAttribute('inputmode');
      selectionRangeRef.current = resolvedTarget;

      if (conversationId) {
        pendingCaretRef.current = {
          conversationId,
          start: resolvedTarget.start,
          end: resolvedTarget.end,
          focus: true,
          scrollToEnd: resolvedTarget.end >= currentText.length,
          inputMode: null,
        };
      }

      setIsEmojiTrayOpen(false);
      setIsTraySearchFocused(false);
      setIsLeftActionsExpanded(false);
      onFocus();

      if (inputEl) {
        applyTextareaCaret(inputEl, resolvedTarget.start, resolvedTarget.end, {
          focus: true,
          scrollToEnd: resolvedTarget.end >= inputEl.value.length,
          inputMode: null,
        });
      }

      scheduleCaretRaf(() => {
        preserveCaretAfterTrayDismissRef.current = false;
        dismissCaretRangeRef.current = null;
        const elAfterLayout = composerRef.current;
        if (!elAfterLayout) return;
        applyTextareaCaret(
          elAfterLayout,
          resolvedTarget.start,
          resolvedTarget.end,
          {
            focus: true,
            scrollToEnd: resolvedTarget.end >= elAfterLayout.value.length,
            inputMode: null,
          },
        );
        selectionRangeRef.current = resolvedTarget;
      });
      return;
    }

    if (preserveCaretAfterTrayDismissRef.current) {
      const target = dismissCaretRangeRef.current;
      preserveCaretAfterTrayDismissRef.current = false;
      dismissCaretRangeRef.current = null;
      const inputEl = composerRef.current;
      if (inputEl && target) {
        applyTextareaCaret(inputEl, target.start, target.end, {
          focus: true,
          scrollToEnd: target.end >= inputEl.value.length,
          inputMode: null,
        });
        selectionRangeRef.current = target;
      }
      return;
    }
    syncSelectionRange();
  }, [
    composerRef,
    conversationId,
    dismissCaretRangeRef,
    draftsRef,
    onFocus,
    pendingCaretRef,
    pendingTrayDismissOnTapRef,
    preserveCaretAfterTrayDismissRef,
    scheduleCaretRaf,
    selectionRangeRef,
    syncSelectionRange,
  ]);

  const handleTextareaFocus = useCallback(() => {
    setIsLeftActionsExpanded(false);
    onFocus();
  }, [onFocus]);

  const handleTextareaBlur = useCallback(() => {
    if (!preserveCaretAfterTrayDismissRef.current) {
      syncSelectionRange();
    }
    const currentDraft = conversationId
      ? draftsRef.current[conversationId] || ''
      : '';
    if (
      shouldExpandLeftActionsOnBlur(currentDraft, isEmojiTrayOpenRef.current)
    ) {
      setIsLeftActionsExpanded(true);
    }
  }, [
    conversationId,
    draftsRef,
    preserveCaretAfterTrayDismissRef,
    syncSelectionRange,
  ]);

  const handleInsertEmoji = useCallback(
    (emoji: string) => {
      const targetConvId = conversationId;
      if (!targetConvId || !emoji) return;
      const { currentText, targetRange } =
        resolveCurrentSelection(targetConvId);
      const { nextText, nextCaret } = insertTextAtSelection(
        currentText,
        emoji,
        targetRange,
      );

      cancelCaretRaf();
      clearPendingTrayDismiss();
      draftsRef.current = {
        ...draftsRef.current,
        [targetConvId]: nextText,
      };
      selectionRangeRef.current = { start: nextCaret, end: nextCaret };
      pendingCaretRef.current = {
        conversationId: targetConvId,
        start: nextCaret,
        end: nextCaret,
        focus: true,
        scrollToEnd: nextCaret >= nextText.length,
        inputMode:
          shouldSuppressSoftKeyboard && isEmojiTrayOpenRef.current
            ? 'none'
            : null,
      };

      if (isLeftActionsExpanded) {
        setIsLeftActionsExpanded(false);
      }

      setDraftsByConversation((prev) => ({
        ...prev,
        [targetConvId]: nextText,
      }));
    },
    [
      cancelCaretRaf,
      clearPendingTrayDismiss,
      conversationId,
      draftsRef,
      isLeftActionsExpanded,
      pendingCaretRef,
      resolveCurrentSelection,
      selectionRangeRef,
      setDraftsByConversation,
      shouldSuppressSoftKeyboard,
    ],
  );

  return {
    isEmojiTrayOpen,
    isEmojiTrayOpenRef,
    isTraySearchFocused,
    setIsTraySearchFocused,
    isLeftActionsExpanded,
    setIsLeftActionsExpanded,
    composerInputMode,
    selectionRangeRef,
    syncSelectionRange,
    handleDraftChange,
    handleCloseEmojiTray,
    handleCloseEmojiTrayFromTray,
    handleToggleEmojiTray,
    handleTextareaDirectInteract,
    handleTextareaDirectCancel,
    handleTextareaClick,
    handleTextareaFocus,
    handleTextareaBlur,
    handleInsertEmoji,
  };
}
