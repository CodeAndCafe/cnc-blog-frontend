'use client';

import { AlertTriangle, Ban, Bomb, Check, Flame } from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensCalloutEvent,
  type KittensMatchState,
  getKittensCardSpec,
  KITTENS_ART_URLS,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

function getCalloutEmblem(kind: string): string | null {
  switch (kind) {
    case 'explode':
    case 'kaboom':
    case 'catomic':
    case 'catomic_bomb':
      return KITTENS_ART_URLS.explodingKitten;
    case 'implode':
    case 'imploded':
    case 'imploding_armed':
      return KITTENS_ART_URLS.implodingKitten;
    case 'defuse':
    case 'defused':
      return KITTENS_ART_URLS.defuse;
    case 'nope':
    case 'yup':
    case 'noped':
      return KITTENS_ART_URLS.nope;
    case 'attack':
    case 'targeted_attack':
      return KITTENS_ART_URLS.attack;
    case 'future':
    case 'see_future':
    case 'alter_future':
      return KITTENS_ART_URLS.seeFuture;
    case 'combo':
    case 'pair':
    case 'triple':
    case 'five':
      return KITTENS_ART_URLS.feralCat;
    default:
      return null;
  }
}

function describePendingAction(state: KittensMatchState): string {
  const pending = state.pendingAction;
  if (!pending) return '';
  const actor = state.players.find((p) => p.id === pending.actorId);
  const actorName = actor?.displayName ?? 'Người chơi';
  if (pending.kind === 'play_combo') {
    const comboLabel =
      pending.comboKind === 'pair'
        ? 'Combo 2 Lá Cướp Bài'
        : pending.comboKind === 'triple'
          ? 'Combo 3 Lá Đòi Bài'
          : 'Combo 5 Lá Hồi Sinh';
    return `${actorName} tung ${comboLabel}`;
  }
  const spec = pending.cardCode ? getKittensCardSpec(pending.cardCode) : null;
  return `${actorName} đánh ${spec?.nameVi ?? 'lá bài'}`;
}

export function KittensBombTensionGauge({
  state,
  riskLevel,
}: {
  state: KittensMatchState;
  riskLevel: 'safe' | 'warn' | 'critical';
}) {
  const { t } = useTranslation();

  return (
    <div
      className={cn('ek-tension-gauge', `ek-tension-gauge--${riskLevel}`)}
      role="status"
      aria-live="polite"
    >
      <div className="ek-tension-top">
        <span className="inline-flex items-center gap-1.5 font-black">
          <Bomb className="h-4 w-4" aria-hidden="true" />
          <span>Tỷ Lệ Nổ: {state.bombChancePct}%</span>
        </span>
        <span className="ek-tension-bombs">
          {Array.from({
            length: Math.min(state.explodingRemaining, 6),
          }).map((_, i) => (
            <Flame
              key={i}
              className="h-3.5 w-3.5 text-amber-300"
              aria-hidden="true"
            />
          ))}
          <span>
            {state.explodingRemaining} bom / {state.drawPileCount} lá
          </span>
        </span>
      </div>
      <div className="ek-tension-bar">
        <div
          className="ek-tension-fill"
          style={{ width: `${state.bombChancePct}%` }}
        />
      </div>
      {state.topCardPublic ? (
        <p className="ek-imploding-warning">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {t(
              'minigame.kittens.hud.faceUpImplodingAlert',
              'CẢNH BÁO: Mèo Tự Hủy đang NGỬA trên đỉnh chồng rút!',
            )}
          </span>
        </p>
      ) : null}
    </div>
  );
}

export function KittensNopeInterruptBar({
  state,
  canPlayNope,
  canPassNope,
  hasPassedNope,
  nopeRemainingMs,
  busy,
  onPlayNope,
  onPassNope,
}: {
  state: KittensMatchState;
  canPlayNope: boolean;
  canPassNope: boolean;
  hasPassedNope: boolean;
  nopeRemainingMs: number;
  busy: boolean;
  onPlayNope: () => void;
  onPassNope: () => void;
}) {
  const { t } = useTranslation();
  if (state.phase !== 'nope_window' || !state.pendingAction) return null;

  const nopeWindowMs = state.rules.nopeWindowMs || 4_000;
  const nopePct = Math.max(
    0,
    Math.min(100, Math.round((nopeRemainingMs / nopeWindowMs) * 100)),
  );
  const nopeCount = state.pendingAction.nopeCount;
  const isOddNope = nopeCount % 2 === 1;

  return (
    <div className="ek-nope-bar" role="region" aria-label="Cửa sổ NOPE">
      <div className="ek-nope-header">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src={KITTENS_ART_URLS.nope}
            alt=""
            width={34}
            height={34}
            aria-hidden="true"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-white">
              {describePendingAction(state)}
            </p>
            <p className="text-[11px] font-extrabold text-amber-300">
              {nopeCount === 0
                ? 'Cửa sổ phản ứng NOPE đang mở...'
                : isOddNope
                  ? `NOPE x${nopeCount} -> ĐANG HỦY HÀNH ĐỘNG!`
                  : `YUP x${nopeCount} -> HÀNH ĐỘNG TIẾP TỤC!`}
            </p>
          </div>
        </div>
        <span className="font-mono shrink-0 rounded-lg bg-black/45 px-2.5 py-1 text-xs font-black text-amber-300">
          {(nopeRemainingMs / 1000).toFixed(1)}s
        </span>
      </div>

      <div className="ek-nope-progress">
        <div
          className={cn(
            'ek-nope-progress-fill',
            isOddNope && 'ek-nope-progress-fill--cancel',
          )}
          style={{ width: `${nopePct}%` }}
        />
      </div>

      <div className="ek-nope-actions">
        {canPlayNope ? (
          <button
            type="button"
            disabled={busy}
            onClick={onPlayNope}
            className="ek-nope-btn"
          >
            <Ban className="h-4 w-4" aria-hidden="true" />
            <span>
              {isOddNope ? 'YUP! PHẢN ĐÒN NGAY!' : 'NOPE! CHẶN NGAY!'}
            </span>
          </button>
        ) : null}

        {canPassNope ? (
          <button
            type="button"
            disabled={busy}
            onClick={onPassNope}
            className="ek-pass-btn"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>
              {t('minigame.kittens.hud.passNopeBtn', 'Cho Qua (Pass)')}
            </span>
          </button>
        ) : hasPassedNope ? (
          <span className="ek-passed-pill">
            {t('minigame.kittens.hud.passedNopeBadge', 'Đã bỏ qua')}
          </span>
        ) : (
          <span className="ek-passed-pill">Đang chờ đối thủ phản ứng...</span>
        )}
      </div>
    </div>
  );
}

export function KittensCalloutBanner({
  callout,
}: {
  callout: KittensCalloutEvent | null;
}) {
  if (!callout) return null;
  const emblem = getCalloutEmblem(callout.kind);

  return (
    <div
      key={callout.seq}
      className={cn(
        'ek-callout-banner',
        (callout.kind === 'explode' || callout.kind === 'implode') &&
          'ek-callout-banner--boom',
        callout.kind === 'defuse' && 'ek-callout-banner--defuse',
        (callout.kind === 'nope' || callout.kind === 'yup') &&
          'ek-callout-banner--nope',
      )}
      role="status"
    >
      {emblem ? (
        <img
          src={emblem}
          alt=""
          width={44}
          height={44}
          aria-hidden="true"
          className="h-11 w-11 shrink-0 object-contain"
        />
      ) : null}
      <span className="ek-callout-text">{callout.label}</span>
    </div>
  );
}
