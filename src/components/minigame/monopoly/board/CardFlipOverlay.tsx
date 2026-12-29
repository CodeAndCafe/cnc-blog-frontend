import React, { useCallback, useEffect, useRef, useState } from 'react';

import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import type {
  DrawnCardDisplay,
  MonopolyCardSpec,
} from '@/lib/minigame/monopoly/types';

import { BOARD_MEDIA } from './boardGeometry';

export interface CardFlipOverlayProps {
  card: DrawnCardDisplay | null;
  onDismiss: () => void;
}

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

export const CardFlipOverlay: React.FC<CardFlipOverlayProps> = React.memo(
  ({ card, onDismiss }) => {
    const [entered, setEntered] = useState(false);
    const [flipped, setFlipped] = useState(false);
    const [closing, setClosing] = useState(false);
    const [backImgFailed, setBackImgFailed] = useState(false);
    const dismissBtnRef = useRef<HTMLButtonElement | null>(null);
    const dismissTimerRef = useRef<number | null>(null);

    const cardId = card?.card.id ?? null;

    const triggerSmoothDismiss = useCallback(() => {
      if (closing) return;
      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        onDismiss();
        return;
      }
      setClosing(true);
      dismissTimerRef.current = window.setTimeout(() => {
        dismissTimerRef.current = null;
        setClosing(false);
        onDismiss();
      }, 190);
    }, [closing, onDismiss]);

    useEffect(() => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      setClosing(false);

      if (!cardId) {
        setEntered(false);
        setFlipped(false);
        return;
      }

      setBackImgFailed(false);
      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        setEntered(true);
        setFlipped(true);
        const focusTimer = window.setTimeout(() => {
          dismissBtnRef.current?.focus();
        }, 40);
        return () => window.clearTimeout(focusTimer);
      }

      setEntered(false);
      setFlipped(false);

      // Step 1: Dramatic lift-in arc from deck side (next paint frame)
      const enterRaf = window.requestAnimationFrame(() => {
        setEntered(true);
      });
      // Step 2: 3D rotateY(180deg) flip + golden sheen sweep
      const flipTimer = window.setTimeout(() => {
        setFlipped(true);
      }, 210);
      const focusTimer = window.setTimeout(() => {
        dismissBtnRef.current?.focus();
      }, 720);

      return () => {
        window.cancelAnimationFrame(enterRaf);
        window.clearTimeout(flipTimer);
        window.clearTimeout(focusTimer);
      };
    }, [cardId]);

    useEffect(() => {
      return () => {
        if (dismissTimerRef.current !== null) {
          window.clearTimeout(dismissTimerRef.current);
        }
      };
    }, []);

    useEffect(() => {
      if (!card) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          triggerSmoothDismiss();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [card, triggerSmoothDismiss]);

    if (!card) {
      return null;
    }

    const isChance = card.card.deck === 'chance';
    const deckLabel = isChance ? 'CƠ HỘI' : 'KHÍ VẬN';
    const backSrc = isChance ? BOARD_MEDIA.deckChance : BOARD_MEDIA.deckChest;
    const badge = getCardEffectBadge(card.card);

    return (
      <div
        className={`mg-card-overlay ${
          entered ? 'mg-card-overlay--entered' : ''
        } ${closing ? 'mg-card-overlay--closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mg-card-flip-title"
        aria-describedby="mg-card-flip-desc"
      >
        <div
          className="mg-card-overlay-backdrop"
          onClick={triggerSmoothDismiss}
          aria-hidden="true"
        />

        <div
          className={`mg-card-stage ${
            isChance ? 'mg-card-stage--from-left' : 'mg-card-stage--from-right'
          } ${entered ? 'mg-card-stage--entered' : ''} ${
            closing ? 'mg-card-stage--closing' : ''
          }`}
        >
          <div
            className={`mg-card-3d ${flipped ? 'mg-card-3d--flipped' : ''} ${
              isChance ? 'mg-card-3d--chance' : 'mg-card-3d--chest'
            }`}
          >
            {/* Card Back */}
            <div
              className="mg-card-face mg-card-face--back"
              aria-hidden={flipped}
            >
              {backImgFailed ? (
                <div className="mg-card-back-fallback">
                  <span className="mg-card-back-emblem">
                    {isChance ? '?' : '★'}
                  </span>
                  <span className="mg-card-back-title">{deckLabel}</span>
                </div>
              ) : (
                <img
                  src={backSrc}
                  alt={`Mặt sau lá bài ${deckLabel}`}
                  width={320}
                  height={440}
                  className="mg-card-back-img"
                  draggable={false}
                  onError={() => setBackImgFailed(true)}
                />
              )}
            </div>

            {/* Card Front with Golden Metallic Sheen Sweep */}
            <div
              className={`mg-card-face mg-card-face--front ${
                isChance ? 'mg-card-front--chance' : 'mg-card-front--chest'
              } ${flipped ? 'mg-card-face--sheen' : ''}`}
              aria-hidden={!flipped}
            >
              <div className="mg-card-ornate-border">
                <div className="mg-card-header-ribbon">
                  <span className="mg-card-deck-tag">{deckLabel}</span>
                  <span className="mg-card-code-seal">{card.card.id}</span>
                </div>

                <div className="mg-card-crest-wrap" aria-hidden="true">
                  {isChance ? (
                    <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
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
                    <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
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
                  <p className="mg-card-resolved-note">{card.resolvedNoteVi}</p>
                ) : null}

                <button
                  ref={dismissBtnRef}
                  type="button"
                  className="mg-card-dismiss-btn"
                  onClick={triggerSmoothDismiss}
                >
                  Tiếp tục
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

CardFlipOverlay.displayName = 'CardFlipOverlay';
