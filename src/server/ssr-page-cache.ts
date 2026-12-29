import type { ICompiledNonceHtml } from '@/server/security-headers';

export interface ISsrPageCachePolicy {
  freshMs: number;
  staleMs: number;
  publicCacheControl: string;
  privateCacheControl: string;
  anonymousOnly?: boolean;
}

export interface ISsrPageCacheEntry {
  html: string;
  compiled?: ICompiledNonceHtml;
  stampedByteLength: number;
  byteLength: number;
  etag: string;
  contentType: string;
  freshUntil: number;
  staleUntil: number;
}

export interface ISsrPageCacheMatch {
  cacheKeyBase: string;
  policy: ISsrPageCachePolicy;
}

export interface ISsrPageCacheLookup {
  entry: ISsrPageCacheEntry;
  status: 'HIT' | 'STALE';
}

export const DEFAULT_SSR_CACHE_MAX_ENTRIES = 100;
export const DEFAULT_SSR_CACHE_MAX_BYTES = 32 * 1024 * 1024;
const MAX_CACHEABLE_HOME_PAGE = 500;
const MAX_CACHEABLE_BLOG_SLUG_LEN = 256;

const RESERVED_BLOG_SEGMENTS = new Set([
  'edit',
  'new',
  'opengraph-image',
  'twitter-image',
]);

export const HOME_PAGE_POLICY: ISsrPageCachePolicy = {
  freshMs: 30_000,
  staleMs: 10 * 60_000,
  publicCacheControl:
    'public, max-age=30, s-maxage=60, stale-while-revalidate=600',
  privateCacheControl: 'private, no-store',
  anonymousOnly: true,
};

export const BLOG_DETAIL_PAGE_POLICY: ISsrPageCachePolicy = {
  freshMs: 60_000,
  staleMs: 10 * 60_000,
  publicCacheControl:
    'public, max-age=60, s-maxage=120, stale-while-revalidate=600',
  privateCacheControl: 'private, no-store',
  anonymousOnly: true,
};

export const STATIC_LIKE_PAGE_POLICY: ISsrPageCachePolicy = {
  freshMs: 5 * 60_000,
  staleMs: 24 * 60 * 60_000,
  publicCacheControl:
    'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400',
  privateCacheControl: 'private, no-store',
  anonymousOnly: true,
};

