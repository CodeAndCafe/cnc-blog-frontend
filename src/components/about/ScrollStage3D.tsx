'use client';

import React, { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

type TrackedEntry = {
  sentinel: HTMLElement;
  target: HTMLElement;
  delayIndex: number;
  settled: boolean;
};

// Shared singleton scroll choreography manager — 1 passive scroll listener for the whole page
const trackedElements = new Set<TrackedEntry>();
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

function updateTrackedReveals() {
  scrollRaf = 0;
  const vh = window.innerHeight || 800;

  trackedElements.forEach((entry) => {
    if (reducedMotion) {
      entry.target.style.setProperty('--reveal-p', '1');
      entry.target.setAttribute('data-settled', 'true');
      entry.settled = true;
      return;
    }

    // Measure untransformed outer sentinel to avoid feedback jumps from 3D translate/rotate
    const rect = entry.sentinel.getBoundingClientRect();
    const staggerShift = Math.min(entry.delayIndex, 4) * 34;
    const startY = vh * 0.99 - staggerShift;
    const endY = vh * 0.68 - staggerShift * 0.5;
    const raw = (startY - rect.top) / Math.max(1, startY - endY);
    const eased = easeOutCubic(clamp01(raw));

    // Once scrolled past top or fully revealed, keep crisp at 1 and release GPU layer hint
    const nextVal =
      rect.top <= endY ? 1 : Math.max(entry.settled ? 1 : 0, eased);
    if (nextVal >= 0.995) {
      entry.settled = true;
      entry.target.style.setProperty('--reveal-p', '1');
      entry.target.setAttribute('data-settled', 'true');
    } else {
      entry.target.removeAttribute('data-settled');
      entry.target.style.setProperty('--reveal-p', nextVal.toFixed(4));
    }
  });
}

function scheduleRevealUpdate() {
  if (!scrollRaf) {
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
  trackedElements.add(entry);

  if (!listenersBound && typeof window !== 'undefined') {
    listenersBound = true;
    motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = motionMq.matches;
    motionMq.addEventListener?.('change', handleMotionPreferenceChange);
    window.addEventListener('scroll', scheduleRevealUpdate, { passive: true });
    window.addEventListener('resize', scheduleRevealUpdate, { passive: true });
  }

  scheduleRevealUpdate();

  return () => {
    trackedElements.delete(entry);
    if (trackedElements.size === 0 && listenersBound) {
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
  };
}

interface ScrollReveal3DProps {
  children: React.ReactNode;
  className?: string;
  depth?: 'subtle' | 'medium' | 'deep';
  delayIndex?: number;
}

export function ScrollReveal3D({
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
}

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}

export function TiltCard3D({
  children,
  className,
  maxTilt = 6,
}: TiltCard3DProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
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
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || reducedRef.current) return;

    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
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
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn('about-tilt3d', className)}
    >
      {children}
    </div>
  );
}
