import { Link } from '@tanstack/react-router';
import {
  Check,
  Columns2,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Lock,
  PanelLeft,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import { Button } from '@/components/ui/button';

import type { StatusBannerState, ViewMode } from './types';

import { CV_TEMPLATES } from '@/types/model/cv';

export interface CvStudioCommandBarProps {
  username: string;
  publicPath: string;
  fullPublicUrl: string;
  isPublished: boolean;
  copiedUrl: boolean;
  showTemplateMenu: boolean;
  viewMode: ViewMode;
  mobileViewMode: 'editor' | 'preview';
  saving: boolean;
  dirty: boolean;
  statusBanner: StatusBannerState | null;
  onCopyPublicUrl: () => void;
  onTogglePublished: () => void;
  onToggleTemplateMenu: () => void;
  onApplyTemplate: (templateId: string) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangeMobileViewMode: (mode: 'editor' | 'preview') => void;
  onSave: () => void;
}

export function CvStudioCommandBar({
  username,
  publicPath,
  fullPublicUrl,
  isPublished,
  copiedUrl,
  showTemplateMenu,
  viewMode,
  mobileViewMode,
  saving,
  dirty,
  statusBanner,
  onCopyPublicUrl,
  onTogglePublished,
  onToggleTemplateMenu,
  onApplyTemplate,
  onChangeViewMode,
  onChangeMobileViewMode,
  onSave,
}: CvStudioCommandBarProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Sticky Studio Command Bar (non-sticky on < 768px so mobile keeps vertical space) */}
      <div className="relative z-20 border-b border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md md:sticky md:top-[73px] lg:top-[73px]">
        <div className="mx-auto flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
            <div className="flex min-w-0 max-w-full items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-sm font-bold leading-tight text-[var(--color-01)] md:text-base">
                  CV Studio
                </h1>
                <div className="flex min-w-0 items-center gap-1 text-xs text-[var(--color-05)]">
                  <span className="max-w-[180px] truncate font-medium text-[var(--brand-accent-ink)] sm:max-w-[300px]">
                    {fullPublicUrl}
                  </span>
                  <button
                    type="button"
                    onClick={onCopyPublicUrl}
                    aria-label={t('pages.cv.copyUrl')}
                    title={t('pages.cv.copyUrl')}
                    className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded hover:text-[var(--color-01)] sm:min-h-0 sm:min-w-0 sm:p-1"
                  >
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-[var(--color-08)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Publish toggle */}
            <button
              type="button"
              onClick={onTogglePublished}
              className={`inline-flex min-h-[40px] max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors sm:min-h-0 ${
                isPublished
                  ? 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-08)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-07)]'
              }`}
            >
              {isPublished ? (
                <>
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-full truncate">
                    {t('pages.cv.publicAt', { path: publicPath })}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {t('pages.cv.privateHidden')}
                  </span>
                </>
              )}
            </button>
          </div>

          <div className="flex max-w-full flex-wrap items-center gap-2">
            {/* Template Picker */}
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onToggleTemplateMenu}
                className="min-h-[40px] gap-1.5 sm:min-h-[36px]"
              >
                <Wand2 className="h-3.5 w-3.5 shrink-0" />
                <span>{t('pages.cv.templatesBtn')}</span>
              </Button>
              {showTemplateMenu && (
                <div className="absolute left-0 z-30 mt-2 max-h-[70dvh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] p-2 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-0">
                  <div className="px-2.5 py-1.5 text-xs font-semibold text-[var(--color-05)]">
                    {t('pages.cv.templatesHeading')}
                  </div>
                  {CV_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onApplyTemplate(tpl.id)}
                      className="min-h-[44px] w-full rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--surface-media-placeholder)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--color-01)]">
                          {tpl.name}
                        </span>
                        {tpl.id === 'apple-keynote' && (
                          <span className="shrink-0 rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
                            Apple HIG
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--color-05)]">
                        {tpl.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Desktop view mode toggle (>= 1024px) */}
            <div className="hidden items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5 lg:flex">
              {(
                [
                  {
                    id: 'editor',
                    icon: PanelLeft,
                    label: t('pages.cv.modeEditor'),
                  },
                  {
                    id: 'split',
                    icon: Columns2,
                    label: t('pages.cv.modeSplit'),
                  },
                  {
                    id: 'preview',
                    icon: Eye,
                    label: t('pages.cv.modePreview'),
                  },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeViewMode(m.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      viewMode === m.id
                        ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <Link
              to="/$username"
              params={{ username }}
              target="_blank"
              className="max-w-full"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[40px] max-w-full gap-1.5 sm:min-h-[36px]"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[150px] truncate sm:max-w-[200px]">
                  {t('pages.cv.viewPath', { path: publicPath })}
                </span>
              </Button>
            </Link>

            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={onSave}
              className="min-h-[40px] gap-1.5 bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:opacity-90 sm:min-h-[36px]"
            >
              <Save className="h-3.5 w-3.5 shrink-0" />
              <span>
                {saving
                  ? t('pages.cv.saving')
                  : dirty
                    ? t('pages.cv.saveCvDirty')
                    : t('pages.cv.saveCv')}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Status notification */}
      {statusBanner && (
        <div
          className={`border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 text-center text-sm ${
            statusBanner.kind === 'success'
              ? 'text-[var(--color-08)]'
              : 'text-[var(--color-09)]'
          }`}
        >
          <span className="break-words">{statusBanner.text}</span>
          {statusBanner.kind === 'success' && (
            <Link
              to="/$username"
              params={{ username }}
              className="ml-2 font-semibold text-[var(--brand-accent-ink)] underline"
            >
              {t('pages.cv.openPublicNow')} ↗
            </Link>
          )}
        </div>
      )}

      {/* Mobile & Tablet (< 1024px) 2-option Segmented Switcher */}
      <div className="mx-auto w-full max-w-[1520px] px-4 pt-4 md:px-6 lg:hidden">
        <div
          role="group"
          aria-label={t('pages.cv.studioViewAria')}
          className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-media-placeholder)] p-1"
        >
          {(
            [
              {
                id: 'editor',
                icon: PanelLeft,
                label: t('pages.cv.modeEditorFull'),
              },
              { id: 'preview', icon: Eye, label: t('pages.cv.modePreview') },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = mobileViewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeMobileViewMode(mode.id)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm'
                    : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
