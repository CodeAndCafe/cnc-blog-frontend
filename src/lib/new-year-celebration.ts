export type NewYearLocale = 'vi' | 'en' | 'ja';

export type NewYearStage = 'enter' | 'sweep' | 'roll' | 'celebrate' | 'exit';
export type NewYearVisualStage = Exclude<NewYearStage, 'exit'>;

export interface YearDigitTransition {
  index: number;
  oldDigit: string;
  newDigit: string;
  changed: boolean;
}

export interface YearTransition {
  oldYear: number;
  newYear: number;
  digits: YearDigitTransition[];
}

export interface NewYearCopy {
  ariaLabel: string;
  farewell: string;
  welcomeBadge: string;
  greeting: string;
  subtitle: string;
  skip: string;
  skipAria: string;
}

export interface NewYearTriggerOptions {
  now?: Date;
  search?: string;
  forcePreviewYear?: number;
  storage?: Pick<Storage, 'getItem'> | null;
}

export interface NewYearTriggerDecision {
  shouldShow: boolean;
  isPreview: boolean;
  transition: YearTransition | null;
}

export interface NewYearCelebrationSession {
  transition: YearTransition;
  stage: NewYearStage;
  /**
   * Last stage on screen before `exit`. Skipping early freezes the picture at
   * this stage, so later content never pops in while the overlay fades out.
   */
  visualStage: NewYearVisualStage;
  isPreview: boolean;
  reducedMotion: boolean;
  manualExit: boolean;
}

export interface NewYearParticleSpec {
  id: number;
  /** Resting place in percent of the screen, always near the outer frame. */
  x: number;
  y: number;
  /** Slow drift in px. */
  driftX: number;
  driftY: number;
  size: number;
  delayMs: number;
  durationMs: number;
}

export interface NewYearTimerHost {
  setTimeout: (fn: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
  requestAnimationFrame?: (cb: (ts: number) => void) => number;
  cancelAnimationFrame?: (id: number) => void;
  addEventListener?: (
    type: string,
    listener: (event: { key?: string; preventDefault?: () => void }) => void,
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (event: { key?: string; preventDefault?: () => void }) => void,
  ) => void;
  matchMedia?: (query: string) => { matches: boolean };
  location?: { search?: string };
  localStorage?: Pick<Storage, 'getItem' | 'setItem'>;
}

export interface StartNewYearLifecycleOptions {
  now?: Date;
  search?: string;
  forcePreviewYear?: number;
  reducedMotion?: boolean;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  host?: NewYearTimerHost;
  onStateChange: (session: NewYearCelebrationSession | null) => void;
}

export interface NewYearLifecycleController {
  isActive: boolean;
  dismiss: () => void;
  cleanup: () => void;
}

export const NEW_YEAR_STORAGE_PREFIX = 'cnc_new_year_celebration_seen_';
export const NEW_YEAR_PREVIEW_QUERY_PARAM = 'previewNewYear';
export const NEW_YEAR_MIN_PREVIEW_YEAR = 2000;
export const NEW_YEAR_MAX_PREVIEW_YEAR = 2999;

/**
 * enter:     old year and farewell line settle, light runs around the eclipse
 * sweep:     farewell fades, the old digit slides out of its window
 * roll:      the new digit slides in while the diamond flare bursts
 * celebrate: welcome line, greeting and subtitle
 * CSS animation delays in new-year-celebration.css are tuned to these gaps.
 */
export const NEW_YEAR_TIMELINE_MS = {
  sweepStart: 1700,
  rollStart: 2350,
  celebrateStart: 3000,
  exitStart: 5800,
  unmountAt: 6350,
  manualExitDuration: 260,
} as const;

export const NEW_YEAR_REDUCED_TIMELINE_MS = {
  celebrateStart: 1000,
  exitStart: 3200,
  unmountAt: 3550,
  manualExitDuration: 120,
} as const;

// In-memory fallback so SPA navigation on Jan 1 never replays even when
// browser storage throws in strict private mode or sandboxed iframes.
const seenYearsInMemory = new Set<number>();

export function resetInMemoryNewYearSeenForTests(): void {
  seenYearsInMemory.clear();
}

export function isNewYearsDay(date: Date): boolean {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return false;
  }
  return date.getMonth() === 0 && date.getDate() === 1;
}

