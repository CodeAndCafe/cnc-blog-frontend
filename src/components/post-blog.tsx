'use client';

import { Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { ArrowUpRight, Pencil } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';

import { isReservedUsername } from '@/lib/seo/site';
import { useAuthViewer } from '@/hooks/useAuthViewer';
import { useLocale } from '@/hooks/useLocale';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import PostShareActions from '@/components/chat/PostShareActions';

import { updatePostId } from '@/store/auth.store';

import {
  applyImageFallbackOnError,
  buildPostCoverImageProps,
} from '@/utils/image-opt';
import { resolveLocalizedPost } from '@/utils/post-i18n';
import {
  canEditPost,
  getPostEditRef,
  resolvePostCoverUrl,
} from '@/utils/post-ownership';
import { formatEditorialDate } from '@/utils/realtimeUi';

import BaseTab from './base/BaseTab';

import { IPostType } from '@/types/model/posts';

interface IPostBlogProps extends IPostType {
  priority?: boolean;
  eagerLoad?: boolean;
  showEditAction?: boolean;
}

function toIsoDate(date?: string): string | undefined {
  if (!date) return undefined;
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.toISOString() : undefined;
}

const PostBlog = React.memo(function PostBlog({
  postItems,
  customClass = '',
  onClick,
  priority = false,
  eagerLoad = false,
  showEditAction = true,
}: IPostBlogProps) {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const viewer = useAuthViewer();
  const { currentLocale } = useLocale();

  const localized = useMemo(
    () => resolveLocalizedPost(postItems, currentLocale),
    [postItems, currentLocale],
  );
  const displayTitle = localized.title;
  const displayDescription = localized.description;

  const localizedShareTarget = useMemo(
    () => ({
      ...postItems,
      title: displayTitle,
      description: displayDescription,
    }),
    [postItems, displayTitle, displayDescription],
  );

  const formatDate = (date: string) => {
    return formatEditorialDate(date, i18n.resolvedLanguage || i18n.language);
  };

  const slugOrTitle = (
    postItems.slug ||
    displayTitle ||
    String(postItems.id ?? postItems._id ?? '')
  ).trim();
  const editRef = getPostEditRef(postItems);
  const canEdit =
    showEditAction && Boolean(editRef) && canEditPost(postItems, viewer);
  const coverImageSrc = resolvePostCoverUrl(postItems.image);
  const coverImage = useMemo(
    () =>
      coverImageSrc
        ? buildPostCoverImageProps(coverImageSrc, priority ? 'hero' : 'grid')
        : null,
    [coverImageSrc, priority],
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

  const authorUsername = postItems.authorProfile?.username?.trim() || '';
  const hasPublicAuthorProfile = Boolean(
    authorUsername && !isReservedUsername(authorUsername),
  );
  const authorDisplayName =
    postItems.authorProfile?.fullName?.trim() || authorUsername;
  const isoDate = toIsoDate(postItems.createdAt);

  const handleNavigate = () => {
    if (slugOrTitle) {
      dispatch(
        updatePostId({
          id: String(postItems.id ?? postItems._id ?? ''),
          name: slugOrTitle,
        }),
      );
    }
    if (onClick) {
      onClick();
    }
  };

  return (
    <article className={`post group relative ${customClass}`}>
      {coverImage && (
        <img
          ref={coverImgRef}
          className="post-image"
          src={useRawCoverFallback ? coverImage.fallbackSrc : coverImage.src}
          srcSet={useRawCoverFallback ? undefined : coverImage.srcSet}
          sizes={useRawCoverFallback ? undefined : coverImage.sizes}
          alt={displayTitle || t('pages.posts.cover_alt')}
          width={800}
          height={500}
          loading={priority || eagerLoad ? 'eager' : 'lazy'}
          decoding={priority || eagerLoad ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : undefined}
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
      <div className="post-content">
        {(postItems.createdAt || hasPublicAuthorProfile) && (
          <div className="post-date-time flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {hasPublicAuthorProfile && (
              <>
                <Link
                  to="/$username"
                  params={{ username: authorUsername }}
                  className="relative z-10 inline-flex min-h-[24px] items-center gap-1.5 hover:underline"
                >
                  <ChatUserAvatar
                    user={postItems.authorProfile}
                    fallbackName={authorDisplayName}
                    size="xs"
                    decorative
                    priority={priority || eagerLoad}
                  />
                  <span>{authorDisplayName}</span>
                </Link>
                {postItems.createdAt && <span aria-hidden="true">•</span>}
              </>
            )}
            {postItems.createdAt && (
              <time dateTime={isoDate} suppressHydrationWarning>
                {formatDate(postItems.createdAt)}
              </time>
            )}
          </div>
        )}
        {displayTitle && (
          <div className="post-title-row">
            <h3 className="post-title" title={displayTitle}>
              {slugOrTitle ? (
                <Link
                  to="/blogs/$blogId"
                  params={{ blogId: slugOrTitle }}
                  onClick={handleNavigate}
                  className="text-inherit no-underline after:absolute after:inset-0 after:z-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--color-02)]"
                >
                  {displayTitle}
                </Link>
              ) : (
                <Link
                  to="/"
                  onClick={handleNavigate}
                  className="text-inherit no-underline after:absolute after:inset-0 after:z-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--color-02)]"
                >
                  {displayTitle}
                </Link>
              )}
            </h3>
            <ArrowUpRight
              className="post-arrow h-5 w-5 shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        )}
        {displayDescription && (
          <p className="post-description" title={displayDescription}>
            {displayDescription}
          </p>
        )}
        {!!postItems?.categories?.length && (
          <div className="post-category flex flex-wrap gap-2">
            {postItems.categories.map((item, index) => (
              <BaseTab key={`${item}-${index}`} name={item} />
            ))}
          </div>
        )}
        <PostShareActions
          post={localizedShareTarget}
          variant="card"
          className="relative z-10"
          leadingActions={
            canEdit ? (
              <Link
                to="/blogs/$blogId/edit"
                params={{ blogId: editRef }}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/[0.06] px-3 py-2 text-[11px] font-semibold text-[var(--ink-accent)] transition-colors hover:bg-[var(--color-03)] hover:text-[hsl(var(--primary-foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
              >
                <Pencil className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">{t('common.edit')}</span>
              </Link>
            ) : undefined
          }
        />
      </div>
    </article>
  );
});

export default PostBlog;
