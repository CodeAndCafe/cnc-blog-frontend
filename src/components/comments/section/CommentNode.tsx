import { Link } from '@tanstack/react-router';
import { Check, Heart, Loader2, Pencil, ThumbsUp, Trash2 } from 'lucide-react';
import type { MutableRefObject } from 'react';
import React from 'react';

import {
  useAutoGrowTextarea,
  useImeCompositionGuard,
} from '@/hooks/useImeCompositionGuard';

import { shouldSendOnEnterKey } from '@/components/chat/composer/composerFsm';
import {
  CHAT_DESKTOP_MEDIA_QUERY,
  useMediaQueryMatch,
} from '@/components/chat/shared/chatBreakpoints';
import { Button } from '@/components/ui/button';

import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import {
  CommentAvatar,
  renderCommentContentWithMentions,
} from './CommentContent';
import { isEditedComment } from './helpers';
import { type CommentTranslateFn, MAX_COMMENT_LENGTH } from './types';

import type { ICommentItem } from '@/types/model/comment';

interface CommentNodeProps {
  comment: ICommentItem;
  rootComment: ICommentItem;
  isReply: boolean;
  postAuthorId?: string;
  isAuthenticated: boolean;
  currentUserId: string | null;
  isEditing: boolean;
  editText: string;
  isSavingEdit: boolean;
  editTextareaRef: MutableRefObject<HTMLTextAreaElement | null>;
  isHighlighted: boolean;
  isLiking: boolean;
  isDeleting: boolean;
  activeLang: string;
  nowMs: number;
  onEditTextChange: (value: string) => void;
  onStartEdit: (comment: ICommentItem) => void;
  onCancelEdit: () => void;
  onSaveEdit: (commentId: string) => void;
  onToggleLike: (comment: ICommentItem) => void;
  onOpenReply: (rootComment: ICommentItem, target: ICommentItem) => void;
  onDeleteComment: (comment: ICommentItem) => void;
  t: CommentTranslateFn;
}

