'use client';

import {
  Award,
  Crown,
  Flame,
  Play,
  RefreshCw,
  ShieldCheck,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { fetchMonopolyLeaderboard } from '@/lib/minigame/monopoly/api';
import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import type {
  GuestProfile,
  LeaderboardEntry,
  LeaderboardFilter,
  LeaderboardResponse,
  LeaderboardRuleFilter,
  LeaderboardSort,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { getAvatarInitials } from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface LeaderboardPanelProps {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onStartQuickPlay?: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: LeaderboardFilter; label: string }> =
  [
    { id: 'all', label: 'Tất cả' },
    { id: 'registered', label: 'Thành viên' },
    { id: 'guest', label: 'Khách' },
  ];

const RULE_OPTIONS: ReadonlyArray<{
  id: LeaderboardRuleFilter;
  label: string;
}> = [
  { id: 'official', label: 'Luật Chuẩn' },
  { id: 'all', label: 'Tất cả trận' },
];

const SORT_OPTIONS: ReadonlyArray<{ id: LeaderboardSort; label: string }> = [
  { id: 'elo', label: 'ELO' },
  { id: 'best_score', label: 'Điểm cao nhất' },
  { id: 'wins', label: 'Số trận thắng' },
  { id: 'peak_net_worth', label: 'Tài sản đỉnh' },
];

const EMPTY_RESPONSE: LeaderboardResponse = {
  entries: [],
  total: 0,
  limit: 25,
  offset: 0,
  filter: 'all',
  ruleMode: 'official',
  sort: 'elo',
  myEntry: null,
};

function PlayerAvatarBadge({
  entry,
  size = 'md',
}: {
  entry: Pick<LeaderboardEntry, 'displayName' | 'avatarUrl' | 'playerType'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const dim =
    size === 'lg'
      ? 'h-14 w-14 text-base'
      : size === 'sm'
        ? 'h-9 w-9 text-xs'
        : 'h-11 w-11 text-sm';

  if (entry.avatarUrl && !imgFailed) {
    return (
      <img
        src={entry.avatarUrl}
        alt={entry.displayName}
        width={size === 'lg' ? 56 : size === 'sm' ? 36 : 44}
        height={size === 'lg' ? 56 : size === 'sm' ? 36 : 44}
        onError={() => setImgFailed(true)}
        className={cn(
          dim,
          'shrink-0 rounded-full border-2 border-amber-400/60 object-cover shadow-sm',
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        dim,
        'inline-flex shrink-0 items-center justify-center rounded-full border-2 font-extrabold shadow-sm',
        entry.playerType === 'user'
          ? 'border-emerald-500/60 bg-gradient-to-br from-emerald-600 to-teal-700 text-white'
          : 'border-amber-500/60 bg-gradient-to-br from-amber-500 to-orange-600 text-slate-950',
      )}
      aria-hidden="true"
    >
      {getAvatarInitials(entry.displayName)}
    </span>
  );
}

function PlayerTypePill({ playerType }: { playerType: 'user' | 'guest' }) {
  if (playerType === 'user') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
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

export function LeaderboardPanel({
  authToken,
  isAuthenticated,
  username,
  guestProfile,
  refreshTrigger = 0,
  onStartQuickPlay,
}: LeaderboardPanelProps) {
  const [filter, setFilter] = useState<LeaderboardFilter>('all');
  const [ruleMode, setRuleMode] = useState<LeaderboardRuleFilter>('official');
  const [sort, setSort] = useState<LeaderboardSort>('elo');
  const [loading, setLoading] = useState<boolean>(true);
  const [offline, setOffline] = useState<boolean>(false);
  const [data, setData] = useState<LeaderboardResponse>(EMPTY_RESPONSE);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    const res = await fetchMonopolyLeaderboard({
      filter,
      ruleMode,
      sort,
      limit: 25,
      authToken,
    });
    setData(res.data);
    setOffline(res.offline);
    setLoading(false);
  }, [authToken, filter, ruleMode, sort]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard, refreshTrigger]);

  const topThree = data.entries.slice(0, 3);
  const podiumDisplay = [
    topThree[1] ?? null, // Silver (#2) left
    topThree[0] ?? null, // Gold (#1) center
    topThree[2] ?? null, // Bronze (#3) right
  ];

  const myDisplayName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Khách Tỷ Phú';

  return (
    <div className="space-y-6 pb-4">
      {/* Filter & Sort Controls */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/minigames/monopoly/trophy-gold.webp"
              alt="Cúp Bảng Xếp Hạng Ai Là Tỷ Phú?"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-amber-500/35 bg-emerald-950/90 object-contain p-1"
            />
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-xl">
                Bảng Vàng Tỷ Phú Việt Nam
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Xếp hạng thời gian thực cho cả Thành viên và Khách chơi ngay
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadLeaderboard()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-xs font-bold text-[var(--ink-primary)] transition hover:border-amber-500/50 lg:self-auto"
          >
            <RefreshCw
              className={cn('h-4 w-4', loading && 'animate-spin')}
              aria-hidden="true"
            />
            Làm mới
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 md:flex-row md:flex-wrap md:items-center md:justify-between">
          {/* Player type filter */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Lọc theo loại người chơi"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={cn(
                  'min-h-[44px] rounded-xl px-3.5 text-xs font-bold transition',
                  filter === opt.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-emerald-500/40 hover:text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Rule filter */}
            <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1">
              {RULE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRuleMode(opt.id)}
                  className={cn(
                    'min-h-[36px] rounded-lg px-3 text-xs font-bold transition',
                    ruleMode === opt.id
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Sort selector */}
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)]">
              <span>Sắp xếp:</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as LeaderboardSort)}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] focus:border-emerald-500 focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      {/* Non-overlapping "Thứ hạng của bạn" summary card (works for BOTH Registered Users and Guests) */}
      <aside
        aria-label="Thứ hạng hiện tại của bạn"
        className="rounded-2xl border-2 border-amber-500/45 bg-[var(--surface-card)] p-4 shadow-sm sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-amber-500 text-white shadow-sm">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Thứ hạng của bạn
                </span>
                <PlayerTypePill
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
              <strong className="text-sm text-emerald-700 dark:text-emerald-300">
                {data.myEntry?.elo ?? guestProfile?.stats?.elo ?? 1200}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                Điểm Cao
              </span>
              <strong className="text-sm text-amber-700 dark:text-amber-300">
                {(
                  data.myEntry?.bestScore ??
                  guestProfile?.stats?.bestScore ??
                  0
                ).toLocaleString('vi-VN')}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                Thắng / Trận
              </span>
              <strong className="text-sm text-[var(--ink-primary)]">
                {data.myEntry
                  ? `${data.myEntry.wins}/${data.myEntry.gamesPlayed}`
                  : `${guestProfile?.stats?.wins ?? 0}/${guestProfile?.stats?.gamesPlayed ?? 0}`}
              </strong>
            </div>
          </div>
        </div>
      </aside>

      {/* Top 3 Sculpted Gold / Silver / Bronze Podium */}
      {topThree.length > 0 ? (
        <section className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
          {podiumDisplay.map((entry, idx) => {
            if (!entry) {
              return <div key={`empty-${idx}`} className="hidden md:block" />;
            }
            const isGold = entry.rank === 1;
            const isSilver = entry.rank === 2;
            const medalClasses = isGold
              ? 'border-amber-400/75 bg-gradient-to-b from-amber-500/20 via-[var(--surface-card)] to-[var(--surface-card)] md:-mt-4 shadow-xl'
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
                      <PlayerAvatarBadge entry={entry} size="lg" />
                      <img
                        src="/minigames/monopoly/trophy-gold.webp"
                        alt=""
                        width={28}
                        height={28}
                        aria-hidden="true"
                        className="absolute -bottom-1 -right-2 h-7 w-7 rounded-full border border-amber-400 bg-slate-950 object-contain p-0.5"
                      />
                    </div>
                  ) : (
                    <PlayerAvatarBadge entry={entry} size="md" />
                  )}
                  <div>
                    <h3 className="max-w-[200px] truncate text-base font-extrabold text-[var(--ink-primary)]">
                      {entry.displayName}
                    </h3>
                    <div className="mt-1 flex justify-center">
                      <PlayerTypePill playerType={entry.playerType} />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid w-full grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      ELO
                    </p>
                    <p className="font-mono text-sm font-black text-emerald-700 dark:text-emerald-300">
                      {entry.elo}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      Điểm Cao
                    </p>
                    <p className="font-mono text-sm font-extrabold text-amber-700 dark:text-amber-300">
                      {entry.bestScore.toLocaleString('vi-VN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      Tỷ Lệ Thắng
                    </p>
                    <p className="font-mono text-sm font-extrabold text-[var(--ink-primary)]">
                      {Math.round(entry.winRate)}%
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : null}

      {/* Main Ranked Table / Empty State */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {loading && data.entries.length === 0 ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-[var(--surface-elevated)]"
              />
            ))}
          </div>
        ) : data.entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Trophy className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="text-base font-extrabold text-[var(--ink-primary)]">
              {offline
                ? 'Chưa kết nối được máy chủ Bảng Xếp Hạng'
                : 'Chưa có trận đấu nào trong bộ lọc này'}
            </h3>
            <p className="max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
              {offline
                ? 'Bạn vẫn có thể chơi ngay chế độ Bot AI ngoại tuyến với 100% luật chuẩn. Kết quả online sẽ tự đồng bộ khi có mạng.'
                : 'Hãy trở thành Tỷ Phú đầu tiên ghi danh trên bảng xếp hạng bằng một chiến thắng ngay hôm nay!'}
            </p>
            {onStartQuickPlay ? (
              <button
                type="button"
                onClick={onStartQuickPlay}
                className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Vào Sảnh Chơi Ngay
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                  <th className="px-4 py-3">Hạng</th>
                  <th className="px-4 py-3">Người Chơi</th>
                  <th className="px-3 py-3 text-right">ELO</th>
                  <th className="px-3 py-3 text-right">Điểm Cao</th>
                  <th className="px-3 py-3 text-right">Tài Sản Đỉnh</th>
                  <th className="px-3 py-3 text-right">Thắng / Trận</th>
                  <th className="px-3 py-3 text-right">Tỷ Lệ Thắng</th>
                  <th className="hidden px-4 py-3 text-right md:table-cell">
                    Loại Đối Thủ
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
                        isMe && 'bg-emerald-500/10',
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
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                {entry.displayName}
                              </span>
                              <PlayerTypePill playerType={entry.playerType} />
                              {isMe ? (
                                <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  Bạn
                                </span>
                              ) : null}
                            </div>
                            {entry.username ? (
                              <p className="text-[11px] text-[var(--ink-muted)]">
                                @{entry.username}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-extrabold text-emerald-700 dark:text-emerald-300">
                        {entry.elo}
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                        {entry.bestScore.toLocaleString('vi-VN')}
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-semibold text-[var(--ink-primary)]">
                        {formatVndK(entry.peakNetWorth)}
                      </td>
                      <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                        {entry.wins}/{entry.gamesPlayed}
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                        {entry.winRate.toFixed(1)}%
                      </td>
                      <td className="font-mono hidden px-4 py-3 text-right text-[var(--ink-secondary)] md:table-cell">
                        <span className="inline-flex items-center gap-1">
                          <Flame
                            className="h-3.5 w-3.5 text-rose-500"
                            aria-hidden="true"
                          />
                          {entry.bankruptciesInflicted}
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
