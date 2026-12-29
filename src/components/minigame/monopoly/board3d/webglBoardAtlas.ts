import {
  BOARD_TILES,
  COLOR_GROUP_PALETTES,
  formatVndK,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import type {
  BoardTileSpec,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';

import {
  BOARD_HALF_WORLD,
  BOARD_SIZE_WORLD,
  computeMonopolyMap,
  CORNER_WORLD,
  DICE_TRAY_RADIUS_WORLD,
  TILE_WORLD_RECTS,
} from './board3dTypes';
import {
  BOARD_MEDIA,
  getPlayerAccentColor,
  getTileArtworkSrc,
} from '../board/boardGeometry';

/* ============================================================================
 * Shared Image Asset Preloader Cache
 * ========================================================================== */

export interface BoardAssetCache {
  images: Map<string, HTMLImageElement>;
  version: number;
  subscribe: (listener: () => void) => () => void;
  get: (src: string | null) => HTMLImageElement | null;
}

const ALL_PRELOAD_SRCS: readonly string[] = [
  BOARD_MEDIA.boardCenter,
  BOARD_MEDIA.cornerGo,
  BOARD_MEDIA.cornerJail,
  BOARD_MEDIA.cornerParking,
  BOARD_MEDIA.cornerGoToJail,
  BOARD_MEDIA.deckChance,
  BOARD_MEDIA.deckChest,
  BOARD_MEDIA.tileStation,
  BOARD_MEDIA.tileElectric,
  BOARD_MEDIA.tileWater,
  BOARD_MEDIA.tileTax,
  BOARD_MEDIA.tokens.nonla,
  BOARD_MEDIA.tokens.xichlo,
  BOARD_MEDIA.tokens.dragon,
  BOARD_MEDIA.tokens.coffee,
  BOARD_MEDIA.tokens.lotus,
  BOARD_MEDIA.tokens.vespa,
];

let sharedAssetCache: BoardAssetCache | null = null;

export function getBoardAssetCache(): BoardAssetCache {
  if (sharedAssetCache) return sharedAssetCache;

  const images = new Map<string, HTMLImageElement>();
  const listeners = new Set<() => void>();
  let version = 0;

  const notify = () => {
    version += 1;
    cache.version = version;
    listeners.forEach((fn) => fn());
  };

  const cache: BoardAssetCache = {
    images,
    version: 0,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get: (src) => {
      if (!src) return null;
      const img = images.get(src);
      if (img && img.complete && img.naturalWidth > 0) return img;
      return null;
    },
  };

  if (typeof Image !== 'undefined') {
    for (const src of ALL_PRELOAD_SRCS) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => notify();
      img.onerror = () => {
        // Silently rely on crisp Canvas2D vector fallback
      };
      img.src = src;
      images.set(src, img);
    }
  }

  sharedAssetCache = cache;
  return cache;
}

/* ============================================================================
 * Dirty-Key Signature (Re-Bake ONLY When Board Overlay State Actually Changes)
 * ========================================================================== */

export function computeBoardAtlasSignature(
  gameState: MonopolyGameState,
  isDark: boolean,
  assetVersion: number,
  resolution: number,
): string {
  const propParts: string[] = [];
  for (let i = 0; i < 40; i += 1) {
    const p = gameState.properties[i];
    if (!p) continue;
    if (p.ownerId || p.mortgaged) {
      propParts.push(`${i}:${p.ownerId ?? ''}:${p.mortgaged ? 1 : 0}`);
    }
  }
  return [
    resolution,
    isDark ? 'D' : 'L',
    assetVersion,
    gameState.turnNumber,
    gameState.freeParkingPot,
    gameState.rules.freeParkingPot ? 1 : 0,
    gameState.bankHousesRemaining,
    gameState.bankHotelsRemaining,
    propParts.join(','),
  ].join('|');
}

/* ============================================================================
 * Crisp Dynamic 2048px / 1024px Vietnamese Monopoly Board Texture Baker
 * ========================================================================== */

function worldToPx(v: number, size: number): number {
  return ((v + BOARD_HALF_WORLD) / BOARD_SIZE_WORLD) * size;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
): void {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !cur) {
      cur = test;
    } else {
      lines.push(cur);
      cur = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  }
  const startY = cy - (lines.length - 1) * lineHeight * 0.5;
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], cx, startY + i * lineHeight, maxWidth);
  }
}

