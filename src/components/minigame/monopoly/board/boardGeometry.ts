import { TOKEN_BY_ID } from '@/lib/minigame/monopoly/boardData';
import type {
  BoardTileSpec,
  CardDeckType,
  CardSentiment,
  GameSpeed,
  PlayerState,
  RegionKey,
  TokenId,
} from '@/lib/minigame/monopoly/types';

export type CameraMode = '3d' | '2.5d' | '2d';

export interface BoardCardSpotlight {
  deck: CardDeckType;
  tileIndex: number;
  stage: 'glow' | 'roulette' | 'reveal';
  sentiment?: CardSentiment;
}

export const GAME_SPEED_MULTIPLIER: Record<GameSpeed, number> = {
  relaxed: 1.35,
  normal: 1.0,
  fast: 0.62,
};

export function getGameSpeedMultiplier(speed?: GameSpeed): number {
  if (!speed) return 1.0;
  return GAME_SPEED_MULTIPLIER[speed] ?? 1.0;
}

export function getTokenHopStepMs(
  totalSteps: number,
  isJailJump: boolean,
  gameSpeed?: GameSpeed,
): number {
  const mult = getGameSpeedMultiplier(gameSpeed);
  if (isJailJump) {
    return Math.round(420 * mult);
  }
  const baseMs = totalSteps > 10 ? 115 : totalSteps > 6 ? 140 : 160;
  return Math.round(baseMs * mult);
}

export function getTokenFinalLandingPauseMs(gameSpeed?: GameSpeed): number {
  return Math.round(55 * getGameSpeedMultiplier(gameSpeed));
}

/** Exact board-percentage centers of the physical 5-layer Chance & Chest decks. */
export const DECK_BOARD_PCT: Record<CardDeckType, { x: number; y: number }> = {
  chance: { x: 22.8, y: 33.8 },
  community_chest: { x: 77.2, y: 78.4 },
};

export type TileEdge = 'bottom' | 'left' | 'top' | 'right' | 'corner';

export interface TileGridSlot {
  index: number;
  gridColumn: number;
  gridRow: number;
  edge: TileEdge;
  isCorner: boolean;
  /** Center X in board percentage [0..100]. */
  centerX: number;
  /** Center Y in board percentage [0..100]. */
  centerY: number;
}

/**
 * Exact verified asset paths in `public/minigames/monopoly/`.
 */
export const BOARD_MEDIA = {
  heroBanner: '/minigames/monopoly/hero-banner.webp',
  boardCenter: '/minigames/monopoly/board-center.webp',
  cornerGo: '/minigames/monopoly/corner-go.webp',
  cornerJail: '/minigames/monopoly/corner-jail.webp',
  cornerParking: '/minigames/monopoly/corner-parking.webp',
  cornerGoToJail: '/minigames/monopoly/corner-gotojail.webp',
  deckChance: '/minigames/monopoly/deck-chance.webp',
  deckChest: '/minigames/monopoly/deck-chest.webp',
  tileStation: '/minigames/monopoly/tile-station.webp',
  tileTax: '/minigames/monopoly/tile-tax.webp',
  tileElectric: '/minigames/monopoly/tile-electric.webp',
  tileWater: '/minigames/monopoly/tile-water.webp',
  monumentNorth: '/minigames/monopoly/monument-north.webp',
  monumentCentral: '/minigames/monopoly/monument-central.webp',
  monumentSouth: '/minigames/monopoly/monument-south.webp',
  trophyGold: '/minigames/monopoly/trophy-gold.webp',
  tokens: {
    nonla: '/minigames/monopoly/token-nonla.webp',
    xichlo: '/minigames/monopoly/token-xichlo.webp',
    dragon: '/minigames/monopoly/token-dragon.webp',
    coffee: '/minigames/monopoly/token-coffee.webp',
    lotus: '/minigames/monopoly/token-lotus.webp',
    vespa: '/minigames/monopoly/token-vespa.webp',
  } as Record<TokenId, string>,
} as const;

export const PLAYER_SEAT_PALETTE: readonly string[] = [
  '#C81E3A', // Imperial Ruby
  '#1D5FD1', // Royal Sapphire
  '#0E8A55', // Jade Emerald
  '#C97A0A', // Sovereign Amber
  '#8B2FC9', // Imperial Orchid
  '#0E7490', // Lacquer Teal
] as const;

