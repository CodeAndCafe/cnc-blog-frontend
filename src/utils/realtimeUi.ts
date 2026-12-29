const INTL_LOCALE_MAP: Record<string, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
};

const SHORT_EN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const EDITORIAL_DATE_TIMEZONE = 'Asia/Ho_Chi_Minh';
const EDITORIAL_DATE_FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>();

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function parseValidDate(isoString?: string | null): Date | null {
  if (!isoString) return null;
  const parsed = new Date(isoString);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getEditorialDateFormatter(
  locale: 'vi' | 'en' | 'ja',
): Intl.DateTimeFormat {
  let formatter = EDITORIAL_DATE_FORMATTER_CACHE.get(locale);
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale], {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: EDITORIAL_DATE_TIMEZONE,
      });
    } catch {
      formatter = new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale], {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
    EDITORIAL_DATE_FORMATTER_CACHE.set(locale, formatter);
  }
  return formatter;
}

function resolveBaseLocale(raw?: string | null): 'vi' | 'en' | 'ja' {
  const base = (raw || 'vi').trim().toLowerCase().split(/[-_]/)[0];
  if (base === 'en' || base === 'ja') return base;
  return 'vi';
}

export function toIsoDateString(date?: string): string | undefined {
  const parsed = parseValidDate(date);
  return parsed ? parsed.toISOString() : undefined;
}

export function formatServerDate(date: string | Date): string {
  const parsed = date instanceof Date ? date : parseValidDate(date);
  if (!parsed || Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
}

/**
 * Format an ISO timestamp into a clean localized editorial date string.
 */
export function formatEditorialDate(isoString?: string, lang = 'vi'): string {
  const parsed = parseValidDate(isoString);
  if (!parsed) return '';
  const locale = resolveBaseLocale(lang);
  try {
    return getEditorialDateFormatter(locale).format(parsed);
  } catch {
    return `${parsed.getDate()} ${SHORT_EN_MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}`;
  }
}

/**
 * Format an ISO timestamp into concise localized relative time (vi / en / ja).
 */
export function formatRelativeTime(
  isoString: string,
  lang = 'vi',
  nowMs = Date.now(),
): string {
  const parsed = parseValidDate(isoString);
  if (!parsed) return '';

  const locale = resolveBaseLocale(lang);
  const diffSeconds = Math.floor((nowMs - parsed.getTime()) / 1000);
  if (diffSeconds < 45) {
    if (locale === 'en') return 'Just now';
    if (locale === 'ja') return 'たった今';
    return 'Vừa xong';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    if (locale === 'en') return `${diffMinutes}m`;
    if (locale === 'ja') return `${diffMinutes}分前`;
    return `${diffMinutes} phút`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    if (locale === 'en') return `${diffHours}h`;
    if (locale === 'ja') return `${diffHours}時間前`;
    return `${diffHours} giờ`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    if (locale === 'en') return `${diffDays}d`;
    if (locale === 'ja') return `${diffDays}日前`;
    return `${diffDays} ngày`;
  }

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) {
    if (locale === 'en') return `${diffWeeks}w`;
    if (locale === 'ja') return `${diffWeeks}週間前`;
    return `${diffWeeks} tuần`;
  }

  const y = parsed.getFullYear();
  const m = parsed.getMonth() + 1;
  const d = parsed.getDate();
  if (y === new Date(nowMs).getFullYear()) {
    if (locale === 'en') return `${SHORT_EN_MONTHS[m - 1]} ${d}`;
    if (locale === 'ja') return `${m}月${d}日`;
    return `${d} thg ${m}`;
  }

  if (locale === 'ja') return `${y}/${pad2(m)}/${pad2(d)}`;
  if (locale === 'en') return `${SHORT_EN_MONTHS[m - 1]} ${d}, ${y}`;
  return `${pad2(d)}/${pad2(m)}/${y}`;
}

export function formatRelativeTimeVi(
  isoString: string,
  nowMs = Date.now(),
): string {
  return formatRelativeTime(isoString, 'vi', nowMs);
}

export function formatFullTimestamp(isoString: string, lang = 'vi'): string {
  const parsed = parseValidDate(isoString);
  if (!parsed) return '';
  const locale = resolveBaseLocale(lang);
  const y = parsed.getFullYear();
  const m = parsed.getMonth() + 1;
  const d = parsed.getDate();
  const hh = pad2(parsed.getHours());
  const mm = pad2(parsed.getMinutes());
  if (locale === 'ja') return `${y}/${pad2(m)}/${pad2(d)} ${hh}:${mm}`;
  if (locale === 'en') return `${SHORT_EN_MONTHS[m - 1]} ${d}, ${y} ${hh}:${mm}`;
  return `${hh}:${mm}, ${pad2(d)}/${pad2(m)}/${y}`;
}

export function formatFullTimestampVi(isoString: string): string {
  return formatFullTimestamp(isoString, 'vi');
}

/**
 * Extract up to 2 uppercase initials from a full name or username.
 */
export function getAvatarInitials(name?: string | null): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';

  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export const FOCUS_COMMENT_EVENT = 'cnc-focus-comment';

export function dispatchFocusCommentEvent(commentId: string): void {
  if (typeof window === 'undefined' || !commentId) return;
  window.dispatchEvent(
    new CustomEvent<{ commentId: string }>(FOCUS_COMMENT_EVENT, {
      detail: { commentId },
    }),
  );
}
