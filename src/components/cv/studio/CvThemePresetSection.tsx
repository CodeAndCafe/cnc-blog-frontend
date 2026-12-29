import { Check, Palette, Pin, RefreshCw } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type ThemePresetCategory,
  type ThemePresetId,
  type ThemePresetMeta,
  getThemePresetMeta,
} from '@/lib/theme-presets';

import { CvThemeWireframePreview } from './CvThemeWireframePreview';
import type { UpdateCvFn } from './types';

export interface CvThemePresetSectionProps {
  sitePreset: ThemePresetId;
  themePresetsCount: number;
  signaturePresets: readonly ThemePresetMeta[];
  iconicPresets: readonly ThemePresetMeta[];
  presetCategoryTab: ThemePresetCategory;
  pinnedThemePreset: ThemePresetId | null;
  isSyncedTheme: boolean;
  activeSitePresetName: string;
  effectivePresetName: string;
  previewCardsDark: boolean;
  liveSiteSwatchAccent: string;
  liveSiteSwatchCanvas: string;
  onChangePresetCategoryTab: (category: ThemePresetCategory) => void;
  updateCv: UpdateCvFn;
}

export function CvThemePresetSection({
  sitePreset,
  themePresetsCount,
  signaturePresets,
  iconicPresets,
  presetCategoryTab,
  pinnedThemePreset,
  isSyncedTheme,
  activeSitePresetName,
  effectivePresetName,
  previewCardsDark,
  liveSiteSwatchAccent,
  liveSiteSwatchCanvas,
  onChangePresetCategoryTab,
  updateCv,
}: CvThemePresetSectionProps) {
  const { t } = useTranslation();

  const displayedPresets =
    presetCategoryTab === 'iconic' ? iconicPresets : signaturePresets;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-01)]">
          <Palette className="h-4 w-4 text-[var(--brand-accent-ink)]" />
          <span>{t('pages.cv.themeModeHeading')}</span>
        </h2>
        <span className="rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-accent-ink)]">
          {themePresetsCount}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={t('pages.cv.themeModeHeading')}
        className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
      >
        <button
          type="button"
          role="radio"
          aria-checked={isSyncedTheme}
          onClick={() =>
            updateCv((prev) => ({
              ...prev,
              theme: {
                ...prev.theme,
                themePreset: 'sync',
                accentMode:
                  prev.theme.accentMode === 'custom' ? 'custom' : 'preset',
              },
            }))
          }
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            isSyncedTheme
              ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
              : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
          }`}
        >
          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('pages.cv.themeModeSync')}</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!isSyncedTheme}
          onClick={() => {
            const targetPreset = pinnedThemePreset ?? sitePreset;
            onChangePresetCategoryTab(
              getThemePresetMeta(targetPreset).category,
            );
            updateCv((prev) => ({
              ...prev,
              theme: {
                ...prev.theme,
                themePreset: targetPreset,
                accentMode:
                  prev.theme.accentMode === 'custom' ? 'custom' : 'preset',
              },
            }));
          }}
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            !isSyncedTheme
              ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
              : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
          }`}
        >
          <Pin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('pages.cv.themeModePin')}</span>
        </button>
      </div>

      {isSyncedTheme ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] p-3.5">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: liveSiteSwatchCanvas,
                boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.3)',
              }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: liveSiteSwatchAccent }}
              />
            </span>
            <span className="text-xs font-semibold text-[var(--color-01)]">
              {t('pages.cv.themeSyncStatus', {
                name: activeSitePresetName,
              })}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-05)]">
            {t('pages.cv.themeSyncHint')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--color-05)]">
              {t('pages.cv.themePresetHeading')}
            </span>
            <span className="truncate rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-accent-ink)]">
              {effectivePresetName}
            </span>
          </div>

          {/* 2-Tab Category Switcher: Signature (6) | Iconic Dev (8) */}
          <div
            role="tablist"
            aria-label={t('pages.cv.themePresetHeading')}
            className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
          >
            {(
              [
                {
                  id: 'signature' as const,
                  label: t('theme.categories.signature'),
                  count: signaturePresets.length,
                },
                {
                  id: 'iconic' as const,
                  label: t('theme.categories.iconic'),
                  count: iconicPresets.length,
                },
              ] as const
            ).map((cat) => {
              const active = presetCategoryTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangePresetCategoryTab(cat.id)}
                  className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                      : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span className="rounded-full bg-[var(--surface-media-placeholder)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-05)]">
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2-Column Visual Wireframe Micro-Card Grid */}
          <div
            role="radiogroup"
            aria-label={t('pages.cv.themePresetHeading')}
            className="grid grid-cols-2 gap-2.5"
          >
            {displayedPresets.map((item) => {
              const active = pinnedThemePreset === item.id;
              const accent = previewCardsDark
                ? item.swatches.accentDark
                : item.swatches.accentLight;
              const accentFg = previewCardsDark
                ? item.swatches.accentFgDark
                : item.swatches.accentFgLight;
              const presetName = t(`theme.presets.${item.id}.name`, {
                defaultValue: item.name,
              });
              const presetTagline = t(`theme.presets.${item.id}.tagline`, {
                defaultValue: item.taglineVi,
              });

              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    updateCv((prev) => ({
                      ...prev,
                      theme: {
                        ...prev.theme,
                        themePreset: item.id,
                        accentMode:
                          prev.theme.accentMode === 'custom'
                            ? 'custom'
                            : 'preset',
                      },
                    }))
                  }
                  className={`group relative flex flex-col gap-2 rounded-xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                    active
                      ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)] shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <CvThemeWireframePreview
                    item={item}
                    isDark={previewCardsDark}
                  />
                  <div className="flex items-start justify-between gap-1 px-0.5">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--color-01)]">
                        {presetName}
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-[var(--color-05)]">
                        {presetTagline}
                      </div>
                    </div>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: accent,
                          color: accentFg,
                        }}
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
