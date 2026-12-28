import dayjs from 'dayjs';

const INTL_LOCALE_MAP: Record<string, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
};

const EDITORIAL_DATE_TIMEZONE = 'Asia/Ho_Chi_Minh';
const EDITORIAL_DATE_FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>();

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

/**
 * Format an ISO timestamp into a clean localized editorial date string.
 */
export function formatEditorialDate(isoString?: string, lang = 'vi'): string {
  if (!isoString) return '';
  const parsed = dayjs(isoString);
  if (!parsed.isValid()) return '';
  const locale = resolveBaseLocale(lang);
  try {
    return getEditorialDateFormatter(locale).format(parsed.toDate());
  } catch {
    return parsed.format('dddd, D MMM YYYY');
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
  if (!isoString) return '';
  const parsed = dayjs(isoString);
  if (!parsed.isValid()) return '';

  const locale = resolveBaseLocale(lang);
  const diffSeconds = Math.floor((nowMs - parsed.valueOf()) / 1000);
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

  if (parsed.year() === dayjs(nowMs).year()) {
    if (locale === 'en') return parsed.format('MMM D');
    if (locale === 'ja') return parsed.format('M月D日');
    return parsed.format('D [thg] M');
  }

  if (locale === 'ja') return parsed.format('YYYY/MM/DD');
  if (locale === 'en') return parsed.format('MMM D, YYYY');
  return parsed.format('DD/MM/YYYY');
}

export function formatRelativeTimeVi(
  isoString: string,
  nowMs = Date.now(),
): string {
  return formatRelativeTime(isoString, 'vi', nowMs);
}

export function formatFullTimestamp(isoString: string, lang = 'vi'): string {
  if (!isoString) return '';
  const parsed = dayjs(isoString);
  if (!parsed.isValid()) return '';
  const locale = resolveBaseLocale(lang);
  if (locale === 'ja') return parsed.format('YYYY/MM/DD HH:mm');
  if (locale === 'en') return parsed.format('MMM D, YYYY HH:mm');
  return parsed.format('HH:mm, DD/MM/YYYY');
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
