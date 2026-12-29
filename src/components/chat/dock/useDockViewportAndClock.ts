'use client';

import { useMobileVisualViewport } from '@/hooks/useChatKeyboardScroll';

import {
  CHAT_MOBILE_MEDIA_QUERY,
  useMediaQueryMatch,
} from '@/components/chat/shared/chatBreakpoints';
import { useSharedMinuteClock } from '@/components/chat/shared/useSharedClock';

interface UseDockViewportAndClockParams {
  dockOpen: boolean;
  isAuthenticated: boolean;
  isMessengerRoute: boolean;
}

export function useDockViewportAndClock({
  dockOpen,
  isAuthenticated,
  isMessengerRoute,
}: UseDockViewportAndClockParams) {
  const isMobileDock = useMediaQueryMatch(CHAT_MOBILE_MEDIA_QUERY, false);
  const nowMs = useSharedMinuteClock(dockOpen && !isMessengerRoute);

  const mobileViewport = useMobileVisualViewport(
    dockOpen && isAuthenticated && !isMessengerRoute && isMobileDock,
  );
  const isKeyboardOverlay = Boolean(mobileViewport?.isKeyboardOverlay);

  return {
    nowMs,
    isMobileDock,
    mobileViewport,
    isKeyboardOverlay,
  };
}
