'use client';

import {
  Award,
  BookOpen,
  Bot,
  Check,
  Copy,
  Crosshair,
  Gamepad2,
  Globe,
  KeyRound,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Skull,
  Sparkles,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { listGunnyRooms } from '@/lib/minigame/gunny/api';
import {
  GUNNY_BOSSES,
  GUNNY_MAP_LIST,
  GUNNY_MAPS,
} from '@/lib/minigame/gunny/maps';
import type {
  AvatarId,
  BossId,
  GunnyBotDifficulty,
  GunnyRoomSnapshot,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import {
  GUNNY_AVATARS,
  GUNNY_WEAPONS,
  resolveGunnyAssetUrl,
} from '@/lib/minigame/gunny/weapons';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import {
  GunnyArmorySection,
  GunnyBossRaidSection,
} from '@/components/minigame/gunny/GunnyArmorySection';
import { GunnyLeaderboardPanel } from '@/components/minigame/gunny/GunnyLeaderboardPanel';
import type { HubTab } from '@/components/minigame/MiniGameHub';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';

export interface GunnySoloLaunchConfig {
  mapId: MapId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  teamSize: 1 | 2;
  botDifficulty: GunnyBotDifficulty;
}

export interface GunnyBossLaunchConfig {
  bossId: BossId;
  mapId: MapId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  partyMode: 'solo' | 'coop_bot' | 'online_coop';
  botDifficulty: GunnyBotDifficulty;
}

export interface GunnyOnlineCreateConfig {
  mode: 'online_pvp' | 'boss_raid';
  mapId: MapId;
  bossId?: BossId;
  maxPlayers: 2 | 4;
  isPrivate: boolean;
  botDifficulty: GunnyBotDifficulty;
  weaponId: WeaponId;
  avatarId: AvatarId;
}

export interface GunnyHubViewProps {
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  busyAction: string | null;
  leaderboardRefreshKey: number;
  selectedWeapon: WeaponId;
  selectedAvatar: AvatarId;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectAvatar: (id: AvatarId) => void;
  onLaunchSolo: (config: GunnySoloLaunchConfig) => void;
  onLaunchBoss: (config: GunnyBossLaunchConfig) => void;
  onCreateOnlineRoom: (config: GunnyOnlineCreateConfig) => void;
  onJoinOnlineRoom: (
    code: string,
    weaponId: WeaponId,
    avatarId: AvatarId,
  ) => void;
}

const DIFFICULTY_OPTIONS: ReadonlyArray<{
  id: GunnyBotDifficulty;
  label: string;
  sub: string;
}> = [
  { id: 'easy', label: 'Tập Sự', sub: 'Gió 45%' },
  { id: 'medium', label: 'Xạ Thủ', sub: 'Gió 85%' },
  { id: 'hard', label: 'Cao Thủ', sub: 'Đào hố 100%' },
];

export function GunnyHubView({
  activeTab,
  onTabChange,
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  busyAction,
  leaderboardRefreshKey,
  selectedWeapon,
  selectedAvatar,
  onSelectWeapon,
  onSelectAvatar,
  onLaunchSolo,
  onLaunchBoss,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
}: GunnyHubViewProps) {
  // Solo AI config
  const [teamSize, setTeamSize] = useState<1 | 2>(1);
  const [botDifficulty, setBotDifficulty] =
    useState<GunnyBotDifficulty>('medium');
  const [selectedMap, setSelectedMap] = useState<MapId>('bridge');

  // Boss Raid config
  const [selectedBoss, setSelectedBoss] = useState<BossId>('ant_queen');
  const [bossPartyMode, setBossPartyMode] = useState<
    'solo' | 'coop_bot' | 'online_coop'
  >('coop_bot');

  // Online PvP room config
  const [onlinePreset, setOnlinePreset] = useState<
    'pvp_1v1' | 'pvp_2v2' | 'boss_coop'
  >('pvp_1v1');
  const [isPrivateRoom, setIsPrivateRoom] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [openRooms, setOpenRooms] = useState<GunnyRoomSnapshot[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsOffline, setRoomsOffline] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const onlineSectionRef = useRef<HTMLElement>(null);
  const bossSectionRef = useRef<HTMLElement>(null);

  const weaponSpec = GUNNY_WEAPONS[selectedWeapon] ?? GUNNY_WEAPONS.luudan;
  const avatarSpec = GUNNY_AVATARS[selectedAvatar] ?? GUNNY_AVATARS.knight;
  const bossSpec = GUNNY_BOSSES[selectedBoss] ?? GUNNY_BOSSES.ant_queen;

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    const res = await listGunnyRooms({ authToken });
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
      // Ignore clipboard errors
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    onJoinOnlineRoom(clean, selectedWeapon, selectedAvatar);
  };

  const handleCreateRoomClick = () => {
    if (onlinePreset === 'boss_coop') {
      onCreateOnlineRoom({
        mode: 'boss_raid',
        mapId: bossSpec.mapId,
        bossId: bossSpec.id,
        maxPlayers: 2,
        isPrivate: isPrivateRoom,
        botDifficulty,
        weaponId: selectedWeapon,
        avatarId: selectedAvatar,
      });
      return;
    }
    onCreateOnlineRoom({
      mode: 'online_pvp',
      mapId: selectedMap,
      maxPlayers: onlinePreset === 'pvp_2v2' ? 4 : 2,
      isPrivate: isPrivateRoom,
      botDifficulty,
      weaponId: selectedWeapon,
      avatarId: selectedAvatar,
    });
  };

  const jumpToSection = (ref: React.RefObject<HTMLElement>) => {
    if (activeTab !== 'lobby') {
      onTabChange('lobby');
      setTimeout(() => {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* Vibrant Hero Showcase (crisp directional readability, never heavy dark scrim) */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-sky-500/45 bg-sky-950 text-white shadow-2xl">
        <div className="absolute inset-0">
          <img
            src={resolveGunnyAssetUrl('hero-banner.webp')}
            alt="Gunny II: Huyền Thoại Gà - Bắn Tọa Độ HD"
            width={1280}
            height={540}
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-sky-950/90 via-sky-950/55 to-sky-950/10" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-100 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                GUNNY II HD ARENA
              </span>
              <span className="rounded-full border border-sky-300/50 bg-sky-500/25 px-3 py-1 text-xs font-bold text-sky-100 backdrop-blur-sm">
                8 Vũ Khí · 5 Đấu Trường · 3 Boss Raid
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow sm:text-4xl lg:text-5xl">
              Gunny II:{' '}
              <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-300 bg-clip-text text-transparent">
                Huyền Thoại Gà
              </span>
            </h1>

            <p className="max-w-xl text-sm font-medium leading-relaxed text-sky-50/95 drop-shadow-sm sm:text-base">
              Canh gió chuẩn từng 0.1, chỉnh góc bắn chính xác, tung combo +2 /
              x3 / POW phá địa hình đào hố KO và chinh phục 3 Phó Bản Boss huyền
              thoại.
            </p>
          </div>

          {/* Quick Launch CTA Deck */}
          <div className="flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-white/25 bg-slate-950/65 p-4 backdrop-blur-md lg:w-[350px]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                <Crosshair className="h-4 w-4" aria-hidden="true" />
                {weaponSpec.nameVi} · {avatarSpec.nameVi}
              </span>
              <span className="font-mono rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] font-bold text-sky-100">
                {weaponSpec.minAngle}°-{weaponSpec.maxAngle}°
              </span>
            </div>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                onLaunchSolo({
                  mapId: selectedMap,
                  weaponId: selectedWeapon,
                  avatarId: selectedAvatar,
                  teamSize,
                  botDifficulty,
                })
              }
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 px-4 text-sm font-black text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'gunny_solo'
                ? 'Đang vào chiến trường...'
                : 'Đấu Nhanh Solo vs AI'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => jumpToSection(bossSectionRef)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-300/45 bg-rose-500/25 px-3 text-xs font-extrabold text-white transition hover:bg-rose-500/35"
              >
                <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                Săn Boss PvE
              </button>
              <button
                type="button"
                onClick={() => jumpToSection(onlineSectionRef)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 text-xs font-extrabold text-white transition hover:bg-white/25"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Phòng Online
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Gunny Sub-Tabs */}
      <nav
        aria-label="Khu vực Gunny II"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-2"
      >
        {(
          [
            { id: 'lobby', label: 'Sảnh Gunny II', icon: Gamepad2 },
            { id: 'leaderboard', label: 'Bảng Xếp Hạng', icon: Award },
            { id: 'rules', label: 'Cẩm Nang Gunny II', icon: BookOpen },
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
                  ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      {activeTab === 'lobby' ? (
        <div className="space-y-6">
          <GunnyArmorySection
            selectedWeapon={selectedWeapon}
            selectedAvatar={selectedAvatar}
            onSelectWeapon={onSelectWeapon}
            onSelectAvatar={onSelectAvatar}
          />

          <GunnyBossRaidSection
            sectionRef={bossSectionRef}
            selectedBoss={selectedBoss}
            partyMode={bossPartyMode}
            busyAction={busyAction}
            onSelectBoss={setSelectedBoss}
            onSelectPartyMode={setBossPartyMode}
            onLaunch={() =>
              onLaunchBoss({
                bossId: bossSpec.id,
                mapId: bossSpec.mapId,
                weaponId: selectedWeapon,
                avatarId: selectedAvatar,
                partyMode: bossPartyMode,
                botDifficulty,
              })
            }
          />

          {/* Bottom 2-Column Grid: Mode 1 (Solo vs AI + 5 Maps) & Mode 3 (Online PvP Rooms) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Solo vs AI Panel */}
            <section className="flex flex-col justify-between rounded-3xl border-2 border-sky-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6">
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
                    <Bot className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                      Đấu Solo vs AI
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Bot AI tính gió, bắn cầu vồng qua địa hình và đào hố chuẩn
                      Gunny II
                    </p>
                  </div>
                </div>

                {/* Format 1v1 / 2v2 */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Thể Thức Đội Hình
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { size: 1, label: '1 vs 1 Đấu Đơn' },
                        { size: 2, label: '2 vs 2 Đồng Đội AI' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.size}
                        type="button"
                        aria-pressed={teamSize === opt.size}
                        onClick={() => setTeamSize(opt.size)}
                        className={cn(
                          'min-h-[48px] rounded-xl border px-3 text-xs font-extrabold transition',
                          teamSize === opt.size
                            ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-sky-500/50',
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bot Difficulty */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Độ Khó Bot AI
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {DIFFICULTY_OPTIONS.map((diff) => (
                      <button
                        key={diff.id}
                        type="button"
                        aria-pressed={botDifficulty === diff.id}
                        onClick={() => setBotDifficulty(diff.id)}
                        className={cn(
                          'flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-2 text-center transition',
                          botDifficulty === diff.id
                            ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/40',
                        )}
                      >
                        <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {diff.label}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {diff.sub}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5 Arena Map Selector Cards */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      Chọn 1 Trong 5 Đấu Trường HD
                    </p>
                    <span className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                      {GUNNY_MAPS[selectedMap].nameVi}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {GUNNY_MAP_LIST.map((map) => {
                      const active = selectedMap === map.id;
                      const maxWind = (map.windMaxTenths / 10).toFixed(1);
                      return (
                        <button
                          key={map.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedMap(map.id)}
                          className={cn(
                            'group relative overflow-hidden rounded-2xl border-2 text-left transition',
                            active
                              ? 'border-sky-500 shadow-md ring-2 ring-sky-500/30'
                              : 'border-[var(--border-subtle)] hover:border-sky-500/45',
                          )}
                        >
                          <div className="relative aspect-[16/8] w-full overflow-hidden bg-slate-900">
                            <img
                              src={map.backdropUrl}
                              alt={map.nameVi}
                              width={640}
                              height={320}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                            <span className="absolute right-2 top-2 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 backdrop-blur-sm">
                              {map.difficultyLabel}
                            </span>
                            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-2">
                              <span className="truncate text-xs font-black text-white drop-shadow">
                                {map.nameVi}
                              </span>
                              <span className="font-mono inline-flex shrink-0 items-center gap-0.5 rounded bg-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-100 backdrop-blur-sm">
                                <Wind
                                  className="h-2.5 w-2.5"
                                  aria-hidden="true"
                                />
                                ±{maxWind}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  onLaunchSolo({
                    mapId: selectedMap,
                    weaponId: selectedWeapon,
                    avatarId: selectedAvatar,
                    teamSize,
                    botDifficulty,
                  })
                }
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 px-6 text-base font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Zap className="h-5 w-5" aria-hidden="true" />
                {busyAction === 'gunny_solo'
                  ? 'Đang vào chiến trường...'
                  : 'Xuất Trận Solo vs AI'}
              </button>
            </section>

            {/* Online PvP & Co-op Rooms Panel */}
            <section
              ref={onlineSectionRef}
              className="flex flex-col justify-between rounded-3xl border-2 border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-sm">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                      Phòng Online PvP & Co-op
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Tạo phòng mã 6 ký tự, đổi đội Xanh/Đỏ, đổi vũ khí trong
                      sảnh chờ và bắn trực tuyến
                    </p>
                  </div>
                </div>

                {/* Join by 6-char Code */}
                <form
                  onSubmit={handleJoinSubmit}
                  className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5"
                >
                  <label
                    htmlFor="gunny-join-code-input"
                    className="block text-xs font-extrabold text-amber-900 dark:text-amber-200"
                  >
                    Vào Phòng Gunny Bằng Mã 6 Ký Tự
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="gunny-join-code-input"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase())
                      }
                      placeholder="VD: GN4821"
                      className="font-mono min-h-[44px] min-w-0 flex-1 rounded-xl border border-amber-500/45 bg-[var(--surface-card)] px-3.5 text-sm font-extrabold uppercase tracking-widest text-[var(--ink-primary)] placeholder:font-normal placeholder:tracking-normal focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!joinCode.trim() || busyAction !== null}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      {busyAction === 'gunny_join'
                        ? 'Đang vào...'
                        : 'Vào Phòng'}
                    </button>
                  </div>
                </form>

                {/* Create New Online Room */}
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      Tạo Phòng Gunny Online
                    </p>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setIsPrivateRoom(false)}
                        className={cn(
                          'inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition',
                          !isPrivateRoom
                            ? 'bg-sky-600 text-white'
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
                          'inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition',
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

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(
                      [
                        { id: 'pvp_1v1', label: 'PvP 1v1', sub: 'Tối đa 2P' },
                        { id: 'pvp_2v2', label: 'PvP 2v2', sub: 'Tối đa 4P' },
                        {
                          id: 'boss_coop',
                          label: 'Boss Co-op',
                          sub: bossSpec.nameVi,
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={onlinePreset === opt.id}
                        onClick={() => setOnlinePreset(opt.id)}
                        className={cn(
                          'flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition',
                          onlinePreset === opt.id
                            ? 'border-amber-500 bg-amber-500/20 text-[var(--ink-primary)] ring-1 ring-amber-500/40'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-amber-500/40',
                        )}
                      >
                        <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {opt.label}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {opt.sub}
                        </span>
                      </button>
                    ))}
                  </div>

                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    Bản đồ:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {onlinePreset === 'boss_coop'
                        ? GUNNY_MAPS[bossSpec.mapId].nameVi
                        : GUNNY_MAPS[selectedMap].nameVi}
                    </strong>{' '}
                    · Vũ khí:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {weaponSpec.nameVi}
                    </strong>
                  </p>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleCreateRoomClick}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {busyAction === 'gunny_create'
                      ? 'Đang tạo phòng...'
                      : 'Tạo Phòng Gunny Online & Lấy Mã'}
                  </button>
                </div>

                {/* Active Waiting Rooms */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                      Phòng Chờ Gunny Đang Mở ({openRooms.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => void fetchOpenRooms()}
                      disabled={loadingRooms}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-[11px] font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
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
                        ? 'Máy chủ phòng Online tạm thời ngoại tuyến. Bạn vẫn có thể chiến ngay chế độ Solo vs AI hoặc Phó Bản Boss!'
                        : 'Chưa có phòng Gunny công khai nào đang chờ. Tạo phòng mới ở trên để mời bạn bè nhé!'}
                    </div>
                  ) : (
                    <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                      {openRooms.map((room) => {
                        const roomMap =
                          GUNNY_MAPS[room.mapId] ?? GUNNY_MAPS.bridge;
                        const roomBoss = room.bossId
                          ? GUNNY_BOSSES[room.bossId]
                          : null;
                        const isFull = room.players.length >= room.maxPlayers;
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
                                  {roomBoss
                                    ? `Boss: ${roomBoss.nameVi}`
                                    : roomMap.nameVi}
                                </span>
                                <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                                  {room.mode === 'boss_raid'
                                    ? 'Boss Co-op'
                                    : room.maxPlayers === 4
                                      ? 'PvP 2v2'
                                      : 'PvP 1v1'}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                                {room.players.length}/{room.maxPlayers} xạ thủ ·{' '}
                                {roomMap.nameVi}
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
                                    selectedWeapon,
                                    selectedAvatar,
                                  )
                                }
                                className="min-h-[44px] rounded-xl bg-sky-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-sky-700 disabled:opacity-45"
                              >
                                {isFull ? 'Đã đầy' : 'Tham Gia'}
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
        <GunnyLeaderboardPanel
          authToken={authToken}
          isAuthenticated={isAuthenticated}
          username={username}
          guestProfile={guestProfile}
          refreshTrigger={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : (
        <RulesEncyclopedia game="gunny" />
      )}
    </div>
  );
}
