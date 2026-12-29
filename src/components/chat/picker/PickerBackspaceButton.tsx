'use client';

import { Delete } from 'lucide-react';
import React, { useCallback, useEffect, useRef } from 'react';

const INITIAL_REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 75;

export interface PickerBackspaceButtonProps {
  onBackspace: () => void;
  ariaLabel: string;
  title?: string;
  preserveFocus?: boolean;
  className?: string;
}

/**
 * Dedicated >= 44x44px Backspace button for the Emoji & Sticker picker with
 * press-and-hold repeat and composer focus preservation on mouse & touch.
 */
export const PickerBackspaceButton = React.memo(function PickerBackspaceButton({
  onBackspace,
  ariaLabel,
  title,
  preserveFocus = true,
  className = '',
}: PickerBackspaceButtonProps) {
  const onBackspaceRef = useRef(onBackspace);
  onBackspaceRef.current = onBackspace;

  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const handledByPointerRef = useRef(false);

  const stopRepeating = useCallback(() => {
    if (holdTimeoutRef.current !== null) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (repeatIntervalRef.current !== null) {
      clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopRepeating();
    };
  }, [stopRepeating]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (preserveFocus) {
      e.preventDefault();
    }
    handledByPointerRef.current = true;
    stopRepeating();
    onBackspaceRef.current();

    holdTimeoutRef.current = setTimeout(() => {
      holdTimeoutRef.current = null;
      repeatIntervalRef.current = setInterval(() => {
        onBackspaceRef.current();
      }, REPEAT_INTERVAL_MS);
    }, INITIAL_REPEAT_DELAY_MS);
  };

  const handlePointerRelease = () => {
    stopRepeating();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (preserveFocus) {
      e.preventDefault();
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (handledByPointerRef.current) {
      handledByPointerRef.current = false;
      e.preventDefault();
      return;
    }
    onBackspaceRef.current();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onBackspaceRef.current();
    }
  };

  return (
    <button
      type="button"
      data-chat-picker-backspace="true"
      title={title || ariaLabel}
      aria-label={ariaLabel}
      onMouseDown={handleMouseDown}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onPointerLeave={handlePointerRelease}
      onBlur={handlePointerRelease}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className={`inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 select-none items-center justify-center rounded-xl text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] active:bg-foreground/15 ${className}`}
    >
      <Delete className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  );
});

export default PickerBackspaceButton;
