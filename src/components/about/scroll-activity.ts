let lastScrollTs = 0;
let listenersCount = 0;

function onWindowScroll() {
  lastScrollTs = performance.now();
}

function retainScrollTracker(): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  if (listenersCount === 0) {
    window.addEventListener('scroll', onWindowScroll, { passive: true });
  }
  listenersCount += 1;
  return () => {
    listenersCount = Math.max(0, listenersCount - 1);
    if (listenersCount === 0) {
      window.removeEventListener('scroll', onWindowScroll);
    }
  };
}

/**
 * Schedule `callback` once window scrolling has been idle for at least
 * `quietMs` milliseconds. Returns a cancel function.
 */
export function scheduleAfterAboutScrollIdle(
  callback: () => void,
  quietMs = 260,
): () => void {
  if (typeof window === 'undefined') {
    callback();
    return () => undefined;
  }

  let cancelled = false;
  let timerId: number | null = null;
  const releaseTracker = retainScrollTracker();

  const checkAndRun = () => {
    timerId = null;
    if (cancelled) return;
    const elapsed = performance.now() - lastScrollTs;
    if (lastScrollTs > 0 && elapsed < quietMs) {
      const waitMs = Math.max(32, Math.ceil(quietMs - elapsed));
      timerId = window.setTimeout(checkAndRun, waitMs);
      return;
    }
    releaseTracker();
    callback();
  };

  const initialElapsed =
    lastScrollTs > 0 ? performance.now() - lastScrollTs : quietMs;
  const initialDelay =
    initialElapsed < quietMs
      ? Math.max(32, Math.ceil(quietMs - initialElapsed))
      : quietMs;
  timerId = window.setTimeout(checkAndRun, initialDelay);

  return () => {
    cancelled = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    releaseTracker();
  };
}
