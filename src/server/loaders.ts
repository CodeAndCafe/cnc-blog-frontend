import { createServerFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';

import {
  ABOUT_METADATA,
  type AboutLocale,
  type IAboutTeamPayload,
  normalizeAboutLocale,
  sanitizeCvForAbout,
  TEAM_USERNAMES,
} from '@/lib/about/meta';
import {
  fetchLatestMobileReleaseServer,
  type IMobileAppRelease,
  MOBILE_APP_SEO_META,
} from '@/lib/mobile-app/release';
import {
  getServerRuntimeConfig,
  type IRuntimeConfig,
} from '@/lib/runtime-config';
import {
  countPlainWords,
  detectContentLanguage,
  estimateReadingMinutes,
  extractCvKeywords,
  extractPostKeywords,
} from '@/lib/seo/keywords';
import {
  fetchPostBySlugServer,
  fetchPostsServer,
  fetchPublicCvServer,
  fetchRecentPostsServer,
  peekCachedRecentPostsServer,
} from '@/lib/seo/server-fetch';
import {
  getSiteUrl,
  isReservedUsername,
  normalizeSeoLocale,
  type SeoLocale,
  SITE_DESCRIPTION,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';
import { setSsrPostBodyHtml } from '@/lib/ssr-post-body';

import {
  executeAuthenticatedPostCacheInvalidation,
  type IInvalidatePostCachesInput,
  type IInvalidatePostCachesResult,
  sanitizePostCacheInvalidationRefs,
} from '@/server/post-cache-invalidation';
import { isValidUuid } from '@/utils/auth';
import { enhancePostHtml } from '@/utils/post-html';
import { POST_LOCALE_META, resolveLocalizedPost } from '@/utils/post-i18n';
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

/**
 * Strip heavy `content` and non-active locale translations from post card
 * items serialized into SSR `$_TSR` payloads, and deduplicate identical
 * `authorProfile` object references so seroval serializes each author once.
 */
function trimPostCardsForSsr(
  posts: IPostItem[],
  locale: SeoLocale,
): IPostItem[] {
  const authorPool = new Map<string, NonNullable<IPostItem['authorProfile']>>();
  return posts.map((post) => {
    const localized = resolveLocalizedPost(post, locale);
    let sharedAuthor = post.authorProfile;
    if (sharedAuthor) {
      const key = `${sharedAuthor.id || ''}|${sharedAuthor.username || ''}|${sharedAuthor.fullName || ''}|${sharedAuthor.avatarUrl || ''}`;
      const existing = authorPool.get(key);
      if (existing) {
        sharedAuthor = existing;
      } else {
        const cleanAuthor: NonNullable<IPostItem['authorProfile']> = {
          id: sharedAuthor.id,
          username: sharedAuthor.username,
          fullName: sharedAuthor.fullName || '',
          avatarUrl: sharedAuthor.avatarUrl || '',
        };
        authorPool.set(key, cleanAuthor);
        sharedAuthor = cleanAuthor;
      }
    }
    return {
      id: post.id,
      ...(post._id ? { _id: post._id } : {}),
      slug: post.slug,
      title: localized.title,
      description: localized.description,
      image: post.image,
      categories: post.categories,
      createdAt: post.createdAt,
      ...(post.user_id ? { user_id: post.user_id } : {}),
      ...(sharedAuthor ? { authorProfile: sharedAuthor } : {}),
      defaultLocale: localized.resolvedLocale,
    };
  });
}

/**
 * Strip heavy article `content` and unused locale translation bodies from a
 * detail post during SSR document render. The active locale's pre-enhanced
 * HTML is passed through `setSsrPostBodyHtml` and hydrated from the DOM.
 */
function trimPostDetailForSsr(
  post: IPostItemDetail,
  locale: SeoLocale,
  slugParam: string,
): {
  slimPost: IPostItemDetail;
  ssrSeoDescription: string;
  ssrWordCount: number;
  ssrReadingMinutes: number;
} {
  const localized = resolveLocalizedPost(post, locale);
  const plainContent = stripHtml(localized.content);
  const ssrSeoDescription = truncateDescription(
    stripHtml(localized.description) || plainContent || SITE_DESCRIPTION,
    200,
  );
  const ssrWordCount = countPlainWords(plainContent);
  const ssrReadingMinutes = estimateReadingMinutes(plainContent);
  const enhancedHtml = enhancePostHtml(localized.content);
  const canonicalSlug = (post.slug || slugParam || post.id || '').trim();
  setSsrPostBodyHtml(
    `${canonicalSlug}:${localized.resolvedLocale}`,
    enhancedHtml,
  );

  const slimPost: IPostItemDetail = {
    id: post.id,
    ...(post._id ? { _id: post._id } : {}),
    slug: post.slug,
    title: localized.title,
    description: localized.description,
    content: '',
    image: post.image,
    categories: post.categories,
    createdAt: post.createdAt,
    ...(post.updatedAt ? { updatedAt: post.updatedAt } : {}),
    ...(post.user_id ? { user_id: post.user_id } : {}),
    author: post.author || '',
    ...(post.authorProfile ? { authorProfile: post.authorProfile } : {}),
    defaultLocale: localized.defaultLocale,
    availableLocales: localized.availableLocales,
    translations: {
      [localized.resolvedLocale]: {
        title: localized.title,
        description: localized.description,
      },
    },
  };

  return {
    slimPost,
    ssrSeoDescription,
    ssrWordCount,
    ssrReadingMinutes,
  };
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
  ssrTrimmed?: boolean;
}

export const getHomeDataFn = createServerFn({ method: 'GET' })
  .validator((input: { page?: number; slim?: boolean }) => ({
    page:
      typeof input?.page === 'number' &&
      Number.isFinite(input.page) &&
      input.page >= 1
        ? Math.floor(input.page)
        : 1,
    slim: Boolean(input?.slim),
  }))
  .handler(async ({ data }): Promise<IHomeLoaderData> => {
    const page = data.page;
    const initialLocale = normalizeSeoLocale(resolveLangFromCookies());
    if (page === 1) {
      const postsResult = await fetchPostsServer(1, 6);
      const rawPosts = postsResult ? postsResult.posts : null;
      const initialPosts =
        rawPosts && data.slim
          ? trimPostCardsForSsr(rawPosts, initialLocale)
          : rawPosts;
      // On SSR page 1, omit duplicate initialRecentPosts so the first 3 posts
      // are not serialized twice into `$_TSR`; HomeClient slices initialPosts.
      const initialRecentPosts = data.slim
        ? null
        : initialPosts
          ? initialPosts.slice(0, 3)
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
        ...(data.slim ? { ssrTrimmed: true } : {}),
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

    const rawPosts = postsResult ? postsResult.posts : null;
    const initialPosts =
      rawPosts && data.slim
        ? trimPostCardsForSsr(rawPosts, initialLocale)
        : rawPosts;
    if (initialRecentPosts && data.slim) {
      initialRecentPosts = trimPostCardsForSsr(
        initialRecentPosts,
        initialLocale,
      );
    }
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
      ...(data.slim ? { ssrTrimmed: true } : {}),
    };
  });

export interface IAboutLoaderData {
  initialLocale: AboutLocale;
  initialTeam: IAboutTeamPayload;
  siteUrl: string;
  seoMeta: {
    title: string;
    description: string;
    keywords: string[];
  };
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

    const meta = ABOUT_METADATA[initialLocale] || ABOUT_METADATA.vi;
    return {
      initialLocale,
      initialTeam,
      siteUrl: getSiteUrl(),
      seoMeta: {
        title: meta.title,
        description: meta.description,
        keywords: meta.keywords,
      },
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
  ssrBodyOmitted?: boolean;
  ssrSeoDescription?: string;
  ssrWordCount?: number;
  ssrReadingMinutes?: number;
  seoKeywords?: string[];
  seoOgLocale?: string;
}

export const getBlogDetailDataFn = createServerFn({ method: 'GET' })
  .validator((input: { blogId?: string; omitBody?: boolean }) => ({
    blogId: typeof input?.blogId === 'string' ? input.blogId : '',
    omitBody: Boolean(input?.omitBody),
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
    const rawPost = postResult.data;

    let initialRecentPosts: IPostItem[] | null = cachedRecent;
    if (!initialRecentPosts && recentPromise) {
      const raced = await raceWithTimeout(recentPromise, RECENT_POSTS_GRACE_MS);
      if (raced.settled) {
        initialRecentPosts =
          rawPost !== null || raced.value.length > 0 ? raced.value : null;
      } else {
        initialRecentPosts = peekCachedRecentPostsServer(4, {
          allowStale: true,
        });
      }
    }

    const computeBlogSeo = (
      sourcePost: IPostItemDetail,
      descFallback: string,
    ) => {
      const loc = resolveLocalizedPost(sourcePost, initialLocale);
      const seoKeywords = extractPostKeywords(
        {
          title: loc.title,
          description: loc.description,
          categories: sourcePost.categories,
        },
        12,
      );
      const seoOgLocale =
        sourcePost.translations || sourcePost.defaultLocale
          ? POST_LOCALE_META[loc.resolvedLocale].ogLocale
          : detectContentLanguage(`${loc.title} ${descFallback}`).replace(
              '-',
              '_',
            );
      return { seoKeywords, seoOgLocale };
    };

    if (data.omitBody && rawPost) {
      const { slimPost, ssrSeoDescription, ssrWordCount, ssrReadingMinutes } =
        trimPostDetailForSsr(rawPost, initialLocale, decodedSlug);
      const slimRecent = initialRecentPosts
        ? trimPostCardsForSsr(initialRecentPosts, initialLocale)
        : null;
      const { seoKeywords, seoOgLocale } = computeBlogSeo(
        rawPost,
        ssrSeoDescription,
      );
      return {
        status: postResult.status,
        post: slimPost,
        recentPosts: slimRecent,
        slugParam: decodedSlug,
        initialLocale,
        siteUrl,
        ssrBodyOmitted: true,
        ssrSeoDescription,
        ssrWordCount,
        ssrReadingMinutes,
        seoKeywords,
        seoOgLocale,
      };
    }

    const blogSeo = rawPost
      ? computeBlogSeo(
          rawPost,
          truncateDescription(
            stripHtml(rawPost.description) ||
              stripHtml(rawPost.content) ||
              SITE_DESCRIPTION,
            165,
          ),
        )
      : {};

    return {
      status: postResult.status,
      post: rawPost,
      recentPosts: initialRecentPosts,
      slugParam: decodedSlug,
      initialLocale,
      siteUrl,
      ...blogSeo,
    };
  });

export interface IPublicCvLoaderData {
  isReserved: boolean;
  status: number;
  data: ICvEnvelopeResponse | null;
  username: string;
  initialLocale: SeoLocale;
  siteUrl: string;
  seoKeywords?: string[];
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
      ...(cvResult.data
        ? { seoKeywords: extractCvKeywords(cvResult.data) }
        : {}),
    };
  });

export interface IMobileAppLoaderData {
  initialLocale: SeoLocale;
  siteUrl: string;
  release: IMobileAppRelease;
  seoMeta: {
    title: string;
    description: string;
    keywords: string[];
  };
}

export const getMobileAppDataFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<IMobileAppLoaderData> => {
    const initialLocale = normalizeSeoLocale(resolveLangFromCookies());
    const fullRelease = await fetchLatestMobileReleaseServer();
    const activeChangelog =
      fullRelease.changelog[initialLocale] || fullRelease.changelog.vi;
    const release: IMobileAppRelease = {
      ...fullRelease,
      changelog: {
        vi: initialLocale === 'vi' ? activeChangelog : [],
        en: initialLocale === 'en' ? activeChangelog : [],
        ja: initialLocale === 'ja' ? activeChangelog : [],
      },
    };
    const meta = MOBILE_APP_SEO_META[initialLocale] || MOBILE_APP_SEO_META.vi;

    return {
      initialLocale,
      siteUrl: getSiteUrl(),
      release,
      seoMeta: {
        title: meta.title,
        description: meta.description,
        keywords: meta.keywords,
      },
    };
  },
);

export const invalidatePostCachesFn = createServerFn({ method: 'POST' })
  .validator((input?: IInvalidatePostCachesInput) => ({
    refs: sanitizePostCacheInvalidationRefs(input),
  }))
  .handler(async ({ data }): Promise<IInvalidatePostCachesResult> => {
    const rawToken = getCookie('accessToken') || getCookie('ssoToken');
    return executeAuthenticatedPostCacheInvalidation({
      token: typeof rawToken === 'string' ? rawToken : null,
      refs: data.refs,
    });
  });
