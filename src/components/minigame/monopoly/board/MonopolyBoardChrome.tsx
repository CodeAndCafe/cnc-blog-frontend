import React, { useState } from 'react';

import type { CardSentiment } from '@/lib/minigame/monopoly/types';

export interface Board3DBoundaryProps {
  onFallback25d?: () => void;
  children: React.ReactNode;
}

interface Board3DBoundaryState {
  hasError: boolean;
}

export class Board3DErrorBoundary extends React.Component<
  Board3DBoundaryProps,
  Board3DBoundaryState
> {
  state: Board3DBoundaryState = { hasError: false };

  static getDerivedStateFromError(): Board3DBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mg-board3d-skeleton" role="status">
          <div className="mg-board3d-skeleton-bezel">
            <div className="mg-board3d-skeleton-arena">
              <p className="mg-board3d-skeleton-title">
                Không thể khởi tạo chế độ 3D WebGL
              </p>
              <p className="mg-board3d-skeleton-sub">
                Chuyển sang góc nhìn 2.5D Studio để tiếp tục mượt mà.
              </p>
              {this.props.onFallback25d ? (
                <button
                  type="button"
                  className="mg-btn-gold"
                  onClick={() => {
                    this.setState({ hasError: false });
                    this.props.onFallback25d?.();
                  }}
                >
                  Chuyển sang 2.5D Nghiêng
                </button>
              ) : null}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const Board3DSkeleton: React.FC = () => (
  <div
    className="mg-board3d-skeleton"
    role="status"
    aria-live="polite"
    aria-label="Đang tải bàn cờ 3D Thực Tế"
  >
    <div className="mg-board3d-skeleton-bezel">
      <span className="mg-bezel-clasp mg-bezel-clasp--tl" aria-hidden="true" />
      <span className="mg-bezel-clasp mg-bezel-clasp--tr" aria-hidden="true" />
      <span className="mg-bezel-clasp mg-bezel-clasp--bl" aria-hidden="true" />
      <span className="mg-bezel-clasp mg-bezel-clasp--br" aria-hidden="true" />
      <div className="mg-board3d-skeleton-arena">
        <span className="mg-board3d-skeleton-ring" aria-hidden="true" />
        <span className="mg-board3d-skeleton-title">AI LÀ TỶ PHÚ? 3D</span>
        <span className="mg-board3d-skeleton-sub">
          Đang dựng bàn cờ 3D Thực Tế...
        </span>
      </div>
    </div>
  </div>
);

export interface StackedCardDeckProps {
  variant: 'chance' | 'chest';
  count: number;
  drawing: boolean;
  spotlightStage?: 'glow' | 'roulette' | 'reveal' | null;
  spotlightSentiment?: CardSentiment | null;
  imgSrc: string;
  label: string;
  badgeText: string;
  fallbackGlyph: string;
}

export const StackedCardDeck: React.FC<StackedCardDeckProps> = React.memo(
  ({
    variant,
    count,
    drawing,
    spotlightStage = null,
    spotlightSentiment = null,
    imgSrc,
    label,
    badgeText,
    fallbackGlyph,
  }) => {
    const [failed, setFailed] = useState(false);
    const isSpotlighted = Boolean(spotlightStage);
    const spotlightClass = isSpotlighted
      ? `mg-deck-stack--spotlight mg-deck-stack--spotlight-${spotlightStage}${
          spotlightStage === 'reveal' && spotlightSentiment
            ? ` mg-deck-stack--sentiment-${spotlightSentiment}`
            : ''
        }`
      : '';

    return (
      <div
        className={`mg-deck-stack mg-deck-stack--${variant} ${
          drawing || isSpotlighted ? 'mg-deck-stack--drawing' : ''
        } ${spotlightClass}`}
        aria-label={`${label}, còn ${count} lá`}
      >
        {isSpotlighted ? (
          <>
            <span className="mg-deck-spotlight-beam" aria-hidden="true" />
            <span className="mg-deck-spotlight-ring" aria-hidden="true" />
          </>
        ) : null}
        <span className="mg-deck-layer mg-deck-layer--4" aria-hidden="true" />
        <span className="mg-deck-layer mg-deck-layer--3" aria-hidden="true" />
        <span className="mg-deck-layer mg-deck-layer--2" aria-hidden="true" />
        <span className="mg-deck-layer mg-deck-layer--1" aria-hidden="true" />
        <div className="mg-deck-top-card">
          {failed ? (
            <span className="mg-deck-fallback">{fallbackGlyph}</span>
          ) : (
            <img
              src={imgSrc}
              alt={label}
              width={120}
              height={80}
              loading="eager"
              decoding="async"
              draggable={false}
              className="mg-deck-img"
              onError={() => setFailed(true)}
            />
          )}
          <span className="mg-deck-badge">
            {badgeText} ({count})
          </span>
        </div>
      </div>
    );
  },
);

StackedCardDeck.displayName = 'StackedCardDeck';
