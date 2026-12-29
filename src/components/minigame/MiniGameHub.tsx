'use client';

import { Link } from '@tanstack/react-router';
import {
  Award,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Gamepad2,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { listMonopolyRooms } from '@/lib/minigame/monopoly/api';
import {
  DEFAULT_GAME_RULES,
  TOKEN_SPECS,
} from '@/lib/minigame/monopoly/boardData';
import { getRuleMode } from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  BotDifficulty,
  GameMode,
  GameRulesConfig,
  GuestProfile,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { LeaderboardPanel } from '@/components/minigame/LeaderboardPanel';
import { TokenAvatar } from '@/components/minigame/monopoly/board/TokenAvatar';
import {
  getDifficultyLabelVi,
  getModeLabelVi,
} from '@/components/minigame/monopoly/monopolyUiHelpers';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';

export type HubTab = 'lobby' | 'leaderboard' | 'rules';

export interface SoloBotLaunchConfig {
  botCount: 1 | 2 | 3;
  botDifficulty: BotDifficulty;
  tokenId: TokenId;
  rules: GameRulesConfig;
}

export interface OnlineRoomCreateConfig {
  name: string;
  mode: Extract<GameMode, 'online_pvp' | 'online_mixed'>;
  maxPlayers: 2 | 3 | 4;
  isPrivate: boolean;
  botDifficulty: BotDifficulty;
  tokenId: TokenId;
  rules: GameRulesConfig;
}

export interface MiniGameHubProps {
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  hasClaimableGuest: boolean;
  claimingGuest: boolean;
  claimNotice: string | null;
  busyAction: string | null;
  errorMessage: string | null;
  leaderboardRefreshKey: number;
  onClaimGuest: () => void;
  onRenameGuest: (newName: string) => Promise<void>;
  onStartSoloBot: (config: SoloBotLaunchConfig) => void;
  onCreateOnlineRoom: (config: OnlineRoomCreateConfig) => void;
  onJoinOnlineRoom: (code: string, tokenId: TokenId) => void;
}

export function MiniGameHub({
  activeTab,
  onTabChange,
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  hasClaimableGuest,
  claimingGuest,
  claimNotice,
  busyAction,
  errorMessage,
  leaderboardRefreshKey,
  onClaimGuest,
  onRenameGuest,
  onStartSoloBot,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
}: MiniGameHubProps) {
  // Solo AI state
  const [botCount, setBotCount] = useState<1 | 2 | 3>(3);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');
  const [selectedToken, setSelectedToken] = useState<TokenId>('nonla');
  const [showHouseRules, setShowHouseRules] = useState(false);
  const [rules, setRules] = useState<GameRulesConfig>({
    ...DEFAULT_GAME_RULES,
  });

  // Online room state
  const [roomName, setRoomName] = useState('');
  const [onlineMode, setOnlineMode] = useState<'online_pvp' | 'online_mixed'>(
    'online_pvp',
  );
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(4);
  const [isPrivateRoom, setIsPrivateRoom] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [openRooms, setOpenRooms] = useState<RoomSnapshot[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsOffline, setRoomsOffline] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Guest rename inline editor
  const [editingGuestName, setEditingGuestName] = useState(false);
  const [guestNameDraft, setGuestNameDraft] = useState('');
  const [savingGuestName, setSavingGuestName] = useState(false);

  const ruleMode = getRuleMode(rules);
  const isOfficialRule = ruleMode === 'official';

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    const res = await listMonopolyRooms({ authToken });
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

  const beginEditGuestName = () => {
    setGuestNameDraft(guestProfile?.displayName ?? '');
    setEditingGuestName(true);
  };

  const handleSaveGuestName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestNameDraft.trim();
    if (!trimmed) return;
    setSavingGuestName(true);
    await onRenameGuest(trimmed);
    setSavingGuestName(false);
    setEditingGuestName(false);
  };

  const handleCopyRoomCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleJoinByCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    onJoinOnlineRoom(clean, selectedToken);
  };

  return (
    <div className="space-y-6">
      {/* Flagship Collector Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-amber-500/40 bg-emerald-950 text-white shadow-2xl">
        <div className="absolute inset-0">
          <img
            src="/minigames/monopoly/hero-banner.webp"
            alt="Ai Là Tỷ Phú? - Cờ Tỷ Phú Việt Nam"
            width={1400}
            height={480}
            className="h-full w-full object-cover opacity-85"
          />
          <div className="from-[#06241b]/88 via-[#06241b]/42 to-[#06241b]/18 absolute inset-0 bg-gradient-to-r" />
        </div>

        <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                CODE & CAFE COLLECTOR EDITION
              </span>
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200">
                40 Ô Danh Thắng · Luật Chuẩn 100%
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
              Ai Là Tỷ Phú?{' '}
              <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                - Cờ Tỷ Phú Việt Nam
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
              Chinh phục 40 địa danh trải dài Bắc Trung Nam từ Chợ Nổi Cái Răng
              tới Landmark 81. Đấu trí cùng Bot AI thông minh hoặc lập phòng
              Online cùng bạn bè và leo Bảng Vàng ELO.
            </p>
          </div>

          {/* Live Player Profile Pill */}
          <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-slate-950/75 p-4 backdrop-blur-md lg:w-[360px]">
            {isAuthenticated ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-200">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Thành viên đã xác thực
                  </span>
                  <span className="text-[11px] text-emerald-200/80">
                    Lưu ELO vĩnh viễn
                  </span>
                </div>
                <p className="truncate text-lg font-extrabold text-white">
                  {username || 'Thành viên Code & Cafe'}
                </p>
                {hasClaimableGuest ? (
                  <button
                    type="button"
                    disabled={claimingGuest}
                    onClick={onClaimGuest}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-50"
                  >
                    <Award className="h-4 w-4" aria-hidden="true" />
                    {claimingGuest
                      ? 'Đang gộp thành tích Khách...'
                      : 'Gộp thành tích Khách vào tài khoản'}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-200">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    Khách chơi ngay
                  </span>
                  <Link
                    to="/login"
                    search={{ redirect: '/mini-game' }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 underline-offset-2 hover:underline"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Đăng nhập
                  </Link>
                </div>

                {editingGuestName ? (
                  <form
                    onSubmit={(e) => void handleSaveGuestName(e)}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      maxLength={32}
                      value={guestNameDraft}
                      onChange={(e) => setGuestNameDraft(e.target.value)}
                      placeholder="Nhập tên hiển thị..."
                      aria-label="Tên hiển thị Khách"
                      className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-amber-400/50 bg-slate-900 px-3 text-sm font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={savingGuestName}
                      aria-label="Lưu tên Khách"
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white transition hover:bg-emerald-400"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGuestName(false)}
                      aria-label="Hủy đổi tên"
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-extrabold text-white">
                        {guestProfile?.displayName ?? 'Khách Tỷ Phú'}
                      </p>
                      <p className="text-[11px] text-emerald-200/80">
                        ELO {guestProfile?.stats?.elo ?? 1200} · Đấu ngay & lên
                        Bảng Xếp Hạng
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={beginEditGuestName}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Đổi tên
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Claim notice or Error banner */}
      {claimNotice ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/45 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{claimNotice}</span>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-800 dark:text-rose-200"
        >
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {/* Navigation Sub-Tabs */}
      <nav
        aria-label="Khu vực Mini Game"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-2"
      >
        {(
          [
            { id: 'lobby', label: 'Sảnh Chơi', icon: Gamepad2 },
            { id: 'leaderboard', label: 'Bảng Xếp Hạng', icon: Award },
            { id: 'rules', label: 'Luật Chuẩn 40 Ô', icon: BookOpen },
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
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Tab Content */}
      {activeTab === 'lobby' ? (
        <div className="space-y-6">
          {/* Shared Collectible Token Selector Bar */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Chọn Linh Vật Sưu Tầm Của Bạn
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Áp dụng ngay cho cả chế độ Bot AI và Phòng Online
                </p>
              </div>
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                Đang chọn:{' '}
                {TOKEN_SPECS.find((t) => t.id === selectedToken)?.nameVi}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {TOKEN_SPECS.map((token) => {
                const active = selectedToken === token.id;
                return (
                  <button
                    key={token.id}
                    type="button"
                    onClick={() => setSelectedToken(token.id)}
                    className={cn(
                      'flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 text-center transition',
                      active
                        ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/35'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-emerald-500/45',
                    )}
                  >
                    <TokenAvatar
                      tokenId={token.id}
                      playerColor={token.accentColor}
                      size={40}
                      label={token.nameVi}
                    />
                    <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                      {token.nameVi}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Two Crisp Play Modes Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Mode 1: Solo vs Bot AI */}
            <section className="flex flex-col justify-between rounded-3xl border-2 border-emerald-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                      <Bot className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                        Chơi Ngay với Bot AI
                      </h2>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Vào bàn ngay lập tức (2-4 người), hỗ trợ đồng bộ Bảng
                        Xếp Hạng & chơi ngoại tuyến
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bot Count Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Số Đối Thủ Bot AI
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setBotCount(cnt)}
                        className={cn(
                          'min-h-[48px] rounded-xl border px-3 text-center text-xs font-extrabold transition',
                          botCount === cnt
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-emerald-500/50',
                        )}
                      >
                        {cnt} Bot ({cnt + 1} người)
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bot Difficulty Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Độ Khó Bot AI
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'easy', label: 'Dễ', mult: 'Điểm x0.85' },
                        {
                          id: 'medium',
                          label: 'Trung Bình',
                          mult: 'Điểm x1.00',
                        },
                        { id: 'hard', label: 'Khó', mult: 'Điểm x1.15' },
                      ] as const
                    ).map((diff) => (
                      <button
                        key={diff.id}
                        type="button"
                        onClick={() => setBotDifficulty(diff.id)}
                        className={cn(
                          'flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-2 text-center transition',
                          botDifficulty === diff.id
                            ? 'border-amber-500 bg-amber-500/15 text-[var(--ink-primary)] ring-2 ring-amber-500/30'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-amber-500/40',
                        )}
                      >
                        <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {diff.label}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {diff.mult}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Expandable House Rules Accordion */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5">
                  <button
                    type="button"
                    onClick={() => setShowHouseRules((prev) => !prev)}
                    aria-expanded={showHouseRules}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                        Tùy chọn Luật Nhà
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-extrabold',
                          isOfficialRule
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/20 text-amber-800 dark:text-amber-200',
                        )}
                      >
                        {isOfficialRule
                          ? 'Chuẩn Xếp Hạng 100%'
                          : 'Giao Hữu (Điểm x0.80)'}
                      </span>
                    </div>
                    {showHouseRules ? (
                      <ChevronUp
                        className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {showHouseRules ? (
                    <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl bg-[var(--surface-card)] px-3 py-2">
                        <div>
                          <p className="font-bold text-[var(--ink-primary)]">
                            Quỹ Đỗ Xe Miễn Phí
                          </p>
                          <p className="text-[11px] text-[var(--ink-secondary)]">
                            Tiền thuế & phạt dồn vào ô 20 cho người dừng trúng
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={rules.freeParkingPot}
                          onChange={(e) =>
                            setRules((prev) => ({
                              ...prev,
                              freeParkingPot: e.target.checked,
                            }))
                          }
                          className="h-5 w-5 accent-emerald-600"
                        />
                      </label>

                      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl bg-[var(--surface-card)] px-3 py-2">
                        <div>
                          <p className="font-bold text-[var(--ink-primary)]">
                            Dừng Đúng Bắt Đầu x2 (4.000K)
                          </p>
                          <p className="text-[11px] text-[var(--ink-secondary)]">
                            Thưởng gấp đôi lương khi dừng chính xác ô 00
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={rules.doubleGoSalary}
                          onChange={(e) =>
                            setRules((prev) => ({
                              ...prev,
                              doubleGoSalary: e.target.checked,
                            }))
                          }
                          className="h-5 w-5 accent-emerald-600"
                        />
                      </label>

                      <div className="space-y-1.5">
                        <p className="font-bold text-[var(--ink-primary)]">
                          Giới hạn lượt đấu
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          {([0, 60, 100] as const).map((limit) => (
                            <button
                              key={limit}
                              type="button"
                              onClick={() =>
                                setRules((prev) => ({
                                  ...prev,
                                  turnLimit: limit,
                                }))
                              }
                              className={cn(
                                'min-h-[40px] rounded-lg border text-xs font-bold transition',
                                rules.turnLimit === limit
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                              )}
                            >
                              {limit === 0 ? 'Không giới hạn' : `${limit} lượt`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Compact Match Rules Highlights Strip */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs">
                  <div className="rounded-xl bg-[var(--surface-card)] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      Vốn Khởi Đầu
                    </p>
                    <p className="font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                      15.000K · Lương +2.000K
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-card)] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      Kho Ngân Hàng
                    </p>
                    <p className="font-extrabold text-[var(--ink-primary)]">
                      32 Nhà · 12 Khách Sạn
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-card)] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      Cơ Chế Chuẩn
                    </p>
                    <p className="font-bold text-[var(--ink-primary)]">
                      Đấu Giá · Xây Đều · 10% Thế Chấp
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-card)] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      Xếp Hạng & AI
                    </p>
                    <p className="font-bold text-amber-700 dark:text-amber-300">
                      Đồng bộ ELO & Chơi ngoại tuyến
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  onStartSoloBot({
                    botCount,
                    botDifficulty,
                    tokenId: selectedToken,
                    rules,
                  })
                }
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-600 px-6 text-base font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Play className="h-5 w-5" aria-hidden="true" />
                {busyAction === 'solo'
                  ? 'Đang mở bàn cờ...'
                  : 'Bắt Đầu Đấu Với Bot AI'}
              </button>
            </section>

            {/* Mode 2: Online Multiplayer Rooms */}
            <section className="flex flex-col justify-between rounded-3xl border-2 border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6">
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-sm">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                      Phòng Online (Bạn Bè & Khách)
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Tạo phòng mã 6 ký tự, mời bạn bè qua link hoặc tham gia
                      phòng chờ công khai
                    </p>
                  </div>
                </div>

                {/* Join by Room Code */}
                <form
                  onSubmit={handleJoinByCodeSubmit}
                  className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5"
                >
                  <label
                    htmlFor="join-room-code-input"
                    className="block text-xs font-extrabold text-amber-900 dark:text-amber-200"
                  >
                    Vào Phòng Bằng Mã 6 Ký Tự
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="join-room-code-input"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase())
                      }
                      placeholder="VD: VN8824"
                      className="font-mono min-h-[44px] min-w-0 flex-1 rounded-xl border border-amber-500/45 bg-[var(--surface-card)] px-3.5 text-sm font-extrabold uppercase tracking-widest text-[var(--ink-primary)] placeholder:font-normal placeholder:tracking-normal focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!joinCode.trim() || busyAction !== null}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      {busyAction === 'join' ? 'Đang vào...' : 'Vào Phòng'}
                    </button>
                  </div>
                </form>

                {/* Create New Online Room Controls */}
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      Tạo Phòng Mới
                    </p>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setIsPrivateRoom(false)}
                        className={cn(
                          'inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition',
                          !isPrivateRoom
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                        )}
                      >
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        Công khai
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPrivateRoom(true)}
                        className={cn(
                          'inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition',
                          isPrivateRoom
                            ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-950'
                            : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                        )}
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Riêng tư
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    maxLength={40}
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder={
                      isPrivateRoom
                        ? 'Tên phòng riêng tư (tùy chọn)...'
                        : 'Tên phòng công khai (VD: Kèo Sài Gòn x2)...'
                    }
                    aria-label="Tên phòng Online"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 text-sm text-[var(--ink-primary)] focus:border-emerald-500 focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={onlineMode}
                      onChange={(e) =>
                        setOnlineMode(
                          e.target.value as 'online_pvp' | 'online_mixed',
                        )
                      }
                      aria-label="Chế độ phòng Online"
                      className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-bold text-[var(--ink-primary)]"
                    >
                      <option value="online_pvp">Đấu Online PvP (x1.25)</option>
                      <option value="online_mixed">
                        Online + Bot AI (x1.25)
                      </option>
                    </select>

                    <select
                      value={maxPlayers}
                      onChange={(e) =>
                        setMaxPlayers(Number(e.target.value) as 2 | 3 | 4)
                      }
                      aria-label="Số người chơi tối đa"
                      className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-bold text-[var(--ink-primary)]"
                    >
                      <option value={2}>Tối đa 2 người</option>
                      <option value={3}>Tối đa 3 người</option>
                      <option value={4}>Tối đa 4 người</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      onCreateOnlineRoom({
                        name:
                          roomName.trim() ||
                          (isPrivateRoom
                            ? 'Phòng Riêng Tỷ Phú'
                            : 'Phòng Giao Hữu Việt Nam'),
                        mode: onlineMode,
                        maxPlayers,
                        isPrivate: isPrivateRoom,
                        botDifficulty,
                        tokenId: selectedToken,
                        rules,
                      })
                    }
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {busyAction === 'create'
                      ? 'Đang tạo phòng...'
                      : 'Tạo Phòng Online & Lấy Mã'}
                  </button>
                </div>

                {/* Live Public Waiting Lobbies */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                      Phòng Chờ Công Khai Đang Mở ({openRooms.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => void fetchOpenRooms()}
                      disabled={loadingRooms}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-[11px] font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      <RefreshCw
                        className={cn(
                          'h-3.5 w-3.5',
                          loadingRooms && 'animate-spin',
                        )}
                        aria-hidden="true"
                      />
                      Làm mới
                    </button>
                  </div>

                  {openRooms.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--ink-secondary)]">
                      {roomsOffline
                        ? 'Máy chủ phòng Online tạm thời ngoại tuyến. Bạn có thể chơi chế độ Bot AI ngay!'
                        : 'Hiện chưa có phòng công khai nào đang chờ. Tạo phòng mới ở trên để mời bạn bè nhé!'}
                    </div>
                  ) : (
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {openRooms.map((room) => (
                        <div
                          key={room.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-black text-amber-700 dark:text-amber-300">
                                {room.code}
                              </span>
                              <span className="truncate font-bold text-[var(--ink-primary)]">
                                {room.name}
                              </span>
                              <span
                                className={cn(
                                  'rounded px-1.5 py-0.5 text-[10px] font-bold',
                                  room.ruleMode === 'official'
                                    ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-amber-500/20 text-amber-800 dark:text-amber-200',
                                )}
                              >
                                {room.ruleMode === 'official'
                                  ? 'Luật Chuẩn'
                                  : 'Giao Hữu'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                              {getModeLabelVi(room.mode, room.botDifficulty)} ·{' '}
                              {room.players.length}/{room.maxPlayers} người ·
                              Bot {getDifficultyLabelVi(room.botDifficulty)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleCopyRoomCode(room.code)}
                              aria-label={`Sao chép mã phòng ${room.code}`}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              {copiedCode === room.code ? (
                                <Check
                                  className="h-4 w-4 text-emerald-600"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Copy className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={
                                busyAction !== null ||
                                room.players.length >= room.maxPlayers
                              }
                              onClick={() =>
                                onJoinOnlineRoom(room.code, selectedToken)
                              }
                              className="min-h-[44px] rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-emerald-700 disabled:opacity-45"
                            >
                              Tham Gia
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : activeTab === 'leaderboard' ? (
        <LeaderboardPanel
          authToken={authToken}
          isAuthenticated={isAuthenticated}
          username={username}
          guestProfile={guestProfile}
          refreshTrigger={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : (
        <RulesEncyclopedia />
      )}
    </div>
  );
}
