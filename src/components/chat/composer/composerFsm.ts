import {
  type IComposerSelectionRange,
  clampSelectionRange,
} from '@/components/chat/composer/graphemeCaret';

export type ComposerTrayTab = 'emoji' | 'sticker';

export type ComposerUiMode =
  | 'idle'
  | 'keyboard'
  | 'tray_emoji'
  | 'tray_sticker'
  | 'tray_search'
  | 'composing';

export type ComposerDomAction =
  | { type: 'none' }
  | {
      type: 'apply_caret';
      start: number;
      end: number;
      focus: boolean;
      scrollToEnd: boolean;
      inputMode: 'none' | null;
    }
  | { type: 'blur_composer' }
  | { type: 'focus_composer_native' };

export interface IComposerFsmState {
  mode: ComposerUiMode;
  activeTrayTab: ComposerTrayTab;
  isLeftActionsExpanded: boolean;
  isComposing: boolean;
  lastCompositionEndMs: number;
  suppressSoftKeyboard: boolean;
  hasDraftOrAttachments: boolean;
  selection: IComposerSelectionRange;
  domAction: ComposerDomAction;
}

/**
 * Safari/WebKit fires `compositionend` immediately before `keydown(Enter)` with
 * `isComposing === false` and `keyCode === 13` when confirming Vietnamese Telex/VNI
 * or Japanese IME candidates. Guarding a tight 60ms post-composition window blocks
 * accidental sends without impeding rapid subsequent Enter presses.
 */
export const SAFARI_POST_COMPOSITION_ENTER_GUARD_MS = 60;

export type ComposerFsmEvent =
  | {
      type: 'CONVERSATION_CHANGED';
      hasDraftOrAttachments: boolean;
      draftLength: number;
    }
  | {
      type: 'SET_SUPPRESS_SOFT_KEYBOARD';
      suppressSoftKeyboard: boolean;
    }
  | {
      type: 'TOGGLE_TRAY';
      currentText: string;
      selection: IComposerSelectionRange;
    }
  | {
      type: 'CLOSE_TRAY';
      currentText: string;
      selection: IComposerSelectionRange;
      restoreFocus?: boolean;
    }
  | {
      type: 'TRAY_TAB_CHANGED';
      tab: ComposerTrayTab;
    }
  | {
      type: 'TRAY_SEARCH_FOCUS_CHANGED';
      focused: boolean;
    }
  | {
      type: 'TEXTAREA_TAP_TO_PLACE_CARET';
      selection?: IComposerSelectionRange;
    }
  | {
      type: 'TEXTAREA_FOCUS';
      hasDraftOrAttachments: boolean;
    }
  | {
      type: 'TEXTAREA_BLUR';
      currentText: string;
      hasAttachments: boolean;
      selection: IComposerSelectionRange;
    }
  | {
      type: 'SYNC_SELECTION';
      selection: IComposerSelectionRange;
    }
  | {
      type: 'COMPOSITION_START';
    }
  | {
      type: 'COMPOSITION_END';
      nowMs: number;
    }
  | {
      type: 'DRAFT_CHANGED';
      draft: string;
      hasAttachments: boolean;
      selection: IComposerSelectionRange;
    }
  | {
      type: 'INSERT_EMOJI';
      nextText: string;
      nextCaret: number;
    }
  | {
      type: 'BACKSPACE';
      nextText: string;
      nextCaret: number;
      hasAttachments: boolean;
    }
  | {
      type: 'SEND_SUBMITTED';
      hasRemainingAttachments: boolean;
      keepFocus?: boolean;
    }
  | {
      type: 'SET_LEFT_ACTIONS_EXPANDED';
      expanded: boolean;
    }
  | {
      type: 'PASTE_MEDIA';
    }
  | {
      type: 'QUOTE_SET';
      currentTextLength: number;
    };

export function createInitialComposerFsmState(opts?: {
  suppressSoftKeyboard?: boolean;
  hasDraftOrAttachments?: boolean;
  activeTrayTab?: ComposerTrayTab;
}): IComposerFsmState {
  const hasContent = Boolean(opts?.hasDraftOrAttachments);
  return {
    mode: 'idle',
    activeTrayTab: opts?.activeTrayTab ?? 'emoji',
    isLeftActionsExpanded: !hasContent,
    isComposing: false,
    lastCompositionEndMs: 0,
    suppressSoftKeyboard: Boolean(opts?.suppressSoftKeyboard),
    hasDraftOrAttachments: hasContent,
    selection: { start: 0, end: 0 },
    domAction: { type: 'none' },
  };
}

