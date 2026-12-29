import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import { playMonopolySfx } from '@/lib/minigame/monopoly/soundFx';
import type {
  CardSentiment,
  DrawnCardDisplay,
  GameSpeed,
  MonopolyCardSpec,
} from '@/lib/minigame/monopoly/types';

import { BOARD_MEDIA } from './boardGeometry';
import { type CardRoulettePlan, buildCardRoulettePlan } from './cardRoulette';

export interface CardFlipOverlayProps {
  card: DrawnCardDisplay | null;
  sentiment?: CardSentiment;
  isLocalPlayer?: boolean;
  gameSpeed?: GameSpeed;
  onRouletteComplete?: () => void;
  onDismiss: () => void;
}

type OverlayStage = 'roulette' | 'locking' | 'revealed';

const POSITIVE_PARTICLE_SEEDS = [
  { id: 'p1', kind: 'star', left: '12%', delay: '0ms', dur: '1700ms' },
  { id: 'p2', kind: 'coin', left: '22%', delay: '140ms', dur: '1850ms' },
  { id: 'p3', kind: 'star', left: '34%', delay: '60ms', dur: '1600ms' },
  { id: 'p4', kind: 'coin', left: '48%', delay: '220ms', dur: '1950ms' },
  { id: 'p5', kind: 'star', left: '62%', delay: '90ms', dur: '1750ms' },
  { id: 'p6', kind: 'coin', left: '74%', delay: '190ms', dur: '1650ms' },
  { id: 'p7', kind: 'star', left: '86%', delay: '40ms', dur: '1820ms' },
  { id: 'p8', kind: 'star', left: '18%', delay: '420ms', dur: '1900ms' },
  { id: 'p9', kind: 'coin', left: '54%', delay: '360ms', dur: '1720ms' },
  { id: 'p10', kind: 'star', left: '78%', delay: '460ms', dur: '1880ms' },
] as const;

const NEGATIVE_PARTICLE_SEEDS = [
  { id: 'n1', kind: 'storm', left: '14%', delay: '0ms', dur: '1200ms' },
  { id: 'n2', kind: 'ember', left: '26%', delay: '110ms', dur: '1420ms' },
  { id: 'n3', kind: 'storm', left: '38%', delay: '50ms', dur: '1150ms' },
  { id: 'n4', kind: 'ember', left: '52%', delay: '170ms', dur: '1380ms' },
  { id: 'n5', kind: 'storm', left: '66%', delay: '80ms', dur: '1250ms' },
  { id: 'n6', kind: 'ember', left: '78%', delay: '140ms', dur: '1460ms' },
  { id: 'n7', kind: 'storm', left: '88%', delay: '30ms', dur: '1180ms' },
  { id: 'n8', kind: 'ember', left: '20%', delay: '320ms', dur: '1500ms' },
  { id: 'n9', kind: 'ember', left: '60%', delay: '290ms', dur: '1440ms' },
] as const;

function getCardEffectBadge(spec: MonopolyCardSpec): {
  label: string;
  tone: 'positive' | 'negative' | 'move' | 'special';
} {
  switch (spec.effect) {
    case 'collect_bank':
      return {
        label: `+${formatVndK(spec.amount ?? 0)}`,
        tone: 'positive',
      };
    case 'collect_each_player':
      return {
        label: `+${formatVndK(spec.amount ?? 0)} / người`,
        tone: 'positive',
      };
    case 'pay_bank':
      return {
        label: `-${formatVndK(spec.amount ?? 0)}`,
        tone: 'negative',
      };
    case 'pay_each_player':
      return {
        label: `-${formatVndK(spec.amount ?? 0)} / người`,
        tone: 'negative',
      };
    case 'street_repairs':
      return {
        label: `${formatVndK(spec.perHouse ?? 0)}/Nhà · ${formatVndK(
          spec.perHotel ?? 0,
        )}/KS`,
        tone: 'negative',
      };
    case 'go_to_jail':
      return {
        label: 'Vào Tù Ngay',
        tone: 'negative',
      };
    case 'get_out_of_jail_free':
      return {
        label: 'Thẻ Ra Tù Miễn Phí',
        tone: 'special',
      };
    case 'move_back':
      return {
        label: `Lùi ${spec.steps ?? 3} ô`,
        tone: 'move',
      };
    case 'move_nearest_railroad':
      return {
        label: 'Tới Nhà Ga Gần Nhất',
        tone: 'move',
      };
    case 'move_nearest_utility':
      return {
        label: 'Tới Công Ty Gần Nhất',
        tone: 'move',
      };
    case 'move_to':
    default:
      return {
        label: 'Di Chuyển Đặc Biệt',
        tone: 'move',
      };
  }
}

