import React, { useState } from 'react';

import {
  COLOR_GROUP_PALETTES,
  formatVndK,
} from '@/lib/minigame/monopoly/boardData';
import type {
  BoardTileSpec,
  CardDeckType,
  CardSentiment,
} from '@/lib/minigame/monopoly/types';

import { BoardBuildingSprites } from './BoardBuildingSprites';
import { type TileGridSlot, getTileArtworkSrc } from './boardGeometry';

export interface BoardTileCellProps {
  tile: BoardTileSpec;
  slot: TileGridSlot;
  ownerId: string | null;
  ownerColor: string | null;
  ownerName: string | null;
  houses: number;
  hasHotel: boolean;
  mortgaged: boolean;
  hasMonopoly?: boolean;
  isSelected: boolean;
  isActiveLanding: boolean;
  isPendingBuy: boolean;
  /** Non-null ONLY on the actively spotlighted Co Hoi / Khi Van tile to preserve memo isolation. */
  cardSpotlightDeck?: CardDeckType | null;
  cardSpotlightStage?: 'glow' | 'roulette' | 'reveal' | null;
  cardSpotlightSentiment?: CardSentiment | null;
  /** Passed ONLY for Tile 20 (0 for all other 39 tiles) to preserve memo isolation. */
  freeParkingPot: number;
  showFreeParkingPot: boolean;
  reducedMotion?: boolean;
  onSelect: (tileIndex: number) => void;
}

const TileFallbackGlyph: React.FC<{ tile: BoardTileSpec }> = React.memo(
  ({ tile }) => {
    switch (tile.type) {
      case 'go':
        return (
          <svg
            viewBox="0 0 32 32"
            className="mg-tile-fallback-svg"
            aria-hidden="true"
          >
            <path
              d="M5 24L25 8M25 8H15M25 8V18"
              stroke="#B91C1C"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        );
      case 'railroad':
        return (
          <svg
            viewBox="0 0 32 32"
            className="mg-tile-fallback-svg"
            aria-hidden="true"
          >
            <rect
              x="6"
              y="10"
              width="20"
              height="11"
              rx="2.5"
              fill="#14532D"
              stroke="#D4AF37"
              strokeWidth="1.4"
            />
            <circle cx="11" cy="23.5" r="2.5" fill="#1C1917" />
            <circle cx="21" cy="23.5" r="2.5" fill="#1C1917" />
            <rect x="9" y="13" width="5" height="4" rx="1" fill="#FEF08A" />
            <rect x="17" y="13" width="6" height="4" rx="1" fill="#FEF08A" />
          </svg>
        );
      case 'utility':
        return tile.index === 12 ? (
          <svg
            viewBox="0 0 32 32"
            className="mg-tile-fallback-svg"
            aria-hidden="true"
          >
            <path
              d="M17.5 4L8.5 17H16L14.5 28L23.5 15H16L17.5 4Z"
              fill="#F59E0B"
              stroke="#92400E"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 32 32"
            className="mg-tile-fallback-svg"
            aria-hidden="true"
          >
            <path
              d="M16 5C16 5 8 14.5 8 20C8 24.4 11.6 28 16 28C20.4 28 24 24.4 24 20C24 14.5 16 5 16 5Z"
              fill="#0284C7"
              stroke="#0C4A6E"
              strokeWidth="1.4"
            />
          </svg>
        );
      case 'tax':
        return (
          <svg
            viewBox="0 0 32 32"
            className="mg-tile-fallback-svg"
            aria-hidden="true"
          >
            <path
              d="M16 6V26M9 26H23M8 12H24M10 12L7 19H13L10 12ZM22 12L19 19H25L22 12Z"
              stroke="#B45309"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        );
      case 'chance':
        return (
          <span className="mg-tile-glyph-char mg-tile-glyph-char--chance">
            ?
          </span>
        );
      case 'community_chest':
        return (
          <span className="mg-tile-glyph-char mg-tile-glyph-char--chest">
            ★
          </span>
        );
      case 'free_parking':
        return (
          <span className="mg-tile-glyph-char mg-tile-glyph-char--park">P</span>
        );
      case 'go_to_jail':
        return (
          <span className="mg-tile-glyph-char mg-tile-glyph-char--jail">!</span>
        );
      default:
        return null;
    }
  },
);

TileFallbackGlyph.displayName = 'TileFallbackGlyph';

