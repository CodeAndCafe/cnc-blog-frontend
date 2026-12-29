'use client';

import React, { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

type TrackedEntry = {
  sentinel: HTMLElement;
  target: HTMLElement;
  delayIndex: number;
  settled: boolean;
};

// Active (unsettled) scroll reveal entries. Once an element settles, it is
// removed immediately so scroll events never trigger layout reads on settled DOM.
const activeEntries = new Set<TrackedEntry>();
let scrollRaf = 0;
let listenersBound = false;
let reducedMotion = false;
let motionMq: MediaQueryList | null = null;

function clamp01(val: number): number {
  if (val <= 0) return 0;
  if (val >= 1) return 1;
  return val;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function detachListenersIfIdle() {
  if (activeEntries.size > 0 || !listenersBound) return;
  listenersBound = false;
  motionMq?.removeEventListener?.('change', handleMotionPreferenceChange);
  motionMq = null;
  window.removeEventListener('scroll', scheduleRevealUpdate);
  window.removeEventListener('resize', scheduleRevealUpdate);
  if (scrollRaf) {
    window.cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
  }
}

function settleEntry(entry: TrackedEntry) {
  entry.settled = true;
  entry.target.style.setProperty('--reveal-p', '1');
  entry.target.style.willChange = 'auto';
  entry.target.setAttribute('data-settled', 'true');
  activeEntries.delete(entry);
}

function updateTrackedReveals() {
  scrollRaf = 0;
  if (activeEntries.size === 0) {
    detachListenersIfIdle();
    return;
  }

  const vh = window.innerHeight || 800;
  // Batch reads before writes to avoid layout thrashing
  const snapshot: Array<{ entry: TrackedEntry; top: number }> = [];

  activeEntries.forEach((entry) => {
    if (entry.settled) {
      activeEntries.delete(entry);
      return;
    }
    if (reducedMotion) {
      settleEntry(entry);
      return;
    }
    snapshot.push({
      entry,
      top: entry.sentinel.getBoundingClientRect().top,
    });
  });

  for (let i = 0; i < snapshot.length; i += 1) {
    const { entry, top } = snapshot[i];
    const staggerShift = Math.min(entry.delayIndex, 3) * 28;
    const startY = vh * 0.99 - staggerShift;
    const endY = vh * 0.72 - staggerShift * 0.5;
    const raw = (startY - top) / Math.max(1, startY - endY);
    const eased = easeOutCubic(clamp01(raw));

    if (top <= endY || eased >= 0.995) {
      settleEntry(entry);
    } else {
      entry.target.style.willChange = 'transform, opacity';
      entry.target.style.setProperty('--reveal-p', eased.toFixed(4));
    }
  }

  detachListenersIfIdle();
}

function scheduleRevealUpdate() {
  if (!scrollRaf && activeEntries.size > 0) {
    scrollRaf = window.requestAnimationFrame(updateTrackedReveals);
  }
}

function handleMotionPreferenceChange(event: MediaQueryListEvent) {
  reducedMotion = event.matches;
  scheduleRevealUpdate();
}

function registerRevealElement(
  sentinel: HTMLElement,
  target: HTMLElement,
  delayIndex: number,
): () => void {
  const entry: TrackedEntry = {
    sentinel,
    target,
    delayIndex,
    settled: false,
  };

  if (typeof window !== 'undefined') {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = mq.matches;
    // On compact mobile viewports (< 768px), settle immediately to avoid
    // per-scroll-frame getBoundingClientRect reads and 3D layer promotion/demotion
    // jank on constrained mobile CPUs.
    if (reducedMotion || window.innerWidth < 768) {
      settleEntry(entry);
      return () => undefined;
    }

    activeEntries.add(entry);
    if (!listenersBound) {
      listenersBound = true;
      motionMq = mq;
      motionMq.addEventListener?.('change', handleMotionPreferenceChange);
      window.addEventListener('scroll', scheduleRevealUpdate, {
        passive: true,
      });
      window.addEventListener('resize', scheduleRevealUpdate, {
        passive: true,
      });
    }
    scheduleRevealUpdate();
  }

  return () => {
    activeEntries.delete(entry);
    entry.target.style.willChange = 'auto';
    detachListenersIfIdle();
  };
}

interface ScrollReveal3DProps {
  children: React.ReactNode;
  className?: string;
  depth?: 'subtle' | 'medium' | 'deep';
  delayIndex?: number;
}

export const ScrollReveal3D = React.memo(function ScrollReveal3D({
  children,
  className,
  depth = 'medium',
  delayIndex = 0,
}: ScrollReveal3DProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    const target = targetRef.current;
    if (!sentinel || !target) return;
    return registerRevealElement(sentinel, target, delayIndex);
  }, [delayIndex]);

  return (
    <div ref={sentinelRef} className="about-reveal3d-wrap">
      <div
        ref={targetRef}
        data-depth={depth}
        className={cn('about-reveal3d', className)}
      >
        {children}
      </div>
    </div>
  );
});

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}

export const TiltCard3D = React.memo(function TiltCard3D({
  children,
  className,
  maxTilt = 5,
}: TiltCard3DProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const reducedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedRef.current = e.matches;
      if (e.matches && cardRef.current) {
        cardRef.current.style.setProperty('--tilt-rx', '0deg');
        cardRef.current.style.setProperty('--tilt-ry', '0deg');
      }
    };
    mq.addEventListener?.('change', onChange);

    const invalidateRect = () => {
      rectRef.current = null;
    };
    const resizeObs =
      typeof ResizeObserver !== 'undefined' && cardRef.current
        ? new ResizeObserver(invalidateRect)
        : null;
    if (cardRef.current) {
      resizeObs?.observe(cardRef.current);
    }
    window.addEventListener('scroll', invalidateRect, { passive: true });
    window.addEventListener('resize', invalidateRect, { passive: true });

    return () => {
      mq.removeEventListener?.('change', onChange);
      resizeObs?.disconnect();
      window.removeEventListener('scroll', invalidateRect);
      window.removeEventListener('resize', invalidateRect);
      rectRef.current = null;
    };
  }, []);

  const handlePointerEnter = () => {
    if (reducedRef.current || !cardRef.current) return;
    rectRef.current = cardRef.current.getBoundingClientRect();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || reducedRef.current) return;

    const el = cardRef.current;
    if (!el) return;
    let rect = rectRef.current;
    if (!rect) {
      rect = el.getBoundingClientRect();
      rectRef.current = rect;
    }
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    const rotateY = (nx - 0.5) * 2 * maxTilt;
    const rotateX = (0.5 - ny) * 2 * maxTilt;

    el.style.setProperty('--tilt-rx', `${rotateX.toFixed(2)}deg`);
    el.style.setProperty('--tilt-ry', `${rotateY.toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`);
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-rx', '0deg');
    el.style.setProperty('--tilt-ry', '0deg');
  };

  return (
    <div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn('about-tilt3d', className)}
    >
      {children}
    </div>
  );
});
