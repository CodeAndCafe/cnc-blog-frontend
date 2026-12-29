/**
 * Pure WAI-ARIA roving-tabindex navigation and mobile tray height calculation
 * helpers for the Emoji & Sticker Picker.
 */

export const MIN_MOBILE_SEARCH_GRID_HEIGHT_PX = 140;
export const INLINE_SEARCH_TOOLBAR_CHROME_PX = 54;
export const MIN_INLINE_SEARCH_TRAY_HEIGHT_PX =
  MIN_MOBILE_SEARCH_GRID_HEIGHT_PX + INLINE_SEARCH_TOOLBAR_CHROME_PX + 6; // 200px

export type GridNavKey =
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'Home'
  | 'End'
  | 'PageUp'
  | 'PageDown';

export type TabNavKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

/**
 * Computes the next focused cell index inside a 2D roving-tabindex grid.
 * Returns null if the key is not a recognized navigation key or grid is empty.
 */
export function computeGridNextIndex(
  currentIndex: number,
  key: string,
  totalCount: number,
  columnCount: number,
): number | null {
  if (totalCount <= 0) return null;
  const cols = Math.max(1, Math.floor(columnCount));
  const clamped = Math.max(0, Math.min(totalCount - 1, currentIndex));

  switch (key) {
    case 'ArrowRight':
      return Math.min(totalCount - 1, clamped + 1);
    case 'ArrowLeft':
      return Math.max(0, clamped - 1);
    case 'ArrowDown': {
      const next = clamped + cols;
      if (next < totalCount) return next;
      // If not yet on the last row, jump to the final item on the last row
      const currentRow = Math.floor(clamped / cols);
      const lastRow = Math.floor((totalCount - 1) / cols);
      if (currentRow < lastRow) return totalCount - 1;
      return clamped;
    }
    case 'ArrowUp': {
      const prev = clamped - cols;
      return prev >= 0 ? prev : clamped;
    }
    case 'Home':
      return 0;
    case 'End':
      return totalCount - 1;
    case 'PageDown':
      return Math.min(totalCount - 1, clamped + cols * 3);
    case 'PageUp':
      return Math.max(0, clamped - cols * 3);
    default:
      return null;
  }
}

/**
 * Computes the next focused tab index inside a horizontal ARIA tablist
 * (wraps seamlessly on ArrowLeft / ArrowRight per WAI-ARIA APG Tabs pattern).
 */
export function computeTablistNextIndex(
  currentIndex: number,
  key: string,
  totalCount: number,
): number | null {
  if (totalCount <= 0) return null;
  const clamped = Math.max(0, Math.min(totalCount - 1, currentIndex));

  switch (key) {
    case 'ArrowRight':
      return (clamped + 1) % totalCount;
    case 'ArrowLeft':
      return (clamped - 1 + totalCount) % totalCount;
    case 'Home':
      return 0;
    case 'End':
      return totalCount - 1;
    default:
      return null;
  }
}

/**
 * Computes the effective inline tray height so that when search is active,
 * the scrollable emoji/sticker result grid ALWAYS retains >= 140px height.
 */
export function resolveInlineTrayHeightPx(
  requestedHeight: number,
  isSearchActive: boolean,
): number {
  const safeHeight =
    Number.isFinite(requestedHeight) && requestedHeight > 0
      ? Math.round(requestedHeight)
      : MIN_INLINE_SEARCH_TRAY_HEIGHT_PX;
  if (!isSearchActive) return safeHeight;
  return Math.max(safeHeight, MIN_INLINE_SEARCH_TRAY_HEIGHT_PX);
}

/**
 * Returns the remaining visible height for the scrollable result grid inside
 * an inline search tray.
 */
export function computeInlineSearchGridHeightPx(trayHeightPx: number): number {
  return Math.max(
    0,
    resolveInlineTrayHeightPx(trayHeightPx, true) -
      INLINE_SEARCH_TOOLBAR_CHROME_PX,
  );
}
