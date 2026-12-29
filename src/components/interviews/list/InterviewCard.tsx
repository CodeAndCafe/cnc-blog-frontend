import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  Building2,
  Calendar,
  EyeOff,
  HelpCircle,
  Layers,
  MapPin,
  Pencil,
  Share2,
  ThumbsUp,
  Trash2,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import React, { useMemo } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import { stripHtmlForPreview, toDateTimeAttr } from './helpers';

import {
  type IInterviewItem,
  getDifficultyBadgeClasses,
  getDifficultyLabel,
  getOutcomeBadgeClasses,
  getOutcomeLabel,
} from '@/types/model/interview';

export interface InterviewCardProps {
  item: IInterviewItem;
  helpfulBusy: boolean;
  deleting: boolean;
  onSelectTag: (tag: string) => void;
  onToggleHelpful: (item: IInterviewItem) => void;
  onShare: (item: IInterviewItem) => void;
  onEdit: (item: IInterviewItem) => void;
  onDelete: (item: IInterviewItem) => void;
}

export const InterviewCard = React.memo(function InterviewCard({
  item,
  helpfulBusy,
  deleting,
  onSelectTag,
  onToggleHelpful,
  onShare,
  onEdit,
  onDelete,
}: InterviewCardProps) {
  const { t } = useTranslation();

  const previewText = useMemo(
    () => stripHtmlForPreview(item.content),
    [item.content],
  );
  const resolvedAvatar = useMemo(
    () => resolveMediaUrl(item.author.avatarUrl),
    [item.author.avatarUrl],
  );

  return (
    <article className="flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-foreground/20 bg-[var(--color-11)] p-4 transition-colors duration-200 hover:border-primary/50 sm:p-6">
      <div className="min-w-0 space-y-4">
        {/* Top Badges Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-[var(--color-02)]">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              <span className="break-words">{item.company}</span>
            </span>
            {item.level && (
              <span className="rounded-lg border border-foreground/20 px-2.5 py-1 text-xs font-medium text-[var(--color-05)]">
                {item.level}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getOutcomeBadgeClasses(item.outcome)}`}
            >
              {getOutcomeLabel(item.outcome, t)}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getDifficultyBadgeClasses(item.difficulty)}`}
            >
              {getDifficultyLabel(item.difficulty, t)}
            </span>
          </div>
        </div>

        {/* Role Title & Meta */}
        <div className="space-y-2">
          <h2 className="break-words text-xl font-semibold leading-snug text-[var(--color-01)]">
            <Link
              to="/interviews/$slug"
              params={{ slug: item.slug }}
              className="block transition-colors hover:text-[var(--color-02)]"
            >
              {item.role}
            </Link>
          </h2>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--color-05)]">
            {item.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                <span>{item.location}</span>
              </span>
            )}
            {item.interviewDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                <time dateTime={toDateTimeAttr(item.interviewDate)}>
                  {item.interviewDate}
                </time>
              </span>
            )}
            {item.salaryRange && (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                <Wallet className="h-3.5 w-3.5" />
                <span>{item.salaryRange}</span>
              </span>
            )}
            {item.questions.length > 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-[var(--color-02)]">
                <HelpCircle className="h-3.5 w-3.5" />
                <span>
                  {t('pages.interviews.questionsCount', {
                    count: item.questions.length,
                  })}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Rounds Preview */}
        {item.roundsSummary && (
          <div className="flex items-start gap-2 rounded-xl border border-foreground/15 bg-foreground/[0.03] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-01)]">
            <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-02)]" />
            <span className="line-clamp-2 min-w-0 break-words">
              {item.roundsSummary}
            </span>
          </div>
        )}

        {/* Excerpt */}
        {previewText && (
          <p className="line-clamp-3 break-words text-sm leading-relaxed text-[var(--color-05)]">
            {previewText}
          </p>
        )}

        {/* Tags */}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTag(tag)}
                className="rounded-md border border-foreground/20 px-2 py-0.5 text-xs text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)]"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Card Footer: Author + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-foreground/15 pt-4">
        <div className="flex items-center gap-2 text-xs text-[var(--color-05)]">
          {item.author.isAnonymous ? (
            <>
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground/15 text-[var(--color-05)]">
                <EyeOff className="h-3.5 w-3.5" />
              </div>
              <span className="font-medium text-[var(--color-01)]">
                {t('common.anonymous')}
              </span>
            </>
          ) : (
            <>
              {resolvedAvatar ? (
                <img
                  src={resolvedAvatar}
                  alt={
                    item.author.fullName ||
                    item.author.username ||
                    'Member avatar'
                  }
                  width={28}
                  height={28}
                  loading="lazy"
                  decoding="async"
                  className="h-7 w-7 rounded-full border border-foreground/20 object-cover"
                />
              ) : (
                <UserCircle2 className="h-6 w-6 text-[var(--color-02)]" />
              )}
              <div className="leading-tight">
                <div className="font-medium text-[var(--color-01)]">
                  {item.author.fullName || item.author.username}
                </div>
                {item.author.username && (
                  <Link
                    to="/$username"
                    params={{ username: item.author.username }}
                    className="text-[11px] text-[var(--color-02)] hover:underline"
                  >
                    @{item.author.username}
                  </Link>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
          <button
            type="button"
            disabled={helpfulBusy}
            onClick={() => onToggleHelpful(item)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-2.5 sm:py-1.5 ${
              item.hasMarkedHelpful
                ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                : 'border-foreground/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-01)]'
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t('pages.interviews.helpfulCount', {
                count: item.helpfulCount,
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onShare(item)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-foreground/25 px-3 py-2 text-xs font-medium text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] sm:min-h-0 sm:px-2.5 sm:py-1.5"
            title={t('pages.interviews.shareTooltip')}
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span>{t('common.share')}</span>
          </button>

          {item.isOwner && (
            <>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-foreground/25 p-1.5 text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] sm:min-h-[32px] sm:min-w-[32px]"
                aria-label={t('pages.interviews.editAria')}
                title={t('common.edit')}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => onDelete(item)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-foreground/25 p-1.5 text-[var(--color-05)] transition-colors hover:border-rose-500 hover:text-rose-500 sm:min-h-[32px] sm:min-w-[32px]"
                aria-label={t('pages.interviews.deleteAria')}
                title={t('common.delete')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <Link
            to="/interviews/$slug"
            params={{ slug: item.slug }}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-primary/10 px-3.5 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))] sm:min-h-0 sm:px-3 sm:py-1.5"
          >
            <span>{t('pages.interviews.readDetail')}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>
      </div>
    </article>
  );
});

export interface InterviewCardsGridProps {
  items: IInterviewItem[];
  helpfulBusyId: string | null;
  deletingId: string | null;
  onSelectTag: (tag: string) => void;
  onToggleHelpful: (item: IInterviewItem) => void;
  onShare: (item: IInterviewItem) => void;
  onEdit: (item: IInterviewItem) => void;
  onDelete: (item: IInterviewItem) => void;
}

export const InterviewCardsGrid = React.memo(function InterviewCardsGrid({
  items,
  helpfulBusyId,
  deletingId,
  onSelectTag,
  onToggleHelpful,
  onShare,
  onEdit,
  onDelete,
}: InterviewCardsGridProps) {
  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {items.map((item) => (
        <InterviewCard
          key={item.id}
          item={item}
          helpfulBusy={helpfulBusyId === item.id}
          deleting={deletingId === item.id}
          onSelectTag={onSelectTag}
          onToggleHelpful={onToggleHelpful}
          onShare={onShare}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </section>
  );
});
