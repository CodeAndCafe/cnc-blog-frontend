'use client';

import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import {
  ArrowLeft,
  Check,
  Globe,
  Languages,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { ensureLocaleLoaded } from '@/lib/i18n/loader';
import {
  getClientPostCacheVersion,
  invalidatePostsClientCache,
} from '@/lib/posts-client-cache';
import { estimateReadingMinutes } from '@/lib/seo/keywords';
import { isReservedUsername } from '@/lib/seo/site';
import { getSsrPostBodyHtml } from '@/lib/ssr-post-body';
import { useAuthViewer } from '@/hooks/useAuthViewer';
import { useLocale } from '@/hooks/useLocale';

import BaseTab from '@/components/base/BaseTab';
import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import PostShareActions from '@/components/chat/PostShareActions';
import PostBlog from '@/components/post-blog';
import { Skeleton } from '@/components/ui/skeleton';

import {
  deletePostRequest,
  getPostDetailRequest,
  getPostsRequest,
} from '@/requests/posts';
import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';
import { getDeletePostErrorMessage } from '@/utils/delete-post-error';
import {
  applyImageFallbackOnError,
  buildPostCoverImageProps,
} from '@/utils/image-opt';
import { enhancePostHtml } from '@/utils/post-html';
import { POST_LOCALE_META, resolveLocalizedPost } from '@/utils/post-i18n';
import {
  canEditPost,
  getPostEditRef,
  POST_DELETED_FLASH_KEY,
  POST_UPDATED_FLASH_KEY,
  resolvePostCoverUrl,
} from '@/utils/post-ownership';
import { formatEditorialDate, toIsoDateString } from '@/utils/realtimeUi';

import type { IPostItem, IPostItemDetail } from '@/types/model/posts';

export interface BlogDetailClientProps {
  initialPost: IPostItemDetail | null;
  initialRecentPosts: IPostItem[] | null;
  slugParam: string;
  initialLocale?: string;
  ssrBodyOmitted?: boolean;
  ssrReadingMinutes?: number;
}

const PostCommentsSection = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/components/comments/PostCommentsSection'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});
const DeletePostDialog = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/components/posts/DeletePostDialog'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

function hasCommentDeepLinkHash(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location.hash.startsWith('#comment-')
  );
}

function toIsoDate(date?: string): string | undefined {
  return toIsoDateString(date);
}

const INITIAL_SSR_BODY_SNAPSHOT: {
  slug: string;
  html: string;
  cacheVersion: number;
} = (() => {
  if (typeof document === 'undefined') {
    return { slug: '', html: '', cacheVersion: 0 };
  }
  const el = document.getElementById('cnc-post-body-html');
  return {
    slug: (el?.getAttribute('data-post-slug') || '').trim(),
    html: el?.innerHTML ?? '',
    cacheVersion: getClientPostCacheVersion(),
  };
})();

