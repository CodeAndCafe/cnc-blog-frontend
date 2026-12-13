'use client';

import { Loader2, MessageCircle, Send, Share2 } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  getPostAuthorDisplay,
  getPostShareRef,
} from '@/components/chat/chatHelpers';
import ExternalShareModal from '@/components/share/ExternalShareModal';

import { useChat } from '@/providers/ChatProvider';
import { buildPostShareUrl } from '@/utils/social-share';

import type { IChatPostShareTarget } from '@/types/model/chat';

export interface PostShareActionsProps {
  post: IChatPostShareTarget;
  variant?: 'card' | 'detail';
  className?: string;
  leadingActions?: React.ReactNode;
}

export default function PostShareActions({
  post,
  variant = 'card',
  className = '',
  leadingActions,
}: PostShareActionsProps) {
  const { t } = useTranslation();
  const { openForwardModal, dmPostAuthor, dmLoadingPostRef } = useChat();
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const postRef = getPostShareRef(post);
  if (!postRef) return null;

  const isDmLoading = dmLoadingPostRef === postRef;
  const authorDisplay = getPostAuthorDisplay(post);
  const authorUsername = post.authorProfile?.username;
  const shareUrl = buildPostShareUrl(post.slug || postRef);

  const handleOpenExternalShare = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setShareModalOpen(true);
  };

  const handleForwardClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    openForwardModal(post);
  };

  const handleDmAuthorClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDmLoading) return;
    void dmPostAuthor(post);
  };

  const shareModal = (
    <ExternalShareModal
      open={shareModalOpen}
      onClose={() => setShareModalOpen(false)}
      url={shareUrl}
      title={post.title || 'Code & Cafe'}
      description={post.description}
      onForwardInApp={() => openForwardModal(post)}
    />
  );

  if (variant === 'detail') {
    return (
      <>
        <div
          onClick={(e) => e.stopPropagation()}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/20 bg-[var(--color-11)] px-4 py-3 shadow-sm ${className}`}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-02)]">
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
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[34px]"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">{t('share.button')}</span>
            </button>

            <button
              type="button"
              onClick={handleForwardClick}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-foreground/30 bg-[var(--color-11)] px-3.5 py-2 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:bg-primary/10 hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[34px]"
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">
                {t('chat.forwardGroup')}
              </span>
            </button>

            <button
              type="button"
              disabled={isDmLoading}
              onClick={handleDmAuthorClick}
              className="inline-flex min-h-[40px] min-w-0 max-w-full items-center gap-1.5 rounded-full bg-[var(--color-02)] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[34px]"
            >
              {isDmLoading ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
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
        className={`mt-2 flex flex-wrap items-center gap-2 border-t border-foreground/15 pt-2.5 ${className}`}
      >
        {leadingActions}
        <button
          type="button"
          onClick={handleOpenExternalShare}
          data-share-trigger="external"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-foreground/25 bg-[var(--color-11)] px-3 py-2 text-[11px] font-semibold text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:bg-primary/10 hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
        >
          <Share2 className="h-3 w-3 shrink-0" />
          <span className="whitespace-nowrap">{t('share.button')}</span>
        </button>

        <button
          type="button"
          onClick={handleForwardClick}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-foreground/25 bg-[var(--color-11)] px-3 py-2 text-[11px] font-semibold text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:bg-primary/10 hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
        >
          <Send className="h-3 w-3 shrink-0" />
          <span className="whitespace-nowrap">{t('chat.forwardGroup')}</span>
        </button>

        <button
          type="button"
          disabled={isDmLoading}
          onClick={handleDmAuthorClick}
          title={
            authorUsername
              ? t('chat.dmAuthorFull', { username: authorUsername })
              : t('chat.dmAuthor')
          }
          className="inline-flex min-h-[40px] min-w-0 max-w-full items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-2 text-[11px] font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
        >
          {isDmLoading ? (
            <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
          ) : (
            <MessageCircle className="h-3 w-3 shrink-0" />
          )}
          <span className="max-w-full truncate">{t('chat.dmAuthor')}</span>
        </button>
      </div>
      {shareModal}
    </>
  );
}
