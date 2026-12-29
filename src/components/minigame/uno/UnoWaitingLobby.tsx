'use client';

import {
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';
import {
  UNO_AVATAR_LIST,
  UNO_AVATARS,
  UNO_MODE_LIST,
  UNO_MODES,
  UNO_PARTY_TOGGLE_KEYS,
  UNO_TABLE_THEME_LIST,
  UNO_TABLE_THEMES,
} from '@/lib/minigame/uno/decks';
import type {
  UnoDifficulty,
  UnoMode,
  UnoRoomPlayerSummary,
  UnoRoomSnapshot,
  UnoTableTheme,
  UpdateUnoRoomConfigRequest,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

export interface UnoWaitingLobbyProps {
  room: UnoRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  onUpdateConfig: (patch: UpdateUnoRoomConfigRequest) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

function SeatCard({
  player,
  isMe,
}: {
  player: UnoRoomPlayerSummary;
  isMe: boolean;
}) {
  const { t } = useTranslation();
  const avatar = UNO_AVATARS[player.avatarId] ?? UNO_AVATARS.fox;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition',
        isMe
          ? 'border-rose-500/70 bg-rose-500/10 ring-1 ring-rose-500/30'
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
              {isMe ? ` ${t('minigame.uno.waiting.youSuffix', '(Bạn)')}` : ''}
            </p>
            {player.isHost ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-200">
                <Crown className="h-3 w-3" aria-hidden="true" />
                {t('minigame.uno.waiting.hostBadge', 'Chủ phòng')}
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span className="font-bold text-[var(--ink-primary)]">
              {avatar.nameVi}
            </span>
            <span>·</span>
            {player.playerType === 'user' ? (
              <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {t('minigame.uno.waiting.memberBadge', 'Thành viên')}
              </span>
            ) : player.isAi ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <Bot className="h-3 w-3" aria-hidden="true" />
                {t('minigame.uno.waiting.botBadge', 'Bot AI')}
              </span>
            ) : (
              <span>{t('minigame.uno.waiting.guestBadge', 'Khách')}</span>
            )}
          </div>
        </div>
      </div>

      <span className="shrink-0 rounded-full bg-emerald-600/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
        {t('minigame.uno.waiting.readyBadge', 'Sẵn sàng')}
      </span>
    </div>
  );
}

export function UnoWaitingLobby({
  room,
  myActorId,
  starting,
  updatingConfig,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom,
}: UnoWaitingLobbyProps) {
  const { t } = useTranslation();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const myPlayer = room.players.find((p) => p.id === myActorId) ?? null;
  const isHost = Boolean(myActorId && room.hostActorId === myActorId);
  const modeSpec = UNO_MODES[room.mode] ?? UNO_MODES.classic;
  const themeSpec =
    UNO_TABLE_THEMES[room.tableTheme] ?? UNO_TABLE_THEMES.emerald;

  const emptySeatCount = Math.max(0, room.maxPlayers - room.players.length);
  const enabledPartyToggles = UNO_PARTY_TOGGLE_KEYS.filter(
    (k) => room.rules[k],
  );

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
      'uno',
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
      {/* Studio-HD Felt Banner */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-rose-500/40 bg-slate-950 text-white shadow-xl">
        <div className="absolute inset-0">
          <img
            src={themeSpec.feltUrl}
            alt={themeSpec.nameVi}
            width={1024}
            height={512}
            className="h-full w-full object-cover opacity-80"
          />
          <div className="from-slate-950/92 absolute inset-0 bg-gradient-to-r via-slate-950/60 to-slate-950/25" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/55 bg-rose-500/25 px-3 py-1 text-xs font-extrabold text-rose-100">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {t('minigame.uno.waiting.badge', 'PHÒNG CHỜ UNO STUDIO-HD')}
              </span>
              <span
                className="rounded-full px-3 py-1 text-xs font-black text-white shadow-sm"
                style={{ backgroundColor: modeSpec.accentColor }}
              >
                {modeSpec.nameVi} · {modeSpec.deckSize} lá
              </span>
              <span className="rounded-full border border-amber-300/50 bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-100">
                {room.rules.targetScore > 0
                  ? `Mục tiêu ${room.rules.targetScore} điểm`
                  : '1 Ván Nhanh'}
              </span>
            </div>

            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              Bàn Đấu UNO ({room.players.length}/{room.maxPlayers} người)
            </h2>
            <p className="max-w-xl text-xs text-slate-100/90 sm:text-sm">
              {modeSpec.taglineVi}
            </p>

            {/* Live active rules chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {room.mode === 'no_mercy' ? (
                <span className="rounded-md bg-rose-600/85 px-2 py-0.5 text-[11px] font-extrabold text-white">
                  Mercy KO &gt;= 25 lá · Cộng dồn xuyên cấp
                </span>
              ) : room.mode === 'party' ? (
                enabledPartyToggles.map((k) => (
                  <span
                    key={k}
                    className="rounded-md border border-sky-300/40 bg-sky-500/25 px-2 py-0.5 text-[10px] font-bold text-sky-100"
                  >
                    {t(`minigame.uno.rulesToggles.${k}`, k)}
                  </span>
                ))
              ) : (
                <span className="rounded-md bg-emerald-600/80 px-2 py-0.5 text-[11px] font-extrabold text-white">
                  Chuẩn Mattel 108 lá · Thách thức Wild +4
                </span>
              )}
            </div>
          </div>

          {/* Room Code & Share Invite Card */}
          <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-amber-400/50 bg-slate-950/75 p-4 text-center backdrop-blur-md sm:min-w-[248px]">
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              {t('minigame.uno.waiting.roomCode', 'Mã Phòng UNO')}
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
                  ? t('minigame.uno.waiting.copied', 'Đã chép')
                  : t('minigame.uno.waiting.copyCode', 'Chép Mã')}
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
                  ? t('minigame.uno.waiting.copied', 'Đã chép')
                  : t('minigame.uno.waiting.copyInviteLink', 'Link Mời')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Seat Player Grid */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
            Danh Sách Ghế Bàn ({room.players.length}/{room.maxPlayers})
          </h3>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <Bot className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            {t(
              'minigame.uno.waiting.fillBotsHint',
              'Các ghế còn trống có thể được điền Bot AI tự động khi bắt đầu ván.',
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {room.players.map((p) => (
            <SeatCard key={p.id} player={p} isMe={p.id === myActorId} />
          ))}
          {Array.from({ length: emptySeatCount }).map((_, idx) => (
            <div
              key={`empty-seat-${idx}`}
              className="bg-[var(--surface-elevated)]/60 flex min-h-[82px] items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--ink-muted)]"
            >
              <Sparkles
                className="h-4 w-4 shrink-0 text-amber-500/80"
                aria-hidden="true"
              />
              <span>
                {t(
                  'minigame.uno.waiting.emptySlot',
                  'Ghế trống (tự điền Bot AI nếu chủ phòng bắt đầu)',
                )}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Avatar Picker & Host Config */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
            {t(
              'minigame.uno.waiting.configHeading',
              'Thiết Lập Chế Độ & Mặt Bàn',
            )}
          </h3>
          {isHost ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={room.mode}
                disabled={updatingConfig}
                aria-label="Chọn chế độ UNO"
                onChange={(e) =>
                  onUpdateConfig({ mode: e.target.value as UnoMode })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {UNO_MODE_LIST.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameVi} ({m.deckSize} lá)
                  </option>
                ))}
              </select>

              <select
                value={room.tableTheme}
                disabled={updatingConfig}
                aria-label="Chọn mặt bàn UNO"
                onChange={(e) =>
                  onUpdateConfig({
                    tableTheme: e.target.value as UnoTableTheme,
                  })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {UNO_TABLE_THEME_LIST.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.nameVi}
                  </option>
                ))}
              </select>

              <select
                value={room.aiDifficulty}
                disabled={updatingConfig}
                aria-label="Chọn độ khó Bot AI"
                onChange={(e) =>
                  onUpdateConfig({
                    aiDifficulty: e.target.value as UnoDifficulty,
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

        {/* Live Avatar Switcher for any seated player */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {UNO_AVATAR_LIST.map((av) => {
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
                    ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/35'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-rose-500/45',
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
            {t('minigame.uno.waiting.leaveRoom', 'Rời Phòng')}
          </button>

          {isHost ? (
            <button
              type="button"
              disabled={starting}
              onClick={onStartMatch}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {starting
                ? t('minigame.uno.waiting.startingMatch', 'Đang chia bài...')
                : t('minigame.uno.waiting.startMatch', 'Chia Bài Bắt Đầu')}
            </button>
          ) : (
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              {t(
                'minigame.uno.waiting.waitingForHost',
                'Đang chờ chủ phòng nhấn Chia Bài Bắt Đầu...',
              )}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