export function getPlayerAccentColor(
  player: Pick<PlayerState, 'seatIndex' | 'tokenId'> | undefined,
  fallbackIndex = 0,
): string {
  if (!player) {
    return PLAYER_SEAT_PALETTE[fallbackIndex % PLAYER_SEAT_PALETTE.length];
  }
  const seat = Number.isFinite(player.seatIndex)
    ? Math.max(0, player.seatIndex)
    : fallbackIndex;
  if (seat < PLAYER_SEAT_PALETTE.length) {
    return PLAYER_SEAT_PALETTE[seat];
  }
  return TOKEN_BY_ID[player.tokenId]?.accentColor ?? PLAYER_SEAT_PALETTE[0];
}

export function getRegionMonumentSrc(region?: RegionKey): string {
  if (region === 'north') return BOARD_MEDIA.monumentNorth;
  if (region === 'central') return BOARD_MEDIA.monumentCentral;
  return BOARD_MEDIA.monumentSouth;
}

export function getTileArtworkSrc(tile: BoardTileSpec): string | null {
  switch (tile.type) {
    case 'go':
      return BOARD_MEDIA.cornerGo;
    case 'jail':
      return BOARD_MEDIA.cornerJail;
    case 'free_parking':
      return BOARD_MEDIA.cornerParking;
    case 'go_to_jail':
      return BOARD_MEDIA.cornerGoToJail;
    case 'railroad':
      return BOARD_MEDIA.tileStation;
    case 'tax':
      return BOARD_MEDIA.tileTax;
    case 'utility':
      return tile.index === 12
        ? BOARD_MEDIA.tileElectric
        : BOARD_MEDIA.tileWater;
    case 'chance':
      return BOARD_MEDIA.deckChance;
    case 'community_chest':
      return BOARD_MEDIA.deckChest;
    default:
      return null;
  }
}

/**
 * 11x11 CSS Grid uses `1.55fr repeat(9, 1fr) 1.55fr`.
 * Total span = 1.55 + 9 + 1.55 = 12.10 units.
 */
const CORNER_FR = 1.55;
const TOTAL_FR = CORNER_FR * 2 + 9;

function trackCenterPct(trackIndex1Based: number): number {
  if (trackIndex1Based === 1) {
    return ((CORNER_FR * 0.5) / TOTAL_FR) * 100;
  }
  if (trackIndex1Based === 11) {
    return ((CORNER_FR + 9 + CORNER_FR * 0.5) / TOTAL_FR) * 100;
  }
  const offset = CORNER_FR + (trackIndex1Based - 2) + 0.5;
  return (offset / TOTAL_FR) * 100;
}

function buildTileSlots(): readonly TileGridSlot[] {
  const slots: TileGridSlot[] = [];
  for (let i = 0; i < 40; i += 1) {
    let gridColumn = 11;
    let gridRow = 11;
    let edge: TileEdge = 'corner';
    let isCorner = false;

    if (i === 0) {
      gridColumn = 11;
      gridRow = 11;
      isCorner = true;
      edge = 'corner';
    } else if (i < 10) {
      gridColumn = 11 - i;
      gridRow = 11;
      edge = 'bottom';
    } else if (i === 10) {
      gridColumn = 1;
      gridRow = 11;
      isCorner = true;
      edge = 'corner';
    } else if (i < 20) {
      gridColumn = 1;
      gridRow = 11 - (i - 10);
      edge = 'left';
    } else if (i === 20) {
      gridColumn = 1;
      gridRow = 1;
      isCorner = true;
      edge = 'corner';
    } else if (i < 30) {
      gridColumn = 1 + (i - 20);
      gridRow = 1;
      edge = 'top';
    } else if (i === 30) {
      gridColumn = 11;
      gridRow = 1;
      isCorner = true;
      edge = 'corner';
    } else {
      gridColumn = 11;
      gridRow = 1 + (i - 30);
      edge = 'right';
    }

    slots.push({
      index: i,
      gridColumn,
      gridRow,
      edge,
      isCorner,
      centerX: trackCenterPct(gridColumn),
      centerY: trackCenterPct(gridRow),
    });
  }
  return slots;
}

export const TILE_GRID_SLOTS: readonly TileGridSlot[] = buildTileSlots();

export function getTileSlot(tileIndex: number): TileGridSlot {
  const normalized = ((tileIndex % 40) + 40) % 40;
  return TILE_GRID_SLOTS[normalized];
}

/**
 * Builds a perimeter-following hop tile list from `fromTile` to `toTile`.
 * Always visits every crossed corner tile (0, 10, 20, 30) so even long
 * Chance/Community Chest jumps hug the board perimeter instead of cutting
 * chords across the center arena.
 */