function getSentimentBanner(sentiment: CardSentiment): {
  label: string;
  glyph: string;
} {
  if (sentiment === 'positive') {
    return { label: 'LỘC PHÁT · THẺ TỐT', glyph: '✦' };
  }
  if (sentiment === 'negative') {
    return { label: 'RỦI RO · THẺ XẤU', glyph: '⚡' };
  }
  return { label: 'CHIẾN THUẬT', glyph: '❖' };
}

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export const CardFlipOverlay: React.FC<CardFlipOverlayProps> = React.memo(
  ({
    card,
    sentiment,
    isLocalPlayer = true,
    gameSpeed = 'normal',
    onRouletteComplete,
    onDismiss,
  }) => {
    const [entered, setEntered] = useState(false);
    const [stage, setStage] = useState<OverlayStage>('roulette');
    const [rouletteIdx, setRouletteIdx] = useState(0);
    const [closing, setClosing] = useState(false);
    const [backImgFailed, setBackImgFailed] = useState(false);

    const dismissBtnRef = useRef<HTMLButtonElement | null>(null);
    const dismissTimerRef = useRef<number | null>(null);
    const timersRef = useRef<number[]>([]);
    const revealedFiredRef = useRef<boolean>(false);
    const onRouletteCompleteRef = useRef(onRouletteComplete);
    onRouletteCompleteRef.current = onRouletteComplete;

    const cardKey = card
      ? `${card.playerId}:${card.card.id}:${card.tileIndex ?? ''}`
      : null;

    const resolvedSentiment: CardSentiment =
      sentiment ?? card?.sentiment ?? card?.card.sentiment ?? 'neutral';
    const resolvedSentimentRef = useRef<CardSentiment>(resolvedSentiment);
    resolvedSentimentRef.current = resolvedSentiment;

    const roulettePlan: CardRoulettePlan | null = useMemo(() => {
      if (!card) return null;
      return buildCardRoulettePlan(card.card, gameSpeed);
      // Rebuild plan only when a fresh card opens or speed changes
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cardKey, gameSpeed]);

    const clearScheduledTimers = useCallback(() => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    }, []);

    const finalizeReveal = useCallback(
      (focusDelayMs: number) => {
        if (revealedFiredRef.current) return;
        revealedFiredRef.current = true;
        setStage('revealed');

        const mood = resolvedSentimentRef.current;
        if (mood === 'positive') {
          playMonopolySfx('card_positive');
        } else if (mood === 'negative') {
          playMonopolySfx('card_negative');
        } else {
          playMonopolySfx('card_swoosh');
        }

        onRouletteCompleteRef.current?.();

        if (isLocalPlayer) {
          const focusId = window.setTimeout(() => {
            dismissBtnRef.current?.focus();
          }, focusDelayMs);
          timersRef.current.push(focusId);
        }
      },
      [isLocalPlayer],
    );

    const handleSkipRoulette = useCallback(() => {
      if (!roulettePlan || stage === 'revealed') return;
      clearScheduledTimers();
      setRouletteIdx(roulettePlan.steps.length - 1);
      finalizeReveal(180);
    }, [clearScheduledTimers, finalizeReveal, roulettePlan, stage]);

    const triggerSmoothDismiss = useCallback(() => {
      if (closing || stage !== 'revealed' || !isLocalPlayer) return;
      if (isReducedMotionPreferred()) {
        onDismiss();
        return;
      }
      setClosing(true);
      dismissTimerRef.current = window.setTimeout(() => {
        dismissTimerRef.current = null;
        setClosing(false);
        onDismiss();
      }, 190);
    }, [closing, isLocalPlayer, onDismiss, stage]);

    useEffect(() => {
      clearScheduledTimers();
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      setClosing(false);
      revealedFiredRef.current = false;

      if (!cardKey || !roulettePlan) {
        setEntered(false);
        setStage('roulette');
        setRouletteIdx(0);
        return;
      }

      setBackImgFailed(false);

      if (isReducedMotionPreferred()) {
        setEntered(true);
        setRouletteIdx(roulettePlan.steps.length - 1);
        finalizeReveal(40);
        return () => clearScheduledTimers();
      }

      setEntered(false);
      setStage('roulette');
      setRouletteIdx(0);

      const enterRaf = window.requestAnimationFrame(() => {
        setEntered(true);
      });

      // Phase A: Chained decelerating random card roulette ticks (0 rAF setState!)
      let cursorMs = 95;
      const lastIndex = roulettePlan.steps.length - 1;

      for (let i = 0; i < lastIndex; i += 1) {
        const step = roulettePlan.steps[i];
        const nextIdx = i + 1;
        const nextStep = roulettePlan.steps[nextIdx];
        cursorMs += step.delayMs;

        const tickTimer = window.setTimeout(() => {
          setRouletteIdx(nextIdx);
          playMonopolySfx('card_roulette_tick', {
            progress: nextStep.progress,
            stepIndex: nextStep.stepIndex,
          });
          if (nextIdx === lastIndex) {
            setStage('locking');
          }
        }, cursorMs);
        timersRef.current.push(tickTimer);
      }

      // Phase B: Luminous lock flash -> Dramatic 3D Flip + Mood Explosion
      const revealTimer = window.setTimeout(() => {
        finalizeReveal(
          Math.max(220, Math.round(roulettePlan.flipDurationMs * 0.7)),
        );
      }, cursorMs + roulettePlan.lockFlashMs);
      timersRef.current.push(revealTimer);

      return () => {
        window.cancelAnimationFrame(enterRaf);
        clearScheduledTimers();
      };
    }, [cardKey, clearScheduledTimers, finalizeReveal, roulettePlan]);

    useEffect(() => {
      return () => {
        clearScheduledTimers();
        if (dismissTimerRef.current !== null) {
          window.clearTimeout(dismissTimerRef.current);
        }
      };
    }, [clearScheduledTimers]);

    useEffect(() => {
      if (!card || !isLocalPlayer) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          if (stage === 'revealed') {
            triggerSmoothDismiss();
          } else {
            handleSkipRoulette();
          }
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [card, handleSkipRoulette, isLocalPlayer, stage, triggerSmoothDismiss]);

    if (!card || !roulettePlan) {
      return null;
    }

    const isChance = card.card.deck === 'chance';
    const deckLabel = isChance ? 'CƠ HỘI' : 'KHÍ VẬN';
    const backSrc = isChance ? BOARD_MEDIA.deckChance : BOARD_MEDIA.deckChest;
    const badge = getCardEffectBadge(card.card);
    const sentimentBanner = getSentimentBanner(resolvedSentiment);
    const flipped = stage === 'revealed';
    const isLocking = stage === 'locking';

    const steps = roulettePlan.steps;
    const activeRouletteCard = steps[rouletteIdx]?.card ?? card.card;
    const prevRouletteCard =
      steps[(rouletteIdx - 1 + steps.length) % steps.length]?.card ?? card.card;
    const nextRouletteCard =
      steps[(rouletteIdx + 1) % steps.length]?.card ?? card.card;
    const spinProgressPct = Math.round(
      (rouletteIdx / Math.max(1, steps.length - 1)) * 100,
    );

    const statusRibbonText = isLocking
      ? `Đã chọn lá bài ${deckLabel}!`
      : isChance
        ? 'Đang quay ngẫu nhiên lá bài Cơ Hội...'
        : 'Đang quay ngẫu nhiên lá bài Khí Vận...';

    return (
      <div
        className={`mg-card-overlay ${
          entered ? 'mg-card-overlay--entered' : ''
        } ${closing ? 'mg-card-overlay--closing' : ''} ${
          isChance ? 'mg-card-overlay--chance' : 'mg-card-overlay--chest'
        } ${
          flipped
            ? `mg-card-overlay--mood-${resolvedSentiment}`
            : 'mg-card-overlay--spinning'
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mg-card-flip-title"
        aria-describedby="mg-card-flip-desc"
      >
        <div
          className="mg-card-overlay-backdrop"
          onClick={flipped && isLocalPlayer ? triggerSmoothDismiss : undefined}
          aria-hidden="true"
        />

        {/* Negative mood crackling crimson lightning flash */}
        {flipped && resolvedSentiment === 'negative' ? (
          <div className="mg-card-lightning-flash" aria-hidden="true" />
        ) : null}

        <div className="mg-card-overlay-column">
          {/* Spinning Status Ribbon during Phase A / Locking */}
          {!flipped ? (
            <div
              className={`mg-roulette-status-ribbon ${
                isChance
                  ? 'mg-roulette-status-ribbon--chance'
                  : 'mg-roulette-status-ribbon--chest'
              } ${isLocking ? 'mg-roulette-status-ribbon--locked' : ''}`}
              role="status"
              aria-live="polite"
            >
              <span className="mg-roulette-status-dot" aria-hidden="true" />
              <span>{statusRibbonText}</span>
            </div>
          ) : null}

          <div
            className={`mg-card-stage ${
              isChance
                ? 'mg-card-stage--from-left'
                : 'mg-card-stage--from-right'
            } ${entered ? 'mg-card-stage--entered' : ''} ${
              closing ? 'mg-card-stage--closing' : ''
            } ${
              flipped && resolvedSentiment === 'negative'
                ? 'mg-card-stage--negative-shake'
                : ''
            }`}
          >
            {/* Spinning Gilded Rays & Mood Explosion Aura behind the card */}
            {!flipped ? (
              <div
                className={`mg-roulette-rays ${
                  isChance
                    ? 'mg-roulette-rays--chance'
                    : 'mg-roulette-rays--chest'
                }`}
                aria-hidden="true"
              />
            ) : (
              <div
                className={`mg-card-mood-aura mg-card-mood-aura--${resolvedSentiment}`}
                aria-hidden="true"
              />
            )}

            {/* Mood Explosion Floating Stars / Coins / Storm Embers */}
            {flipped && resolvedSentiment === 'positive' ? (
              <div className="mg-card-mood-particles" aria-hidden="true">
                {POSITIVE_PARTICLE_SEEDS.map((pt) => (
                  <span
                    key={pt.id}
                    className={`mg-mood-particle mg-mood-particle--${pt.kind}`}
                    style={
                      {
                        left: pt.left,
                        '--mg-pt-delay': pt.delay,
                        '--mg-pt-dur': pt.dur,
                      } as React.CSSProperties
                    }
                  >
                    {pt.kind === 'star' ? '✦' : '●'}
                  </span>
                ))}
              </div>
            ) : null}

            {flipped && resolvedSentiment === 'negative' ? (
              <div className="mg-card-mood-particles" aria-hidden="true">
                {NEGATIVE_PARTICLE_SEEDS.map((pt) => (
                  <span
                    key={pt.id}
                    className={`mg-mood-particle mg-mood-particle--${pt.kind}`}
                    style={
                      {
                        left: pt.left,
                        '--mg-pt-delay': pt.delay,
                        '--mg-pt-dur': pt.dur,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            ) : null}

            <div
              className={`mg-card-3d ${flipped ? 'mg-card-3d--flipped' : ''} ${
                isChance ? 'mg-card-3d--chance' : 'mg-card-3d--chest'
              }`}
              style={
                {
                  '--mg-card-flip-dur': `${roulettePlan.flipDurationMs}ms`,
                } as React.CSSProperties
              }
            >
              {/* Phase A Face: Ornate Gilded Vietnamese Fortune Roulette Wheel & Spinning Slot */}
              <div
                className={`mg-card-face mg-card-face--back mg-card-roulette-face ${
                  isChance
                    ? 'mg-card-roulette-face--chance'
                    : 'mg-card-roulette-face--chest'
                } ${isLocking ? 'mg-card-roulette-face--locking' : ''}`}
                aria-hidden={flipped}
              >
                {!backImgFailed ? (
                  <img
                    src={backSrc}
                    alt=""
                    width={320}
                    height={440}
                    className="mg-card-roulette-bg-img"
                    draggable={false}
                    onError={() => setBackImgFailed(true)}
                  />
                ) : null}
                <div className="mg-card-roulette-scrim" aria-hidden="true" />

                <div className="mg-card-roulette-inner">
                  <div className="mg-roulette-top-tag">
                    <span>{deckLabel}</span>
                    <span>QUAY NGẪU NHIÊN</span>
                  </div>

                  {/* Spinning Ornate Fortune Wheel Emblem */}
                  <div className="mg-roulette-wheel-wrap" aria-hidden="true">
                    <span className="mg-roulette-wheel-ring" />
                    <span className="mg-roulette-wheel-core">
                      {isChance ? '?' : '★'}
                    </span>
                  </div>

                  {/* 3-Row Decelerating Card Candidate Ticker */}
                  <div
                    className={`mg-roulette-slot-window ${
                      isLocking ? 'mg-roulette-slot-window--locked' : ''
                    }`}
                  >
                    <span
                      className="mg-roulette-notch mg-roulette-notch--left"
                      aria-hidden="true"
                    />
                    <span
                      className="mg-roulette-notch mg-roulette-notch--right"
                      aria-hidden="true"
                    />
                    <div className="mg-roulette-slot-row mg-roulette-slot-row--faded">
                      {prevRouletteCard.titleVi}
                    </div>
                    <div
                      key={`${rouletteIdx}-${activeRouletteCard.id}`}
                      className="mg-roulette-slot-row mg-roulette-slot-row--active"
                    >
                      <span className="mg-roulette-slot-code">
                        {activeRouletteCard.id}
                      </span>
                      <span className="mg-roulette-slot-title">
                        {activeRouletteCard.titleVi}
                      </span>
                    </div>
                    <div className="mg-roulette-slot-row mg-roulette-slot-row--faded">
                      {nextRouletteCard.titleVi}
                    </div>
                  </div>

                  {/* Deceleration Progress Track */}
                  <div className="mg-roulette-progress-wrap" aria-hidden="true">
                    <div className="mg-roulette-progress-track">
                      <span
                        className="mg-roulette-progress-fill"
                        style={{
                          transform: `scaleX(${Math.max(0.08, spinProgressPct / 100)})`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Phase B Face: Ornate Vietnamese Card Front + Mood Explosion Header */}
              <div
                className={`mg-card-face mg-card-face--front ${
                  isChance ? 'mg-card-front--chance' : 'mg-card-front--chest'
                } mg-card-front--mood-${resolvedSentiment} ${
                  flipped ? 'mg-card-face--sheen' : ''
                }`}
                aria-hidden={!flipped}
              >
                <div className="mg-card-ornate-border">
                  <div className="mg-card-header-ribbon">
                    <span className="mg-card-deck-tag">{deckLabel}</span>
                    <span
                      className={`mg-card-mood-ribbon mg-card-mood-ribbon--${resolvedSentiment}`}
                    >
                      <span aria-hidden="true">{sentimentBanner.glyph}</span>
                      <span>{sentimentBanner.label}</span>
                    </span>
                    <span className="mg-card-code-seal">{card.card.id}</span>
                  </div>

                  <div className="mg-card-crest-wrap" aria-hidden="true">
                    {isChance ? (
                      <svg
                        width="44"
                        height="44"
                        viewBox="0 0 44 44"
                        fill="none"
                      >
                        <circle
                          cx="22"
                          cy="22"
                          r="20"
                          fill="#7F1D1D"
                          stroke="#D4AF37"
                          strokeWidth="2"
                        />
                        <text
                          x="22"
                          y="30"
                          textAnchor="middle"
                          fill="#FDE68A"
                          fontSize="24"
                          fontWeight="800"
                          fontFamily="Georgia, serif"
                        >
                          ?
                        </text>
                      </svg>
                    ) : (
                      <svg
                        width="44"
                        height="44"
                        viewBox="0 0 44 44"
                        fill="none"
                      >
                        <circle
                          cx="22"
                          cy="22"
                          r="20"
                          fill="#0F3A2E"
                          stroke="#D4AF37"
                          strokeWidth="2"
                        />
                        <path
                          d="M12 20H32V30C32 31.1 31.1 32 30 32H14C12.9 32 12 31.1 12 30V20Z"
                          fill="#B45309"
                          stroke="#FDE68A"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M11 18C11 15 15 13 22 13C29 13 33 15 33 18V20H11V18Z"
                          fill="#D97706"
                          stroke="#FDE68A"
                          strokeWidth="1.5"
                        />
                        <circle cx="22" cy="23" r="2.2" fill="#FEF08A" />
                      </svg>
                    )}
                  </div>

                  <h3 id="mg-card-flip-title" className="mg-card-title">
                    {card.card.titleVi}
                  </h3>

                  <p id="mg-card-flip-desc" className="mg-card-desc">
                    {card.card.textVi}
                  </p>

                  <div
                    className={`mg-card-effect-pill mg-card-effect-pill--${badge.tone}`}
                  >
                    {badge.label}
                  </div>

                  {card.resolvedNoteVi ? (
                    <p className="mg-card-resolved-note">
                      {card.resolvedNoteVi}
                    </p>
                  ) : null}

                  {isLocalPlayer ? (
                    <button
                      ref={dismissBtnRef}
                      type="button"
                      disabled={!flipped}
                      className={`mg-card-dismiss-btn mg-card-dismiss-btn--${resolvedSentiment}`}
                      onClick={triggerSmoothDismiss}
                    >
                      Nhận Thẻ &amp; Áp Dụng
                    </button>
                  ) : (
                    <div
                      className="mg-card-opponent-pill"
                      role="status"
                      aria-live="polite"
                    >
                      Đối thủ đang nhận thẻ...
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Subtle Skip Roulette CTA (>= 44x44px hit target) for impatient players */}
          {!flipped && isLocalPlayer ? (
            <button
              type="button"
              className="mg-roulette-skip-btn"
              onClick={handleSkipRoulette}
            >
              Bỏ qua quay
            </button>
          ) : null}
        </div>
      </div>
    );
  },
);

CardFlipOverlay.displayName = 'CardFlipOverlay';
