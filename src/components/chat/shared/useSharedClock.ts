'use client';

import { useEffect, useState } from 'react';

const CLOCK_TICK_MS = 60_000;

type ClockListener = (nowMs: number) => void;

const listeners = new Set<ClockListener>();
let sharedIntervalId: ReturnType<typeof setInterval> | null = null;
let visibilityBound = false;

function broadcastTick(): void {
  const now = Date.now();
  listeners.forEach((listener) => {
    try {
      listener(now);
    } catch {
      // Isolate subscriber errors
    }
  });
}

function handleVisibilityChange(): void {
  if (typeof document !== 'undefined' && !document.hidden) {
    broadcastTick();
  }
}

function ensureClockStarted(): void {
  if (sharedIntervalId === null) {
    sharedIntervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      broadcastTick();
    }, CLOCK_TICK_MS);
  }
  if (!visibilityBound && typeof document !== 'undefined') {
    visibilityBound = true;
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
}

function maybeStopClock(): void {
  if (listeners.size > 0) return;
  if (sharedIntervalId !== null) {
    clearInterval(sharedIntervalId);
    sharedIntervalId = null;
  }
  if (visibilityBound && typeof document !== 'undefined') {
    visibilityBound = false;
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
}

/**
 * Single shared visibility-aware 60s relative-time clock ticker across Dock,
 * Messenger, and other realtime chat views.
 */
export function useSharedMinuteClock(active = true): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNowMs(Date.now());
    const listener: ClockListener = (nextNow) => setNowMs(nextNow);
    listeners.add(listener);
    ensureClockStarted();
    return () => {
      listeners.delete(listener);
      maybeStopClock();
    };
  }, [active]);

  return nowMs;
}
