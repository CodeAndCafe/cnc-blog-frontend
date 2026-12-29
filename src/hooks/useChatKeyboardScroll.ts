import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const DEFAULT_BOTTOM_THRESHOLD_PX = 72;
const TOP_LOAD_THRESHOLD_PX = 96;
const KEYBOARD_SHRINK_THRESHOLD_PX = 80;
const KEYBOARD_MEASURE_SHRINK_THRESHOLD_PX = 120;
const MAX_NON_ZOOMED_SCALE = 1.05;
const MIN_OVERLAY_HEIGHT_PX = 200;

export const CHAT_KEYBOARD_HEIGHT_STORAGE_KEY = 'cnc_chat_keyboard_height';
const DEFAULT_MOBILE_KEYBOARD_HEIGHT_PX = 300;
const MIN_KEYBOARD_HEIGHT_PX = 240;
const MAX_KEYBOARD_HEIGHT_PX = 420;
const DEFAULT_MAX_VIEWPORT_RATIO = 0.5;
const KEYBOARD_HEIGHT_SYNC_EVENT = 'cnc-chat-keyboard-height-change';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Pure scroll-preservation guard: opening the inline emoji/sticker tray MUST
 * only pin to bottom when the reader is already at the bottom. Never yanks
 * scrolled-up readers away from older history.
 */
export function shouldPinToBottomOnTrayOpen(isAtBottom: boolean): boolean {
  return isAtBottom;
}

function isEditableElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const inputType = (el as HTMLInputElement).type?.toLowerCase() || 'text';
    return ![
      'button',
      'checkbox',
      'color',
      'file',
      'hidden',
      'image',
      'radio',
      'range',
      'reset',
      'submit',
    ].includes(inputType);
  }
  return el.isContentEditable;
}

function parseStoredKeyboardHeight(
  raw: string | null | undefined,
): number | null {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < MIN_KEYBOARD_HEIGHT_PX) {
    return null;
  }
  return clampNumber(parsed, MIN_KEYBOARD_HEIGHT_PX, MAX_KEYBOARD_HEIGHT_PX);
}

function readStoredKeyboardHeight(): number {
  if (typeof window === 'undefined') {
    return DEFAULT_MOBILE_KEYBOARD_HEIGHT_PX;
  }
  try {
    const parsed = parseStoredKeyboardHeight(
      window.localStorage.getItem(CHAT_KEYBOARD_HEIGHT_STORAGE_KEY),
    );
    return parsed ?? DEFAULT_MOBILE_KEYBOARD_HEIGHT_PX;
  } catch {
    return DEFAULT_MOBILE_KEYBOARD_HEIGHT_PX;
  }
}

export interface UseChatKeyboardHeightOptions {
  isMobile: boolean;
  desktopHeight: number;
  mobileMaxHeight?: number;
  maxViewportRatio?: number;
  active?: boolean;
}

export interface UseChatKeyboardHeightResult {
  trayHeight: number;
  measuredKeyboardHeight: number;
}

/**
 * Measures the device virtual keyboard height on mobile web via `window.visualViewport`
 * resize events when an editable input is focused and the viewport shrinks by >120px,
 * persisting the clamped measurement in localStorage so inline chat trays match the
 * real keyboard height smoothly across sessions.
 */
