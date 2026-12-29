'use client';

import {
  Award,
  Crown,
  Flame,
  Play,
  RefreshCw,
  ShieldCheck,
  Skull,
  Target,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { getGunnyLeaderboard } from '@/lib/minigame/gunny/api';
import type {
  GunnyLeaderboardEntry,
  GunnyLeaderboardFilter,
  GunnyLeaderboardResponse,
  GunnyLeaderboardSort,
} from '@/lib/minigame/gunny/types';
import { resolveGunnyAssetUrl } from '@/lib/minigame/gunny/weapons';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

export interface GunnyLeaderboardPanelProps {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onStartQuickPlay?: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{
  id: GunnyLeaderboardFilter;
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'member', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{
  id: GunnyLeaderboardSort;
  label: string;
}> = [
  { id: 'elo', label: 'ELO' },
  { id: 'wins', label: 'Thắng' },
  { id: 'boss_clears', label: 'Diệt Boss' },
  { id: 'pit_kos', label: 'Đào Hố KO' },
];

const EMPTY_RESPONSE: GunnyLeaderboardResponse = {
  entries: [],
  myEntry: null,
  total: 0,
  filter: 'all',
  sort: 'elo',
  limit: 20,
  offset: 0,
};

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'GN';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function GunnerAvatarCircle({
  entry,
  size = 'md',
}: {
  entry: Pick<GunnyLeaderboardEntry, 'displayName' | 'playerType'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim =
    size === 'lg'
      ? 'h-14 w-14 text-base'
      : size === 'sm'
        ? 'h-9 w-9 text-xs'
        : 'h-11 w-11 text-sm';

  return (
    <span
      aria-hidden="true"
      className={cn(
        dim,
        'inline-flex shrink-0 items-center justify-center rounded-full border-2 font-black shadow-sm',
        entry.playerType === 'user'
          ? 'border-sky-400/70 bg-gradient-to-br from-sky-600 to-indigo-700 text-white'
          : 'border-orange-400/70 bg-gradient-to-br from-amber-500 to-orange-600 text-slate-950',
      )}
    >
      {getInitials(entry.displayName)}
    </span>
  );
}

function GunnerTypePill({ playerType }: { playerType: 'user' | 'guest' }) {
  if (playerType === 'user') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Thành viên
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
      <User className="h-3 w-3" aria-hidden="true" />
      Khách
    </span>
  );
}

export function GunnyLeaderboardPanel({
  authToken,
  isAuthenticated,
  username,
  guestProfile,
  refreshTrigger = 0,
  onStartQuickPlay,
}: GunnyLeaderboardPanelProps) {
  const [filter, setFilter] = useState<GunnyLeaderboardFilter>('all');
  const [sort, setSort] = useState<GunnyLeaderboardSort>('elo');
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [data, setData] = useState<GunnyLeaderboardResponse>(EMPTY_RESPONSE);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    const res = await getGunnyLeaderboard({
      filter,
      sort,
      limit: 25,
      authToken,
    });
    setData(res.data);
    setOffline(res.offline);
    setLoading(false);
  }, [authToken, filter, sort]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard, refreshTrigger]);

  const topThree = data.entries.slice(0, 3);
  const podiumDisplay = [
    topThree[1] ?? null,
    topThree[0] ?? null,
    topThree[2] ?? null,
  ];
  const myDisplayName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Xạ Thủ Khách';
  const trophyUrl = resolveGunnyAssetUrl('trophy.webp');

  return (
    <div className="space-y-6 pb-4">
      {/* Header & Filter Bar */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <img
              src={trophyUrl}
              alt="Cúp Vô Địch Gunny II: Huyền Thoại Gà"
              width={52}
              height={52}
              className="h-[52px] w-[52px] shrink-0 rounded-xl border border-amber-400/45 bg-gradient-to-br from-sky-950 to-indigo-950 object-contain p-1 shadow-sm"
            />
            <div>
              <h2 className="text-lg font-black tracking-tight text-[var(--ink-primary)] sm:text-xl">
                Bảng Vàng Xạ Thủ Gunny II
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Vinh danh cao thủ ELO, thợ săn Boss và bậc thầy đào hố KO cho cả
                Thành viên & Khách
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadLeaderboard()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-xs font-bold text-[var(--ink-primary)] transition hover:border-sky-500/50 lg:self-auto"
          >
            <RefreshCw
              className={cn('h-4 w-4', loading && 'animate-spin')}
              aria-hidden="true"
            />
            Làm mới
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div
            role="group"
            aria-label="Lọc bảng xếp hạng Gunny II"
            className="flex flex-wrap items-center gap-1.5"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={filter === opt.id}
                onClick={() => setFilter(opt.id)}
                className={cn(
                  'min-h-[44px] rounded-xl px-3.5 text-xs font-bold transition',
                  filter === opt.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-sky-500/40 hover:text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Sắp xếp bảng xếp hạng Gunny II"
            className="flex flex-wrap items-center gap-1.5"
          >
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={sort === opt.id}
                onClick={() => setSort(opt.id)}
                className={cn(
                  'min-h-[44px] rounded-xl px-3.5 text-xs font-extrabold transition',
                  sort === opt.id
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-amber-500/40 hover:text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Non-overlapping Sticky-safe Current Player Rank Card */}
      <aside
        aria-label="Thứ hạng Gunny hiện tại của bạn"
        className="rounded-2xl border-2 border-sky-500/45 bg-[var(--surface-card)] p-4 shadow-sm sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white shadow-sm">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  Thứ hạng Gunny của bạn
                </span>
                <GunnerTypePill
                  playerType={isAuthenticated ? 'user' : 'guest'}
                />
              </div>
              <p className="text-sm font-bold text-[var(--ink-primary)]">
                {data.myEntry ? (
                  <>
                    #{data.myEntry.rank} · {data.myEntry.displayName}
                  </>
                ) : (
                  <>{myDisplayName} · Chưa có hạng ở bộ lọc này</>
                )}
              </p>
            </div>
          </div>

          <div className="font-mono flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                ELO
              </span>
              <strong className="text-sm text-sky-700 dark:text-sky-300">
                {data.myEntry?.eloRating ?? 1200}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                Thắng / Trận
              </span>
              <strong className="text-sm text-[var(--ink-primary)]">
                {data.myEntry
                  ? `${data.myEntry.wins}/${data.myEntry.gamesPlayed}`
                  : '0/0'}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                Diệt Boss
              </span>
              <strong className="text-sm text-amber-700 dark:text-amber-300">
                {data.myEntry?.bossClears ?? 0}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                Đào Hố KO
              </span>
              <strong className="text-sm text-rose-700 dark:text-rose-300">
                {data.myEntry?.pitKos ?? 0}
              </strong>
            </div>
          </div>
        </div>
      </aside>

      {/* Top 3 Podium */}
      {topThree.length > 0 ? (
        <section className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
          {podiumDisplay.map((entry, idx) => {
            if (!entry) {
              return <div key={`empty-${idx}`} className="hidden md:block" />;
            }
            const isGold = entry.rank === 1;
            const isSilver = entry.rank === 2;
            const medalClasses = isGold
              ? 'border-amber-400/80 bg-gradient-to-b from-amber-500/20 via-[var(--surface-card)] to-[var(--surface-card)] md:-mt-4 shadow-xl'
              : isSilver
                ? 'border-slate-400/60 bg-gradient-to-b from-slate-400/15 via-[var(--surface-card)] to-[var(--surface-card)] shadow-md'
                : 'border-orange-500/60 bg-gradient-to-b from-orange-500/15 via-[var(--surface-card)] to-[var(--surface-card)] shadow-md';

            return (
              <article
                key={`${entry.playerType}-${entry.playerId}`}
                className={cn(
                  'relative flex flex-col items-center rounded-2xl border-2 p-5 text-center transition',
                  medalClasses,
                  isGold && 'order-first md:order-none',
                )}
              >
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black shadow-sm',
                    isGold
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950'
                      : isSilver
                        ? 'bg-slate-300 text-slate-900'
                        : 'bg-orange-400 text-slate-950',
                  )}
                >
                  {isGold ? (
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Hạng #{entry.rank}
                </span>

                <div className="mt-3 flex flex-col items-center gap-2">
                  {isGold ? (
                    <div className="relative">
                      <GunnerAvatarCircle entry={entry} size="lg" />
                      <img
                        src={trophyUrl}
                        alt=""
                        width={28}
                        height={28}
                        aria-hidden="true"
                        className="absolute -bottom-1 -right-2 h-7 w-7 rounded-full border border-amber-400 bg-slate-950 object-contain p-0.5"
                      />
                    </div>
                  ) : (
                    <GunnerAvatarCircle entry={entry} size="md" />
                  )}
                  <div>
                    <h3 className="max-w-[200px] truncate text-base font-extrabold text-[var(--ink-primary)]">
                      {entry.displayName}
                    </h3>
                    <div className="mt-1 flex justify-center">
                      <GunnerTypePill playerType={entry.playerType} />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid w-full grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      ELO
                    </p>
                    <p className="font-mono text-sm font-black text-sky-700 dark:text-sky-300">
                      {entry.eloRating}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      Diệt Boss
                    </p>
                    <p className="font-mono text-sm font-extrabold text-amber-700 dark:text-amber-300">
                      {entry.bossClears}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      Đào Hố
                    </p>
                    <p className="font-mono text-sm font-extrabold text-rose-700 dark:text-rose-300">
                      {entry.pitKos}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : null}

      {/* Ranked Table / Empty State */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {loading && data.entries.length === 0 ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((slot) => (
              <div
                key={slot}
                className="h-14 animate-pulse rounded-xl bg-[var(--surface-elevated)]"
              />
            ))}
          </div>
        ) : data.entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <img
              src={trophyUrl}
              alt="Cúp Vô Địch Gunny II"
              width={64}
              height={64}
              className="h-16 w-16 rounded-2xl border border-amber-400/45 bg-sky-950/90 object-contain p-1.5 shadow-md"
            />
            <h3 className="text-base font-extrabold text-[var(--ink-primary)]">
              {offline
                ? 'Chưa kết nối được máy chủ Bảng Xếp Hạng Gunny II'
                : 'Chưa có xạ thủ nào ghi danh ở bộ lọc này'}
            </h3>
            <p className="max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
              {offline
                ? 'Bạn vẫn có thể luyện tập ngay chế độ Solo vs Bot AI và 3 Phó Bản Boss ngoại tuyến.'
                : 'Hãy làm một trận Solo, PvP hoặc hạ gục Boss Phó Bản để ghi danh lên Bảng Vàng ngay hôm nay!'}
            </p>
            {onStartQuickPlay ? (
              <button
                type="button"
                onClick={onStartQuickPlay}
                className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-sky-700"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Về Sảnh Gunny II
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                  <th className="px-4 py-3">Hạng</th>
                  <th className="px-4 py-3">Xạ Thủ</th>
                  <th className="px-3 py-3 text-right">ELO</th>
                  <th className="px-3 py-3 text-right">Thắng / Trận</th>
                  <th className="px-3 py-3 text-right">Diệt Boss</th>
                  <th className="px-3 py-3 text-right">Đào Hố KO</th>
                  <th className="hidden px-3 py-3 text-right md:table-cell">
                    Phát Đỉnh
                  </th>
                  <th className="hidden px-4 py-3 text-right lg:table-cell">
                    Tổng Sát Thương
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.entries.map((entry) => {
                  const isMe =
                    data.myEntry &&
                    data.myEntry.playerId === entry.playerId &&
                    data.myEntry.playerType === entry.playerType;
                  return (
                    <tr
                      key={`${entry.playerType}-${entry.playerId}`}
                      className={cn(
                        'hover:bg-[var(--surface-elevated)]/70 transition',
                        isMe && 'bg-sky-500/10',
                      )}
                    >
                      <td className="font-mono px-4 py-3 font-extrabold">
                        <span
                          className={cn(
                            'inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs',
                            entry.rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : entry.rank === 2
                                ? 'bg-slate-300 text-slate-900'
                                : entry.rank === 3
                                  ? 'bg-orange-400 text-slate-950'
                                  : 'text-[var(--ink-secondary)]',
                          )}
                        >
                          {entry.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <GunnerAvatarCircle entry={entry} size="sm" />
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                              {entry.displayName}
                            </span>
                            <GunnerTypePill playerType={entry.playerType} />
                            {isMe ? (
                              <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                Bạn
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-extrabold text-sky-700 dark:text-sky-300">
                        {entry.eloRating}
                      </td>
                      <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                        {entry.wins}/{entry.gamesPlayed}
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                        <span className="inline-flex items-center gap-1">
                          <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                          {entry.bossClears}
                        </span>
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300">
                        <span className="inline-flex items-center gap-1">
                          <Target className="h-3.5 w-3.5" aria-hidden="true" />
                          {entry.pitKos}
                        </span>
                      </td>
                      <td className="font-mono hidden px-3 py-3 text-right font-semibold text-[var(--ink-primary)] md:table-cell">
                        <span className="inline-flex items-center gap-1">
                          <Flame
                            className="h-3.5 w-3.5 text-orange-500"
                            aria-hidden="true"
                          />
                          {entry.bestHit.toLocaleString('vi-VN')}
                        </span>
                      </td>
                      <td className="font-mono hidden px-4 py-3 text-right text-[var(--ink-secondary)] lg:table-cell">
                        <span className="inline-flex items-center gap-1">
                          <Trophy
                            className="h-3.5 w-3.5 text-amber-500"
                            aria-hidden="true"
                          />
                          {entry.totalDamage.toLocaleString('vi-VN')}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
