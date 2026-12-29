'use client';

import {
  Award,
  Bomb,
  BookOpen,
  Bot,
  Check,
  Copy,
  Flame,
  Gamepad2,
  Globe,
  KeyRound,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Timer,
  Users,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensAvatarId,
  type KittensDifficulty,
  type KittensMode,
  type KittensRoomSummary,
  type KittensTableTheme,
  getDefaultKittensThemeForMode,
  KITTENS_AVATARS,
  KITTENS_MODES,
  KITTENS_POSTER_URL,
  KITTENS_TABLE_THEMES,
  listKittensRooms,
} from '@/lib/minigame/kittens';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { KittensHubCustomizeSection } from '@/components/minigame/kittens/KittensHubCustomizeSection';
import { KittensLeaderboardPanel } from '@/components/minigame/kittens/KittensLeaderboardPanel';
import type {
  KittensOnlineCreateRequest,
  KittensSoloLaunchRequest,
} from '@/components/minigame/kittens/useKittensSession';
import type { HubTab } from '@/components/minigame/MiniGameHub';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';

export interface KittensHubViewProps {
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  busyAction: string | null;
  leaderboardRefreshKey: number;
  selectedAvatar: KittensAvatarId;
  selectedTheme: KittensTableTheme;
  onSelectAvatar: (id: KittensAvatarId) => void;
  onSelectTheme: (theme: KittensTableTheme) => void;
  onLaunchSolo: (config: KittensSoloLaunchRequest) => void;
  onCreateOnlineRoom: (config: KittensOnlineCreateRequest) => void;
  onJoinOnlineRoom: (code: string, avatarId: KittensAvatarId) => void;
}

