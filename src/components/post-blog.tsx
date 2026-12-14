'use client';

import { Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { ArrowUpRight, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';

import { isReservedUsername } from '@/lib/seo/site';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import PostShareActions from '@/components/chat/PostShareActions';

import { updatePostId } from '@/store/auth.store';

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
  showEditAction?: boolean;
}

function toIsoDate(date?: string): string | undefined {
  if (!date) return undefined;
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.toISOString() : undefined;
}

export default function PostBlog({
  postItems,
  customClass = '',
  onClick,
  priority = false,
  showEditAction = true,
}: IPostBlogProps) {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const viewer = useAuthViewer();

  const formatDate = (date: string) => {
    return formatEditorialDate(date, i18n.resolvedLanguage || i18n.language);
  };

  const slugOrTitle = (
    postItems.slug ||
    postItems.title ||
    String(postItems.id ?? postItems._id ?? '')
  ).trim();
  const editRef = getPostEditRef(postItems);
  const canEdit =
    showEditAction && Boolean(editRef) && canEditPost(postItems, viewer);
  const coverImageSrc = resolvePostCoverUrl(postItems.image);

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
      {coverImageSrc && (
        <img
          className="post-image"
          src={coverImageSrc}
          alt={postItems.title || t('pages.posts.cover_alt')}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : undefined}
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
                  className="relative z-10 inline-flex items-center hover:underline"
                >
                  {authorDisplayName}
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
        {postItems.title && (
          <div className="post-title-row">
            <h3 className="post-title" title={postItems.title}>
              {slugOrTitle ? (
                <Link
                  to="/blogs/$blogId"
                  params={{ blogId: slugOrTitle }}
                  onClick={handleNavigate}
                  className="text-inherit no-underline after:absolute after:inset-0 after:z-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--color-02)]"
                >
                  {postItems.title}
                </Link>
              ) : (
                <Link
                  to="/"
                  onClick={handleNavigate}
                  className="text-inherit no-underline after:absolute after:inset-0 after:z-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--color-02)]"
                >
                  {postItems.title}
                </Link>
              )}
            </h3>
            <ArrowUpRight
              className="post-arrow h-5 w-5 shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        )}
        {postItems.description && (
          <p className="post-description" title={postItems.description}>
            {postItems.description}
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
          post={postItems}
          variant="card"
          className="relative z-10"
          leadingActions={
            canEdit ? (
              <Link
                to="/blogs/$blogId/edit"
                params={{ blogId: editRef }}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3 py-2 text-[11px] font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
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
}