export function isTrayOpenMode(mode: ComposerUiMode): boolean {
  return (
    mode === 'tray_emoji' || mode === 'tray_sticker' || mode === 'tray_search'
  );
}

export function isTraySearchMode(mode: ComposerUiMode): boolean {
  return mode === 'tray_search';
}

export function trayModeForTab(tab: ComposerTrayTab): 'tray_emoji' | 'tray_sticker' {
  return tab === 'sticker' ? 'tray_sticker' : 'tray_emoji';
}

export function computeComposerInputMode(
  state: Pick<IComposerFsmState, 'mode' | 'suppressSoftKeyboard'>,
): 'none' | undefined {
  return isTrayOpenMode(state.mode) && state.suppressSoftKeyboard
    ? 'none'
    : undefined;
}

export function shouldGuardCompositionEnter(params: {
  isComposing: boolean;
  lastCompositionEndMs: number;
  nativeIsComposing: boolean;
  keyCode?: number;
  nowMs: number;
}): boolean {
  if (params.isComposing || params.nativeIsComposing) {
    return true;
  }
  if (params.keyCode === 229) {
    return true;
  }
  if (
    params.lastCompositionEndMs > 0 &&
    params.nowMs - params.lastCompositionEndMs <=
      SAFARI_POST_COMPOSITION_ENTER_GUARD_MS
  ) {
    return true;
  }
  return false;
}

export function shouldSendOnEnterKey(params: {
  isDesktop: boolean;
  isCoarsePointer: boolean;
  shiftKey: boolean;
}): boolean {
  if (params.shiftKey) return false;
  if (!params.isDesktop || params.isCoarsePointer) return false;
  return true;
}

/**
 * Atomic bottom-slot reservation invariant: never sums live IME keyboard height
 * and inline tray height at the same time (0px double-height crush).
 */
export function computeBottomSlotHeight(params: {
  liveKeyboardHeight: number;
  trayHeight: number;
  mode: ComposerUiMode;
}): number {
  const safeIme = Math.max(0, Math.round(params.liveKeyboardHeight));
  const safeTray = Math.max(0, Math.round(params.trayHeight));
  if (isTrayOpenMode(params.mode)) {
    return Math.max(safeIme, safeTray);
  }
  return safeIme;
}

