'use client';

import {
  ArrowLeftRight,
  Award,
  BookOpen,
  CheckCircle2,
  Crown,
  Layers,
  LogOut,
  Play,
  RotateCcw,
  ShieldAlert,
  Skull,
  Sparkles,
  X,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  UNO_AVATARS,
  UNO_EMBLEM_URLS,
  UNO_MODES,
  UNO_PARTY_TOGGLE_KEYS,
} from '@/lib/minigame/uno/decks';
import type {
  UnoActiveColor,
  UnoCard,
  UnoChallengeResult,
  UnoMatchState,
  UnoPlayerState,
  UnoStanding,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

import { UnoCardFace } from '@/components/minigame/uno/UnoCardFace';

const COLOR_LABELS: Record<UnoActiveColor, { name: string; hex: string }> = {
  R: { name: 'Đỏ', hex: '#ef4444' },
  Y: { name: 'Vàng', hex: '#facc15' },
  G: { name: 'Xanh Lá', hex: '#22c55e' },
  B: { name: 'Xanh Dương', hex: '#3b82f6' },
};

/* ---------- 1. 4-Quadrant Neon Color Picker Wheel ---------- */
export function UnoColorPickerModal({
  open,
  onSelectColor,
}: {
  open: boolean;
  onSelectColor: (color: UnoActiveColor) => void;
}) {
  const { t } = useTranslation();
  if (!open) return null;

  const wedges: ReadonlyArray<{
    color: UnoActiveColor;
    label: string;
    cls: string;
    hotkey: string;
  }> = [
    {
      color: 'R',
      label: t('minigame.uno.hud.colorRed', 'Đỏ'),
      cls: 'uno-wheel-btn--r',
      hotkey: '1',
    },
    {
      color: 'B',
      label: t('minigame.uno.hud.colorBlue', 'Xanh Dương'),
      cls: 'uno-wheel-btn--b',
      hotkey: '2',
    },
    {
      color: 'Y',
      label: t('minigame.uno.hud.colorYellow', 'Vàng'),
      cls: 'uno-wheel-btn--y',
      hotkey: '3',
    },
    {
      color: 'G',
      label: t('minigame.uno.hud.colorGreen', 'Xanh Lá'),
      cls: 'uno-wheel-btn--g',
      hotkey: '4',
    },
  ];

  return (
    <div
      className="uno-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t(
        'minigame.uno.modals.colorPickerTitle',
        'Chọn Màu Tiếp Theo',
      )}
    >
      <div className="uno-modal-card uno-modal-card--compact">
        <h3 className="uno-modal-title">
          {t('minigame.uno.modals.colorPickerTitle', 'Chọn Màu Tiếp Theo')}
        </h3>
        <p className="uno-modal-sub">
          {t(
            'minigame.uno.modals.colorPickerHint',
            'Chọn một trong 4 màu để tiếp tục vòng đánh',
          )}
        </p>

        <div className="uno-color-wheel">
          {wedges.map((w) => (
            <button
              key={w.color}
              type="button"
              onClick={() => onSelectColor(w.color)}
              className={cn('uno-wheel-btn', w.cls)}
            >
              <span className="uno-wheel-label">{w.label}</span>
              <span className="uno-wheel-hotkey">{w.hotkey}</span>
            </button>
          ))}
          <div className="uno-wheel-hub" aria-hidden="true">
            <img
              src={UNO_EMBLEM_URLS.wildPrism}
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 object-contain"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. Wild +4 Bluff Challenge Modal ---------- */
export function UnoChallengeModal({
  state,
  myActorId,
  stackableWild4CardId,
  onChallenge,
  onAccept,
  onStackWild4,
}: {
  state: UnoMatchState;
  myActorId: string;
  stackableWild4CardId: string | null;
  onChallenge: () => void;
  onAccept: () => void;
  onStackWild4: (cardId: string) => void;
}) {
  const { t } = useTranslation();
  const ch = state.pendingChallenge;
  if (
    state.phase !== 'awaiting_challenge' ||
    !ch ||
    ch.challengerId !== myActorId
  ) {
    return null;
  }

  const offender = state.players.find((p) => p.id === ch.offenderId);
  const avatar = offender ? UNO_AVATARS[offender.avatarId] : UNO_AVATARS.fox;
  const priorColor = COLOR_LABELS[ch.priorActiveColor];
  const offenderName = offender?.displayName ?? 'Đối thủ';

  return (
    <div
      className="uno-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t(
        'minigame.uno.modals.challengeTitle',
        'Thách Thức Wild +4!',
      )}
    >
      <div className="uno-modal-card uno-modal-card--challenge">
        <div className="uno-modal-badge uno-modal-badge--warn">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>WILD +4 BLUFF CHALLENGE</span>
        </div>

        <div className="mt-3 flex items-center justify-center gap-3">
          <img
            src={avatar.imageUrl}
            alt={offenderName}
            width={56}
            height={56}
            className="h-14 w-14 rounded-2xl border-2 border-amber-400/70 bg-slate-900 object-cover"
          />
          <div className="text-left">
            <h3 className="uno-modal-title !text-left">
              {t('minigame.uno.modals.challengeTitle', 'Thách Thức Wild +4!')}
            </h3>
            <p className="text-xs font-semibold text-amber-200/90">
              {offenderName} đánh Wild +4 khi màu bàn là{' '}
              <span
                className="inline-block rounded px-1.5 py-0.5 font-black text-slate-950"
                style={{ backgroundColor: priorColor.hex }}
              >
                {priorColor.name}
              </span>
            </p>
          </div>
        </div>

        <p className="mt-3 rounded-xl border border-white/15 bg-black/30 p-3 text-xs leading-relaxed text-slate-200">
          Nếu <strong>{offenderName}</strong> thực sự còn lá màu{' '}
          <strong>{priorColor.name}</strong>, họ phải rút <strong>+4</strong> và
          bạn được đánh. Nếu họ đánh hợp lệ, bạn rút <strong>+6</strong> và mất
          lượt!
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onChallenge}
            className="uno-action-btn uno-action-btn--danger"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            {t('minigame.uno.modals.challengeBtn', 'Thách Thức (Bắt Gian)')}
          </button>

          {stackableWild4CardId ? (
            <button
              type="button"
              onClick={() => onStackWild4(stackableWild4CardId)}
              className="uno-action-btn uno-action-btn--gold"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              {t('minigame.uno.modals.stackInsteadBtn', 'Chồng Wild +4 (+8)')}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onAccept}
            className="uno-action-btn uno-action-btn--neutral"
          >
            {t('minigame.uno.modals.acceptBtn', 'Chấp Nhận Rút +4')}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- 3. Bluff Reveal Proof Banner ---------- */
export function UnoBluffProofBanner({
  result,
  players,
  onDismiss,
}: {
  result: UnoChallengeResult | null;
  players: readonly UnoPlayerState[];
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  if (!result) return null;

  const offender = players.find((p) => p.id === result.offenderId);
  const offenderName = offender?.displayName ?? 'Đối thủ';

  return (
    <div
      className={cn(
        'uno-proof-banner',
        result.guilty ? 'uno-proof-banner--guilty' : 'uno-proof-banner--legal',
      )}
      role="status"
    >
      <div className="flex items-center gap-3">
        {result.revealedColorMatch ? (
          <div className="shrink-0">
            <UnoCardFace card={result.revealedColorMatch} size="xs" />
          </div>
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <CheckCircle2 className="h-6 w-6 text-emerald-300" />
          </div>
        )}
        <div className="min-w-0 flex-1 text-left">
          <p className="text-xs font-black uppercase tracking-wide text-amber-200">
            {result.guilty
              ? t(
                  'minigame.uno.modals.bluffGuiltyTitle',
                  'Bắt Quả Tang Đánh Lậu!',
                )
              : t(
                  'minigame.uno.modals.bluffLegalTitle',
                  'Wild +4 Hoàn Toàn Hợp Lệ!',
                )}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-white/95">
            {result.guilty
              ? `${offenderName} còn lá cùng màu và phải rút +${result.penaltyCards} lá!`
              : `${offenderName} không có lá cùng màu. Người thách thức rút +${result.penaltyCards} lá!`}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng kết quả thách thức"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ---------- 4. 7-Swap Opponent Picker Modal ---------- */
export function UnoSwapTargetModal({
  state,
  myActorId,
  onSelectTarget,
}: {
  state: UnoMatchState;
  myActorId: string;
  onSelectTarget: (targetId: string) => void;
}) {
  const { t } = useTranslation();
  const isMySwap = state.pendingSwapActorId
    ? state.pendingSwapActorId === myActorId
    : state.currentPlayerId === myActorId;
  if (state.phase !== 'awaiting_swap_target' || !isMySwap) {
    return null;
  }

  const opponents = state.players
    .filter((p) => !p.eliminated && p.id !== myActorId)
    .sort((a, b) => a.cardCount - b.cardCount);
  const minCards = opponents[0]?.cardCount ?? 0;

  return (
    <div
      className="uno-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('minigame.uno.modals.swapTitle', 'Chọn Đối Thủ Để Đổi Bài')}
    >
      <div className="uno-modal-card uno-modal-card--compact">
        <div className="uno-modal-badge uno-modal-badge--sky">
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          <span>7-SWAP HAND EXCHANGE</span>
        </div>
        <h3 className="uno-modal-title mt-2">
          {t('minigame.uno.modals.swapTitle', 'Chọn Đối Thủ Để Đổi Bài (Số 7)')}
        </h3>
        <p className="uno-modal-sub">
          {t(
            'minigame.uno.modals.swapSubtitle',
            'Toàn bộ bài trên tay bạn sẽ hoán đổi ngay lập tức với người được chọn',
          )}
        </p>

        <div className="mt-4 space-y-2.5">
          {opponents.map((opp) => {
            const av = UNO_AVATARS[opp.avatarId] ?? UNO_AVATARS.fox;
            const isLeader = opp.cardCount === minCards;
            return (
              <button
                key={opp.id}
                type="button"
                onClick={() => onSelectTarget(opp.id)}
                className={cn(
                  'uno-swap-option',
                  isLeader && 'uno-swap-option--best',
                )}
              >
                <div className="flex items-center gap-3">
                  <img
                    src={av.imageUrl}
                    alt={opp.displayName}
                    width={46}
                    height={46}
                    className="h-11 w-11 rounded-xl border border-white/20 object-cover"
                  />
                  <div className="text-left">
                    <p className="text-sm font-black text-white">
                      {opp.displayName}
                    </p>
                    <p className="text-[11px] text-slate-300">
                      {isLeader ? 'Ít bài nhất trên bàn!' : `${opp.score} điểm`}
                    </p>
                  </div>
                </div>
                <span className="font-mono rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-slate-950">
                  {opp.cardCount} lá
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- 5. Drawn Card Play-Now vs Keep-and-Pass Action Bar ---------- */
export function UnoDrawnDecisionBar({
  drawnCard,
  onPlayDrawn,
  onKeepAndPass,
}: {
  drawnCard: UnoCard | null;
  onPlayDrawn: () => void;
  onKeepAndPass: () => void;
}) {
  const { t } = useTranslation();
  if (!drawnCard) return null;

  return (
    <div className="uno-drawn-bar" role="region" aria-label="Lá vừa rút hợp lệ">
      <div className="flex items-center gap-3">
        <UnoCardFace card={drawnCard} size="xs" playable />
        <div className="min-w-0 text-left">
          <p className="text-xs font-black text-amber-300">
            Vừa rút trúng lá đánh được!
          </p>
          <p className="text-[11px] text-slate-200">
            Đánh ngay trong lượt này hoặc giữ lại trên tay
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPlayDrawn}
          className="uno-action-btn uno-action-btn--gold !min-h-[44px] !px-4 !text-xs"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          {t('minigame.uno.hud.playDrawn', 'Đánh Lá Vừa Rút')}
        </button>
        <button
          type="button"
          onClick={onKeepAndPass}
          className="uno-action-btn uno-action-btn--neutral !min-h-[44px] !px-3.5 !text-xs"
        >
          {t('minigame.uno.hud.keepAndPass', 'Giữ Lại & Qua Lượt')}
        </button>
      </div>
    </div>
  );
}

/* ---------- 6. Round Over & Match Victory Scoreboard Modal ---------- */
export function UnoScoreboardModal({
  state,
  myActorId,
  isOnline,
  onNextRound,
  onPlayAgain,
  onBackToHub,
}: {
  state: UnoMatchState;
  myActorId: string;
  isOnline: boolean;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onBackToHub: () => void;
}) {
  const { t } = useTranslation();
  const isRoundOver = state.phase === 'round_over';
  const isMatchOver = state.phase === 'match_over';
  if (!isRoundOver && !isMatchOver) return null;

  const winnerId = isMatchOver ? state.matchWinnerId : state.roundWinnerId;
  const winner = state.players.find((p) => p.id === winnerId);
  const didIWin = winnerId === myActorId;
  const winReasonLabel =
    state.roundWinReason === 'last_standing'
      ? t(
          'minigame.uno.modals.winLastStanding',
          'Người sống sót cuối cùng (+250 thưởng No Mercy)!',
        )
      : state.roundWinReason === 'stalemate'
        ? t(
            'minigame.uno.modals.winStalemate',
            'Hết chồng rút, thắng bằng điểm tay thấp nhất!',
          )
        : t('minigame.uno.modals.winEmptyHand', 'Hết bài trên tay trước tiên!');

  const standings: UnoStanding[] =
    state.standings.length > 0
      ? state.standings
      : [...state.players]
          .sort((a, b) => b.score - a.score)
          .map((p, idx) => ({
            playerId: p.id,
            displayName: p.displayName,
            avatarId: p.avatarId,
            rank: idx + 1,
            score: p.score,
            roundScore: p.roundScore,
            cardsRemaining: p.cardCount,
            eliminated: p.eliminated,
            isAi: p.isAi,
          }));

  return (
    <div
      className="uno-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={
        isMatchOver
          ? t('minigame.uno.modals.matchOverTitle', 'Tổng Kết Trận UNO HD')
          : `Kết Thúc Ván ${state.roundNumber}`
      }
    >
      <div className="uno-modal-card uno-modal-card--wide">
        <div className="flex flex-col items-center text-center">
          <img
            src={UNO_EMBLEM_URLS.unoCrown}
            alt="UNO Crown"
            width={64}
            height={64}
            className="h-16 w-16 object-contain drop-shadow"
          />
          <span className="mt-1 rounded-full bg-amber-400/20 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
            {isMatchOver
              ? didIWin
                ? 'CHIẾN THẮNG TUYỆT ĐỐI!'
                : 'KẾT THÚC TRẬN ĐẤU'
              : `KẾT THÚC VÁN ${state.roundNumber}`}
          </span>
          <h3 className="uno-modal-title mt-1.5">
            {winner ? `${winner.displayName} Chiến Thắng!` : 'Kết Quả Ván Đấu'}
          </h3>
          <p className="uno-modal-sub">{winReasonLabel}</p>
          {state.roundPointsAwarded > 0 ? (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-3.5 py-1 text-xs font-black text-emerald-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />+
              {state.roundPointsAwarded} điểm ván này
            </div>
          ) : null}
        </div>

        {/* Standings Table */}
        <div className="mt-4 space-y-2">
          {standings.map((row) => {
            const av = UNO_AVATARS[row.avatarId] ?? UNO_AVATARS.fox;
            const isMe = row.playerId === myActorId;
            const targetPct =
              state.rules.targetScore > 0
                ? Math.min(
                    100,
                    Math.round((row.score / state.rules.targetScore) * 100),
                  )
                : 0;

            return (
              <div
                key={row.playerId}
                className={cn(
                  'uno-standing-row',
                  isMe && 'uno-standing-row--me',
                  row.rank === 1 && 'uno-standing-row--first',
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
                    <p className="truncate text-xs font-black text-white">
                      {row.displayName}
                      {isMe ? ' (Bạn)' : ''}
                    </p>
                    <p className="text-[10px] text-slate-300">
                      Còn {row.cardsRemaining} lá
                      {row.eliminated ? ' · Mercy KO' : ''}
                    </p>
                    {state.rules.targetScore > 0 ? (
                      <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-400"
                          style={{ width: `${targetPct}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="font-mono flex shrink-0 items-center gap-2 text-right">
                  {typeof row.eloDelta === 'number' ? (
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[11px] font-black',
                        row.eloDelta >= 0
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : 'bg-rose-500/25 text-rose-200',
                      )}
                    >
                      {row.eloDelta >= 0 ? `+${row.eloDelta}` : row.eloDelta}{' '}
                      ELO
                    </span>
                  ) : null}
                  <div>
                    <p className="text-sm font-black text-amber-300">
                      {row.score} pts
                    </p>
                    {row.roundScore > 0 ? (
                      <p className="text-[10px] font-bold text-emerald-300">
                        +{row.roundScore} ván
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {isRoundOver ? (
            <button
              type="button"
              onClick={onNextRound}
              className="uno-action-btn uno-action-btn--gold"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {t('minigame.uno.modals.nextRoundBtn', 'Sang Ván Tiếp Theo')}
            </button>
          ) : !isOnline ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="uno-action-btn uno-action-btn--gold"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t('minigame.uno.modals.playAgainBtn', 'Chơi Trận Mới')}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onBackToHub}
            className="uno-action-btn uno-action-btn--neutral"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t('minigame.uno.modals.backToLobbyBtn', 'Về Sảnh UNO')}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- 7. In-Match Compact Rules Reference Drawer ---------- */
export function UnoInMatchRulesDrawer({
  open,
  state,
  onClose,
}: {
  open: boolean;
  state: UnoMatchState;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  if (!open) return null;

  const modeSpec = UNO_MODES[state.mode];
  const activePartyKeys = UNO_PARTY_TOGGLE_KEYS.filter((k) => state.rules[k]);

  return (
    <div
      className="uno-modal-backdrop uno-modal-backdrop--drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Tra cứu nhanh luật UNO"
      onClick={onClose}
    >
      <div className="uno-rules-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <h3 className="text-base font-black text-white">
              Luật Bàn Hiện Tại ({modeSpec.nameVi})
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

        <div className="mt-4 space-y-4 overflow-y-auto pr-1 text-xs text-slate-200">
          <div className="rounded-xl border border-white/15 bg-white/5 p-3">
            <p className="font-extrabold text-amber-300">
              Thông số bàn ({state.deckSize} lá)
            </p>
            <ul className="mt-1.5 space-y-1">
              <li>
                Mục tiêu:{' '}
                <strong>
                  {state.rules.targetScore > 0
                    ? `${state.rules.targetScore} điểm`
                    : '1 Ván Nhanh'}
                </strong>
              </li>
              <li>
                Giới hạn Mercy KO:{' '}
                <strong>
                  {state.rules.mercyLimit > 0
                    ? `>= ${state.rules.mercyLimit} lá`
                    : 'Tắt'}
                </strong>
              </li>
              <li>
                Cộng dồn xuyên cấp:{' '}
                <strong>{state.rules.crossTierStacking ? 'BẬT' : 'Tắt'}</strong>
              </li>
            </ul>
          </div>

          {activePartyKeys.length > 0 ? (
            <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3">
              <p className="font-extrabold text-sky-200">
                Các luật đặc biệt đang bật
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {activePartyKeys.map((k) => (
                  <span
                    key={k}
                    className="rounded-md bg-sky-500/25 px-2 py-0.5 text-[11px] font-bold text-sky-100"
                  >
                    {t(`minigame.uno.rulesToggles.${k}`, k)}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-white/15 bg-white/5 p-3">
            <p className="flex items-center gap-1.5 font-extrabold text-emerald-300">
              <Award className="h-4 w-4" aria-hidden="true" />
              Bảng Điểm & Phím Tắt
            </p>
            <ul className="mt-1.5 space-y-1">
              <li>Số 0-9: 0-9 pts · Skip/Rev/+2: 20 pts</li>
              <li>Skip All / Discard All: 30 pts · Wild/+4/WRD4: 50 pts</li>
              <li>Wild +6: 60 pts · Wild +10: 100 pts</li>
              <li className="pt-1 text-amber-200">
                Phím tắt: <strong>D</strong> Rút bài · <strong>U</strong> Hô UNO
                · <strong>S</strong> Xếp bài · <strong>M</strong> Âm thanh
              </li>
            </ul>
          </div>

          {state.mode === 'no_mercy' ? (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3">
              <p className="flex items-center gap-1.5 font-extrabold text-rose-300">
                <Skull className="h-4 w-4" aria-hidden="true" />
                Lưu ý No Mercy 168 Lá
              </p>
              <p className="mt-1 leading-relaxed">
                Cầm từ 25 lá trở lên sẽ bị Loại tức thì (Mercy KO). Khi còn 2
                người, Wild Đảo +4 (WRD4) đảo ngược lại chính người đánh!
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
