'use client';

import { Link } from '@tanstack/react-router';
import {
  Award,
  Bomb,
  Box,
  Check,
  Crosshair,
  Edit3,
  Flame,
  Gamepad2,
  Layers,
  LayoutGrid,
  LogIn,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import React, { useState } from 'react';

import type {
  AvatarId,
  BossId,
  GunnyBotDifficulty,
  GunnyMode,
  GunnyRoomSnapshot,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { TOKEN_SPECS } from '@/lib/minigame/monopoly/boardData';
import type { GuestProfile, TokenId } from '@/lib/minigame/monopoly/types';
import {
  type MiniGameHubTab,
  type MiniGameSlug,
  MINIGAME_CATALOG,
} from '@/lib/minigame/registry';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board/TokenAvatar';
import type { MonopolyCameraMode } from '@/components/minigame/monopoly/MonopolyGameShell';

export const CAMERA_MODE_STORAGE_KEY = 'cnc_monopoly_camera_mode';

export const MONOPOLY_BOT_NAMES = [
  'Tỷ Phú Bến Thành',
  'Đại Gia Hoàn Kiếm',
  'Chủ Tịch Đà Nẵng',
] as const;

export interface GunnyLocalLaunchState {
  mode: Extract<GunnyMode, 'solo_pvp' | 'boss_raid'>;
  mapId: MapId;
  bossId?: BossId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  teamSize: 1 | 2;
  botDifficulty: GunnyBotDifficulty;
}

export function isValidCameraMode(
  value: string | null,
): value is MonopolyCameraMode {
  return value === '3d' || value === '2.5d' || value === '2d';
}

export function syncMiniGameUrlSearch(game: MiniGameSlug, tab: MiniGameHubTab) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('game', game);
    if (tab === 'lobby') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  } catch {
    // Ignore history API errors in restricted environments
  }
}

export function buildOfflineMonopolyPlayers(params: {
  isAuthenticated: boolean;
  username?: string;
  userId?: string | null;
  guestProfile: GuestProfile | null;
  tokenId: TokenId;
  botCount: number;
  botDifficulty: 'easy' | 'medium' | 'hard';
}) {
  const displayName = params.isAuthenticated
    ? params.username || 'Thành viên'
    : params.guestProfile?.displayName || 'Khách Tỷ Phú';
  const remaining = TOKEN_SPECS.map((t) => t.id).filter(
    (id) => id !== params.tokenId,
  );
  return [
    {
      id: 'local-human',
      playerType: params.isAuthenticated
        ? ('user' as const)
        : ('guest' as const),
      playerId: params.isAuthenticated
        ? params.userId
        : (params.guestProfile?.id ?? null),
      displayName,
      username: params.isAuthenticated ? params.username : null,
      tokenId: params.tokenId,
    },
    ...Array.from({ length: params.botCount }).map((_, idx) => ({
      id: `bot-${idx + 1}`,
      playerType: 'bot' as const,
      displayName: MONOPOLY_BOT_NAMES[idx % MONOPOLY_BOT_NAMES.length],
      tokenId: remaining[idx % remaining.length],
      botDifficulty: params.botDifficulty,
    })),
  ];
}

export function resolveGunnyMyActor(
  room: GunnyRoomSnapshot | null,
  viewerIdentityId: string | null,
) {
  if (!room) return { actorId: null, player: null };
  const actorId =
    room.myActorId ??
    room.players.find((p) => p.playerId && p.playerId === viewerIdentityId)
      ?.id ??
    room.hostActorId;
  const player = room.players.find((p) => p.id === actorId) ?? null;
  return { actorId, player };
}