function trimTrailingSlashes(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

function extractCacheableBlogSlug(trimmedPath: string): string | null {
  const match = /^\/blogs\/([^/]+)$/i.exec(trimmedPath);
  if (!match) {
    return null;
  }

  const segment = match[1];
  if (
    !segment ||
    segment.length > MAX_CACHEABLE_BLOG_SLUG_LEN ||
    segment.startsWith('.') ||
    segment.includes('..')
  ) {
    return null;
  }

  const lower = segment.toLowerCase();
  if (
    RESERVED_BLOG_SEGMENTS.has(lower) ||
    lower.includes('%2f') ||
    lower.includes('%5c')
  ) {
    return null;
  }

  return segment;
}

/**
 * Determine whether a GET/HEAD SSR request is eligible for bounded in-memory
 * SWR HTML caching.
 *
 * Eligible targets:
 * - `/` and canonical paginated `/?page=N` (2 <= N <= 500, no extra params)
 * - `/blogs/:slug` (single segment only, no query params, excludes `/edit` and OG routes)
 * - `/about` and `/app` (no query params)
 */
export function resolveSsrPageCacheMatch(
  pathname: string,
  search: string,
): ISsrPageCacheMatch | null {
  const trimmedPath = trimTrailingSlashes(pathname);
  const normalizedPath = trimmedPath.toLowerCase();

  if (normalizedPath === '/') {
    if (!search) {
      return { cacheKeyBase: '/', policy: HOME_PAGE_POLICY };
    }

    const params = new URLSearchParams(search);
    const entries = Array.from(params.entries());
    if (entries.length !== 1 || entries[0][0] !== 'page') {
      return null;
    }

    const rawPage = entries[0][1];
    if (!/^[1-9]\d*$/.test(rawPage)) {
      return null;
    }

    const page = Number.parseInt(rawPage, 10);
    if (!Number.isFinite(page) || page < 2 || page > MAX_CACHEABLE_HOME_PAGE) {
      return null;
    }

    return {
      cacheKeyBase: `/?page=${page}`,
      policy: HOME_PAGE_POLICY,
    };
  }

  if (search) {
    return null;
  }

  if (normalizedPath === '/app' || normalizedPath === '/about') {
    return {
      cacheKeyBase: normalizedPath,
      policy: STATIC_LIKE_PAGE_POLICY,
    };
  }

  const blogSlug = extractCacheableBlogSlug(trimmedPath);
  if (blogSlug) {
    return {
      cacheKeyBase: `/blogs/${blogSlug}`,
      policy: BLOG_DETAIL_PAGE_POLICY,
    };
  }

  return null;
}

/**
 * Resolve fallback Cache-Control policy for HTML responses that bypassed the
 * in-memory SSR cache (for example, requests with tracking query params or
 * authenticated requests that must receive `private, no-store`).
 */
export function resolveSsrFallbackCachePolicy(
  normalizedPath: string,
): ISsrPageCachePolicy | null {
  if (normalizedPath === '/') {
    return HOME_PAGE_POLICY;
  }
  if (normalizedPath === '/app' || normalizedPath === '/about') {
    return STATIC_LIKE_PAGE_POLICY;
  }
  if (extractCacheableBlogSlug(normalizedPath)) {
    return BLOG_DETAIL_PAGE_POLICY;
  }
  return null;
}

export interface ISsrPageLruCacheOptions {
  maxEntries?: number;
  maxBytes?: number;
}

/**
 * Bounded LRU + SWR cache for unstamped SSR HTML documents.
 * Uses Map insertion order to maintain O(1) recency updates and eviction,
 * capped by both entry count and aggregate UTF-8 byte size.
 */
export class SsrPageLruCache {
  private readonly maxEntries: number;
  private readonly maxBytes: number;
  private readonly entries = new Map<string, ISsrPageCacheEntry>();
  private totalBytes = 0;

  constructor(options?: ISsrPageLruCacheOptions) {
    this.maxEntries = Math.max(
      1,
      Math.floor(options?.maxEntries ?? DEFAULT_SSR_CACHE_MAX_ENTRIES),
    );
    this.maxBytes = Math.max(
      1024,
      Math.floor(options?.maxBytes ?? DEFAULT_SSR_CACHE_MAX_BYTES),
    );
  }

  get size(): number {
    return this.entries.size;
  }

  get bytes(): number {
    return this.totalBytes;
  }

  get(key: string, now = Date.now()): ISsrPageCacheLookup | null {
    const entry = this.entries.get(key);
    if (!entry) {
      return null;
    }

    if (now >= entry.staleUntil) {
      this.entries.delete(key);
      this.totalBytes = Math.max(0, this.totalBytes - entry.byteLength);
      return null;
    }

    // Refresh LRU recency
    this.entries.delete(key);
    this.entries.set(key, entry);

    return {
      entry,
      status: now < entry.freshUntil ? 'HIT' : 'STALE',
    };
  }

  set(key: string, entry: ISsrPageCacheEntry, now = Date.now()): void {
    if (entry.byteLength > this.maxBytes) {
      return;
    }

    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.totalBytes = Math.max(0, this.totalBytes - existing.byteLength);
    }

    if (
      this.entries.size >= this.maxEntries ||
      this.totalBytes + entry.byteLength > this.maxBytes
    ) {
      this.purgeExpired(now);
    }

    while (
      this.entries.size >= this.maxEntries ||
      (this.totalBytes + entry.byteLength > this.maxBytes &&
        this.entries.size > 0)
    ) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      if (oldest) {
        this.totalBytes = Math.max(0, this.totalBytes - oldest.byteLength);
      }
    }

    this.entries.set(key, entry);
    this.totalBytes += entry.byteLength;
  }

  delete(key: string): boolean {
    const existing = this.entries.get(key);
    if (!existing) {
      return false;
    }
    this.entries.delete(key);
    this.totalBytes = Math.max(0, this.totalBytes - existing.byteLength);
    return true;
  }

  clear(): void {
    this.entries.clear();
    this.totalBytes = 0;
  }

  private purgeExpired(now: number): void {
    this.entries.forEach((entry, entryKey) => {
      if (now >= entry.staleUntil) {
        this.entries.delete(entryKey);
        this.totalBytes = Math.max(0, this.totalBytes - entry.byteLength);
      }
    });
  }
}