export function computeYearTransition(newYear: number): YearTransition {
  const safeNewYear = Math.trunc(newYear);
  const oldYear = safeNewYear - 1;
  const oldRaw = String(oldYear);
  const newRaw = String(safeNewYear);
  const width = Math.max(4, oldRaw.length, newRaw.length);
  const oldStr = oldRaw.padStart(width, '0');
  const newStr = newRaw.padStart(width, '0');

  const digits: YearDigitTransition[] = [];
  for (let i = 0; i < width; i += 1) {
    const oldDigit = oldStr[i];
    const newDigit = newStr[i];
    digits.push({
      index: i,
      oldDigit,
      newDigit,
      changed: oldDigit !== newDigit,
    });
  }

  return {
    oldYear,
    newYear: safeNewYear,
    digits,
  };
}

export function getNewYearStorageKey(newYear: number): string {
  return `${NEW_YEAR_STORAGE_PREFIX}${Math.trunc(newYear)}`;
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function hasSeenNewYearCelebration(
  newYear: number,
  storage?: Pick<Storage, 'getItem'> | null,
): boolean {
  const safeYear = Math.trunc(newYear);
  if (seenYearsInMemory.has(safeYear)) {
    return true;
  }
  const targetStorage = storage === undefined ? getDefaultStorage() : storage;
  if (!targetStorage) {
    return false;
  }
  try {
    const raw = targetStorage.getItem(getNewYearStorageKey(safeYear));
    return raw === '1' || raw === 'true';
  } catch {
    return false;
  }
}

export function markNewYearCelebrationSeen(
  newYear: number,
  storage?: Pick<Storage, 'setItem'> | null,
): boolean {
  const safeYear = Math.trunc(newYear);
  seenYearsInMemory.add(safeYear);
  const targetStorage = storage === undefined ? getDefaultStorage() : storage;
  if (!targetStorage) {
    return false;
  }
  try {
    targetStorage.setItem(getNewYearStorageKey(safeYear), '1');
    return true;
  } catch {
    return false;
  }
}

function isValidPreviewYear(year: number): boolean {
  return (
    Number.isInteger(year) &&
    year >= NEW_YEAR_MIN_PREVIEW_YEAR &&
    year <= NEW_YEAR_MAX_PREVIEW_YEAR
  );
}

/**
 * Parse `?previewNewYear=1` or `?previewNewYear=YYYY` (2000..2999).
 * - `1`: in December transitions `currentYear -> currentYear + 1`;
 *   on January 1st transitions `(currentYear - 1) -> currentYear`;
 *   on other dates transitions `currentYear -> currentYear + 1`.
 * - `2000..2999`: transitions `(year - 1) -> year`.
 */
export function parsePreviewNewYearParam(
  search: string | null | undefined,
  now: Date = new Date(),
): number | null {
  if (!search || typeof search !== 'string') {
    return null;
  }
  const normalizedSearch = search.startsWith('?') ? search.slice(1) : search;
  if (!normalizedSearch) {
    return null;
  }

  let rawValue: string | null = null;
  try {
    const params = new URLSearchParams(normalizedSearch);
    rawValue = params.get(NEW_YEAR_PREVIEW_QUERY_PARAM);
  } catch {
    return null;
  }

  if (!rawValue) {
    return null;
  }
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed === '1') {
    if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
      return null;
    }
    const currentYear = now.getFullYear();
    if (isNewYearsDay(now)) {
      return currentYear;
    }
    return currentYear + 1;
  }

  if (/^\d{4}$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    return isValidPreviewYear(parsed) ? parsed : null;
  }

  return null;
}

/**
 * Determine whether the New Year celebration overlay should activate.
 * Preview modes (`forcePreviewYear` or `?previewNewYear=...`) return BEFORE
 * reading or writing `localStorage`.
 */
