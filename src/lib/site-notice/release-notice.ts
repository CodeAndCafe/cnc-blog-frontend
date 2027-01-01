import type { IMobileAppRelease } from '@/lib/mobile-app/release';
import type { SeoLocale } from '@/lib/seo/site';

export interface ReleaseNotice {
  versionName: string;
  versionCode: number;
  downloadUrl: string;
  sizeBytes: number;
  publishedAt: string;
  highlight: string;
}

const SEEN_KEY = 'cnc-app-release-seen';
const CACHE_KEY = 'cnc-app-release-latest';
const PERMISSION_ASKED_KEY = 'cnc-browser-notifications-asked-at';
const DAY_MS = 24 * 60 * 60_000;
const ANNOUNCE_FOR_MS = 30 * DAY_MS;
const ASK_AGAIN_AFTER_MS = 30 * DAY_MS;

/** A tab that stays open asks again after this long. */
export const RELEASE_RECHECK_MS = 30 * 60_000;

function readItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked or full: the notice then shows again next time
  }
}

/** The app is Android only, so iPhone and iPad visitors never see the notice. */
export function isAppleMobile(userAgent: string, maxTouchPoints = 0): boolean {
  return (
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
  );
}

export function isAndroid(userAgent: string): boolean {
  return /Android/i.test(userAgent);
}

export function toReleaseNotice(
  release: IMobileAppRelease,
  locale: SeoLocale,
): ReleaseNotice {
  return {
    versionName: release.versionName,
    versionCode: release.versionCode,
    downloadUrl: release.downloadUrl,
    sizeBytes: release.sizeBytes,
    publishedAt: release.publishedAt,
    highlight: release.changelog[locale]?.[0] ?? '',
  };
}

export function shouldAnnounceRelease(
  release: Pick<ReleaseNotice, 'versionCode' | 'publishedAt'>,
  seenVersionCode: number,
  now: number,
): boolean {
  if (release.versionCode <= seenVersionCode) return false;
  const publishedMs = Date.parse(release.publishedAt);
  return Number.isNaN(publishedMs) || now - publishedMs < ANNOUNCE_FOR_MS;
}

export function readSeenVersionCode(): number {
  const value = Number(readItem(SEEN_KEY));
  return Number.isFinite(value) ? value : 0;
}

export function markReleaseSeen(versionCode: number): void {
  if (versionCode > readSeenVersionCode()) {
    writeItem(SEEN_KEY, String(versionCode));
  }
}

export function readCachedRelease(
  locale: SeoLocale,
  now: number,
): ReleaseNotice | null {
  try {
    const entry = JSON.parse(readItem(CACHE_KEY) ?? 'null') as {
      at: number;
      locale: string;
      release: ReleaseNotice;
    } | null;
    if (!entry || entry.locale !== locale) return null;
    const age = now - entry.at;
    if (!(age >= 0 && age < RELEASE_RECHECK_MS)) return null;
    const { release } = entry;
    return release.versionCode > 0 &&
      release.versionName &&
      release.downloadUrl.startsWith('https://')
      ? release
      : null;
  } catch {
    return null;
  }
}

export function cacheRelease(
  release: ReleaseNotice,
  locale: SeoLocale,
  now: number,
): void {
  writeItem(CACHE_KEY, JSON.stringify({ at: now, locale, release }));
}

export function formatMegabytes(bytes: number, locale: SeoLocale): string {
  const megabytes = (bytes / (1024 * 1024)).toFixed(1);
  return `${locale === 'vi' ? megabytes.replace('.', ',') : megabytes} MB`;
}

export function canAskForPermission(now: number): boolean {
  const askedAt = Number(readItem(PERMISSION_ASKED_KEY));
  return !(askedAt > 0) || now - askedAt > ASK_AGAIN_AFTER_MS;
}

export function markPermissionAsked(now: number): void {
  writeItem(PERMISSION_ASKED_KEY, String(now));
}
