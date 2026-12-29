import {
  compressBytesSync,
  COMPRESSION_MIN_BYTES,
  PRECOMPRESSED_BROTLI_QUALITY,
} from '@/server/http-compression';
import type { ICompiledNonceHtml } from '@/server/security-headers';

export interface ISsrPageCachePolicy {
  freshMs: number;
  staleMs: number;
  publicCacheControl: string;
  privateCacheControl: string;
  anonymousOnly?: boolean;
}

export interface ISsrPagePrecompressedBuffers {
  br?: Uint8Array;
  gzip?: Uint8Array;
}

export interface ISsrPageCacheEntry {
  html: string;
  compiled?: ICompiledNonceHtml;
  precompressed?: ISsrPagePrecompressedBuffers;
  stampedByteLength: number;
  byteLength: number;
  etag: string;
  contentType: string;
  freshUntil: number;
  staleUntil: number;
}

/**
 * Precompress a static (zero-nonce-slot) HTML byte buffer into Brotli and Gzip
 * buffers once on cache fill so subsequent cache hits avoid re-compression.
 */
export function buildPrecompressedHtmlBuffers(
  bytes: Uint8Array,
): ISsrPagePrecompressedBuffers | undefined {
  if (bytes.byteLength < COMPRESSION_MIN_BYTES) {
    return undefined;
  }
  const br = compressBytesSync(bytes, 'br', {
    brotliQuality: PRECOMPRESSED_BROTLI_QUALITY,
  });
  const gzip = compressBytesSync(bytes, 'gzip');
  const out: ISsrPagePrecompressedBuffers = {};
  if (br.byteLength < bytes.byteLength) {
    out.br = br;
  }
  if (gzip.byteLength < bytes.byteLength) {
    out.gzip = gzip;
  }
  return out.br || out.gzip ? out : undefined;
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
export const SSR_SUPPORTED_LOCALES = ['vi', 'en', 'ja'] as const;
const MAX_CACHEABLE_HOME_PAGE = 500;
const MAX_CACHEABLE_BLOG_SLUG_LEN = 256;
const SSR_PAGE_CACHE_SINGLETON_KEY = Symbol.for('cnc.ssr.page.cache.v1');
const SSR_LOCALE_EVICT_STATUSES = new Set([301, 302, 307, 308, 404, 410]);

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
  private epoch = 0;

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

  get invalidationEpoch(): number {
    return this.epoch;
  }

  bumpInvalidationEpoch(): number {
    this.epoch += 1;
    return this.epoch;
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

  deleteWhere(predicate: (key: string) => boolean): number {
    let removed = 0;
    this.entries.forEach((entry, entryKey) => {
      if (predicate(entryKey)) {
        this.entries.delete(entryKey);
        this.totalBytes = Math.max(0, this.totalBytes - entry.byteLength);
        removed += 1;
      }
    });
    return removed;
  }

  clear(): void {
    this.entries.clear();
    this.totalBytes = 0;
    this.epoch += 1;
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

/**
 * Return the process-wide shared SSR page LRU cache singleton so `src/server.ts`
 * and server functions (`src/server/loaders.ts`) always operate on the exact same
 * instance across chunk boundaries.
 */
export function getSharedSsrPageCache(): SsrPageLruCache {
  const globalObj = globalThis as Record<symbol, SsrPageLruCache | undefined>;
  if (!globalObj[SSR_PAGE_CACHE_SINGLETON_KEY]) {
    globalObj[SSR_PAGE_CACHE_SINGLETON_KEY] = new SsrPageLruCache({
      maxEntries: DEFAULT_SSR_CACHE_MAX_ENTRIES,
      maxBytes: DEFAULT_SSR_CACHE_MAX_BYTES,
    });
  }
  return globalObj[SSR_PAGE_CACHE_SINGLETON_KEY];
}

function normalizeBlogRefVariants(
  slugs: ReadonlyArray<string | null | undefined>,
): Set<string> {
  const variants = new Set<string>();
  for (const raw of slugs) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    variants.add(trimmed.toLowerCase());
    variants.add(encodeURIComponent(trimmed).toLowerCase());
    try {
      const decoded = decodeURIComponent(trimmed).trim();
      if (decoded) {
        variants.add(decoded.toLowerCase());
        variants.add(encodeURIComponent(decoded).toLowerCase());
      }
    } catch {
      // Ignore malformed percent-encoding
    }
  }
  return variants;
}

/**
 * Evict stale SSR HTML entries when a revalidation or route render returns a
 * non-200 HTTP status (for example 308 Permanent Redirect after a slug rename
 * or 404/410 after soft-delete).
 */
export function evictSsrCacheOnNonOkResponse(
  cache: SsrPageLruCache,
  cacheKey: string,
  status: number,
  cacheKeyBase?: string,
): number {
  if (status === 200) {
    return 0;
  }

  let removed = cache.delete(cacheKey) ? 1 : 0;
  if (cacheKeyBase && SSR_LOCALE_EVICT_STATUSES.has(status)) {
    for (const locale of SSR_SUPPORTED_LOCALES) {
      const siblingKey = `${cacheKeyBase}:${locale}`;
      if (siblingKey !== cacheKey && cache.delete(siblingKey)) {
        removed += 1;
      }
    }
  }
  return removed;
}

/**
 * Purge cached SSR HTML for the given post slugs across all locales (`vi`, `en`, `ja`)
 * as well as the homepage `/` and all paginated `/?page=*` entries across all locales.
 */
export function invalidateSsrPostCache(
  slugs: ReadonlyArray<string | null | undefined>,
  cache: SsrPageLruCache = getSharedSsrPageCache(),
): number {
  cache.bumpInvalidationEpoch();
  const targetVariants = normalizeBlogRefVariants(slugs);

  return cache.deleteWhere((key) => {
    if (key.startsWith('/:') || key.startsWith('/?page=')) {
      return true;
    }

    if (targetVariants.size === 0 || !key.startsWith('/blogs/')) {
      return false;
    }

    const localeSep = key.lastIndexOf(':');
    const pathPart = localeSep >= 0 ? key.slice(0, localeSep) : key;
    const rawSegment = pathPart.slice('/blogs/'.length).trim();
    if (!rawSegment) {
      return false;
    }

    if (targetVariants.has(rawSegment.toLowerCase())) {
      return true;
    }

    try {
      const decoded = decodeURIComponent(rawSegment).trim().toLowerCase();
      if (decoded && targetVariants.has(decoded)) {
        return true;
      }
    } catch {
      // Ignore malformed percent-encoding
    }

    return false;
  });
}
