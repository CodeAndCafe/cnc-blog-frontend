import { getRuntimeApiUrl, readServerRuntimeEnv } from '@/lib/runtime-config';
import { isReservedUsername } from '@/lib/seo/site';

import {
  BoundedNegativeTtlCache,
  DEFAULT_CV_NOT_FOUND_MAX_ENTRIES,
  DEFAULT_CV_NOT_FOUND_TTL_MS,
} from '@/server/cv-not-found-cache';

import type { ICvEnvelopeResponse } from '@/types/model/cv';
import type {
  IPostItem,
  IPostItemDetail,
  IPostList,
} from '@/types/model/posts';

const DEFAULT_FETCH_TIMEOUT_MS = 5000;
const FALLBACK_CV_SCAN_PAGE_SIZE = 100;
const FALLBACK_CV_SCAN_MAX_PAGES = 10;
const PUBLIC_GET_FRESH_TTL_MS = 30_000;
const PUBLIC_GET_STALE_TTL_MS = 5 * 60_000;
const POST_LIST_FRESH_TTL_MS = 30_000;
const POST_LIST_STALE_TTL_MS = 10 * 60_000;
const POST_DETAIL_FRESH_TTL_MS = 60_000;
const POST_DETAIL_STALE_TTL_MS = 10 * 60_000;
const PUBLIC_GET_CACHE_MAX_ENTRIES = 150;
const RECENT_POSTS_CANONICAL_PAGE_SIZE = 6;

interface ICacheEntry {
  freshUntil: number;
  staleUntil: number;
  etag?: string;
  result: IFetchJsonResult<unknown>;
}

interface ICacheTtlOptions {
  freshMs?: number;
  staleMs?: number;
}

interface IServerFetchCacheState {
  publicGetCache: Map<string, ICacheEntry>;
  inflightPublicGetRequests: Map<string, Promise<IFetchJsonResult<unknown>>>;
  cvNotFoundCache: BoundedNegativeTtlCache;
  epoch: number;
}

const SERVER_FETCH_CACHE_KEY = Symbol.for('cnc.server.fetch.cache.v1');

function getServerFetchCacheState(): IServerFetchCacheState {
  const globalObj = globalThis as Record<
    symbol,
    IServerFetchCacheState | undefined
  >;
  if (!globalObj[SERVER_FETCH_CACHE_KEY]) {
    globalObj[SERVER_FETCH_CACHE_KEY] = {
      publicGetCache: new Map<string, ICacheEntry>(),
      inflightPublicGetRequests: new Map<
        string,
        Promise<IFetchJsonResult<unknown>>
      >(),
      cvNotFoundCache: new BoundedNegativeTtlCache(
        DEFAULT_CV_NOT_FOUND_MAX_ENTRIES,
      ),
      epoch: 0,
    };
  }
  if (!globalObj[SERVER_FETCH_CACHE_KEY].cvNotFoundCache) {
    globalObj[SERVER_FETCH_CACHE_KEY].cvNotFoundCache =
      new BoundedNegativeTtlCache(DEFAULT_CV_NOT_FOUND_MAX_ENTRIES);
  }
  return globalObj[SERVER_FETCH_CACHE_KEY];
}

const serverFetchCacheState = getServerFetchCacheState();
const publicGetCache = serverFetchCacheState.publicGetCache;
const inflightPublicGetRequests =
  serverFetchCacheState.inflightPublicGetRequests;
const cvNotFoundCache = serverFetchCacheState.cvNotFoundCache;

/**
 * Resolve the backend API origin for server-to-server SSR fetches.
 * Prefers `INTERNAL_API_URL` (for low-latency container/loopback networking
 * that bypasses public edge round-trips) when configured with a valid http(s)
 * origin, and falls back cleanly to `getRuntimeApiUrl()`.
 */
export function resolveServerApiUrl(): string {
  if (typeof window === 'undefined') {
    const internalRaw = readServerRuntimeEnv('INTERNAL_API_URL')
      .trim()
      .replace(/\/+$/, '');
    if (internalRaw) {
      try {
        const parsed = new URL(internalRaw);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          return internalRaw;
        }
      } catch {
        // Ignore malformed INTERNAL_API_URL and fall back to public API URL
      }
    }
  }
  return getRuntimeApiUrl();
}

