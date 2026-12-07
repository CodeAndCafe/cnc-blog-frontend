import {
  getRuntimeApiUrl,
  getRuntimeAppUrl,
  getRuntimeSsoAccountUrl,
  IRuntimeConfig,
} from '@/lib/runtime-config';

export const SITE_NAME = 'Code & Cafe';
export const SITE_SHORT_NAME = 'Code & Cafe';
export const SITE_TAGLINE = 'Brewing Ideas. Building Futures.';
export const SITE_DESCRIPTION =
  'Code & Cafe — Brewing Ideas. Building Futures. Technical blog, software engineering insights, and interactive developer CVs.';
export const DEFAULT_SITE_URL = 'https://codeandcafe.com';

/**
 * Route slugs reserved by frontend/backend system paths that cannot resolve as public CV usernames.
 * Kept in strict parity with backend `models/cv.rs` (`RESERVED_USERNAMES`).
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'login',
  'create-account',
  'forgot-password',
  'about',
  'new-post',
  'blogs',
  'cv-studio',
  'interviews',
  'profile',
  'settings',
  'api',
  'auth',
  'images',
  'health',
  'me',
  '_next',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  'manifest.webmanifest',
  'manifest.json',
  'icon.png',
  'apple-icon.png',
  'opengraph-image',
  'twitter-image',
  'messenger',
  'runtime-env.js',
  'brand',
  'icons',
]);

/**
 * Returns `true` if `username` is empty/whitespace or matches a reserved route segment (ASCII case-insensitive).
 */
export function isReservedUsername(username: string): boolean {
  const normalized = (username || '').trim().toLowerCase();
  if (!normalized) {
    return true;
  }
  return RESERVED_USERNAMES.has(normalized);
}

/**
 * Resolve runtime configuration dynamically on the server for inline script injection.
 */
export function getServerRuntimeConfig(): IRuntimeConfig {
  return {
    apiUrl: getRuntimeApiUrl(),
    appUrl: getRuntimeAppUrl(),
    ssoAccountUrl: getRuntimeSsoAccountUrl(),
  };
}

/**
 * Resolve canonical site origin dynamically at request time with safe fallback to `DEFAULT_SITE_URL`.
 */
export function getSiteUrl(): string {
  const raw = getRuntimeAppUrl();
  if (!raw) {
    return DEFAULT_SITE_URL;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw.replace(/\/+$/, '');
    }
  } catch {
    // Fall back to canonical default site URL when runtime env is unset or invalid
  }

  return DEFAULT_SITE_URL;
}

/**
 * Convert a site-relative path (or already-absolute http/https URL) into an absolute URL on the canonical origin.
 */
export function toAbsoluteUrl(path: string): string {
  const base = getSiteUrl();
  const trimmed = (path || '').trim();

  if (!trimmed || trimmed === '/') {
    return `${base}/`;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      return `${base}/`;
    }
  }

  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${normalized}`;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Resolve a media URL to a safe absolute `http(s)://` URL suitable for OpenGraph, Twitter Cards, and JSON-LD.
 * Converts backend-relative `/images/...` paths against `getRuntimeApiUrl()` and site-relative paths against `getSiteUrl()`.
 */
export function resolveAbsoluteMediaUrl(
  raw?: string | null,
): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || hasControlChars(trimmed)) {
    return undefined;
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return undefined;
    }

    if (trimmed.startsWith('/images/')) {
      const apiBase = getRuntimeApiUrl();
      if (apiBase) {
        try {
          const parsedApi = new URL(apiBase);
          if (
            parsedApi.protocol === 'http:' ||
            parsedApi.protocol === 'https:'
          ) {
            return `${apiBase.replace(/\/+$/, '')}${trimmed}`;
          }
        } catch {
          // Fall back to site origin if API URL is malformed
        }
      }
    }

    return `${getSiteUrl()}${trimmed}`;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      return undefined;
    }
  }

  return undefined;
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
};

function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g,
    (match, entity: string) => {
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const codePoint = Number.parseInt(entity.slice(2), 16);
        if (
          Number.isFinite(codePoint) &&
          codePoint > 0 &&
          codePoint <= 0x10ffff
        ) {
          return String.fromCodePoint(codePoint);
        }
        return match;
      }

      if (entity.startsWith('#')) {
        const codePoint = Number.parseInt(entity.slice(1), 10);
        if (
          Number.isFinite(codePoint) &&
          codePoint > 0 &&
          codePoint <= 0x10ffff
        ) {
          return String.fromCodePoint(codePoint);
        }
        return match;
      }

      return NAMED_HTML_ENTITIES[entity.toLowerCase()] ?? match;
    },
  );
}

/**
 * Strip HTML tags, scripts/styles, and decode common entities into normalized plain text.
 */
export function stripHtml(html?: string | null): string {
  if (!html) return '';

  const withoutScripts = html
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|hr)\s*\/?>/gi, ' ')
    .replace(
      /<\/(p|div|section|article|header|footer|li|ul|ol|h[1-6]|blockquote|pre|tr|td|th)>/gi,
      ' ',
    )
    .replace(/<[^>]+>/g, '');

  return decodeHtmlEntities(withoutScripts).replace(/\s+/g, ' ').trim();
}

/**
 * Truncate plain text to a clean SEO meta description length without splitting words mid-token.
 */
export function truncateDescription(text: string, maxLen = 160): string {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized || maxLen <= 0) {
    return '';
  }

  if (normalized.length <= maxLen) {
    return normalized;
  }

  if (maxLen === 1) {
    return '…';
  }

  const sliceLimit = maxLen - 1;
  let candidate = normalized.slice(0, sliceLimit);
  const lastSpace = candidate.lastIndexOf(' ');

  if (lastSpace > Math.floor(sliceLimit * 0.6)) {
    candidate = candidate.slice(0, lastSpace);
  }

  candidate = candidate.replace(/[\s,.;:!?-]+$/, '').trim();
  if (!candidate) {
    candidate = normalized.slice(0, sliceLimit).trim();
  }

  return `${candidate}…`;
}
