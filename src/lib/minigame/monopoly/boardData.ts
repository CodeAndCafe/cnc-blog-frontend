import { BOARD_TILES, OWNABLE_TILE_INDICES } from '@/lib/minigame/monopoly/tilesData';
import type {
  BoardTileSpec,
  ColorGroup,
  ColorGroupPalette,
  GameRulesConfig,
  TokenId,
  TokenSpec,
} from '@/lib/minigame/monopoly/types';

export {
  CARD_BY_ID,
  CHANCE_CARDS,
  COMMUNITY_CHEST_CARDS,
  resolveCardSentiment,
} from '@/lib/minigame/monopoly/cardsData';

export const MONOPOLY_CONSTANTS = {
  BOARD_SIZE: 40,
  STARTING_CASH: 15_000,
  GO_SALARY: 2_000,
  DOUBLE_GO_SALARY: 4_000,
  JAIL_TILE: 10,
  GO_TO_JAIL_TILE: 30,
  FREE_PARKING_TILE: 20,
  JAIL_BAIL: 500,
  MAX_JAIL_TURNS: 3,
  MAX_CONSECUTIVE_DOUBLES: 3,
  AUCTION_MIN_BID: 10,
  AUCTION_MIN_INCREMENT: 10,
  MAX_BANK_HOUSES: 32,
  MAX_BANK_HOTELS: 12,
  MAX_HOUSES_PER_TILE: 4,
  RAILROAD_RENTS: [250, 500, 1_000, 2_000] as const,
  UTILITY_SINGLE_MULTIPLIER: 40,
  UTILITY_BOTH_MULTIPLIER: 100,
  RAILROAD_TILES: [5, 15, 25, 35] as const,
  UTILITY_TILES: [12, 28] as const,
  EVENT_LOG_LIMIT: 120,
} as const;

export const DEFAULT_GAME_RULES: GameRulesConfig = {
  freeParkingPot: false,
  doubleGoSalary: false,
  turnLimit: 0,
  incomeTaxChoice: false,
  noRentInJail: false,
  skipAuctionOnDecline: false,
  vietnamQuickWin: false,
};

export const BOARD_ARTWORK = {
  heroBanner: '/minigames/monopoly/hero-banner.webp',
  boardCenter: '/minigames/monopoly/board-center.webp',
  cardChanceBack: '/minigames/monopoly/deck-chance.webp',
  cardCommunityBack: '/minigames/monopoly/deck-chest.webp',
  cornerGo: '/minigames/monopoly/corner-go.webp',
  cornerJail: '/minigames/monopoly/corner-jail.webp',
  cornerParking: '/minigames/monopoly/corner-parking.webp',
  cornerGoToJail: '/minigames/monopoly/corner-gotojail.webp',
  tileStation: '/minigames/monopoly/tile-station.webp',
  tileElectric: '/minigames/monopoly/tile-electric.webp',
  tileWater: '/minigames/monopoly/tile-water.webp',
  tileTax: '/minigames/monopoly/tile-tax.webp',
  monumentNorth: '/minigames/monopoly/monument-north.webp',
  monumentCentral: '/minigames/monopoly/monument-central.webp',
  monumentSouth: '/minigames/monopoly/monument-south.webp',
  trophyGold: '/minigames/monopoly/trophy-gold.webp',
} as const;

