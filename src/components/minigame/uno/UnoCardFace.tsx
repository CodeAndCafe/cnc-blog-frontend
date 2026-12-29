'use client';

import { Ban, Layers, RefreshCw } from 'lucide-react';
import React from 'react';

import { getUnoCardBackUrl, UNO_EMBLEM_URLS } from '@/lib/minigame/uno/decks';
import type {
  UnoActiveColor,
  UnoCard,
  UnoCardCode,
  UnoMode,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

export type UnoCardSize = 'xs' | 'sm' | 'md' | 'lg';

export interface UnoCardFaceProps {
  card?: UnoCard;
  faceDown?: boolean;
  mode?: UnoMode;
  size?: UnoCardSize;
  playable?: boolean;
  jumpIn?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  activeColorTint?: UnoActiveColor;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}

const COLOR_NAME_MAP: Record<UnoActiveColor | 'W', string> = {
  R: 'Đỏ',
  Y: 'Vàng',
  G: 'Xanh Lá',
  B: 'Xanh Dương',
  W: 'Đa Sắc',
};

function getCornerLabel(code: UnoCardCode): string {
  switch (code) {
    case 'SKIP':
      return '⊘';
    case 'REV':
      return '⇄';
    case 'D2':
      return '+2';
    case 'SKIPEVERYONE':
      return '⊘⊘';
    case 'DISCARDALL':
      return 'ALL';
    case 'WILD':
      return 'W';
    case 'WD4':
      return '+4';
    case 'WRD4':
      return '⇄+4';
    case 'WD6':
      return '+6';
    case 'WD10':
      return '+10';
    default:
      return code;
  }
}

export function describeUnoCard(card: UnoCard): string {
  const colorName = COLOR_NAME_MAP[card.color];
  switch (card.code) {
    case 'SKIP':
      return `Bỏ Lượt ${colorName}`;
    case 'REV':
      return `Đảo Chiều ${colorName}`;
    case 'D2':
      return `Rút +2 ${colorName}`;
    case 'SKIPEVERYONE':
      return `Bỏ Qua Tất Cả ${colorName}`;
    case 'DISCARDALL':
      return `Bỏ Hết Màu ${colorName}`;
    case 'WILD':
      return 'Wild Đổi Màu';
    case 'WD4':
      return 'Wild +4';
    case 'WRD4':
      return 'Wild Đảo +4';
    case 'WD6':
      return 'Wild +6 No Mercy';
    case 'WD10':
      return 'Wild +10 No Mercy';
    default:
      return `Số ${card.code} ${colorName}`;
  }
}

function renderCenterGlyph(card: UnoCard, size: UnoCardSize) {
  const iconPx =
    size === 'xs' ? 16 : size === 'sm' ? 24 : size === 'lg' ? 44 : 34;

  switch (card.code) {
    case 'WILD':
      return (
        <img
          src={UNO_EMBLEM_URLS.wildPrism}
          alt=""
          width={iconPx}
          height={iconPx}
          aria-hidden="true"
          className="uno-card-emblem"
        />
      );
    case 'WD4':
      return (
        <div className="uno-card-stack-graphic" aria-hidden="true">
          <div className="uno-mini-quad">
            <span className="uno-mq uno-mq--r" />
            <span className="uno-mq uno-mq--y" />
            <span className="uno-mq uno-mq--g" />
            <span className="uno-mq uno-mq--b" />
          </div>
          <span className="uno-card-plus-tag">+4</span>
        </div>
      );
    case 'WRD4':
      return (
        <div className="uno-card-emblem-stack" aria-hidden="true">
          <img
            src={UNO_EMBLEM_URLS.reverseDrawShield}
            alt=""
            width={iconPx}
            height={iconPx}
            className="uno-card-emblem"
          />
          <span className="uno-card-plus-tag uno-card-plus-tag--chaos">
            ⇄+4
          </span>
        </div>
      );
    case 'WD6':
    case 'WD10':
      return (
        <div className="uno-card-emblem-stack" aria-hidden="true">
          <img
            src={UNO_EMBLEM_URLS.noMercySkull}
            alt=""
            width={iconPx}
            height={iconPx}
            className="uno-card-emblem"
          />
          <span className="uno-card-plus-tag uno-card-plus-tag--mercy">
            {card.code === 'WD10' ? '+10' : '+6'}
          </span>
        </div>
      );
    case 'SKIPEVERYONE':
      return (
        <img
          src={UNO_EMBLEM_URLS.skipEveryoneBolt}
          alt=""
          width={iconPx}
          height={iconPx}
          aria-hidden="true"
          className="uno-card-emblem"
        />
      );
    case 'DISCARDALL':
      return (
        <div className="uno-card-emblem-stack" aria-hidden="true">
          <img
            src={UNO_EMBLEM_URLS.chaosVortex}
            alt=""
            width={iconPx}
            height={iconPx}
            className="uno-card-emblem"
          />
          <Layers className="uno-card-micro-icon" />
        </div>
      );
    case 'SKIP':
      return <Ban className="uno-card-svg-glyph" aria-hidden="true" />;
    case 'REV':
      return <RefreshCw className="uno-card-svg-glyph" aria-hidden="true" />;
    case 'D2':
      return (
        <div className="uno-card-d2-glyph" aria-hidden="true">
          <span className="uno-card-d2-pill uno-card-d2-pill--back" />
          <span className="uno-card-d2-pill uno-card-d2-pill--front">+2</span>
        </div>
      );
    default: {
      const needsUnderline = card.code === '6' || card.code === '9';
      return (
        <span
          className={cn(
            'uno-card-number',
            needsUnderline && 'uno-card-number--underlined',
          )}
          aria-hidden="true"
        >
          {card.code}
        </span>
      );
    }
  }
}

export function UnoCardFace({
  card,
  faceDown = false,
  mode = 'classic',
  size = 'md',
  playable = false,
  jumpIn = false,
  dimmed = false,
  selected = false,
  activeColorTint,
  disabled = false,
  ariaLabel,
  className,
  style,
  onClick,
}: UnoCardFaceProps) {
  const isInteractive = Boolean(onClick) && !disabled;

  if (faceDown || !card) {
    const backUrl = getUnoCardBackUrl(mode);
    const content = (
      <>
        <img
          src={backUrl}
          alt=""
          width={192}
          height={288}
          draggable={false}
          className="uno-card-back-img"
        />
        <span className="uno-card-gloss" aria-hidden="true" />
      </>
    );

    if (onClick) {
      return (
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel ?? 'Rút bài UNO'}
          onClick={onClick}
          style={style}
          className={cn(
            'uno-card uno-card--back',
            `uno-card--${size}`,
            playable && 'uno-card--playable',
            isInteractive && 'uno-card--interactive',
            className,
          )}
        >
          {content}
        </button>
      );
    }

    return (
      <div
        style={style}
        aria-hidden="true"
        className={cn(
          'uno-card uno-card--back',
          `uno-card--${size}`,
          className,
        )}
      >
        {content}
      </div>
    );
  }

  const corner = getCornerLabel(card.code);
  const label = ariaLabel ?? describeUnoCard(card);
  const colorClass = `uno-card--color-${card.color.toLowerCase()}`;
  const tintClass =
    card.color === 'W' && activeColorTint
      ? `uno-card--tint-${activeColorTint.toLowerCase()}`
      : '';

  const inner = (
    <>
      <span className="uno-card-frame" aria-hidden="true" />
      <span className="uno-card-gloss" aria-hidden="true" />
      <span className="uno-card-corner uno-card-corner--tl" aria-hidden="true">
        {corner}
      </span>
      <span className="uno-card-oval" aria-hidden="true">
        {renderCenterGlyph(card, size)}
      </span>
      <span className="uno-card-corner uno-card-corner--br" aria-hidden="true">
        {corner}
      </span>
      {jumpIn ? (
        <span className="uno-card-jump-badge" aria-hidden="true">
          ⚡
        </span>
      ) : null}
    </>
  );

  const classes = cn(
    'uno-card',
    `uno-card--${size}`,
    colorClass,
    tintClass,
    playable && 'uno-card--playable',
    jumpIn && 'uno-card--jumpin',
    dimmed && 'uno-card--dimmed',
    selected && 'uno-card--selected',
    isInteractive && 'uno-card--interactive',
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        title={label}
        onClick={onClick}
        style={style}
        className={classes}
      >
        {inner}
      </button>
    );
  }

  return (
    <div aria-label={label} style={style} className={classes}>
      {inner}
    </div>
  );
}