export function CommentNode({
  comment,
  rootComment,
  isReply,
  postAuthorId,
  isAuthenticated,
  currentUserId,
  isEditing,
  editText,
  isSavingEdit,
  editTextareaRef,
  isHighlighted,
  isLiking,
  isDeleting,
  activeLang,
  nowMs,
  onEditTextChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleLike,
  onOpenReply,
  onDeleteComment,
  t,
}: CommentNodeProps) {
  const isDesktop = useMediaQueryMatch(CHAT_DESKTOP_MEDIA_QUERY, true);
  const isCoarsePointer = useMediaQueryMatch(
    '(pointer: coarse) and (hover: none)',
    false,
  );
  const { onCompositionStart, onCompositionEnd, isImeEnterGuarded } =
    useImeCompositionGuard();

  useAutoGrowTextarea(editTextareaRef, isEditing ? editText : '', 200);

  const authorName =
    comment.author?.fullName || comment.author?.username || 'Người dùng';
  const authorUsername = comment.author?.username || '';
  const isPostAuthor = Boolean(
    postAuthorId && comment.author?.id && comment.author.id === postAuthorId,
  );
  const canEdit = Boolean(
    isAuthenticated &&
      (comment.isOwner ||
        (currentUserId && comment.author?.id === currentUserId)),
  );
  const canDelete = Boolean(
    isAuthenticated &&
      (canEdit ||
        (currentUserId && postAuthorId && currentUserId === postAuthorId)),
  );
  const edited = isEditedComment(comment.createdAt, comment.updatedAt);

  return (
    <div
      id={`comment-${comment.id}`}
      data-comment-id={comment.id}
      className={`group/comment flex items-start gap-2.5 rounded-2xl p-1.5 transition-colors duration-300 ${
        isHighlighted
          ? 'bg-primary/[0.08] ring-2 ring-[var(--color-02)] ring-offset-2 ring-offset-[var(--color-11)]'
          : ''
      }`}
    >
      <CommentAvatar author={comment.author} size={isReply ? 'sm' : 'md'} />

      <div className="min-w-0 flex-1">
        {isEditing ? (
          <div className="rounded-2xl border border-primary/40 bg-[var(--color-11)] p-3 shadow-sm">
            <textarea
              ref={editTextareaRef}
              value={editText}
              enterKeyHint={isDesktop && !isCoarsePointer ? 'send' : 'enter'}
              onChange={(e) => onEditTextChange(e.target.value)}
              onCompositionStart={onCompositionStart}
              onCompositionEnd={onCompositionEnd}
              onKeyDown={(e) => {
                if (isImeEnterGuarded(e)) return;
                if (
                  e.key === 'Enter' &&
                  shouldSendOnEnterKey({
                    isDesktop,
                    isCoarsePointer,
                    shiftKey: e.shiftKey,
                  })
                ) {
                  e.preventDefault();
                  onSaveEdit(comment.id);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onCancelEdit();
                }
              }}
              maxLength={MAX_COMMENT_LENGTH}
              rows={2}
              placeholder={t('comments.edit')}
              className="max-h-[200px] w-full resize-none overflow-y-auto bg-transparent text-base leading-relaxed text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] sm:text-sm"
            />
            <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-foreground/15 pt-2 sm:justify-between">
              <span className="hidden text-[11px] text-[var(--color-05)] sm:inline">
                Enter · Esc
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onCancelEdit}
                  disabled={isSavingEdit}
                  className="min-h-[44px] px-3 text-xs"
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onSaveEdit(comment.id)}
                  disabled={isSavingEdit || !editText.trim()}
                  className="min-h-[44px] gap-1 bg-[var(--color-02)] px-4 text-xs text-[hsl(var(--primary-foreground))] hover:bg-primary/90"
                >
                  {isSavingEdit ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>{t('common.save')}</span>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative inline-block max-w-full">
            <div className="rounded-2xl border border-foreground/15 bg-foreground/[0.06] px-3.5 py-2.5 dark:bg-white/[0.07]">
              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                {authorUsername ? (
                  <Link
                    to="/$username"
                    params={{ username: authorUsername }}
                    className="text-[13px] font-bold leading-snug text-[var(--color-01)] hover:underline"
                  >
                    {authorName}
                  </Link>
                ) : (
                  <span className="text-[13px] font-bold leading-snug text-[var(--color-01)]">
                    {authorName}
                  </span>
                )}

                {authorUsername &&
                  authorName.toLowerCase() !== authorUsername.toLowerCase() && (
                    <span className="text-[11px] text-[var(--color-05)]">
                      @{authorUsername}
                    </span>
                  )}

                {isPostAuthor && (
                  <span className="inline-flex items-center rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-02)]">
                    {t('comments.authorBadge')}
                  </span>
                )}
              </div>

              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--color-01)]">
                {renderCommentContentWithMentions(comment.content)}
              </p>
            </div>

            {/* Floating Facebook-style Like Pill */}
            {comment.likeCount > 0 && (
              <button
                type="button"
                onClick={() => onToggleLike(comment)}
                title={`${comment.likeCount} lượt thích`}
                className="absolute -bottom-2.5 right-2 inline-flex items-center gap-1 rounded-full border border-foreground/20 bg-[var(--color-11)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-01)] shadow-sm transition-transform hover:scale-105"
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-white">
                  <Heart className="h-2.5 w-2.5 fill-current" />
                </span>
                <span>{comment.likeCount}</span>
              </button>
            )}
          </div>
        )}

        {/* Action Bar */}
        {!isEditing && (
          <div
            className={`mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 px-1 text-xs sm:gap-3 sm:px-2 ${
              comment.likeCount > 0 ? 'pt-3' : ''
            }`}
          >
            <button
              type="button"
              disabled={isLiking}
              onClick={() => onToggleLike(comment)}
              className={`inline-flex min-h-[40px] items-center gap-1 rounded-md px-1.5 font-semibold transition-colors sm:min-h-0 sm:px-0 ${
                comment.hasLiked
                  ? 'text-[var(--color-02)]'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              <ThumbsUp
                className={`h-3.5 w-3.5 ${
                  comment.hasLiked ? 'fill-current' : ''
                }`}
              />
              <span>
                {comment.hasLiked ? t('comments.liked') : t('comments.like')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenReply(rootComment, comment)}
              className="inline-flex min-h-[40px] items-center rounded-md px-1.5 font-semibold text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] sm:min-h-0 sm:px-0"
            >
              {t('comments.reply')}
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={() => onStartEdit(comment)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-md px-1.5 font-medium text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] sm:min-h-0 sm:px-0"
              >
                <Pencil className="h-3 w-3" />
                <span>{t('common.edit')}</span>
              </button>
            )}

            {canDelete && (
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => onDeleteComment(comment)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-md px-1.5 font-medium text-[var(--color-05)] transition-colors hover:text-rose-600 dark:hover:text-rose-400 sm:min-h-0 sm:px-0"
              >
                {isDeleting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Trash2 className="h-3 w-3" />
                )}
                <span>{t('common.delete')}</span>
              </button>
            )}

            <time
              dateTime={comment.createdAt}
              title={formatFullTimestamp(comment.createdAt, activeLang)}
              className="px-1 text-[11px] text-[var(--color-05)] sm:px-0"
            >
              {formatRelativeTime(comment.createdAt, activeLang, nowMs)}
            </time>

            {edited && (
              <span
                title={formatFullTimestamp(comment.updatedAt, activeLang)}
                className="px-1 text-[11px] italic text-[var(--color-05)] sm:px-0"
              >
                {t('comments.edited')}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
