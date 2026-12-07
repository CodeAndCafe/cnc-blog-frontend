'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import '@/styles/home.scss';

import PostBlog from '@/components/post-blog';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';

import { getPostsRequest } from '@/requests/posts';

import type { IPostItem } from '@/types/model/posts';

export interface HomeClientProps {
  initialRecentPosts: IPostItem[] | null;
  initialPosts: IPostItem[] | null;
  initialPage: number;
  initialTotalPages: number;
}

function buildPageHref(page: number): string {
  return page <= 1 ? '/' : `/?page=${page}`;
}

export default function HomeClient({
  initialRecentPosts,
  initialPosts,
  initialPage,
  initialTotalPages,
}: HomeClientProps) {
  const { t } = useTranslation();
  const [fallbackRecentPosts, setFallbackRecentPosts] = useState<IPostItem[]>(
    [],
  );
  const [fallbackListPost, setFallbackListPost] = useState<IPostItem[]>([]);
  const [fallbackTotalPages, setFallbackTotalPages] = useState(
    Math.max(1, initialTotalPages),
  );
  const [isRecentLoading, setIsRecentLoading] = useState(
    initialRecentPosts === null,
  );
  const [isListLoading, setIsListLoading] = useState(initialPosts === null);

  useEffect(() => {
    if (initialRecentPosts !== null) {
      setIsRecentLoading(false);
      return;
    }

    let cancelled = false;
    setIsRecentLoading(true);
    getPostsRequest(1, 3)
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
    if (initialPosts !== null) {
      setIsListLoading(false);
      return;
    }

    let cancelled = false;
    setIsListLoading(true);
    getPostsRequest(initialPage, 6)
      .then((response) => {
        if (!cancelled) {
          setFallbackListPost(response?.posts || []);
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
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsListLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialPosts, initialPage]);

  const recentPosts = initialRecentPosts ?? fallbackRecentPosts;
  const listPost = initialPosts ?? fallbackListPost;
  const activeCurrentPage = initialPage;
  const totalPage =
    initialPosts !== null
      ? Math.max(1, initialTotalPages)
      : Math.max(1, fallbackTotalPages);

  const recentCountClass = `recent-count-${Math.min(recentPosts?.length || 0, 3)}`;

  return (
    <main className="blog-page">
      <h1 className="blog-header">CODE &amp; CAFE</h1>
      <div className="blog-body">
        <section className="recent-blog-post">
          <h2 className="title" suppressHydrationWarning>
            {t('pages.posts.recent_blog_posts')}
          </h2>
          {isRecentLoading ? (
            <div className="recent-content recent-count-3">
              <div className="post-0 flex flex-col gap-4 p-4">
                <Skeleton className="h-[260px] w-full rounded-xl" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-7 w-3/4" />
                <Skeleton className="h-12 w-full" />
              </div>
              <div className="post-1 flex gap-5 p-4">
                <Skeleton className="h-[155px] w-[210px] shrink-0 rounded-xl" />
                <div className="flex flex-1 flex-col gap-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-10 w-5/6" />
                </div>
              </div>
              <div className="post-2 flex gap-5 p-4">
                <Skeleton className="h-[155px] w-[210px] shrink-0 rounded-xl" />
                <div className="flex flex-1 flex-col gap-3">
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
                />
              ))}
            </div>
          )}
        </section>

        <section className="all-blog-post">
          <h2 className="title">All blog posts</h2>
          {isListLoading ? (
            <div className="all-content">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-4 p-4">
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
                <div className="py-12 text-center text-lg font-medium text-[var(--color-05)]">
                  No posts
                </div>
              )}
              {!!listPost.length && (
                <div className="border-[var(--border-color-01)]/30 mt-4 border-t pt-6">
                  <Pagination>
                    <PaginationContent className="flex w-full items-center justify-between gap-2">
                      <PaginationItem>
                        <PaginationPrevious
                          disabled={activeCurrentPage <= 1}
                          href={
                            activeCurrentPage > 1
                              ? buildPageHref(activeCurrentPage - 1)
                              : undefined
                          }
                        />
                      </PaginationItem>
                      <PaginationItem className="flex-1">
                        <ul className="pagination m-0 list-none p-0">
                          {Array.from({ length: totalPage }).map((_, index) => {
                            const pageNum = index + 1;
                            return (
                              <PaginationItem key={pageNum}>
                                <PaginationLink
                                  href={buildPageHref(pageNum)}
                                  isActive={activeCurrentPage === pageNum}
                                >
                                  {pageNum}
                                </PaginationLink>
                              </PaginationItem>
                            );
                          })}
                        </ul>
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationNext
                          disabled={activeCurrentPage >= totalPage}
                          href={
                            activeCurrentPage < totalPage
                              ? buildPageHref(activeCurrentPage + 1)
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
