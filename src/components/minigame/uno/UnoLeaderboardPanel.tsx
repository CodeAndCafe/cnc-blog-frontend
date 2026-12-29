'use client';

import {
  Award,
  Crown,
  Flame,
  History,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Skull,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import { fetchUnoHistory, fetchUnoLeaderboard } from '@/lib/minigame/uno/api';
import { UNO_EMBLEM_URLS, UNO_MODES } from '@/lib/minigame/uno/decks';
import type {
  UnoHistoryItem,
  UnoLeaderboardEntry,
  UnoLeaderboardFilter,
  UnoLeaderboardModeFilter,
  UnoLeaderboardResponse,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

export interface UnoLeaderboardPanelProps {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onStartQuickPlay?: () => void;
}

const EMPTY_RESPONSE: UnoLeaderboardResponse = {
  entries: [],
  myEntry: null,
  total: 0,
  mode: 'all',
  filter: 'all',
  limit: 25,
  offset: 0,
};

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'UN';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function PlayerAvatarBadge({
  entry,
  size = 'md',
}: {
  entry: Pick<UnoLeaderboardEntry, 'displayName' | 'playerType'>;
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
          ? 'border-rose-400/70 bg-gradient-to-br from-rose-600 to-amber-600 text-white'
          : 'border-amber-400/70 bg-gradient-to-br from-amber-500 to-orange-600 text-slate-950',
      )}
    >
      {getInitials(entry.displayName)}
    </span>
  );
}

function PlayerTypePill({
  playerType,
  memberLabel,
  guestLabel,
}: {
  playerType: 'user' | 'guest';
  memberLabel: string;
  guestLabel: string;
}) {
  if (playerType === 'user') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        {memberLabel}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
      <User className="h-3 w-3" aria-hidden="true" />
      {guestLabel}
    </span>
  );
}