export function resolveNewYearTrigger(
  options: NewYearTriggerOptions = {},
): NewYearTriggerDecision {
  const nowDate = options.now ?? new Date();

  if (
    typeof options.forcePreviewYear === 'number' &&
    isValidPreviewYear(options.forcePreviewYear)
  ) {
    return {
      shouldShow: true,
      isPreview: true,
      transition: computeYearTransition(options.forcePreviewYear),
    };
  }

  const previewYear = parsePreviewNewYearParam(options.search, nowDate);
  if (previewYear !== null) {
    return {
      shouldShow: true,
      isPreview: true,
      transition: computeYearTransition(previewYear),
    };
  }

  if (!isNewYearsDay(nowDate)) {
    return {
      shouldShow: false,
      isPreview: false,
      transition: null,
    };
  }

  const newYear = nowDate.getFullYear();
  if (hasSeenNewYearCelebration(newYear, options.storage)) {
    return {
      shouldShow: false,
      isPreview: false,
      transition: null,
    };
  }

  return {
    shouldShow: true,
    isPreview: false,
    transition: computeYearTransition(newYear),
  };
}

export function normalizeNewYearLocale(raw?: string | null): NewYearLocale {
  if (!raw || typeof raw !== 'string') {
    return 'vi';
  }
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (base === 'en' || base === 'ja' || base === 'vi') {
    return base;
  }
  return 'vi';
}

export function getNewYearFallbackCopy(
  locale: NewYearLocale,
  transition: YearTransition,
): NewYearCopy {
  const { oldYear, newYear } = transition;
  if (locale === 'en') {
    return {
      ariaLabel: `Happy New Year ${newYear}`,
      farewell: `Farewell ${oldYear}`,
      welcomeBadge: `Welcome ${newYear}`,
      greeting: `Happy New Year ${newYear}`,
      subtitle: 'Wishing you a brilliant year with Code & Cafe',
      skip: 'Skip',
      skipAria: 'Skip New Year intro animation',
    };
  }
  if (locale === 'ja') {
    return {
      ariaLabel: `あけましておめでとう ${newYear}`,
      farewell: `さようなら ${oldYear}`,
      welcomeBadge: `ようこそ ${newYear}`,
      greeting: `あけましておめでとう ${newYear}`,
      subtitle: 'Code & Cafe と輝く一年の幕開けを',
      skip: 'スキップ',
      skipAria: '新年のイントロアニメーションをスキップ',
    };
  }
  return {
    ariaLabel: `Chúc Mừng Năm Mới ${newYear}`,
    farewell: `Tạm biệt ${oldYear}`,
    welcomeBadge: `Chào ${newYear}`,
    greeting: `Chúc Mừng Năm Mới ${newYear}`,
    subtitle: 'Khởi đầu rực rỡ cùng Code & Cafe',
    skip: 'Bỏ qua',
    skipAria: 'Bỏ qua hiệu ứng chào năm mới',
  };
}

export function detectReducedMotionPreference(
  host?: Pick<NewYearTimerHost, 'matchMedia'>,
): boolean {
  const target =
    host ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target || typeof target.matchMedia !== 'function') {
    return false;
  }
  try {
    return Boolean(target.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

/**
 * Gold dust, deterministic (zero Math.random during render). The motes sit on
 * an outer ellipse, so they never cross the year or the greeting.
 */
export const NEW_YEAR_PARTICLES: ReadonlyArray<NewYearParticleSpec> =
  Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2 + (index % 3) * 0.13;
    const reach = 40 + (index % 4) * 2.4;

    return {
      id: index,
      x: Number((50 + Math.cos(angle) * reach).toFixed(1)),
      y: Number((50 + Math.sin(angle) * reach).toFixed(1)),
      driftX: ((index * 37) % 25) - 12,
      driftY: -18 - ((index * 13) % 22),
      size: 1.5 + (index % 3) * 0.5,
      delayMs: (index % 8) * 140,
      durationMs: 2600 + (index % 5) * 260,
    };
  });

/**
 * Framework-agnostic lifecycle controller for NewYearCelebrationOverlay.
 * Evaluates trigger conditions, marks seen on first paint for real Jan 1 runs,
 * coordinates staged transitions, handles Escape/Skip dismissal, and guarantees
 * complete cleanup of all timers, RAFs, and listeners.
 */
