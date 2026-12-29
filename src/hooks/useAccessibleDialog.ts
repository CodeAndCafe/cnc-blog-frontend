'use client';

import type React from 'react';
import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

let bodyScrollLockCount = 0;
let savedBodyOverflow = '';

export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }
  if (bodyScrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  bodyScrollLockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
    if (bodyScrollLockCount === 0 && typeof document !== 'undefined') {
      document.body.style.overflow = savedBodyOverflow;
    }
  };
}

export function getBodyScrollLockCount(): number {
  return bodyScrollLockCount;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  );
  return nodes.filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') {
      return false;
    }
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return false;
      }
    }
    return true;
  });
}

export function computeNextFocusTrapTarget<T>(
  focusables: readonly T[],
  activeElement: T | null,
  shiftKey: boolean,
): T | null {
  if (focusables.length === 0) return null;
  const currentIndex = activeElement ? focusables.indexOf(activeElement) : -1;
  if (shiftKey) {
    if (currentIndex <= 0) {
      return focusables[focusables.length - 1];
    }
    return focusables[currentIndex - 1];
  }
  if (currentIndex === -1 || currentIndex >= focusables.length - 1) {
    return focusables[0];
  }
  return focusables[currentIndex + 1];
}

export interface UseAccessibleDialogOptions {
  open: boolean;
  containerRef: React.RefObject<HTMLElement | null>;
  onClose?: () => void;
  disableEscape?: boolean;
  lockScroll?: boolean;
}

/**
 * Provides WCAG 2.1 AA dialog accessibility for custom `createPortal` modals & drawers:
 * - Reference-counted body scroll lock (safe for nested modals)
 * - Automatic initial focus inside dialog & focus restoration to trigger on close
 * - Cyclic Tab / Shift+Tab keyboard focus trap
 * - Escape key dismissal (respecting `disableEscape` and `event.defaultPrevented`)
 */
export function useAccessibleDialog({
  open,
  containerRef,
  onClose,
  disableEscape = false,
  lockScroll = true,
}: UseAccessibleDialogOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const disableEscapeRef = useRef(disableEscape);
  disableEscapeRef.current = disableEscape;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const releaseScrollLock = lockScroll
      ? acquireBodyScrollLock()
      : () => {};

    const container = containerRef.current;
    if (container) {
      if (!container.contains(document.activeElement)) {
        const focusables = getFocusableElements(container);
        const firstTarget = focusables[0] ?? container;
        if (firstTarget === container && !container.hasAttribute('tabindex')) {
          container.setAttribute('tabindex', '-1');
        }
        try {
          firstTarget.focus({ preventScroll: true });
        } catch {
          firstTarget.focus();
        }
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!disableEscapeRef.current && !event.defaultPrevented) {
          event.preventDefault();
          onCloseRef.current?.();
        }
        return;
      }

      if (event.key !== 'Tab') return;
      const activeContainer = containerRef.current;
      if (!activeContainer) return;

      const focusables = getFocusableElements(activeContainer);
      if (focusables.length === 0) {
        event.preventDefault();
        activeContainer.focus();
        return;
      }

      const activeEl =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      const isInside = Boolean(activeEl && activeContainer.contains(activeEl));

      if (!isInside) {
        event.preventDefault();
        const target = event.shiftKey
          ? focusables[focusables.length - 1]
          : focusables[0];
        target.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && activeEl === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeEl === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      releaseScrollLock();
      if (previouslyFocused && previouslyFocused.isConnected) {
        try {
          previouslyFocused.focus({ preventScroll: true });
        } catch {
          previouslyFocused.focus();
        }
      }
    };
  }, [containerRef, lockScroll, open]);
}
