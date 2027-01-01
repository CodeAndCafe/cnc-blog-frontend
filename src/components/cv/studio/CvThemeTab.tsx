import { LayoutGrid, Monitor, Moon, RotateCcw, Sun } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';
import type {
  ThemePresetCategory,
  ThemePresetId,
  ThemePresetMeta,
} from '@/lib/theme-presets';

import { InlineImageField } from '@/components/cv/CvBlockEditor';

import { CvThemePresetSection } from './CvThemePresetSection';
import type { UpdateCvFn } from './types';

import {
  CV_ACCENT_PRESETS,
  type CvCoverStyle,
  type CvLayoutPreset,
  type CvVisitorPolarity,
  type ICvProfile,
  resolveCvAccentMode,
} from '@/types/model/cv';

export interface CvThemeTabProps {
  cv: ICvProfile;
  sitePreset: ThemePresetId;
  themePresetsCount: number;
  signaturePresets: readonly ThemePresetMeta[];
  iconicPresets: readonly ThemePresetMeta[];
  presetCategoryTab: ThemePresetCategory;
  pinnedThemePreset: ThemePresetId | null;
  isSyncedTheme: boolean;
  effectivePresetMeta: ThemePresetMeta;
  activeSitePresetName: string;
  effectivePresetName: string;
  activeVisitorPolarity: CvVisitorPolarity;
  previewCardsDark: boolean;
  liveEffectiveSwatchAccent: string;
  liveSiteSwatchAccent: string;
  liveSiteSwatchCanvas: string;
  onChangePresetCategoryTab: (category: ThemePresetCategory) => void;
  updateCv: UpdateCvFn;
}

