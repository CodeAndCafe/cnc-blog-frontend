import { cache } from 'react';

import { getRuntimeApiUrl } from '@/lib/runtime-config';
import { isReservedUsername } from '@/lib/seo/site';

import type { ICvEnvelopeResponse } from '@/types/model/cv';
import type {
  IPostItem,
  IPostItemDetail,
  IPostList,
} from '@/types/model/posts';

const DEFAULT_FETCH_TIMEOUT_MS = 5000;
const FALLBACK_CV_SCAN_PAGE_SIZE = 100;
const FALLBACK_CV_SCAN_MAX_PAGES = 10;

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
): Promise<IFetchJsonResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: response.status,
        ok: false,
        data: null,
      };
    }

    try {
      const data = (await response.json()) as T;
      return {
        status: response.status,
        ok: true,
        data,
      };
    } catch {
      return {
        status: response.status,
        ok: false,
        data: null,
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

const fetchPostsServerCached = cache(
  async (pageNumber: number, pageSize: number): Promise<IPostList | null> => {
    const apiUrl = getRuntimeApiUrl();
    if (!apiUrl) {
      return null;
    }

    const params = new URLSearchParams({
      pageNumber: String(pageNumber),
      pageSize: String(pageSize),
    });

    const result = await fetchJsonWithTimeout<IRawPostsResponse>(
      `${apiUrl}/api/posts?${params.toString()}`,
    );

    if (!result.ok || !result.data || !Array.isArray(result.data.posts)) {
      return null;
    }

    const posts = result.data.posts;
    const totalPosts =
      typeof result.data.totalPosts === 'number' &&
      Number.isFinite(result.data.totalPosts)
        ? result.data.totalPosts
        : posts.length;
    const totalPage =
      typeof result.data.totalPage === 'number' &&
      Number.isFinite(result.data.totalPage)
        ? result.data.totalPage
        : totalPosts > 0
          ? Math.ceil(totalPosts / pageSize)
          : 0;
    const currentPage =
      typeof result.data.currentPage === 'number' &&
      Number.isFinite(result.data.currentPage)
        ? result.data.currentPage
        : pageNumber;

    return {
      posts,
      currentPage,
      totalPage,
      totalPosts,
    };
  },
);

/**
 * Fetch paginated active posts on the server (deduplicated per request via React `cache()`).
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

  return fetchPostsServerCached(safePage, safeSize);
}

const fetchRecentPostsServerCached = cache(
  async (limit: number): Promise<IPostItem[]> => {
    const list = await fetchPostsServerCached(1, limit);
    return list?.posts ?? [];
  },
);

/**
 * Fetch recent active posts on the server (deduplicated per request via React `cache()`).
 */
export async function fetchRecentPostsServer(limit = 3): Promise<IPostItem[]> {
  const safeLimit =
    Number.isFinite(limit) && limit >= 1 ? Math.min(Math.floor(limit), 50) : 3;
  return fetchRecentPostsServerCached(safeLimit);
}

const fetchPostBySlugServerCached = cache(
  async (
    slugOrId: string,
  ): Promise<{ status: number; data: IPostItemDetail | null }> => {
    const apiUrl = getRuntimeApiUrl();
    if (!apiUrl) {
      return { status: 0, data: null };
    }

    const result = await fetchJsonWithTimeout<IPostItemDetail>(
      `${apiUrl}/api/posts/${encodeURIComponent(slugOrId)}`,
    );

    if (
      result.ok &&
      result.data &&
      typeof result.data === 'object' &&
      typeof result.data.title === 'string'
    ) {
      return {
        status: result.status,
        data: result.data,
      };
    }

    return {
      status: result.status,
      data: null,
    };
  },
);

/**
 * Fetch a single post detail by slug or ID on the server.
 * Preserves HTTP `status` so callers can distinguish HTTP 404 from transient network/upstream errors (`status === 0` or `>= 500`).
 */
export async function fetchPostBySlugServer(
  slugOrId: string,
): Promise<{ status: number; data: IPostItemDetail | null }> {
  const normalized = (slugOrId || '').trim();
  if (!normalized) {
    return { status: 404, data: null };
  }

  return fetchPostBySlugServerCached(normalized);
}

const fetchPublicCvServerCached = cache(
  async (
    username: string,
  ): Promise<{ status: number; data: ICvEnvelopeResponse | null }> => {
    const apiUrl = getRuntimeApiUrl();
    if (!apiUrl) {
      return { status: 0, data: null };
    }

    const result = await fetchJsonWithTimeout<ICvEnvelopeResponse>(
      `${apiUrl}/api/cv/${encodeURIComponent(username)}`,
    );

    if (
      result.ok &&
      result.data &&
      typeof result.data === 'object' &&
      result.data.user &&
      result.data.cv
    ) {
      return {
        status: result.status,
        data: result.data,
      };
    }

    return {
      status: result.status,
      data: null,
    };
  },
);

/**
 * Fetch a public CV envelope by username on the server.
 * Short-circuits reserved usernames with HTTP 404 and preserves upstream HTTP status codes.
 */
export async function fetchPublicCvServer(
  username: string,
): Promise<{ status: number; data: ICvEnvelopeResponse | null }> {
  const normalized = (username || '').trim();
  if (!normalized || isReservedUsername(normalized)) {
    return { status: 404, data: null };
  }

  return fetchPublicCvServerCached(normalized);
}

/**
 * Fetch the index of published public CVs from `GET /api/cv`.
 * Gracefully falls back to deduplicating `authorProfile.username` from `GET /api/posts`
 * if `/api/cv` returns 404 or an upstream error during a rolling deploy.
 */
export const fetchPublicCvIndexServer = cache(
  async (): Promise<Array<{ username: string; updatedAt?: string }>> => {
    const apiUrl = getRuntimeApiUrl();
    if (!apiUrl) {
      return [];
    }

    const indexResult = await fetchJsonWithTimeout<IRawCvIndexResponse>(
      `${apiUrl}/api/cv`,
    );

    if (
      indexResult.ok &&
      indexResult.data &&
      Array.isArray(indexResult.data.cvs)
    ) {
      const seen = new Set<string>();
      const entries: IPublicCvIndexEntry[] = [];

      for (const item of indexResult.data.cvs) {
        const username =
          typeof item?.username === 'string' ? item.username.trim() : '';
        if (!username || isReservedUsername(username)) {
          continue;
        }
        const key = username.toLowerCase();
        if (seen.has(key)) {
          continue;
        }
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
      const postList = await fetchPostsServerCached(
        page,
        FALLBACK_CV_SCAN_PAGE_SIZE,
      );
      if (!postList || postList.posts.length === 0) {
        break;
      }

      for (const post of postList.posts) {
        const username = post.authorProfile?.username?.trim() || '';
        if (!username || isReservedUsername(username)) {
          continue;
        }
        const key = username.toLowerCase();
        const postWithUpdated = post as IPostItem & { updatedAt?: string };
        const candidateDate = postWithUpdated.updatedAt || post.createdAt;
        const existing = byKey.get(key);

        if (!existing) {
          byKey.set(
            key,
            candidateDate
              ? { username, updatedAt: candidateDate }
              : { username },
          );
        } else if (
          candidateDate &&
          (!existing.updatedAt ||
            Date.parse(candidateDate) > Date.parse(existing.updatedAt))
        ) {
          existing.updatedAt = candidateDate;
        }
      }

      if (page >= postList.totalPage) {
        break;
      }
    }

    return Array.from(byKey.values());
  },
);