export function startNewYearCelebrationLifecycle(
  options: StartNewYearLifecycleOptions,
): NewYearLifecycleController {
  const host: NewYearTimerHost | undefined =
    options.host ??
    (typeof window !== 'undefined'
      ? (window as unknown as NewYearTimerHost)
      : undefined);

  if (!host) {
    return {
      isActive: false,
      dismiss: () => {},
      cleanup: () => {},
    };
  }

  const effectiveSearch =
    options.search !== undefined
      ? options.search
      : (host.location?.search ?? '');

  const effectiveStorage =
    options.storage !== undefined
      ? options.storage
      : (() => {
          try {
            return host.localStorage ?? null;
          } catch {
            return null;
          }
        })();

  const decision = resolveNewYearTrigger({
    now: options.now,
    search: effectiveSearch,
    forcePreviewYear: options.forcePreviewYear,
    storage: effectiveStorage,
  });

  if (!decision.shouldShow || !decision.transition) {
    return {
      isActive: false,
      dismiss: () => {},
      cleanup: () => {},
    };
  }

  const transition = decision.transition;
  const isPreview = decision.isPreview;
  const reducedMotion =
    typeof options.reducedMotion === 'boolean'
      ? options.reducedMotion
      : detectReducedMotionPreference(host);

  const timerIds = new Set<number>();
  const rafIds = new Set<number>();
  let disposed = false;
  let exiting = false;
  let visualStage: NewYearVisualStage = 'enter';

  const clearScheduled = () => {
    timerIds.forEach((id) => {
      host.clearTimeout(id);
    });
    timerIds.clear();
    rafIds.forEach((id) => {
      host.cancelAnimationFrame?.(id);
    });
    rafIds.clear();
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = host.setTimeout(() => {
      timerIds.delete(id);
      if (!disposed) {
        fn();
      }
    }, ms);
    timerIds.add(id);
  };

  const emitStage = (stage: NewYearStage, manualExit = false) => {
    if (disposed) return;
    if (stage !== 'exit') {
      visualStage = stage;
    }
    options.onStateChange({
      transition,
      stage,
      visualStage,
      isPreview,
      reducedMotion,
      manualExit,
    });
  };

  const detachKeyListener = () => {
    host.removeEventListener?.('keydown', onKeyDown);
  };

  const finishAndUnmount = () => {
    if (disposed) return;
    disposed = true;
    clearScheduled();
    detachKeyListener();
    options.onStateChange(null);
  };

  const dismiss = () => {
    if (disposed || exiting) return;
    exiting = true;
    if (!isPreview) {
      markNewYearCelebrationSeen(transition.newYear, effectiveStorage);
    }
    clearScheduled();
    detachKeyListener();
    emitStage('exit', true);
    const manualDuration = reducedMotion
      ? NEW_YEAR_REDUCED_TIMELINE_MS.manualExitDuration
      : NEW_YEAR_TIMELINE_MS.manualExitDuration;
    schedule(finishAndUnmount, manualDuration);
  };

  function onKeyDown(event: { key?: string; preventDefault?: () => void }) {
    if (event.key === 'Escape') {
      event.preventDefault?.();
      dismiss();
    }
  }

  const startTimeline = () => {
    // Marked once it is really on screen. Marking at trigger time broke React
    // StrictMode: the discarded first effect run used up the only showing.
    if (!isPreview) {
      markNewYearCelebrationSeen(transition.newYear, effectiveStorage);
    }
    const timeline = reducedMotion
      ? NEW_YEAR_REDUCED_TIMELINE_MS
      : NEW_YEAR_TIMELINE_MS;
    if (!reducedMotion) {
      schedule(() => emitStage('sweep'), NEW_YEAR_TIMELINE_MS.sweepStart);
      schedule(() => emitStage('roll'), NEW_YEAR_TIMELINE_MS.rollStart);
    }
    schedule(() => emitStage('celebrate'), timeline.celebrateStart);
    schedule(() => {
      exiting = true;
      detachKeyListener();
      emitStage('exit');
    }, timeline.exitStart);
    schedule(finishAndUnmount, timeline.unmountAt);
  };

  const onNextFrame = (fn: () => void) => {
    if (typeof host.requestAnimationFrame !== 'function') {
      fn();
      return;
    }
    const id = host.requestAnimationFrame(() => {
      rafIds.delete(id);
      if (!disposed) {
        fn();
      }
    });
    rafIds.add(id);
  };

  host.addEventListener?.('keydown', onKeyDown);
  emitStage('enter');
  // Count from the first painted frame. A slow page load would otherwise let
  // the stage timers run ahead of the CSS animations they are paired with.
  onNextFrame(() => onNextFrame(startTimeline));

  return {
    isActive: true,
    dismiss,
    cleanup() {
      if (disposed) return;
      disposed = true;
      clearScheduled();
      detachKeyListener();
    },
  };
}
