'use client';

import {
  Bot,
  Check,
  Copy,
  Crown,
  Flame,
  Link2,
  LogOut,
  Play,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensDifficulty,
  type KittensMode,
  type KittensRoomPlayerSummary,
  type KittensRoomSnapshot,
  type KittensTableTheme,
  type UpdateKittensRoomConfigRequest,
  KITTENS_AVATAR_LIST,
  KITTENS_AVATARS,
  KITTENS_MODE_LIST,
  KITTENS_MODES,
  KITTENS_TABLE_THEME_LIST,
  KITTENS_TABLE_THEMES,
} from '@/lib/minigame/kittens';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';
import { cn } from '@/lib/utils';

export interface KittensWaitingLobbyProps {
  room: KittensRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  onUpdateConfig: (patch: UpdateKittensRoomConfigRequest) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

function SeatCard({
  player,
  isMe,
}: {
  player: KittensRoomPlayerSummary;
  isMe: boolean;
}) {
  const { t } = useTranslation();
  const avatar = KITTENS_AVATARS[player.avatarId] ?? KITTENS_AVATARS.bomber;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition',
        isMe
          ? 'border-orange-500/75 bg-orange-500/10 ring-1 ring-orange-500/30'
          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <img
          src={avatar.imageUrl}
          alt={avatar.nameVi}
          width={52}
          height={52}
          className="h-[52px] w-[52px] shrink-0 rounded-xl border border-white/15 bg-slate-900/80 object-cover shadow-sm"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-black text-[var(--ink-primary)]">
              {player.displayName}
              {isMe ? ' (Bạn)' : ''}
            </p>
            {player.isHost ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-200">
                <Crown className="h-3 w-3" aria-hidden="true" />
                {t('minigame.kittens.waiting.hostBadge', 'Chủ phòng')}
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span className="font-bold text-[var(--ink-primary)]">
              {avatar.nameVi}
            </span>
            <span>·</span>
            {player.playerType === 'user' ? (
              <span className="inline-flex items-center gap-1 text-orange-700 dark:text-orange-300">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Thành viên
              </span>
            ) : player.isAi ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <Bot className="h-3 w-3" aria-hidden="true" />
                {t('minigame.kittens.waiting.aiBadge', 'Bot AI')}
              </span>
            ) : (
              <span>Khách</span>
            )}
          </div>
        </div>
      </div>

      <span className="shrink-0 rounded-full bg-emerald-600/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
        {t('minigame.kittens.waiting.readyBadge', 'Sẵn sàng')}
      </span>
    </div>
  );
}

