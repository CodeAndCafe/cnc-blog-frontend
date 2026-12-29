'use client';

import { Check, Monitor, Moon, Palette, Snowflake, Sun, X } from 'lucide-react';
import React, {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type ThemePresetCategory,
  type ThemePresetId,
  type ThemePresetMeta,
  getThemePresetMeta,
  THEME_PRESETS,
} from '@/lib/theme-presets';

import { type Theme, useTheme } from '@/providers/theme-provider';

const POPOVER_MAX_WIDTH = 380;
const POPOVER_VIEWPORT_PADDING = 12;
const POPOVER_OFFSET_Y = 10;

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
}

const MODE_OPTIONS: ReadonlyArray<{
  value: Theme;
  labelKey: string;
  Icon: typeof Monitor;
}> = [
  { value: 'system', labelKey: 'theme.system', Icon: Monitor },
  { value: 'light', labelKey: 'theme.light', Icon: Sun },
  { value: 'dark', labelKey: 'theme.dark', Icon: Moon },
];

function PresetMiniPreview({
  item,
  isDark,
}: {
  item: ThemePresetMeta;
  isDark: boolean;
}) {
  const canvas = isDark ? item.swatches.canvasDark : item.swatches.canvasLight;
  const card = isDark ? item.swatches.cardDark : item.swatches.cardLight;
  const accent = isDark ? item.swatches.accentDark : item.swatches.accentLight;
  const amp = isDark ? item.swatches.brandAmpDark : item.swatches.brandAmpLight;

  return (
    <span
      aria-hidden="true"
      className="relative flex h-11 w-full items-center justify-between overflow-hidden rounded-lg p-1.5"
      style={{
        backgroundColor: canvas,
        boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.22)',
      }}
    >
      <span
        className="flex h-full flex-1 flex-col justify-between rounded-md p-1.5"
        style={{ backgroundColor: card }}
      >
        <span className="flex items-center gap-1">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <span
            className="h-1.5 w-8 rounded-full opacity-35"
            style={{ backgroundColor: isDark ? '#ffffff' : '#111111' }}
          />
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-1.5 w-11 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: amp }}
          />
        </span>
      </span>
    </span>
  );
}

