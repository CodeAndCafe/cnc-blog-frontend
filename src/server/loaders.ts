import { createServerFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';

import {
  type AboutLocale,
  type IAboutTeamPayload,
  normalizeAboutLocale,
  sanitizeCvForAbout,
  TEAM_USERNAMES,
} from '@/lib/about/meta';
import {
  type IMobileAppRelease,
  fetchLatestMobileReleaseServer,
} from '@/lib/mobile-app/release';
import {
  type IRuntimeConfig,
  getServerRuntimeConfig,
} from '@/lib/runtime-config';
import {
  fetchPostBySlugServer,
  fetchPostsServer,
  fetchPublicCvServer,
  fetchRecentPostsServer,
  peekCachedRecentPostsServer,
} from '@/lib/seo/server-fetch';
import {
  type SeoLocale,
  getSiteUrl,
  isReservedUsername,
  normalizeSeoLocale,
} from '@/lib/seo/site';

import { isValidUuid } from '@/utils/auth';
import { decodeJwtUser } from '@/utils/post-ownership';

import type { ICvEnvelopeResponse } from '@/types/model/cv';
import type { IPostItem, IPostItemDetail } from '@/types/model/posts';

const SUPPORTED_HTML_LANGS = new Set(['vi', 'en', 'ja']);
const RECENT_POSTS_GRACE_MS = 250;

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

function resolveLangFromCookies(): string {
  const raw =
    getCookie('locale') || getCookie('i18next') || getCookie('NEXT_LOCALE');

  if (!raw) {
    return 'vi';
  }

  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_HTML_LANGS.has(base) ? base : 'vi';
}

function decodeRouteParam(raw: string): string {
  try {
    return decodeURIComponent(raw || '').trim();
  } catch {
    return (raw || '').trim();
  }
}

export interface IInitialAuthState {
  isAuthenticated: boolean;
  userId: string | null;
  username: string;
}

function resolveInitialAuthFromCookies(): IInitialAuthState {
  const rawToken = getCookie('accessToken') || getCookie('ssoToken');
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!token) {
    return {
      isAuthenticated: false,
      userId: null,
      username: '',
    };
  }

  const jwtUser = decodeJwtUser(token);
  const rawUserId = getCookie('userId');
  const cookieUserId =
    typeof rawUserId === 'string' && isValidUuid(rawUserId)
      ? rawUserId.trim()
      : null;
  const rawUsername = getCookie('username');
  const cookieUsername =
    typeof rawUsername === 'string' ? rawUsername.trim() : '';

  return {
    isAuthenticated: true,
    userId: jwtUser?.id || cookieUserId || null,
    username: jwtUser?.username || cookieUsername || '',
  };
}

export interface IRootShellLoaderData {
  initialLang: string;
  initialAuth: IInitialAuthState;
  runtimeConfig: IRuntimeConfig;
  siteUrl: string;
}

export const getRootShellDataFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<IRootShellLoaderData> => {
    return {
      initialLang: resolveLangFromCookies(),
      initialAuth: resolveInitialAuthFromCookies(),
      runtimeConfig: getServerRuntimeConfig(),
      siteUrl: getSiteUrl(),
    };
  },
);

export interface IHomeLoaderData {
  initialRecentPosts: IPostItem[] | null;
  initialPosts: IPostItem[] | null;
  initialPage: number;
  initialTotalPages: number;
  initialLocale: SeoLocale;
  siteUrl: string;
}

export const getHomeDataFn = createServerFn({ method: 'GET' })
  .validator((input: { page?: number }) => ({
    page:
      typeof input?.page === 'number' &&
      Number.isFinite(input.page) &&
      input.page >= 1
        ? Math.floor(input.page)
        : 1,
  }))
  .handler(async ({ data }): Promise<IHomeLoaderData> => {
    const page = data.page;
    const initialLocale = normalizeSeoLocale(resolveLangFromCookies());
    if (page === 1) {
      const postsResult = await fetchPostsServer(1, 6);
      const initialPosts = postsResult ? postsResult.posts : null;
      const initialRecentPosts = postsResult
        ? postsResult.posts.slice(0, 3)
        : null;
      const initialTotalPages = postsResult
        ? Math.max(
            1,
            postsResult.totalPage ||
              Math.ceil((postsResult.totalPosts || 0) / 6),
          )
        : 1;

      return {
        initialRecentPosts,
        initialPosts,
        initialPage: page,
        initialTotalPages,
        initialLocale,
        siteUrl: getSiteUrl(),
      };
    }

    const cachedRecent = peekCachedRecentPostsServer(3, { allowStale: true });
    const recentPromise = cachedRecent
      ? null
      : fetchRecentPostsServer(3).catch(() => [] as IPostItem[]);
    const postsResult = await fetchPostsServer(page, 6);

    let initialRecentPosts: IPostItem[] | null = cachedRecent;
    if (!initialRecentPosts && recentPromise) {
      const raced = await raceWithTimeout(recentPromise, RECENT_POSTS_GRACE_MS);
      if (raced.settled) {
        initialRecentPosts =
          postsResult !== null || raced.value.length > 0 ? raced.value : null;
      } else {
        initialRecentPosts = peekCachedRecentPostsServer(3, {
          allowStale: true,
        });
      }
    }

    const initialPosts = postsResult ? postsResult.posts : null;
    const initialTotalPages = postsResult
      ? Math.max(
          1,
          postsResult.totalPage || Math.ceil((postsResult.totalPosts || 0) / 6),
        )
      : 1;

    return {
      initialRecentPosts,
      initialPosts,
      initialPage: page,
      initialTotalPages,
      initialLocale,
      siteUrl: getSiteUrl(),
    };
  });