/**
 * Clear in-memory server fetch cache and singleflight tracking (intended for unit tests).
 */
export function clearServerFetchCache(): void {
  serverFetchCacheState.epoch += 1;
  publicGetCache.clear();
  inflightPublicGetRequests.clear();
  cvNotFoundCache.clear();
}

/**
 * Invalidate both positive and negative (404) CV server cache entries for a
 * username (or all CV entries when omitted) on CV/user profile mutations.
 */
export function invalidateServerCvCache(username?: string): void {
  const clean = (username || '').trim().toLowerCase();
  if (!clean) {
    cvNotFoundCache.clear();
    publicGetCache.forEach((_entry, url) => {
      if (url.toLowerCase().includes('/api/cv')) {
        publicGetCache.delete(url);
      }
    });
    return;
  }
  cvNotFoundCache.delete(clean);
  const encoded = encodeURIComponent(clean);
  publicGetCache.forEach((_entry, url) => {
    const lower = url.toLowerCase();
    if (
      lower.includes(`/api/cv/${clean}`) ||
      lower.includes(`/api/cv/${encoded}`) ||
      lower.endsWith('/api/cv')
    ) {
      publicGetCache.delete(url);
    }
  });
}

function normalizeServerPostRefVariants(
  refs: ReadonlyArray<string | null | undefined>,
): Set<string> {
  const targets = new Set<string>();
  for (const raw of refs) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    targets.add(trimmed.toLowerCase());
    targets.add(encodeURIComponent(trimmed).toLowerCase());
    try {
      const decoded = decodeURIComponent(trimmed).trim();
      if (decoded) {
        targets.add(decoded.toLowerCase());
        targets.add(encodeURIComponent(decoded).toLowerCase());
      }
    } catch {
      // Ignore malformed percent-encoding
    }
  }
  return targets;
}

type ParsedServerPostUrl =
  | { kind: 'list' }
  | { kind: 'detail'; rawSegment: string; decodedSegment: string }
  | { kind: 'other' };

function parseServerPostUrl(url: string): ParsedServerPostUrl {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    const queryIdx = url.indexOf('?');
    pathname = queryIdx >= 0 ? url.slice(0, queryIdx) : url;
  }

  const normalizedPath = pathname.replace(/\/+$/, '');
  const lowerPath = normalizedPath.toLowerCase();

  // Paginated post lists / recent posts / sitemap / RSS fetches
  if (lowerPath === '/api/posts' || lowerPath.endsWith('/api/posts')) {
    return { kind: 'list' };
  }

  const marker = '/api/posts/';
  const markerIdx = lowerPath.lastIndexOf(marker);
  if (markerIdx === -1) {
    return { kind: 'other' };
  }

  const rawSegment = normalizedPath.slice(markerIdx + marker.length).trim();
  if (!rawSegment || rawSegment.includes('/')) {
    return { kind: 'other' };
  }

  let decodedSegment = rawSegment;
  try {
    const decoded = decodeURIComponent(rawSegment).trim();
    if (decoded) {
      decodedSegment = decoded;
    }
  } catch {
    // Ignore malformed percent-encoding
  }

  return { kind: 'detail', rawSegment, decodedSegment };
}

function cachedPostPayloadMatchesRefs(
  entry: ICacheEntry,
  targetRefs: Set<string>,
): boolean {
  if (targetRefs.size === 0) {
    return false;
  }
  const data = entry.result?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return false;
  }
  const post = data as Partial<
    Pick<IPostItemDetail, 'id' | '_id' | 'post_id' | 'slug'>
  >;
  const fields = [post.id, post._id, post.post_id, post.slug];
  for (const raw of fields) {
    if (raw === undefined || raw === null) continue;
    const trimmed = String(raw).trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (targetRefs.has(lower)) {
      return true;
    }
    if (targetRefs.has(encodeURIComponent(trimmed).toLowerCase())) {
      return true;
    }
  }
  return false;
}