function ThemePickerPanelContent({
  onSelectDone,
  compact = false,
}: {
  onSelectDone?: () => void;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const {
    theme,
    setTheme,
    resolvedTheme,
    preset,
    setPreset,
    isWinterSeason,
    snowfallEnabled,
    setSnowfallEnabled,
  } = useTheme();
  const presets = THEME_PRESETS;
  const isDark = resolvedTheme === 'dark';
  const activeMeta = useMemo(() => getThemePresetMeta(preset), [preset]);
  const [activeCategory, setActiveCategory] = useState<ThemePresetCategory>(
    activeMeta.category,
  );

  useEffect(() => {
    setActiveCategory(activeMeta.category);
  }, [activeMeta.category]);

  const signaturePresets = useMemo(
    () => presets.filter((item) => item.category === 'signature'),
    [presets],
  );
  const iconicPresets = useMemo(
    () => presets.filter((item) => item.category === 'iconic'),
    [presets],
  );
  const visiblePresets =
    activeCategory === 'signature' ? signaturePresets : iconicPresets;

  const handleSelectPreset = (id: ThemePresetId) => {
    setPreset(id);
    onSelectDone?.();
  };

  const categoryTabs: ReadonlyArray<{
    id: ThemePresetCategory;
    label: string;
    count: number;
  }> = [
    {
      id: 'signature',
      label: t('theme.categories.signature', { defaultValue: 'Signature' }),
      count: signaturePresets.length,
    },
    {
      id: 'iconic',
      label: t('theme.categories.iconic', { defaultValue: 'Iconic Dev' }),
      count: iconicPresets.length,
    },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-05)]">
          {t('theme.appearance')}
        </p>
        <div
          role="radiogroup"
          aria-label={t('theme.appearanceAria')}
          className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
        >
          {MODE_OPTIONS.map(({ value, labelKey, Icon }) => {
            const active = theme === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(value)}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                  active
                    ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                    : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{t(labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isWinterSeason && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                snowfallEnabled
                  ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'bg-[var(--surface-media-placeholder)] text-[var(--color-05)]'
              }`}
            >
              <Snowflake className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--color-01)]">
                {t('theme.snowfallTitle')}
              </p>
              <p className="truncate text-[11px] text-[var(--color-05)]">
                {t('theme.snowfallDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={snowfallEnabled}
            aria-label={t('theme.snowfallToggleAria')}
            onClick={() => setSnowfallEnabled(!snowfallEnabled)}
            className={`relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-card)] ${
              snowfallEnabled
                ? 'bg-[var(--color-02)]'
                : 'bg-[var(--surface-media-placeholder)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                snowfallEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-05)]">
            {t('theme.paletteTitle')}
          </p>
          <span className="rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
            {t('theme.syncBadge')}
          </span>
        </div>

        <div
          role="tablist"
          aria-label={t('theme.paletteAria')}
          className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
        >
          {categoryTabs.map((tab) => {
            const selected = activeCategory === tab.id;
            const hasActivePreset = activeMeta.category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveCategory(tab.id)}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                  selected
                    ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                    : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    selected
                      ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                      : 'bg-[var(--surface-media-placeholder)] text-[var(--color-05)]'
                  }`}
                >
                  {tab.count}
                </span>
                {!selected && hasActivePreset && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-02)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div
          role="radiogroup"
          aria-label={t('theme.paletteAria')}
          className={`grid grid-cols-2 ${compact ? 'gap-2' : 'gap-2.5'}`}
        >
          {visiblePresets.map((item) => {
            const active = preset === item.id;
            const presetName = t(`theme.presets.${item.id}.name`, {
              defaultValue: item.name,
            });
            const presetTagline = t(`theme.presets.${item.id}.tagline`, {
              defaultValue: item.taglineVi,
            });
            const accent = isDark
              ? item.swatches.accentDark
              : item.swatches.accentLight;
            const accentFg = isDark
              ? item.swatches.accentFgDark
              : item.swatches.accentFgLight;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectPreset(item.id)}
                className={`group relative flex flex-col gap-2 rounded-xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                  active
                    ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)] shadow-sm'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--border-strong)]'
                }`}
              >
                <PresetMiniPreview item={item} isDark={isDark} />
                <div className="flex items-start justify-between gap-1 px-0.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[var(--color-01)]">
                      {presetName}
                    </div>
                    {!compact && (
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-[var(--color-05)]">
                        {presetTagline}
                      </div>
                    )}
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
    </div>
  );
}

export function ThemePresetPickerInline() {
  return (
    <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-sm">
      <ThemePickerPanelContent compact />
    </div>
  );
}

export interface ThemeSwitcherProps {
  compact?: boolean;
}

const ThemeSwitcher = React.memo(function ThemeSwitcher({
  compact = false,
}: ThemeSwitcherProps) {
  const { t } = useTranslation();
  const { preset, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  const activeMeta = useMemo(() => getThemePresetMeta(preset), [preset]);
  const activePresetName = t(`theme.presets.${activeMeta.id}.name`, {
    defaultValue: activeMeta.name,
  });
  const isDark = mounted && resolvedTheme === 'dark';
  const swatchAccent = isDark
    ? activeMeta.swatches.accentDark
    : activeMeta.swatches.accentLight;
  const swatchCanvas = isDark
    ? activeMeta.swatches.canvasDark
    : activeMeta.swatches.canvasLight;

  const updateCoords = useCallback(() => {
    if (typeof window === 'undefined' || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const width = Math.round(
      Math.min(
        POPOVER_MAX_WIDTH,
        Math.max(260, vw - POPOVER_VIEWPORT_PADDING * 2),
      ),
    );
    const maxLeft = Math.max(
      POPOVER_VIEWPORT_PADDING,
      vw - POPOVER_VIEWPORT_PADDING - width,
    );
    const left = Math.round(
      Math.min(Math.max(POPOVER_VIEWPORT_PADDING, rect.right - width), maxLeft),
    );
    const top = Math.round(
      Math.max(POPOVER_VIEWPORT_PADDING, rect.bottom + POPOVER_OFFSET_Y),
    );
    setCoords((prev) =>
      prev && prev.top === top && prev.left === left && prev.width === width
        ? prev
        : { top, left, width },
    );
  }, []);

  useEffect(() => {
    if (!open) return;

    const scheduleUpdateCoords = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        updateCoords();
      });
    };

    updateCoords();
    window.addEventListener('resize', scheduleUpdateCoords, { passive: true });
    window.addEventListener('scroll', scheduleUpdateCoords, {
      passive: true,
      capture: true,
    });

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      window.removeEventListener('resize', scheduleUpdateCoords);
      window.removeEventListener('scroll', scheduleUpdateCoords, {
        capture: true,
      });
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updateCoords]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('theme.triggerAria', { name: activePresetName })}
        title={t('theme.triggerTitle', { name: activePresetName })}
        onClick={() => setOpen((prev) => !prev)}
        className={
          compact
            ? `relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                open
                  ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)]'
              }`
            : `relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-11)] ${
                open
                  ? 'border-[var(--brand-accent-ink)] bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)]'
              }`
        }
      >
        <Palette
          className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
          aria-hidden="true"
        />
        <span
          aria-hidden="true"
          className={
            compact
              ? 'absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full'
              : 'absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full'
          }
          style={{
            backgroundColor: swatchAccent,
            boxShadow: `0 0 0 1.5px ${swatchCanvas}`,
          }}
        />
      </button>

      {mounted &&
        open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={t('theme.paletteAria')}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              boxShadow: 'var(--shadow-popover)',
            }}
            className="fixed z-50 max-h-[calc(100dvh-96px)] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] p-4 backdrop-blur-md"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[var(--color-01)]">
                  {t('theme.title')}
                </h2>
                <p className="truncate text-xs text-[var(--color-05)]">
                  {t('theme.active', { name: activePresetName })}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('theme.closeAria')}
                onClick={() => setOpen(false)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ThemePickerPanelContent />
          </div>,
          document.body,
        )}
    </>
  );
});

export default ThemeSwitcher;