export function useChatKeyboardHeight({
  isMobile,
  desktopHeight,
  mobileMaxHeight = MAX_KEYBOARD_HEIGHT_PX,
  maxViewportRatio = DEFAULT_MAX_VIEWPORT_RATIO,
  active = true,
}: UseChatKeyboardHeightOptions): UseChatKeyboardHeightResult {
  const [storedKeyboardHeight, setStoredKeyboardHeight] = useState<number>(
    DEFAULT_MOBILE_KEYBOARD_HEIGHT_PX,
  );
  const [viewportHeight, setViewportHeight] = useState<number>(800);

  const baselineHeightRef = useRef<number>(0);
  const lastWidthRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = readStoredKeyboardHeight();
    setStoredKeyboardHeight(saved);

    const initialHeight = Math.round(
      Math.max(window.innerHeight, window.visualViewport?.height ?? 0),
    );
    if (initialHeight > 0) {
      baselineHeightRef.current = initialHeight;
      setViewportHeight(initialHeight);
    }
    lastWidthRef.current = Math.round(window.innerWidth);

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== CHAT_KEYBOARD_HEIGHT_STORAGE_KEY) return;
      const parsed = parseStoredKeyboardHeight(event.newValue);
      if (parsed !== null) {
        setStoredKeyboardHeight(parsed);
      }
    };

    const handleSyncEvent = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail;
      if (typeof detail === 'number' && Number.isFinite(detail)) {
        setStoredKeyboardHeight(
          clampNumber(
            Math.round(detail),
            MIN_KEYBOARD_HEIGHT_PX,
            MAX_KEYBOARD_HEIGHT_PX,
          ),
        );
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(KEYBOARD_HEIGHT_SYNC_EVENT, handleSyncEvent);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(KEYBOARD_HEIGHT_SYNC_EVENT, handleSyncEvent);
    };
  }, []);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    const vv = window.visualViewport;
    let rafId: number | null = null;

    const updateMeasurements = () => {
      rafId = null;
      const currentWidth = Math.round(window.innerWidth);
      const layoutHeight = Math.round(window.innerHeight);
      const visibleHeight = Math.round(vv ? vv.height : layoutHeight);
      const scale = vv && typeof vv.scale === 'number' ? vv.scale : 1;

      if (scale > MAX_NON_ZOOMED_SCALE) {
        return;
      }

      const orientationChanged =
        lastWidthRef.current > 0 &&
        Math.abs(currentWidth - lastWidthRef.current) > 40;

      if (orientationChanged) {
        lastWidthRef.current = currentWidth;
        const freshBaseline = Math.max(layoutHeight, visibleHeight);
        baselineHeightRef.current = freshBaseline;
        setViewportHeight(freshBaseline);
        return;
      }

      lastWidthRef.current = currentWidth;
      const focusedEditable = isEditableElement(document.activeElement);

      if (!focusedEditable) {
        const restingHeight = Math.max(layoutHeight, visibleHeight);
        if (restingHeight > 0) {
          const nextBaseline = isMobile
            ? Math.max(baselineHeightRef.current, restingHeight)
            : restingHeight;
          baselineHeightRef.current = nextBaseline;
          setViewportHeight(nextBaseline);
        }
        return;
      }

      if (baselineHeightRef.current <= 0) {
        baselineHeightRef.current = Math.max(layoutHeight, visibleHeight);
      }

      if (!isMobile) {
        return;
      }

      const visualDelta = Math.round(layoutHeight - visibleHeight);
      const baselineDelta = Math.round(
        baselineHeightRef.current - visibleHeight,
      );
      const measuredDelta = Math.max(visualDelta, baselineDelta);

      if (measuredDelta > KEYBOARD_MEASURE_SHRINK_THRESHOLD_PX) {
        const clamped = clampNumber(
          measuredDelta,
          MIN_KEYBOARD_HEIGHT_PX,
          MAX_KEYBOARD_HEIGHT_PX,
        );
        setStoredKeyboardHeight((prev) => (prev === clamped ? prev : clamped));
        try {
          window.localStorage.setItem(
            CHAT_KEYBOARD_HEIGHT_STORAGE_KEY,
            String(clamped),
          );
        } catch {
          // Ignore storage errors in restricted browsing contexts
        }
        window.dispatchEvent(
          new CustomEvent<number>(KEYBOARD_HEIGHT_SYNC_EVENT, {
            detail: clamped,
          }),
        );
      }
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateMeasurements);
    };

    updateMeasurements();
    vv?.addEventListener('resize', scheduleUpdate);
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      vv?.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [active, isMobile]);

  const safeViewportHeight = Math.max(viewportHeight, 320);
  const viewportCap = Math.floor(safeViewportHeight * maxViewportRatio);

  let trayHeight: number;
  if (isMobile) {
    const maxAllowed = Math.min(
      MAX_KEYBOARD_HEIGHT_PX,
      mobileMaxHeight,
      viewportCap,
    );
    const minAllowed = Math.min(MIN_KEYBOARD_HEIGHT_PX, maxAllowed);
    trayHeight = clampNumber(storedKeyboardHeight, minAllowed, maxAllowed);
  } else {
    const maxAllowed = Math.min(MAX_KEYBOARD_HEIGHT_PX, viewportCap);
    const minAllowed = Math.min(220, maxAllowed);
    trayHeight = clampNumber(desktopHeight, minAllowed, maxAllowed);
  }

  return {
    trayHeight,
    measuredKeyboardHeight: storedKeyboardHeight,
  };
}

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
  firstMessageId?: string | null;
  lastMessageId: string | null;
  isLastMessageOwn: boolean;
  bottomThresholdPx?: number;
  onReachTop?: () => void;
}

