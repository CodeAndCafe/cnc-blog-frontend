import { Monitor, Moon, Printer, Sun } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import CvRenderer from '@/components/cv/CvRenderer';

import type { ViewMode } from './types';

import type {
  CvPreviewPolarity,
  ICvProfile,
  IPublicUserSummary,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

export interface CvLivePreviewPaneProps {
  user: IPublicUserSummary;
  cv: ICvProfile;
  deferredCv: ICvProfile | null;
  posts: IPostItem[];
  viewMode: ViewMode;
  mobileViewMode: 'editor' | 'preview';
  fullPublicUrl: string;
  effectivePresetName: string;
  liveEffectiveSwatchAccent: string;
  previewPolarity: CvPreviewPolarity;
  onChangePreviewPolarity: (polarity: CvPreviewPolarity) => void;
}

export function CvLivePreviewPane({
  user,
  cv,
  deferredCv,
  posts,
  viewMode,
  mobileViewMode,
  fullPublicUrl,
  effectivePresetName,
  liveEffectiveSwatchAccent,
  previewPolarity,
  onChangePreviewPolarity,
}: CvLivePreviewPaneProps) {
  const { t } = useTranslation();

  return (
    <section
      className={`min-w-0 ${mobileViewMode === 'editor' ? 'hidden' : 'block'} ${
        viewMode === 'editor'
          ? 'lg:hidden'
          : viewMode === 'preview'
            ? 'lg:col-span-12 lg:block'
            : 'lg:col-span-7 lg:block'
      }`}
    >
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-media-placeholder)] px-3.5 py-2.5 text-xs text-[var(--color-05)] sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-400/80" />
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400/80" />
            <span className="ml-1 truncate font-medium text-[var(--color-01)]">
              {t('pages.cv.livePreviewLabel')} - {fullPublicUrl}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Active CV Theme Badge */}
            <span className="inline-flex max-w-[180px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-01)]">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: liveEffectiveSwatchAccent }}
              />
              <span className="truncate">{effectivePresetName}</span>
            </span>

            {/* Active Layout Badge */}
            <span className="shrink-0 rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-accent-ink)]">
              {cv.theme.layout === 'apple' ? 'Apple Showcase' : cv.theme.layout}
            </span>

            {/* Preview Polarity Switcher: Auto | Light | Dark | Print */}
            <div
              role="radiogroup"
              aria-label={t('pages.cv.previewThemeLabel')}
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5"
            >
              {(
                [
                  {
                    value: 'auto' as const,
                    label: t('pages.cv.polarityAuto'),
                    Icon: Monitor,
                  },
                  {
                    value: 'light' as const,
                    label: t('pages.cv.polarityLight'),
                    Icon: Sun,
                  },
                  {
                    value: 'dark' as const,
                    label: t('pages.cv.polarityDark'),
                    Icon: Moon,
                  },
                  {
                    value: 'print' as const,
                    label: t('pages.cv.polarityPrint'),
                    Icon: Printer,
                  },
                ] as const
              ).map(({ value, label, Icon }) => {
                const active = previewPolarity === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={label}
                    onClick={() => onChangePreviewPolarity(value)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="lg:max-h-[calc(100dvh-175px)] lg:overflow-y-auto">
          <CvRenderer
            user={user}
            cv={deferredCv ?? cv}
            posts={posts}
            isPreview
            previewPolarity={previewPolarity}
          />
        </div>
      </div>
    </section>
  );
}