export const COLOR_GROUP_PALETTES: Record<ColorGroup, ColorGroupPalette> = {
  brown: {
    id: 'brown',
    nameVi: 'Nâu Phù Sa',
    nameEn: 'Delta Brown',
    nameJa: 'デルタブラウン',
    hex: '#8B5A2B',
    lightHex: '#F3E6D8',
    darkHex: '#4E3115',
    textHex: '#FFFFFF',
    tileIndices: [1, 3],
    houseCost: 500,
  },
  light_blue: {
    id: 'light_blue',
    nameVi: 'Lam Cao Nguyên',
    nameEn: 'Highland Sky',
    nameJa: '高原スカイ',
    hex: '#38BDF8',
    lightHex: '#E0F2FE',
    darkHex: '#0C4A6E',
    textHex: '#0F172A',
    tileIndices: [6, 8, 9],
    houseCost: 500,
  },
  pink: {
    id: 'pink',
    nameVi: 'Hồng Di Sản',
    nameEn: 'Heritage Rose',
    nameJa: 'ヘリテージローズ',
    hex: '#EC4899',
    lightHex: '#FCE7F3',
    darkHex: '#831843',
    textHex: '#FFFFFF',
    tileIndices: [11, 13, 14],
    houseCost: 1_000,
  },
  orange: {
    id: 'orange',
    nameVi: 'Cam Biển Đảo',
    nameEn: 'Coastal Amber',
    nameJa: 'コースタルアンバー',
    hex: '#F97316',
    lightHex: '#FFEDD5',
    darkHex: '#7C2D12',
    textHex: '#FFFFFF',
    tileIndices: [16, 18, 19],
    houseCost: 1_000,
  },
  red: {
    id: 'red',
    nameVi: 'Đỏ Kỳ Quan',
    nameEn: 'Wonder Crimson',
    nameJa: 'ワンダークリムゾン',
    hex: '#DC2626',
    lightHex: '#FEE2E2',
    darkHex: '#7F1D1D',
    textHex: '#FFFFFF',
    tileIndices: [21, 23, 24],
    houseCost: 1_500,
  },
  yellow: {
    id: 'yellow',
    nameVi: 'Vàng Thăng Long',
    nameEn: 'Imperial Gold',
    nameJa: 'インペリアルゴールド',
    hex: '#EAB308',
    lightHex: '#FEF9C3',
    darkHex: '#713F12',
    textHex: '#1E293B',
    tileIndices: [26, 27, 29],
    houseCost: 1_500,
  },
  green: {
    id: 'green',
    nameVi: 'Ngọc Sài Gòn',
    nameEn: 'Saigon Emerald',
    nameJa: 'サイゴンエメラルド',
    hex: '#16A34A',
    lightHex: '#DCFCE7',
    darkHex: '#14532D',
    textHex: '#FFFFFF',
    tileIndices: [31, 32, 34],
    houseCost: 2_000,
  },
  dark_blue: {
    id: 'dark_blue',
    nameVi: 'Lam Hoàng Gia',
    nameEn: 'Royal Sapphire',
    nameJa: 'ロイヤルサファイア',
    hex: '#1D4ED8',
    lightHex: '#DBEAFE',
    darkHex: '#1E3A8A',
    textHex: '#FFFFFF',
    tileIndices: [37, 39],
    houseCost: 2_000,
  },
};

export const COLOR_GROUP_ORDER: readonly ColorGroup[] = [
  'brown',
  'light_blue',
  'pink',
  'orange',
  'red',
  'yellow',
  'green',
  'dark_blue',
] as const;