export function ArcadeNoticeBanners({
  claimNotice,
  errorMessage,
  onClearError,
}: {
  claimNotice: string | null;
  errorMessage: string | null;
  onClearError: () => void;
}) {
  return (
    <>
      {claimNotice ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/45 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{claimNotice}</span>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-800 dark:text-rose-200"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            aria-label="Đóng thông báo lỗi"
            onClick={onClearError}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-rose-500/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}

export function resolveGunnyTeamSize(
  room: GunnyRoomSnapshot | null,
  local: GunnyLocalLaunchState | null,
): 1 | 2 {
  if (!room) return local?.teamSize ?? 1;
  if (room.mode === 'boss_raid') return room.maxPlayers >= 2 ? 2 : 1;
  return room.maxPlayers >= 4 ? 2 : 1;
}

const CAMERA_LAUNCH_OPTIONS: ReadonlyArray<{
  mode: MonopolyCameraMode;
  label: string;
  badge?: string;
  icon: '3d' | '2.5d' | '2d';
}> = [
  { mode: '3d', label: '3D Thực Tế', badge: 'MỚI', icon: '3d' },
  { mode: '2.5d', label: '2.5D Nghiêng', icon: '2.5d' },
  { mode: '2d', label: '2D Vuông Góc', icon: '2d' },
];

export function MonopolyArenaSkeleton() {
  return (
    <section
      aria-label="Đang tải bàn đấu Ai Là Tỷ Phú?"
      className="space-y-4 pb-24 lg:pb-6"
    >
      <div className="flex min-h-[64px] items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-6 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-6 w-32 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-11 w-11 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
          <div className="h-11 w-28 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="order-2 space-y-2.5 lg:order-1 lg:col-span-3">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-[132px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
            />
          ))}
        </div>
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div className="mx-auto aspect-square w-full max-w-[720px] rounded-3xl border-2 border-amber-500/35 bg-gradient-to-br from-emerald-950/90 via-emerald-900/80 to-slate-950/90 p-4 shadow-xl">
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border border-amber-400/25 bg-slate-950/35 text-center">
              <Sparkles
                className="h-8 w-8 animate-pulse text-amber-300"
                aria-hidden="true"
              />
              <p className="text-sm font-extrabold tracking-wide text-amber-200">
                Đang chuẩn bị bàn cờ Tỷ Phú Việt Nam...
              </p>
              <p className="text-xs text-emerald-200/80">
                Khởi tạo 40 ô danh thắng & bộ xúc xắc 3D
              </p>
            </div>
          </div>
        </div>
        <div className="order-3 space-y-4 lg:col-span-3">
          <div className="h-[224px] animate-pulse rounded-2xl border-2 border-amber-500/25 bg-[var(--surface-card)]" />
          <div className="h-[340px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        </div>
      </div>
    </section>
  );
}

export function GunnyArenaSkeleton() {
  return (
    <section
      aria-label="Đang nạp chiến trường Gunny II HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-sky-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-3xl border-2 border-sky-500/40 bg-gradient-to-br from-sky-950 via-indigo-950 to-slate-950 shadow-xl">
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Crosshair
            className="h-9 w-9 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang nạp chiến trường Gunny II HD...
          </p>
          <p className="text-xs text-sky-200/85">
            Khởi tạo địa hình phá hủy 2 lớp, vật lý gió và kho vũ khí
          </p>
        </div>
      </div>

      <div className="h-[136px] w-full animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
    </section>
  );
}

export function UnoArenaSkeleton() {
  return (
    <section
      aria-label="Đang trải thảm bàn đấu UNO Studio-HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-rose-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-rose-500/40 bg-gradient-to-br from-rose-950 via-slate-950 to-amber-950 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Flame
            className="h-10 w-10 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang trải thảm bàn đấu UNO Studio-HD...
          </p>
          <p className="text-xs text-rose-200/85">
            Khởi tạo bộ bài, nhân vật Chibi và hiệu ứng âm thanh
          </p>
        </div>
      </div>
    </section>
  );
}

export function KittensArenaSkeleton() {
  return (
    <section
      aria-label="Đang mở bàn đấu Mèo Nổ Đại Chiến HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-orange-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-orange-500/40 bg-gradient-to-br from-orange-950 via-slate-950 to-red-950 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Bomb
            className="h-10 w-10 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang mở bàn đấu Mèo Nổ Đại Chiến HD...
          </p>
          <p className="text-xs text-orange-200/85">
            Trộn bộ bài bom, nạp Mèo Chibi HD và hiệu ứng âm thanh
          </p>
        </div>
      </div>
    </section>
  );
}

