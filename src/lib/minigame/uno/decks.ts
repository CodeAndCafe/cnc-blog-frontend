import type {
  UnoActiveColor,
  UnoAvatarId,
  UnoAvatarSpec,
  UnoCard,
  UnoCardCode,
  UnoColor,
  UnoEmoteId,
  UnoEmoteSpec,
  UnoHouseRuleToggleKey,
  UnoMode,
  UnoModeSpec,
  UnoPlayerState,
  UnoRulesConfig,
  UnoTableTheme,
  UnoTableThemeSpec,
} from '@/lib/minigame/uno/types';

export const UNO_ASSET_BASE = '/minigames/uno';

export const UNO_COLORS: readonly UnoActiveColor[] = ['R', 'Y', 'G', 'B'];

export const UNO_INITIAL_HAND_SIZE = 7;

export const UNO_GRACE_WINDOW_MS = 1_200;

export const UNO_LAST_STANDING_BONUS = 250;

export function resolveUnoAssetUrl(filename: string): string {
  const clean = filename.replace(/^\/+/, '');
  return `${UNO_ASSET_BASE}/${clean}`;
}

export const UNO_POSTER_URL = resolveUnoAssetUrl('poster_uno_studio_hd.webp');

export const UNO_CARDBACK_URLS = {
  classic: resolveUnoAssetUrl('cardback_studio_classic.webp'),
  no_mercy: resolveUnoAssetUrl('cardback_nomercy_chaos.webp'),
} as const;

export function getUnoCardBackUrl(mode: UnoMode): string {
  return mode === 'no_mercy'
    ? UNO_CARDBACK_URLS.no_mercy
    : UNO_CARDBACK_URLS.classic;
}

export const UNO_EMBLEM_URLS = {
  wildPrism: resolveUnoAssetUrl('emblem_wild_prism.webp'),
  noMercySkull: resolveUnoAssetUrl('emblem_nomercy_skullflame.webp'),
  chaosVortex: resolveUnoAssetUrl('emblem_chaos_vortex.webp'),
  skipEveryoneBolt: resolveUnoAssetUrl('emblem_skip_everyone_bolt.webp'),
  reverseDrawShield: resolveUnoAssetUrl('emblem_reverse_draw_shield.webp'),
  unoCrown: resolveUnoAssetUrl('emblem_uno_crown_callout.webp'),
} as const;

export type UnoEmblemKey = keyof typeof UNO_EMBLEM_URLS;

export function getUnoEmblemUrl(key: UnoEmblemKey): string {
  return UNO_EMBLEM_URLS[key];
}

export const UNO_AVATARS: Record<UnoAvatarId, UnoAvatarSpec> = {
  fox: {
    id: 'fox',
    nameVi: 'Cáo Lửa',
    nameEn: 'Blaze Fox',
    nameJa: 'ブレイズフォックス',
    titleVi: 'Bậc thầy Đòn Giả',
    titleEn: 'Bluff Tactician',
    titleJa: 'ブラフの策士',
    accentColor: '#e11d48',
    imageUrl: resolveUnoAssetUrl('avatar_chibi_fox.webp'),
  },
  shiba: {
    id: 'shiba',
    nameVi: 'Shiba Vàng',
    nameEn: 'Lucky Shiba',
    nameJa: 'ラッキー柴',
    titleVi: 'Thần Bài May Mắn',
    titleEn: 'Lucky Roller',
    titleJa: '幸運の引き手',
    accentColor: '#d97706',
    imageUrl: resolveUnoAssetUrl('avatar_chibi_shiba.webp'),
  },
  oni: {
    id: 'oni',
    nameVi: 'Tiểu Quỷ Oni',
    nameEn: 'Chaos Oni',
    nameJa: 'カオス鬼',
    titleVi: 'Trùm No Mercy +10',
    titleEn: 'No Mercy Boss',
    titleJa: 'ノーマーシー覇王',
    accentColor: '#9333ea',
    imageUrl: resolveUnoAssetUrl('avatar_chibi_oni.webp'),
  },
  panda: {
    id: 'panda',
    nameVi: 'Gấu Trúc Zen',
    nameEn: 'Zen Panda',
    nameJa: '禅パンダ',
    titleVi: 'Lạnh Lùng Chuẩn Mực',
    titleEn: 'Calm Strategist',
    titleJa: '冷静な戦略家',
    accentColor: '#059669',
    imageUrl: resolveUnoAssetUrl('avatar_chibi_panda.webp'),
  },
  cat: {
    id: 'cat',
    nameVi: 'Mèo Tốc Độ',
    nameEn: 'Turbo Cat',
    nameJa: 'ターボキャット',
    titleVi: 'Chuyên Gia Jump-In',
    titleEn: 'Jump-In Ace',
    titleJa: 'ジャンプイン職人',
    accentColor: '#0284c7',
    imageUrl: resolveUnoAssetUrl('avatar_chibi_cat.webp'),
  },
  owl: {
    id: 'owl',
    nameVi: 'Cú Học Giả',
    nameEn: 'Sage Owl',
    nameJa: '賢者フクロウ',
    titleVi: 'Đếm Bài Thần Sầu',
    titleEn: 'Card Counter',
    titleJa: 'カウンティング名人',
    accentColor: '#4f46e5',
    imageUrl: resolveUnoAssetUrl('avatar_chibi_owl.webp'),
  },
};