export const BoardTileCell: React.FC<BoardTileCellProps> = React.memo(
  ({
    tile,
    slot,
    ownerId,
    ownerColor,
    ownerName,
    houses,
    hasHotel,
    mortgaged,
    hasMonopoly = false,
    isSelected,
    isActiveLanding,
    isPendingBuy,
    cardSpotlightDeck = null,
    cardSpotlightStage = null,
    cardSpotlightSentiment = null,
    freeParkingPot,
    showFreeParkingPot,
    reducedMotion = false,
    onSelect,
  }) => {
    const [imgFailed, setImgFailed] = useState(false);

    const palette = tile.colorGroup
      ? COLOR_GROUP_PALETTES[tile.colorGroup]
      : null;
    const artSrc = getTileArtworkSrc(tile);
    const isOwned = Boolean(ownerId);
    const isDeckTile =
      tile.type === 'chance' || tile.type === 'community_chest';

    const priceLabel =
      typeof tile.price === 'number'
        ? formatVndK(tile.price)
        : typeof tile.taxAmount === 'number'
          ? `-${formatVndK(tile.taxAmount)}`
          : null;

    const ariaParts = [tile.nameVi];
    if (priceLabel) ariaParts.push(priceLabel);
    if (ownerName) ariaParts.push(`Chủ sở hữu: ${ownerName}`);
    if (hasHotel) ariaParts.push('1 Khách sạn');
    else if (houses > 0) ariaParts.push(`${houses} Nhà`);
    if (mortgaged) ariaParts.push('Đang thế chấp');

    const tileStyle: React.CSSProperties = {
      gridColumn: slot.gridColumn,
      gridRow: slot.gridRow,
      ...(ownerColor ? { '--mg-owner-color': ownerColor } : {}),
      ...(palette
        ? {
            '--mg-group-hex': palette.hex,
            '--mg-group-dark': palette.darkHex,
            '--mg-group-light': palette.lightHex,
          }
        : {}),
    } as React.CSSProperties;

    const spotlightDeckClass =
      cardSpotlightDeck === 'chance'
        ? 'mg-tile--card-spotlight mg-tile--card-spotlight-chance'
        : cardSpotlightDeck === 'community_chest'
          ? 'mg-tile--card-spotlight mg-tile--card-spotlight-chest'
          : '';
    const spotlightStageClass =
      cardSpotlightDeck && cardSpotlightStage
        ? `mg-tile--card-stage-${cardSpotlightStage}`
        : '';
    const spotlightSentimentClass =
      cardSpotlightDeck &&
      cardSpotlightStage === 'reveal' &&
      cardSpotlightSentiment
        ? `mg-tile--card-sentiment-${cardSpotlightSentiment}`
        : '';

    const classNames = [
      'mg-tile',
      `mg-tile--edge-${slot.edge}`,
      `mg-tile--type-${tile.type}`,
      slot.isCorner ? 'mg-tile--corner' : 'mg-tile--side',
      isOwned ? 'mg-tile--owned' : '',
      mortgaged ? 'mg-tile--mortgaged' : '',
      hasMonopoly ? 'mg-tile--monopoly' : '',
      isSelected ? 'mg-tile--selected' : '',
      isActiveLanding ? 'mg-tile--active-landing' : '',
      isPendingBuy ? 'mg-tile--pending-buy' : '',
      spotlightDeckClass,
      spotlightStageClass,
      spotlightSentimentClass,
    ]
      .filter(Boolean)
      .join(' ');

    // Special architectural split layout for Tile 10 (Jail / Just Visiting)
    if (tile.type === 'jail') {
      return (
        <button
          type="button"
          className={classNames}
          style={tileStyle}
          onClick={() => onSelect(tile.index)}
          aria-label={ariaParts.join(' - ')}
          aria-pressed={isSelected}
          data-tile-index={tile.index}
        >
          <span className="mg-jail-visit-left" aria-hidden="true">
            THĂM
          </span>
          <span className="mg-jail-visit-bottom" aria-hidden="true">
            THĂM TÙ
          </span>
          <span className="mg-jail-cell-box">
            {artSrc && !imgFailed ? (
              <img
                src={artSrc}
                alt=""
                width={84}
                height={84}
                loading="eager"
                decoding="async"
                draggable={false}
                className="mg-jail-cell-art"
                onError={() => setImgFailed(true)}
              />
            ) : null}
            <span className="mg-jail-bars-overlay" aria-hidden="true" />
            <span className="mg-jail-cell-label">Ở TÙ</span>
          </span>
        </button>
      );
    }

    // Corner tiles: GO (0), Free Parking (20), Go To Jail (30)
    if (slot.isCorner) {
      return (
        <button
          type="button"
          className={classNames}
          style={tileStyle}
          onClick={() => onSelect(tile.index)}
          aria-label={ariaParts.join(' - ')}
          aria-pressed={isSelected}
          data-tile-index={tile.index}
        >
          <span className="mg-corner-inner">
            <span className="mg-corner-title">
              {tile.type === 'go'
                ? 'BẮT ĐẦU'
                : tile.type === 'free_parking'
                  ? 'ĐỖ XE'
                  : 'VÀO TÙ'}
            </span>
            <span className="mg-corner-art-wrap">
              {artSrc && !imgFailed ? (
                <img
                  src={artSrc}
                  alt=""
                  width={92}
                  height={92}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className="mg-corner-art"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <TileFallbackGlyph tile={tile} />
              )}
            </span>
            {tile.type === 'go' ? (
              <span className="mg-corner-pill mg-corner-pill--go">+2.000K</span>
            ) : tile.type === 'free_parking' &&
              (showFreeParkingPot || freeParkingPot > 0) ? (
              <span className="mg-corner-pill mg-corner-pill--jackpot">
                {formatVndK(freeParkingPot)}
              </span>
            ) : (
              <span
                className={`mg-corner-sub ${
                  tile.type === 'go_to_jail' ? 'mg-corner-sub--jail' : ''
                }`}
              >
                {tile.type === 'free_parking' ? 'MIỄN PHÍ' : 'ĐI TÙ NGAY'}
              </span>
            )}
          </span>
        </button>
      );
    }

    // Side tiles: Property, Railroad, Utility, Tax, Chance, Community Chest
    const isVerticalEdge = slot.edge === 'left' || slot.edge === 'right';
    const buildingOrientation = isVerticalEdge ? 'vertical' : 'horizontal';

    return (
      <button
        type="button"
        className={classNames}
        style={tileStyle}
        onClick={() => onSelect(tile.index)}
        aria-label={ariaParts.join(' - ')}
        aria-pressed={isSelected}
        data-tile-index={tile.index}
      >
        {/* Metallic-bevel Color Band facing the center of the board */}
        {palette ? (
          <span className="mg-tile-band">
            <BoardBuildingSprites
              houses={houses}
              hotel={hasHotel}
              orientation={buildingOrientation}
              reducedMotion={reducedMotion}
            />
            {hasMonopoly && !hasHotel && houses === 0 ? (
              <span
                className="mg-monopoly-crown-dot"
                title="Bộ Độc Quyền"
                aria-hidden="true"
              >
                ★
              </span>
            ) : null}
          </span>
        ) : null}

        {/* Tile Body */}
        <span className="mg-tile-body">
          <span className="mg-tile-name">{tile.shortNameVi}</span>

          {artSrc ? (
            <span
              className={`mg-tile-art-wrap ${
                isDeckTile ? 'mg-tile-art-wrap--card' : ''
              }`}
            >
              {imgFailed ? (
                <TileFallbackGlyph tile={tile} />
              ) : (
                <img
                  src={artSrc}
                  alt=""
                  width={48}
                  height={48}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className={`mg-tile-art ${
                    isDeckTile ? 'mg-tile-art--card' : ''
                  }`}
                  onError={() => setImgFailed(true)}
                />
              )}
            </span>
          ) : null}

          {priceLabel ? (
            <span
              className={`mg-tile-price ${
                tile.type === 'tax' ? 'mg-tile-price--tax' : ''
              }`}
            >
              {priceLabel}
            </span>
          ) : null}
        </span>

        {/* Owner Ribbon along outer edge */}
        {isOwned && ownerColor ? (
          <span
            className="mg-tile-owner-ribbon"
            style={{ backgroundColor: ownerColor }}
            aria-hidden="true"
          />
        ) : null}

        {/* Compositor-only Co Hoi / Khi Van Luminous Beacon Halo & Corner Sparkles */}
        {cardSpotlightDeck ? (
          <span className="mg-tile-spotlight-fx" aria-hidden="true">
            <span className="mg-tile-spotlight-halo" />
            <span className="mg-tile-spotlight-spark mg-tile-spotlight-spark--tl" />
            <span className="mg-tile-spotlight-spark mg-tile-spotlight-spark--tr" />
            <span className="mg-tile-spotlight-spark mg-tile-spotlight-spark--bl" />
            <span className="mg-tile-spotlight-spark mg-tile-spotlight-spark--br" />
          </span>
        ) : null}

        {/* Diagonal crimson Mortgage wax-seal overlay */}
        {mortgaged ? (
          <span className="mg-tile-mortgage-seal" aria-hidden="true">
            <span className="mg-tile-mortgage-stamp">THẾ CHẤP</span>
          </span>
        ) : null}
      </button>
    );
  },
);

BoardTileCell.displayName = 'BoardTileCell';
