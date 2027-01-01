import { useEffect } from 'react';

export const DEFERRED_SECTION_IDS = ['labs', 'architecture', 'team'] as const;
export type DeferredSectionId = (typeof DEFERRED_SECTION_IDS)[number];

export const loadTechLabs = () => import('@/components/about/TechLabs');
export const loadArchitecture = () =>
  import('@/components/about/ArchitectureExploded3D');
export const loadBriefBuilder = () =>
  import('@/components/about/OutsourceBriefBuilder');

const LOADERS: Record<DeferredSectionId, () => Promise<unknown>> = {
  labs: loadTechLabs,
  architecture: loadArchitecture,
  team: loadBriefBuilder,
};

const WARMUP_DELAY_MS = 1200;
const IDLE_TIMEOUT_MS = 1500;
const SCROLL_QUIET_MS = 200;

function runWhenIdle(callback: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(callback, {
      timeout: IDLE_TIMEOUT_MS,
    });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, 120);
  return () => window.clearTimeout(id);
}

/**
 * Mount the lower sections one per idle slot, before the reader gets there.
 * Their first layout and paint stall a slow machine for 100 ms or more, and
 * mounting on arrival meant paying that, plus an empty box, mid-scroll.
 */
export function useSectionWarmup(
  mountSection: (id: DeferredSectionId) => void,
): void {
  useEffect(() => {
    let cancelled = false;
    let lastScrollAt = Number.NEGATIVE_INFINITY;
    let timerId: number | null = null;
    let cancelIdle: (() => void) | null = null;

    const mountWhenQuiet = (id: DeferredSectionId, next: () => void) => {
      cancelIdle = runWhenIdle(() => {
        const wait = SCROLL_QUIET_MS - (performance.now() - lastScrollAt);
        if (wait > 0) {
          timerId = window.setTimeout(() => mountWhenQuiet(id, next), wait);
          return;
        }
        mountSection(id);
        next();
      });
    };
    const warm = (index: number) => {
      const id = DEFERRED_SECTION_IDS[index];
      if (!id) return;
      void LOADERS[id]()
        .catch(() => undefined)
        .then(() => {
          if (!cancelled) mountWhenQuiet(id, () => warm(index + 1));
        });
    };
    const startSoon = () => {
      timerId = window.setTimeout(() => warm(0), WARMUP_DELAY_MS);
    };
    const onScroll = () => {
      lastScrollAt = performance.now();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    if (document.readyState === 'complete') startSoon();
    else window.addEventListener('load', startSoon, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('load', startSoon);
      if (timerId !== null) window.clearTimeout(timerId);
      cancelIdle?.();
    };
  }, [mountSection]);
}