export interface SharedIdentityBarProps {
  activeGame: MiniGameSlug;
  isAuthenticated: boolean;
  username?: string;
  guestProfile: GuestProfile | null;
  hasClaimableGuest: boolean;
  claimingGuest: boolean;
  onClaimGuest: () => void;
  onRenameGuest: (name: string) => Promise<void>;
}

export function SharedIdentityBar({
  activeGame,
  isAuthenticated,
  username,
  guestProfile,
  hasClaimableGuest,
  claimingGuest,
  onClaimGuest,
  onRenameGuest,
}: SharedIdentityBarProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSaving(true);
    await onRenameGuest(trimmed);
    setSaving(false);
    setEditing(false);
  };

  return (
    <section
      aria-label="Hồ sơ người chơi Mini Game"
      className="flex min-h-[70px] flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
      {isAuthenticated ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Thành viên
          </span>
          <span className="text-sm font-black text-[var(--ink-primary)]">
            {username || 'Thành viên Code & Cafe'}
          </span>
          <span className="text-xs text-[var(--ink-secondary)]">
            · Lưu ELO & Bảng Vàng vĩnh viễn trên Tỷ Phú, Gunny II, UNO HD & Mèo
            Nổ HD
          </span>
        </div>
      ) : (
        <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-200">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              Khách chơi ngay
            </span>
            {editing ? (
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  maxLength={32}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Nhập tên hiển thị..."
                  aria-label="Tên hiển thị Khách"
                  className="min-h-[44px] w-44 rounded-xl border border-amber-500/50 bg-[var(--surface-elevated)] px-3 text-sm font-semibold text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-amber-400 sm:w-56"
                />
                <button
                  type="submit"
                  disabled={saving}
                  aria-label="Lưu tên Khách"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-500"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  aria-label="Hủy đổi tên"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <>
                <span className="max-w-[200px] truncate text-sm font-black leading-5 text-[var(--ink-primary)] sm:max-w-[240px]">
                  {guestProfile?.displayName ?? 'Khách Tỷ Phú'}
                </span>
                <span className="hidden text-xs leading-5 text-[var(--ink-secondary)] md:inline">
                  · Dùng chung mã Khách cho Tỷ Phú, Gunny II, UNO HD & Mèo Nổ HD
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!editing ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(guestProfile?.displayName ?? '');
                  setEditing(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-amber-500/50"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Đổi tên
              </button>
            ) : null}
            <Link
              to="/login"
              search={{ redirect: `/mini-game?game=${activeGame}` }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Đăng nhập lưu hạng
            </Link>
          </div>
        </div>
      )}

      {isAuthenticated && hasClaimableGuest ? (
        <button
          type="button"
          disabled={claimingGuest}
          onClick={onClaimGuest}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-50"
        >
          <Award className="h-4 w-4" aria-hidden="true" />
          {claimingGuest
            ? 'Đang gộp thành tích Khách...'
            : 'Gộp thành tích Khách (Tỷ Phú, Gunny, UNO & Mèo Nổ)'}
        </button>
      ) : null}
    </section>
  );
}

