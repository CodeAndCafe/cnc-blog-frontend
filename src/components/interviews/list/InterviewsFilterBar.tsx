import { Search, X } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import { Input } from '@/components/ui/input';

import {
  getDifficultyLabel,
  getOutcomeLabel,
  INTERVIEW_DIFFICULTIES,
  INTERVIEW_OUTCOMES,
  type InterviewSortMode,
} from '@/types/model/interview';

export interface InterviewsFilterBarProps {
  searchInput: string;
  outcomeFilter: string;
  difficultyFilter: string;
  sortMode: InterviewSortMode;
  tagFilter: string;
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onOutcomeChange: (value: string) => void;
  onDifficultyChange: (value: string) => void;
  onSortChange: (value: InterviewSortMode) => void;
  onClearTag: () => void;
  onResetFilters: () => void;
}

export function InterviewsFilterBar({
  searchInput,
  outcomeFilter,
  difficultyFilter,
  sortMode,
  tagFilter,
  hasActiveFilters,
  onSearchChange,
  onOutcomeChange,
  onDifficultyChange,
  onSortChange,
  onClearTag,
  onResetFilters,
}: InterviewsFilterBarProps) {
  const { t } = useTranslation();

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-foreground/20 bg-[var(--color-11)] p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-12">
        <div className="relative sm:col-span-2 md:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-05)]" />
          <Input
            type="text"
            placeholder={t('pages.interviews.searchFullPlaceholder')}
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            className="min-h-[44px] pl-10 text-base sm:text-sm"
          />
        </div>

        <div className="md:col-span-3">
          <select
            aria-label={t('pages.interviews.filterOutcomeAria')}
            value={outcomeFilter}
            onChange={(e) => onOutcomeChange(e.target.value)}
            className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-base text-[var(--color-01)] ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          >
            <option value="all">{t('pages.interviews.allOutcomes')}</option>
            {INTERVIEW_OUTCOMES.map((item) => (
              <option key={item.value} value={item.value}>
                {getOutcomeLabel(item.value, t)}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            aria-label={t('pages.interviews.filterDifficultyAria')}
            value={difficultyFilter}
            onChange={(e) => onDifficultyChange(e.target.value)}
            className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-base text-[var(--color-01)] ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          >
            <option value="all">{t('pages.interviews.allDifficulties')}</option>
            {INTERVIEW_DIFFICULTIES.map((item) => (
              <option key={item.value} value={item.value}>
                {t('pages.interviews.difficultyPrefix', {
                  label: getDifficultyLabel(item.value, t),
                })}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-foreground/15 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { value: 'newest', label: t('pages.interviews.sortNewest') },
              { value: 'helpful', label: t('pages.interviews.sortHelpful') },
              { value: 'mine', label: t('pages.interviews.sortMine') },
            ] as { value: InterviewSortMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => onSortChange(tab.value)}
              className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-3.5 sm:py-1.5 ${
                sortMode === tab.value
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'border border-foreground/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-01)]'
              }`}
            >
              {tab.label}
            </button>
          ))}

          {tagFilter && (
            <span className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-primary/40 bg-primary/10 pl-3 pr-1.5 text-xs font-medium text-[var(--color-02)] sm:min-h-0 sm:py-1">
              <span>#{tagFilter}</span>
              <button
                type="button"
                onClick={onClearTag}
                aria-label={t('pages.interviews.removeTagAria')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:opacity-75"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-[var(--color-02)] hover:underline sm:min-h-0 sm:px-0"
          >
            {t('pages.interviews.clearFilters')}
          </button>
        )}
      </div>
    </section>
  );
}