export const TOKEN_SPECS: readonly TokenSpec[] = [
  {
    id: 'nonla',
    nameVi: 'Nón Lá',
    nameEn: 'Conical Hat',
    nameJa: 'ノンラー',
    descriptionVi: 'Biểu tượng duyên dáng đồng quê Việt Nam',
    descriptionEn: 'Iconic Vietnamese conical palm-leaf hat',
    descriptionJa: 'ベトナムを象徴する伝統的な菅笠',
    imagePath: '/minigames/monopoly/token-nonla.webp',
    accentColor: '#D97706',
    emojiFallback: '👒',
  },
  {
    id: 'xichlo',
    nameVi: 'Xích Lô',
    nameEn: 'Cyclo',
    nameJa: 'シクロ',
    descriptionVi: 'Nhịp sống phố cổ thân thương khắp ba miền',
    descriptionEn: 'Classic heritage pedicab through Old Quarter streets',
    descriptionJa: '旧市街をゆったり走る伝統の三輪自転車',
    imagePath: '/minigames/monopoly/token-xichlo.webp',
    accentColor: '#2563EB',
    emojiFallback: '🚲',
  },
  {
    id: 'dragon',
    nameVi: 'Rồng Thăng Long',
    nameEn: 'Thang Long Dragon',
    nameJa: '昇龍ドラゴン',
    descriptionVi: 'Khí phách rồng bay vươn tầm tỷ phú',
    descriptionEn: 'Golden ascending dragon of thousand-year Thang Long',
    descriptionJa: '千年の都タンロンを翔ける黄金の龍',
    imagePath: '/minigames/monopoly/token-dragon.webp',
    accentColor: '#DC2626',
    emojiFallback: '🐉',
  },
  {
    id: 'coffee',
    nameVi: 'Phin Cà Phê',
    nameEn: 'Phin Coffee',
    nameJa: 'ベトナムコーヒー',
    descriptionVi: 'Đậm đà chất Code & Cafe cho mỗi nước đi',
    descriptionEn: 'Signature slow-drip Vietnamese phin filter',
    descriptionJa: 'じっくり抽出するベトナム式コーヒードリッパー',
    imagePath: '/minigames/monopoly/token-coffee.webp',
    accentColor: '#78350F',
    emojiFallback: '☕',
  },
  {
    id: 'lotus',
    nameVi: 'Hoa Sen Vàng',
    nameEn: 'Golden Lotus',
    nameJa: '黄金の蓮',
    descriptionVi: 'Thanh cao, bản lĩnh và vững vàng trên thương trường',
    descriptionEn: 'Serene golden lotus blossom of resilience',
    descriptionJa: '気品と揺るぎない戦略を表す黄金の蓮華',
    imagePath: '/minigames/monopoly/token-lotus.webp',
    accentColor: '#DB2777',
    emojiFallback: '🪷',
  },
  {
    id: 'vespa',
    nameVi: 'Xe Máy Cổ',
    nameEn: 'Vintage Scooter',
    nameJa: 'レトロスクーター',
    descriptionVi: 'Lướt phố Sài Gòn - Hà Nội đầy phong cách',
    descriptionEn: 'Classic mint-chrome scooter cruising Vietnam avenues',
    descriptionJa: '街角を軽快に駆け抜けるクラシック・スクーター',
    imagePath: '/minigames/monopoly/token-vespa.webp',
    accentColor: '#059669',
    emojiFallback: '🛵',
  },
] as const;

export const TOKEN_BY_ID: Record<TokenId, TokenSpec> = {
  nonla: TOKEN_SPECS[0],
  xichlo: TOKEN_SPECS[1],
  dragon: TOKEN_SPECS[2],
  coffee: TOKEN_SPECS[3],
  lotus: TOKEN_SPECS[4],
  vespa: TOKEN_SPECS[5],
};

export { BOARD_TILES, OWNABLE_TILE_INDICES };

export function getTileSpec(tileIndex: number): BoardTileSpec {
  const normalized =
    ((tileIndex % MONOPOLY_CONSTANTS.BOARD_SIZE) +
      MONOPOLY_CONSTANTS.BOARD_SIZE) %
    MONOPOLY_CONSTANTS.BOARD_SIZE;
  return BOARD_TILES[normalized];
}

export function getTileName(
  tile: BoardTileSpec,
  locale: 'vi' | 'en' | 'ja' = 'vi',
): string {
  if (locale === 'en') return tile.nameEn;
  if (locale === 'ja') return tile.nameJa;
  return tile.nameVi;
}

export function getGroupTileIndices(group: ColorGroup): readonly number[] {
  return COLOR_GROUP_PALETTES[group].tileIndices;
}

/**
 * Formats an integer amount in K VND for display.
 * - Default mode: `15.000K`, `500K`, `-1.200K`
 * - Compact mode (`compact: true`): `15 Tr`, `2,5 Tr`, `800K`
 */
export function formatVndK(
  amountK: number,
  options?: { compact?: boolean; locale?: 'vi' | 'en' | 'ja' },
): string {
  const safe = Number.isFinite(amountK) ? Math.round(amountK) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const locale = options?.locale ?? 'vi';

  if (options?.compact && abs >= 1_000) {
    const millions = abs / 1_000;
    const isWhole = Math.abs(millions - Math.round(millions)) < 0.001;
    const formatted = isWhole
      ? String(Math.round(millions))
      : millions.toFixed(abs % 100 === 0 ? 1 : 2).replace(/0+$/, '');
    if (locale === 'vi') {
      return `${sign}${formatted.replace('.', ',')} Tr`;
    }
    return `${sign}${formatted}M`;
  }

  const sep = locale === 'vi' ? '.' : ',';
  const digits = String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return `${sign}${digits}K`;
}
