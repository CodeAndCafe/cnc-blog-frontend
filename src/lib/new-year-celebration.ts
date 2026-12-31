export type NewYearLocale = 'vi' | 'en' | 'ja';

export type NewYearStage = 'enter' | 'sweep' | 'roll' | 'celebrate' | 'exit';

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
  isPreview: boolean;
  reducedMotion: boolean;
  manualExit: boolean;
}

export interface NewYearParticleSpec {
  id: number;
  kind: 'ribbon' | 'spark';
  tone: 'gold' | 'amber' | 'crimson' | 'emerald';
  tx: number;
  ty: number;
  rot: number;
  delayMs: number;
  durationMs: number;
  scale: number;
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

export const NEW_YEAR_TIMELINE_MS = {
  sweepStart: 850,
  rollStart: 1500,
  celebrateStart: 2950,
  exitStart: 4550,
  unmountAt: 5200,
  manualExitDuration: 260,
} as const;

export const NEW_YEAR_REDUCED_TIMELINE_MS = {
  celebrateStart: 650,
  exitStart: 1850,
  unmountAt: 2200,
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

/**
 * Build a mechanical odometer digit reel starting at `oldDigit`, spinning
 * through `extraRevolutions` full 0..9 cycles, and landing cleanly on `newDigit`.
 */
export function buildReelSequence(
  oldDigit: string,
  newDigit: string,
  extraRevolutions = 1,
): string[] {
  const start = Number.parseInt(oldDigit, 10);
  const target = Number.parseInt(newDigit, 10);
  if (Number.isNaN(start) || Number.isNaN(target)) {
    return [oldDigit, newDigit];
  }
  if (oldDigit === newDigit) {
    return [newDigit];
  }

  const spins = Math.max(0, Math.trunc(extraRevolutions));
  const forwardDelta = (target - start + 10) % 10 || 10;
  const totalSteps = spins * 10 + forwardDelta;
  const sequence: string[] = [];
  for (let step = 0; step <= totalSteps; step += 1) {
    sequence.push(String((start + step) % 10));
  }
  return sequence;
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
      greeting: `Happy New Year ${newYear}!`,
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
      greeting: `あけましておめでとう ${newYear}！`,
      subtitle: 'Code & Cafe と輝く一年の幕開けを',
      skip: 'スキップ',
      skipAria: '新年のイントロアニメーションをスキップ',
    };
  }
  return {
    ariaLabel: `Chúc Mừng Năm Mới ${newYear}`,
    farewell: `Tạm biệt ${oldYear}`,
    welcomeBadge: `Chào ${newYear}`,
    greeting: `Chúc Mừng Năm Mới ${newYear}!`,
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

const PARTICLE_TONES: ReadonlyArray<NewYearParticleSpec['tone']> = [
  'gold',
  'amber',
  'crimson',
  'gold',
  'emerald',
  'gold',
  'amber',
];

/**
 * Deterministic GPU-friendly radial burst specs (zero Math.random during render).
 */
export const NEW_YEAR_PARTICLES: ReadonlyArray<NewYearParticleSpec> =
  Array.from({ length: 28 }, (_, index) => {
    const angle = (index / 28) * Math.PI * 2 + (index % 3) * 0.08;
    const ringRadius = 118 + (index % 4) * 46;
    const tx = Math.round(Math.cos(angle) * ringRadius * 1.32);
    const ty = Math.round(Math.sin(angle) * ringRadius * 0.92 - 16);
    const rot = Math.round(((index * 67) % 360) - 180);
    const kind: NewYearParticleSpec['kind'] =
      index % 3 === 0 ? 'spark' : 'ribbon';
    const tone = PARTICLE_TONES[index % PARTICLE_TONES.length];
    const delayMs = (index % 7) * 32;
    const durationMs = 1280 + (index % 5) * 140;
    const scale = Number((0.76 + (index % 4) * 0.16).toFixed(2));

    return {
      id: index,
      kind,
      tone,
      tx,
      ty,
      rot,
      delayMs,
      durationMs,
      scale,
    };
  });

/**
 * Framework-agnostic lifecycle controller for NewYearCelebrationOverlay.
 * Evaluates trigger conditions, marks seen immediately for real Jan 1 runs,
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

  if (!isPreview) {
    markNewYearCelebrationSeen(transition.newYear, effectiveStorage);
  }

  const timerIds = new Set<number>();
  const rafIds = new Set<number>();
  let disposed = false;
  let exiting = false;

  const clearScheduled = () => {
    timerIds.forEach((id) => {
      host.clearTimeout(id);
    });
    timerIds.clear();
    if (typeof host.cancelAnimationFrame === 'function') {
      const cancelRaf = host.cancelAnimationFrame;
      rafIds.forEach((id) => {
        cancelRaf(id);
      });
    }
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
    options.onStateChange({
      transition,
      stage,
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

  host.addEventListener?.('keydown', onKeyDown);
  emitStage('enter');

  if (reducedMotion) {
    schedule(() => emitStage('celebrate'), NEW_YEAR_REDUCED_TIMELINE_MS.celebrateStart);
    schedule(() => {
      exiting = true;
      detachKeyListener();
      emitStage('exit');
    }, NEW_YEAR_REDUCED_TIMELINE_MS.exitStart);
    schedule(finishAndUnmount, NEW_YEAR_REDUCED_TIMELINE_MS.unmountAt);
  } else {
    schedule(() => emitStage('sweep'), NEW_YEAR_TIMELINE_MS.sweepStart);
    schedule(() => emitStage('roll'), NEW_YEAR_TIMELINE_MS.rollStart);
    schedule(() => emitStage('celebrate'), NEW_YEAR_TIMELINE_MS.celebrateStart);
    schedule(() => {
      exiting = true;
      detachKeyListener();
      emitStage('exit');
    }, NEW_YEAR_TIMELINE_MS.exitStart);
    schedule(finishAndUnmount, NEW_YEAR_TIMELINE_MS.unmountAt);
  }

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
