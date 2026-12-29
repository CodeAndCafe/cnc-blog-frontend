import { getRuntimeApiUrl, getRuntimeAppUrl } from '@/lib/runtime-config';
import { type SeoLocale, getSiteUrl, normalizeSeoLocale } from '@/lib/seo/site';
import { invalidateSsrPostBodyHtml } from '@/lib/ssr-post-body';

import type { IBlogDetailLoaderData, IHomeLoaderData } from '@/server/loaders';

import type {
  IPostItem,
  IPostItemDetail,
  IPostList,
} from '@/types/model/posts';

const CLIENT_FETCH_TIMEOUT_MS = 8000;
const CLIENT_RECENT_GRACE_MS = 200;
const POST_DETAIL_FRESH_MS = 60_000;
const POST_DETAIL_STALE_MS = 5 * 60_000;
const POST_LIST_FRESH_MS = 30_000;
const POST_LIST_STALE_MS = 5 * 60_000;
const MAX_POST_DETAIL_CACHE = 60;
const MAX_POST_PREVIEW_CACHE = 120;
const MAX_POST_LIST_CACHE = 20;

interface IPostDetailCacheEntry {
  status: number;
  post: IPostItemDetail;
  freshUntil: number;
  staleUntil: number;
}

interface IPostListCacheEntry {
  list: IPostList;
  freshUntil: number;
  staleUntil: number;
}

interface IRecentPostsCacheEntry {
  posts: IPostItem[];
  freshUntil: number;
  staleUntil: number;
}

interface IRawPostsApiResponse {
  posts?: IPostItem[];
  currentPage?: number;
  totalPage?: number;
  totalPosts?: number;
}

const postDetailCache = new Map<string, IPostDetailCacheEntry>();
const postPreviewCache = new Map<string, IPostItem>();
const postListCache = new Map<string, IPostListCacheEntry>();
let recentPostsCache: IRecentPostsCacheEntry | null = null;
let clientPostCacheVersion = 0;

const inflightBlogDetailLoads = new Map<
  string,
  Promise<IBlogDetailLoaderData>
>();
const inflightHomeLoads = new Map<number, Promise<IHomeLoaderData>>();
const inflightDirectLists = new Map<string, Promise<IPostList | null>>();
const preloadedStylesheets = new Map<string, Promise<void>>();

/**
 * Warm route-specific stylesheet URLs in parallel with client SPA loaders
 * (and `intent` hover preloads) using `<link rel="preload" as="style">` so
 * `<HeadContent />` hits warm cache on mount without duplicating stylesheet tags.
 */
export function preloadRouteStylesheets(
  hrefs: readonly string[],
  maxWaitMs = 250,
): Promise<void> {
  if (typeof document === 'undefined' || !hrefs.length) {
    return Promise.resolve();
  }

  const tasks: Promise<void>[] = [];
  for (const rawHref of hrefs) {
    const href = (rawHref || '').trim();
    if (!href) continue;

    const existingPromise = preloadedStylesheets.get(href);
    if (existingPromise) {
      tasks.push(existingPromise);
      continue;
    }

    let alreadyPresent = false;
    const links = document.head.querySelectorAll('link');
    for (let i = 0; i < links.length; i += 1) {
      const link = links[i];
      const attrHref = link.getAttribute('href');
      if (
        attrHref === href &&
        (link.rel === 'stylesheet' ||
          (link.rel === 'preload' && link.as === 'style'))
      ) {
        alreadyPresent = true;
        break;
      }
    }

    if (alreadyPresent) {
      const resolved = Promise.resolve();
      preloadedStylesheets.set(href, resolved);
      tasks.push(resolved);
      continue;
    }

    const promise = new Promise<void>((resolve) => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'style';
      link.href = href;

      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };

      link.addEventListener('load', done, { once: true });
      link.addEventListener('error', done, { once: true });
      window.setTimeout(done, 4000);
      document.head.appendChild(link);
    });

    preloadedStylesheets.set(href, promise);
    tasks.push(promise);
  }

  if (tasks.length === 0) {
    return Promise.resolve();
  }

  const allDone = Promise.all(tasks).then(() => undefined);
  if (maxWaitMs <= 0) {
    return allDone;
  }

  return raceWithTimeout(allDone, maxWaitMs).then(() => undefined);
}

