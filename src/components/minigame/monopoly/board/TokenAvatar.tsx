import React, { useState } from 'react';

import { TOKEN_BY_ID } from '@/lib/minigame/monopoly/boardData';
import type { TokenId } from '@/lib/minigame/monopoly/types';

import { BOARD_MEDIA } from './boardGeometry';

export interface TokenAvatarProps {
  tokenId: TokenId;
  playerColor?: string;
  size?: number;
  className?: string;
  label?: string;
}

export const TokenVectorFallback: React.FC<{
  tokenId: TokenId;
  size: number;
}> = React.memo(({ tokenId, size }) => {
  const iconSize = Math.round(size * 0.68);
  switch (tokenId) {
    case 'nonla':
      return (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M18 6L32 23H4L18 6Z"
            fill="#E7C26B"
            stroke="#7C4A12"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M10 23C11.5 27.5 14.5 29.5 18 29.5C21.5 29.5 24.5 27.5 26 23"
            stroke="#B91C1C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="9"
            y1="18"
            x2="27"
            y2="18"
            stroke="#9A661B"
            strokeWidth="1"
          />
        </svg>
      );
    case 'xichlo':
      return (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="10"
            cy="25"
            r="5"
            stroke="#D4AF37"
            strokeWidth="2.2"
            fill="#1F2937"
          />
          <circle
            cx="26"
            cy="25"
            r="4.5"
            stroke="#D4AF37"
            strokeWidth="2.2"
            fill="#1F2937"
          />
          <path
            d="M7 18H18L22 25M12 18L15 11H21M18 18L25 16"
            stroke="#F3D98B"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'dragon':
      return (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8 26C9 20 14 21 15 15C16 10 21 7 27 9C24 12 24 15 27 17C22 18 20 21 21 26C17 24 13 27 8 26Z"
            fill="#EAB308"
            stroke="#991B1B"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="22.5" cy="11.5" r="1.4" fill="#991B1B" />
        </svg>
      );
    case 'coffee':
      return (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="10"
            y="12"
            width="14"
            height="12"
            rx="2"
            fill="#D4AF37"
            stroke="#5B2D0C"
            strokeWidth="1.6"
          />
          <path
            d="M8 24H26M9 12H25M14 9H20"
            stroke="#78350F"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M24 15H27C28.5 15 28.5 21 27 21H24"
            stroke="#D4AF37"
            strokeWidth="1.8"
          />
          <rect
            x="11"
            y="25.5"
            width="12"
            height="3.5"
            rx="1.5"
            fill="#451A03"
          />
        </svg>
      );
    case 'lotus':
      return (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M18 7C21 12 22 17 18 24C14 17 15 12 18 7Z"
            fill="#F472B6"
            stroke="#9D174D"
            strokeWidth="1.3"
          />
          <path
            d="M18 24C12 22 8 18 8 13C12 14 15 17 18 24Z"
            fill="#FBCFE8"
            stroke="#9D174D"
            strokeWidth="1.3"
          />
          <path
            d="M18 24C24 22 28 18 28 13C24 14 21 17 18 24Z"
            fill="#FBCFE8"
            stroke="#9D174D"
            strokeWidth="1.3"
          />
          <ellipse cx="18" cy="26.5" rx="10" ry="2.5" fill="#D4AF37" />
        </svg>
      );
    case 'vespa':
      return (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="10.5"
            cy="25.5"
            r="4"
            fill="#1F2937"
            stroke="#D4AF37"
            strokeWidth="1.8"
          />
          <circle
            cx="25.5"
            cy="25.5"
            r="4"
            fill="#1F2937"
            stroke="#D4AF37"
            strokeWidth="1.8"
          />
          <path
            d="M8 22C10 17 15 17 19 20H24L22 12H26"
            stroke="#34D399"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="26.5" cy="12" r="2" fill="#FDE68A" />
        </svg>
      );
  }
});

TokenVectorFallback.displayName = 'TokenVectorFallback';

export const TokenAvatar: React.FC<TokenAvatarProps> = React.memo(
  ({ tokenId, playerColor, size = 40, className = '', label }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const spec = TOKEN_BY_ID[tokenId] ?? TOKEN_BY_ID.nonla;
    const accent = playerColor ?? spec.accentColor;
    const imgSrc = BOARD_MEDIA.tokens[tokenId] ?? spec.imagePath;
    const altText = label ?? spec.nameVi;

    return (
      <span
        className={`mg-token-avatar ${className}`.trim()}
        style={
          {
            width: `${size}px`,
            height: `${size}px`,
            '--mg-token-accent': accent,
          } as React.CSSProperties
        }
        title={altText}
        aria-label={altText}
      >
        <span className="mg-token-avatar-ring" aria-hidden="true" />
        {imgFailed ? (
          <TokenVectorFallback tokenId={tokenId} size={size} />
        ) : (
          <img
            src={imgSrc}
            alt={altText}
            width={size}
            height={size}
            loading="eager"
            decoding="async"
            draggable={false}
            className="mg-token-avatar-img"
            onError={() => setImgFailed(true)}
          />
        )}
      </span>
    );
  },
);

TokenAvatar.displayName = 'TokenAvatar';
