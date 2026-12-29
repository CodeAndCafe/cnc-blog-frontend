'use client';

import {
  ArrowDownUp,
  Bomb,
  EyeOff,
  History,
  Layers,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensCalloutEvent,
  type KittensCard,
  type KittensComboKind,
  type KittensEmoteEvent,
  type KittensEmoteId,
  type KittensMatchState,
  type KittensPlayerState,
  getKittensCardSpec,
  KITTENS_EMOTE_LIST,
  KITTENS_EMOTES,
  KITTENS_TABLE_THEMES,
  sortKittensHand,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

import {
  KittensBombTensionGauge,
  KittensCalloutBanner,
  KittensNopeInterruptBar,
} from '@/components/minigame/kittens/KittensArenaOverlays';
import { KittensCardFace } from '@/components/minigame/kittens/KittensCardFace';
import {
  type KittensSeatSlot,
  KittensOpponentSeat,
} from '@/components/minigame/kittens/KittensOpponentSeat';

export interface KittensTableStageProps {
  state: KittensMatchState;
  myActorId: string;
  playableSingleIds: ReadonlySet<string>;
  selectedCardIds: readonly string[];
  detectedCombo: KittensComboKind | null;
  canPlayNope: boolean;
  canPassNope: boolean;
  hasPassedNope: boolean;
  nopeRemainingMs: number;
  handSorted: boolean;
  turnRemainingSec: number;
  turnLimitSec: number;
  busy: boolean;
  onToggleCardSelect: (card: KittensCard) => void;
  onQuickPlayCard: (card: KittensCard) => void;
  onPlaySelectedSingle: () => void;
  onPlaySelectedCombo: () => void;
  onClearSelection: () => void;
  onDrawCard: () => void;
  onPlayNope: () => void;
  onPassNope: () => void;
  onOpenDiscardHistory: () => void;
  onToggleSort: () => void;
  onSendEmote: (emoteId: KittensEmoteId) => void;
}

function hashCardAngle(
  cardId: string,
  index: number,
): { rot: number; x: number; y: number } {
  let h = 0;
  for (let i = 0; i < cardId.length; i += 1) {
    h = (h * 31 + cardId.charCodeAt(i)) | 0;
  }
  const rot = ((h % 19) - 9) * 1.4;
  const x = (((h >> 3) % 11) - 5) * 1.3 + index * 1.1;
  const y = (((h >> 6) % 9) - 4) * 1.1;
  return { rot, x, y };
}

export function KittensTableStage({
  state,
  myActorId,
  playableSingleIds,
  selectedCardIds,
  detectedCombo,
  canPlayNope,
  canPassNope,
  hasPassedNope,
  nopeRemainingMs,
  handSorted,
  turnRemainingSec,
  turnLimitSec,
  busy,
  onToggleCardSelect,
  onQuickPlayCard,
  onPlaySelectedSingle,
  onPlaySelectedCombo,
  onClearSelection,
  onDrawCard,
  onPlayNope,
  onPassNope,
  onOpenDiscardHistory,
  onToggleSort,
  onSendEmote,
}: KittensTableStageProps) {
  const { t } = useTranslation();
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [visibleCallout, setVisibleCallout] =
    useState<KittensCalloutEvent | null>(null);
  const [visibleEmote, setVisibleEmote] = useState<KittensEmoteEvent | null>(
    null,
  );

  const prevCalloutSeqRef = useRef(state.lastCallout?.seq ?? 0);
  const prevEmoteSeqRef = useRef(state.lastEmote?.seq ?? 0);

  const myIndex = useMemo(() => {
    const idx = state.players.findIndex((p) => p.id === myActorId);
    return idx >= 0 ? idx : 0;
  }, [myActorId, state.players]);

  const myPlayer = state.players[myIndex] ?? state.players[0];
  const isMyTurn =
    state.currentPlayerId === myPlayer?.id &&
    state.phase === 'waiting_turn' &&
    Boolean(myPlayer?.alive);
  const canDraw = isMyTurn && !busy;

  const opponentSeats = useMemo(() => {
    const total = state.players.length;
    const ordered: KittensPlayerState[] = [];
    for (let offset = 1; offset < total; offset += 1) {
      ordered.push(state.players[(myIndex + offset) % total]);
    }
    const slots: KittensSeatSlot[] =
      ordered.length === 1
        ? ['top']
        : ordered.length === 2
          ? ['left', 'right']
          : ordered.length === 3
            ? ['left', 'top', 'right']
            : ['left', 'top', 'top', 'right'];
    return ordered.map((player, i) => ({ player, slot: slots[i] ?? 'top' }));
  }, [myIndex, state.players]);

  const displayedHand = useMemo(() => {
    const raw = myPlayer?.hand ?? [];
    if (!handSorted || myPlayer?.isBlind) return raw;
    return sortKittensHand(raw);
  }, [handSorted, myPlayer?.hand, myPlayer?.isBlind]);

  const selectedSet = useMemo(
    () => new Set(selectedCardIds),
    [selectedCardIds],
  );
  const selectedCards = useMemo(
    () => (myPlayer?.hand ?? []).filter((c) => selectedSet.has(c.id)),
    [myPlayer?.hand, selectedSet],
  );

  const singleSelectedCard =
    selectedCards.length === 1 ? selectedCards[0] : null;
  const canPlaySelectedSingle = Boolean(
    isMyTurn &&
      !busy &&
      singleSelectedCard &&
      (myPlayer?.isBlind || playableSingleIds.has(singleSelectedCard.id)),
  );
  const canPlaySelectedCombo = Boolean(
    isMyTurn && !busy && !myPlayer?.isBlind && detectedCombo !== null,
  );

  useEffect(() => {
    const callout = state.lastCallout;
    if (!callout || callout.seq === prevCalloutSeqRef.current) return;
    prevCalloutSeqRef.current = callout.seq;
    setVisibleCallout(callout);
    const timer = setTimeout(() => setVisibleCallout(null), 1700);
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

  const themeSpec =
    KITTENS_TABLE_THEMES[state.tableTheme] ?? KITTENS_TABLE_THEMES.cat_cafe;
  const activePlayer = state.players.find(
    (p) => p.id === state.currentPlayerId,
  );
  const discardStack = useMemo(
    () => state.discardPile.slice(-4),
    [state.discardPile],
  );

  const riskLevel: 'safe' | 'warn' | 'critical' =
    state.topCardPublic || state.bombChancePct >= 50
      ? 'critical'
      : state.bombChancePct >= 20
        ? 'warn'
        : 'safe';

  const turnProgressPct =
    turnLimitSec > 0
      ? Math.round((turnRemainingSec / turnLimitSec) * 100)
      : 100;

  const latestLog = state.actionLog[state.actionLog.length - 1];
  const myEmoteSpec =
    visibleEmote && visibleEmote.playerId === myPlayer?.id
      ? KITTENS_EMOTES[visibleEmote.emoteId]
      : null;

  const hasStreakingKitten = Boolean(
    myPlayer?.hand.some((c) => c.code === 'streaking_kitten'),
  );
  const holdingBombCount =
    myPlayer?.hand.filter((c) => c.code === 'exploding_kitten').length ?? 0;

  const handCount = displayedHand.length;
  const handOverlapPx =
    handCount <= 6 ? -10 : handCount <= 10 ? -22 : handCount <= 14 ? -32 : -42;

  const comboActionLabel =
    detectedCombo === 'pair'
      ? t('minigame.kittens.hud.comboPairReady', 'Combo 2 Lá: Cướp Ngẫu Nhiên')
      : detectedCombo === 'triple'
        ? t(
            'minigame.kittens.hud.comboTripleReady',
            'Combo 3 Lá: Đòi Đúng Tên Bài',
          )
        : detectedCombo === 'five'
          ? t(
              'minigame.kittens.hud.comboFiveReady',
              'Combo 5 Lá Khác Nhau: Hồi Sinh Chồng Bỏ',
            )
          : null;

  return (
    <div
      className={cn(
        'ek-table-stage',
        `ek-risk--${riskLevel}`,
        state.phase === 'nope_window' && 'ek-table-stage--nope-live',
      )}
    >
      <img
        src={themeSpec.feltUrl}
        alt=""
        width={1024}
        height={1024}
        aria-hidden="true"
        className="ek-felt-backdrop"
      />
      <div className="ek-felt-ambient" aria-hidden="true" />

      {/* Opponent Arc (1 to 4 seats for 2P-5P) */}
      <div
        className={cn(
          'ek-opponents-grid',
          opponentSeats.length === 4 && 'ek-opponents-grid--four',
        )}
      >
        {opponentSeats.map(({ player, slot }) => (
          <KittensOpponentSeat
            key={player.id}
            player={player}
            slot={slot}
            mode={state.mode}
            isCurrentTurn={state.currentPlayerId === player.id}
            turnsRemaining={state.turnsRemaining}
            turnProgressPct={turnProgressPct}
            activeEmote={visibleEmote}
          />
        ))}
      </div>

      {/* Center Bomb-Tension Arena */}
      <div className="ek-center-arena">
        <KittensBombTensionGauge state={state} riskLevel={riskLevel} />

        <div className="ek-center-piles">
          {/* Draw Pile Zone */}
          <div className="ek-deck-zone">
            <div className="ek-deck-stack">
              <div
                className="ek-deck-depth ek-deck-depth--2"
                aria-hidden="true"
              />
              <div
                className="ek-deck-depth ek-deck-depth--1"
                aria-hidden="true"
              />
              {state.topCardPublic ? (
                <KittensCardFace
                  card={state.topCardPublic}
                  size="md"
                  playable={canDraw}
                  disabled={!canDraw}
                  ariaLabel="Rút Mèo Tự Hủy đang ngửa!"
                  onClick={onDrawCard}
                />
              ) : (
                <KittensCardFace
                  faceDown
                  mode={state.mode}
                  size="md"
                  playable={canDraw}
                  disabled={!canDraw}
                  ariaLabel={t(
                    'minigame.kittens.hud.drawCardBtn',
                    'Rút 1 Lá (Kết Lượt)',
                  )}
                  onClick={onDrawCard}
                />
              )}
            </div>

            <div className="ek-pile-caption">
              <span className="font-mono font-black">
                {state.drawPileCount}
              </span>
              <span>
                {t('minigame.kittens.hud.drawPileLabel', 'Chồng rút')}
              </span>
            </div>

            <button
              type="button"
              disabled={!canDraw}
              onClick={onDrawCard}
              className={cn(
                'ek-draw-cta',
                canDraw && 'ek-draw-cta--ready',
                state.turnsRemaining > 1 && canDraw && 'ek-draw-cta--attack',
              )}
            >
              <Bomb className="h-4 w-4" aria-hidden="true" />
              <span>
                {state.turnsRemaining > 1
                  ? `RÚT BÀI (Còn x${state.turnsRemaining} lượt!)`
                  : 'RÚT BÀI (DRAW)'}
              </span>
            </button>
          </div>

          {/* Discard Pile Zone */}
          <div className="ek-discard-zone">
            <button
              type="button"
              onClick={onOpenDiscardHistory}
              aria-label={`Xem chồng bỏ (${state.discardCount} lá)`}
              className="ek-discard-pile-btn"
            >
              {discardStack.length === 0 ? (
                <div className="ek-discard-empty">
                  <Layers className="h-6 w-6 opacity-50" aria-hidden="true" />
                  <span>Chồng bỏ</span>
                </div>
              ) : (
                discardStack.map((card, idx) => {
                  const isTop = idx === discardStack.length - 1;
                  const { rot, x, y } = isTop
                    ? { rot: 0, x: 0, y: 0 }
                    : hashCardAngle(card.id, idx);
                  return (
                    <div
                      key={card.id}
                      className="ek-discard-layer"
                      style={{
                        transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`,
                        zIndex: idx + 1,
                      }}
                    >
                      <KittensCardFace card={card} size="md" />
                    </div>
                  );
                })
              )}
            </button>

            <div className="ek-center-status">
              <button
                type="button"
                onClick={onOpenDiscardHistory}
                className="ek-pile-caption ek-pile-caption--btn"
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono font-black">
                  {state.discardCount}
                </span>
                <span>
                  {t('minigame.kittens.hud.discardPileLabel', 'Chồng bỏ')}
                </span>
              </button>

              <span className="ek-dir-pill">
                {state.direction === 1 ? (
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{state.direction === 1 ? 'Thuận' : 'Ngược'}</span>
              </span>
            </div>
          </div>
        </div>

        <KittensNopeInterruptBar
          state={state}
          canPlayNope={canPlayNope}
          canPassNope={canPassNope}
          hasPassedNope={hasPassedNope}
          nopeRemainingMs={nopeRemainingMs}
          busy={busy}
          onPlayNope={onPlayNope}
          onPassNope={onPassNope}
        />
      </div>

      <KittensCalloutBanner callout={visibleCallout} />

      {/* Bottom Ergonomic Hand Dock & Combo Builder */}
      <section className="ek-player-dock" aria-label="Bài trên tay bạn">
        {myEmoteSpec ? (
          <div className="ek-emote-bubble ek-emote-bubble--me" role="status">
            <span>{myEmoteSpec.symbol}</span>
            <span>{myEmoteSpec.labelVi}</span>
          </div>
        ) : null}

        {selectedCards.length > 0 ? (
          <div
            className="ek-selection-bar"
            role="region"
            aria-label="Thao tác bài đã chọn"
          >
            <div className="min-w-0 flex-1">
              {canPlaySelectedCombo && comboActionLabel ? (
                <p className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{comboActionLabel}</span>
                </p>
              ) : canPlaySelectedSingle && singleSelectedCard ? (
                <p className="truncate text-xs font-extrabold text-white">
                  <strong>
                    {getKittensCardSpec(singleSelectedCard.code).nameVi}
                  </strong>
                  <span className="ml-1.5 text-slate-300">
                    {getKittensCardSpec(singleSelectedCard.code).shortDescVi}
                  </span>
                </p>
              ) : (
                <p className="text-xs font-bold text-slate-300">
                  Đã chọn {selectedCards.length} lá ·{' '}
                  {t(
                    'minigame.kittens.hud.comboInvalidHint',
                    'Chọn 2 lá giống, 3 lá giống hoặc 5 lá khác nhau (hoặc 1 lá hành động)',
                  )}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {canPlaySelectedCombo ? (
                <button
                  type="button"
                  onClick={onPlaySelectedCombo}
                  className="ek-play-combo-btn"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>ĐÁNH COMBO x{selectedCards.length}!</span>
                </button>
              ) : canPlaySelectedSingle ? (
                <button
                  type="button"
                  onClick={onPlaySelectedSingle}
                  className="ek-play-single-btn"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Đánh Lá Này</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={onClearSelection}
                className="ek-dock-btn"
                aria-label="Bỏ chọn"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Bỏ chọn</span>
              </button>
            </div>
          </div>
        ) : null}

        <div className="ek-dock-bar">
          <div className="ek-dock-status">
            <span
              className={cn(
                'ek-turn-pill',
                !myPlayer?.alive
                  ? 'ek-turn-pill--dead'
                  : isMyTurn
                    ? 'ek-turn-pill--me'
                    : 'ek-turn-pill--other',
              )}
            >
              {!myPlayer?.alive
                ? 'Bạn đã bị nổ tung!'
                : isMyTurn
                  ? state.turnsRemaining > 1
                    ? `Lượt của bạn! (x${state.turnsRemaining})`
                    : t('minigame.kittens.hud.yourTurn', 'Lượt của bạn!')
                  : `Đang tới lượt ${activePlayer?.displayName ?? '...'}`}
            </span>

            {myPlayer?.isBlind && myPlayer.alive ? (
              <span className="ek-status-badge ek-status-badge--blind">
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                BỊT MẮT! Rút an toàn để giải
              </span>
            ) : null}

            {hasStreakingKitten && myPlayer?.alive ? (
              <span className="ek-status-badge ek-status-badge--streak">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Mèo Cầm Bom{holdingBombCount > 0 ? ' (Đang ôm 1 Bom!)' : ''}
              </span>
            ) : null}

            {latestLog ? (
              <span className="ek-feed-snippet">{latestLog.text}</span>
            ) : null}
          </div>

          <div className="ek-dock-controls">
            <button
              type="button"
              onClick={onToggleSort}
              className="ek-dock-btn"
              title="Xếp bài theo nhóm (Phím S)"
            >
              <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
              <span>{handSorted ? 'Đã xếp' : 'Xếp bài'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-expanded={emoteMenuOpen}
                onClick={() => setEmoteMenuOpen((v) => !v)}
                className="ek-dock-btn"
                title={t('minigame.kittens.emotes.title', 'Biểu Cảm Nhanh')}
              >
                <Smile className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Emote</span>
              </button>

              {emoteMenuOpen ? (
                <div className="ek-emote-popover" role="menu">
                  {KITTENS_EMOTE_LIST.map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSendEmote(em.id);
                        setEmoteMenuOpen(false);
                      }}
                      className="ek-emote-item"
                    >
                      <span className="text-base">{em.symbol}</span>
                      <span>{em.labelVi}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div
          className="ek-hand-viewport"
          style={
            { '--ek-card-overlap': `${handOverlapPx}px` } as React.CSSProperties
          }
        >
          <div className="ek-hand-fan">
            {displayedHand.map((card, idx) => {
              const isSelected = selectedSet.has(card.id);
              const isSinglePlayable =
                isMyTurn &&
                !busy &&
                (myPlayer?.isBlind || playableSingleIds.has(card.id));
              const canSelectForCombo =
                isMyTurn &&
                !busy &&
                !myPlayer?.isBlind &&
                card.code !== 'exploding_kitten' &&
                card.code !== 'imploding_kitten';
              const canInteract = isSinglePlayable || canSelectForCombo;
              const isDimmed =
                !isSelected &&
                isMyTurn &&
                !isSinglePlayable &&
                !canSelectForCombo;

              const center = (handCount - 1) / 2;
              const offset = idx - center;
              const maxFanDeg = Math.min(16, Math.max(4, handCount * 1.3));
              const rot =
                handCount > 1 ? (offset / Math.max(1, center)) * maxFanDeg : 0;
              const arcY = Math.min(
                16,
                Math.abs(offset) * Math.abs(offset) * 0.42,
              );

              return (
                <div
                  key={card.id}
                  className={cn(
                    'ek-hand-slot',
                    canInteract && 'ek-hand-slot--interactive',
                    isSelected && 'ek-hand-slot--selected',
                  )}
                  style={
                    {
                      '--card-rot': `${rot.toFixed(1)}deg`,
                      '--card-y': `${arcY.toFixed(1)}px`,
                      zIndex: isSelected ? 45 + idx : idx + 1,
                    } as React.CSSProperties
                  }
                >
                  <KittensCardFace
                    card={card}
                    size="md"
                    playable={isSinglePlayable && !isSelected}
                    selected={isSelected}
                    dimmed={isDimmed}
                    disabled={!canInteract}
                    onClick={() => onToggleCardSelect(card)}
                    onDoubleClick={
                      isSinglePlayable ? () => onQuickPlayCard(card) : undefined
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
