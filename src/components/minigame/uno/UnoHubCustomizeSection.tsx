'use client';

import { SlidersHorizontal } from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  UNO_AVATAR_LIST,
  UNO_AVATARS,
  UNO_EMBLEM_URLS,
  UNO_MODE_LIST,
  UNO_MODES,
  UNO_PARTY_TOGGLE_KEYS,
  UNO_TABLE_THEME_LIST,
  UNO_TABLE_THEMES,
} from '@/lib/minigame/uno/decks';
import type {
  UnoAvatarId,
  UnoHouseRuleToggleKey,
  UnoMode,
  UnoRulesConfig,
  UnoTableTheme,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

const MODE_EMBLEMS: Record<UnoMode, string> = {
  classic: UNO_EMBLEM_URLS.unoCrown,
  party: UNO_EMBLEM_URLS.wildPrism,
  no_mercy: UNO_EMBLEM_URLS.noMercySkull,
};

const PARTY_TOGGLE_LABELS: Record<
  UnoHouseRuleToggleKey,
  { title: string; desc: string }
> = {
  stackDraw2: {
    title: 'Cộng dồn +2',
    desc: 'Chồng +2 lên +2 đẩy tổng phạt sang người sau.',
  },
  stackDraw4: {
    title: 'Cộng dồn Wild +4',
    desc: 'Chồng Wild +4 lên Wild +4 (+8, +12...).',
  },
  sevenZeroSwap: {
    title: 'Luật 7-Đổi & 0-Chuyền',
    desc: 'Số 7 đổi bài 1 đối thủ; số 0 xoay bài cả bàn.',
  },
  jumpIn: {
    title: 'Jump-In Cướp Lượt',
    desc: 'Trùng chính xác màu + ký hiệu được đánh xen ngang!',
  },
  drawUntilPlayable: {
    title: 'Rút đến khi đánh được',
    desc: 'Bốc liên tục từng lá cho tới khi có lá hợp lệ.',
  },
  wild4Challenge: {
    title: 'Thách thức Wild +4',
    desc: 'Bắt gian đối thủ (+4) hoặc thách thức sai (+6).',
  },
  forcePlay: {
    title: 'Bắt buộc đánh lá vừa rút',
    desc: 'Rút trúng lá hợp lệ sẽ tự động đánh ngay.',
  },
};

export interface UnoHubCustomizeSectionProps {
  selectedMode: UnoMode;
  partyRules: UnoRulesConfig;
  selectedAvatar: UnoAvatarId;
  selectedTheme: UnoTableTheme;
  onSelectMode: (mode: UnoMode) => void;
  onTogglePartyRule: (key: UnoHouseRuleToggleKey) => void;
  onSelectAvatar: (id: UnoAvatarId) => void;
  onSelectTheme: (theme: UnoTableTheme) => void;
}

export function UnoHubCustomizeSection({
  selectedMode,
  partyRules,
  selectedAvatar,
  selectedTheme,
  onSelectMode,
  onTogglePartyRule,
  onSelectAvatar,
  onSelectTheme,
}: UnoHubCustomizeSectionProps) {
  const { t } = useTranslation();
  const modeSpec = UNO_MODES[selectedMode];
  const avatarSpec = UNO_AVATARS[selectedAvatar] ?? UNO_AVATARS.fox;
  const themeSpec = UNO_TABLE_THEMES[selectedTheme] ?? UNO_TABLE_THEMES.emerald;

  return (
    <div className="space-y-6">
      {/* 1. Mode Selector (3 Studio-HD Mode Cards) */}
      <section className="space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black uppercase tracking-wide text-[var(--ink-primary)] sm:text-lg">
              {t('minigame.uno.modes.heading', 'Chọn Chế Độ Chơi UNO')}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              {t(
                'minigame.uno.modes.subtitle',
                'Ba bộ luật trọn vẹn từ cổ điển chuẩn giải đến hỗn chiến No Mercy 168 lá',
              )}
            </p>
          </div>
          <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-3 py-1 text-xs font-extrabold text-rose-700 dark:text-rose-300">
            {modeSpec.nameVi} · {modeSpec.deckSize} lá
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {UNO_MODE_LIST.map((m) => {
            const active = selectedMode === m.id;
            const badgeText =
              m.id === 'classic'
                ? '108 Lá · 100% ELO'
                : m.id === 'party'
                  ? '108 Lá · 7 Công Tắc'
                  : '168 Lá · 115% ELO';
            const ringClass =
              m.id === 'classic'
                ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30'
                : m.id === 'party'
                  ? 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/30'
                  : 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30';

            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectMode(m.id)}
                className={cn(
                  'flex min-h-[138px] flex-col justify-between gap-3 rounded-2xl border-2 p-4 text-left transition',
                  active
                    ? ringClass
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/50',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <img
                    src={MODE_EMBLEMS[m.id]}
                    alt={m.nameVi}
                    width={52}
                    height={52}
                    className="h-[52px] w-[52px] shrink-0 rounded-xl border border-white/15 bg-slate-950/90 object-contain p-1.5 shadow-sm"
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
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive 7-Toggle House Rules Panel when Party Mode is selected */}
        {selectedMode === 'party' ? (
          <div className="mt-4 rounded-2xl border-2 border-sky-500/35 bg-sky-500/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal
                  className="h-4 w-4 text-sky-600 dark:text-sky-300"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-black text-[var(--ink-primary)]">
                  {t(
                    'minigame.uno.rulesToggles.heading',
                    '7 Công Tắc Luật Nhà (Party)',
                  )}
                </h3>
              </div>
              <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                Đang bật:{' '}
                {UNO_PARTY_TOGGLE_KEYS.filter((k) => partyRules[k]).length}/7
                luật
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {UNO_PARTY_TOGGLE_KEYS.map((key) => {
                const checked = Boolean(partyRules[key]);
                const info = PARTY_TOGGLE_LABELS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => onTogglePartyRule(key)}
                    className={cn(
                      'flex min-h-[64px] items-start justify-between gap-2 rounded-xl border p-3 text-left transition',
                      checked
                        ? 'border-sky-500 bg-sky-500/15 ring-1 ring-sky-500/30'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] opacity-80 hover:opacity-100',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                        {t(`minigame.uno.rulesToggles.${key}`, info.title)}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                        {info.desc}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 inline-flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors',
                        checked
                          ? 'justify-end bg-sky-600'
                          : 'justify-start bg-slate-400/50',
                      )}
                    >
                      <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </section>

      {/* 2. Studio-HD Chibi Avatars & 4 Luxury Table Felts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
              {t('minigame.uno.avatars.heading', 'Chọn Nhân Vật Chibi HD')}
            </h2>
            <span className="text-xs font-extrabold text-rose-700 dark:text-rose-300">
              {avatarSpec.nameVi} · {avatarSpec.titleVi}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {UNO_AVATAR_LIST.map((av) => {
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
                      ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-rose-500/45',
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
              {t('minigame.uno.themes.heading', 'Mặt Bàn Studio-HD')}
            </h2>
            <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
              {themeSpec.nameVi}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {UNO_TABLE_THEME_LIST.map((theme) => {
              const active = selectedTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTheme(theme.id)}
                  className={cn(
                    'group relative overflow-hidden rounded-2xl border-2 text-left transition',
                    active
                      ? 'border-amber-400 shadow-md ring-2 ring-amber-400/35'
                      : 'border-[var(--border-subtle)] hover:border-amber-500/50',
                  )}
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                    <img
                      src={theme.feltUrl}
                      alt={theme.nameVi}
                      width={320}
                      height={180}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                    <span className="absolute bottom-2 left-2.5 right-2 truncate text-xs font-black text-white drop-shadow">
                      {theme.nameVi}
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