export function buildPerimeterPathTiles(
  fromTile: number,
  toTile: number,
  toInJail: boolean,
): number[] {
  const start = ((fromTile % 40) + 40) % 40;
  const end = ((toTile % 40) + 40) % 40;
  if (start === end) return [];

  // Sent directly to Jail (do not pass GO): single dramatic arc into Tile 10
  if (toInJail && end === 10) {
    return [10];
  }

  const forwardDist = (end - start + 40) % 40;
  const backwardDist = (start - end + 40) % 40;

  // Handle "Go Back 3 Spaces" card cleanly backwards along the perimeter
  if (backwardDist <= 4 && backwardDist < forwardDist) {
    const steps: number[] = [];
    for (let s = 1; s <= backwardDist; s += 1) {
      steps.push((start - s + 40) % 40);
    }
    return steps;
  }

  // Normal roll or short/medium advance: step every single tile
  if (forwardDist <= 14) {
    const steps: number[] = [];
    for (let s = 1; s <= forwardDist; s += 1) {
      steps.push((start + s) % 40);
    }
    return steps;
  }

  // Long perimeter jump: brisk express hops that ALWAYS hit every corner tile
  const stride = forwardDist > 26 ? 3 : 2;
  const steps: number[] = [];
  for (let s = 1; s <= forwardDist; s += 1) {
    const tile = (start + s) % 40;
    const isCorner = tile % 10 === 0;
    const isFinal = s === forwardDist;
    if (isCorner || isFinal || s % stride === 0) {
      if (steps[steps.length - 1] !== tile) {
        steps.push(tile);
      }
    }
  }
  return steps;
}

/**
 * Returns non-overlapping percentage `(x, y)` coordinates for a player token.
 * Tile 10 cleanly separates the inner barred "O Tu" cell from the outer
 * L-shaped "Tham Tu" walkway.
 */
export function getTokenBoardCoord(
  tileIndex: number,
  inJail: boolean,
  slotIndex: number,
  totalInSlot: number,
): { x: number; y: number } {
  const normalized = ((tileIndex % 40) + 40) % 40;
  const slot = TILE_GRID_SLOTS[normalized];

  // Tile 10: inner jail cell vs outer visiting lane
  if (normalized === 10) {
    if (inJail) {
      const jailSlots: readonly [number, number][] = [
        [7.4, 90.3],
        [10.4, 90.3],
        [7.4, 93.3],
        [10.4, 93.3],
      ];
      if (totalInSlot <= 1) {
        return { x: 8.85, y: 91.6 };
      }
      const pair = jailSlots[slotIndex % jailSlots.length];
      return { x: pair[0], y: pair[1] };
    }
    const visitSlots: readonly [number, number][] = [
      [2.45, 92.2],
      [2.45, 96.8],
      [6.4, 97.6],
      [10.2, 97.6],
    ];
    const pair = visitSlots[slotIndex % visitSlots.length];
    return { x: pair[0], y: pair[1] };
  }

  // Offset slightly away from the inner color band so houses/hotels stay visible
  let baseX = slot.centerX;
  let baseY = slot.centerY;
  if (slot.edge === 'bottom') baseY += 1.05;
  else if (slot.edge === 'top') baseY -= 1.05;
  else if (slot.edge === 'left') baseX -= 1.05;
  else if (slot.edge === 'right') baseX += 1.05;

  if (totalInSlot <= 1) {
    return { x: baseX, y: baseY };
  }

  const spreadX = slot.edge === 'left' || slot.edge === 'right' ? 1.85 : 1.55;
  const spreadY = slot.edge === 'top' || slot.edge === 'bottom' ? 1.85 : 1.55;

  if (totalInSlot === 2) {
    const dir = slotIndex === 0 ? -1 : 1;
    if (slot.edge === 'left' || slot.edge === 'right') {
      return { x: baseX + dir * 1.45, y: baseY + dir * 0.45 };
    }
    return { x: baseX + dir * 1.45, y: baseY - dir * 0.45 };
  }

  const gridOffsets: readonly [number, number][] = [
    [-1, -0.85],
    [1, -0.85],
    [-1, 0.85],
    [1, 0.85],
    [0, 0],
    [0, -1.25],
  ];
  const offset = gridOffsets[slotIndex % gridOffsets.length];
  return {
    x: baseX + offset[0] * spreadX,
    y: baseY + offset[1] * spreadY,
  };
}
