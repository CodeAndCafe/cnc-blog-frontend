'use client';

import { useEffect, useMemo, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { useLocale } from '@/hooks/useLocale';

import PostBlog from '@/components/post-blog';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';

import { POST_DELETED_FLASH_KEY } from '@/utils/post-ownership';

import type { IPostItem } from '@/types/model/posts';

export interface HomeClientProps {
  initialRecentPosts: IPostItem[] | null;
  initialPosts: IPostItem[] | null;
  initialPage: number;
  initialTotalPages: number;
  initialLocale?: string;
  ssrTrimmed?: boolean;
}

function buildPageSearch(page: number): { page?: number } {
  return page <= 1 ? {} : { page };
}

type PaginationEntry =
  | { type: 'page'; page: number; desktopOnly?: boolean }
  | { type: 'ellipsis'; key: string };

function buildPaginationEntries(
  currentPage: number,
  totalPages: number,
): PaginationEntry[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => ({
      type: 'page',
      page: index + 1,
    }));
  }

  const clampedCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const entries: PaginationEntry[] = [{ type: 'page', page: 1 }];

  if (clampedCurrent <= 3) {
    entries.push({ type: 'page', page: 2 });
    entries.push({ type: 'page', page: 3 });
    if (totalPages > 5) {
      entries.push({ type: 'page', page: 4, desktopOnly: true });
    }
    entries.push({ type: 'ellipsis', key: 'ellipsis-right' });
  } else if (clampedCurrent >= totalPages - 2) {
    entries.push({ type: 'ellipsis', key: 'ellipsis-left' });
    if (totalPages > 5) {
      entries.push({
        type: 'page',
        page: totalPages - 3,
        desktopOnly: true,
      });
    }
    entries.push({ type: 'page', page: totalPages - 2 });
    entries.push({ type: 'page', page: totalPages - 1 });
  } else {
    entries.push({ type: 'ellipsis', key: 'ellipsis-left' });
    entries.push({
      type: 'page',
      page: clampedCurrent - 1,
      desktopOnly: true,
    });
    entries.push({ type: 'page', page: clampedCurrent });
    entries.push({
      type: 'page',
      page: clampedCurrent + 1,
      desktopOnly: true,
    });
    entries.push({ type: 'ellipsis', key: 'ellipsis-right' });
  }

  entries.push({ type: 'page', page: totalPages });
  return entries;
}