export function transitionComposerFsm(
  state: IComposerFsmState,
  event: ComposerFsmEvent,
): IComposerFsmState {
  switch (event.type) {
    case 'CONVERSATION_CHANGED': {
      const end = Math.max(0, event.draftLength);
      return {
        ...state,
        mode: 'idle',
        isLeftActionsExpanded: !event.hasDraftOrAttachments,
        isComposing: false,
        lastCompositionEndMs: 0,
        hasDraftOrAttachments: event.hasDraftOrAttachments,
        selection: { start: end, end },
        domAction: { type: 'none' },
      };
    }

    case 'SET_SUPPRESS_SOFT_KEYBOARD': {
      if (state.suppressSoftKeyboard === event.suppressSoftKeyboard) {
        return state;
      }
      return {
        ...state,
        suppressSoftKeyboard: event.suppressSoftKeyboard,
        domAction: { type: 'none' },
      };
    }

    case 'TOGGLE_TRAY': {
      const clamped = clampSelectionRange(event.selection, event.currentText);
      if (isTrayOpenMode(state.mode)) {
        const restoreFocus = !state.suppressSoftKeyboard;
        const shouldExpandLeft =
          !restoreFocus &&
          event.currentText.trim().length === 0 &&
          !state.hasDraftOrAttachments;
        return {
          ...state,
          mode: restoreFocus ? 'keyboard' : 'idle',
          isLeftActionsExpanded: shouldExpandLeft
            ? true
            : state.isLeftActionsExpanded,
          selection: clamped,
          domAction: restoreFocus
            ? {
                type: 'apply_caret',
                start: clamped.start,
                end: clamped.end,
                focus: true,
                scrollToEnd: clamped.end >= event.currentText.length,
                inputMode: null,
              }
            : { type: 'blur_composer' },
        };
      }

      const nextMode = trayModeForTab(state.activeTrayTab);
      return {
        ...state,
        mode: nextMode,
        isComposing: false,
        isLeftActionsExpanded: false,
        selection: clamped,
        domAction: {
          type: 'apply_caret',
          start: clamped.start,
          end: clamped.end,
          focus: true,
          scrollToEnd: clamped.end >= event.currentText.length,
          inputMode: state.suppressSoftKeyboard ? 'none' : null,
        },
      };
    }

    case 'CLOSE_TRAY': {
      if (!isTrayOpenMode(state.mode)) {
        return { ...state, domAction: { type: 'none' } };
      }
      const clamped = clampSelectionRange(event.selection, event.currentText);
      const restoreFocus = event.restoreFocus ?? !state.suppressSoftKeyboard;
      const shouldExpandLeft =
        !restoreFocus &&
        event.currentText.trim().length === 0 &&
        !state.hasDraftOrAttachments;
      return {
        ...state,
        mode: restoreFocus ? 'keyboard' : 'idle',
        isLeftActionsExpanded: shouldExpandLeft
          ? true
          : state.isLeftActionsExpanded,
        selection: clamped,
        domAction: restoreFocus
          ? {
              type: 'apply_caret',
              start: clamped.start,
              end: clamped.end,
              focus: true,
              scrollToEnd: clamped.end >= event.currentText.length,
              inputMode: null,
            }
          : { type: 'blur_composer' },
      };
    }

    case 'TRAY_TAB_CHANGED': {
      const nextTab = event.tab;
      const nextMode: ComposerUiMode =
        state.mode === 'tray_search'
          ? 'tray_search'
          : isTrayOpenMode(state.mode)
            ? trayModeForTab(nextTab)
            : state.mode;
      return {
        ...state,
        activeTrayTab: nextTab,
        mode: nextMode,
        domAction: { type: 'none' },
      };
    }

    case 'TRAY_SEARCH_FOCUS_CHANGED': {
      if (!isTrayOpenMode(state.mode)) {
        return { ...state, domAction: { type: 'none' } };
      }
      return {
        ...state,
        mode: event.focused
          ? 'tray_search'
          : trayModeForTab(state.activeTrayTab),
        domAction: { type: 'none' },
      };
    }

    case 'TEXTAREA_TAP_TO_PLACE_CARET': {
      // Mobile tap directly on the textarea while tray is open: dismiss tray
      // and allow the browser's native tap hit-test to place the exact caret.
      // NEVER emit an apply_caret overwrite with stale coordinates.
      return {
        ...state,
        mode: 'keyboard',
        isLeftActionsExpanded: false,
        selection: event.selection ?? state.selection,
        domAction: { type: 'focus_composer_native' },
      };
    }

    case 'TEXTAREA_FOCUS': {
      const nextMode: ComposerUiMode = state.isComposing
        ? 'composing'
        : isTrayOpenMode(state.mode)
          ? state.mode
          : 'keyboard';
      return {
        ...state,
        mode: nextMode,
        isLeftActionsExpanded: false,
        hasDraftOrAttachments: event.hasDraftOrAttachments,
        domAction: { type: 'none' },
      };
    }

    case 'TEXTAREA_BLUR': {
      const clamped = clampSelectionRange(event.selection, event.currentText);
      const hasContent =
        event.currentText.trim().length > 0 || event.hasAttachments;
      if (isTrayOpenMode(state.mode)) {
        return {
          ...state,
          isComposing: false,
          hasDraftOrAttachments: hasContent,
          selection: clamped,
          domAction: { type: 'none' },
        };
      }
      return {
        ...state,
        mode: 'idle',
        isComposing: false,
        hasDraftOrAttachments: hasContent,
        isLeftActionsExpanded: !hasContent,
        selection: clamped,
        domAction: { type: 'none' },
      };
    }

    case 'SYNC_SELECTION': {
      return {
        ...state,
        selection: event.selection,
        domAction: { type: 'none' },
      };
    }

    case 'COMPOSITION_START': {
      return {
        ...state,
        mode: 'composing',
        isComposing: true,
        isLeftActionsExpanded: false,
        domAction: { type: 'none' },
      };
    }

    case 'COMPOSITION_END': {
      const nextMode: ComposerUiMode =
        state.mode === 'composing' ? 'keyboard' : state.mode;
      return {
        ...state,
        mode: nextMode,
        isComposing: false,
        lastCompositionEndMs: event.nowMs,
        domAction: { type: 'none' },
      };
    }

    case 'DRAFT_CHANGED': {
      const hasContent =
        event.draft.trim().length > 0 || event.hasAttachments;
      const clamped = clampSelectionRange(event.selection, event.draft);
      const nextMode: ComposerUiMode = state.isComposing
        ? 'composing'
        : isTrayOpenMode(state.mode)
          ? state.mode
          : 'keyboard';
      return {
        ...state,
        mode: nextMode,
        hasDraftOrAttachments: hasContent,
        isLeftActionsExpanded: false,
        selection: clamped,
        domAction: { type: 'none' },
      };
    }

    case 'INSERT_EMOJI': {
      const clamped = clampSelectionRange(
        { start: event.nextCaret, end: event.nextCaret },
        event.nextText,
      );
      return {
        ...state,
        hasDraftOrAttachments: true,
        isLeftActionsExpanded: false,
        selection: clamped,
        domAction: {
          type: 'apply_caret',
          start: clamped.start,
          end: clamped.end,
          focus: true,
          scrollToEnd: clamped.end >= event.nextText.length,
          inputMode:
            state.suppressSoftKeyboard && isTrayOpenMode(state.mode)
              ? 'none'
              : null,
        },
      };
    }

    case 'BACKSPACE': {
      const clamped = clampSelectionRange(
        { start: event.nextCaret, end: event.nextCaret },
        event.nextText,
      );
      const hasContent =
        event.nextText.trim().length > 0 || event.hasAttachments;
      return {
        ...state,
        hasDraftOrAttachments: hasContent,
        selection: clamped,
        domAction: {
          type: 'apply_caret',
          start: clamped.start,
          end: clamped.end,
          focus: true,
          scrollToEnd: clamped.end >= event.nextText.length,
          inputMode:
            state.suppressSoftKeyboard && isTrayOpenMode(state.mode)
              ? 'none'
              : null,
        },
      };
    }

    case 'SEND_SUBMITTED': {
      // Never blur textarea or dismiss keyboard on send; keep current tray/keyboard
      // mode coherent so burst-sending feels instantaneous with zero layout jump.
      const keepFocus = event.keepFocus ?? true;
      return {
        ...state,
        isComposing: false,
        hasDraftOrAttachments: event.hasRemainingAttachments,
        selection: { start: 0, end: 0 },
        domAction: keepFocus
          ? {
              type: 'apply_caret',
              start: 0,
              end: 0,
              focus: true,
              scrollToEnd: false,
              inputMode:
                state.suppressSoftKeyboard && isTrayOpenMode(state.mode)
                  ? 'none'
                  : null,
            }
          : { type: 'none' },
      };
    }

    case 'SET_LEFT_ACTIONS_EXPANDED': {
      return {
        ...state,
        isLeftActionsExpanded: event.expanded,
        domAction: { type: 'none' },
      };
    }

    case 'PASTE_MEDIA': {
      const nextMode: ComposerUiMode = isTrayOpenMode(state.mode)
        ? state.mode
        : 'keyboard';
      return {
        ...state,
        mode: nextMode,
        hasDraftOrAttachments: true,
        isLeftActionsExpanded: false,
        domAction: isTrayOpenMode(state.mode)
          ? { type: 'none' }
          : { type: 'focus_composer_native' },
      };
    }

    case 'QUOTE_SET': {
      // Respect an already-open emoji/sticker tray without forcing an unwanted
      // mobile keyboard jump; on desktop or when tray is closed, focus composer.
      if (isTrayOpenMode(state.mode)) {
        return {
          ...state,
          domAction: { type: 'none' },
        };
      }
      if (state.suppressSoftKeyboard) {
        return {
          ...state,
          domAction: { type: 'none' },
        };
      }
      const end = Math.max(0, event.currentTextLength);
      return {
        ...state,
        mode: 'keyboard',
        isLeftActionsExpanded: false,
        selection: { start: end, end },
        domAction: {
          type: 'apply_caret',
          start: end,
          end,
          focus: true,
          scrollToEnd: true,
          inputMode: null,
        },
      };
    }

    default:
      return state;
  }
}
