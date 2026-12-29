'use client';

import {
  ArrowDownUp,
  Flame,
  RotateCcw,
  RotateCw,
  Skull,
  Smile,
  Sparkles,
  Zap,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  UNO_EMBLEM_URLS,
  UNO_EMOTE_LIST,
  UNO_EMOTES,
  UNO_TABLE_THEMES,
} from '@/lib/minigame/uno/decks';
import { sortUnoHand } from '@/lib/minigame/uno/engine';
import type {
  UnoActiveColor,
  UnoCalloutEvent,
  UnoCard,
  UnoEmoteEvent,
  UnoEmoteId,
  UnoMatchState,
  UnoPlayerState,
  UnoSortMode,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

import { UnoCardFace } from '@/components/minigame/uno/UnoCardFace';
import {
  type UnoSeatSlot,
  UnoOpponentSeat,
} from '@/components/minigame/uno/UnoOpponentSeat';

export interface UnoTableStageProps {
  state: UnoMatchState;
  myActorId: string;
  playableCardIds: ReadonlySet<string>;
  jumpInCardIds: ReadonlySet<string>;
  sortMode: UnoSortMode;
  turnRemainingSec: number;
  turnLimitSec: number;
  busy: boolean;
  onPlayCard: (card: UnoCard) => void;
  onJumpInCard: (card: UnoCard) => void;
  onDrawCard: () => void;
  onCallUno: () => void;
  onCatchUno: (targetPlayerId: string) => void;
  onToggleSort: () => void;
  onSendEmote: (emoteId: UnoEmoteId) => void;
}

interface FlightFx {
  key: number;
  kind: 'play' | 'draw' | 'swap';
  origin: 'bottom' | UnoSeatSlot;
  card?: UnoCard;
}

const COLOR_LABEL_VI: Record<UnoActiveColor, string> = {
  R: 'Đỏ',
  Y: 'Vàng',
  G: 'Xanh Lá',
  B: 'Xanh Dương',
};

function hashCardAngle(
  cardId: string,
  index: number,
): { rot: number; x: number; y: number } {
  let h = 0;
  for (let i = 0; i < cardId.length; i += 1) {
    h = (h * 31 + cardId.charCodeAt(i)) | 0;
  }
  const rot = ((h % 21) - 10) * 1.4;
  const x = (((h >> 3) % 13) - 6) * 1.4 + index * 1.2;
  const y = (((h >> 6) % 9) - 4) * 1.2;
  return { rot, x, y };
}

function getCalloutEmblem(kind: string): string | null {
  switch (kind) {
    case 'uno':
    case 'catch':
      return UNO_EMBLEM_URLS.unoCrown;
    case 'mercy':
      return UNO_EMBLEM_URLS.noMercySkull;
    case 'swap':
      return UNO_EMBLEM_URLS.chaosVortex;
    case 'action':
      return UNO_EMBLEM_URLS.skipEveryoneBolt;
    case 'stack':
      return UNO_EMBLEM_URLS.reverseDrawShield;
    default:
      return null;
  }
}

export function UnoTableStage({
  state,
  myActorId,
  playableCardIds,
  jumpInCardIds,
  sortMode,
  turnRemainingSec,
  turnLimitSec,
  busy,
  onPlayCard,
  onJumpInCard,
  onDrawCard,
  onCallUno,
  onCatchUno,
  onToggleSort,
  onSendEmote,
}: UnoTableStageProps) {
  const { t } = useTranslation();
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [dirFlash, setDirFlash] = useState(false);
  const [visibleCallout, setVisibleCallout] = useState<UnoCalloutEvent | null>(
    null,
  );
  const [visibleEmote, setVisibleEmote] = useState<UnoEmoteEvent | null>(null);
  const [flightFx, setFlightFx] = useState<FlightFx | null>(null);

  const prevDirRef = useRef(state.direction);
  const prevCalloutSeqRef = useRef(state.lastCallout?.seq ?? 0);
  const prevEmoteSeqRef = useRef(state.lastEmote?.seq ?? 0);
  const prevDiscardVerRef = useRef(state.discardVersion);
  const prevMyHandLenRef = useRef(0);

  const myIndex = useMemo(() => {
    const idx = state.players.findIndex((p) => p.id === myActorId);
    return idx >= 0 ? idx : 0;
  }, [myActorId, state.players]);

  const myPlayer = state.players[myIndex] ?? state.players[0];
  const isMyColorPick =
    state.phase === 'awaiting_color' &&
    (state.pendingWild
      ? state.pendingWild.actorId === myPlayer?.id
      : state.currentPlayerId === myPlayer?.id);
  const isMyTurn =
    state.currentPlayerId === myPlayer?.id &&
    (state.phase === 'waiting_turn' ||
      state.phase === 'awaiting_drawn_decision');
  const canDraw =
    state.currentPlayerId === myPlayer?.id &&
    state.phase === 'waiting_turn' &&
    !busy;

  const opponentSeats = useMemo(() => {
    const total = state.players.length;
    const ordered: UnoPlayerState[] = [];
    for (let offset = 1; offset < total; offset += 1) {
      ordered.push(state.players[(myIndex + offset) % total]);
    }
    const slots: UnoSeatSlot[] =
      ordered.length === 1
        ? ['top']
        : ordered.length === 2
          ? ['left', 'right']
          : ['left', 'top', 'right'];
    return ordered.map((player, i) => ({
      player,
      slot: slots[i] ?? 'top',
    }));
  }, [myIndex, state.players]);

  const sortedMyHand = useMemo(
    () => sortUnoHand(myPlayer?.hand ?? [], sortMode),
    [myPlayer?.hand, sortMode],
  );

  useEffect(() => {
    if (state.direction !== prevDirRef.current) {
      prevDirRef.current = state.direction;
      setDirFlash(true);
      const timer = setTimeout(() => setDirFlash(false), 680);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [state.direction]);

  useEffect(() => {
    const callout = state.lastCallout;
    if (!callout || callout.seq === prevCalloutSeqRef.current) return;
    prevCalloutSeqRef.current = callout.seq;
    setVisibleCallout(callout);
    if (callout.kind === 'swap') {
      setFlightFx({ key: Date.now(), kind: 'swap', origin: 'top' });
    }
    const timer = setTimeout(() => setVisibleCallout(null), 1650);
    return () => clearTimeout(timer);
  }, [state.lastCallout]);

  useEffect(() => {
    const emote = state.lastEmote;
    if (!emote || emote.seq === prevEmoteSeqRef.current) return;
    prevEmoteSeqRef.current = emote.seq;
    setVisibleEmote(emote);
    const timer = setTimeout(() => setVisibleEmote(null), 2400);
    return () => clearTimeout(timer);
  }, [state.lastEmote]);

  useEffect(() => {
    if (
      state.discardVersion !== prevDiscardVerRef.current &&
      state.topDiscard
    ) {
      prevDiscardVerRef.current = state.discardVersion;
      const lastActorId =
        state.lastCallout?.actorId ??
        state.actionLog[state.actionLog.length - 1]?.actorId;
      let origin: 'bottom' | UnoSeatSlot = 'bottom';
      if (lastActorId && lastActorId !== myPlayer?.id) {
        const seat = opponentSeats.find((s) => s.player.id === lastActorId);
        origin = seat?.slot ?? 'top';
      }
      setFlightFx({
        key: state.discardVersion,
        kind: 'play',
        origin,
        card: state.topDiscard,
      });
      const timer = setTimeout(() => setFlightFx(null), 460);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [
    myPlayer?.id,
    opponentSeats,
    state.actionLog,
    state.discardVersion,
    state.lastCallout?.actorId,
    state.topDiscard,
  ]);

  useEffect(() => {
    const len = myPlayer?.hand.length ?? 0;
    if (prevMyHandLenRef.current > 0 && len > prevMyHandLenRef.current) {
      setFlightFx({ key: Date.now(), kind: 'draw', origin: 'bottom' });
      const timer = setTimeout(() => setFlightFx(null), 420);
      prevMyHandLenRef.current = len;
      return () => clearTimeout(timer);
    }
    prevMyHandLenRef.current = len;
    return undefined;
  }, [myPlayer?.hand.length]);

  const themeSpec =
    UNO_TABLE_THEMES[state.tableTheme] ?? UNO_TABLE_THEMES.emerald;
  const activePlayer = state.players.find(
    (p) => p.id === state.currentPlayerId,
  );
  const discardStack = useMemo(() => {
    if (state.discardPreview.length > 0) return state.discardPreview.slice(-5);
    return state.topDiscard ? [state.topDiscard] : [];
  }, [state.discardPreview, state.topDiscard]);

  const canCallUno = Boolean(
    myPlayer &&
      !myPlayer.eliminated &&
      ((isMyTurn && myPlayer.hand.length === 2 && !myPlayer.unoPreArmed) ||
        (myPlayer.hand.length === 1 && myPlayer.unoVulnerable)),
  );
  const isUnoProtected = Boolean(
    myPlayer &&
      (myPlayer.unoPreArmed ||
        (myPlayer.hand.length === 1 &&
          myPlayer.unoCalled &&
          !myPlayer.unoVulnerable)),
  );

  const turnProgressPct =
    turnLimitSec > 0
      ? Math.round((turnRemainingSec / turnLimitSec) * 100)
      : 100;
  const latestLog = state.actionLog[state.actionLog.length - 1];
  const myEmoteSpec =
    visibleEmote && visibleEmote.playerId === myPlayer?.id
      ? UNO_EMOTES[visibleEmote.emoteId]
      : null;

  const myMercyLimit = state.rules.mercyLimit;
  const myMercyDanger =
    myMercyLimit > 0 &&
    (myPlayer?.hand.length ?? 0) >= Math.max(1, myMercyLimit - 5);

  const handCount = sortedMyHand.length;
  const handOverlapPx =
    handCount <= 7 ? -14 : handCount <= 12 ? -26 : handCount <= 18 ? -36 : -46;

  return (
    <div
      className={cn(
        'uno-table-stage',
        `uno-color-rim--${state.activeColor.toLowerCase()}`,
        state.pendingDrawCount > 0 && 'uno-table-stage--stack-danger',
      )}
    >
      <img
        src={themeSpec.feltUrl}
        alt=""
        width={1024}
        height={1024}
        aria-hidden="true"
        className="uno-felt-backdrop"
      />
      <div className="uno-felt-ambient" aria-hidden="true" />

      {/* Opponent Seats */}
      <div className="uno-opponents-grid">
        {opponentSeats.map(({ player, slot }) => (
          <UnoOpponentSeat
            key={player.id}
            player={player}
            slot={slot}
            mode={state.mode}
            mercyLimit={state.rules.mercyLimit}
            isCurrentTurn={state.currentPlayerId === player.id}
            turnProgressPct={turnProgressPct}
            activeEmote={visibleEmote}
            canCatch={Boolean(
              player.unoVulnerable &&
                !player.eliminated &&
                myPlayer &&
                !myPlayer.eliminated,
            )}
            onCatch={() => onCatchUno(player.id)}
          />
        ))}
      </div>

      {/* Center Arena */}
      <div className="uno-center-arena">
        <div
          className={cn(
            'uno-direction-ring',
            state.direction === 1
              ? 'uno-direction-ring--cw'
              : 'uno-direction-ring--ccw',
            dirFlash && 'uno-direction-ring--flash',
          )}
          aria-hidden="true"
        />

        <div className="uno-center-piles">
          <div className="uno-deck-zone">
            <div className="uno-deck-stack">
              <div
                className="uno-deck-depth uno-deck-depth--2"
                aria-hidden="true"
              />
              <div
                className="uno-deck-depth uno-deck-depth--1"
                aria-hidden="true"
              />
              <UnoCardFace
                faceDown
                mode={state.mode}
                size="md"
                playable={canDraw}
                disabled={!canDraw}
                ariaLabel={
                  state.pendingDrawCount > 0
                    ? `Rút phạt +${state.pendingDrawCount} lá`
                    : t('minigame.uno.hud.drawCard', 'Rút Bài')
                }
                onClick={onDrawCard}
              />
            </div>
            <div className="uno-pile-caption">
              <span className="font-mono font-black">
                {state.drawPileCount}
              </span>
              <span>{t('minigame.uno.hud.drawPile', 'Chồng Rút')}</span>
            </div>
            {state.pendingDrawCount > 0 && canDraw ? (
              <button
                type="button"
                onClick={onDrawCard}
                className="uno-draw-penalty-btn"
              >
                Rút +{state.pendingDrawCount}
              </button>
            ) : null}
          </div>

          <div className="uno-discard-zone">
            <div className="uno-discard-pile">
              {discardStack.map((card, idx) => {
                const isTop = idx === discardStack.length - 1;
                const { rot, x, y } = isTop
                  ? { rot: 0, x: 0, y: 0 }
                  : hashCardAngle(card.id, idx);
                return (
                  <div
                    key={card.id}
                    className={cn(
                      'uno-discard-layer',
                      isTop && 'uno-discard-layer--top',
                    )}
                    style={{
                      transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`,
                      zIndex: idx + 1,
                    }}
                  >
                    <UnoCardFace
                      card={card}
                      size="md"
                      activeColorTint={isTop ? state.activeColor : undefined}
                    />
                  </div>
                );
              })}
            </div>

            <div className="uno-center-status">
              <span
                className={cn(
                  'uno-color-beacon',
                  `uno-color-beacon--${state.activeColor.toLowerCase()}`,
                )}
              >
                <span className="uno-color-dot" aria-hidden="true" />
                {COLOR_LABEL_VI[state.activeColor]}
              </span>
              <span
                className="uno-dir-pill"
                title={
                  state.direction === 1
                    ? t('minigame.uno.hud.directionCw', 'Chiều Kim Đồng Hồ')
                    : t('minigame.uno.hud.directionCcw', 'Ngược Kim Đồng Hồ')
                }
              >
                {state.direction === 1 ? (
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {state.direction === 1 ? 'Thuận' : 'Ngược'}
              </span>
            </div>

            {state.pendingDrawCount > 0 ? (
              <div className="uno-stack-danger-pill" role="status">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span>STACK +{state.pendingDrawCount}</span>
                {state.stackMinPenalty > 0 ? (
                  <span className="uno-stack-min">
                    (&gt;=+{state.stackMinPenalty})
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* 60fps Card-Flight Animation Layer */}
      {flightFx ? (
        <div className="uno-flight-layer" aria-hidden="true">
          {flightFx.kind === 'play' && flightFx.card ? (
            <div
              key={flightFx.key}
              className={cn(
                'uno-flight-card',
                `uno-flight-from--${flightFx.origin}`,
              )}
            >
              <UnoCardFace card={flightFx.card} size="sm" />
            </div>
          ) : flightFx.kind === 'draw' ? (
            <div key={flightFx.key} className="uno-flight-card uno-flight-draw">
              <UnoCardFace faceDown mode={state.mode} size="sm" />
            </div>
          ) : (
            <div key={flightFx.key} className="uno-swap-vortex">
              <img
                src={UNO_EMBLEM_URLS.chaosVortex}
                alt=""
                width={110}
                height={110}
                className="h-28 w-28 object-contain"
              />
            </div>
          )}
        </div>
      ) : null}

      {/* Kinetic Action Callout Banner */}
      {visibleCallout ? (
        <div
          key={visibleCallout.seq}
          className={cn(
            'uno-callout-banner',
            visibleCallout.kind === 'mercy' && 'uno-callout-banner--mercy',
            visibleCallout.kind === 'uno' && 'uno-callout-banner--uno',
          )}
          role="status"
        >
          {getCalloutEmblem(visibleCallout.kind) ? (
            <img
              src={getCalloutEmblem(visibleCallout.kind) ?? ''}
              alt=""
              width={44}
              height={44}
              aria-hidden="true"
              className="h-11 w-11 shrink-0 object-contain"
            />
          ) : null}
          <span className="uno-callout-text">{visibleCallout.label}</span>
        </div>
      ) : null}

      {/* Jump-In Ribbon */}
      {jumpInCardIds.size > 0 && !isMyTurn ? (
        <div className="uno-jumpin-ribbon" role="status">
          <Zap className="h-4 w-4" aria-hidden="true" />
          <span>
            {t('minigame.uno.hud.jumpInPrompt', 'Có thể Jump-In ngay!')} Bấm lá
            phát sáng xanh để cướp lượt!
          </span>
        </div>
      ) : null}

      {/* Bottom Ergonomic Player Dock & Curved 3D Fan Hand */}
      <section className="uno-player-dock" aria-label="Bài trên tay bạn">
        {myEmoteSpec ? (
          <div className="uno-emote-bubble uno-emote-bubble--me" role="status">
            <span>{myEmoteSpec.symbol}</span>
            <span>{myEmoteSpec.labelVi}</span>
          </div>
        ) : null}

        <div className="uno-dock-bar">
          <div className="uno-dock-status">
            <span
              className={cn(
                'uno-turn-pill',
                isMyTurn || isMyColorPick
                  ? 'uno-turn-pill--me'
                  : 'uno-turn-pill--other',
              )}
            >
              {isMyColorPick
                ? t(
                    'minigame.uno.modals.colorPickerTitle',
                    'Chọn Màu Tiếp Theo',
                  )
                : isMyTurn
                  ? t('minigame.uno.hud.yourTurn', 'Đến lượt bạn!')
                  : `Lượt của ${activePlayer?.displayName ?? '...'}`}
            </span>

            {myMercyLimit > 0 ? (
              <span
                className={cn(
                  'uno-my-mercy-pill',
                  myMercyDanger && 'uno-my-mercy-pill--danger',
                )}
              >
                <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                {myPlayer?.hand.length ?? 0}/{myMercyLimit}
              </span>
            ) : null}

            {latestLog ? (
              <span className="uno-feed-snippet">{latestLog.text}</span>
            ) : null}
          </div>

          <div className="uno-dock-controls">
            <button
              type="button"
              onClick={onToggleSort}
              className="uno-dock-btn"
              title="Xếp bài theo Màu / Số (Phím S)"
            >
              <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
              <span>
                {sortMode === 'color'
                  ? t('minigame.uno.hud.sortColor', 'Màu')
                  : t('minigame.uno.hud.sortValue', 'Số')}
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-expanded={emoteMenuOpen}
                onClick={() => setEmoteMenuOpen((v) => !v)}
                className="uno-dock-btn"
                title={t('minigame.uno.emotes.title', 'Biểu Cảm Nhanh')}
              >
                <Smile className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Emote</span>
              </button>

              {emoteMenuOpen ? (
                <div className="uno-emote-popover" role="menu">
                  {UNO_EMOTE_LIST.map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSendEmote(em.id);
                        setEmoteMenuOpen(false);
                      }}
                      className="uno-emote-item"
                    >
                      <span className="text-base">{em.symbol}</span>
                      <span>{em.labelVi}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <button
              type="button"
              disabled={!canCallUno}
              onClick={onCallUno}
              className={cn(
                'uno-panic-btn',
                canCallUno && 'uno-panic-btn--armed',
                isUnoProtected && 'uno-panic-btn--safe',
              )}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {isUnoProtected
                  ? t('minigame.uno.hud.unoSafe', 'Đã hô UNO')
                  : t('minigame.uno.hud.callUno', 'UNO!')}
              </span>
            </button>
          </div>
        </div>

        <div
          className="uno-hand-viewport"
          style={
            {
              '--uno-card-overlap': `${handOverlapPx}px`,
            } as React.CSSProperties
          }
        >
          <div className="uno-hand-fan">
            {sortedMyHand.map((card, idx) => {
              const isPlayable =
                isMyTurn && playableCardIds.has(card.id) && !busy;
              const isJumpIn = !isMyTurn && jumpInCardIds.has(card.id) && !busy;
              const canClick = isPlayable || isJumpIn;
              const isDimmed =
                !canClick &&
                (isMyTurn || state.phase === 'awaiting_drawn_decision');

              const center = (handCount - 1) / 2;
              const offset = idx - center;
              const maxFanDeg = Math.min(18, Math.max(4, handCount * 1.4));
              const rot =
                handCount > 1 ? (offset / Math.max(1, center)) * maxFanDeg : 0;
              const arcY = Math.min(
                18,
                Math.abs(offset) * Math.abs(offset) * 0.45,
              );

              return (
                <div
                  key={card.id}
                  className={cn(
                    'uno-hand-slot',
                    canClick && 'uno-hand-slot--playable',
                  )}
                  style={
                    {
                      '--card-rot': `${rot.toFixed(1)}deg`,
                      '--card-y': `${arcY.toFixed(1)}px`,
                      zIndex: idx + 1,
                    } as React.CSSProperties
                  }
                >
                  <UnoCardFace
                    card={card}
                    size="md"
                    playable={isPlayable}
                    jumpIn={isJumpIn}
                    dimmed={isDimmed}
                    disabled={!canClick}
                    onClick={
                      isJumpIn
                        ? () => onJumpInCard(card)
                        : () => onPlayCard(card)
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
