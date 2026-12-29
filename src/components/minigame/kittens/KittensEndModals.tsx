'use client';

import {
  AlertTriangle,
  BookOpen,
  Crown,
  LogOut,
  RotateCcw,
  Skull,
  X,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensMatchState,
  type KittensStanding,
  KITTENS_ART_URLS,
  KITTENS_AVATARS,
  KITTENS_MODES,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

export function KittensScoreboardModal({
  state,
  myActorId,
  isOnline,
  onPlayAgain,
  onBackToHub,
}: {
  state: KittensMatchState;
  myActorId: string;
  isOnline: boolean;
  onPlayAgain: () => void;
  onBackToHub: () => void;
}) {
  const { t } = useTranslation();
  if (state.phase !== 'match_over') return null;

  const winner = state.players.find((p) => p.id === state.winnerId);
  const didIWin = state.winnerId === myActorId;

  const standings: KittensStanding[] =
    state.standings.length > 0
      ? state.standings
      : [...state.players]
          .sort((a, b) =>
            a.alive !== b.alive
              ? a.alive
                ? -1
                : 1
              : b.eliminatedOrder - a.eliminatedOrder,
          )
          .map((p, idx) => ({
            playerId: p.id,
            displayName: p.displayName,
            avatarId: p.avatarId,
            rank: idx + 1,
            survived: p.alive,
            defusesUsed: p.defusesUsed,
            nopesPlayed: p.nopesPlayed,
            combosPlayed: p.combosPlayed,
            cardsDrawn: p.cardsDrawn,
            eliminatedBy: p.eliminatedBy,
            isAi: p.isAi,
          }));

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t(
        'minigame.kittens.modals.matchOverTitle',
        'Tổng Kết Trận Mèo Nổ HD',
      )}
    >
      <div className="ek-modal-card ek-modal-card--wide">
        <div className="flex flex-col items-center text-center">
          <img
            src={
              didIWin
                ? KITTENS_ART_URLS.defuse
                : KITTENS_ART_URLS.explodingKitten
            }
            alt="Match result"
            width={68}
            height={68}
            className="h-[68px] w-[68px] object-contain drop-shadow"
          />
          <span
            className={cn(
              'mt-1.5 rounded-full px-3 py-0.5 text-[11px] font-black uppercase tracking-wider',
              didIWin
                ? 'bg-emerald-400/20 text-emerald-300'
                : 'bg-rose-500/25 text-rose-200',
            )}
          >
            {didIWin ? 'CHIẾN THẮNG SINH TỒN!' : 'KẾT THÚC TRẬN MÈO NỔ'}
          </span>
          <h3 className="ek-modal-title mt-1.5">
            {winner
              ? `${winner.displayName} Là Chú Mèo Sống Sót Cuối Cùng!`
              : 'Tổng Kết Trận Đấu'}
          </h3>
          <p className="ek-modal-sub">
            {KITTENS_MODES[state.mode].nameVi} · {state.turnNumber} lượt ·{' '}
            {state.defusesUsed} Gỡ Bom · {state.nopesPlayed} NOPE
          </p>
        </div>

        <div className="mt-4 space-y-2">
          {standings.map((row) => {
            const av = KITTENS_AVATARS[row.avatarId] ?? KITTENS_AVATARS.bomber;
            const isMe = row.playerId === myActorId;
            return (
              <div
                key={row.playerId}
                className={cn(
                  'ek-standing-row',
                  isMe && 'ek-standing-row--me',
                  row.rank === 1 && 'ek-standing-row--first',
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15 text-xs font-black text-amber-300">
                    {row.rank === 1 ? (
                      <Crown className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      `#${row.rank}`
                    )}
                  </span>
                  <img
                    src={av.imageUrl}
                    alt={row.displayName}
                    width={38}
                    height={38}
                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-black text-white">
                        {row.displayName}
                        {isMe ? ' (Bạn)' : ''}
                      </p>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-black',
                          row.survived
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : 'bg-rose-500/25 text-rose-200',
                        )}
                      >
                        {row.survived ? (
                          'Sống Sót #1'
                        ) : (
                          <>
                            <Skull className="h-3 w-3" aria-hidden="true" />
                            {row.eliminatedBy === 'imploding_kitten'
                              ? 'Mèo Tự Hủy'
                              : 'Mèo Nổ'}
                          </>
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-300">
                      Gỡ Bom: {row.defusesUsed} · NOPE: {row.nopesPlayed} ·
                      Combo: {row.combosPlayed} · Rút: {row.cardsDrawn}
                    </p>
                  </div>
                </div>

                {typeof row.eloDelta === 'number' ? (
                  <span
                    className={cn(
                      'font-mono shrink-0 rounded-md px-2 py-1 text-xs font-black',
                      row.eloDelta >= 0
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-rose-500/25 text-rose-200',
                    )}
                  >
                    {row.eloDelta >= 0 ? `+${row.eloDelta}` : row.eloDelta} ELO
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {!isOnline ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="ek-action-btn ek-action-btn--gold"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t('minigame.kittens.modals.playAgainBtn', 'Chơi Trận Mới')}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onBackToHub}
            className="ek-action-btn ek-action-btn--neutral"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t('minigame.kittens.modals.backToLobbyBtn', 'Về Sảnh Mèo Nổ')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function KittensInMatchRulesDrawer({
  open,
  state,
  onClose,
}: {
  open: boolean;
  state: KittensMatchState;
  onClose: () => void;
}) {
  if (!open) return null;
  const modeSpec = KITTENS_MODES[state.mode];

  return (
    <div
      className="ek-modal-backdrop ek-modal-backdrop--drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Tra cứu nhanh luật Mèo Nổ"
      onClick={onClose}
    >
      <div className="ek-rules-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <h3 className="text-base font-black text-white">
              Luật Nhanh ({modeSpec.nameVi})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng luật"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 overflow-y-auto pr-1 text-xs text-slate-200">
          <div className="rounded-xl border border-white/15 bg-white/5 p-3">
            <p className="font-extrabold text-amber-300">
              Nguyên Tắc Vòng Lượt
            </p>
            <p className="mt-1 leading-relaxed">
              Đánh bao nhiêu lá hành động hoặc Combo tùy thích rồi kết thúc lượt
              bằng cách bấm <strong>RÚT BÀI</strong>. Chạm Mèo Nổ phải có Gỡ Bom
              (Defuse), nếu không sẽ bị loại!
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3">
            <p className="font-extrabold text-rose-200">Chuỗi NOPE / YUP</p>
            <p className="mt-1 leading-relaxed">
              NOPE lẻ (x1, x3...) = Hủy hành động. NOPE chẵn (x2 YUP, x4...) =
              Hành động tiếp tục! Không thể NOPE Mèo Nổ hoặc Gỡ Bom.
            </p>
          </div>

          <div className="rounded-xl border border-purple-500/35 bg-purple-500/10 p-3">
            <p className="font-extrabold text-purple-200">3 Special Combos</p>
            <ul className="mt-1.5 space-y-1">
              <li>
                <strong>Đôi (x2 giống / Mèo + Feral)</strong>: Cướp 1 lá ngẫu
                nhiên.
              </li>
              <li>
                <strong>Tam (x3 giống / Mèo + Feral)</strong>: Gọi tên đòi chính
                xác lá bài.
              </li>
              <li>
                <strong>Ngũ Khác (5 lá khác mã)</strong>: Nhặt lại 1 lá an toàn
                từ Chồng Bỏ!
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
            <p className="flex items-center gap-1.5 font-extrabold text-amber-200">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Phím Tắt Bàn Phím
            </p>
            <ul className="mt-1.5 space-y-1">
              <li>
                <strong>D</strong>: Rút bài · <strong>N</strong>: Đánh NOPE!
              </li>
              <li>
                <strong>P</strong>: Cho qua NOPE · <strong>S</strong>: Xếp bài ·{' '}
                <strong>M</strong>: Tắt/bật âm thanh
              </li>
              <li>Click đúp lá hành động để đánh nhanh tức thì!</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
