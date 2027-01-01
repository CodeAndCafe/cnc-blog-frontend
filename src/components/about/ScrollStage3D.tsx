'use client';

import React, { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

interface ScrollReveal3DProps {
  children: React.ReactNode;
  className?: string;
  delayIndex?: number;
}

/**
 * Lifts its content into place once, the first time it scrolls into view. The
 * move is a CSS transition the compositor runs, so scrolling never waits for
 * script. Content already on screen, phones and reduced motion stay put.
 */
export const ScrollReveal3D = React.memo(function ScrollReveal3D({
  children,
  className,
  delayIndex = 0,
}: ScrollReveal3DProps) {
  const targetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const target = targetRef.current;
    if (
      !target ||
      typeof IntersectionObserver === 'undefined' ||
      window.innerWidth < 768 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          target.dataset.reveal = 'pending';
          return;
        }
        observer.disconnect();
        if (target.dataset.reveal) target.dataset.reveal = 'shown';
      },
      { rootMargin: '0px 0px -6% 0px' },
    );
    observer.observe(target);
    return () => {
      observer.disconnect();
      delete target.dataset.reveal;
    };
  }, []);

  return (
    <div className="about-reveal3d-wrap">
      <div
        ref={targetRef}
        className={cn('about-reveal3d', className)}
        style={
          delayIndex
            ? ({
                '--reveal-delay': `${Math.min(delayIndex, 3) * 60}ms`,
              } as React.CSSProperties)
            : undefined
        }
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
