export const SNOWFALL_TARGET_FPS = 30;
// 32ms (~31.25fps ceiling) gives 1.3ms vsync jitter headroom so 60Hz displays
// reliably skip every alternate frame (30fps) instead of dropping to 20fps.
export const SNOWFALL_MIN_FRAME_INTERVAL_MS = 32;
export const SNOWFALL_SCROLL_PAUSE_MS = 150;

/**
 * Suppress snowfall on `/about` where the WebGL2 3D hero already renders its
 * own atmospheric stage, in addition to `/messenger` and `/mini-game` suppression.
 */
export function isSnowfallAboutSuppressed(
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return false;
  return pathname === '/about' || pathname.startsWith('/about/');
}

/**
 * Suppress snowfall on `/mini-game` so the luxury Monopoly tabletop canvas
 * renders cleanly with zero overlay particles or extra rAF work.
 */
export function isSnowfallMiniGameSuppressed(
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return false;
  return pathname === '/mini-game' || pathname.startsWith('/mini-game/');
}

export function isSnowfallRouteSuppressed(
  pathname: string | null | undefined,
): boolean {
  return (
    isSnowfallAboutSuppressed(pathname) ||
    isSnowfallMiniGameSuppressed(pathname)
  );
}

/**
 * Pure frame-gating predicate enforcing 30fps throttling and active-scroll
 * drawing pause so idle/scroll main-thread CPU stays minimal.
 */
export function shouldDrawSnowfallFrame(
  nowMs: number,
  lastDrawMs: number,
  scrollingUntilMs: number,
  minIntervalMs = SNOWFALL_MIN_FRAME_INTERVAL_MS,
): boolean {
  if (nowMs < scrollingUntilMs) {
    return false;
  }
  if (lastDrawMs > 0 && nowMs - lastDrawMs < minIntervalMs) {
    return false;
  }
  return true;
}
