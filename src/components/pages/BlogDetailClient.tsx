'use client';

import { Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isReservedUsername } from '@/lib/seo/site';

import BaseTab from '@/components/base/BaseTab';
import PostShareActions from '@/components/chat/PostShareActions';
import PostCommentsSection from '@/components/comments/PostCommentsSection';
import PostBlog from '@/components/post-blog';
import { Skeleton } from '@/components/ui/skeleton';

import { getPostDetailRequest, getPostsRequest } from '@/requests/posts';
import { formatEditorialDate } from '@/utils/realtimeUi';

import type { IPostItem, IPostItemDetail } from '@/types/model/posts';

export interface BlogDetailClientProps {
  initialPost: IPostItemDetail | null;
  initialRecentPosts: IPostItem[] | null;
  slugParam: string;
}

function toIsoDate(date?: string): string | undefined {
  if (!date) return undefined;
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.toISOString() : undefined;
}

function enhancePostHtml(html?: string | null): string {
  if (!html) return '';
  const demoted = html
    .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
    .replace(/<\/h1>/gi, '</h2>');
  return demoted.replace(
    /(<div\s+class=["'][^"']*\bpost-table-wrap\b[^"']*["'][^>]*>[\s\S]*?<\/div>)|(<table\b[^>]*>[\s\S]*?<\/table>)/gi,
    (
      match,
      alreadyWrapped: string | undefined,
      tableHtml: string | undefined,
    ) => {
      if (alreadyWrapped) return alreadyWrapped;
      return `<div class="post-table-wrap">${tableHtml ?? match}</div>`;
    },
  );
}

export default function BlogDetailClient({
  initialPost,
  initialRecentPosts,
  slugParam,
}: BlogDetailClientProps) {
  const { t, i18n } = useTranslation();
  const [fallbackPost, setFallbackPost] = useState<IPostItemDetail | null>(
    null,
  );
  const [fallbackRecentPosts, setFallbackRecentPosts] = useState<IPostItem[]>(
    [],
  );
  const [isDetailLoading, setIsDetailLoading] = useState(initialPost === null);
  const [isRecentLoading, setIsRecentLoading] = useState(
    initialRecentPosts === null,
  );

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

  const post = initialPost ?? fallbackPost;
  const recentPosts = initialRecentPosts ?? fallbackRecentPosts;

  const formatDate = (date: string) => {
    return formatEditorialDate(date, i18n.resolvedLanguage || i18n.language);
  };

  const processedContent = useMemo(
    () => enhancePostHtml(post?.content),
    [post?.content],
  );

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
      <article className="post-detail">
        <Link to="/" className="back-link">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span suppressHydrationWarning>{t('pages.posts.back_to_all')}</span>
        </Link>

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
          post && (
            <>
              <div className="post-date flex flex-wrap items-center gap-x-2 gap-y-1">
                {authorDisplayName && (
                  <>
                    {hasPublicAuthorProfile ? (
                      <Link
                        to="/$username"
                        params={{ username: authorUsername }}
                        className="hover:underline"
                      >
                        {authorDisplayName}
                      </Link>
                    ) : (
                      <span>{authorDisplayName}</span>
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
              </div>
              <h1 className="post-title">{post.title}</h1>
              {post.description && (
                <p className="post-description">{post.description}</p>
              )}
              {!!post?.categories?.length && (
                <div className="post-category">
                  {post.categories.map((item, index) => (
                    <BaseTab key={`${item}-${index}`} name={item} />
                  ))}
                </div>
              )}
              <PostShareActions post={post} variant="detail" />
              {post.image && (
                <img
                  className="post-cover"
                  src={post.image}
                  alt={post.title || t('pages.posts.cover_alt')}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                />
              )}
              <div
                className="post-content"
                dangerouslySetInnerHTML={{ __html: processedContent }}
              />
              <PostCommentsSection
                postId={post.id || post._id || ''}
                postSlug={post.slug || ''}
                postAuthorId={post.user_id}
              />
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
    </main>
  );
}
