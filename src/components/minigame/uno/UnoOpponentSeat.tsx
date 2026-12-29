'use client';

import { AlertTriangle, Flame } from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  getUnoCardBackUrl,
  UNO_AVATARS,
  UNO_EMOTES,
} from '@/lib/minigame/uno/decks';
import type {
  UnoEmoteEvent,
  UnoMatchState,
  UnoPlayerState,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

export type UnoSeatSlot = 'top' | 'left' | 'right';

export interface UnoOpponentSeatProps {
  player: UnoPlayerState;
  slot: UnoSeatSlot;
  mode: UnoMatchState['mode'];
  mercyLimit: number;
  isCurrentTurn: boolean;
  turnProgressPct: number;
  activeEmote: UnoEmoteEvent | null;
  canCatch: boolean;
  onCatch: () => void;
}

export function UnoOpponentSeat({
  player,
  slot,
  mode,
  mercyLimit,
  isCurrentTurn,
  turnProgressPct,
  activeEmote,
  canCatch,
  onCatch,
}: UnoOpponentSeatProps) {
  const { t } = useTranslation();
  const av = UNO_AVATARS[player.avatarId] ?? UNO_AVATARS.fox;
  const backUrl = getUnoCardBackUrl(mode);
  const fanPreviewCount = Math.min(player.cardCount, 7);
  const mercyDanger =
    mercyLimit > 0 && player.cardCount >= Math.max(1, mercyLimit - 5);
  const mercyPct =
    mercyLimit > 0
      ? Math.min(100, Math.round((player.cardCount / mercyLimit) * 100))
      : 0;

  const dashCirc = 169.6;
  const dashOffset =
    dashCirc * (1 - Math.max(0, Math.min(1, turnProgressPct / 100)));

  const emoteSpec =
    activeEmote && activeEmote.playerId === player.id
      ? UNO_EMOTES[activeEmote.emoteId]
      : null;

  return (
    <div
      className={cn(
        'uno-seat',
        `uno-seat--${slot}`,
        isCurrentTurn && 'uno-seat--active',
        player.eliminated && 'uno-seat--eliminated',
        mercyDanger && !player.eliminated && 'uno-seat--mercy-danger',
      )}
    >
      {emoteSpec ? (
        <div className="uno-emote-bubble" role="status">
          <span>{emoteSpec.symbol}</span>
          <span>{emoteSpec.labelVi}</span>
        </div>
      ) : null}

      <div className="uno-seat-card">
        <div className="uno-seat-avatar-wrap">
          <svg className="uno-turn-ring" viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="27" className="uno-turn-ring-track" />
            {isCurrentTurn ? (
              <circle
                cx="30"
                cy="30"
                r="27"
                className="uno-turn-ring-bar"
                strokeDasharray={dashCirc}
                strokeDashoffset={dashOffset}
              />
            ) : null}
          </svg>
          <img
            src={av.imageUrl}
            alt={player.displayName}
            width={48}
            height={48}
            className="uno-seat-avatar"
          />
          {player.eliminated ? (
            <span className="uno-seat-ko-tag">KO</span>
          ) : null}
        </div>

        <div className="uno-seat-info">
          <div className="uno-seat-name-row">
            <span className="uno-seat-name">{player.displayName}</span>
            {player.score > 0 ? (
              <span className="uno-seat-score">{player.score}p</span>
            ) : null}
          </div>

          <div className="uno-seat-cards-row">
            <div className="uno-mini-fan" aria-hidden="true">
              {Array.from({ length: fanPreviewCount }).map((_, idx) => (
                <img
                  key={idx}
                  src={backUrl}
                  alt=""
                  width={18}
                  height={26}
                  className="uno-mini-back"
                  style={{
                    transform: `rotate(${(idx - (fanPreviewCount - 1) / 2) * 8}deg)`,
                  }}
                />
              ))}
            </div>
            <span
              className={cn(
                'uno-seat-count',
                player.cardCount === 1 &&
                  !player.eliminated &&
                  'uno-seat-count--uno',
              )}
            >
              {player.cardCount} lá
            </span>
            {player.cardCount === 1 &&
            !player.eliminated &&
            !player.unoVulnerable ? (
              <span className="uno-flame-pill">
                <Flame className="h-3 w-3" aria-hidden="true" />
                UNO!
              </span>
            ) : null}
          </div>

          {mercyLimit > 0 && !player.eliminated ? (
            <div
              className="uno-mercy-bar"
              title={`Mercy KO: ${player.cardCount}/${mercyLimit}`}
            >
              <div
                className="uno-mercy-fill"
                style={{ width: `${mercyPct}%` }}
              />
              <span className="uno-mercy-text">
                {player.cardCount}/{mercyLimit}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {canCatch ? (
        <button type="button" onClick={onCatch} className="uno-catch-btn">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          {t('minigame.uno.hud.catchUno', 'Bắt UNO! (+2)')}
        </button>
      ) : null}
    </div>
  );
}