export const UNO_AVATAR_LIST: readonly UnoAvatarSpec[] = [
  UNO_AVATARS.fox,
  UNO_AVATARS.shiba,
  UNO_AVATARS.oni,
  UNO_AVATARS.panda,
  UNO_AVATARS.cat,
  UNO_AVATARS.owl,
];

export const UNO_TABLE_THEMES: Record<UnoTableTheme, UnoTableThemeSpec> = {
  emerald: {
    id: 'emerald',
    nameVi: 'Thảm Ngọc Lục Bảo',
    nameEn: 'Classic Emerald',
    nameJa: 'クラシック・エメラルド',
    descVi: 'Phong cách bàn bài cổ điển chuẩn giải đấu Mattel.',
    descEn: 'Timeless casino-grade emerald felt for crisp official play.',
    descJa: '公式戦の風格を湛える伝統的なエメラルドフェルト。',
    accentColor: '#059669',
    feltUrl: resolveUnoAssetUrl('felt_classic_emerald.webp'),
  },
  arcade: {
    id: 'arcade',
    nameVi: 'Sàn Đấu Party Neon',
    nameEn: 'Party Arcade',
    nameJa: 'パーティ・アーケード',
    descVi: 'Sắc màu sôi động dành cho bàn Luật Nhà náo nhiệt.',
    descEn: 'Vibrant arcade energy built for wild House Rules nights.',
    descJa: 'ハウスルールが盛り上がる鮮やかなアーケード卓。',
    accentColor: '#0284c7',
    feltUrl: resolveUnoAssetUrl('felt_party_arcade.webp'),
  },
  obsidian: {
    id: 'obsidian',
    nameVi: 'Hắc Diện No Mercy',
    nameEn: 'No Mercy Obsidian',
    nameJa: 'ノーマーシー・オブシディアン',
    descVi: 'Đá hắc diện rực lửa dành riêng cho đấu trường 168 lá.',
    descEn: 'Volcanic obsidian arena forged for 168-card No Mercy chaos.',
    descJa: '168枚の容赦なき激戦に相応しい黒曜石の闘技場。',
    accentColor: '#e11d48',
    feltUrl: resolveUnoAssetUrl('felt_nomercy_obsidian.webp'),
  },
  royal: {
    id: 'royal',
    nameVi: 'Hoàng Gia Vô Địch',
    nameEn: 'Tournament Royal',
    nameJa: 'ロイヤル・トーナメント',
    descVi: 'Thảm nhung xanh hoàng gia viền vàng cho các trận tranh ELO.',
    descEn: 'Championship navy velvet trimmed in gold for ranked showdowns.',
    descJa: 'ランク戦に相応しい金縁ロイヤルネイビーの特設卓。',
    accentColor: '#d97706',
    feltUrl: resolveUnoAssetUrl('felt_tournament_royal.webp'),
  },
};