function isMatchingServerPostDetailEntry(
  parsed: Extract<ParsedServerPostUrl, { kind: 'detail' }>,
  entry: ICacheEntry | undefined,
  targetRefs: Set<string>,
  evictAllDetails: boolean,
): boolean {
  if (evictAllDetails) {
    return true;
  }
  if (
    targetRefs.has(parsed.rawSegment.toLowerCase()) ||
    targetRefs.has(parsed.decodedSegment.toLowerCase())
  ) {
    return true;
  }
  if (entry && cachedPostPayloadMatchesRefs(entry, targetRefs)) {
    return true;
  }
  return false;
}

/**
 * Discover any cached historical post detail slug segments in `publicGetCache`
 * whose payload (`id`, `_id`, `post_id`, `slug`) matches any of `refs`, so
 * multi-layer invalidation can also purge those aliases from SSR caches.
 */
export function collectCachedPostSlugsForRefs(
  refs: ReadonlyArray<string | null | undefined>,
): string[] {
  const targetRefs = normalizeServerPostRefVariants(refs);
  if (targetRefs.size === 0) {
    return [];
  }

  const seen = new Set<string>();
  const discovered: string[] = [];
  publicGetCache.forEach((entry, url) => {
    const parsed = parseServerPostUrl(url);
    if (parsed.kind !== 'detail') {
      return;
    }
    if (!cachedPostPayloadMatchesRefs(entry, targetRefs)) {
      return;
    }
    const candidate = parsed.decodedSegment;
    const key = candidate.toLowerCase();
    if (candidate && !seen.has(key)) {
      seen.add(key);
      discovered.push(candidate);
    }
  });
  return discovered;
}

/**
 * Invalidate server-side `fetchPostBySlugServer` LRU cache entries for the given
 * post refs (`oldSlug`, `newSlug`, `postId`) by BOTH URL segment AND cached payload
 * identity (`id`, `_id`, `post_id`, `slug`), as well as all post list/recent/sitemap/RSS
 * list caches (`/api/posts?...`) and in-flight post detail/list requests.
 */
export function invalidateServerPostFetchCache(
  refs?: ReadonlyArray<string | null | undefined>,
): number {
  serverFetchCacheState.epoch += 1;
  const targetRefs = refs
    ? normalizeServerPostRefVariants(refs)
    : new Set<string>();
  const evictAllDetails = !refs || refs.length === 0;

  let removed = 0;
  publicGetCache.forEach((entry, url) => {
    const parsed = parseServerPostUrl(url);
    if (
      parsed.kind === 'list' ||
      (parsed.kind === 'detail' &&
        isMatchingServerPostDetailEntry(
          parsed,
          entry,
          targetRefs,
          evictAllDetails,
        ))
    ) {
      publicGetCache.delete(url);
      removed += 1;
    }
  });

  // Evict all in-flight post list and post detail requests so an in-flight
  // historical-slug fetch (whose payload id is not yet known) cannot be joined
  // after a mutation.
  inflightPublicGetRequests.forEach((_promise, url) => {
    const parsed = parseServerPostUrl(url);
    if (parsed.kind === 'list' || parsed.kind === 'detail') {
      inflightPublicGetRequests.delete(url);
    }
  });

  return removed;
}

/**
 * Verify a bearer session token against the backend `/api/users/profile` endpoint
 * (used by authenticated server functions such as post cache invalidation).
 */