function decodeParam(raw: string): string {
  try {
    return decodeURIComponent(raw || '').trim();
  } catch {
    return (raw || '').trim();
  }
}

function normalizeLookupKey(raw?: string | number | null): string {
  if (raw === undefined || raw === null) {
    return '';
  }
  return String(raw).trim().toLowerCase();
}

function setLruEntry<V>(
  map: Map<string, V>,
  key: string,
  value: V,
  maxEntries: number,
): void {
  if (!key) {
    return;
  }
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

function getLruEntry<V>(map: Map<string, V>, key: string): V | undefined {
  const value = map.get(key);
  if (value !== undefined) {
    map.delete(key);
    map.set(key, value);
  }
  return value;
}

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '[::1]'
  );
}

/**
 * Determine whether browser-side SPA loaders can fetch directly from `apiUrl`
 * without triggering a CORS mismatch (for example, local QA on 127.0.0.1
 * pointing to remote production `https://api.codeandcafe.com`, which only
 * allows `https://codeandcafe.com`).
 */
export function canUseDirectBrowserApiFetch(
  apiUrl: string,
  overrides?: { windowOrigin?: string; appUrl?: string },
): boolean {
  const trimmedApi = (apiUrl || '').trim();
  if (!trimmedApi) {
    return false;
  }

  const pageOrigin =
    overrides?.windowOrigin ??
    (typeof window !== 'undefined' ? window.location.origin : '');
  if (!pageOrigin) {
    return false;
  }

  let parsedApi: URL;
  let parsedPage: URL;
  try {
    parsedApi = new URL(trimmedApi);
    parsedPage = new URL(pageOrigin);
  } catch {
    return false;
  }

  if (parsedApi.protocol !== 'http:' && parsedApi.protocol !== 'https:') {
    return false;
  }

  if (parsedApi.origin === parsedPage.origin) {
    return true;
  }

  const pageIsLocal = isLoopbackHost(parsedPage.hostname);
  const apiIsLocal = isLoopbackHost(parsedApi.hostname);
  if (pageIsLocal || apiIsLocal) {
    return pageIsLocal && apiIsLocal;
  }

  const configuredApp = (overrides?.appUrl ?? getRuntimeAppUrl()).trim();
  if (configuredApp) {
    try {
      if (new URL(configuredApp).origin === parsedPage.origin) {
        return true;
      }
    } catch {
      // Ignore malformed configured app URL
    }
  }

  const apiHost = parsedApi.hostname.toLowerCase();
  const pageHost = parsedPage.hostname.toLowerCase();
  return apiHost.endsWith(`.${pageHost}`) || pageHost.endsWith(`.${apiHost}`);
}

function resolveClientLocale(): SeoLocale {
  if (typeof document !== 'undefined') {
    const htmlLang = document.documentElement?.lang;
    if (htmlLang) {
      return normalizeSeoLocale(htmlLang);
    }
    const rawCookie = document.cookie || '';
    for (const part of rawCookie.split(';')) {
      const eqIdx = part.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = part.slice(0, eqIdx).trim();
      if (name === 'locale' || name === 'i18next' || name === 'NEXT_LOCALE') {
        const val = part.slice(eqIdx + 1).trim();
        if (val) {
          try {
            return normalizeSeoLocale(decodeURIComponent(val));
          } catch {
            return normalizeSeoLocale(val);
          }
        }
      }
    }
  }
  return 'vi';
}

type RaceOutcome<T> = { settled: true; value: T } | { settled: false };