export default function BlogDetailClient({
  initialPost,
  initialRecentPosts,
  slugParam,
  initialLocale,
  ssrBodyOmitted = false,
  ssrReadingMinutes,
}: BlogDetailClientProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
  const viewer = useAuthViewer();
  const { currentLocale, changeLanguage } = useLocale();
  const [fallbackPost, setFallbackPost] = useState<IPostItemDetail | null>(
    null,
  );
  const [hydratedFullPost, setHydratedFullPost] =
    useState<IPostItemDetail | null>(null);
  const [ssrDomBodyState] = useState<{
    slug: string;
    html: string;
    cacheVersion: number;
  }>(() => {
    const initialCanonicalSlug = (initialPost?.slug || slugParam || '').trim();
    if (typeof document === 'undefined') {
      return { slug: initialCanonicalSlug, html: '', cacheVersion: 0 };
    }
    const currentCacheVersion = getClientPostCacheVersion();
    const canReuseInitialSnapshot =
      Boolean(INITIAL_SSR_BODY_SNAPSHOT.html) &&
      currentCacheVersion === INITIAL_SSR_BODY_SNAPSHOT.cacheVersion &&
      (!INITIAL_SSR_BODY_SNAPSHOT.slug ||
        INITIAL_SSR_BODY_SNAPSHOT.slug === initialCanonicalSlug);
    if (canReuseInitialSnapshot) {
      return {
        slug: initialCanonicalSlug,
        html: INITIAL_SSR_BODY_SNAPSHOT.html,
        cacheVersion: INITIAL_SSR_BODY_SNAPSHOT.cacheVersion,
      };
    }
    const liveEl = document.getElementById('cnc-post-body-html');
    const liveSlug = (liveEl?.getAttribute('data-post-slug') || '').trim();
    const canReuseLive =
      Boolean(liveEl?.innerHTML) &&
      (!liveSlug || liveSlug === initialCanonicalSlug);
    return {
      slug: initialCanonicalSlug,
      html: canReuseLive ? (liveEl?.innerHTML ?? '') : '',
      cacheVersion: currentCacheVersion,
    };
  });
  const [fallbackRecentPosts, setFallbackRecentPosts] = useState<IPostItem[]>(
    [],
  );
  const [isDetailLoading, setIsDetailLoading] = useState(initialPost === null);
  const [isRecentLoading, setIsRecentLoading] = useState(
    initialRecentPosts === null,
  );
  const [showUpdatedToast, setShowUpdatedToast] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [shouldLoadComments, setShouldLoadComments] = useState(false);
  const commentsSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialPost !== null) {
      setIsDetailLoading(false);
      return;
    }

    if (!slugParam) {
      setIsDetailLoading(false);
      return;
    }

    let cancelled = false;
    setIsDetailLoading(true);
    getPostDetailRequest(slugParam)
      .then((response) => {
        if (!cancelled) {
          setFallbackPost(response || null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFallbackPost(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialPost, slugParam]);

  useEffect(() => {
    if (initialRecentPosts !== null) {
      setIsRecentLoading(false);
      return;
    }

    let cancelled = false;
    setIsRecentLoading(true);
    getPostsRequest(1, 4)
      .then((response) => {
        if (!cancelled) {
          setFallbackRecentPosts(response?.posts || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFallbackRecentPosts([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRecentLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialRecentPosts]);

  useEffect(() => {
    setHydratedFullPost(null);
  }, [slugParam]);

  useEffect(() => {
    if (!ssrBodyOmitted || !slugParam || hydratedFullPost) return;
    const currentSlug = (initialPost?.slug || slugParam || '').trim();
    const needsOtherLocale =
      Boolean(initialLocale) && currentLocale !== initialLocale;
    const cacheInvalidated =
      getClientPostCacheVersion() !== ssrDomBodyState.cacheVersion;
    const missingDomBody =
      cacheInvalidated ||
      !ssrDomBodyState.html ||
      ssrDomBodyState.slug !== currentSlug;
    if (!needsOtherLocale && !missingDomBody) return;

    let cancelled = false;
    void getPostDetailRequest(currentSlug)
      .then((full) => {
        if (!cancelled && full) {
          setHydratedFullPost(full);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [
    ssrBodyOmitted,
    slugParam,
    hydratedFullPost,
    initialPost?.slug,
    initialLocale,
    currentLocale,
    ssrDomBodyState.html,
    ssrDomBodyState.slug,
    ssrDomBodyState.cacheVersion,
  ]);

  const post = hydratedFullPost ?? initialPost ?? fallbackPost;
  const localized = useMemo(
    () => (post ? resolveLocalizedPost(post, currentLocale) : null),
    [post, currentLocale],
  );
  const localizedShareTarget = useMemo(() => {
    if (!post || !localized) return null;
    return {
      ...post,
      title: localized.title,
      description: localized.description,
    };
  }, [post, localized]);
  const recentPosts = useMemo(() => {
    const raw = initialRecentPosts ?? fallbackRecentPosts;
    if (!post) return raw.slice(0, 3);
    const currentId = String(post.id ?? post._id ?? '').trim();
    const currentSlug = (post.slug || slugParam || '').trim();
    return raw
      .filter((item) => {
        const itemId = String(item.id ?? item._id ?? '').trim();
        const itemSlug = (item.slug || '').trim();
        if (currentId && itemId && itemId === currentId) return false;
        if (currentSlug && itemSlug && itemSlug === currentSlug) return false;
        return true;
      })
      .slice(0, 3);
  }, [initialRecentPosts, fallbackRecentPosts, post, slugParam]);
  const readingMinutes = useMemo(() => {
    if (localized?.content) return estimateReadingMinutes(localized.content);
    if (typeof ssrReadingMinutes === 'number' && ssrReadingMinutes > 0) {
      return ssrReadingMinutes;
    }
    return null;
  }, [localized?.content, ssrReadingMinutes]);

  const canEdit = useMemo(() => canEditPost(post, viewer), [post, viewer]);
  const editTargetRef = useMemo(
    () => getPostEditRef(post) || slugParam.trim(),
    [post, slugParam],
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !post) return;
    try {
      const flashedRef = window.sessionStorage.getItem(POST_UPDATED_FLASH_KEY);
      if (
        flashedRef &&
        (flashedRef === post.slug ||
          flashedRef === post.id ||
          flashedRef === slugParam)
      ) {
        window.sessionStorage.removeItem(POST_UPDATED_FLASH_KEY);
        setShowUpdatedToast(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [post, slugParam]);

  useEffect(() => {
    if (!showUpdatedToast) return;
    const timer = setTimeout(() => setShowUpdatedToast(false), 3500);
    return () => clearTimeout(timer);
  }, [showUpdatedToast]);

  useEffect(() => {
    setDeleteDialogOpen(false);
    setDeleteError('');
    setIsDeleting(false);
    setShouldLoadComments(hasCommentDeepLinkHash());
  }, [slugParam]);

  useEffect(() => {
    if (shouldLoadComments || typeof window === 'undefined') return;
    if (hasCommentDeepLinkHash()) {
      setShouldLoadComments(true);
      return;
    }

    const onHashChange = () => {
      if (hasCommentDeepLinkHash()) {
        setShouldLoadComments(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);

    const sentinel = commentsSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') {
      if (post) {
        setShouldLoadComments(true);
      }
      return () => {
        window.removeEventListener('hashchange', onHashChange);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          startTransition(() => {
            setShouldLoadComments(true);
          });
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px', threshold: 0 },
    );
    observer.observe(sentinel);

    return () => {
      window.removeEventListener('hashchange', onHashChange);
      observer.disconnect();
    };
  }, [shouldLoadComments, post]);

  const handleConfirmDelete = async () => {
    if (isDeleting || !post || !editTargetRef) return;
    setIsDeleting(true);
    setDeleteError('');

    const oldSlug = post.slug?.trim() || '';
    const postId = String(post.id || post._id || post.post_id || '').trim();

    try {
      const res = await deletePostRequest(editTargetRef);
      const affectedRefs = [
        oldSlug,
        res?.slug,
        postId,
        res?.postId,
        slugParam.trim(),
        editTargetRef,
      ].filter((value): value is string => Boolean(value));

      invalidatePostsClientCache(affectedRefs);
      try {
        const { invalidatePostCachesFn } = await import('@/server/loaders');
        await invalidatePostCachesFn({
          data: {
            oldSlug: oldSlug || undefined,
            newSlug: res?.slug || undefined,
            postId: res?.postId || postId || undefined,
            slugs: affectedRefs,
          },
        });
      } catch {
        // Never block post deletion navigation on best-effort server cache purge
      }

      const localizedTitle =
        localized?.title?.trim() || post.title?.trim() || '';
      try {
        window.sessionStorage.setItem(POST_DELETED_FLASH_KEY, localizedTitle);
      } catch {
        // Ignore storage errors in restricted environments
      }
      setDeleteDialogOpen(false);
      await router.invalidate();
      await navigate({ to: '/', replace: true });
    } catch (error: unknown) {
      setDeleteError(getDeletePostErrorMessage(error, t));
    } finally {
      setIsDeleting(false);
    }
  };

  const isEditedPost = useMemo(() => {
    if (!post?.createdAt || !post?.updatedAt) return false;
    const createdMs = Date.parse(post.createdAt);
    const updatedMs = Date.parse(post.updatedAt);
    if (!Number.isFinite(createdMs) || !Number.isFinite(updatedMs)) {
      return false;
    }
    return updatedMs - createdMs > 60_000;
  }, [post?.createdAt, post?.updatedAt]);

  const coverImageSrc = resolvePostCoverUrl(post?.image);
  const coverImage = useMemo(
    () =>
      coverImageSrc ? buildPostCoverImageProps(coverImageSrc, 'detail') : null,
    [coverImageSrc],
  );
  const [useRawCoverFallback, setUseRawCoverFallback] = useState(false);
  const coverImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setUseRawCoverFallback(false);
  }, [coverImageSrc]);

  useEffect(() => {
    const img = coverImgRef.current;
    if (
      img &&
      coverImage?.isOptimized &&
      !useRawCoverFallback &&
      img.complete &&
      img.naturalWidth === 0
    ) {
      setUseRawCoverFallback(true);
    }
  }, [coverImage?.isOptimized, useRawCoverFallback]);

  const formatDate = (date: string) => {
    return formatEditorialDate(date, i18n.resolvedLanguage || i18n.language);
  };

  const canonicalPostSlug = (post?.slug || slugParam || post?.id || '').trim();

  const processedContent = useMemo(() => {
    if (localized?.content) {
      return enhancePostHtml(localized.content);
    }
    if (ssrBodyOmitted && post && localized) {
      if (typeof window === 'undefined') {
        return (
          getSsrPostBodyHtml(
            `${canonicalPostSlug}:${localized.resolvedLocale}`,
          ) || ''
        );
      }
      if (
        getClientPostCacheVersion() === ssrDomBodyState.cacheVersion &&
        ssrDomBodyState.slug === canonicalPostSlug &&
        ssrDomBodyState.html
      ) {
        return ssrDomBodyState.html;
      }
    }
    return '';
  }, [
    localized,
    ssrBodyOmitted,
    post,
    canonicalPostSlug,
    ssrDomBodyState.slug,
    ssrDomBodyState.html,
    ssrDomBodyState.cacheVersion,
  ]);

  const authorUsername = post?.authorProfile?.username?.trim() || '';
  const hasPublicAuthorProfile = Boolean(
    authorUsername && !isReservedUsername(authorUsername),
  );
  const authorDisplayName =
    post?.authorProfile?.fullName?.trim() ||
    authorUsername ||
    post?.author?.trim() ||
    '';

  return (
    <main className="blog-detail">
      {showUpdatedToast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-50 flex items-center gap-2 rounded-xl border border-primary/40 bg-[var(--surface-card)] px-4 py-3 text-sm font-medium text-[var(--color-01)] shadow-xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:max-w-md"
        >
          <Check
            className="h-4 w-4 shrink-0 text-emerald-500"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">
            {t('pages.posts.updated_toast')}
          </span>
        </div>
      )}

      <article className="post-detail">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="back-link">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span suppressHydrationWarning>{t('pages.posts.back_to_all')}</span>
          </Link>
          {canEdit && editTargetRef && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/blogs/$blogId/edit"
                params={{ blogId: editTargetRef }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/[0.06] px-4 py-2 text-sm font-semibold text-[var(--ink-accent)] transition-colors hover:bg-[var(--color-03)] hover:text-[hsl(var(--primary-foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[36px]"
              >
                <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('pages.posts.edit_post')}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDeleteError('');
                  setDeleteDialogOpen(true);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-600 transition-colors hover:border-red-600 hover:bg-red-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-400 dark:hover:border-red-600 dark:hover:bg-red-600 dark:hover:text-white sm:min-h-[36px]"
              >
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('pages.deletePost.buttonShort')}</span>
              </button>
            </div>
          )}
        </div>

        {isDetailLoading ? (
          <div className="flex flex-col gap-5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-10 w-4/5" />
            <Skeleton className="h-14 w-full" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="aspect-[16/9] w-full max-w-full rounded-xl" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          post &&
          localized && (
            <>
              <div className="post-date flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:items-start sm:justify-between sm:gap-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                  {authorDisplayName && (
                    <>
                      {hasPublicAuthorProfile ? (
                        <Link
                          to="/$username"
                          params={{ username: authorUsername }}
                          className="inline-flex min-h-[24px] items-center gap-1.5 hover:underline"
                        >
                          <ChatUserAvatar
                            user={post?.authorProfile}
                            fallbackName={authorDisplayName}
                            size="xs"
                            decorative
                            priority
                          />
                          <span>{authorDisplayName}</span>
                        </Link>
                      ) : (
                        <span className="inline-flex min-h-[24px] items-center gap-1.5">
                          <ChatUserAvatar
                            user={post?.authorProfile}
                            fallbackName={authorDisplayName}
                            size="xs"
                            decorative
                            priority
                          />
                          <span>{authorDisplayName}</span>
                        </span>
                      )}
                      {post.createdAt && <span aria-hidden="true">•</span>}
                    </>
                  )}
                  {post.createdAt && (
                    <time
                      dateTime={toIsoDate(post.createdAt)}
                      suppressHydrationWarning
                    >
                      {formatDate(post.createdAt)}
                    </time>
                  )}
                  {readingMinutes && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span suppressHydrationWarning>
                        {t('pages.posts.reading_time', {
                          minutes: readingMinutes,
                        })}
                      </span>
                    </>
                  )}
                  {isEditedPost && post.updatedAt && (
                    <>
                      <span aria-hidden="true">•</span>
                      <time
                        dateTime={toIsoDate(post.updatedAt)}
                        className="text-xs font-medium text-[var(--color-05)]"
                        suppressHydrationWarning
                      >
                        {t('pages.posts.updated_at', {
                          date: formatDate(post.updatedAt),
                        })}
                      </time>
                    </>
                  )}
                </div>

                {localized.availableLocales.length > 1 && (
                  <div
                    role="group"
                    aria-label={t('pages.posts.available_languages')}
                    className="inline-flex shrink-0 items-center gap-0.5 self-start rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5"
                  >
                    <Globe
                      className="ml-1.5 mr-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-05)]"
                      aria-hidden="true"
                    />
                    {localized.availableLocales.map((loc) => {
                      const isCurrent = loc === localized.resolvedLocale;
                      const meta = POST_LOCALE_META[loc];
                      return (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => changeLanguage(loc)}
                          aria-pressed={isCurrent}
                          title={meta.nativeLabel}
                          className={`inline-flex min-h-[26px] items-center rounded-full px-2.5 text-[11px] font-bold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            isCurrent
                              ? 'bg-[var(--color-03)] text-[hsl(var(--primary-foreground))] shadow-sm'
                              : 'text-[var(--color-05)] hover:bg-[var(--surface-card)] hover:text-[var(--color-01)]'
                          }`}
                        >
                          {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {localized.isFallback && (
                <div
                  role="note"
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-xs text-[var(--color-05)]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Languages
                      className="h-4 w-4 shrink-0 text-[var(--color-02)]"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed" suppressHydrationWarning>
                      {t('pages.posts.translation_fallback_notice', {
                        requested: t(`common.language.${currentLocale}`),
                        shown:
                          POST_LOCALE_META[localized.resolvedLocale]
                            .nativeLabel,
                      })}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {localized.availableLocales.map((loc) => {
                      const meta = POST_LOCALE_META[loc];
                      return (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => changeLanguage(loc)}
                          className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span>{meta.shortLabel}</span>
                          <span className="font-normal text-[var(--color-05)]">
                            {meta.nativeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <h1 className="post-title">{localized.title}</h1>
              {localized.description && (
                <p className="post-description">{localized.description}</p>
              )}
              {!!post?.categories?.length && (
                <div className="post-category">
                  {post.categories.map((item, index) => (
                    <BaseTab key={`${item}-${index}`} name={item} />
                  ))}
                </div>
              )}
              {localizedShareTarget && (
                <PostShareActions
                  post={localizedShareTarget}
                  variant="detail"
                />
              )}
              {coverImage && (
                <img
                  ref={coverImgRef}
                  className="post-cover"
                  src={
                    useRawCoverFallback
                      ? coverImage.fallbackSrc
                      : coverImage.src
                  }
                  srcSet={useRawCoverFallback ? undefined : coverImage.srcSet}
                  sizes={useRawCoverFallback ? undefined : coverImage.sizes}
                  alt={localized.title || t('pages.posts.cover_alt')}
                  width={1200}
                  height={675}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  onError={(e) => {
                    if (coverImage.isOptimized && !useRawCoverFallback) {
                      applyImageFallbackOnError(
                        e.currentTarget,
                        coverImage.fallbackSrc,
                      );
                      setUseRawCoverFallback(true);
                    }
                  }}
                />
              )}
              <div
                id="cnc-post-body-html"
                data-post-slug={canonicalPostSlug}
                className="post-content"
                dangerouslySetInnerHTML={{ __html: processedContent }}
              />
              <div ref={commentsSentinelRef} className="min-h-[160px]">
                {shouldLoadComments ? (
                  <Suspense
                    fallback={
                      <div className="mt-8 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
                        <Skeleton className="h-6 w-40" />
                        <Skeleton className="h-24 w-full rounded-xl" />
                        <Skeleton className="h-16 w-full rounded-xl" />
                      </div>
                    }
                  >
                    <PostCommentsSection
                      postId={post.id || post._id || ''}
                      postSlug={canonicalPostSlug}
                      postAuthorId={post.user_id}
                    />
                  </Suspense>
                ) : (
                  <div
                    aria-hidden="true"
                    className="mt-8 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
                  >
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-24 w-full rounded-xl" />
                  </div>
                )}
              </div>
            </>
          )
        )}
      </article>

      <aside className="recent-post">
        <h2 className="title" suppressHydrationWarning>
          {t('pages.posts.recent_blog_posts')}
        </h2>
        <div className="recent-content">
          {isRecentLoading
            ? Array.from({ length: 2 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-3 p-3">
                  <Skeleton className="aspect-[16/10] w-full rounded-xl lg:aspect-auto lg:h-[165px]" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-6 w-4/5" />
                </div>
              ))
            : recentPosts?.map((item: IPostItem, index: number) => (
                <PostBlog
                  key={item.id ?? item._id ?? `${item.title}-${index}`}
                  postItems={item}
                  customClass={`post-${index}`}
                />
              ))}
        </div>
      </aside>
      {canEdit && deleteDialogOpen && post && editTargetRef && (
        <Suspense fallback={null}>
          <DeletePostDialog
            open={deleteDialogOpen}
            postTitle={localized?.title || post.title || ''}
            deleting={isDeleting}
            errorMessage={deleteError}
            onCancel={() => {
              if (!isDeleting) {
                setDeleteDialogOpen(false);
                setDeleteError('');
              }
            }}
            onConfirm={() => void handleConfirmDelete()}
          />
        </Suspense>
      )}
    </main>
  );
}