export const UNO_TABLE_THEME_LIST: readonly UnoTableThemeSpec[] = [
  UNO_TABLE_THEMES.emerald,
  UNO_TABLE_THEMES.arcade,
  UNO_TABLE_THEMES.obsidian,
  UNO_TABLE_THEMES.royal,
];

export const UNO_MODES: Record<UnoMode, UnoModeSpec> = {
  classic: {
    id: 'classic',
    deckSize: 108,
    defaultTheme: 'emerald',
    eloMultiplier: 1.0,
    accentColor: '#059669',
    nameVi: 'Classic Chuẩn Mattel',
    nameEn: 'Classic Official',
    nameJa: 'クラシック公式',
    taglineVi: '108 lá chuẩn quốc tế, thách thức Wild +4, 100% ELO.',
    taglineEn: '108 official cards, Wild +4 Bluff Challenge, 100% ELO.',
    taglineJa: '公式108枚・ワイルド+4チャレンジ対応・標準ELO。',
  },
  party: {
    id: 'party',
    deckSize: 108,
    defaultTheme: 'arcade',
    eloMultiplier: 0.75,
    accentColor: '#0284c7',
    nameVi: 'Party Luật Nhà',
    nameEn: 'Party House Rules',
    nameJa: 'パーティ・ハウスルール',
    taglineVi:
      '108 lá với 7 công tắc Luật Nhà: Cộng dồn, 7-Đổi, 0-Chuyền, Jump-In.',
    taglineEn:
      '108 cards with 7 House Rule toggles: Stacking, 7-0 Swap, Jump-In.',
    taglineJa: '7種のハウスルール切替: 重ね出し・7-0交換・割り込み。',
  },
  no_mercy: {
    id: 'no_mercy',
    deckSize: 168,
    defaultTheme: 'obsidian',
    eloMultiplier: 1.15,
    accentColor: '#e11d48',
    nameVi: 'No Mercy Hỗn Chiến',
    nameEn: 'No Mercy Chaos',
    nameJa: 'ノーマーシー乱戦',
    taglineVi: '168 lá cực gắt: +6/+10, Bỏ Hết Màu, Đảo +4, Loại >= 25 lá!',
    taglineEn:
      '168 brutal cards: +6/+10, Discard All, WRD4, Instant KO at 25+!',
    taglineJa: '168枚の超激戦: +6/+10・同色全捨て・25枚即時脱落！',
  },
};

export const UNO_MODE_LIST: readonly UnoModeSpec[] = [
  UNO_MODES.classic,
  UNO_MODES.party,
  UNO_MODES.no_mercy,
];

export const UNO_EMOTES: Record<UnoEmoteId, UnoEmoteSpec> = {
  nice: {
    id: 'nice',
    symbol: '🔥',
    labelVi: 'Đỉnh đấy!',
    labelEn: 'Nice play!',
    labelJa: 'ナイス！',
  },
  gg: {
    id: 'gg',
    symbol: '🏆',
    labelVi: 'GG!',
    labelEn: 'GG!',
    labelJa: 'GG!',
  },
  sweat: {
    id: 'sweat',
    symbol: '😅',
    labelVi: 'Căng quá!',
    labelEn: 'Sweating!',
    labelJa: 'ピンチ！',
  },
  boom: {
    id: 'boom',
    symbol: '💥',
    labelVi: 'Nổ tung!',
    labelEn: 'BOOM!',
    labelJa: 'ドカン！',
  },
  uno: {
    id: 'uno',
    symbol: '👑',
    labelVi: 'UNO!',
    labelEn: 'UNO!',
    labelJa: 'UNO!',
  },
  laugh: {
    id: 'laugh',
    symbol: '😂',
    labelVi: 'Haha!',
    labelEn: 'Haha!',
    labelJa: 'ハハ！',
  },
};

export const UNO_EMOTE_LIST: readonly UnoEmoteSpec[] = [
  UNO_EMOTES.nice,
  UNO_EMOTES.gg,
  UNO_EMOTES.sweat,
  UNO_EMOTES.boom,
  UNO_EMOTES.uno,
  UNO_EMOTES.laugh,
];

