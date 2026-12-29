'use client';

import {
  ArrowDownToLine,
  ArrowUpDown,
  Ban,
  Bomb,
  Cat,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  FastForward,
  Gift,
  Layers,
  Radiation,
  RefreshCw,
  Shield,
  Shovel,
  Shuffle,
  SkipForward,
  Sparkles,
  Swords,
} from 'lucide-react';
import React from 'react';

import {
  type KittensCard,
  type KittensDisplayCardCode,
  type KittensMode,
  getKittensCardBackUrl,
  getKittensCardSpec,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

export type KittensCardSize = 'xs' | 'sm' | 'md' | 'lg';

export interface KittensCardFaceProps {
  card?: KittensCard;
  faceDown?: boolean;
  mode?: KittensMode;
  size?: KittensCardSize;
  playable?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  onDoubleClick?: () => void;
}

function renderCardVectorIcon(code: KittensDisplayCardCode) {
  switch (code) {
    case 'exploding_kitten':
      return <Bomb className="ek-card-vector-icon" aria-hidden="true" />;
    case 'imploding_kitten':
      return <Radiation className="ek-card-vector-icon" aria-hidden="true" />;
    case 'defuse':
      return <Shield className="ek-card-vector-icon" aria-hidden="true" />;
    case 'nope':
      return <Ban className="ek-card-vector-icon" aria-hidden="true" />;
    case 'attack':
      return <Swords className="ek-card-vector-icon" aria-hidden="true" />;
    case 'targeted_attack':
      return <Crosshair className="ek-card-vector-icon" aria-hidden="true" />;
    case 'skip':
      return <SkipForward className="ek-card-vector-icon" aria-hidden="true" />;
    case 'super_skip':
      return <FastForward className="ek-card-vector-icon" aria-hidden="true" />;
    case 'reverse':
      return <RefreshCw className="ek-card-vector-icon" aria-hidden="true" />;
    case 'favor':
      return <Gift className="ek-card-vector-icon" aria-hidden="true" />;
    case 'shuffle':
      return <Shuffle className="ek-card-vector-icon" aria-hidden="true" />;
    case 'see_future':
      return <Eye className="ek-card-vector-icon" aria-hidden="true" />;
    case 'alter_future':
      return <Sparkles className="ek-card-vector-icon" aria-hidden="true" />;
    case 'draw_bottom':
      return (
        <ArrowDownToLine className="ek-card-vector-icon" aria-hidden="true" />
      );
    case 'swap_top_bottom':
      return <ArrowUpDown className="ek-card-vector-icon" aria-hidden="true" />;
    case 'bury':
      return <Shovel className="ek-card-vector-icon" aria-hidden="true" />;
    case 'catomic_bomb':
      return <Radiation className="ek-card-vector-icon" aria-hidden="true" />;
    case 'curse_cat_butt':
      return <EyeOff className="ek-card-vector-icon" aria-hidden="true" />;
    case 'streaking_kitten':
      return <Layers className="ek-card-vector-icon" aria-hidden="true" />;
    case 'blind':
      return <EyeOff className="ek-card-vector-icon" aria-hidden="true" />;
    default:
      return <Cat className="ek-card-vector-icon" aria-hidden="true" />;
  }
}

export function describeKittensCard(card: KittensCard): string {
  const spec = getKittensCardSpec(card.code);
  if (card.code === 'imploding_kitten' && card.faceUp) {
    return `${spec.nameVi} (ĐANG NGỬA - NỔ TỨC THÌ!)`;
  }
  return `${spec.nameVi}: ${spec.shortDescVi}`;
}

export function KittensCardFace({
  card,
  faceDown = false,
  mode = 'classic',
  size = 'md',
  playable = false,
  selected = false,
  dimmed = false,
  disabled = false,
  ariaLabel,
  className,
  style,
  onClick,
  onDoubleClick,
}: KittensCardFaceProps) {
  const isInteractive = Boolean(onClick) && !disabled;

  if (faceDown || !card) {
    const backUrl = getKittensCardBackUrl(mode);
    const content = (
      <>
        <img
          src={backUrl}
          alt=""
          width={192}
          height={288}
          draggable={false}
          className="ek-card-back-img"
        />
        <span className="ek-card-gloss" aria-hidden="true" />
      </>
    );

    if (onClick) {
      return (
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel ?? 'Rút bài Mèo Nổ'}
          onClick={onClick}
          style={style}
          className={cn(
            'ek-card ek-card--back',
            `ek-card--${size}`,
            playable && 'ek-card--playable',
            isInteractive && 'ek-card--interactive',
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
        className={cn('ek-card ek-card--back', `ek-card--${size}`, className)}
      >
        {content}
      </div>
    );
  }

  const isBlind = card.code === 'blind' || Boolean(card.blindHidden);
  const spec = getKittensCardSpec(isBlind ? 'blind' : card.code);
  const label = ariaLabel ?? describeKittensCard(card);
  const isArmedImploding =
    card.code === 'imploding_kitten' && Boolean(card.faceUp);
  const catClass = isBlind
    ? 'ek-card--cat-blind'
    : `ek-card--cat-${spec.category}`;
  const iconSize =
    size === 'xs' ? 28 : size === 'sm' ? 40 : size === 'lg' ? 66 : 52;

  const inner = (
    <>
      <span className="ek-card-frame" aria-hidden="true" />
      <span className="ek-card-gloss" aria-hidden="true" />

      {/* Top badge bar */}
      <span className="ek-card-header" aria-hidden="true">
        <span
          className="ek-card-glyph-pill"
          style={{ backgroundColor: spec.accentColor }}
        >
          {isArmedImploding ? 'NGỬA!' : spec.glyph}
        </span>
      </span>

      {/* Center artwork medallion */}
      <span className="ek-card-art-well" aria-hidden="true">
        {!isBlind && spec.artUrl ? (
          <img
            src={spec.artUrl}
            alt=""
            width={iconSize}
            height={iconSize}
            draggable={false}
            className="ek-card-emblem"
          />
        ) : (
          <span
            className="ek-card-vector-well"
            style={{ backgroundColor: spec.accentColor }}
          >
            {renderCardVectorIcon(isBlind ? 'blind' : card.code)}
          </span>
        )}
      </span>

      {/* Card Title Footer */}
      <span className="ek-card-footer" aria-hidden="true">
        <span className="ek-card-title">{spec.nameVi}</span>
      </span>

      {selected ? (
        <span className="ek-card-selected-check" aria-hidden="true">
          <Check className="h-3.5 w-3.5" />
        </span>
      ) : null}

      {isArmedImploding ? (
        <span className="ek-card-armed-ribbon" aria-hidden="true">
          KHÔNG THỂ GỠ!
        </span>
      ) : null}
    </>
  );

  const classes = cn(
    'ek-card',
    `ek-card--${size}`,
    catClass,
    isArmedImploding && 'ek-card--armed-imploding',
    playable && 'ek-card--playable',
    selected && 'ek-card--selected',
    dimmed && 'ek-card--dimmed',
    isInteractive && 'ek-card--interactive',
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-pressed={selected || undefined}
        title={label}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        style={style}
        className={classes}
      >
        {inner}
      </button>
    );
  }

  return (
    <div aria-label={label} title={label} style={style} className={classes}>
      {inner}
    </div>
  );
}