async function raceWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<RaceOutcome<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race<RaceOutcome<T>>([
      promise.then((value) => ({ settled: true as const, value })),
      new Promise<RaceOutcome<T>>((resolve) => {
        timer = setTimeout(() => resolve({ settled: false }), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export function seedPostPreviews(posts: IPostItem[] | null | undefined): void {
  if (!posts || posts.length === 0) {
    return;
  }
  for (const post of posts) {
    if (!post) continue;
    const keys = [
      normalizeLookupKey(post.slug),
      normalizeLookupKey(post.id),
      normalizeLookupKey(post._id),
      normalizeLookupKey(post.post_id),
    ];
    for (const key of keys) {
      if (key) {
        setLruEntry(postPreviewCache, key, post, MAX_POST_PREVIEW_CACHE);
      }
    }
  }
}

function storePostDetailEntry(
  slugParam: string,
  status: number,
  post: IPostItemDetail,
  now = Date.now(),
): void {
  const entry: IPostDetailCacheEntry = {
    status,
    post,
    freshUntil: now + POST_DETAIL_FRESH_MS,
    staleUntil: now + POST_DETAIL_STALE_MS,
  };
  const keys = [
    normalizeLookupKey(slugParam),
    normalizeLookupKey(post.slug),
    normalizeLookupKey(post.id),
    normalizeLookupKey(post._id),
    normalizeLookupKey(post.post_id),
  ];
  for (const key of keys) {
    if (key) {
      setLruEntry(postDetailCache, key, entry, MAX_POST_DETAIL_CACHE);
    }
  }
  seedPostPreviews([post]);
}

function storePostListEntry(
  pageNumber: number,
  pageSize: number,
  list: IPostList,
  now = Date.now(),
): void {
  const key = `${pageNumber}:${pageSize}`;
  setLruEntry(
    postListCache,
    key,
    {
      list,
      freshUntil: now + POST_LIST_FRESH_MS,
      staleUntil: now + POST_LIST_STALE_MS,
    },
    MAX_POST_LIST_CACHE,
  );
  seedPostPreviews(list.posts);
  if (pageNumber === 1 && list.posts.length > 0) {
    recentPostsCache = {
      posts: list.posts.slice(0, 6),
      freshUntil: now + POST_LIST_FRESH_MS,
      staleUntil: now + POST_LIST_STALE_MS,
    };
  }
}

function storeRecentPostsEntry(posts: IPostItem[], now = Date.now()): void {
  if (posts.length === 0) {
    return;
  }
  recentPostsCache = {
    posts: posts.slice(0, 6),
    freshUntil: now + POST_LIST_FRESH_MS,
    staleUntil: now + POST_LIST_STALE_MS,
  };
  seedPostPreviews(posts);
}

export function peekPostPreview(slugOrId?: string | null): IPostItem | null {
  if (!slugOrId) {
    return null;
  }
  const decoded = decodeParam(slugOrId);
  const key = normalizeLookupKey(decoded);
  if (!key) {
    return null;
  }
  return postPreviewCache.get(key) ?? null;
}

export function peekCachedRecentPostsClient(
  limit = 4,
  now = Date.now(),
): IPostItem[] | null {
  const pageOne = getLruEntry(postListCache, '1:6');
  if (pageOne && now < pageOne.staleUntil && pageOne.list.posts.length > 0) {
    return pageOne.list.posts.slice(0, limit);
  }
  if (
    recentPostsCache &&
    now < recentPostsCache.staleUntil &&
    recentPostsCache.posts.length > 0
  ) {
    return recentPostsCache.posts.slice(0, limit);
  }
  return null;
}

export function seedHomeLoaderCache(data: IHomeLoaderData): void {
  if (typeof window === 'undefined' || !data) {
    return;
  }
  const now = Date.now();
  if (data.initialPosts) {
    storePostListEntry(
      data.initialPage,
      6,
      {
        posts: data.initialPosts,
        currentPage: data.initialPage,
        totalPage: Math.max(1, data.initialTotalPages),
        totalPosts: Math.max(
          data.initialPosts.length,
          data.initialTotalPages * 6,
        ),
      },
      now,
    );
  }
  if (data.initialRecentPosts && data.initialRecentPosts.length > 0) {
    storeRecentPostsEntry(data.initialRecentPosts, now);
  } else if (
    data.initialPage === 1 &&
    data.initialPosts &&
    data.initialPosts.length > 0
  ) {
    storeRecentPostsEntry(data.initialPosts.slice(0, 3), now);
  }
}

export function seedBlogDetailLoaderCache(data: IBlogDetailLoaderData): void {
  if (typeof window === 'undefined' || !data) {
    return;
  }
  const now = Date.now();
  if (
    data.post &&
    !data.ssrBodyOmitted &&
    data.status >= 200 &&
    data.status < 300
  ) {
    storePostDetailEntry(data.slugParam, data.status, data.post, now);
  }
  if (data.recentPosts && data.recentPosts.length > 0) {
    storeRecentPostsEntry(data.recentPosts, now);
  }
}

export function getClientPostCacheVersion(): number {
  return clientPostCacheVersion;
}

function collectNormalizedClientRefs(
  refs: ReadonlyArray<string | null | undefined>,
): Set<string> {
  const normalized = new Set<string>();
  for (const raw of refs) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    normalized.add(trimmed.toLowerCase());
    const decoded = decodeParam(trimmed);
    if (decoded) {
      normalized.add(decoded.toLowerCase());
    }
  }
  return normalized;
}

function postMatchesAnyRef(
  post: Pick<IPostItem, 'slug' | 'id' | '_id' | 'post_id'>,
  targetRefs: Set<string>,
): boolean {
  const candidates = [post.slug, post.id, post._id, post.post_id];
  for (const candidate of candidates) {
    const key = normalizeLookupKey(candidate);
    if (key && targetRefs.has(key)) {
      return true;
    }
  }
  return false;
}

/**
 * Invalidate client-side post caches for specific refs (`oldSlug`, `newSlug`, `postId`)
 * plus list/recent caches and SSR body cache, or clear all post caches when called with
 * no refs.
 */
export function invalidatePostsClientCache(
  refs?: ReadonlyArray<string | null | undefined>,
): void {
  clientPostCacheVersion += 1;
  postListCache.clear();
  recentPostsCache = null;
  inflightHomeLoads.clear();
  inflightDirectLists.clear();

  if (!refs || refs.length === 0) {
    postDetailCache.clear();
    postPreviewCache.clear();
    inflightBlogDetailLoads.clear();
    invalidateSsrPostBodyHtml();
    return;
  }

  const targetRefs = collectNormalizedClientRefs(refs);
  if (targetRefs.size === 0) {
    postDetailCache.clear();
    postPreviewCache.clear();
    inflightBlogDetailLoads.clear();
    invalidateSsrPostBodyHtml();
    return;
  }

  postDetailCache.forEach((entry, key) => {
    if (targetRefs.has(key) || postMatchesAnyRef(entry.post, targetRefs)) {
      postDetailCache.delete(key);
    }
  });

  postPreviewCache.forEach((post, key) => {
    if (targetRefs.has(key) || postMatchesAnyRef(post, targetRefs)) {
      postPreviewCache.delete(key);
    }
  });

  // Clear all in-flight detail loads so an in-flight historical-slug fetch
  // (whose canonical postId is not yet known) cannot be joined after a mutation.
  inflightBlogDetailLoads.clear();

  invalidateSsrPostBodyHtml(refs);
}

export function invalidateClientPostCache(): void {
  invalidatePostsClientCache();
}

async function fetchJsonDirect<T>(
  url: string,
  timeoutMs = CLIENT_FETCH_TIMEOUT_MS,
): Promise<{ status: number; ok: boolean; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { status: response.status, ok: false, data: null };
    }
    try {
      const data = (await response.json()) as T;
      return { status: response.status, ok: true, data };
    } catch {
      return { status: response.status, ok: false, data: null };
    }
  } catch {
    return { status: 0, ok: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPostListDirect(
  apiUrl: string,
  pageNumber: number,
  pageSize: number,
): Promise<IPostList | null> {
  const key = `${pageNumber}:${pageSize}`;
  const existing = inflightDirectLists.get(key);
  if (existing) {
    return existing;
  }

  const params = new URLSearchParams({
    pageNumber: String(pageNumber),
    pageSize: String(pageSize),
  });
  const url = `${apiUrl}/api/posts?${params.toString()}`;

  const promise = fetchJsonDirect<IRawPostsApiResponse>(url)
    .then((res) => {
      if (!res.ok || !res.data || !Array.isArray(res.data.posts)) {
        return null;
      }
      const posts = res.data.posts;
      const totalPosts =
        typeof res.data.totalPosts === 'number' &&
        Number.isFinite(res.data.totalPosts)
          ? res.data.totalPosts
          : posts.length;
      const totalPage =
        typeof res.data.totalPage === 'number' &&
        Number.isFinite(res.data.totalPage)
          ? res.data.totalPage
          : totalPosts > 0
            ? Math.ceil(totalPosts / pageSize)
            : 0;
      const currentPage =
        typeof res.data.currentPage === 'number' &&
        Number.isFinite(res.data.currentPage)
          ? res.data.currentPage
          : pageNumber;

      const list: IPostList = {
        posts,
        currentPage,
        totalPage,
        totalPosts,
      };
      storePostListEntry(pageNumber, pageSize, list);
      return list;
    })
    .finally(() => {
      inflightDirectLists.delete(key);
    });

  inflightDirectLists.set(key, promise);
  return promise;
}

async function fetchBlogDetailNetwork(
  decodedSlug: string,
  serverFallback: () => Promise<IBlogDetailLoaderData>,
): Promise<IBlogDetailLoaderData> {
  const apiUrl = getRuntimeApiUrl();
  if (canUseDirectBrowserApiFetch(apiUrl)) {
    const cachedRecent = peekCachedRecentPostsClient(4);
    const recentPromise = cachedRecent
      ? null
      : fetchPostListDirect(apiUrl, 1, 6).catch(() => null);

    const detailUrl = `${apiUrl}/api/posts/${encodeURIComponent(decodedSlug)}`;
    const detailRes = await fetchJsonDirect<IPostItemDetail>(detailUrl);

    if (detailRes.status !== 0) {
      const post =
        detailRes.ok &&
        detailRes.data &&
        typeof detailRes.data === 'object' &&
        typeof detailRes.data.title === 'string'
          ? detailRes.data
          : null;

      let recentPosts: IPostItem[] | null = cachedRecent;
      if (!recentPosts && recentPromise) {
        const raced = await raceWithTimeout(
          recentPromise,
          CLIENT_RECENT_GRACE_MS,
        );
        if (raced.settled && raced.value) {
          recentPosts = raced.value.posts.slice(0, 4);
        } else {
          recentPosts = peekCachedRecentPostsClient(4);
        }
      }

      const result: IBlogDetailLoaderData = {
        status: detailRes.status,
        post,
        recentPosts,
        slugParam: decodedSlug,
        initialLocale: resolveClientLocale(),
        siteUrl: getSiteUrl(),
      };
      seedBlogDetailLoaderCache(result);
      return result;
    }
  }

  const fallbackResult = await serverFallback();
  seedBlogDetailLoaderCache(fallbackResult);
  return fallbackResult;
}

/**
 * Load blog detail data during client-side SPA navigation with:
 * 1. Fresh/stale in-memory SWR cache (0ms on revisits / preloaded cards)
 * 2. Singleflight dedupe (hover preload + click share one in-flight request)
 * 3. Direct browser-to-API fetch when CORS-safe (eliminates `_serverFn` double-hop)
 * 4. Instant cached recent posts reuse so sidebar data never stalls the article
 */
export async function loadBlogDetailClient(
  rawBlogId: string,
  serverFallback: () => Promise<IBlogDetailLoaderData>,
): Promise<IBlogDetailLoaderData> {
  const decodedSlug = decodeParam(rawBlogId);
  if (!decodedSlug) {
    return {
      status: 404,
      post: null,
      recentPosts: null,
      slugParam: '',
      initialLocale: resolveClientLocale(),
      siteUrl: getSiteUrl(),
    };
  }

  const cacheKey = normalizeLookupKey(decodedSlug);
  const now = Date.now();
  const cached = getLruEntry(postDetailCache, cacheKey);
  if (cached) {
    if (now < cached.freshUntil) {
      return {
        status: cached.status,
        post: cached.post,
        recentPosts: peekCachedRecentPostsClient(4, now),
        slugParam: decodedSlug,
        initialLocale: resolveClientLocale(),
        siteUrl: getSiteUrl(),
      };
    }

    if (now < cached.staleUntil) {
      if (!inflightBlogDetailLoads.has(cacheKey)) {
        const bgPromise = fetchBlogDetailNetwork(decodedSlug, serverFallback)
          .catch(() => ({
            status: cached.status,
            post: cached.post,
            recentPosts: peekCachedRecentPostsClient(4),
            slugParam: decodedSlug,
            initialLocale: resolveClientLocale(),
            siteUrl: getSiteUrl(),
          }))
          .finally(() => {
            inflightBlogDetailLoads.delete(cacheKey);
          });
        inflightBlogDetailLoads.set(cacheKey, bgPromise);
      }
      return {
        status: cached.status,
        post: cached.post,
        recentPosts: peekCachedRecentPostsClient(4, now),
        slugParam: decodedSlug,
        initialLocale: resolveClientLocale(),
        siteUrl: getSiteUrl(),
      };
    }

    postDetailCache.delete(cacheKey);
  }

  const inflight = inflightBlogDetailLoads.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const promise = fetchBlogDetailNetwork(decodedSlug, serverFallback).finally(
    () => {
      inflightBlogDetailLoads.delete(cacheKey);
    },
  );
  inflightBlogDetailLoads.set(cacheKey, promise);
  return promise;
}

async function fetchHomeNetwork(
  page: number,
  serverFallback: () => Promise<IHomeLoaderData>,
): Promise<IHomeLoaderData> {
  const apiUrl = getRuntimeApiUrl();
  if (canUseDirectBrowserApiFetch(apiUrl)) {
    const cachedRecent = page > 1 ? peekCachedRecentPostsClient(3) : null;
    const recentPromise =
      page > 1 && !cachedRecent
        ? fetchPostListDirect(apiUrl, 1, 6).catch(() => null)
        : null;

    const list = await fetchPostListDirect(apiUrl, page, 6);
    if (list) {
      let initialRecentPosts: IPostItem[] | null =
        page === 1 ? list.posts.slice(0, 3) : cachedRecent;

      if (page > 1 && !initialRecentPosts && recentPromise) {
        const raced = await raceWithTimeout(
          recentPromise,
          CLIENT_RECENT_GRACE_MS,
        );
        if (raced.settled && raced.value) {
          initialRecentPosts = raced.value.posts.slice(0, 3);
        } else {
          initialRecentPosts = peekCachedRecentPostsClient(3);
        }
      }

      const totalPages = Math.max(
        1,
        list.totalPage || Math.ceil((list.totalPosts || 0) / 6),
      );
      const result: IHomeLoaderData = {
        initialRecentPosts,
        initialPosts: list.posts,
        initialPage: page,
        initialTotalPages: totalPages,
        initialLocale: resolveClientLocale(),
        siteUrl: getSiteUrl(),
      };
      seedHomeLoaderCache(result);
      return result;
    }
  }

  const fallbackResult = await serverFallback();
  seedHomeLoaderCache(fallbackResult);
  return fallbackResult;
}

/**
 * Load paginated Home post list during client-side SPA navigation with SWR cache,
 * singleflight dedupe, and direct API fetch when CORS-safe.
 */
export async function loadHomeDataClient(
  page: number,
  serverFallback: () => Promise<IHomeLoaderData>,
): Promise<IHomeLoaderData> {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const listKey = `${safePage}:6`;
  const now = Date.now();
  const cached = getLruEntry(postListCache, listKey);

  if (cached) {
    const buildFromCache = (): IHomeLoaderData => ({
      initialRecentPosts:
        safePage === 1
          ? cached.list.posts.slice(0, 3)
          : peekCachedRecentPostsClient(3, now),
      initialPosts: cached.list.posts,
      initialPage: safePage,
      initialTotalPages: Math.max(
        1,
        cached.list.totalPage || Math.ceil((cached.list.totalPosts || 0) / 6),
      ),
      initialLocale: resolveClientLocale(),
      siteUrl: getSiteUrl(),
    });

    if (now < cached.freshUntil) {
      return buildFromCache();
    }

    if (now < cached.staleUntil) {
      if (!inflightHomeLoads.has(safePage)) {
        const bgPromise = fetchHomeNetwork(safePage, serverFallback)
          .catch(() => buildFromCache())
          .finally(() => {
            inflightHomeLoads.delete(safePage);
          });
        inflightHomeLoads.set(safePage, bgPromise);
      }
      return buildFromCache();
    }

    postListCache.delete(listKey);
  }

  const inflight = inflightHomeLoads.get(safePage);
  if (inflight) {
    return inflight;
  }

  const promise = fetchHomeNetwork(safePage, serverFallback).finally(() => {
    inflightHomeLoads.delete(safePage);
  });
  inflightHomeLoads.set(safePage, promise);
  return promise;
}