export interface IAboutLoaderData {
  initialLocale: AboutLocale;
  initialTeam: IAboutTeamPayload;
  siteUrl: string;
}

const ABOUT_CV_FRESH_TTL_MS = 5 * 60_000;
const ABOUT_CV_STALE_TTL_MS = 24 * 60 * 60_000;

export const getAboutDataFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<IAboutLoaderData> => {
    const rawLocale =
      getCookie('locale') || getCookie('i18next') || getCookie('NEXT_LOCALE');
    const initialLocale = normalizeAboutLocale(rawLocale);

    const [phuocRes, nguyenRes, hieuRes] = await Promise.allSettled([
      fetchPublicCvServer(TEAM_USERNAMES.phuoc, {
        includePosts: false,
        freshMs: ABOUT_CV_FRESH_TTL_MS,
        staleMs: ABOUT_CV_STALE_TTL_MS,
      }),
      fetchPublicCvServer(TEAM_USERNAMES.nguyen, {
        includePosts: false,
        freshMs: ABOUT_CV_FRESH_TTL_MS,
        staleMs: ABOUT_CV_STALE_TTL_MS,
      }),
      fetchPublicCvServer(TEAM_USERNAMES.hieu, {
        includePosts: false,
        freshMs: ABOUT_CV_FRESH_TTL_MS,
        staleMs: ABOUT_CV_STALE_TTL_MS,
      }),
    ]);

    const initialTeam: IAboutTeamPayload = {
      phuoc: sanitizeCvForAbout(
        TEAM_USERNAMES.phuoc,
        phuocRes.status === 'fulfilled' ? phuocRes.value.data : null,
        'Hồ Thanh Phước',
      ),
      nguyen: sanitizeCvForAbout(
        TEAM_USERNAMES.nguyen,
        nguyenRes.status === 'fulfilled' ? nguyenRes.value.data : null,
        'Nguyễn Đắc Khôi Nguyên',
      ),
      hieu: sanitizeCvForAbout(
        TEAM_USERNAMES.hieu,
        hieuRes.status === 'fulfilled' ? hieuRes.value.data : null,
        'Lương Minh Hiếu',
      ),
    };

    return {
      initialLocale,
      initialTeam,
      siteUrl: getSiteUrl(),
    };
  },
);

export interface IBlogDetailLoaderData {
  status: number;
  post: IPostItemDetail | null;
  recentPosts: IPostItem[] | null;
  slugParam: string;
  initialLocale: SeoLocale;
  siteUrl: string;
}

export const getBlogDetailDataFn = createServerFn({ method: 'GET' })
  .validator((input: { blogId?: string }) => ({
    blogId: typeof input?.blogId === 'string' ? input.blogId : '',
  }))
  .handler(async ({ data }): Promise<IBlogDetailLoaderData> => {
    const decodedSlug = decodeRouteParam(data.blogId);
    const siteUrl = getSiteUrl();
    const initialLocale = normalizeSeoLocale(resolveLangFromCookies());

    if (!decodedSlug) {
      return {
        status: 404,
        post: null,
        recentPosts: null,
        slugParam: '',
        initialLocale,
        siteUrl,
      };
    }

    const postPromise = fetchPostBySlugServer(decodedSlug);
    const cachedRecent = peekCachedRecentPostsServer(4, { allowStale: true });
    const recentPromise = cachedRecent
      ? null
      : fetchRecentPostsServer(4).catch(() => [] as IPostItem[]);

    const postResult = await postPromise;
    const post = postResult.data;

    let initialRecentPosts: IPostItem[] | null = cachedRecent;
    if (!initialRecentPosts && recentPromise) {
      const raced = await raceWithTimeout(recentPromise, RECENT_POSTS_GRACE_MS);
      if (raced.settled) {
        initialRecentPosts =
          post !== null || raced.value.length > 0 ? raced.value : null;
      } else {
        initialRecentPosts = peekCachedRecentPostsServer(4, {
          allowStale: true,
        });
      }
    }

    return {
      status: postResult.status,
      post,
      recentPosts: initialRecentPosts,
      slugParam: decodedSlug,
      initialLocale,
      siteUrl,
    };
  });

export interface IPublicCvLoaderData {
  isReserved: boolean;
  status: number;
  data: ICvEnvelopeResponse | null;
  username: string;
  initialLocale: SeoLocale;
  siteUrl: string;
}

export const getPublicCvDataFn = createServerFn({
  method: 'GET',
  strict: false,
})
  .validator((input: { username?: string }) => ({
    username: typeof input?.username === 'string' ? input.username : '',
  }))
  .handler(async ({ data }): Promise<IPublicCvLoaderData> => {
    const decodedUsername = decodeRouteParam(data.username);
    const siteUrl = getSiteUrl();
    const initialLocale = normalizeSeoLocale(resolveLangFromCookies());

    if (!decodedUsername || isReservedUsername(decodedUsername)) {
      return {
        isReserved: true,
        status: 404,
        data: null,
        username: decodedUsername,
        initialLocale,
        siteUrl,
      };
    }

    const cvResult = await fetchPublicCvServer(decodedUsername);

    return {
      isReserved: false,
      status: cvResult.status,
      data: cvResult.data,
      username: decodedUsername,
      initialLocale,
      siteUrl,
    };
  });

export interface IMobileAppLoaderData {
  initialLocale: SeoLocale;
  siteUrl: string;
  release: IMobileAppRelease;
}

export const getMobileAppDataFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<IMobileAppLoaderData> => {
    const initialLocale = normalizeSeoLocale(resolveLangFromCookies());
    const release = await fetchLatestMobileReleaseServer();

    return {
      initialLocale,
      siteUrl: getSiteUrl(),
      release,
    };
  },
);