export function KittensHubView({
  activeTab,
  onTabChange,
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  busyAction,
  leaderboardRefreshKey,
  selectedAvatar,
  selectedTheme,
  onSelectAvatar,
  onSelectTheme,
  onLaunchSolo,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
}: KittensHubViewProps) {
  const { t } = useTranslation();

  const [selectedMode, setSelectedMode] = useState<KittensMode>('classic');
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4 | 5>(4);
  const [aiDifficulty, setAiDifficulty] = useState<KittensDifficulty>('medium');
  const [turnTimeoutSec, setTurnTimeoutSec] = useState<15 | 20 | 30>(20);
  const [isPrivateRoom, setIsPrivateRoom] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [openRooms, setOpenRooms] = useState<KittensRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsOffline, setRoomsOffline] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const onlineSectionRef = useRef<HTMLElement>(null);

  const handleSelectMode = (mode: KittensMode) => {
    setSelectedMode(mode);
    onSelectTheme(getDefaultKittensThemeForMode(mode));
  };

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    const res = await listKittensRooms({ authToken });
    setOpenRooms(res.rooms.filter((r) => r.status === 'waiting'));
    setRoomsOffline(res.offline);
    setLoadingRooms(false);
  }, [authToken]);

  useEffect(() => {
    if (activeTab !== 'lobby') return;
    void fetchOpenRooms();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void fetchOpenRooms();
      }
    }, 15_000);
    return () => clearInterval(timer);
  }, [activeTab, fetchOpenRooms]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    onJoinOnlineRoom(clean, selectedAvatar);
  };

  const launchSoloWithMode = (mode: KittensMode) => {
    const theme =
      mode === selectedMode
        ? selectedTheme
        : getDefaultKittensThemeForMode(mode);
    onLaunchSolo({
      mode,
      playerCount,
      aiDifficulty,
      tableTheme: theme,
      avatarId: selectedAvatar,
      turnTimeoutSec,
    });
  };

  const jumpToOnline = () => {
    if (activeTab !== 'lobby') {
      onTabChange('lobby');
      setTimeout(() => {
        onlineSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
      return;
    }
    onlineSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const modeSpec = KITTENS_MODES[selectedMode];
  const avatarSpec = KITTENS_AVATARS[selectedAvatar] ?? KITTENS_AVATARS.bomber;
  const themeSpec =
    KITTENS_TABLE_THEMES[selectedTheme] ?? KITTENS_TABLE_THEMES.cat_cafe;

  return (
    <div className="space-y-6">
      {/* Studio-HD Hero Banner with strong scrim for crisp legibility */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-orange-500/45 bg-slate-950 text-white shadow-2xl">
        <div className="absolute inset-0">
          <img
            src={KITTENS_POSTER_URL}
            alt={t('minigame.kittens.title', 'Mèo Nổ Đại Chiến HD')}
            width={1280}
            height={720}
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/75 to-slate-950/30" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-100 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.kittens.heroTag', 'EXPLODING KITTENS STUDIO-HD')}
              </span>
              <span className="rounded-full border border-orange-300/50 bg-orange-500/25 px-3 py-1 text-xs font-bold text-orange-100 backdrop-blur-sm">
                {t(
                  'minigame.kittens.subtitle',
                  'Classic 56 · Imploding Tự Hủy · Chaos Hỗn Chiến',
                )}
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow sm:text-4xl lg:text-5xl">
              Mèo Nổ{' '}
              <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-red-300 bg-clip-text text-transparent">
                Đại Chiến HD
              </span>
            </h1>

            <p className="max-w-xl text-sm font-medium leading-relaxed text-orange-50/95 drop-shadow-sm sm:text-base">
              {t(
                'minigame.kittens.heroDesc',
                'Đấu trí sinh tồn kịch tính với 3 chế độ đỉnh cao: Classic Bản Gốc 56 lá, Imploding Mèo Tự Hủy ngửa bài không thể gỡ và Chaos Pro (Mèo Cầm Bom Streaking, Bom Nguyên Tử Catomic, Bịt Mắt & Chôn Bài).',
              )}
            </p>
          </div>

          <div className="flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-white/25 bg-slate-950/75 p-4 backdrop-blur-md lg:w-[360px]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                <Bomb className="h-4 w-4" aria-hidden="true" />
                {modeSpec.nameVi} · {avatarSpec.nameVi}
              </span>
              <span className="font-mono rounded-full bg-orange-500/30 px-2 py-0.5 text-[11px] font-bold text-orange-100">
                {playerCount}P
              </span>
            </div>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => launchSoloWithMode(selectedMode)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-400 px-4 text-sm font-black text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'kittens_solo'
                ? 'Đang trộn bộ bài bom...'
                : `${t('minigame.kittens.lobby.launchSoloBtn', 'Bắt Đầu Đấu Bot Ngay')} (${modeSpec.nameVi})`}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => launchSoloWithMode('chaos')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-400/55 bg-red-600/35 px-3 text-xs font-extrabold text-white transition hover:bg-red-600/50 disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.kittens.quickPlayChaos', 'Chơi Chaos Pro')}
              </button>
              <button
                type="button"
                onClick={jumpToOnline}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 text-xs font-extrabold text-white transition hover:bg-white/25"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.kittens.quickPlayOnline', 'Vào Phòng Online')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Sub-Tabs */}
      <nav
        aria-label="Khu vực Mèo Nổ Đại Chiến HD"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-2"
      >
        {(
          [
            {
              id: 'lobby',
              label: t('minigame.kittens.tabs.lobby', 'Sảnh Mèo Nổ HD'),
              icon: Gamepad2,
            },
            {
              id: 'leaderboard',
              label: t('minigame.kittens.tabs.leaderboard', 'Bảng Xếp Hạng'),
              icon: Award,
            },
            {
              id: 'rules',
              label: t('minigame.kittens.tabs.rules', 'Cẩm Nang Mèo Nổ'),
              icon: BookOpen,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'inline-flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:min-h-[44px] sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm',
                active
                  ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === 'lobby' ? (
        <div className="space-y-6">
          <KittensHubCustomizeSection
            selectedMode={selectedMode}
            selectedAvatar={selectedAvatar}
            selectedTheme={selectedTheme}
            onSelectMode={handleSelectMode}
            onSelectAvatar={onSelectAvatar}
            onSelectTheme={onSelectTheme}
          />

          {/* Bottom 2-Column Match Launch Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Solo vs Bot AI */}
            <section className="flex flex-col justify-between rounded-3xl border-2 border-orange-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-600 to-red-600 text-white shadow-sm">
                    <Bot className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                      {t(
                        'minigame.kittens.lobby.soloHeading',
                        'Đấu Nhanh Solo vs Bot AI',
                      )}
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {t(
                        'minigame.kittens.lobby.soloDesc',
                        'Vào bàn ngay lập tức cùng 1-4 Bot AI chiến thuật (tự tính tỷ lệ bom, chặn NOPE & gài Defuse).',
                      )}
                    </p>
                  </div>
                </div>

                {/* Players 2/3/4/5 */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    {t(
                      'minigame.kittens.lobby.playerCountLabel',
                      'Số người chơi',
                    )}
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {([2, 3, 4, 5] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        aria-pressed={playerCount === cnt}
                        onClick={() => setPlayerCount(cnt)}
                        className={cn(
                          'min-h-[44px] rounded-xl border px-2 text-xs font-extrabold transition',
                          playerCount === cnt
                            ? 'border-orange-600 bg-orange-600 text-white shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-orange-500/50',
                        )}
                      >
                        {cnt} người
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI Difficulty + Turn Timer */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      {t(
                        'minigame.kittens.lobby.difficultyLabel',
                        'Độ khó Bot AI',
                      )}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'easy', label: 'Dễ' },
                          { id: 'medium', label: 'Vừa' },
                          { id: 'hard', label: 'Khó' },
                        ] as const
                      ).map((diff) => (
                        <button
                          key={diff.id}
                          type="button"
                          aria-pressed={aiDifficulty === diff.id}
                          onClick={() => setAiDifficulty(diff.id)}
                          className={cn(
                            'min-h-[44px] rounded-xl border px-1.5 text-xs font-extrabold transition',
                            aiDifficulty === diff.id
                              ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-200'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
                          )}
                        >
                          {diff.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(
                        'minigame.kittens.lobby.turnTimerLabel',
                        'Thời gian mỗi lượt',
                      )}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([15, 20, 30] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          aria-pressed={turnTimeoutSec === sec}
                          onClick={() => setTurnTimeoutSec(sec)}
                          className={cn(
                            'font-mono min-h-[44px] rounded-xl border px-1.5 text-xs font-extrabold transition',
                            turnTimeoutSec === sec
                              ? 'border-amber-500 bg-amber-500/20 text-[var(--ink-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
                          )}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live summary pill */}
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-orange-500/25 bg-orange-500/10 px-3.5 py-2.5 text-xs text-[var(--ink-primary)]">
                  <Flame
                    className="h-4 w-4 shrink-0 text-orange-500"
                    aria-hidden="true"
                  />
                  <span>
                    Bàn <strong>{modeSpec.nameVi}</strong> ·{' '}
                    <strong>{playerCount} người</strong> · Mặt bàn{' '}
                    <strong>{themeSpec.nameVi}</strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => launchSoloWithMode(selectedMode)}
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-600 via-red-600 to-amber-500 px-6 text-base font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Play className="h-5 w-5" aria-hidden="true" />
                {busyAction === 'kittens_solo'
                  ? 'Đang trộn bộ bài bom...'
                  : t(
                      'minigame.kittens.lobby.launchSoloBtn',
                      'Bắt Đầu Đấu Bot Ngay',
                    )}
              </button>
            </section>

            {/* Online Rooms Panel */}
            <section
              ref={onlineSectionRef}
              className="flex flex-col justify-between rounded-3xl border-2 border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-sm">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                      {t(
                        'minigame.kittens.lobby.onlineHeading',
                        'Phòng Đấu Online (2-5 Người)',
                      )}
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {t(
                        'minigame.kittens.lobby.onlineDesc',
                        'Tạo phòng mời bạn bè qua mã mời hoặc tham gia các bàn đang mở, tự động điền Bot nếu thiếu ghế.',
                      )}
                    </p>
                  </div>
                </div>

                {/* Join by Room Code */}
                <form
                  onSubmit={handleJoinSubmit}
                  className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5"
                >
                  <label
                    htmlFor="kittens-join-code-input"
                    className="block text-xs font-extrabold text-amber-900 dark:text-amber-200"
                  >
                    {t(
                      'minigame.kittens.lobby.joinByCodeLabel',
                      'Vào bằng mã phòng',
                    )}
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="kittens-join-code-input"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase())
                      }
                      placeholder={t(
                        'minigame.kittens.lobby.joinByCodePlaceholder',
                        'Nhập mã phòng (VD: EK4821)',
                      )}
                      className="font-mono min-h-[44px] min-w-0 flex-1 rounded-xl border border-amber-500/45 bg-[var(--surface-card)] px-3.5 text-sm font-extrabold uppercase tracking-widest text-[var(--ink-primary)] placeholder:font-normal placeholder:tracking-normal focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!joinCode.trim() || busyAction !== null}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      {busyAction === 'kittens_join'
                        ? 'Đang vào...'
                        : t('minigame.kittens.lobby.joinRoomBtn', 'Vào Phòng')}
                    </button>
                  </div>
                </form>

                {/* Create Online Room */}
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      {t(
                        'minigame.kittens.lobby.createRoomBtn',
                        'Tạo Phòng Online',
                      )}
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPrivateRoom(false)}
                        className={cn(
                          'inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-xs font-bold transition',
                          !isPrivateRoom
                            ? 'bg-orange-600 text-white'
                            : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                        )}
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        Công khai
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPrivateRoom(true)}
                        className={cn(
                          'inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-xs font-bold transition',
                          isPrivateRoom
                            ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-950'
                            : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                        )}
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Riêng tư
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    Chế độ:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {modeSpec.nameVi}
                    </strong>{' '}
                    · {playerCount} ghế · Mặt bàn:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {themeSpec.nameVi}
                    </strong>
                  </p>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      onCreateOnlineRoom({
                        mode: selectedMode,
                        maxPlayers: playerCount,
                        tableTheme: selectedTheme,
                        avatarId: selectedAvatar,
                        aiDifficulty,
                        turnTimeoutSec,
                        isPrivate: isPrivateRoom,
                      })
                    }
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {busyAction === 'kittens_create'
                      ? 'Đang tạo phòng...'
                      : t(
                          'minigame.kittens.lobby.createRoomBtn',
                          'Tạo Phòng Online',
                        )}
                  </button>
                </div>

                {/* Live Open Rooms List */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                      {t(
                        'minigame.kittens.lobby.openRoomsTitle',
                        'Danh Sách Phòng Đang Mở',
                      )}{' '}
                      ({openRooms.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => void fetchOpenRooms()}
                      disabled={loadingRooms}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      <RefreshCw
                        className={cn(
                          'h-3.5 w-3.5',
                          loadingRooms && 'animate-spin',
                        )}
                        aria-hidden="true"
                      />
                      {t('minigame.kittens.lobby.refreshRoomsBtn', 'Làm mới')}
                    </button>
                  </div>

                  {openRooms.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--ink-secondary)]">
                      {roomsOffline
                        ? t(
                            'minigame.kittens.lobby.offlineFallbackNote',
                            'Máy chủ Online tạm bận; chế độ Solo AI ngoại tuyến luôn sẵn sàng 100%!',
                          )
                        : t(
                            'minigame.kittens.lobby.noOpenRooms',
                            'Chưa có phòng công khai nào. Hãy tạo bàn đầu tiên!',
                          )}
                    </div>
                  ) : (
                    <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                      {openRooms.map((room) => {
                        const rMode =
                          KITTENS_MODES[room.mode] ?? KITTENS_MODES.classic;
                        const isFull = room.playerCount >= room.maxPlayers;
                        return (
                          <div
                            key={room.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-black text-amber-700 dark:text-amber-300">
                                  {room.roomCode}
                                </span>
                                <span className="truncate font-bold text-[var(--ink-primary)]">
                                  {room.hostName}
                                </span>
                                <span
                                  className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                                  style={{ backgroundColor: rMode.accentColor }}
                                >
                                  {rMode.nameVi}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                                {room.playerCount}/{room.maxPlayers} ghế ·{' '}
                                {room.turnTimeoutSec}s/lượt
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyCode(room.roomCode)
                                }
                                aria-label={`Sao chép mã phòng ${room.roomCode}`}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                              >
                                {copiedCode === room.roomCode ? (
                                  <Check
                                    className="h-4 w-4 text-emerald-600"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Copy
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={busyAction !== null || isFull}
                                onClick={() =>
                                  onJoinOnlineRoom(
                                    room.roomCode,
                                    selectedAvatar,
                                  )
                                }
                                className="inline-flex min-h-[44px] items-center rounded-xl bg-orange-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-orange-500 disabled:opacity-45"
                              >
                                {isFull
                                  ? 'Đã đầy'
                                  : t(
                                      'minigame.kittens.lobby.joinRoomBtn',
                                      'Vào Phòng',
                                    )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : activeTab === 'leaderboard' ? (
        <KittensLeaderboardPanel
          authToken={authToken}
          isAuthenticated={isAuthenticated}
          username={username}
          guestProfile={guestProfile}
          refreshTrigger={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : (
        <RulesEncyclopedia game="kittens" />
      )}
    </div>
  );
}
