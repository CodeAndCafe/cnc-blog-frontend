import { Link } from '@tanstack/react-router';
import { CornerDownRight, Loader2, LogIn, Send, X } from 'lucide-react';
import type { MutableRefObject } from 'react';
import React from 'react';

import { Button } from '@/components/ui/button';

import { CommentAvatar } from './CommentContent';
import {
  type CommentTranslateFn,
  type ICurrentCommentAuthor,
  type IReplyTarget,
  MAX_COMMENT_LENGTH,
} from './types';

interface MainCommentComposerProps {
  isAuthenticated: boolean;
  currentAuthor: ICurrentCommentAuthor;
  value: string;
  isSubmitting: boolean;
  redirectTarget: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  t: CommentTranslateFn;
}

export function MainCommentComposer({
  isAuthenticated,
  currentAuthor,
  value,
  isSubmitting,
  redirectTarget,
  onChange,
  onSubmit,
  t,
}: MainCommentComposerProps) {
  return (
    <div className="mb-7">
      {isAuthenticated ? (
        <div className="flex items-start gap-3">
          <CommentAvatar author={currentAuthor} size="md" />
          <div className="min-w-0 flex-1 rounded-2xl border border-foreground/25 bg-foreground/[0.04] px-3.5 py-2.5 transition-colors focus-within:border-[var(--color-02)] focus-within:bg-[var(--color-11)] dark:bg-white/[0.04]">
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onSubmit();
                }
              }}
              maxLength={MAX_COMMENT_LENGTH}
              rows={2}
              placeholder={t('comments.placeholder')}
              className="w-full resize-none bg-transparent text-base leading-relaxed text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] sm:text-sm"
            />
            <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-foreground/15 pt-2 sm:justify-between">
              <span className="mr-auto text-[11px] text-[var(--color-05)] sm:mr-0">
                <span className="hidden sm:inline">
                  {t('comments.mentionHint')}
                </span>
                {value.length > 1500 && (
                  <span>
                    <span className="hidden sm:inline"> · </span>
                    {value.length}/{MAX_COMMENT_LENGTH}
                  </span>
                )}
              </span>
              <Button
                type="button"
                size="sm"
                disabled={isSubmitting || !value.trim()}
                onClick={onSubmit}
                className="h-10 min-h-[40px] gap-1.5 rounded-full bg-[var(--color-02)] px-4 text-xs font-semibold text-[hsl(var(--primary-foreground))] hover:bg-primary/90 sm:h-8 sm:min-h-0"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{t('comments.submit')}</span>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-foreground/20 bg-foreground/[0.04] p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-[var(--color-01)]">
              {t('comments.title')}
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-05)]">
              {t('comments.loginPrompt')}
            </p>
          </div>
          <Button
            asChild
            className="min-h-[44px] w-full gap-2 rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:bg-primary/90 sm:w-auto"
          >
            <Link to="/login" search={{ redirect: redirectTarget }}>
              <LogIn className="h-4 w-4" />
              <span>{t('comments.loginAction')}</span>
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

interface ReplyCommentComposerProps {
  replyTarget: IReplyTarget;
  currentAuthor: ICurrentCommentAuthor;
  replyText: string;
  isSubmitting: boolean;
  replyTextareaRef: MutableRefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
  t: CommentTranslateFn;
}

export function ReplyCommentComposer({
  replyTarget,
  currentAuthor,
  replyText,
  isSubmitting,
  replyTextareaRef,
  onChange,
  onCancel,
  onSubmit,
  t,
}: ReplyCommentComposerProps) {
  return (
    <div className="min-w-0 pt-1.5">
      <div className="mb-2 flex min-w-0 items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/[0.08] px-3 py-1.5 text-xs">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[var(--color-01)]">
          <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-[var(--color-02)]" />
          <span className="min-w-0 break-words">
            {t('comments.replyingTo')}{' '}
            <strong className="font-semibold">
              {replyTarget.targetUser.fullName}
            </strong>
            {replyTarget.targetUser.username && (
              <span className="ml-1 break-all font-medium text-[var(--color-02)]">
                (@{replyTarget.targetUser.username})
              </span>
            )}
          </span>
        </span>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t('common.cancel')}
          className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full p-0.5 text-[var(--color-05)] transition-colors hover:bg-foreground/15 hover:text-[var(--color-01)] sm:min-h-[24px] sm:min-w-[24px]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex min-w-0 items-start gap-2.5">
        <CommentAvatar author={currentAuthor} size="sm" />
        <div className="min-w-0 flex-1 rounded-2xl border border-primary/40 bg-[var(--color-11)] px-3 py-2 shadow-sm">
          <textarea
            ref={replyTextareaRef}
            value={replyText}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSubmit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onCancel();
              }
            }}
            maxLength={MAX_COMMENT_LENGTH}
            rows={2}
            placeholder={t('comments.replyPlaceholder', {
              username:
                replyTarget.targetUser.username ||
                replyTarget.targetUser.fullName,
            })}
            className="w-full resize-none bg-transparent text-base leading-relaxed text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] sm:text-sm"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2 border-t border-foreground/15 pt-1.5 sm:justify-between">
            <span className="hidden text-[11px] text-[var(--color-05)] sm:inline">
              Enter · Esc
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onCancel}
                disabled={isSubmitting}
                className="h-10 min-h-[40px] px-3 text-xs sm:h-7 sm:min-h-0 sm:px-2.5"
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSubmitting || !replyText.trim()}
                onClick={onSubmit}
                className="h-10 min-h-[40px] gap-1 rounded-full bg-[var(--color-02)] px-3.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] hover:bg-primary/90 sm:h-7 sm:min-h-0 sm:px-3"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{t('common.send')}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