export function KittensWaitingLobby({
  room,
  myActorId,
  starting,
  updatingConfig,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom,
}: KittensWaitingLobbyProps) {
  const { t } = useTranslation();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const myPlayer = room.players.find((p) => p.id === myActorId) ?? null;
  const isHost = Boolean(myActorId && room.hostActorId === myActorId);
  const modeSpec = KITTENS_MODES[room.mode] ?? KITTENS_MODES.classic;
  const themeSpec =
    KITTENS_TABLE_THEMES[room.tableTheme] ?? KITTENS_TABLE_THEMES.cat_cafe;

  const emptySeatCount = Math.max(0, room.maxPlayers - room.players.length);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyInviteLink = async () => {
    if (typeof window === 'undefined') return;
    const url = buildMiniGameShareUrl(
      window.location.origin,
      'kittens',
      room.roomCode,
    );
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Studio-HD Table Felt Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-orange-500/45 bg-slate-950 text-white shadow-xl">
        <div className="absolute inset-0">
          <img
            src={themeSpec.feltUrl}
            alt={themeSpec.nameVi}
            width={1024}
            height={512}
            className="h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/70 to-slate-950/25" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-300/55 bg-orange-500/25 px-3 py-1 text-xs font-extrabold text-orange-100">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.kittens.waiting.title', 'Phòng Chờ Mèo Nổ HD')}
              </span>
              <span
                className="rounded-full px-3 py-1 text-xs font-black text-white shadow-sm"
                style={{ backgroundColor: modeSpec.accentColor }}
              >
                {modeSpec.nameVi} · ELO x{modeSpec.eloMultiplier.toFixed(1)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-100">
                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                {room.turnTimeoutSec}s/lượt
              </span>
            </div>

            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              Bàn Mèo Nổ ({room.players.length}/{room.maxPlayers} người)
            </h2>
            <p className="max-w-xl text-xs text-slate-100/90 sm:text-sm">
              {modeSpec.taglineVi}
            </p>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="inline-flex items-center gap-1 rounded-md bg-orange-600/80 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                Gỡ Bom Defuse · Chuỗi NOPE / YUP · Combo 2-3-5 Lá
              </span>
            </div>
          </div>

          {/* Room Code & Invite Card */}
          <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-amber-400/50 bg-slate-950/80 p-4 text-center backdrop-blur-md sm:min-w-[248px]">
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              {t('minigame.kittens.waiting.roomCodeLabel', 'Mã phòng')}
            </span>
            <p className="font-mono text-3xl font-black tracking-[0.2em] text-white">
              {room.roomCode}
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
              >
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedCode
                  ? t('minigame.kittens.waiting.copiedBadge', 'Đã sao chép!')
                  : t('minigame.kittens.waiting.copyCodeBtn', 'Sao chép mã')}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 text-xs font-bold text-white transition hover:bg-white/25"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedLink
                  ? t('minigame.kittens.waiting.copiedBadge', 'Đã sao chép!')
                  : t('minigame.kittens.waiting.copyLinkBtn', 'Link mời')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2-5 Seat Chibi Cat Grid */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
            Danh Sách Ghế Bàn ({room.players.length}/{room.maxPlayers})
          </h3>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <Bot className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            {t(
              'minigame.kittens.waiting.fillWithAiLabel',
              'Tự điền Bot AI cho ghế trống khi bắt đầu',
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {room.players.map((p) => (
            <SeatCard key={p.id} player={p} isMe={p.id === myActorId} />
          ))}
          {Array.from({ length: emptySeatCount }).map((_, idx) => (
            <div
              key={`empty-seat-${idx}`}
              className="bg-[var(--surface-elevated)]/60 flex min-h-[82px] items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--ink-muted)]"
            >
              <Sparkles
                className="h-4 w-4 shrink-0 text-orange-500/80"
                aria-hidden="true"
              />
              <span>
                {t(
                  'minigame.kittens.waiting.waitingSeat',
                  'Ghế trống (sẽ điền Bot AI nếu chủ phòng bắt đầu)',
                )}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Host Configuration & Live Avatar Picker */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
            {t('minigame.kittens.waiting.configHeading', 'Cấu Hình Phòng Đấu')}
          </h3>
          {isHost ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={room.mode}
                disabled={updatingConfig}
                aria-label="Chọn chế độ Mèo Nổ"
                onChange={(e) =>
                  onUpdateConfig({ mode: e.target.value as KittensMode })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {KITTENS_MODE_LIST.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameVi}
                  </option>
                ))}
              </select>

              <select
                value={room.tableTheme}
                disabled={updatingConfig}
                aria-label="Chọn mặt bàn Mèo Nổ"
                onChange={(e) =>
                  onUpdateConfig({
                    tableTheme: e.target.value as KittensTableTheme,
                  })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {KITTENS_TABLE_THEME_LIST.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.nameVi}
                  </option>
                ))}
              </select>

              <select
                value={room.maxPlayers}
                disabled={updatingConfig}
                aria-label="Số người tối đa"
                onChange={(e) =>
                  onUpdateConfig({
                    maxPlayers: Number(e.target.value) as 2 | 3 | 4 | 5,
                  })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {([2, 3, 4, 5] as const).map((cnt) => (
                  <option key={cnt} value={cnt}>
                    {cnt} ghế
                  </option>
                ))}
              </select>

              <select
                value={room.aiDifficulty}
                disabled={updatingConfig}
                aria-label="Chọn độ khó Bot AI"
                onChange={(e) =>
                  onUpdateConfig({
                    aiDifficulty: e.target.value as KittensDifficulty,
                  })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                <option value="easy">Bot Dễ</option>
                <option value="medium">Bot Trung Bình</option>
                <option value="hard">Bot Cao Thủ</option>
              </select>
            </div>
          ) : null}
        </div>

        {/* Live 6 Chibi Cat Avatar Switcher */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {KITTENS_AVATAR_LIST.map((av) => {
            const active = myPlayer?.avatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                disabled={updatingConfig}
                aria-pressed={active}
                onClick={() => onUpdateConfig({ avatarId: av.id })}
                className={cn(
                  'flex min-h-[56px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition',
                  active
                    ? 'border-orange-500 bg-orange-500/15 ring-2 ring-orange-500/35'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-orange-500/45',
                )}
              >
                <img
                  src={av.imageUrl}
                  alt={av.nameVi}
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-lg object-cover"
                />
                <span className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
                  {av.nameVi}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-sm font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t('minigame.kittens.waiting.leaveRoomBtn', 'Rời Phòng')}
          </button>

          {isHost ? (
            <button
              type="button"
              disabled={starting}
              onClick={onStartMatch}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 via-red-600 to-amber-500 px-6 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {starting
                ? 'Đang chia bài...'
                : t(
                    'minigame.kittens.waiting.startMatchBtn',
                    'Bắt Đầu Trận Đấu',
                  )}
            </button>
          ) : (
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              {t(
                'minigame.kittens.waiting.waitingForHost',
                'Đang chờ chủ phòng bấm Bắt Đầu...',
              )}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
