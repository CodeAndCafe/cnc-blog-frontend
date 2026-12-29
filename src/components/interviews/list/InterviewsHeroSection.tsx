import {
  BriefcaseBusiness,
  Building2,
  Check,
  Copy,
  Plus,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import { Button } from '@/components/ui/button';

import type { IInterviewStats } from '@/types/model/interview';

export interface InterviewsHeroSectionProps {
  stats: IInterviewStats;
  copiedKey: string | null;
  onCopyPageLink: () => void;
  onOpenComposer: () => void;
}

export function InterviewsHeroSection({
  stats,
  copiedKey,
  onCopyPageLink,
  onOpenComposer,
}: InterviewsHeroSectionProps) {
  const { t } = useTranslation();

  return (
    <section className="relative overflow-hidden rounded-2xl border border-foreground/25 bg-gradient-to-br from-primary/[0.08] via-[var(--color-11)] to-ring/[0.06] p-4 sm:p-6 md:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/35 bg-primary/10 px-3 py-1 text-xs font-semibold text-[var(--color-02)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{t('pages.interviews.membersOnlyBadge')}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
            {t('pages.interviews.title')}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--color-05)] md:text-base">
            {t('pages.interviews.heroDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={onCopyPageLink}
            className="min-h-[44px] gap-2"
          >
            {copiedKey === 'hub-page' ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-500" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" />
            )}
            <span>
              {copiedKey === 'hub-page'
                ? t('pages.interviews.copiedPageLink')
                : t('pages.interviews.copyPageLink')}
            </span>
          </Button>
          <Button
            onClick={onOpenComposer}
            className="min-h-[44px] gap-2 bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:bg-primary/90"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{t('pages.interviews.shareBtn')}</span>
          </Button>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="mt-6 grid grid-cols-1 gap-3 border-t border-foreground/15 pt-6 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-foreground/15 bg-background/80 px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-[var(--color-02)]">
            <BriefcaseBusiness className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-[var(--color-01)]">
              {stats.total}
            </div>
            <div className="text-xs text-[var(--color-05)]">
              {t('pages.interviews.statsTotal')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-foreground/15 bg-background/80 px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-[var(--color-01)]">
              {stats.companiesCount}
            </div>
            <div className="text-xs text-[var(--color-05)]">
              {t('pages.interviews.statsCompanies')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-foreground/15 bg-background/80 px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-[var(--color-01)]">
              {stats.offerRate}%
            </div>
            <div className="text-xs text-[var(--color-05)]">
              {t('pages.interviews.statsOfferRate')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
