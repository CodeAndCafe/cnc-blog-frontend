'use client';

import { EyeOff, Flame, Skull } from 'lucide-react';
import React from 'react';

import {
  type KittensEmoteEvent,
  type KittensMatchState,
  type KittensPlayerState,
  getKittensCardBackUrl,
  KITTENS_AVATARS,
  KITTENS_EMOTES,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

export type KittensSeatSlot = 'top' | 'left' | 'right';

export interface KittensOpponentSeatProps {
  player: KittensPlayerState;
  slot: KittensSeatSlot;
  mode: KittensMatchState['mode'];
  isCurrentTurn: boolean;
  turnsRemaining: number;
  turnProgressPct: number;
  activeEmote: KittensEmoteEvent | null;
}

export function KittensOpponentSeat({
  player,
  slot,
  mode,
  isCurrentTurn,
  turnsRemaining,
  turnProgressPct,
  activeEmote,
}: KittensOpponentSeatProps) {
  const av = KITTENS_AVATARS[player.avatarId] ?? KITTENS_AVATARS.bomber;
  const backUrl = getKittensCardBackUrl(mode);
  const fanPreviewCount = Math.min(player.cardCount, 7);

  const dashCirc = 169.6;
  const dashOffset =
    dashCirc * (1 - Math.max(0, Math.min(1, turnProgressPct / 100)));

  const emoteSpec =
    activeEmote && activeEmote.playerId === player.id
      ? KITTENS_EMOTES[activeEmote.emoteId]
      : null;

  const isEliminated = !player.alive;
  const elimBadge =
    player.eliminatedBy === 'imploding_kitten' ? 'TỰ HỦY!' : 'BÙM!';

  return (
    <div
      className={cn(
        'ek-seat',
        `ek-seat--${slot}`,
        isCurrentTurn && !isEliminated && 'ek-seat--active',
        isEliminated && 'ek-seat--eliminated',
        player.isBlind && !isEliminated && 'ek-seat--blind',
      )}
    >
      {emoteSpec ? (
        <div className="ek-emote-bubble" role="status">
          <span>{emoteSpec.symbol}</span>
          <span>{emoteSpec.labelVi}</span>
        </div>
      ) : null}

      <div className="ek-seat-card">
        <div className="ek-seat-avatar-wrap">
          <svg className="ek-turn-ring" viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="27" className="ek-turn-ring-track" />
            {isCurrentTurn && !isEliminated ? (
              <circle
                cx="30"
                cy="30"
                r="27"
                className="ek-turn-ring-bar"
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
            className="ek-seat-avatar"
          />
          {isEliminated ? (
            <span className="ek-seat-ko-tag" title="Đã bị nổ tung">
              <Skull className="h-4 w-4" aria-hidden="true" />
            </span>
          ) : null}
        </div>

        <div className="ek-seat-info">
          <div className="ek-seat-name-row">
            <span className="ek-seat-name">{player.displayName}</span>
            {isCurrentTurn && !isEliminated && turnsRemaining > 1 ? (
              <span className="ek-seat-attack-pill">
                <Flame className="h-3 w-3" aria-hidden="true" />x
                {turnsRemaining}
              </span>
            ) : null}
          </div>

          <div className="ek-seat-cards-row">
            {isEliminated ? (
              <span className="ek-seat-elim-pill">{elimBadge}</span>
            ) : (
              <>
                <div className="ek-mini-fan" aria-hidden="true">
                  {Array.from({ length: fanPreviewCount }).map((_, idx) => (
                    <img
                      key={idx}
                      src={backUrl}
                      alt=""
                      width={16}
                      height={24}
                      className="ek-mini-back"
                      style={{
                        transform: `rotate(${(idx - (fanPreviewCount - 1) / 2) * 8}deg)`,
                      }}
                    />
                  ))}
                </div>
                <span className="ek-seat-count">{player.cardCount} lá</span>
              </>
            )}

            {player.isBlind && !isEliminated ? (
              <span
                className="ek-blind-pill"
                title="Đang trúng Lời Nguyền Bịt Mắt"
              >
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                BLIND!
              </span>
            ) : null}
          </div>

          {!isEliminated &&
          (player.defusesUsed > 0 || player.nopesPlayed > 0) ? (
            <div className="ek-seat-stats-row">
              {player.defusesUsed > 0 ? (
                <span>Gỡ x{player.defusesUsed}</span>
              ) : null}
              {player.nopesPlayed > 0 ? (
                <span>NOPE x{player.nopesPlayed}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