export function ArcadeGameSwitcher({
  activeGame,
  onSwitchGame,
}: {
  activeGame: MiniGameSlug;
  onSwitchGame: (slug: MiniGameSlug) => void;
}) {
  return (
    <section
      aria-label="Chọn trò chơi Mini Game"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
    >
      {MINIGAME_CATALOG.map((entry) => {
        const active = activeGame === entry.slug;
        const accentActiveCls =
          entry.accentTone === 'sky'
            ? 'border-sky-500 shadow-lg shadow-sky-500/15 ring-2 ring-sky-500/30'
            : entry.accentTone === 'rose'
              ? 'border-rose-500 shadow-lg shadow-rose-500/15 ring-2 ring-rose-500/30'
              : entry.accentTone === 'orange'
                ? 'border-orange-500 shadow-lg shadow-orange-500/15 ring-2 ring-orange-500/30'
                : 'border-emerald-500 shadow-lg shadow-emerald-500/15 ring-2 ring-emerald-500/30';
        const badgeCls =
          entry.accentTone === 'sky'
            ? 'bg-sky-600/90 text-white'
            : entry.accentTone === 'rose'
              ? 'bg-rose-600/90 text-white'
              : entry.accentTone === 'orange'
                ? 'bg-orange-600/90 text-white'
                : 'bg-emerald-600/90 text-white';
        const pillCls =
          entry.accentTone === 'sky'
            ? 'bg-sky-600 text-white'
            : entry.accentTone === 'rose'
              ? 'bg-rose-600 text-white'
              : entry.accentTone === 'orange'
                ? 'bg-orange-600 text-white'
                : 'bg-emerald-600 text-white';

        return (
          <button
            key={entry.slug}
            type="button"
            aria-pressed={active}
            onClick={() => onSwitchGame(entry.slug)}
            className={cn(
              'group relative flex min-h-[152px] overflow-hidden rounded-3xl border-2 bg-[var(--surface-card)] text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
              active
                ? accentActiveCls
                : 'border-[var(--border-subtle)] hover:border-amber-500/55',
            )}
          >
            <div className="relative w-[36%] shrink-0 self-stretch overflow-hidden bg-slate-900 sm:w-[38%]">
              <img
                src={entry.heroBanner}
                alt={entry.titleVi}
                width={480}
                height={260}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span
                className={cn(
                  'absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black shadow-sm backdrop-blur-md',
                  badgeCls,
                )}
              >
                {entry.liveBadgeVi}
              </span>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    <Gamepad2 className="h-3 w-3" aria-hidden="true" />
                    {entry.playerRangeVi}
                  </span>
                  {active ? (
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black',
                        pillCls,
                      )}
                    >
                      Đang chọn
                    </span>
                  ) : null}
                </div>
                <h2 className="truncate text-base font-black text-[var(--ink-primary)]">
                  {entry.titleVi}
                </h2>
                <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {entry.taglineVi}
                </p>
              </div>

              <div className="flex flex-wrap gap-1">
                {entry.featureChipsVi.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </button>
        );
      })}
    </section>
  );
}

export function MonopolyCameraRibbon({
  preferredCameraMode,
  onSelectCameraMode,
}: {
  preferredCameraMode: MonopolyCameraMode;
  onSelectCameraMode: (mode: MonopolyCameraMode) => void;
}) {
  return (
    <div className="flex min-h-[56px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-[var(--surface-card)] px-3.5 py-2 shadow-sm sm:px-4">
      <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-primary)]">
        <Sparkles
          className="h-4 w-4 shrink-0 text-amber-500"
          aria-hidden="true"
        />
        <span>Góc nhìn bàn cờ khi vào trận:</span>
      </div>
      <div
        role="group"
        aria-label="Chọn góc nhìn bàn cờ mặc định"
        className="flex flex-wrap items-center gap-1.5"
      >
        {CAMERA_LAUNCH_OPTIONS.map((opt) => {
          const active = preferredCameraMode === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCameraMode(opt.mode)}
              className={cn(
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                active
                  ? opt.mode === '3d'
                    ? 'border-amber-400 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-amber-500/50',
              )}
            >
              {opt.icon === '3d' ? (
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
              ) : opt.icon === '2.5d' ? (
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{opt.label}</span>
              {opt.badge ? (
                <span
                  className={cn(
                    'rounded px-1 py-px text-[9px] font-black tracking-wide',
                    active
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
                  )}
                >
                  {opt.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MonopolyTokenSelector({
  selectedToken,
  onSelectToken,
}: {
  selectedToken: TokenId;
  onSelectToken: (tokenId: TokenId) => void;
}) {
  return (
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
          Đang chọn: {TOKEN_SPECS.find((t) => t.id === selectedToken)?.nameVi}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {TOKEN_SPECS.map((token) => {
          const active = selectedToken === token.id;
          return (
            <button
              key={token.id}
              type="button"
              onClick={() => onSelectToken(token.id)}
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
  );
}
