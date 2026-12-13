import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const DEFAULT_BOTTOM_THRESHOLD_PX = 72;
const KEYBOARD_SHRINK_THRESHOLD_PX = 80;
const MAX_NON_ZOOMED_SCALE = 1.05;
const MIN_OVERLAY_HEIGHT_PX = 200;
const FOCUS_REPIN_DELAYS_MS = [100, 280] as const;

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface MobileVisualViewportState {
  isKeyboardOverlay: boolean;
  height: number;
  offsetTop: number;
}

/**
 * Tracks mobile browsers where the virtual keyboard shrinks `window.visualViewport`
 * without shrinking the layout viewport (iOS Safari, Android Chrome default `resizes-visual`).
 * Returns `null` on desktop, during pinch-zoom, or when the layout viewport resizes natively.
 */
export function useMobileVisualViewport(
  enabled: boolean,
): MobileVisualViewportState | null {
  const [viewport, setViewport] = useState<MobileVisualViewportState | null>(
    null,
  );

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !window.visualViewport) {
      setViewport(null);
      return;
    }

    const vv = window.visualViewport;
    let rafId: number | null = null;

    const syncViewport = () => {
      rafId = null;
      const scale = typeof vv.scale === 'number' ? vv.scale : 1;
      const vvHeight = Math.round(vv.height);
      const vvOffsetTop = Math.max(0, Math.round(vv.offsetTop));
      const layoutDelta = window.innerHeight - vv.height;

      const isKeyboardOverlay =
        scale <= MAX_NON_ZOOMED_SCALE &&
        vvHeight >= MIN_OVERLAY_HEIGHT_PX &&
        layoutDelta > KEYBOARD_SHRINK_THRESHOLD_PX;

      setViewport((prev) => {
        if (!isKeyboardOverlay) {
          return prev === null ? prev : null;
        }
        if (
          prev &&
          prev.isKeyboardOverlay &&
          prev.height === vvHeight &&
          prev.offsetTop === vvOffsetTop
        ) {
          return prev;
        }
        return {
          isKeyboardOverlay: true,
          height: vvHeight,
          offsetTop: vvOffsetTop,
        };
      });
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncViewport);
    };

    syncViewport();
    vv.addEventListener('resize', scheduleSync);
    vv.addEventListener('scroll', scheduleSync);
    window.addEventListener('resize', scheduleSync);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      vv.removeEventListener('resize', scheduleSync);
      vv.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [enabled]);

  return viewport;
}

export interface UseChatKeyboardScrollOptions {
  conversationId: string | null;
  isVisible: boolean;
  messageCount: number;
  lastMessageId: string | null;
  isLastMessageOwn: boolean;
  bottomThresholdPx?: number;
}

export interface UseChatKeyboardScrollResult {
  containerRef: (node: HTMLDivElement | null) => void;
  handleScroll: () => void;
  handleComposerFocus: () => void;
  pinToBottomOnSend: () => void;
}

/**
 * Keeps the chat message list pinned to the latest message when the mobile soft keyboard
 * opens or shrinks the message scroll container — strictly ONLY when the user was already
 * at the bottom (latest message). If the user scrolled up reading older history, focusing
 * the composer or shrinking the viewport preserves their scroll position.
 */