export const UNO_PARTY_TOGGLE_KEYS: readonly UnoHouseRuleToggleKey[] = [
  'stackDraw2',
  'stackDraw4',
  'sevenZeroSwap',
  'jumpIn',
  'drawUntilPlayable',
  'wild4Challenge',
  'forcePlay',
];

export const UNO_BOT_NAMES = [
  'Cáo Chiến Thuật',
  'Shiba Tốc Độ',
  'Oni Khắc Tinh',
  'Cú Đếm Bài',
] as const;

export function getDefaultThemeForMode(mode: UnoMode): UnoTableTheme {
  return UNO_MODES[mode].defaultTheme;
}

export function getDefaultUnoRules(
  mode: UnoMode,
  overrides?: Partial<UnoRulesConfig>,
): UnoRulesConfig {
  const base: UnoRulesConfig =
    mode === 'classic'
      ? {
          mode: 'classic',
          stackDraw2: false,
          stackDraw4: false,
          crossTierStacking: false,
          sevenZeroSwap: false,
          jumpIn: false,
          drawUntilPlayable: false,
          wild4Challenge: true,
          forcePlay: false,
          mercyLimit: 0,
          targetScore: 0,
          turnTimeoutSec: 20,
        }
      : mode === 'no_mercy'
        ? {
            mode: 'no_mercy',
            stackDraw2: true,
            stackDraw4: true,
            crossTierStacking: true,
            sevenZeroSwap: true,
            jumpIn: false,
            drawUntilPlayable: true,
            wild4Challenge: false,
            forcePlay: true,
            mercyLimit: 25,
            targetScore: 0,
            turnTimeoutSec: 20,
          }
        : {
            mode: 'party',
            stackDraw2: true,
            stackDraw4: true,
            crossTierStacking: false,
            sevenZeroSwap: true,
            jumpIn: true,
            drawUntilPlayable: false,
            wild4Challenge: true,
            forcePlay: false,
            mercyLimit: 0,
            targetScore: 0,
            turnTimeoutSec: 20,
          };

  if (!overrides) return base;

  const merged: UnoRulesConfig = {
    ...base,
    ...overrides,
    mode,
  };

  if (mode === 'classic') {
    return {
      ...base,
      targetScore: normalizeTargetScore(merged.targetScore),
      turnTimeoutSec: normalizeTurnTimeout(merged.turnTimeoutSec),
    };
  }

  if (mode === 'no_mercy') {
    return {
      ...base,
      targetScore: normalizeTargetScore(merged.targetScore),
      turnTimeoutSec: normalizeTurnTimeout(merged.turnTimeoutSec),
      mercyLimit: merged.mercyLimit > 0 ? merged.mercyLimit : 25,
    };
  }

  return {
    ...merged,
    targetScore: normalizeTargetScore(merged.targetScore),
    turnTimeoutSec: normalizeTurnTimeout(merged.turnTimeoutSec),
    mercyLimit: Math.max(0, Math.floor(merged.mercyLimit)),
  };
}

export function normalizeTargetScore(raw: number): 0 | 200 | 500 {
  if (raw === 200 || raw === 500) return raw;
  return 0;
}

export function normalizeTurnTimeout(raw: number): 15 | 20 | 30 {
  if (raw === 15 || raw === 30) return raw;
  return 20;
}

export function getCardDrawPenalty(code: UnoCardCode): number {
  switch (code) {
    case 'D2':
      return 2;
    case 'WD4':
    case 'WRD4':
      return 4;
    case 'WD6':
      return 6;
    case 'WD10':
      return 10;
    default:
      return 0;
  }
}

export function getCardPoints(code: UnoCardCode): number {
  switch (code) {
    case '0':
      return 0;
    case '1':
      return 1;
    case '2':
      return 2;
    case '3':
      return 3;
    case '4':
      return 4;
    case '5':
      return 5;
    case '6':
      return 6;
    case '7':
      return 7;
    case '8':
      return 8;
    case '9':
      return 9;
    case 'SKIP':
    case 'REV':
    case 'D2':
      return 20;
    case 'SKIPEVERYONE':
    case 'DISCARDALL':
      return 30;
    case 'WILD':
    case 'WD4':
    case 'WRD4':
      return 50;
    case 'WD6':
      return 60;
    case 'WD10':
      return 100;
  }
}