function drawFallbackGlyph(
  ctx: CanvasRenderingContext2D,
  tile: BoardTileSpec,
  cx: number,
  cy: number,
  radius: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (tile.type === 'chance') {
    ctx.fillStyle = '#D97706';
    ctx.font = `900 ${Math.round(radius * 1.65)}px Inter, system-ui, sans-serif`;
    ctx.fillText('?', 0, 2);
  } else if (tile.type === 'community_chest') {
    ctx.fillStyle = '#0284C7';
    ctx.font = `900 ${Math.round(radius * 1.5)}px Inter, system-ui, sans-serif`;
    ctx.fillText('★', 0, 2);
  } else if (tile.type === 'railroad') {
    ctx.fillStyle = '#14532D';
    drawRoundedRect(
      ctx,
      -radius * 0.72,
      -radius * 0.42,
      radius * 1.44,
      radius * 0.84,
      radius * 0.18,
    );
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-radius * 0.48, -radius * 0.22, radius * 0.4, radius * 0.34);
    ctx.fillRect(radius * 0.08, -radius * 0.22, radius * 0.4, radius * 0.34);
  } else if (tile.type === 'utility') {
    ctx.fillStyle = tile.index === 12 ? '#D97706' : '#0284C7';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(radius * 0.9)}px Inter, system-ui, sans-serif`;
    ctx.fillText(tile.index === 12 ? '⚡' : '💧', 0, 1);
  } else if (tile.type === 'tax') {
    ctx.fillStyle = '#B45309';
    ctx.font = `900 ${Math.round(radius * 1.35)}px Inter, system-ui, sans-serif`;
    ctx.fillText('₫', 0, 2);
  } else if (tile.type === 'go') {
    ctx.strokeStyle = '#B91C1C';
    ctx.lineWidth = Math.max(3, radius * 0.18);
    ctx.beginPath();
    ctx.moveTo(radius * 0.6, 0);
    ctx.lineTo(-radius * 0.6, 0);
    ctx.moveTo(-radius * 0.2, -radius * 0.38);
    ctx.lineTo(-radius * 0.6, 0);
    ctx.lineTo(-radius * 0.2, radius * 0.38);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInnerArena(
  ctx: CanvasRenderingContext2D,
  size: number,
  gameState: MonopolyGameState,
  assets: BoardAssetCache,
): void {
  const cornerPx = (CORNER_WORLD / BOARD_SIZE_WORLD) * size;
  const innerSize = size - cornerPx * 2;
  const ix = cornerPx;
  const iy = cornerPx;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Deep imperial emerald-jade lacquer gradient
  const grad = ctx.createRadialGradient(
    cx,
    cy,
    innerSize * 0.08,
    cx,
    cy,
    innerSize * 0.72,
  );
  grad.addColorStop(0, '#1B664E');
  grad.addColorStop(0.55, '#114434');
  grad.addColorStop(1, '#08251C');
  ctx.fillStyle = grad;
  ctx.fillRect(ix, iy, innerSize, innerSize);

  // Subtle board-center artwork blended harmoniously
  const centerArt = assets.get(BOARD_MEDIA.boardCenter);
  if (centerArt) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, innerSize, innerSize);
    ctx.clip();
    ctx.globalAlpha = 0.42;
    ctx.drawImage(centerArt, ix, iy, innerSize, innerSize);
    ctx.restore();
  }

  // Ornamental double antique-gold inner filigree border
  const inset = size * 0.012;
  ctx.strokeStyle = 'rgba(218, 178, 72, 0.72)';
  ctx.lineWidth = Math.max(2, size * 0.0028);
  ctx.strokeRect(
    ix + inset,
    iy + inset,
    innerSize - inset * 2,
    innerSize - inset * 2,
  );
  ctx.strokeStyle = 'rgba(245, 223, 148, 0.35)';
  ctx.lineWidth = Math.max(1.2, size * 0.0014);
  ctx.strokeRect(
    ix + inset * 1.9,
    iy + inset * 1.9,
    innerSize - inset * 3.8,
    innerSize - inset * 3.8,
  );

  // Top luxury emblem banner
  const plaqueW = innerSize * 0.54;
  const plaqueH = innerSize * 0.125;
  const plaqueX = cx - plaqueW * 0.5;
  const plaqueY = iy + innerSize * 0.045;
  const plaqueGrad = ctx.createLinearGradient(
    plaqueX,
    plaqueY,
    plaqueX,
    plaqueY + plaqueH,
  );
  plaqueGrad.addColorStop(0, 'rgba(14, 52, 40, 0.92)');
  plaqueGrad.addColorStop(1, 'rgba(7, 29, 22, 0.95)');
  drawRoundedRect(ctx, plaqueX, plaqueY, plaqueW, plaqueH, size * 0.012);
  ctx.fillStyle = plaqueGrad;
  ctx.fill();
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = Math.max(2, size * 0.0022);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F7E39C';
  ctx.font = `900 ${Math.round(size * 0.025)}px Inter, system-ui, sans-serif`;
  ctx.fillText('AI LÀ TỶ PHÚ?', cx, plaqueY + plaqueH * 0.38);

  ctx.fillStyle = 'rgba(245, 232, 195, 0.86)';
  ctx.font = `600 ${Math.round(size * 0.0118)}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    `CỜ TỶ PHÚ VIỆT NAM · LƯỢT ${gameState.turnNumber}`,
    cx,
    plaqueY + plaqueH * 0.74,
  );

  // Bottom bank supply & Free Parking jackpot strip
  const pillW = innerSize * 0.56;
  const pillH = innerSize * 0.068;
  const pillX = cx - pillW * 0.5;
  const pillY = iy + innerSize - pillH - innerSize * 0.045;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH * 0.5);
  ctx.fillStyle = 'rgba(7, 27, 21, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
  ctx.lineWidth = Math.max(1.5, size * 0.0018);
  ctx.stroke();

  const showPot =
    gameState.rules.freeParkingPot || gameState.freeParkingPot > 0;
  const supplyText = showPot
    ? `${gameState.bankHousesRemaining}/${MONOPOLY_CONSTANTS.MAX_BANK_HOUSES} Nhà · ${gameState.bankHotelsRemaining}/${MONOPOLY_CONSTANTS.MAX_BANK_HOTELS} KS · Quỹ ${formatVndK(gameState.freeParkingPot)}`
    : `${gameState.bankHousesRemaining}/${MONOPOLY_CONSTANTS.MAX_BANK_HOUSES} Nhà · ${gameState.bankHotelsRemaining}/${MONOPOLY_CONSTANTS.MAX_BANK_HOTELS} Khách sạn`;

  ctx.fillStyle = '#F5DF94';
  ctx.font = `700 ${Math.round(size * 0.0115)}px Inter, system-ui, sans-serif`;
  ctx.fillText(supplyText, cx, pillY + pillH * 0.52, pillW * 0.92);

  // Central emerald-velvet circular dice felt tray
  const trayR = (DICE_TRAY_RADIUS_WORLD / BOARD_SIZE_WORLD) * size;
  const feltGrad = ctx.createRadialGradient(
    cx,
    cy,
    trayR * 0.12,
    cx,
    cy,
    trayR,
  );
  feltGrad.addColorStop(0, '#1B6B50');
  feltGrad.addColorStop(0.76, '#0E4332');
  feltGrad.addColorStop(1, '#07271D');
  ctx.beginPath();
  ctx.arc(cx, cy, trayR, 0, Math.PI * 2);
  ctx.fillStyle = feltGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(245, 223, 148, 0.52)';
  ctx.lineWidth = Math.max(1.6, size * 0.002);
  ctx.beginPath();
  ctx.arc(cx, cy, trayR * 0.91, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCornerTile(
  ctx: CanvasRenderingContext2D,
  tile: BoardTileSpec,
  x: number,
  y: number,
  w: number,
  h: number,
  size: number,
  gameState: MonopolyGameState,
  assets: BoardAssetCache,
): void {
  const art = assets.get(getTileArtworkSrc(tile));

  // Architectural split layout for Tile 10 (Jail / Just Visiting)
  if (tile.type === 'jail') {
    ctx.fillStyle = '#F7EFE0';
    ctx.fillRect(x, y, w, h);

    // Inner orange-lacquer Jail cell (top-right 66% of Tile 10)
    const cellW = w * 0.66;
    const cellH = h * 0.66;
    const cellX = x + w - cellW;
    const cellY = y;

    const cellGrad = ctx.createLinearGradient(
      cellX,
      cellY,
      cellX + cellW,
      cellY + cellH,
    );
    cellGrad.addColorStop(0, '#EA580C');
    cellGrad.addColorStop(1, '#9A3412');
    ctx.fillStyle = cellGrad;
    ctx.fillRect(cellX, cellY, cellW, cellH);

    if (art) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(art, cellX + 4, cellY + 4, cellW - 8, cellH - 8);
      ctx.restore();
    }

    // Iron bars across the inner cell
    ctx.strokeStyle = 'rgba(24, 24, 27, 0.85)';
    ctx.lineWidth = Math.max(2, size * 0.0028);
    for (let i = 1; i <= 4; i += 1) {
      const bx = cellX + (cellW * i) / 5;
      ctx.beginPath();
      ctx.moveTo(bx, cellY + 2);
      ctx.lineTo(bx, cellY + cellH - 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = Math.max(2, size * 0.0025);
    ctx.strokeRect(cellX, cellY, cellW, cellH);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF7ED';
    ctx.font = `900 ${Math.round(w * 0.14)}px Inter, system-ui, sans-serif`;
    ctx.fillText('Ở TÙ', cellX + cellW * 0.5, cellY + cellH * 0.82);

    // Outer L-walkway: THAM TU
    ctx.fillStyle = '#57534E';
    ctx.font = `800 ${Math.round(w * 0.11)}px Inter, system-ui, sans-serif`;
    ctx.fillText('THĂM TÙ', x + w * 0.58, y + h * 0.84);

    ctx.save();
    ctx.translate(x + w * 0.17, y + h * 0.42);
    ctx.rotate(-Math.PI * 0.5);
    ctx.fillText('THĂM', 0, 0);
    ctx.restore();
    return;
  }

  // GO (0), Free Parking (20), Go To Jail (30)
  const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  bgGrad.addColorStop(0, '#FDF8EC');
  bgGrad.addColorStop(1, '#EFE3C6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  const cx = x + w * 0.5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const title =
    tile.type === 'go'
      ? 'BẮT ĐẦU'
      : tile.type === 'free_parking'
        ? 'ĐỖ XE'
        : 'VÀO TÙ';

  ctx.fillStyle = tile.type === 'go_to_jail' ? '#991B1B' : '#1C1917';
  ctx.font = `900 ${Math.round(w * 0.13)}px Inter, system-ui, sans-serif`;
  ctx.fillText(title, cx, y + h * 0.15, w * 0.9);

  const artSize = w * 0.48;
  if (art) {
    ctx.save();
    drawRoundedRect(
      ctx,
      cx - artSize * 0.5,
      y + h * 0.25,
      artSize,
      artSize,
      artSize * 0.14,
    );
    ctx.clip();
    ctx.drawImage(art, cx - artSize * 0.5, y + h * 0.25, artSize, artSize);
    ctx.restore();
  } else {
    drawFallbackGlyph(ctx, tile, cx, y + h * 0.49, artSize * 0.48);
  }

  const showPot =
    gameState.rules.freeParkingPot || gameState.freeParkingPot > 0;
  if (tile.type === 'go') {
    const pw = w * 0.72;
    const ph = h * 0.16;
    drawRoundedRect(ctx, cx - pw * 0.5, y + h * 0.79, pw, ph, ph * 0.5);
    ctx.fillStyle = '#0F5132';
    ctx.fill();
    ctx.fillStyle = '#F7E39C';
    ctx.font = `800 ${Math.round(w * 0.105)}px Inter, system-ui, sans-serif`;
    ctx.fillText('+2.000K', cx, y + h * 0.875);
  } else if (tile.type === 'free_parking' && showPot) {
    const pw = w * 0.76;
    const ph = h * 0.16;
    drawRoundedRect(ctx, cx - pw * 0.5, y + h * 0.79, pw, ph, ph * 0.5);
    ctx.fillStyle = '#92400E';
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.font = `800 ${Math.round(w * 0.1)}px Inter, system-ui, sans-serif`;
    ctx.fillText(formatVndK(gameState.freeParkingPot), cx, y + h * 0.875);
  } else {
    ctx.fillStyle = tile.type === 'go_to_jail' ? '#B91C1C' : '#57534E';
    ctx.font = `800 ${Math.round(w * 0.102)}px Inter, system-ui, sans-serif`;
    ctx.fillText(
      tile.type === 'free_parking' ? 'MIỄN PHÍ' : 'ĐI TÙ NGAY',
      cx,
      y + h * 0.86,
      w * 0.9,
    );
  }
}

function drawSideTile(
  ctx: CanvasRenderingContext2D,
  tile: BoardTileSpec,
  edge: 'bottom' | 'left' | 'top' | 'right',
  x: number,
  y: number,
  w: number,
  h: number,
  ownerColor: string | null,
  hasMonopoly: boolean,
  isMortgaged: boolean,
  assets: BoardAssetCache,
): void {
  // Orient tile into canonical upright local coords: width = tileW, height = tileH
  // Top (local y = 0) ALWAYS faces the inner arena; bottom (local y = tileH) faces outer rim.
  const isHorizEdge = edge === 'bottom' || edge === 'top';
  const tileW = isHorizEdge ? w : h;
  const tileH = isHorizEdge ? h : w;

  ctx.save();
  ctx.translate(x + w * 0.5, y + h * 0.5);
  if (edge === 'top') ctx.rotate(Math.PI);
  else if (edge === 'left') ctx.rotate(Math.PI * 0.5);
  else if (edge === 'right') ctx.rotate(-Math.PI * 0.5);

  const lx = -tileW * 0.5;
  const ly = -tileH * 0.5;

  // Warm ivory collector cardstock base
  const bg = ctx.createLinearGradient(0, ly, 0, ly + tileH);
  bg.addColorStop(0, isMortgaged ? '#E4D8BF' : '#FBF6E8');
  bg.addColorStop(1, isMortgaged ? '#D7C8AA' : '#F1E6CE');
  ctx.fillStyle = bg;
  ctx.fillRect(lx, ly, tileW, tileH);

  // Subtle owner color wash along lower edge
  if (ownerColor) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = ownerColor;
    ctx.fillRect(lx, ly + tileH * 0.72, tileW, tileH * 0.28);
    ctx.restore();
  }

  const palette = tile.colorGroup
    ? COLOR_GROUP_PALETTES[tile.colorGroup]
    : null;
  let bodyTop = ly + tileH * 0.05;

  // Glossy color-group band facing the center arena
  if (palette) {
    const bandH = tileH * 0.245;
    const bandGrad = ctx.createLinearGradient(0, ly, 0, ly + bandH);
    bandGrad.addColorStop(0, palette.hex);
    bandGrad.addColorStop(1, palette.darkHex);
    ctx.fillStyle = bandGrad;
    ctx.fillRect(lx, ly, tileW, bandH);

    // Top specular glass highlight inside color band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(lx, ly, tileW, bandH * 0.34);

    // Crisp gold divider under color band
    ctx.fillStyle = '#B88D28';
    ctx.fillRect(lx, ly + bandH - 2, tileW, 2.5);

    if (hasMonopoly) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.round(bandH * 0.62)}px Inter, system-ui, sans-serif`;
      ctx.fillText('★', 0, ly + bandH * 0.52);
    }

    bodyTop = ly + bandH + tileH * 0.03;
  }

  const bodyBottom = ly + tileH - (ownerColor ? tileH * 0.085 : tileH * 0.04);
  const bodyH = bodyBottom - bodyTop;
  const art = assets.get(getTileArtworkSrc(tile));
  const priceLabel =
    typeof tile.price === 'number'
      ? formatVndK(tile.price)
      : typeof tile.taxAmount === 'number'
        ? `-${formatVndK(tile.taxAmount)}`
        : null;

  // Tile landmark title (crisp Vietnamese diacritics!)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1C1917';
  const titleFontPx = Math.max(12, Math.round(tileW * 0.148));
  ctx.font = `800 ${titleFontPx}px Inter, system-ui, sans-serif`;

  if (palette) {
    drawWrappedText(
      ctx,
      tile.shortNameVi,
      0,
      bodyTop + bodyH * 0.34,
      tileW * 0.9,
      titleFontPx * 1.24,
      2,
    );
  } else {
    drawWrappedText(
      ctx,
      tile.shortNameVi,
      0,
      bodyTop + bodyH * 0.14,
      tileW * 0.92,
      titleFontPx * 1.18,
      2,
    );

    const iconSize = Math.min(tileW * 0.64, bodyH * 0.44);
    const iconY = bodyTop + bodyH * 0.53;
    if (art) {
      ctx.save();
      drawRoundedRect(
        ctx,
        -iconSize * 0.5,
        iconY - iconSize * 0.5,
        iconSize,
        iconSize,
        iconSize * 0.14,
      );
      ctx.clip();
      ctx.drawImage(
        art,
        -iconSize * 0.5,
        iconY - iconSize * 0.5,
        iconSize,
        iconSize,
      );
      ctx.restore();
    } else {
      drawFallbackGlyph(ctx, tile, 0, iconY, iconSize * 0.52);
    }
  }

  // Price or Tax label
  if (priceLabel) {
    const priceFontPx = Math.max(11, Math.round(tileW * 0.138));
    ctx.font = `800 ${priceFontPx}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = tile.type === 'tax' ? '#B91C1C' : '#3F3A34';
    ctx.fillText(priceLabel, 0, bodyBottom - priceFontPx * 0.58, tileW * 0.92);
  }

  // Owner color ribbon along the outer rim
  if (ownerColor) {
    const ribH = tileH * 0.068;
    ctx.fillStyle = ownerColor;
    ctx.fillRect(lx + 1, ly + tileH - ribH, tileW - 2, ribH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(lx + 1, ly + tileH - ribH, tileW - 2, ribH * 0.32);
  }

  // Diagonal crimson wax-seal mortgage stamp ("THE CHAP")
  if (isMortgaged) {
    ctx.save();
    ctx.fillStyle = 'rgba(28, 22, 18, 0.24)';
    ctx.fillRect(lx, ly, tileW, tileH);
    ctx.rotate(-0.48);
    const sw = tileW * 0.96;
    const sh = Math.max(18, tileW * 0.24);
    drawRoundedRect(ctx, -sw * 0.5, -sh * 0.5, sw, sh, 4);
    ctx.fillStyle = 'rgba(153, 27, 27, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#FECACA';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FEF2F2';
    ctx.font = `900 ${Math.round(sh * 0.56)}px Inter, system-ui, sans-serif`;
    ctx.fillText('THẾ CHẤP', 0, 1, sw * 0.9);
    ctx.restore();
  }

  ctx.restore();
}

export function bakeBoardAtlasCanvas(
  canvas: HTMLCanvasElement,
  gameState: MonopolyGameState,
  assets: BoardAssetCache,
  resolution: number,
): void {
  if (canvas.width !== resolution || canvas.height !== resolution) {
    canvas.width = resolution;
    canvas.height = resolution;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, resolution, resolution);
  ctx.fillStyle = '#291007';
  ctx.fillRect(0, 0, resolution, resolution);

  // Build owner color lookup & monopoly lookup
  const ownerColorById: Record<string, string> = {};
  gameState.players.forEach((p, idx) => {
    ownerColorById[p.id] = getPlayerAccentColor(p, idx);
  });
  const monopolies = computeMonopolyMap(gameState.properties);

  // 1. Inner jade arena
  drawInnerArena(ctx, resolution, gameState, assets);

  // 2. All 40 perimeter tiles
  const borderLineW = Math.max(2, resolution * 0.0018);
  for (let i = 0; i < 40; i += 1) {
    const tile = BOARD_TILES[i];
    const rect = TILE_WORLD_RECTS[i];
    const x0 = worldToPx(rect.minX, resolution);
    const y0 = worldToPx(rect.minZ, resolution);
    const x1 = worldToPx(rect.maxX, resolution);
    const y1 = worldToPx(rect.maxZ, resolution);
    const w = x1 - x0;
    const h = y1 - y0;

    const prop = gameState.properties[i];
    const ownerId = prop?.ownerId ?? null;
    const ownerColor = ownerId ? (ownerColorById[ownerId] ?? null) : null;
    const hasMono = Boolean(
      tile.colorGroup && ownerId && monopolies[tile.colorGroup] === ownerId,
    );

    if (rect.isCorner) {
      drawCornerTile(ctx, tile, x0, y0, w, h, resolution, gameState, assets);
    } else if (rect.edge !== 'corner') {
      drawSideTile(
        ctx,
        tile,
        rect.edge,
        x0,
        y0,
        w,
        h,
        ownerColor,
        hasMono,
        Boolean(prop?.mortgaged),
        assets,
      );
    }

    // Crisp antique-bronze tile hairline border
    ctx.strokeStyle = 'rgba(104, 70, 26, 0.72)';
    ctx.lineWidth = borderLineW;
    ctx.strokeRect(x0, y0, w, h);
  }
}
