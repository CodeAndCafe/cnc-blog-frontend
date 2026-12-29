'use client';

import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { DEFAULT_SITE_URL } from '@/lib/seo/site';

import { useChatActions } from '@/providers/ChatProvider';

import type { IChatPostShareTarget } from '@/types/model/chat';

const ExternalShareModal = lazy(
  () => import('@/components/share/ExternalShareModal'),
);

function getPostShareRef(post: IChatPostShareTarget): string {
  return String(post.id || post._id || post.slug || '').trim();
}

function getPostAuthorDisplay(post: IChatPostShareTarget): string {
  const fullName = post.authorProfile?.fullName?.trim();
  if (fullName) return fullName;
  const username = post.authorProfile?.username?.trim();
  if (username) return `@${username}`;
  return post.author?.trim() || '';
}

function buildPostShareUrl(slugOrRef: string): string {
  const clean = (slugOrRef || '').trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_SITE_URL;
  return `${origin.replace(/\/+$/, '')}/blogs/${encodeURIComponent(clean)}`;
}

export interface PostShareActionsProps {
  post: IChatPostShareTarget;
  variant?: 'card' | 'detail';
  className?: string;
  leadingActions?: React.ReactNode;
}

const PostShareActions = React.memo(function PostShareActions({
  post,
  variant = 'card',
  className = '',
  leadingActions,
}: PostShareActionsProps) {
  const { t } = useTranslation();
  const { openForwardModal, dmPostAuthor } = useChatActions();
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isDmLoading, setIsDmLoading] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const postRef = getPostShareRef(post);
  if (!postRef) return null;

  const authorDisplay = getPostAuthorDisplay(post);
  const authorUsername = post.authorProfile?.username;

  const handleOpenExternalShare = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setShareModalOpen(true);
  };

  const handleDmAuthorClick = async (
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDmLoading) return;
    setIsDmLoading(true);
    try {
      await dmPostAuthor(post);
    } finally {
      if (isMountedRef.current) {
        setIsDmLoading(false);
      }
    }
  };

  const shareModal = shareModalOpen ? (
    <Suspense fallback={null}>
      <ExternalShareModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        url={buildPostShareUrl(post.slug || postRef)}
        title={post.title || 'Code & Cafe'}
        description={post.description}
        onForwardInApp={() => openForwardModal(post)}
      />
    </Suspense>
  ) : null;

  if (variant === 'detail') {
    return (
      <>
        <div
          onClick={(e) => e.stopPropagation()}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/20 bg-[var(--color-11)] px-4 py-3 shadow-sm ${className}`}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-accent)]">
              {t('chat.shareSectionTitle')}
            </p>
            <p className="mt-0.5 truncate text-xs text-[var(--color-05)]">
              {authorDisplay
                ? `${t('chat.authorPrefix')} ${authorDisplay}${authorUsername && authorDisplay !== `@${authorUsername}` ? ` (@${authorUsername})` : ''}`
                : t('chat.welcomeDesc')}
            </p>
          </div>

          <div className="flex max-w-full flex-wrap items-center gap-2">
            {leadingActions}
            <button
              type="button"
              onClick={handleOpenExternalShare}
              data-share-trigger="external"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/[0.06] px-3.5 py-2 text-xs font-semibold text-[var(--ink-accent)] transition-colors hover:bg-[var(--color-03)] hover:text-[hsl(var(--primary-foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[34px]"
            >
              <svg className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <use href="/s.svg#sh" />
              </svg>
              <span className="whitespace-nowrap">{t('share.button')}</span>
            </button>

            <button
              type="button"
              disabled={isDmLoading}
              onClick={(e) => void handleDmAuthorClick(e)}
              className="inline-flex min-h-[40px] min-w-0 max-w-full items-center gap-1.5 rounded-full bg-[var(--color-03)] px-3.5 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[34px]"
            >
              {isDmLoading ? (
                <span
                  className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
                  aria-hidden="true"
                />
              ) : (
                <svg className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <use href="/s.svg#mc" />
                </svg>
              )}
              <span className="max-w-full truncate">
                {authorUsername
                  ? t('chat.dmAuthorFull', { username: authorUsername })
                  : t('chat.dmAuthor')}
              </span>
            </button>
          </div>
        </div>
        {shareModal}
      </>
    );
  }

  return (
    <>
      <div
        onClick={(e) => e.stopPropagation()}
        className={
          className ? `cnc-card-actions ${className}` : 'cnc-card-actions'
        }
      >
        {leadingActions}
        <button
          type="button"
          onClick={handleOpenExternalShare}
          data-share-trigger="external"
          className="cnc-card-btn"
        >
          <svg className="cnc-ic" aria-hidden="true">
            <use href="/s.svg#sh" />
          </svg>
          {t('share.button')}
        </button>

        <button
          type="button"
          disabled={isDmLoading}
          onClick={(e) => void handleDmAuthorClick(e)}
          className="cnc-card-btn-accent"
        >
          {isDmLoading ? (
            <span
              className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            />
          ) : (
            <svg className="cnc-ic" aria-hidden="true">
              <use href="/s.svg#mc" />
            </svg>
          )}
          <span>{t('chat.dmAuthor')}</span>
        </button>
      </div>
      {shareModal}
    </>
  );
});

export default PostShareActions;
