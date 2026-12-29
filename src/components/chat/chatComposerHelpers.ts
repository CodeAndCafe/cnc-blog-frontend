import {
  type IComposerSelectionRange,
  type IDeleteGraphemeResult,
  type IInsertTextResult,
  clampSelectionRange,
  deleteGraphemeBeforeSelection,
  getGraphemeBoundaries,
  hasBrokenSurrogatePair,
  insertTextAtSelection,
  snapOffsetToGraphemeBoundary,
} from '@/components/chat/composer/graphemeCaret';

export type {
  IComposerSelectionRange,
  IDeleteGraphemeResult,
  IInsertTextResult,
};

export {
  clampSelectionRange,
  deleteGraphemeBeforeSelection,
  getGraphemeBoundaries,
  hasBrokenSurrogatePair,
  insertTextAtSelection,
  snapOffsetToGraphemeBoundary,
};

export interface IEditableSelectionSnapshot {
  value: string;
  selectionStart: number | null;
  selectionEnd: number | null;
}

export interface IApplyTextareaCaretTarget {
  value: string;
  scrollHeight: number;
  scrollWidth: number;
  scrollTop: number;
  scrollLeft: number;
  focus: (options?: FocusOptions) => void;
  setSelectionRange: (start: number, end: number) => void;
  setAttribute: (qualifiedName: string, value: string) => void;
  removeAttribute: (qualifiedName: string) => void;
}

export interface IApplyTextareaCaretOptions {
  focus?: boolean;
  scrollToEnd?: boolean;
  inputMode?: 'none' | null;
}

/**
 * Resolves the authoritative caret range before mutating the draft or toggling the tray.
 * Reads live DOM selection only when the textarea is actively focused and already
 * synchronized with the latest draft string (protecting against rapid back-to-back clicks
 * before React commits the previous value).
 */
export function resolveActiveSelectionRange(
  inputEl: IEditableSelectionSnapshot | null,
  isFocused: boolean,
  currentText: string,
  savedRange: IComposerSelectionRange | null,
): IComposerSelectionRange {
  if (inputEl && isFocused && inputEl.value === currentText) {
    const rawStart =
      typeof inputEl.selectionStart === 'number'
        ? inputEl.selectionStart
        : currentText.length;
    const rawEnd =
      typeof inputEl.selectionEnd === 'number'
        ? inputEl.selectionEnd
        : rawStart;
    return clampSelectionRange(
      { start: rawStart, end: rawEnd },
      currentText,
    );
  }
  return clampSelectionRange(savedRange, currentText);
}

/**
 * Mobile/touch viewports use `inputMode="none"` while the inline emoji/sticker tray is open
 * so the composer textarea can stay focused with a visible caret without summoning the OS
 * soft keyboard.
 */
export function resolveComposerInputMode(
  isEmojiTrayOpen: boolean,
  suppressSoftKeyboard: boolean,
): 'none' | undefined {
  return isEmojiTrayOpen && suppressSoftKeyboard ? 'none' : undefined;
}

/**
 * Collapsible left action buttons (photo/file) should remain collapsed while the emoji tray
 * is open so toggling the tray or focusing the tray search box never causes layout jump.
 */
export function shouldExpandLeftActionsOnBlur(
  draft: string,
  isEmojiTrayOpen: boolean,
): boolean {
  if (isEmojiTrayOpen) return false;
  return draft.trim().length === 0;
}

interface IClosableElement {
  closest?: (selector: string) => unknown;
}

/**
 * Returns true when `mousedown` / `pointerdown` on a picker control should call
 * `preventDefault()` to keep DOM focus inside the composer textarea. Never blocks
 * focusing editable inputs (such as the emoji/sticker search box) or reaction popovers.
 */
export function shouldPreventFocusStealOnMouseDown(
  target: EventTarget | null,
  mode: 'composer' | 'reaction',
): boolean {
  if (mode !== 'composer') return false;
  const el = target as IClosableElement | null;
  if (
    el &&
    typeof el.closest === 'function' &&
    el.closest('input, textarea, [contenteditable="true"]')
  ) {
    return false;
  }
  return true;
}

/**
 * Synchronizes inputMode, focus, grapheme-safe UTF-16 caret selection, and scroll
 * visibility on a composer textarea element.
 */
export function applyTextareaCaret(
  inputEl: IApplyTextareaCaretTarget,
  start: number,
  end: number,
  options: IApplyTextareaCaretOptions = {},
): IComposerSelectionRange {
  const { focus = true, scrollToEnd = false, inputMode } = options;

  if (inputMode === 'none') {
    inputEl.setAttribute('inputmode', 'none');
  } else if (inputMode === null) {
    inputEl.removeAttribute('inputmode');
  }

  if (focus) {
    try {
      inputEl.focus({ preventScroll: true });
    } catch {
      inputEl.focus();
    }
  }

  const clamped = clampSelectionRange({ start, end }, inputEl.value);
  try {
    inputEl.setSelectionRange(clamped.start, clamped.end);
  } catch {
    // Ignore selection errors on detached or unsupported inputs
  }

  if (scrollToEnd) {
    inputEl.scrollTop = inputEl.scrollHeight;
    inputEl.scrollLeft = inputEl.scrollWidth;
  }

  return clamped;
}
