'use client';

import { Link } from '@tanstack/react-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { isReservedUsername } from '@/lib/seo/site';
import { useAuthViewer } from '@/hooks/useAuthViewer';
import { useLocale } from '@/hooks/useLocale';

import PostShareActions from '@/components/chat/PostShareActions';

import { updatePostId, useDispatch } from '@/store/auth.store';

import {
  applyImageFallbackOnError,
  buildOptimizedImageUrl,
  buildPostCoverImageProps,
} from '@/utils/image-opt';
import { resolveLocalizedPost } from '@/utils/post-i18n';
import {
  canEditPost,
  getPostEditRef,
  resolvePostCoverUrl,
} from '@/utils/post-ownership';
import {
  formatEditorialDate,
  getAvatarInitials,
  toIsoDateString,
} from '@/utils/realtimeUi';

import BaseTab from './base/BaseTab';

import { IPostType } from '@/types/model/posts';

interface IPostBlogProps extends IPostType {
  priority?: boolean;
  eagerLoad?: boolean;
  showEditAction?: boolean;
}

function toIsoDate(date?: string): string | undefined {
  return toIsoDateString(date);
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
  const authorAvatarRaw = resolvePostCoverUrl(
    postItems.authorProfile?.avatarUrl || '',
  );
  const authorAvatarSrc = authorAvatarRaw
    ? buildOptimizedImageUrl(authorAvatarRaw, 48, { quality: 82 })
    : '';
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
    <article className={customClass ? `post ${customClass}` : 'post'}>
      {coverImage && (
        <img
          ref={coverImgRef}
          className="post-image"
          src={useRawCoverFallback ? coverImage.fallbackSrc : coverImage.src}
          srcSet={
            priority && !useRawCoverFallback ? coverImage.srcSet : undefined
          }
          sizes={
            priority && !useRawCoverFallback ? coverImage.sizes : undefined
          }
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
          <div className="post-date-time">
            {hasPublicAuthorProfile && (
              <>
                <Link
                  to="/$username"
                  params={{ username: authorUsername }}
                  className="cnc-author-link"
                >
                  {authorAvatarSrc ? (
                    <img
                      src={authorAvatarSrc}
                      alt=""
                      width={24}
                      height={24}
                      loading={priority || eagerLoad ? 'eager' : 'lazy'}
                      decoding={priority || eagerLoad ? 'sync' : 'async'}
                      className="cnc-av-xs"
                    />
                  ) : (
                    <span className="cnc-av-fb" aria-hidden="true">
                      {getAvatarInitials(authorDisplayName)}
                    </span>
                  )}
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
            <h3 className="post-title">
              {slugOrTitle ? (
                <Link
                  to="/blogs/$blogId"
                  params={{ blogId: slugOrTitle }}
                  onClick={handleNavigate}
                  className="cnc-post-link"
                >
                  {displayTitle}
                </Link>
              ) : (
                <Link
                  to="/"
                  onClick={handleNavigate}
                  className="cnc-post-link"
                >
                  {displayTitle}
                </Link>
              )}
            </h3>
            <svg className="post-arrow" aria-hidden="true">
              <use href="/s.svg#au" />
            </svg>
          </div>
        )}
        {displayDescription && (
          <p className="post-description">{displayDescription}</p>
        )}
        {!!postItems?.categories?.length && (
          <div className="post-category">
            {postItems.categories.map((item, index) => (
              <BaseTab key={`${item}-${index}`} name={item} />
            ))}
          </div>
        )}
        <PostShareActions
          post={localizedShareTarget}
          variant="card"
          leadingActions={
            canEdit ? (
              <Link
                to="/blogs/$blogId/edit"
                params={{ blogId: editRef }}
                onClick={(e) => e.stopPropagation()}
                className="cnc-card-btn-accent"
              >
                <svg
                  className="cnc-ic"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
                </svg>
                <span>{t('common.edit')}</span>
              </Link>
            ) : undefined
          }
        />
      </div>
    </article>
  );
});

export default PostBlog;