function makeCard(color: UnoColor, code: UnoCardCode, copy: number): UnoCard {
  return {
    id: `${color}_${code}_${copy}`,
    color,
    code,
    drawPenalty: getCardDrawPenalty(code),
    points: getCardPoints(code),
  };
}

/**
 * Builds the exact 108-card Official Mattel deck (Classic & Party modes):
 * 4 colors x (1x0 + 2x1..9 + 2xSKIP + 2xREV + 2xD2) = 100, plus 4xWILD + 4xWD4 = 8.
 */
export function buildClassicDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  const nums: readonly UnoCardCode[] = [
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
  ];
  const actions: readonly UnoCardCode[] = ['SKIP', 'REV', 'D2'];

  for (const color of UNO_COLORS) {
    deck.push(makeCard(color, '0', 1));
    for (const num of nums) {
      deck.push(makeCard(color, num, 1));
      deck.push(makeCard(color, num, 2));
    }
    for (const act of actions) {
      deck.push(makeCard(color, act, 1));
      deck.push(makeCard(color, act, 2));
    }
  }

  for (let i = 1; i <= 4; i += 1) {
    deck.push(makeCard('W', 'WILD', i));
  }
  for (let i = 1; i <= 4; i += 1) {
    deck.push(makeCard('W', 'WD4', i));
  }

  return deck;
}

/**
 * Builds the exact 168-card No Mercy Chaos deck:
 * 4 colors x (2x0 + 2x1..9 + 3xSKIP + 3xREV + 4xD2 + 3xSKIPEVERYONE + 3xDISCARDALL) = 144,
 * plus 4xWILD + 8xWRD4 + 8xWD6 + 4xWD10 = 24.
 */
export function buildNoMercyDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  const nums: readonly UnoCardCode[] = [
    '0',
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
  ];

  for (const color of UNO_COLORS) {
    for (const num of nums) {
      deck.push(makeCard(color, num, 1));
      deck.push(makeCard(color, num, 2));
    }
    for (let i = 1; i <= 3; i += 1) {
      deck.push(makeCard(color, 'SKIP', i));
      deck.push(makeCard(color, 'REV', i));
      deck.push(makeCard(color, 'SKIPEVERYONE', i));
      deck.push(makeCard(color, 'DISCARDALL', i));
    }
    for (let i = 1; i <= 4; i += 1) {
      deck.push(makeCard(color, 'D2', i));
    }
  }

  for (let i = 1; i <= 4; i += 1) {
    deck.push(makeCard('W', 'WILD', i));
  }
  for (let i = 1; i <= 8; i += 1) {
    deck.push(makeCard('W', 'WRD4', i));
  }
  for (let i = 1; i <= 8; i += 1) {
    deck.push(makeCard('W', 'WD6', i));
  }
  for (let i = 1; i <= 4; i += 1) {
    deck.push(makeCard('W', 'WD10', i));
  }

  return deck;
}

export function buildUnoDeckForMode(mode: UnoMode): UnoCard[] {
  return mode === 'no_mercy' ? buildNoMercyDeck() : buildClassicDeck();
}

export function scoreHandPoints(hand: readonly UnoCard[]): number {
  let total = 0;
  for (const card of hand) {
    total += card.points;
  }
  return total;
}

export function scoreOpponentsHands(
  players: readonly UnoPlayerState[],
  winnerId: string,
): number {
  let total = 0;
  for (const p of players) {
    if (p.id === winnerId) continue;
    total += scoreHandPoints(p.hand);
  }
  return total;
}

/**
 * Pure deterministic Mulberry32 PRNG step returning a uniform float in [0, 1)
 * alongside the next uint32 state.
 */
export function nextUnoRng(state: number): { value: number; rngState: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  return { value, rngState: next };
}

export function shuffleUnoCards(
  cards: readonly UnoCard[],
  seedState: number,
): { cards: UnoCard[]; rngState: number } {
  const copy = [...cards];
  let rngState = seedState >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const step = nextUnoRng(rngState);
    rngState = step.rngState;
    const j = Math.floor(step.value * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return { cards: copy, rngState };
}
