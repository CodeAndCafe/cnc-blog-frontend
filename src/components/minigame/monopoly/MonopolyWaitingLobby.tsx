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

import type { RoomSnapshot } from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board';
import {
  getDifficultyLabelVi,
  getModeLabelVi,
  getPlayerColor,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface MonopolyWaitingLobbyProps {
  room: RoomSnapshot;
  localPlayerId: string | null;
  starting: boolean;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

export function MonopolyWaitingLobby({
  room,
  localPlayerId,
  starting,
  onStartGame,
  onLeaveRoom,
}: MonopolyWaitingLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isHost = Boolean(localPlayerId && room.hostPlayerId === localPlayerId);
  const canStart =
    isHost &&
    !starting &&
    (room.players.length >= 2 || room.mode === 'online_mixed');

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard denial
    }
  };

  const handleCopyInviteLink = async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/mini-game?room=${encodeURIComponent(room.code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard denial
    }
  };

  const emptySlots = Math.max(0, room.maxPlayers - room.players.length);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Lobby Hero Card */}
      <section className="overflow-hidden rounded-2xl border-2 border-amber-500/40 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 p-5 text-white shadow-xl sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-400/15 px-3 py-0.5 text-xs font-bold text-amber-200">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                PHÒNG CHỜ ONLINE
              </span>
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-bold',
                  room.ruleMode === 'official'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-orange-500/25 text-orange-200',
                )}
              >
                {room.ruleMode === 'official'
                  ? 'Chuẩn Xếp Hạng 100%'
                  : 'Giao Hữu (Luật Nhà)'}
              </span>
            </div>

            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              {room.name || `Phòng ${room.code}`}
            </h2>
            <p className="text-xs text-emerald-100/85 sm:text-sm">
              {getModeLabelVi(room.mode, room.botDifficulty)} · Tối đa{' '}
              {room.maxPlayers} người chơi
              {room.mode === 'online_mixed'
                ? ` · Bot ${getDifficultyLabelVi(room.botDifficulty)} sẽ tự lấp chỗ trống khi bắt đầu`
                : ''}
            </p>
          </div>

          {/* Room Code Pill */}
          <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-amber-400/45 bg-slate-950/60 p-4 text-center backdrop-blur-sm sm:min-w-[230px]">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-300">
              Mã Phòng Tham Gia
            </span>
            <p className="font-mono text-3xl font-black tracking-[0.2em] text-white">
              {room.code}
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
              >
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedCode ? 'Đã chép' : 'Chép Mã'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedLink ? 'Đã chép' : 'Link Mời'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Seated Players Grid */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-[var(--ink-primary)]">
            Người Chơi Đã Vào Bàn ({room.players.length}/{room.maxPlayers})
          </h3>
          <span className="text-xs text-[var(--ink-secondary)]">
            Cần tối thiểu 2 người để bắt đầu
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {room.players.map((player, index) => {
            const isLocal = player.id === localPlayerId;
            return (
              <div
                key={player.id}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-xl border p-3.5',
                  isLocal
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <TokenAvatar
                    tokenId={player.tokenId}
                    playerColor={getPlayerColor(index)}
                    size={42}
                    label={player.displayName}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
                        {player.displayName}
                        {isLocal ? ' (Bạn)' : ''}
                      </p>
                      {player.isHost ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                          <Crown className="h-3 w-3" aria-hidden="true" />
                          Chủ phòng
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
                      {player.playerType === 'user' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Thành viên
                        </span>
                      ) : player.playerType === 'bot' ? (
                        <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                          <Bot className="h-3 w-3" aria-hidden="true" />
                          Bot AI ({getDifficultyLabelVi(player.botDifficulty)})
                        </span>
                      ) : (
                        <span>Khách</span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="shrink-0 rounded-full bg-emerald-600/15 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  Sẵn sàng
                </span>
              </div>
            );
          })}

          {Array.from({ length: emptySlots }).map((_, idx) => (
            <div
              key={`slot-${idx}`}
              className="bg-[var(--surface-elevated)]/50 flex min-h-[74px] items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] p-3.5 text-xs text-[var(--ink-muted)]"
            >
              <Sparkles
                className="h-4 w-4 text-amber-500/70"
                aria-hidden="true"
              />
              <span>
                {room.mode === 'online_mixed'
                  ? 'Ghế trống (hoặc tự điền Bot AI khi bắt đầu)'
                  : 'Đang chờ bạn bè nhập mã phòng...'}
              </span>
            </div>
          ))}
        </div>

        {/* Lobby Footer Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-sm font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Rời Phòng
          </button>

          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {starting ? 'Đang khởi tạo bàn cờ...' : 'Bắt Đầu Ván Đấu'}
            </button>
          ) : (
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Đang chờ chủ phòng nhấn Bắt Đầu Ván Đấu...
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