export function CvThemeTab({
  cv,
  sitePreset,
  themePresetsCount,
  signaturePresets,
  iconicPresets,
  presetCategoryTab,
  pinnedThemePreset,
  isSyncedTheme,
  effectivePresetMeta,
  activeSitePresetName,
  effectivePresetName,
  activeVisitorPolarity,
  previewCardsDark,
  liveEffectiveSwatchAccent,
  liveSiteSwatchAccent,
  liveSiteSwatchCanvas,
  onChangePresetCategoryTab,
  updateCv,
}: CvThemeTabProps) {
  const { t } = useTranslation();
  const effectiveAccentMode = resolveCvAccentMode(cv.theme);

  return (
    <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5">
      <CvThemePresetSection
        sitePreset={sitePreset}
        themePresetsCount={themePresetsCount}
        signaturePresets={signaturePresets}
        iconicPresets={iconicPresets}
        presetCategoryTab={presetCategoryTab}
        pinnedThemePreset={pinnedThemePreset}
        isSyncedTheme={isSyncedTheme}
        activeSitePresetName={activeSitePresetName}
        effectivePresetName={effectivePresetName}
        previewCardsDark={previewCardsDark}
        liveSiteSwatchAccent={liveSiteSwatchAccent}
        liveSiteSwatchCanvas={liveSiteSwatchCanvas}
        onChangePresetCategoryTab={onChangePresetCategoryTab}
        updateCv={updateCv}
      />

      {/* Accent Mode: Preset Accent vs Custom Accent Override */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--color-01)]">
            {t('pages.cv.accentHeading')}
          </h3>
          {effectiveAccentMode === 'custom' && (
            <button
              type="button"
              onClick={() =>
                updateCv((prev) => ({
                  ...prev,
                  theme: {
                    ...prev.theme,
                    accentMode: 'preset',
                  },
                }))
              }
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-accent-ink)] transition-colors hover:border-[var(--color-02)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t('pages.cv.accentResetBtn')}</span>
            </button>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label={t('pages.cv.accentHeading')}
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={effectiveAccentMode === 'preset'}
            onClick={() =>
              updateCv((prev) => ({
                ...prev,
                theme: {
                  ...prev.theme,
                  accentMode: 'preset',
                },
              }))
            }
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              effectiveAccentMode === 'preset'
                ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: liveEffectiveSwatchAccent }}
            />
            <span className="truncate">{t('pages.cv.accentModePreset')}</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={effectiveAccentMode === 'custom'}
            onClick={() =>
              updateCv((prev) => ({
                ...prev,
                theme: {
                  ...prev.theme,
                  accentMode: 'custom',
                  accentColor:
                    prev.theme.accentColor ||
                    effectivePresetMeta.swatches.accentLight,
                },
              }))
            }
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              effectiveAccentMode === 'custom'
                ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
            }`}
          >
            <span className="truncate">{t('pages.cv.accentModeCustom')}</span>
          </button>
        </div>

        {effectiveAccentMode === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {CV_ACCENT_PRESETS.map((presetOpt) => (
              <button
                key={presetOpt.hex}
                type="button"
                onClick={() =>
                  updateCv((prev) => ({
                    ...prev,
                    theme: {
                      ...prev.theme,
                      accentMode: 'custom',
                      accentColor: presetOpt.hex,
                    },
                  }))
                }
                title={presetOpt.name}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  (cv.theme.accentColor || '').toLowerCase() === presetOpt.hex
                    ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)] text-[var(--color-01)] shadow-sm'
                    : 'border-[var(--border-subtle)] text-[var(--color-05)] hover:border-[var(--border-strong)] hover:text-[var(--color-01)]'
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{
                    backgroundColor: presetOpt.hex,
                    boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.25)',
                  }}
                />
                <span>{presetOpt.name}</span>
              </button>
            ))}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs font-medium text-[var(--color-01)]">
              <input
                type="color"
                value={cv.theme.accentColor || '#0071e3'}
                onChange={(e) =>
                  updateCv((prev) => ({
                    ...prev,
                    theme: {
                      ...prev.theme,
                      accentMode: 'custom',
                      accentColor: e.target.value,
                    },
                  }))
                }
                className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span>
                {t('pages.cv.accentCustom', {
                  hex: cv.theme.accentColor || '#0071e3',
                })}
              </span>
            </label>
          </div>
        )}
      </div>

      {/* Visitor Light / Dark Polarity */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <h3 className="text-sm font-bold text-[var(--color-01)]">
          {t('pages.cv.visitorPolarityHeading')}
        </h3>
        <div
          role="radiogroup"
          aria-label={t('pages.cv.visitorPolarityHeading')}
          className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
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
            ] as const
          ).map(({ value, label, Icon }) => {
            const active = activeVisitorPolarity === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  updateCv((prev) => ({
                    ...prev,
                    theme: { ...prev.theme, visitorPolarity: value },
                  }))
                }
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                    : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Layout Presets */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-01)]">
          <LayoutGrid className="h-4 w-4 text-[var(--brand-accent-ink)]" />
          <span>{t('pages.cv.layoutHeading')}</span>
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(
            [
              {
                id: 'apple',
                title: 'Apple Showcase',
                desc: t('pages.cv.layoutAppleDesc'),
                badge: 'Apple HIG',
              },
              {
                id: 'editorial',
                title: 'Editorial',
                desc: t('pages.cv.layoutEditorialDesc'),
              },
              {
                id: 'split',
                title: 'Split Sidebar',
                desc: t('pages.cv.layoutSplitDesc'),
              },
              {
                id: 'bento',
                title: 'Bento Grid',
                desc: t('pages.cv.layoutBentoDesc'),
              },
              {
                id: 'minimal',
                title: 'Minimal Print',
                desc: t('pages.cv.layoutMinimalDesc'),
              },
            ] as Array<{
              id: CvLayoutPreset;
              title: string;
              desc: string;
              badge?: string;
            }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                updateCv((prev) => ({
                  ...prev,
                  theme: { ...prev.theme, layout: opt.id },
                }))
              }
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                opt.id === 'apple' ? 'sm:col-span-2' : ''
              } ${
                cv.theme.layout === opt.id
                  ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[var(--color-01)]">
                  {opt.title}
                </span>
                {opt.badge && (
                  <span className="rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
                    {opt.badge}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-xs text-[var(--color-05)]">
                {opt.desc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Cover Banner Style */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <h3 className="text-sm font-bold text-[var(--color-01)]">
          {t('pages.cv.coverHeading')}
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(
            [
              { id: 'apple_mesh', label: 'Apple Keynote Glow' },
              { id: 'aurora', label: 'Aurora Glow' },
              { id: 'grid', label: 'Blueprint Grid' },
              { id: 'editorial', label: 'Editorial Bar' },
              { id: 'minimal', label: t('pages.cv.coverMinimal') },
            ] as Array<{ id: CvCoverStyle; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                updateCv((prev) => ({
                  ...prev,
                  theme: { ...prev.theme, coverStyle: opt.id },
                }))
              }
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                cv.theme.coverStyle === opt.id
                  ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'border-[var(--border-subtle)] text-[var(--color-05)] hover:border-[var(--border-strong)] hover:text-[var(--color-01)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <InlineImageField
          label={t('pages.cv.coverImageLabel')}
          value={cv.theme.coverImageUrl}
          onChange={(url) =>
            updateCv((prev) => ({
              ...prev,
              theme: { ...prev.theme, coverImageUrl: url },
            }))
          }
        />
      </div>

      {/* Display switches */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
          <div>
            <div className="text-sm font-semibold text-[var(--color-01)]">
              {t('pages.cv.showPostsTitle')}
            </div>
            <div className="text-xs text-[var(--color-05)]">
              {t('pages.cv.showPostsDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            checked={cv.theme.showPosts}
            onChange={(e) =>
              updateCv((prev) => ({
                ...prev,
                theme: { ...prev.theme, showPosts: e.target.checked },
              }))
            }
            className="h-4 w-4"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
          <div>
            <div className="text-sm font-semibold text-[var(--color-01)]">
              {t('pages.cv.compactModeTitle')}
            </div>
            <div className="text-xs text-[var(--color-05)]">
              {t('pages.cv.compactModeDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            checked={cv.theme.compactMode}
            onChange={(e) =>
              updateCv((prev) => ({
                ...prev,
                theme: {
                  ...prev.theme,
                  compactMode: e.target.checked,
                },
              }))
            }
            className="h-4 w-4"
          />
        </label>
      </div>
    </div>
  );
}
