'use client';

import { startTransition, useEffect, useState } from 'react';

import { useMobileVisualViewport } from '@/hooks/useChatKeyboardScroll';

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
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isMobileDock, setIsMobileDock] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const syncMobileDock = () => {
      startTransition(() => {
        setIsMobileDock(mq.matches);
      });
    };
    syncMobileDock();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncMobileDock);
      return () => mq.removeEventListener('change', syncMobileDock);
    }
    mq.addListener(syncMobileDock);
    return () => mq.removeListener(syncMobileDock);
  }, []);

  const mobileViewport = useMobileVisualViewport(
    dockOpen && isAuthenticated && !isMessengerRoute && isMobileDock,
  );
  const isKeyboardOverlay = Boolean(mobileViewport?.isKeyboardOverlay);

  // Only run 60s relative-time clock while the dock is open and tab is visible
  useEffect(() => {
    if (!dockOpen || isMessengerRoute) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNowMs(Date.now());
    }, 60_000);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        setNowMs(Date.now());
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [dockOpen, isMessengerRoute]);

  return {
    nowMs,
    isMobileDock,
    mobileViewport,
    isKeyboardOverlay,
  };
}