export function UnoLeaderboardPanel({
  authToken,
  isAuthenticated,
  username,
  guestProfile,
  refreshTrigger = 0,
  onStartQuickPlay,
}: UnoLeaderboardPanelProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<UnoLeaderboardModeFilter>('all');
  const [filter, setFilter] = useState<UnoLeaderboardFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [data, setData] = useState<UnoLeaderboardResponse>(EMPTY_RESPONSE);
  const [history, setHistory] = useState<UnoHistoryItem[]>([]);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchUnoLeaderboard({
        mode,
        filter,
        search: searchQuery || undefined,
        limit: 25,
        authToken,
      }),
      fetchUnoHistory({ limit: 8, authToken }),
    ]);
    setData(lbRes.data);
    setOffline(lbRes.offline);
    setHistory(histRes.items);
    setLoading(false);
  }, [authToken, filter, mode, searchQuery]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard, refreshTrigger]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
  };

  const topThree = data.entries.slice(0, 3);
  const podiumDisplay = [
    topThree[1] ?? null,
    topThree[0] ?? null,
    topThree[2] ?? null,
  ];
  const myDisplayName = isAuthenticated
    ? username || t('minigame.uno.waiting.memberBadge', 'Thành viên')
    : guestProfile?.displayName || 'Bài Thủ Khách';

  const memberLabel = t('minigame.uno.leaderboard.filterMember', 'Thành viên');
  const guestLabel = t('minigame.uno.leaderboard.filterGuest', 'Khách');
  const crownUrl = UNO_EMBLEM_URLS.unoCrown;

  return (
    <div className="space-y-6 pb-4">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <img
              src={crownUrl}
              alt="Vương Miện Cao Thủ UNO Studio-HD"
              width={52}
              height={52}
              className="h-[52px] w-[52px] shrink-0 rounded-xl border border-amber-400/50 bg-gradient-to-br from-rose-950 to-slate-950 object-contain p-1.5 shadow-sm"
            />
            <div>
              <h2 className="text-lg font-black tracking-tight text-[var(--ink-primary)] sm:text-xl">
                {t(
                  'minigame.uno.leaderboard.title',
                  'Bảng Vàng Cao Thủ UNO HD',
                )}
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                {t(
                  'minigame.uno.leaderboard.subtitle',
                  'Xếp hạng ELO đa người chơi, số lần Bắt UNO và hạ gục Mercy KO cho Thành viên & Khách',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadBoard()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-xs font-bold text-[var(--ink-primary)] transition hover:border-rose-500/50 lg:self-auto"
          >
            <RefreshCw
              className={cn('h-4 w-4', loading && 'animate-spin')}
              aria-hidden="true"
            />
            {t('minigame.uno.leaderboard.refresh', 'Làm mới')}
          </button>
        </div>

        {/* Mode, Filter & Search Row */}
        <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Lọc theo chế độ UNO"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  {
                    id: 'all',
                    label: t('minigame.uno.leaderboard.modeAll', 'Mọi chế độ'),
                  },
                  {
                    id: 'classic',
                    label: t('minigame.uno.leaderboard.modeClassic', 'Classic'),
                  },
                  {
                    id: 'party',
                    label: t('minigame.uno.leaderboard.modeParty', 'Party'),
                  },
                  {
                    id: 'no_mercy',
                    label: t(
                      'minigame.uno.leaderboard.modeNoMercy',
                      'No Mercy',
                    ),
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={mode === opt.id}
                  onClick={() => setMode(opt.id)}
                  className={cn(
                    'min-h-[44px] rounded-xl px-3.5 text-xs font-extrabold transition',
                    mode === opt.id
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-rose-500/40 hover:text-[var(--ink-primary)]',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Lọc loại tài khoản UNO"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  {
                    id: 'all',
                    label: t('minigame.uno.leaderboard.filterAll', 'Tất cả'),
                  },
                  { id: 'member', label: memberLabel },
                  { id: 'guest', label: guestLabel },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={filter === opt.id}
                  onClick={() => setFilter(opt.id)}
                  className={cn(
                    'min-h-[44px] rounded-xl px-3 text-xs font-bold transition',
                    filter === opt.id
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-amber-500/40 hover:text-[var(--ink-primary)]',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex w-full items-center gap-1.5 xl:w-72"
          >
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t(
                'minigame.uno.leaderboard.searchPlaceholder',
                'Tìm tên người chơi...',
              )}
              aria-label={t(
                'minigame.uno.leaderboard.searchPlaceholder',
                'Tìm tên người chơi...',
              )}
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--ink-primary)] focus:border-rose-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white transition hover:bg-rose-500"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>

      {/* Current Player Rank Banner */}
      <aside
        aria-label="Thứ hạng UNO hiện tại của bạn"
        className="rounded-2xl border-2 border-rose-500/45 bg-[var(--surface-card)] p-4 shadow-sm sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 to-amber-500 text-white shadow-sm">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                  {t(
                    'minigame.uno.leaderboard.yourRank',
                    'Thứ hạng UNO của bạn',
                  )}
                </span>
                <PlayerTypePill
                  playerType={isAuthenticated ? 'user' : 'guest'}
                  memberLabel={memberLabel}
                  guestLabel={guestLabel}
                />
              </div>
              <p className="text-sm font-bold text-[var(--ink-primary)]">
                {data.myEntry ? (
                  <>
                    #{data.myEntry.rank} · {data.myEntry.displayName}
                  </>
                ) : (
                  <>
                    {myDisplayName} ·{' '}
                    {t(
                      'minigame.uno.leaderboard.unrankedNote',
                      'Chưa có hạng ở bộ lọc này',
                    )}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="font-mono flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                ELO
              </span>
              <strong className="text-sm text-rose-700 dark:text-rose-300">
                {data.myEntry?.eloRating ?? 1200}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                {t('minigame.uno.leaderboard.colWins', 'Thắng / Trận')}
              </span>
              <strong className="text-sm text-[var(--ink-primary)]">
                {data.myEntry
                  ? `${data.myEntry.wins}/${data.myEntry.matchesPlayed}`
                  : '0/0'}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                {t('minigame.uno.leaderboard.colUnoCatches', 'Bắt UNO')}
              </span>
              <strong className="text-sm text-amber-700 dark:text-amber-300">
                {data.myEntry?.unoCatches ?? 0}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                {t('minigame.uno.leaderboard.colMercyKos', 'Mercy KO')}
              </span>
              <strong className="text-sm text-rose-700 dark:text-rose-300">
                {data.myEntry?.mercyKos ?? 0}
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
                  #{entry.rank}
                </span>

                <div className="mt-3 flex flex-col items-center gap-2">
                  <div className="relative">
                    <PlayerAvatarBadge
                      entry={entry}
                      size={isGold ? 'lg' : 'md'}
                    />
                    {isGold ? (
                      <img
                        src={crownUrl}
                        alt=""
                        width={26}
                        height={26}
                        aria-hidden="true"
                        className="absolute -bottom-1 -right-2 h-7 w-7 rounded-full border border-amber-400 bg-slate-950 object-contain p-0.5"
                      />
                    ) : null}
                  </div>
                  <h3 className="max-w-[200px] truncate text-base font-extrabold text-[var(--ink-primary)]">
                    {entry.displayName}
                  </h3>
                  <PlayerTypePill
                    playerType={entry.playerType}
                    memberLabel={memberLabel}
                    guestLabel={guestLabel}
                  />
                </div>

                <div className="mt-4 grid w-full grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      ELO
                    </p>
                    <p className="font-mono text-sm font-black text-rose-700 dark:text-rose-300">
                      {entry.eloRating}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      Bắt UNO
                    </p>
                    <p className="font-mono text-sm font-extrabold text-amber-700 dark:text-amber-300">
                      {entry.unoCatches}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      Mercy KO
                    </p>
                    <p className="font-mono text-sm font-extrabold text-rose-700 dark:text-rose-300">
                      {entry.mercyKos}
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
              src={crownUrl}
              alt="Vương Miện UNO Studio-HD"
              width={64}
              height={64}
              className="h-16 w-16 rounded-2xl border border-amber-400/45 bg-rose-950/90 object-contain p-1.5 shadow-md"
            />
            <h3 className="text-base font-extrabold text-[var(--ink-primary)]">
              {offline
                ? t(
                    'minigame.uno.leaderboard.emptyOffline',
                    'Chưa kết nối được máy chủ Bảng Xếp Hạng UNO',
                  )
                : t(
                    'minigame.uno.leaderboard.emptyOnline',
                    'Chưa có bài thủ nào ghi danh ở bộ lọc này',
                  )}
            </h3>
            <p className="max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
              {offline
                ? t(
                    'minigame.uno.leaderboard.emptyOfflineHint',
                    'Bạn vẫn có thể chơi ngay chế độ Solo vs Bot AI ngoại tuyến ở cả 3 chế độ.',
                  )
                : t(
                    'minigame.uno.leaderboard.emptyOnlineHint',
                    'Hoàn thành một trận UNO để ghi danh lên Bảng Vàng ELO ngay!',
                  )}
            </p>
            {onStartQuickPlay ? (
              <button
                type="button"
                onClick={onStartQuickPlay}
                className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-700"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {t('minigame.uno.leaderboard.quickPlayCta', 'Về Sảnh UNO HD')}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                  <th className="px-4 py-3">
                    {t('minigame.uno.leaderboard.colRank', 'Hạng')}
                  </th>
                  <th className="px-4 py-3">
                    {t('minigame.uno.leaderboard.colPlayer', 'Bài Thủ')}
                  </th>
                  <th className="px-3 py-3 text-right">
                    {t('minigame.uno.leaderboard.colElo', 'ELO')}
                  </th>
                  <th className="px-3 py-3 text-right">
                    {t('minigame.uno.leaderboard.colWins', 'Thắng / Trận')}
                  </th>
                  <th className="px-3 py-3 text-right">
                    {t('minigame.uno.leaderboard.colStreak', 'Chuỗi Thắng')}
                  </th>
                  <th className="px-3 py-3 text-right">
                    {t('minigame.uno.leaderboard.colUnoCatches', 'Bắt UNO')}
                  </th>
                  <th className="hidden px-3 py-3 text-right md:table-cell">
                    {t('minigame.uno.leaderboard.colMercyKos', 'Mercy KO')}
                  </th>
                  <th className="hidden px-4 py-3 text-right lg:table-cell">
                    {t(
                      'minigame.uno.leaderboard.colBestRound',
                      'Điểm Ván Đỉnh',
                    )}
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
                        isMe && 'bg-rose-500/10',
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
                          <PlayerAvatarBadge entry={entry} size="sm" />
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                              {entry.displayName}
                            </span>
                            <PlayerTypePill
                              playerType={entry.playerType}
                              memberLabel={memberLabel}
                              guestLabel={guestLabel}
                            />
                            {isMe ? (
                              <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {t('minigame.uno.leaderboard.youBadge', 'Bạn')}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-extrabold text-rose-700 dark:text-rose-300">
                        {entry.eloRating}
                      </td>
                      <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                        {entry.wins}/{entry.matchesPlayed}
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                          {entry.currentStreak}
                        </span>
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-bold text-sky-700 dark:text-sky-300">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {entry.unoCatches}
                        </span>
                      </td>
                      <td className="font-mono hidden px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300 md:table-cell">
                        <span className="inline-flex items-center gap-1">
                          <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                          {entry.mercyKos}
                        </span>
                      </td>
                      <td className="font-mono hidden px-4 py-3 text-right font-semibold text-[var(--ink-primary)] lg:table-cell">
                        {entry.bestRoundScore.toLocaleString('vi-VN')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Match History */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-rose-500" aria-hidden="true" />
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
            {t(
              'minigame.uno.leaderboard.historyTitle',
              'Lịch Sử Trận Đấu Gần Đây',
            )}
          </h3>
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--ink-secondary)]">
            {t(
              'minigame.uno.leaderboard.historyEmpty',
              'Chưa có lịch sử trận đấu nào.',
            )}
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {history.map((item) => {
              const modeSpec = UNO_MODES[item.mode] ?? UNO_MODES.classic;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'rounded-md px-1.5 py-0.5 text-[10px] font-black',
                          item.won
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-600 text-white',
                        )}
                      >
                        #{item.finalRank}
                      </span>
                      <span className="truncate font-extrabold text-[var(--ink-primary)]">
                        {modeSpec.nameVi}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                        {item.roomCode}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                      {item.finalScore} pts · {item.turnsPlayed} lượt
                      {item.mercyEliminated ? ' · Mercy KO' : ''}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'font-mono shrink-0 rounded-lg px-2 py-1 text-xs font-black',
                      item.eloDelta >= 0
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
                    )}
                  >
                    {item.eloDelta >= 0 ? `+${item.eloDelta}` : item.eloDelta}{' '}
                    ELO
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
