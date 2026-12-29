'use client';

import { startTransition, useEffect, useState } from 'react';

export const CHAT_DESKTOP_BREAKPOINT_PX = 768;
export const CHAT_WIDE_BREAKPOINT_PX = 1024;
export const CHAT_DESKTOP_MEDIA_QUERY = `(min-width: ${CHAT_DESKTOP_BREAKPOINT_PX}px)`;
export const CHAT_MOBILE_MEDIA_QUERY = `(max-width: ${CHAT_DESKTOP_BREAKPOINT_PX - 1}px)`;
export const CHAT_WIDE_MEDIA_QUERY = `(min-width: ${CHAT_WIDE_BREAKPOINT_PX}px)`;

export function useMediaQueryMatch(
  query: string,
  defaultValue = false,
): boolean {
  const [matches, setMatches] = useState<boolean>(defaultValue);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia(query);
    const sync = () => {
      startTransition(() => {
        setMatches(mq.matches);
      });
    };
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, [query]);

  return matches;
}
