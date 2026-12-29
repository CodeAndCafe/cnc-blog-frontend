import { MessageCircle, X } from 'lucide-react';
import React from 'react';

import type { CommentTranslateFn, SortMode, SseStatus } from './types';

interface CommentSectionHeaderProps {
  totalCount: number;
  rootCommentCount: number;
  sseStatus: SseStatus;
  sortMode: SortMode;
  errorMessage: string;
  onSortChange: (mode: SortMode) => void;
  onClearError: () => void;
  t: CommentTranslateFn;
}

export function CommentSectionHeader({
  totalCount,
  rootCommentCount,
  sseStatus,
  sortMode,
  errorMessage,
  onSortChange,
  onClearError,
  t,
}: CommentSectionHeaderProps) {
  return (
    <>
      {/* Section Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--color-01)]">
            <MessageCircle className="h-5 w-5 text-[var(--color-02)]" />
            <span>{t('comments.title')}</span>
            <span className="rounded-full border border-foreground/20 bg-foreground/[0.06] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-05)]">
              {totalCount}
            </span>
          </h2>

          {/* Live SSE indicator */}
          {sseStatus === 'connected' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <span
                className="inline-flex h-2 w-2 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              <span>{t('comments.live')}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/20 px-2.5 py-0.5 text-xs font-medium text-[var(--color-05)]">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span>
                {sseStatus === 'connecting'
                  ? t('comments.connecting')
                  : t('comments.offline')}
              </span>
            </span>
          )}
        </div>

        {/* Sort selector */}
        {rootCommentCount > 1 && (
          <div className="inline-flex items-center rounded-full border border-foreground/20 bg-[var(--color-11)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onSortChange('newest')}
              className={`min-h-[40px] rounded-full px-3 py-1 font-medium transition-colors sm:min-h-0 ${
                sortMode === 'newest'
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              {t('comments.sortNewest')}
            </button>
            <button
              type="button"
              onClick={() => onSortChange('oldest')}
              className={`min-h-[40px] rounded-full px-3 py-1 font-medium transition-colors sm:min-h-0 ${
                sortMode === 'oldest'
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              {t('comments.sortOldest')}
            </button>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Đóng thông báo lỗi"
            className="rounded-full p-1 hover:bg-rose-500/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