export default function HomeClient({
  initialRecentPosts,
  initialPosts,
  initialPage,
  initialTotalPages,
  initialLocale,
  ssrTrimmed = false,
}: HomeClientProps) {
  const { t } = useTranslation();
  const { currentLocale } = useLocale();
  const derivedInitialRecentPosts =
    initialRecentPosts ??
    (initialPage === 1 && initialPosts ? initialPosts.slice(0, 3) : null);
  const [fallbackRecentPosts, setFallbackRecentPosts] = useState<IPostItem[]>(
    [],
  );
  const [fallbackListPost, setFallbackListPost] = useState<IPostItem[]>([]);
  const [localeOverridePosts, setLocaleOverridePosts] = useState<
    IPostItem[] | null
  >(null);
  const [localeOverrideRecent, setLocaleOverrideRecent] = useState<
    IPostItem[] | null
  >(null);
  const [fallbackTotalPages, setFallbackTotalPages] = useState(
    Math.max(1, initialTotalPages),
  );
  const [isRecentLoading, setIsRecentLoading] = useState(
    derivedInitialRecentPosts === null,
  );
  const [isListLoading, setIsListLoading] = useState(initialPosts === null);
  const [deletedToastTitle, setDeletedToastTitle] = useState<string | null>(
    null,
  );

  // When SSR trimmed card payloads to initialLocale, fetch full trilingual
  // posts on demand if the visitor switches language on the client.
  useEffect(() => {
    if (
      !ssrTrimmed ||
      !initialLocale ||
      currentLocale === initialLocale ||
      localeOverridePosts !== null
    ) {
      return;
    }
    let cancelled = false;
    void import('@/requests/posts').then(({ getPostsRequest }) => {
      void getPostsRequest(initialPage, 6).then((res) => {
        if (cancelled || !res?.posts) return;
        setLocaleOverridePosts(res.posts);
        if (initialPage === 1) {
          setLocaleOverrideRecent(res.posts.slice(0, 3));
        }
      });
      if (initialPage > 1) {
        void getPostsRequest(1, 3).then((res) => {
          if (!cancelled && res?.posts) {
            setLocaleOverrideRecent(res.posts);
          }
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ssrTrimmed, initialLocale, currentLocale, initialPage, localeOverridePosts]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const flashedTitle = window.sessionStorage.getItem(
        POST_DELETED_FLASH_KEY,
      );
      if (flashedTitle !== null) {
        window.sessionStorage.removeItem(POST_DELETED_FLASH_KEY);
        setDeletedToastTitle(flashedTitle.trim());
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (deletedToastTitle === null) return;
    const timer = setTimeout(() => setDeletedToastTitle(null), 4000);
    return () => clearTimeout(timer);
  }, [deletedToastTitle]);

  useEffect(() => {
    if (derivedInitialRecentPosts !== null) {
      setIsRecentLoading(false);
      return;
    }
    if (initialPage === 1 && initialPosts === null) {
      // Derived from the page 1 list request below to avoid duplicate client fetches
      return;
    }

    let cancelled = false;
    setIsRecentLoading(true);
    void import('@/requests/posts')
      .then(({ getPostsRequest }) => getPostsRequest(1, 3))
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
  }, [derivedInitialRecentPosts, initialPosts, initialPage]);

  useEffect(() => {
    if (initialPosts !== null) {
      setIsListLoading(false);
      return;
    }

    let cancelled = false;
    const deriveRecent = initialPage === 1 && initialRecentPosts === null;
    setIsListLoading(true);
    if (deriveRecent) {
      setIsRecentLoading(true);
    }
    void import('@/requests/posts')
      .then(({ getPostsRequest }) => getPostsRequest(initialPage, 6))
      .then((response) => {
        if (!cancelled) {
          const nextPosts = response?.posts || [];
          setFallbackListPost(nextPosts);
          if (deriveRecent) {
            setFallbackRecentPosts(nextPosts.slice(0, 3));
          }
          const computedPages = Math.max(
            1,
            response?.totalPage || Math.ceil((response?.totalPosts || 0) / 6),
          );
          setFallbackTotalPages(computedPages);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFallbackListPost([]);
          if (deriveRecent) {
            setFallbackRecentPosts([]);
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsListLoading(false);
          if (deriveRecent) {
            setIsRecentLoading(false);
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialPosts, initialPage, initialRecentPosts]);

  const recentPosts =
    localeOverrideRecent ?? derivedInitialRecentPosts ?? fallbackRecentPosts;
  const listPost = localeOverridePosts ?? initialPosts ?? fallbackListPost;
  const activeCurrentPage = initialPage;
  const totalPage =
    initialPosts !== null
      ? Math.max(1, initialTotalPages)
      : Math.max(1, fallbackTotalPages);

  const recentCountClass = `recent-count-${Math.min(recentPosts?.length || 0, 3)}`;
  const paginationEntries = useMemo(
    () => buildPaginationEntries(activeCurrentPage, totalPage),
    [activeCurrentPage, totalPage],
  );

  return (
    <main className="blog-page">
      {deletedToastTitle !== null && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-50 flex items-center gap-2 rounded-xl border border-primary/40 bg-[var(--surface-card)] px-4 py-3 text-sm font-medium text-[var(--color-01)] shadow-xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:max-w-md"
        >
          <svg
            className="h-4 w-4 shrink-0 text-emerald-500"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
          <span className="min-w-0 flex-1 break-words">
            {deletedToastTitle
              ? t('pages.deletePost.deletedToastWithTitle', {
                  title: deletedToastTitle,
                })
              : t('pages.deletePost.deletedToast')}
          </span>
          <button
            type="button"
            onClick={() => setDeletedToastTitle(null)}
            aria-label={t('common.close')}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      <h1 className="blog-header">THE BLOG</h1>
      <div className="blog-body">
        <section className="recent-blog-post">
          <h2 className="title" suppressHydrationWarning>
            {t('pages.posts.recent_blog_posts')}
          </h2>
          {isRecentLoading ? (
            <div className="recent-content recent-count-3">
              <div className="post-0 flex flex-col gap-4 p-3 sm:p-4">
                <Skeleton className="aspect-[16/10] w-full rounded-xl lg:aspect-auto lg:h-[260px]" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-7 w-3/4" />
                <Skeleton className="h-12 w-full" />
              </div>
              <div className="post-1 flex flex-col gap-4 p-3 sm:p-4 lg:flex-row lg:gap-5">
                <Skeleton className="aspect-[16/10] w-full shrink-0 rounded-xl lg:aspect-auto lg:h-[155px] lg:w-[210px]" />
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-10 w-5/6" />
                </div>
              </div>
              <div className="post-2 flex flex-col gap-4 p-3 sm:p-4 lg:flex-row lg:gap-5">
                <Skeleton className="aspect-[16/10] w-full shrink-0 rounded-xl lg:aspect-auto lg:h-[155px] lg:w-[210px]" />
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-10 w-5/6" />
                </div>
              </div>
            </div>
          ) : (
            <div className={`recent-content ${recentCountClass}`}>
              {recentPosts?.map((item: IPostItem, index: number) => (
                <PostBlog
                  key={item.id ?? item._id ?? `${item.title}-${index}`}
                  postItems={item}
                  customClass={`post-${index}`}
                  priority={index === 0}
                  eagerLoad={index < 3}
                />
              ))}
            </div>
          )}
        </section>

        <section className="all-blog-post">
          <h2 className="title" suppressHydrationWarning>
            {t('pages.posts.all_blog_posts')}
          </h2>
          {isListLoading ? (
            <div className="all-content">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-4 p-3 sm:p-4">
                  <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-7 w-4/5" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="all-content">
                {listPost?.map((item: IPostItem, index: number) => (
                  <PostBlog
                    key={item.id ?? item._id ?? `${item.title}-${index}`}
                    postItems={item}
                    customClass={`post-${index}`}
                  />
                ))}
              </div>
              {!listPost.length && (
                <div
                  className="py-12 text-center text-lg font-medium text-[var(--color-05)]"
                  suppressHydrationWarning
                >
                  {t('pages.posts.no_posts')}
                </div>
              )}
              {!!listPost.length && (
                <div className="mt-6 border-t border-foreground/30 pt-6">
                  <Pagination>
                    <PaginationContent className="flex w-full items-center justify-between gap-2">
                      <PaginationItem className="shrink-0">
                        <PaginationPrevious
                          disabled={activeCurrentPage <= 1}
                          to={activeCurrentPage > 1 ? '/' : undefined}
                          search={
                            activeCurrentPage > 1
                              ? buildPageSearch(activeCurrentPage - 1)
                              : undefined
                          }
                        />
                      </PaginationItem>
                      <PaginationItem className="min-w-0 flex-1">
                        <ul className="pagination m-0 list-none p-0">
                          {paginationEntries.map((entry) =>
                            entry.type === 'ellipsis' ? (
                              <PaginationItem key={entry.key}>
                                <PaginationEllipsis />
                              </PaginationItem>
                            ) : (
                              <PaginationItem
                                key={entry.page}
                                className={
                                  entry.desktopOnly
                                    ? 'hidden sm:list-item'
                                    : undefined
                                }
                              >
                                <PaginationLink
                                  to="/"
                                  search={buildPageSearch(entry.page)}
                                  isActive={activeCurrentPage === entry.page}
                                >
                                  {entry.page}
                                </PaginationLink>
                              </PaginationItem>
                            ),
                          )}
                        </ul>
                      </PaginationItem>
                      <PaginationItem className="shrink-0">
                        <PaginationNext
                          disabled={activeCurrentPage >= totalPage}
                          to={activeCurrentPage < totalPage ? '/' : undefined}
                          search={
                            activeCurrentPage < totalPage
                              ? buildPageSearch(activeCurrentPage + 1)
                              : undefined
                          }
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