export async function verifyServerAuthSessionToken(
  token: string,
  timeoutMs = 2000,
): Promise<boolean> {
  const cleanToken = (token || '').trim();
  if (!cleanToken) {
    return false;
  }

  const apiUrl = resolveServerApiUrl();
  if (!apiUrl) {
    return false;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(`${apiUrl}/api/users/profile`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${cleanToken}`,
      },
      cache: 'no-store',
      signal: controller.signal,
    });
    void response.body?.cancel().catch(() => undefined);
    return response.status === 200;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function writePublicGetCache<T>(
  key: string,
  result: IFetchJsonResult<T>,
  etag?: string,
  ttl?: ICacheTtlOptions,
) {
  if (!result.ok || result.data === null) {
    return;
  }

  const freshMs =
    ttl?.freshMs !== undefined && ttl.freshMs > 0
      ? ttl.freshMs
      : PUBLIC_GET_FRESH_TTL_MS;
  const rawStaleMs =
    ttl?.staleMs !== undefined && ttl.staleMs > 0
      ? ttl.staleMs
      : PUBLIC_GET_STALE_TTL_MS;
  const staleMs = Math.max(freshMs, rawStaleMs);

  const now = Date.now();
  if (publicGetCache.has(key)) {
    publicGetCache.delete(key);
  } else if (publicGetCache.size >= PUBLIC_GET_CACHE_MAX_ENTRIES) {
    publicGetCache.forEach((entry, entryKey) => {
      if (now >= entry.staleUntil) {
        publicGetCache.delete(entryKey);
      }
    });
    while (publicGetCache.size >= PUBLIC_GET_CACHE_MAX_ENTRIES) {
      const oldestKey = publicGetCache.keys().next().value;
      if (oldestKey === undefined) break;
      publicGetCache.delete(oldestKey);
    }
  }

  publicGetCache.set(key, {
    freshUntil: now + freshMs,
    staleUntil: now + staleMs,
    etag,
    result,
  });
}

async function revalidatePublicJson<T>(
  url: string,
  timeoutMs: number,
  existingEntry?: ICacheEntry,
  ttl?: ICacheTtlOptions,
): Promise<IFetchJsonResult<T>> {
  const startEpoch = serverFetchCacheState.epoch;
  const result = await fetchJsonWithTimeout<T>(
    url,
    timeoutMs,
    existingEntry?.etag,
  );
  if (result.notModified && existingEntry) {
    const refreshedResult = existingEntry.result as IFetchJsonResult<T>;
    if (serverFetchCacheState.epoch === startEpoch) {
      writePublicGetCache(
        url,
        refreshedResult,
        result.etag || existingEntry.etag,
        ttl,
      );
    }
    return refreshedResult;
  }
  if (result.ok && result.data !== null) {
    if (serverFetchCacheState.epoch === startEpoch) {
      writePublicGetCache(url, result, result.etag, ttl);
    }
    return result;
  }
  // Never serve stale 200 data when upstream definitively reports 404 or 410.
  if (result.status === 404 || result.status === 410) {
    publicGetCache.delete(url);
    return result;
  }
  if (
    existingEntry &&
    serverFetchCacheState.epoch === startEpoch &&
    Date.now() < existingEntry.staleUntil
  ) {
    return existingEntry.result as IFetchJsonResult<T>;
  }
  return result;
}

async function fetchPublicJsonCached<T>(
  url: string,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
  ttl?: ICacheTtlOptions,
): Promise<IFetchJsonResult<T>> {
  const now = Date.now();
  const cached = publicGetCache.get(url);
  if (cached) {
    if (now < cached.freshUntil) {
      publicGetCache.delete(url);
      publicGetCache.set(url, cached);
      return cached.result as IFetchJsonResult<T>;
    }
    if (now < cached.staleUntil) {
      publicGetCache.delete(url);
      publicGetCache.set(url, cached);
      if (!inflightPublicGetRequests.has(url)) {
        const bgPromise = revalidatePublicJson<T>(url, timeoutMs, cached, ttl)
          .catch(() => cached.result as IFetchJsonResult<T>)
          .finally(() => {
            inflightPublicGetRequests.delete(url);
          });
        inflightPublicGetRequests.set(
          url,
          bgPromise as Promise<IFetchJsonResult<unknown>>,
        );
      }
      return cached.result as IFetchJsonResult<T>;
    }
    publicGetCache.delete(url);
  }

  const inflight = inflightPublicGetRequests.get(url);
  if (inflight) {
    return (await inflight) as IFetchJsonResult<T>;
  }

  const promise = revalidatePublicJson<T>(url, timeoutMs, cached, ttl).finally(
    () => {
      inflightPublicGetRequests.delete(url);
    },
  );

  inflightPublicGetRequests.set(
    url,
    promise as Promise<IFetchJsonResult<unknown>>,
  );
  return promise;
}

export type IPublicCvResponse = ICvEnvelopeResponse;
export type { ICvEnvelopeResponse };

export interface IPublicCvIndexEntry {
  username: string;
  updatedAt?: string;
}

interface IFetchJsonResult<T> {
  status: number;
  ok: boolean;
  data: T | null;
  etag?: string;
  notModified?: boolean;
}

interface IRawPostsResponse {
  posts?: IPostItem[];
  currentPage?: number;
  totalPage?: number;
  totalPosts?: number;
}

interface IRawCvIndexResponse {
  cvs?: Array<{
    username?: string;
    updatedAt?: string;
  }>;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
  ifNoneMatch?: string,
): Promise<IFetchJsonResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (ifNoneMatch) {
      headers['If-None-Match'] = ifNoneMatch;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
      signal: controller.signal,
    });

    const etag = response.headers.get('etag')?.trim() || undefined;
    if (response.status === 304) {
      return {
        status: 304,
        ok: true,
        data: null,
        etag: etag || ifNoneMatch,
        notModified: true,
      };
    }

    if (!response.ok) {
      return {
        status: response.status,
        ok: false,
        data: null,
        etag,
      };
    }

    try {
      const data = (await response.json()) as T;
      return {
        status: response.status,
        ok: true,
        data,
        etag,
      };
    } catch {
      return {
        status: response.status,
        ok: false,
        data: null,
        etag,
      };
    }
  } catch {
    return {
      status: 0,
      ok: false,
      data: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

function buildPostsListUrl(
  apiUrl: string,
  pageNumber: number,
  pageSize: number,
): string {
  const params = new URLSearchParams({
    pageNumber: String(pageNumber),
    pageSize: String(pageSize),
  });
  return `${apiUrl}/api/posts?${params.toString()}`;
}

function normalizePostListResponse(
  raw: IRawPostsResponse | null,
  pageNumber: number,
  pageSize: number,
): IPostList | null {
  if (!raw || !Array.isArray(raw.posts)) {
    return null;
  }

  const posts = raw.posts;
  const totalPosts =
    typeof raw.totalPosts === 'number' && Number.isFinite(raw.totalPosts)
      ? raw.totalPosts
      : posts.length;
  const totalPage =
    typeof raw.totalPage === 'number' && Number.isFinite(raw.totalPage)
      ? raw.totalPage
      : totalPosts > 0
        ? Math.ceil(totalPosts / pageSize)
        : 0;
  const currentPage =
    typeof raw.currentPage === 'number' && Number.isFinite(raw.currentPage)
      ? raw.currentPage
      : pageNumber;

  return {
    posts,
    currentPage,
    totalPage,
    totalPosts,
  };
}

async function fetchPostsServerInternal(
  pageNumber: number,
  pageSize: number,
): Promise<IPostList | null> {
  const apiUrl = resolveServerApiUrl();
  if (!apiUrl) {
    return null;
  }

  const result = await fetchPublicJsonCached<IRawPostsResponse>(
    buildPostsListUrl(apiUrl, pageNumber, pageSize),
    DEFAULT_FETCH_TIMEOUT_MS,
    {
      freshMs: POST_LIST_FRESH_TTL_MS,
      staleMs: POST_LIST_STALE_TTL_MS,
    },
  );

  if (!result.ok || !result.data) {
    return null;
  }

  return normalizePostListResponse(result.data, pageNumber, pageSize);
}

/**
 * Fetch paginated active posts on the server with bounded LRU SWR + singleflight dedupe.
 */
export async function fetchPostsServer(
  pageNumber = 1,
  pageSize = 10,
): Promise<IPostList | null> {
  const safePage =
    Number.isFinite(pageNumber) && pageNumber >= 1 ? Math.floor(pageNumber) : 1;
  const safeSize =
    Number.isFinite(pageSize) && pageSize >= 1
      ? Math.min(Math.floor(pageSize), 200)
      : 10;

  return fetchPostsServerInternal(safePage, safeSize);
}

/**
 * Synchronously peek cached recent posts from the canonical page-1 post list cache.
 * When `allowStale` is true and a stale entry is found, returns it immediately and
 * schedules a non-blocking background SWR refresh so callers never stall on sidebar data.
 */
export function peekCachedRecentPostsServer(
  limit = 4,
  options?: { allowStale?: boolean },
): IPostItem[] | null {
  const safeLimit =
    Number.isFinite(limit) && limit >= 1 ? Math.min(Math.floor(limit), 50) : 4;
  const apiUrl = resolveServerApiUrl();
  if (!apiUrl) {
    return null;
  }

  const fetchSize =
    safeLimit <= RECENT_POSTS_CANONICAL_PAGE_SIZE
      ? RECENT_POSTS_CANONICAL_PAGE_SIZE
      : safeLimit;
  const url = buildPostsListUrl(apiUrl, 1, fetchSize);
  const cached = publicGetCache.get(url);
  if (!cached) {
    return null;
  }

  const now = Date.now();
  const isFresh = now < cached.freshUntil;
  const isUsableStale = Boolean(options?.allowStale) && now < cached.staleUntil;
  if (!isFresh && !isUsableStale) {
    return null;
  }

  // Refresh LRU recency
  publicGetCache.delete(url);
  publicGetCache.set(url, cached);

  if (!isFresh && isUsableStale && !inflightPublicGetRequests.has(url)) {
    const bgPromise = revalidatePublicJson<IRawPostsResponse>(
      url,
      DEFAULT_FETCH_TIMEOUT_MS,
      cached,
      {
        freshMs: POST_LIST_FRESH_TTL_MS,
        staleMs: POST_LIST_STALE_TTL_MS,
      },
    )
      .catch(() => cached.result as IFetchJsonResult<IRawPostsResponse>)
      .finally(() => {
        inflightPublicGetRequests.delete(url);
      });
    inflightPublicGetRequests.set(
      url,
      bgPromise as Promise<IFetchJsonResult<unknown>>,
    );
  }

  const rawResult = cached.result as IFetchJsonResult<IRawPostsResponse>;
  if (
    !rawResult.ok ||
    !rawResult.data ||
    !Array.isArray(rawResult.data.posts)
  ) {
    return null;
  }

  return rawResult.data.posts.slice(0, safeLimit);
}

/**
 * Fetch recent active posts on the server with bounded LRU SWR + singleflight dedupe.
 * For small limits (<= 6), shares the canonical page-1 Home cache key (`pageNumber=1&pageSize=6`)
 * so Home and Blog Detail requests warm and reuse the exact same cache entry.
 */
export async function fetchRecentPostsServer(limit = 3): Promise<IPostItem[]> {
  const safeLimit =
    Number.isFinite(limit) && limit >= 1 ? Math.min(Math.floor(limit), 50) : 3;
  const fetchSize =
    safeLimit <= RECENT_POSTS_CANONICAL_PAGE_SIZE
      ? RECENT_POSTS_CANONICAL_PAGE_SIZE
      : safeLimit;
  const list = await fetchPostsServerInternal(1, fetchSize);
  return (list?.posts ?? []).slice(0, safeLimit);
}

/**
 * Fetch a single post detail by slug or ID on the server with bounded LRU SWR + singleflight dedupe.
 * Preserves HTTP `status` so callers can distinguish HTTP 404 from transient network/upstream errors (`status === 0` or `>= 500`).
 */
export async function fetchPostBySlugServer(
  slugOrId: string,
): Promise<{ status: number; data: IPostItemDetail | null }> {
  const normalized = (slugOrId || '').trim();
  if (!normalized) {
    return { status: 404, data: null };
  }

  const apiUrl = resolveServerApiUrl();
  if (!apiUrl) {
    return { status: 0, data: null };
  }

  const result = await fetchPublicJsonCached<IPostItemDetail>(
    `${apiUrl}/api/posts/${encodeURIComponent(normalized)}`,
    DEFAULT_FETCH_TIMEOUT_MS,
    {
      freshMs: POST_DETAIL_FRESH_TTL_MS,
      staleMs: POST_DETAIL_STALE_TTL_MS,
    },
  );

  if (
    result.ok &&
    result.data &&
    typeof result.data === 'object' &&
    typeof result.data.title === 'string'
  ) {
    return { status: result.status, data: result.data };
  }
  return { status: result.status, data: null };
}

export interface IFetchPublicCvOptions {
  includePosts?: boolean;
  freshMs?: number;
  staleMs?: number;
  notFoundTtlMs?: number;
}

/**
 * Fetch a public CV envelope by username on the server.
 * Short-circuits reserved usernames with HTTP 404, applies a bounded short
 * negative-cache TTL on definitive 404 responses to shield PostgreSQL from
 * bot/typo floods (e.g. `/apps`), and preserves upstream HTTP status codes.
 */
export async function fetchPublicCvServer(
  username: string,
  options?: IFetchPublicCvOptions,
): Promise<{ status: number; data: ICvEnvelopeResponse | null }> {
  const normalized = (username || '').trim();
  if (!normalized || isReservedUsername(normalized)) {
    return { status: 404, data: null };
  }

  const apiUrl = resolveServerApiUrl();
  if (!apiUrl) {
    return { status: 0, data: null };
  }

  const negKey = normalized.toLowerCase();
  if (cvNotFoundCache.has(negKey)) {
    return { status: 404, data: null };
  }

  const query = options?.includePosts === false ? '?includePosts=false' : '';
  const ttl =
    options?.freshMs !== undefined || options?.staleMs !== undefined
      ? { freshMs: options.freshMs, staleMs: options.staleMs }
      : undefined;
  const result = await fetchPublicJsonCached<ICvEnvelopeResponse>(
    `${apiUrl}/api/cv/${encodeURIComponent(normalized)}${query}`,
    DEFAULT_FETCH_TIMEOUT_MS,
    ttl,
  );

  if (
    result.ok &&
    result.data &&
    typeof result.data === 'object' &&
    result.data.user &&
    result.data.cv
  ) {
    cvNotFoundCache.delete(negKey);
    return { status: result.status, data: result.data };
  }

  if (result.status === 404) {
    cvNotFoundCache.set(
      negKey,
      options?.notFoundTtlMs ?? DEFAULT_CV_NOT_FOUND_TTL_MS,
    );
  }

  return { status: result.status, data: null };
}

/**
 * Fetch the index of published public CVs from `GET /api/cv`.
 * Gracefully falls back to deduplicating `authorProfile.username` from `GET /api/posts`
 * if `/api/cv` returns 404 or an upstream error during a rolling deploy.
 */
export async function fetchPublicCvIndexServer(): Promise<
  Array<{ username: string; updatedAt?: string }>
> {
  const apiUrl = resolveServerApiUrl();
  if (!apiUrl) {
    return [];
  }

  const indexResult = await fetchPublicJsonCached<IRawCvIndexResponse>(
    `${apiUrl}/api/cv`,
  );

  if (indexResult.ok && Array.isArray(indexResult.data?.cvs)) {
    const seen = new Set<string>();
    const entries: IPublicCvIndexEntry[] = [];

    for (const item of indexResult.data.cvs) {
      const username =
        typeof item?.username === 'string' ? item.username.trim() : '';
      if (!username || isReservedUsername(username)) continue;
      const key = username.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const updatedAt =
        typeof item.updatedAt === 'string' && item.updatedAt.trim()
          ? item.updatedAt.trim()
          : undefined;
      entries.push(updatedAt ? { username, updatedAt } : { username });
    }
    return entries;
  }

  // Rolling-deploy fallback: derive active author usernames from public posts
  const byKey = new Map<string, IPublicCvIndexEntry>();
  for (let page = 1; page <= FALLBACK_CV_SCAN_MAX_PAGES; page += 1) {
    const postList = await fetchPostsServerInternal(
      page,
      FALLBACK_CV_SCAN_PAGE_SIZE,
    );
    if (!postList || postList.posts.length === 0) break;

    for (const post of postList.posts) {
      const username = post.authorProfile?.username?.trim() || '';
      if (!username || isReservedUsername(username)) continue;
      const key = username.toLowerCase();
      const postWithUpdated = post as IPostItem & { updatedAt?: string };
      const candidateDate = postWithUpdated.updatedAt || post.createdAt;
      const existing = byKey.get(key);

      if (!existing) {
        byKey.set(
          key,
          candidateDate ? { username, updatedAt: candidateDate } : { username },
        );
      } else if (
        candidateDate &&
        (!existing.updatedAt ||
          Date.parse(candidateDate) > Date.parse(existing.updatedAt))
      ) {
        existing.updatedAt = candidateDate;
      }
    }
    if (page >= postList.totalPage) break;
  }

  return Array.from(byKey.values());
}
