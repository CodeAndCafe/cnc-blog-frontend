'use client';

import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  deleteGraphemeBeforeSelection,
  type IComposerSelectionRange,
  insertTextAtSelection,
} from '@/components/chat/chatComposerHelpers';
import {
  type ComposerFsmEvent,
  type ComposerTrayTab,
  type ComposerUiMode,
  computeComposerInputMode,
  createInitialComposerFsmState,
  type IComposerFsmState,
  isTrayOpenMode,
  isTraySearchMode,
  shouldGuardCompositionEnter,
  transitionComposerFsm,
} from '@/components/chat/composer/composerFsm';
import { setConversationDraftText } from '@/components/chat/composer/draftStore';
import { useComposerCaret } from '@/components/chat/composer/useComposerCaret';

export interface UseComposerEmojiTrayParams {
  conversationId: string | null;
  draft: string;
  hasAttachments: boolean;
  isKeyboardOverlay: boolean;
  shouldSuppressSoftKeyboard: boolean;
  composerRef: React.RefObject<HTMLTextAreaElement | null>;
  draftRef: React.MutableRefObject<string>;
  onFocus: () => void;
  onTrayOpen: () => void;
  onTrayOpenChange?: (open: boolean) => void;
}

export interface UseComposerEmojiTrayResult {
  fsmMode: ComposerUiMode;
  activeTrayTab: ComposerTrayTab;
  isEmojiTrayOpen: boolean;
  isEmojiTrayOpenRef: React.MutableRefObject<boolean>;
  isTraySearchFocused: boolean;
  isLeftActionsExpanded: boolean;
  isComposing: boolean;
  composerInputMode: 'none' | undefined;
  selectionRangeRef: React.MutableRefObject<IComposerSelectionRange | null>;
  syncSelectionRange: () => void;
  setLeftActionsExpanded: (expanded: boolean) => void;
  handleDraftChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  handleCompositionStart: () => void;
  handleCompositionEnd: () => void;
  isCompositionEnterGuarded: (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => boolean;
  handleCloseEmojiTray: (options?: { restoreFocus?: boolean }) => void;
  handleCloseEmojiTrayFromTray: () => void;
  handleToggleEmojiTray: () => void;
  handleTrayTabChange: (tab: ComposerTrayTab) => void;
  handleTraySearchFocusChange: (focused: boolean) => void;
  handleTextareaDirectInteract: () => void;
  handleTextareaDirectCancel: () => void;
  handleTextareaClick: () => void;
  handleTextareaFocus: () => void;
  handleTextareaBlur: () => void;
  handleInsertEmoji: (emoji: string) => void;
  handleBackspace: () => void;
  handleQuoteSet: () => void;
  handlePasteMedia: () => void;
  handleSendCommitted: (hasRemainingAttachments: boolean) => void;
}

export function useComposerEmojiTray({
  conversationId,
  draft,
  hasAttachments,
  isKeyboardOverlay,
  shouldSuppressSoftKeyboard,
  composerRef,
  draftRef,
  onFocus,
  onTrayOpen,
  onTrayOpenChange,
}: UseComposerEmojiTrayParams): UseComposerEmojiTrayResult {
  const [fsmState, setFsmState] = useState<IComposerFsmState>(() =>
    createInitialComposerFsmState({
      suppressSoftKeyboard: shouldSuppressSoftKeyboard,
      hasDraftOrAttachments: draft.trim().length > 0 || hasAttachments,
    }),
  );
  const [domActionSeq, setDomActionSeq] = useState(0);

  const fsmRef = useRef<IComposerFsmState>(fsmState);
  fsmRef.current = fsmState;
  const isEmojiTrayOpenRef = useRef<boolean>(isTrayOpenMode(fsmState.mode));
  isEmojiTrayOpenRef.current = isTrayOpenMode(fsmState.mode);
  const tapDismissActiveRef = useRef<boolean>(false);

  const dispatchFsm = useCallback((event: ComposerFsmEvent): IComposerFsmState => {
    const next = transitionComposerFsm(fsmRef.current, event);
    fsmRef.current = next;
    isEmojiTrayOpenRef.current = isTrayOpenMode(next.mode);
    setFsmState(next);
    if (next.domAction.type !== 'none') {
      setDomActionSeq((seq) => seq + 1);
    }
    return next;
  }, []);

  const handleSyncFromCaret = useCallback(
    (range: IComposerSelectionRange) => {
      dispatchFsm({ type: 'SYNC_SELECTION', selection: range });
    },
    [dispatchFsm],
  );

  const { selectionRangeRef, resolveCurrentSelection, syncSelectionRange } =
    useComposerCaret({
      conversationId,
      draft,
      composerRef,
      draftRef,
      domAction: fsmState.domAction,
      domActionSeq,
      onSyncSelection: handleSyncFromCaret,
    });

  const isEmojiTrayOpen = isTrayOpenMode(fsmState.mode);
  const isTraySearchFocused = isTraySearchMode(fsmState.mode);
  const composerInputMode = computeComposerInputMode(fsmState);

  useEffect(() => {
    dispatchFsm({
      type: 'SET_SUPPRESS_SOFT_KEYBOARD',
      suppressSoftKeyboard: shouldSuppressSoftKeyboard,
    });
  }, [dispatchFsm, shouldSuppressSoftKeyboard]);

  useEffect(() => {
    tapDismissActiveRef.current = false;
    composerRef.current?.removeAttribute('inputmode');
    const currentText = draftRef.current;
    selectionRangeRef.current = {
      start: currentText.length,
      end: currentText.length,
    };
    dispatchFsm({
      type: 'CONVERSATION_CHANGED',
      hasDraftOrAttachments: currentText.trim().length > 0 || hasAttachments,
      draftLength: currentText.length,
    });
    onTrayOpenChange?.(false);
    // Reset only when switching conversationId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    onTrayOpenChange?.(isEmojiTrayOpen);
  }, [isEmojiTrayOpen, onTrayOpenChange]);

  useEffect(() => {
    return () => {
      onTrayOpenChange?.(false);
    };
  }, [onTrayOpenChange]);

  // Desktop click-outside cleanly closes the inline tray without stealing scroll/events
  useEffect(() => {
    if (!isEmojiTrayOpen || shouldSuppressSoftKeyboard) return;
    const handleOutsidePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        target.closest('[data-chat-emoji-tray="inline"]') ||
        target.closest('[data-chat-composer-bar]') ||
        target.closest('[data-chat-floating-reaction-bar="true"]') ||
        target.closest('[role="dialog"]')
      ) {
        return;
      }
      const { currentText, targetRange } = resolveCurrentSelection();
      dispatchFsm({
        type: 'CLOSE_TRAY',
        currentText,
        selection: targetRange,
        restoreFocus: false,
      });
    };
    document.addEventListener('mousedown', handleOutsidePointerDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointerDown);
    };
  }, [
    dispatchFsm,
    isEmojiTrayOpen,
    resolveCurrentSelection,
    shouldSuppressSoftKeyboard,
  ]);

  const setLeftActionsExpanded = useCallback(
    (expanded: boolean) => {
      dispatchFsm({ type: 'SET_LEFT_ACTIONS_EXPANDED', expanded });
    },
    [dispatchFsm],
  );

  const handleDraftChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (!conversationId) return;
      tapDismissActiveRef.current = false;
      const nextVal = e.target.value;
      draftRef.current = nextVal;
      const range = {
        start: e.target.selectionStart ?? nextVal.length,
        end: e.target.selectionEnd ?? nextVal.length,
      };
      selectionRangeRef.current = range;
      setConversationDraftText(conversationId, nextVal);
      dispatchFsm({
        type: 'DRAFT_CHANGED',
        draft: nextVal,
        hasAttachments,
        selection: range,
      });
    },
    [conversationId, dispatchFsm, draftRef, hasAttachments, selectionRangeRef],
  );

  const handleCompositionStart = useCallback(() => {
    dispatchFsm({ type: 'COMPOSITION_START' });
  }, [dispatchFsm]);

  const handleCompositionEnd = useCallback(() => {
    dispatchFsm({ type: 'COMPOSITION_END', nowMs: Date.now() });
  }, [dispatchFsm]);

  const isCompositionEnterGuarded = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>): boolean => {
      return shouldGuardCompositionEnter({
        isComposing: fsmRef.current.isComposing,
        lastCompositionEndMs: fsmRef.current.lastCompositionEndMs,
        nativeIsComposing: Boolean(e.nativeEvent.isComposing),
        keyCode: (e.nativeEvent as KeyboardEvent).keyCode,
        nowMs: Date.now(),
      });
    },
    [],
  );

  const handleCloseEmojiTray = useCallback(
    (options?: { restoreFocus?: boolean }) => {
      tapDismissActiveRef.current = false;
      const { currentText, targetRange } = resolveCurrentSelection();
      selectionRangeRef.current = targetRange;
      dispatchFsm({
        type: 'CLOSE_TRAY',
        currentText,
        selection: targetRange,
        restoreFocus: options?.restoreFocus,
      });
    },
    [dispatchFsm, resolveCurrentSelection, selectionRangeRef],
  );

  const handleCloseEmojiTrayFromTray = useCallback(() => {
    handleCloseEmojiTray({ restoreFocus: !shouldSuppressSoftKeyboard });
  }, [handleCloseEmojiTray, shouldSuppressSoftKeyboard]);

  const handleToggleEmojiTray = useCallback(() => {
    if (!conversationId) return;
    tapDismissActiveRef.current = false;
    const { el, currentText, isElFocused, targetRange } =
      resolveCurrentSelection();
    selectionRangeRef.current = targetRange;
    const wasOpen = isTrayOpenMode(fsmRef.current.mode);

    if (!wasOpen && shouldSuppressSoftKeyboard && el) {
      el.setAttribute('inputmode', 'none');
      if (isKeyboardOverlay || isElFocused) {
        el.blur();
      }
    }

    const nextState = dispatchFsm({
      type: 'TOGGLE_TRAY',
      currentText,
      selection: targetRange,
    });

    if (!wasOpen && isTrayOpenMode(nextState.mode)) {
      onTrayOpen();
    }
  }, [
    conversationId,
    dispatchFsm,
    isKeyboardOverlay,
    onTrayOpen,
    resolveCurrentSelection,
    selectionRangeRef,
    shouldSuppressSoftKeyboard,
  ]);

  const handleTrayTabChange = useCallback(
    (tab: ComposerTrayTab) => {
      dispatchFsm({ type: 'TRAY_TAB_CHANGED', tab });
    },
    [dispatchFsm],
  );

  const handleTraySearchFocusChange = useCallback(
    (focused: boolean) => {
      dispatchFsm({ type: 'TRAY_SEARCH_FOCUS_CHANGED', focused });
    },
    [dispatchFsm],
  );

  const handleTextareaDirectInteract = useCallback(() => {
    if (!shouldSuppressSoftKeyboard || !isTrayOpenMode(fsmRef.current.mode)) {
      return;
    }
    // Remove inputmode synchronously on pointerdown/touchstart so the browser
    // treats this tap as a normal editable tap, summons the OS keyboard, AND
    // places the caret at the exact tapped coordinate (never overwriting it).
    tapDismissActiveRef.current = true;
    composerRef.current?.removeAttribute('inputmode');
  }, [composerRef, shouldSuppressSoftKeyboard]);

  const handleTextareaDirectCancel = useCallback(() => {
    if (!tapDismissActiveRef.current) return;
    tapDismissActiveRef.current = false;
    if (shouldSuppressSoftKeyboard && isTrayOpenMode(fsmRef.current.mode)) {
      composerRef.current?.setAttribute('inputmode', 'none');
    }
  }, [composerRef, shouldSuppressSoftKeyboard]);

  const handleTextareaClick = useCallback(() => {
    const el = composerRef.current;
    const liveSelection =
      el && typeof el.selectionStart === 'number'
        ? {
            start: el.selectionStart,
            end:
              typeof el.selectionEnd === 'number'
                ? el.selectionEnd
                : el.selectionStart,
          }
        : undefined;

    if (tapDismissActiveRef.current || (shouldSuppressSoftKeyboard && isTrayOpenMode(fsmRef.current.mode))) {
      tapDismissActiveRef.current = false;
      if (liveSelection) {
        selectionRangeRef.current = liveSelection;
      }
      dispatchFsm({
        type: 'TEXTAREA_TAP_TO_PLACE_CARET',
        selection: liveSelection,
      });
      onFocus();
      return;
    }

    syncSelectionRange();
  }, [
    composerRef,
    dispatchFsm,
    onFocus,
    selectionRangeRef,
    shouldSuppressSoftKeyboard,
    syncSelectionRange,
  ]);

  const handleTextareaFocus = useCallback(() => {
    dispatchFsm({
      type: 'TEXTAREA_FOCUS',
      hasDraftOrAttachments: draftRef.current.trim().length > 0 || hasAttachments,
    });
    onFocus();
  }, [dispatchFsm, draftRef, hasAttachments, onFocus]);

  const handleTextareaBlur = useCallback(() => {
    const { currentText, targetRange } = resolveCurrentSelection();
    selectionRangeRef.current = targetRange;
    dispatchFsm({
      type: 'TEXTAREA_BLUR',
      currentText,
      hasAttachments,
      selection: targetRange,
    });
  }, [dispatchFsm, hasAttachments, resolveCurrentSelection, selectionRangeRef]);

  const handleInsertEmoji = useCallback(
    (emoji: string) => {
      if (!conversationId || !emoji) return;
      tapDismissActiveRef.current = false;
      const { currentText, targetRange } = resolveCurrentSelection();
      const { nextText, nextCaret } = insertTextAtSelection(
        currentText,
        emoji,
        targetRange,
      );
      draftRef.current = nextText;
      selectionRangeRef.current = { start: nextCaret, end: nextCaret };
      setConversationDraftText(conversationId, nextText);
      dispatchFsm({
        type: 'INSERT_EMOJI',
        nextText,
        nextCaret,
      });
    },
    [
      conversationId,
      dispatchFsm,
      draftRef,
      resolveCurrentSelection,
      selectionRangeRef,
    ],
  );

  const handleBackspace = useCallback(() => {
    if (!conversationId) return;
    tapDismissActiveRef.current = false;
    const { currentText, targetRange } = resolveCurrentSelection();
    if (!currentText) return;
    const { nextText, nextCaret } = deleteGraphemeBeforeSelection(
      currentText,
      targetRange,
    );
    if (nextText === currentText) return;
    draftRef.current = nextText;
    selectionRangeRef.current = { start: nextCaret, end: nextCaret };
    setConversationDraftText(conversationId, nextText);
    dispatchFsm({
      type: 'BACKSPACE',
      nextText,
      nextCaret,
      hasAttachments,
    });
  }, [
    conversationId,
    dispatchFsm,
    draftRef,
    hasAttachments,
    resolveCurrentSelection,
    selectionRangeRef,
  ]);

  const handleQuoteSet = useCallback(() => {
    dispatchFsm({
      type: 'QUOTE_SET',
      currentTextLength: draftRef.current.length,
    });
  }, [dispatchFsm, draftRef]);

  const handlePasteMedia = useCallback(() => {
    dispatchFsm({ type: 'PASTE_MEDIA' });
  }, [dispatchFsm]);

  const handleSendCommitted = useCallback(
    (hasRemainingAttachments: boolean) => {
      selectionRangeRef.current = { start: 0, end: 0 };
      dispatchFsm({
        type: 'SEND_SUBMITTED',
        hasRemainingAttachments,
        keepFocus: true,
      });
    },
    [dispatchFsm, selectionRangeRef],
  );

  return {
    fsmMode: fsmState.mode,
    activeTrayTab: fsmState.activeTrayTab,
    isEmojiTrayOpen,
    isEmojiTrayOpenRef,
    isTraySearchFocused,
    isLeftActionsExpanded: fsmState.isLeftActionsExpanded,
    isComposing: fsmState.isComposing,
    composerInputMode,
    selectionRangeRef,
    syncSelectionRange,
    setLeftActionsExpanded,
    handleDraftChange,
    handleCompositionStart,
    handleCompositionEnd,
    isCompositionEnterGuarded,
    handleCloseEmojiTray,
    handleCloseEmojiTrayFromTray,
    handleToggleEmojiTray,
    handleTrayTabChange,
    handleTraySearchFocusChange,
    handleTextareaDirectInteract,
    handleTextareaDirectCancel,
    handleTextareaClick,
    handleTextareaFocus,
    handleTextareaBlur,
    handleInsertEmoji,
    handleBackspace,
    handleQuoteSet,
    handlePasteMedia,
    handleSendCommitted,
  };
}