export function useChatKeyboardScroll({
  conversationId,
  isVisible,
  messageCount,
  lastMessageId,
  isLastMessageOwn,
  bottomThresholdPx = DEFAULT_BOTTOM_THRESHOLD_PX,
}: UseChatKeyboardScrollOptions): UseChatKeyboardScrollResult {
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const scrollElRef = useRef<HTMLDivElement | null>(null);
  const isAtBottomRef = useRef<boolean>(true);
  const lastClientHeightRef = useRef<number>(0);
  const lastVisualViewportHeightRef = useRef<number>(0);
  const focusTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rafIdsRef = useRef<number[]>([]);

  const prevConversationIdRef = useRef<string | null>(null);
  const prevVisibleRef = useRef<boolean>(false);
  const prevMessageCountRef = useRef<number>(0);
  const prevLastMessageIdRef = useRef<string | null>(null);

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    scrollElRef.current = node;
    setScrollEl(node);
  }, []);

  const clearPendingPinTimers = useCallback(() => {
    for (const timerId of focusTimersRef.current) {
      clearTimeout(timerId);
    }
    focusTimersRef.current = [];

    if (typeof window !== 'undefined') {
      for (const rafId of rafIdsRef.current) {
        window.cancelAnimationFrame(rafId);
      }
    }
    rafIdsRef.current = [];
  }, []);

  const scrollToBottomInstant = useCallback((el: HTMLDivElement | null) => {
    if (!el || el.clientHeight <= 0) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  const scheduleKeyboardRePin = useCallback(() => {
    clearPendingPinTimers();
    if (!isAtBottomRef.current || typeof window === 'undefined') return;

    const pinIfStillAtBottom = () => {
      if (!isAtBottomRef.current) return;
      scrollToBottomInstant(scrollElRef.current);
    };

    pinIfStillAtBottom();
    const rafId = window.requestAnimationFrame(pinIfStillAtBottom);
    rafIdsRef.current.push(rafId);

    for (const delayMs of FOCUS_REPIN_DELAYS_MS) {
      const timerId = setTimeout(pinIfStillAtBottom, delayMs);
      focusTimersRef.current.push(timerId);
    }
  }, [clearPendingPinTimers, scrollToBottomInstant]);

  useEffect(() => {
    return () => {
      clearPendingPinTimers();
    };
  }, [clearPendingPinTimers]);

  // Keep bottom-tracking synchronized on real user scroll while ignoring height-shrink side effects
  const handleScroll = useCallback(() => {
    const el = scrollElRef.current;
    if (!el) return;

    const currentHeight = el.clientHeight;
    if (currentHeight <= 0) return;

    const prevHeight = lastClientHeightRef.current;
    // Viewport-shrink race guard: if clientHeight shrunk before ResizeObserver ran,
    // scrollHeight - scrollTop - clientHeight suddenly inflates by the keyboard height.
    // Ignore this side effect so isAtBottomRef is never falsely flipped to false.
    if (prevHeight > 0 && currentHeight < prevHeight) {
      return;
    }

    lastClientHeightRef.current = currentHeight;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - currentHeight;
    const atBottom = distanceFromBottom <= bottomThresholdPx;
    isAtBottomRef.current = atBottom;

    if (!atBottom) {
      clearPendingPinTimers();
    }
  }, [bottomThresholdPx, clearPendingPinTimers]);

  // Re-pin across short keyboard slide-up frames ONLY if user is already at the bottom
  const handleComposerFocus = useCallback(() => {
    if (!isAtBottomRef.current) return;
    scheduleKeyboardRePin();
  }, [scheduleKeyboardRePin]);

  // Explicitly pin to bottom when user sends a message
  const pinToBottomOnSend = useCallback(() => {
    isAtBottomRef.current = true;
    scrollToBottomInstant(scrollElRef.current);
    scheduleKeyboardRePin();
  }, [scrollToBottomInstant, scheduleKeyboardRePin]);

  // Initial thread load, thread switch, visibility change, and new messages
  useIsomorphicLayoutEffect(() => {
    if (!isVisible) {
      prevVisibleRef.current = false;
      clearPendingPinTimers();
    }

    if (!conversationId) {
      prevConversationIdRef.current = null;
      prevMessageCountRef.current = 0;
      prevLastMessageIdRef.current = null;
      return;
    }

    if (!isVisible || !scrollEl) {
      return;
    }

    const conversationChanged =
      prevConversationIdRef.current !== conversationId;
    const becameVisible = !prevVisibleRef.current && isVisible;
    const becamePopulated =
      prevMessageCountRef.current === 0 && messageCount > 0;
    const hasNewMessage =
      messageCount > prevMessageCountRef.current ||
      (lastMessageId !== null &&
        lastMessageId !== prevLastMessageIdRef.current);

    prevConversationIdRef.current = conversationId;
    prevVisibleRef.current = isVisible;
    prevMessageCountRef.current = messageCount;
    prevLastMessageIdRef.current = lastMessageId;

    if (conversationChanged || becameVisible || becamePopulated) {
      clearPendingPinTimers();
      isAtBottomRef.current = true;
      scrollToBottomInstant(scrollEl);
      if (scrollEl.clientHeight > 0) {
        lastClientHeightRef.current = scrollEl.clientHeight;
      }
      return;
    }

    if (hasNewMessage && (isAtBottomRef.current || isLastMessageOwn)) {
      isAtBottomRef.current = true;
      scrollToBottomInstant(scrollEl);
    }
  }, [
    conversationId,
    isVisible,
    scrollEl,
    messageCount,
    lastMessageId,
    isLastMessageOwn,
    clearPendingPinTimers,
    scrollToBottomInstant,
  ]);

  // Observe message scroll container size changes (soft keyboard shrink, composer growth, pane visibility)
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof ResizeObserver === 'undefined' ||
      !scrollEl
    ) {
      return;
    }

    if (scrollEl.clientHeight > 0) {
      lastClientHeightRef.current = scrollEl.clientHeight;
    }

    const observer = new ResizeObserver(() => {
      const nextHeight = scrollEl.clientHeight;
      const prevHeight = lastClientHeightRef.current;

      if (nextHeight <= 0) {
        lastClientHeightRef.current = 0;
        return;
      }

      lastClientHeightRef.current = nextHeight;

      if (prevHeight === 0) {
        if (isAtBottomRef.current) {
          scrollToBottomInstant(scrollEl);
        }
        return;
      }

      if (nextHeight < prevHeight && isAtBottomRef.current) {
        scrollToBottomInstant(scrollEl);
        scheduleKeyboardRePin();
      }
    });

    observer.observe(scrollEl);
    return () => {
      observer.disconnect();
      lastClientHeightRef.current = 0;
    };
  }, [scrollEl, scrollToBottomInstant, scheduleKeyboardRePin]);

  // Listen to visualViewport and window resize for mobile keyboard transitions
  useEffect(() => {
    if (typeof window === 'undefined' || !isVisible || !scrollEl) {
      return;
    }

    const getViewportHeight = () =>
      window.visualViewport?.height ?? window.innerHeight;

    lastVisualViewportHeightRef.current = getViewportHeight();

    const handleViewportResize = () => {
      const nextViewportHeight = getViewportHeight();
      const prevViewportHeight = lastVisualViewportHeightRef.current;
      lastVisualViewportHeightRef.current = nextViewportHeight;

      if (
        prevViewportHeight > 0 &&
        nextViewportHeight < prevViewportHeight &&
        isAtBottomRef.current
      ) {
        scheduleKeyboardRePin();
      }
    };

    const vv = window.visualViewport;
    vv?.addEventListener('resize', handleViewportResize);
    window.addEventListener('resize', handleViewportResize);

    return () => {
      vv?.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('resize', handleViewportResize);
    };
  }, [isVisible, scrollEl, scheduleKeyboardRePin]);

  return {
    containerRef,
    handleScroll,
    handleComposerFocus,
    pinToBottomOnSend,
  };
}