export interface UseChatKeyboardScrollResult {
  containerRef: (node: HTMLDivElement | null) => void;
  handleScroll: () => void;
  handleComposerFocus: () => void;
  pinToBottomOnSend: () => void;
  pinToBottomOnTrayOpen: () => void;
  jumpToLatest: () => void;
  isScrolledUp: boolean;
  unreadNewCount: number;
}

/**
 * Keeps the chat message list pinned to the latest message when the mobile soft keyboard
 * or inline tray opens/shrinks the scroll container, strictly ONLY when the user was
 * already at the bottom. Preserves scroll anchor on upward history pagination and exposes
 * scrolled-up / unread-new state for the floating "Jump to latest" pill.
 */
export function useChatKeyboardScroll({
  conversationId,
  isVisible,
  messageCount,
  firstMessageId = null,
  lastMessageId,
  isLastMessageOwn,
  bottomThresholdPx = DEFAULT_BOTTOM_THRESHOLD_PX,
  onReachTop,
}: UseChatKeyboardScrollOptions): UseChatKeyboardScrollResult {
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unreadNewCount, setUnreadNewCount] = useState(0);

  const scrollElRef = useRef<HTMLDivElement | null>(null);
  const isAtBottomRef = useRef<boolean>(true);
  const lastClientHeightRef = useRef<number>(0);
  const lastScrollHeightRef = useRef<number>(0);
  const lastVisualViewportHeightRef = useRef<number>(0);
  const pendingRafRef = useRef<number | null>(null);

  const prevConversationIdRef = useRef<string | null>(null);
  const prevVisibleRef = useRef<boolean>(false);
  const prevMessageCountRef = useRef<number>(0);
  const prevFirstMessageIdRef = useRef<string | null>(null);
  const prevLastMessageIdRef = useRef<string | null>(null);
  const onReachTopRef = useRef(onReachTop);
  onReachTopRef.current = onReachTop;

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    scrollElRef.current = node;
    setScrollEl(node);
  }, []);

  const cancelPendingRaf = useCallback(() => {
    if (pendingRafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(pendingRafRef.current);
      pendingRafRef.current = null;
    }
  }, []);

  const scrollToBottomInstant = useCallback((el: HTMLDivElement | null) => {
    if (!el || el.clientHeight <= 0) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  const scheduleSingleFramePin = useCallback(() => {
    cancelPendingRaf();
    if (!isAtBottomRef.current || typeof window === 'undefined') return;
    scrollToBottomInstant(scrollElRef.current);
    pendingRafRef.current = window.requestAnimationFrame(() => {
      pendingRafRef.current = null;
      if (isAtBottomRef.current) {
        scrollToBottomInstant(scrollElRef.current);
      }
    });
  }, [cancelPendingRaf, scrollToBottomInstant]);

  useEffect(() => {
    return () => {
      cancelPendingRaf();
    };
  }, [cancelPendingRaf]);

  const handleScroll = useCallback(() => {
    const el = scrollElRef.current;
    if (!el) return;

    const currentHeight = el.clientHeight;
    if (currentHeight <= 0) return;

    const prevHeight = lastClientHeightRef.current;
    // Viewport-shrink race guard: if clientHeight shrunk before ResizeObserver ran,
    // scrollHeight - scrollTop - clientHeight suddenly inflates by the keyboard height.
    if (prevHeight > 0 && currentHeight < prevHeight) {
      return;
    }

    lastClientHeightRef.current = currentHeight;
    lastScrollHeightRef.current = el.scrollHeight;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - currentHeight;
    const atBottom = distanceFromBottom <= bottomThresholdPx;
    isAtBottomRef.current = atBottom;

    if (atBottom) {
      setIsScrolledUp(false);
      setUnreadNewCount(0);
    } else {
      cancelPendingRaf();
      setIsScrolledUp(true);
    }

    if (el.scrollTop <= TOP_LOAD_THRESHOLD_PX && el.scrollHeight > currentHeight) {
      onReachTopRef.current?.();
    }
  }, [bottomThresholdPx, cancelPendingRaf]);

  // Re-pin on composer focus ONLY when user is already at bottom
  const handleComposerFocus = useCallback(() => {
    if (!isAtBottomRef.current) return;
    scheduleSingleFramePin();
  }, [scheduleSingleFramePin]);

  // Explicitly pin to bottom when user sends a message
  const pinToBottomOnSend = useCallback(() => {
    isAtBottomRef.current = true;
    setIsScrolledUp(false);
    setUnreadNewCount(0);
    scheduleSingleFramePin();
  }, [scheduleSingleFramePin]);

  // Respect scroll-up preservation: opening tray ONLY pins if reader was already at bottom
  const pinToBottomOnTrayOpen = useCallback(() => {
    if (!shouldPinToBottomOnTrayOpen(isAtBottomRef.current)) return;
    scheduleSingleFramePin();
  }, [scheduleSingleFramePin]);

  const jumpToLatest = useCallback(() => {
    const el = scrollElRef.current;
    isAtBottomRef.current = true;
    setIsScrolledUp(false);
    setUnreadNewCount(0);
    if (!el) return;
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  // Thread switch, visibility change, prepend scroll anchoring, and new message arrival
  useIsomorphicLayoutEffect(() => {
    if (!isVisible) {
      prevVisibleRef.current = false;
      cancelPendingRaf();
    }

    if (!conversationId) {
      prevConversationIdRef.current = null;
      prevMessageCountRef.current = 0;
      prevFirstMessageIdRef.current = null;
      prevLastMessageIdRef.current = null;
      setIsScrolledUp(false);
      setUnreadNewCount(0);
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
    const deltaCount = messageCount - prevMessageCountRef.current;
    const prependedOlder =
      !conversationChanged &&
      !becamePopulated &&
      deltaCount > 0 &&
      firstMessageId !== null &&
      prevFirstMessageIdRef.current !== null &&
      firstMessageId !== prevFirstMessageIdRef.current &&
      lastMessageId === prevLastMessageIdRef.current;
    const hasNewTailMessage =
      !prependedOlder &&
      (deltaCount > 0 ||
        (lastMessageId !== null &&
          lastMessageId !== prevLastMessageIdRef.current));

    prevConversationIdRef.current = conversationId;
    prevVisibleRef.current = isVisible;
    prevMessageCountRef.current = messageCount;
    prevFirstMessageIdRef.current = firstMessageId;
    prevLastMessageIdRef.current = lastMessageId;

    if (conversationChanged || becameVisible || becamePopulated) {
      cancelPendingRaf();
      isAtBottomRef.current = true;
      setIsScrolledUp(false);
      setUnreadNewCount(0);
      scrollToBottomInstant(scrollEl);
      if (scrollEl.clientHeight > 0) {
        lastClientHeightRef.current = scrollEl.clientHeight;
      }
      lastScrollHeightRef.current = scrollEl.scrollHeight;
      return;
    }

    if (prependedOlder) {
      const prevScrollH = lastScrollHeightRef.current;
      const nextScrollH = scrollEl.scrollHeight;
      if (prevScrollH > 0 && nextScrollH > prevScrollH) {
        scrollEl.scrollTop += nextScrollH - prevScrollH;
      }
      lastScrollHeightRef.current = nextScrollH;
      return;
    }

    if (hasNewTailMessage) {
      if (isAtBottomRef.current || isLastMessageOwn) {
        isAtBottomRef.current = true;
        setIsScrolledUp(false);
        setUnreadNewCount(0);
        scrollToBottomInstant(scrollEl);
      } else {
        setIsScrolledUp(true);
        setUnreadNewCount((prev) => prev + Math.max(1, deltaCount));
      }
    }
    lastScrollHeightRef.current = scrollEl.scrollHeight;
  }, [
    conversationId,
    isVisible,
    scrollEl,
    messageCount,
    firstMessageId,
    lastMessageId,
    isLastMessageOwn,
    cancelPendingRaf,
    scrollToBottomInstant,
  ]);

  // Observe message scroll container size changes (soft keyboard shrink, composer growth, quote card)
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
    lastScrollHeightRef.current = scrollEl.scrollHeight;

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
        scheduleSingleFramePin();
      }
    });

    observer.observe(scrollEl);
    return () => {
      observer.disconnect();
      lastClientHeightRef.current = 0;
    };
  }, [scrollEl, scrollToBottomInstant, scheduleSingleFramePin]);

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
        scheduleSingleFramePin();
      }
    };

    const vv = window.visualViewport;
    vv?.addEventListener('resize', handleViewportResize);
    window.addEventListener('resize', handleViewportResize);

    return () => {
      vv?.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('resize', handleViewportResize);
    };
  }, [isVisible, scrollEl, scheduleSingleFramePin]);

  return {
    containerRef,
    handleScroll,
    handleComposerFocus,
    pinToBottomOnSend,
    pinToBottomOnTrayOpen,
    jumpToLatest,
    isScrolledUp,
    unreadNewCount,
  };
}
