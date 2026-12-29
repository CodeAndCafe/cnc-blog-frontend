'use client';

import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensAvatarId,
  type KittensMode,
  type KittensTableTheme,
  KITTENS_ART_URLS,
  KITTENS_AVATAR_LIST,
  KITTENS_AVATARS,
  KITTENS_MODE_LIST,
  KITTENS_MODES,
  KITTENS_TABLE_THEME_LIST,
  KITTENS_TABLE_THEMES,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

const MODE_EMBLEMS: Record<KittensMode, string> = {
  classic: KITTENS_ART_URLS.explodingKitten,
  imploding: KITTENS_ART_URLS.implodingKitten,
  chaos: KITTENS_ART_URLS.catomicBomb,
};

const MODE_CHIPS: Record<KittensMode, readonly string[]> = {
  classic: ['56 Lá Gốc', 'Gỡ Bom Defuse', 'NOPE / YUP', 'Combo 2-3-5'],
  imploding: ['Mèo Tự Hủy', 'Sửa Tương Lai', 'Mèo Hoang', 'Rút Đáy'],
  chaos: ['Mèo Cầm Bom', 'Bom Catomic', 'Bịt Mắt', 'Chôn Bài & Siêu Skip'],
};

export interface KittensHubCustomizeSectionProps {
  selectedMode: KittensMode;
  selectedAvatar: KittensAvatarId;
  selectedTheme: KittensTableTheme;
  onSelectMode: (mode: KittensMode) => void;
  onSelectAvatar: (id: KittensAvatarId) => void;
  onSelectTheme: (theme: KittensTableTheme) => void;
}

export function KittensHubCustomizeSection({
  selectedMode,
  selectedAvatar,
  selectedTheme,
  onSelectMode,
  onSelectAvatar,
  onSelectTheme,
}: KittensHubCustomizeSectionProps) {
  const { t } = useTranslation();
  const modeSpec = KITTENS_MODES[selectedMode];
  const avatarSpec = KITTENS_AVATARS[selectedAvatar] ?? KITTENS_AVATARS.bomber;
  const themeSpec =
    KITTENS_TABLE_THEMES[selectedTheme] ?? KITTENS_TABLE_THEMES.cat_cafe;

  return (
    <div className="space-y-6">
      {/* 1. 3 Studio-HD Mode Selector Cards */}
      <section className="space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black uppercase tracking-wide text-[var(--ink-primary)] sm:text-lg">
              {t('minigame.kittens.modes.heading', 'Chọn Chế Độ Mèo Nổ')}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              {t(
                'minigame.kittens.modes.subtitle',
                'Ba bộ bài đầy đủ từ bản gốc kinh điển đến đấu trường Chaos Pro rực lửa (2-5 người)',
              )}
            </p>
          </div>
          <span className="rounded-full border border-orange-500/35 bg-orange-500/10 px-3 py-1 text-xs font-extrabold text-orange-700 dark:text-orange-300">
            {modeSpec.nameVi} · ELO x{modeSpec.eloMultiplier.toFixed(1)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {KITTENS_MODE_LIST.map((m) => {
            const active = selectedMode === m.id;
            const badgeText =
              m.id === 'classic'
                ? t('minigame.kittens.modes.classicBadge', 'Bản Gốc · 100% ELO')
                : m.id === 'imploding'
                  ? t(
                      'minigame.kittens.modes.implodingBadge',
                      'Mở Rộng · 110% ELO',
                    )
                  : t(
                      'minigame.kittens.modes.chaosBadge',
                      'Full Pro · 120% ELO',
                    );
            const ringClass =
              m.id === 'classic'
                ? 'border-orange-500 bg-orange-500/10 ring-2 ring-orange-500/30'
                : m.id === 'imploding'
                  ? 'border-purple-500 bg-purple-500/10 ring-2 ring-purple-500/30'
                  : 'border-red-500 bg-red-500/10 ring-2 ring-red-500/30';

            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectMode(m.id)}
                className={cn(
                  'flex min-h-[156px] flex-col justify-between gap-3 rounded-2xl border-2 p-4 text-left transition',
                  active
                    ? ringClass
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-orange-500/50',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <img
                    src={MODE_EMBLEMS[m.id]}
                    alt={m.nameVi}
                    width={54}
                    height={54}
                    className="h-[54px] w-[54px] shrink-0 rounded-xl border border-white/15 bg-slate-950/90 object-contain p-1.5 shadow-sm"
                  />
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-black text-white shadow-sm"
                    style={{ backgroundColor: m.accentColor }}
                  >
                    {badgeText}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-black text-[var(--ink-primary)]">
                    {m.nameVi}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {m.taglineVi}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {MODE_CHIPS[m.id].map((chip) => (
                      <span
                        key={chip}
                        className="rounded-md bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. 6 Studio-HD Chibi Cat Avatars & 3 Luxury Table Felts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
              {t('minigame.kittens.avatars.heading', 'Chọn Mèo Chibi HD')}
            </h2>
            <span className="text-xs font-extrabold text-orange-700 dark:text-orange-300">
              {avatarSpec.nameVi} · {avatarSpec.titleVi}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {KITTENS_AVATAR_LIST.map((av) => {
              const active = selectedAvatar === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectAvatar(av.id)}
                  className={cn(
                    'flex min-h-[72px] items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left transition',
                    active
                      ? 'border-orange-500 bg-orange-500/15 ring-2 ring-orange-500/30'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-orange-500/45',
                  )}
                >
                  <img
                    src={av.imageUrl}
                    alt={av.nameVi}
                    width={48}
                    height={48}
                    className="h-12 w-12 shrink-0 rounded-xl border border-white/15 bg-slate-900/80 object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-[var(--ink-primary)]">
                      {av.nameVi}
                    </p>
                    <p className="truncate text-[10px] font-semibold text-[var(--ink-secondary)]">
                      {av.titleVi}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
              {t('minigame.kittens.themes.heading', 'Mặt Bàn Studio-HD')}
            </h2>
            <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
              {themeSpec.nameVi}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
            {KITTENS_TABLE_THEME_LIST.map((theme) => {
              const active = selectedTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTheme(theme.id)}
                  className={cn(
                    'group relative flex min-h-[68px] overflow-hidden rounded-2xl border-2 text-left transition',
                    active
                      ? 'border-orange-400 shadow-md ring-2 ring-orange-400/35'
                      : 'border-[var(--border-subtle)] hover:border-orange-500/50',
                  )}
                >
                  <img
                    src={theme.feltUrl}
                    alt={theme.nameVi}
                    width={320}
                    height={120}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/60 to-slate-950/20" />
                  <div className="relative z-10 flex flex-1 flex-col justify-center px-3.5 py-2.5">
                    <span className="text-xs font-black text-white drop-shadow">
                      {theme.nameVi}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-[10px] font-medium text-slate-200/90">
                      {theme.descVi}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
