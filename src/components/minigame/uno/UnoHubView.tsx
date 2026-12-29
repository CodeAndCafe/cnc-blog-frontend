'use client';

import {
  Award,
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
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import { listUnoRooms } from '@/lib/minigame/uno/api';
import {
  getDefaultThemeForMode,
  getDefaultUnoRules,
  UNO_AVATARS,
  UNO_MODES,
  UNO_POSTER_URL,
  UNO_TABLE_THEMES,
} from '@/lib/minigame/uno/decks';
import type {
  UnoAvatarId,
  UnoDifficulty,
  UnoHouseRuleToggleKey,
  UnoMode,
  UnoRoomSummary,
  UnoRulesConfig,
  UnoTableTheme,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

import type { HubTab } from '@/components/minigame/MiniGameHub';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';
import { UnoHubCustomizeSection } from '@/components/minigame/uno/UnoHubCustomizeSection';
import { UnoLeaderboardPanel } from '@/components/minigame/uno/UnoLeaderboardPanel';
import type {
  UnoOnlineCreateRequest,
  UnoSoloLaunchRequest,
} from '@/components/minigame/uno/useUnoSession';

export interface UnoHubViewProps {
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  busyAction: string | null;
  leaderboardRefreshKey: number;
  selectedAvatar: UnoAvatarId;
  selectedTheme: UnoTableTheme;
  onSelectAvatar: (id: UnoAvatarId) => void;
  onSelectTheme: (theme: UnoTableTheme) => void;
  onLaunchSolo: (config: UnoSoloLaunchRequest) => void;
  onCreateOnlineRoom: (config: UnoOnlineCreateRequest) => void;
  onJoinOnlineRoom: (code: string, avatarId: UnoAvatarId) => void;
}

export function UnoHubView({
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
}: UnoHubViewProps) {
  const { t } = useTranslation();

  const [selectedMode, setSelectedMode] = useState<UnoMode>('classic');
  const [partyRules, setPartyRules] = useState<UnoRulesConfig>(() =>
    getDefaultUnoRules('party'),
  );
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [targetScore, setTargetScore] = useState<0 | 200 | 500>(0);
  const [aiDifficulty, setAiDifficulty] = useState<UnoDifficulty>('medium');
  const [turnTimeoutSec, setTurnTimeoutSec] = useState<15 | 20 | 30>(20);
  const [isPrivateRoom, setIsPrivateRoom] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [openRooms, setOpenRooms] = useState<UnoRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsOffline, setRoomsOffline] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const onlineSectionRef = useRef<HTMLElement>(null);

  const handleSelectMode = (mode: UnoMode) => {
    setSelectedMode(mode);
    onSelectTheme(getDefaultThemeForMode(mode));
  };

  const togglePartyRule = (key: UnoHouseRuleToggleKey) => {
    setPartyRules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeRulesOverride =
    selectedMode === 'party' ? partyRules : getDefaultUnoRules(selectedMode);

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    const res = await listUnoRooms({ authToken });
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

  const launchSoloWithMode = (mode: UnoMode) => {
    const theme =
      mode === selectedMode ? selectedTheme : getDefaultThemeForMode(mode);
    onLaunchSolo({
      mode,
      rules: mode === 'party' ? partyRules : getDefaultUnoRules(mode),
      playerCount,
      aiDifficulty,
      tableTheme: theme,
      avatarId: selectedAvatar,
      targetScore,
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

  const modeSpec = UNO_MODES[selectedMode];
  const avatarSpec = UNO_AVATARS[selectedAvatar] ?? UNO_AVATARS.fox;
  const themeSpec = UNO_TABLE_THEMES[selectedTheme] ?? UNO_TABLE_THEMES.emerald;

  return (
    <div className="space-y-6">
      {/* Studio-HD Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-rose-500/45 bg-slate-950 text-white shadow-2xl">
        <div className="absolute inset-0">
          <img
            src={UNO_POSTER_URL}
            alt={t('minigame.uno.title', 'UNO Đại Chiến HD')}
            width={1280}
            height={720}
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/75 to-slate-950/25" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-100 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.uno.heroTag', 'UNO STUDIO-HD ARENA')}
              </span>
              <span className="rounded-full border border-rose-300/50 bg-rose-500/25 px-3 py-1 text-xs font-bold text-rose-100 backdrop-blur-sm">
                {t(
                  'minigame.uno.subtitle',
                  'Classic 108 · Party Luật Nhà · No Mercy 168',
                )}
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow sm:text-4xl lg:text-5xl">
              UNO{' '}
              <span className="bg-gradient-to-r from-amber-300 via-rose-300 to-yellow-200 bg-clip-text text-transparent">
                Đại Chiến HD
              </span>
            </h1>

            <p className="max-w-xl text-sm font-medium leading-relaxed text-rose-50/95 drop-shadow-sm sm:text-base">
              {t(
                'minigame.uno.heroDesc',
                'Đấu bài chiến thuật với 3 chế độ đỉnh cao: Classic chuẩn Mattel 108 lá, Party 7 công tắc Luật Nhà và No Mercy 168 lá (+6/+10, Bỏ Hết Màu, Loại ngay khi >= 25 lá).',
              )}
            </p>
          </div>

          <div className="flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-white/25 bg-slate-950/70 p-4 backdrop-blur-md lg:w-[360px]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                <Flame className="h-4 w-4" aria-hidden="true" />
                {modeSpec.nameVi} · {avatarSpec.nameVi}
              </span>
              <span className="font-mono rounded-full bg-rose-500/30 px-2 py-0.5 text-[11px] font-bold text-rose-100">
                {modeSpec.deckSize} lá
              </span>
            </div>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => launchSoloWithMode(selectedMode)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-400 px-4 text-sm font-black text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'uno_solo'
                ? t('minigame.uno.lobby.launchingSolo', 'Đang chia bài...')
                : `${t('minigame.uno.lobby.startSolo', 'Bắt Đầu Ván Solo')} (${modeSpec.nameVi})`}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => launchSoloWithMode('no_mercy')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-600/35 px-3 text-xs font-extrabold text-white transition hover:bg-rose-600/50 disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.uno.quickPlayNoMercy', 'No Mercy 168')}
              </button>
              <button
                type="button"
                onClick={jumpToOnline}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 text-xs font-extrabold text-white transition hover:bg-white/25"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.uno.quickPlayOnline', 'Phòng Online')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Sub-Tabs */}
      <nav
        aria-label="Khu vực UNO Đại Chiến HD"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-2"
      >
        {(
          [
            {
              id: 'lobby',
              label: t('minigame.uno.tabs.lobby', 'Sảnh UNO HD'),
              icon: Gamepad2,
            },
            {
              id: 'leaderboard',
              label: t('minigame.uno.tabs.leaderboard', 'Bảng Xếp Hạng'),
              icon: Award,
            },
            {
              id: 'rules',
              label: t('minigame.uno.tabs.rules', 'Cẩm Nang UNO'),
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
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-sm'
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
          <UnoHubCustomizeSection
            selectedMode={selectedMode}
            partyRules={partyRules}
            selectedAvatar={selectedAvatar}
            selectedTheme={selectedTheme}
            onSelectMode={handleSelectMode}
            onTogglePartyRule={togglePartyRule}
            onSelectAvatar={onSelectAvatar}
            onSelectTheme={onSelectTheme}
          />

          {/* Bottom 2-Column Match Launch Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Solo vs AI */}
            <section className="flex flex-col justify-between rounded-3xl border-2 border-rose-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 to-amber-500 text-white shadow-sm">
                    <Bot className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                      {t('minigame.uno.lobby.soloTitle', 'Đấu Ngay với Bot AI')}
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {t(
                        'minigame.uno.lobby.soloDesc',
                        'Luyện tay tức thì với Bot AI chiến thuật 3 cấp độ, hỗ trợ chơi mượt ngay cả khi ngoại tuyến.',
                      )}
                    </p>
                  </div>
                </div>

                {/* Players 2/3/4 */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    {t('minigame.uno.lobby.playersCount', 'Số người chơi')}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {([2, 3, 4] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        aria-pressed={playerCount === cnt}
                        onClick={() => setPlayerCount(cnt)}
                        className={cn(
                          'min-h-[44px] rounded-xl border px-2 text-xs font-extrabold transition',
                          playerCount === cnt
                            ? 'border-rose-600 bg-rose-600 text-white shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-rose-500/50',
                        )}
                      >
                        {cnt === 2
                          ? t('minigame.uno.lobby.players2', '2 Người (1v1)')
                          : cnt === 3
                            ? t('minigame.uno.lobby.players3', '3 Người')
                            : t(
                                'minigame.uno.lobby.players4',
                                '4 Người (Đủ Bàn)',
                              )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Score */}
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('minigame.uno.lobby.targetScore', 'Mục tiêu điểm')}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          val: 0,
                          label: t(
                            'minigame.uno.lobby.targetSingle',
                            '1 Ván Nhanh',
                          ),
                        },
                        {
                          val: 200,
                          label: t(
                            'minigame.uno.lobby.target200',
                            'Chạm 200 Điểm',
                          ),
                        },
                        {
                          val: 500,
                          label: t(
                            'minigame.uno.lobby.target500',
                            'Chuẩn 500 Điểm',
                          ),
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        aria-pressed={targetScore === opt.val}
                        onClick={() => setTargetScore(opt.val)}
                        className={cn(
                          'min-h-[44px] rounded-xl border px-2 text-xs font-extrabold transition',
                          targetScore === opt.val
                            ? 'border-amber-500 bg-amber-500/20 text-[var(--ink-primary)] ring-1 ring-amber-500/40'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-amber-500/45',
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI Difficulty + Turn Timer */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      {t('minigame.uno.lobby.aiDifficulty', 'Độ khó Bot AI')}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          {
                            id: 'easy',
                            label: t('minigame.uno.lobby.easy', 'Dễ'),
                          },
                          {
                            id: 'medium',
                            label: t('minigame.uno.lobby.medium', 'Vừa'),
                          },
                          {
                            id: 'hard',
                            label: t('minigame.uno.lobby.hard', 'Khó'),
                          },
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
                              ? 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-200'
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
                      {t('minigame.uno.lobby.turnTimeout', 'Mỗi lượt')}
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
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => launchSoloWithMode(selectedMode)}
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 px-6 text-base font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Play className="h-5 w-5" aria-hidden="true" />
                {busyAction === 'uno_solo'
                  ? t('minigame.uno.lobby.launchingSolo', 'Đang chia bài...')
                  : t('minigame.uno.lobby.startSolo', 'Bắt Đầu Ván Solo')}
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
                        'minigame.uno.lobby.onlineTitle',
                        'Phòng Online Bạn Bè & Khách',
                      )}
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {t(
                        'minigame.uno.lobby.onlineDesc',
                        'Tạo bàn chia sẻ mã 6 ký tự, tùy chỉnh luật trong phòng chờ và đấu trực tuyến chống gian lận bài.',
                      )}
                    </p>
                  </div>
                </div>

                {/* Join by Code */}
                <form
                  onSubmit={handleJoinSubmit}
                  className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5"
                >
                  <label
                    htmlFor="uno-join-code-input"
                    className="block text-xs font-extrabold text-amber-900 dark:text-amber-200"
                  >
                    {t(
                      'minigame.uno.lobby.joinByCode',
                      'Vào Phòng Bằng Mã 6 Ký Tự',
                    )}
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="uno-join-code-input"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase())
                      }
                      placeholder={t(
                        'minigame.uno.lobby.joinCodePlaceholder',
                        'VD: UN7788',
                      )}
                      className="font-mono min-h-[44px] min-w-0 flex-1 rounded-xl border border-amber-500/45 bg-[var(--surface-card)] px-3.5 text-sm font-extrabold uppercase tracking-widest text-[var(--ink-primary)] placeholder:font-normal placeholder:tracking-normal focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!joinCode.trim() || busyAction !== null}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      {busyAction === 'uno_join'
                        ? t('minigame.uno.lobby.joiningBtn', 'Đang vào...')
                        : t('minigame.uno.lobby.joinBtn', 'Vào Phòng')}
                    </button>
                  </div>
                </form>

                {/* Create Online Room */}
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      {t(
                        'minigame.uno.lobby.createRoom',
                        'Tạo Phòng UNO Online',
                      )}
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPrivateRoom(false)}
                        className={cn(
                          'inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-xs font-bold transition',
                          !isPrivateRoom
                            ? 'bg-rose-600 text-white'
                            : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                        )}
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('minigame.uno.lobby.publicRoom', 'Công khai')}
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
                        {t('minigame.uno.lobby.privateRoom', 'Riêng tư')}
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
                        rules: activeRulesOverride,
                        maxPlayers: playerCount,
                        tableTheme: selectedTheme,
                        avatarId: selectedAvatar,
                        aiDifficulty,
                        targetScore,
                        turnTimeoutSec,
                        isPrivate: isPrivateRoom,
                      })
                    }
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {busyAction === 'uno_create'
                      ? t(
                          'minigame.uno.lobby.creatingRoom',
                          'Đang tạo phòng...',
                        )
                      : t(
                          'minigame.uno.lobby.createRoom',
                          'Tạo Phòng UNO Online',
                        )}
                  </button>
                </div>

                {/* Open Rooms List */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                      {t('minigame.uno.lobby.openRooms', 'Bàn UNO Đang Mở')} (
                      {openRooms.length})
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
                      {t('minigame.uno.lobby.refreshRooms', 'Làm mới')}
                    </button>
                  </div>

                  {openRooms.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--ink-secondary)]">
                      {roomsOffline
                        ? t(
                            'minigame.uno.lobby.roomsOffline',
                            'Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể chiến ngay chế độ Solo vs Bot AI!',
                          )
                        : t(
                            'minigame.uno.lobby.noOpenRooms',
                            'Chưa có bàn UNO công khai nào. Tạo phòng mới và rủ hội bạn ngay!',
                          )}
                    </div>
                  ) : (
                    <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                      {openRooms.map((room) => {
                        const rMode = UNO_MODES[room.mode] ?? UNO_MODES.classic;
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
                                {room.playerCount}/{room.maxPlayers} người ·{' '}
                                {room.rules.targetScore > 0
                                  ? `Mục tiêu ${room.rules.targetScore}`
                                  : '1 Ván Nhanh'}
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
                                className="inline-flex min-h-[44px] items-center rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-rose-500 disabled:opacity-45"
                              >
                                {isFull
                                  ? t('minigame.uno.lobby.roomFull', 'Đã đầy')
                                  : t(
                                      'minigame.uno.lobby.joinRoomBtn',
                                      'Tham Gia',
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
        <UnoLeaderboardPanel
          authToken={authToken}
          isAuthenticated={isAuthenticated}
          username={username}
          guestProfile={guestProfile}
          refreshTrigger={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : (
        <RulesEncyclopedia game="uno" />
      )}
    </div>
  );
}
