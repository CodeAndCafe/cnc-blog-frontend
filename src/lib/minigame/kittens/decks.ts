import {
  getKittensCardSpec,
  isKittensCatCode,
  isKittensHazardCode,
  KITTENS_ALL_CARD_CODES,
  KITTENS_ART_URLS,
  KITTENS_ASSET_BASE,
  KITTENS_BLIND_CARD_SPEC,
  KITTENS_CARD_CATALOG,
  KITTENS_NON_HAZARD_CODES,
  resolveKittensAssetUrl,
} from '@/lib/minigame/kittens/cardCatalog';
import type {
  KittensAvatarId,
  KittensAvatarSpec,
  KittensCard,
  KittensCardCategory,
  KittensCardCode,
  KittensComboKind,
  KittensEmoteId,
  KittensEmoteSpec,
  KittensMode,
  KittensModeSpec,
  KittensRulesConfig,
  KittensTableTheme,
  KittensTableThemeSpec,
} from '@/lib/minigame/kittens/types';

export {
  getKittensCardSpec,
  isKittensCatCode,
  isKittensHazardCode,
  KITTENS_ALL_CARD_CODES,
  KITTENS_ART_URLS,
  KITTENS_ASSET_BASE,
  KITTENS_BLIND_CARD_SPEC,
  KITTENS_CARD_CATALOG,
  KITTENS_NON_HAZARD_CODES,
  resolveKittensAssetUrl,
};

export const KITTENS_INITIAL_SAFE_HAND = 7;

export const KITTENS_DEFAULT_NOPE_WINDOW_MS = 4_000;

export const KITTENS_POSTER_URL = resolveKittensAssetUrl(
  'poster_kittens_studio_hd.webp',
);

export const KITTENS_CARDBACK_URLS = {
  classic: resolveKittensAssetUrl('cardback_kittens_classic.webp'),
  chaos: resolveKittensAssetUrl('cardback_kittens_chaos.webp'),
} as const;

export function getKittensCardBackUrl(mode: KittensMode): string {
  return mode === 'chaos'
    ? KITTENS_CARDBACK_URLS.chaos
    : KITTENS_CARDBACK_URLS.classic;
}

export const KITTENS_CATEGORY_COLORS: Record<KittensCardCategory, string> = {
  hazard: '#dc2626',
  defense: '#16a34a',
  interrupt: '#e11d48',
  action: '#ea580c',
  passive: '#0891b2',
  cat: '#7c3aed',
};

export const KITTENS_AVATARS: Record<KittensAvatarId, KittensAvatarSpec> = {
  bomber: {
    id: 'bomber',
    nameVi: 'Mèo Phá Bom',
    nameEn: 'Bomber Cat',
    nameJa: 'ボマーキャット',
    titleVi: 'Kẻ Thích Rút Kịch Tính',
    titleEn: 'Fuse Daredevil',
    titleJa: '導火線の挑戦者',
    accentColor: '#ea580c',
    imageUrl: resolveKittensAssetUrl('avatar_cat_bomber.webp'),
  },
  defuser: {
    id: 'defuser',
    nameVi: 'Kỹ Sư Gỡ Bom',
    nameEn: 'Defuser Cat',
    nameJa: '解除エンジニア猫',
    titleVi: 'Bậc Thầy Laser Cứu Nguy',
    titleEn: 'Laser Pointer Pro',
    titleJa: 'レーザー解除の名人',
    accentColor: '#16a34a',
    imageUrl: resolveKittensAssetUrl('avatar_cat_defuser.webp'),
  },
  ninja: {
    id: 'ninja',
    nameVi: 'Mèo Ninja',
    nameEn: 'Ninja Cat',
    nameJa: 'ニンジャ猫',
    titleVi: 'Chuyên Gia Chặn NOPE',
    titleEn: 'Silent Nope Assassin',
    titleJa: '神速のNOPE使い',
    accentColor: '#4f46e5',
    imageUrl: resolveKittensAssetUrl('avatar_cat_ninja.webp'),
  },
  wizard: {
    id: 'wizard',
    nameVi: 'Phù Thủy Tiên Tri',
    nameEn: 'Wizard Cat',
    nameJa: '予言ウィザード猫',
    titleVi: 'Thấu Thị 3 Lá Tương Lai',
    titleEn: 'Future Seer',
    titleJa: '未来視の賢者',
    accentColor: '#9333ea',
    imageUrl: resolveKittensAssetUrl('avatar_cat_wizard.webp'),
  },
  taco: {
    id: 'taco',
    nameVi: 'Mèo Taco',
    nameEn: 'Tacocat',
    nameJa: 'タコキャット',
    titleVi: 'Trùm Combo Cướp Bài',
    titleEn: 'Combo Stealer',
    titleJa: 'コンボ強奪王',
    accentColor: '#d97706',
    imageUrl: resolveKittensAssetUrl('avatar_cat_taco.webp'),
  },
  king: {
    id: 'king',
    nameVi: 'Hoàng Thượng',
    nameEn: 'King Cat',
    nameJa: 'キングキャット',
    titleVi: 'Kẻ Sống Sót Cuối Cùng',
    titleEn: 'Last Cat Standing',
    titleJa: '最後の生存王者',
    accentColor: '#e11d48',
    imageUrl: resolveKittensAssetUrl('avatar_cat_king.webp'),
  },
};

export const KITTENS_AVATAR_LIST: readonly KittensAvatarSpec[] = [
  KITTENS_AVATARS.bomber,
  KITTENS_AVATARS.defuser,
  KITTENS_AVATARS.ninja,
  KITTENS_AVATARS.wizard,
  KITTENS_AVATARS.taco,
  KITTENS_AVATARS.king,
];

export const KITTENS_TABLE_THEMES: Record<
  KittensTableTheme,
  KittensTableThemeSpec
> = {
  cat_cafe: {
    id: 'cat_cafe',
    nameVi: 'Cat Cafe Ấm Cúng',
    nameEn: 'Cat Cafe Lounge',
    nameJa: 'キャットカフェ卓',
    descVi: 'Mặt bàn gỗ ấm áp dành cho những ván Classic kinh điển.',
    descEn: 'Warm cat cafe lounge felt tailored for classic base matches.',
    descJa: 'クラシック戦にぴったりの温かいキャットカフェ卓。',
    accentColor: '#d97706',
    feltUrl: resolveKittensAssetUrl('table_cat_cafe.webp'),
  },
  neon_lab: {
    id: 'neon_lab',
    nameVi: 'Phòng Lab Neon',
    nameEn: 'Imploding Neon Lab',
    nameJa: 'ネオン実験室',
    descVi: 'Sàn đấu công nghệ phát sáng với hố đen Imploding.',
    descEn: 'Cyberpunk neon laboratory charged with imploding vortex energy.',
    descJa: '自爆こねこの渦が光るサイバーネオン実験室。',
    accentColor: '#9333ea',
    feltUrl: resolveKittensAssetUrl('table_neon_lab.webp'),
  },
  bomb_bunker: {
    id: 'bomb_bunker',
    nameVi: 'Hầm Bom Hỗn Chiến',
    nameEn: 'Chaos Bomb Bunker',
    nameJa: 'カオス爆弾シェルター',
    descVi: 'Boong-ke hắc diện thiết kế riêng cho Chaos Pro nguyên tử.',
    descEn: 'Tactical obsidian bunker forged for Catomic Chaos Pro battles.',
    descJa: 'カオス大乱戦専用の漆黒タクティカルシェルター。',
    accentColor: '#ea580c',
    feltUrl: resolveKittensAssetUrl('table_bomb_bunker.webp'),
  },
};

export const KITTENS_TABLE_THEME_LIST: readonly KittensTableThemeSpec[] = [
  KITTENS_TABLE_THEMES.cat_cafe,
  KITTENS_TABLE_THEMES.neon_lab,
  KITTENS_TABLE_THEMES.bomb_bunker,
];

export const KITTENS_MODES: Record<KittensMode, KittensModeSpec> = {
  classic: {
    id: 'classic',
    defaultTheme: 'cat_cafe',
    eloMultiplier: 1.0,
    accentColor: '#ea580c',
    nameVi: 'Classic Bản Gốc 56',
    nameEn: 'Classic Base 56',
    nameJa: 'クラシック基本版',
    taglineVi:
      'Bản gốc chuẩn quốc tế: Gỡ bom Defuse, chặn NOPE/YUP, Tiên Tri và Combo cướp bài.',
    taglineEn:
      'Official base game: Defuse placement, NOPE/YUP stacks, See Future, and steal combos.',
    taglineJa:
      '公式基本ルール: Defuse再配置・NOPE/YUP応酬・未来視・コンボ強奪。',
  },
  imploding: {
    id: 'imploding',
    defaultTheme: 'neon_lab',
    eloMultiplier: 1.1,
    accentColor: '#9333ea',
    nameVi: 'Imploding Tự Hủy',
    nameEn: 'Imploding Kittens',
    nameJa: '自爆こねこ拡張',
    taglineVi:
      'Thêm Mèo Tự Hủy ngửa bài không thể gỡ, Đảo Chiều, Rút Đáy, Sửa Tương Lai & Mèo Hoang.',
    taglineEn:
      'Adds face-up unavoidable Imploding Kitten, Reverse, Draw Bottom, Alter Future & Feral Cat.',
    taglineJa:
      '回避不能の自爆こねこ・リバース・底引き・未来改変・ワイルド猫を追加。',
  },
  chaos: {
    id: 'chaos',
    defaultTheme: 'bomb_bunker',
    eloMultiplier: 1.2,
    accentColor: '#dc2626',
    nameVi: 'Chaos Hỗn Chiến Pro',
    nameEn: 'Streaking & Chaos Pro',
    nameJa: 'カオス大乱戦Pro',
    taglineVi:
      'Đủ bộ cao cấp: Mèo Cầm Bom Streaking, Bom Nguyên Tử Catomic, Chôn Bài, Bịt Mắt & Siêu Skip.',
    taglineEn:
      'Full pro deck: Streaking Kitten bomb-hold, Catomic Bomb, Bury, Curse Cat Butt & Super Skip.',
    taglineJa:
      '最上位デッキ: 爆弾保持ストリーキング・核猫爆弾・埋葬・目隠し・スーパースキップ。',
  },
};

export const KITTENS_MODE_LIST: readonly KittensModeSpec[] = [
  KITTENS_MODES.classic,
  KITTENS_MODES.imploding,
  KITTENS_MODES.chaos,
];

export const KITTENS_EMOTES: Record<KittensEmoteId, KittensEmoteSpec> = {
  sweat: {
    id: 'sweat',
    symbol: '😰',
    labelVi: 'Run tay quá!',
    labelEn: 'Sweating!',
    labelJa: 'ドキドキ！',
  },
  boom: {
    id: 'boom',
    symbol: '💥',
    labelVi: 'BÙM!',
    labelEn: 'KA-BOOM!',
    labelJa: 'ドカン！',
  },
  nope: {
    id: 'nope',
    symbol: '🚫',
    labelVi: 'NOPE!',
    labelEn: 'NOPE!',
    labelJa: 'NOPE！',
  },
  evil: {
    id: 'evil',
    symbol: '😈',
    labelVi: 'Gài bom rồi nha!',
    labelEn: 'Trap set!',
    labelJa: '罠を仕込んだ！',
  },
  cat: {
    id: 'cat',
    symbol: '😼',
    labelVi: 'Meo meo!',
    labelEn: 'Meow!',
    labelJa: 'ニャー！',
  },
  gg: {
    id: 'gg',
    symbol: '🏆',
    labelVi: 'GG!',
    labelEn: 'GG!',
    labelJa: 'GG！',
  },
};

export const KITTENS_EMOTE_LIST: readonly KittensEmoteSpec[] = [
  KITTENS_EMOTES.sweat,
  KITTENS_EMOTES.boom,
  KITTENS_EMOTES.nope,
  KITTENS_EMOTES.evil,
  KITTENS_EMOTES.cat,
  KITTENS_EMOTES.gg,
];

export const KITTENS_BOT_NAMES = [
  'Mèo Châm Ngòi',
  'Ninja Chặn NOPE',
  'Phù Thủy Tiên Tri',
  'Hoàng Thượng Bất Bại',
] as const;

export function getDefaultKittensThemeForMode(
  mode: KittensMode,
): KittensTableTheme {
  return KITTENS_MODES[mode].defaultTheme;
}

export function normalizeKittensTurnTimeout(raw: number): 15 | 20 | 30 {
  if (raw === 15 || raw === 30) return raw;
  return 20;
}

export function getDefaultKittensRules(
  mode: KittensMode,
  overrides?: Partial<KittensRulesConfig>,
): KittensRulesConfig {
  return {
    mode,
    turnTimeoutSec: normalizeKittensTurnTimeout(
      overrides?.turnTimeoutSec ?? 20,
    ),
    nopeWindowMs: Math.max(
      1_500,
      Math.min(
        10_000,
        Math.floor(overrides?.nopeWindowMs ?? KITTENS_DEFAULT_NOPE_WINDOW_MS),
      ),
    ),
  };
}

export function makeKittensCard(
  code: KittensCardCode,
  copy: number,
  faceUp?: boolean,
): KittensCard {
  const spec = KITTENS_CARD_CATALOG[code];
  const card: KittensCard = {
    id: `${code}_${copy}`,
    code,
    category: spec.category,
  };
  if (faceUp !== undefined) {
    card.faceUp = faceUp;
  }
  return card;
}

/**
 * Builds the deterministic non-hazard, non-defuse safe base deck for a mode:
 * - classic: 46 cards
 * - imploding: 65 cards
 * - chaos: 78 cards
 */
export function buildKittensSafeBaseDeck(mode: KittensMode): KittensCard[] {
  const deck: KittensCard[] = [];
  for (const code of KITTENS_ALL_CARD_CODES) {
    const count = KITTENS_CARD_CATALOG[code].baseCounts[mode];
    for (let i = 1; i <= count; i += 1) {
      deck.push(makeKittensCard(code, i));
    }
  }
  return deck;
}

export function getExtraDefuseCount(playerCount: number): number {
  const n = Math.max(2, Math.min(5, Math.floor(playerCount)));
  if (n === 2) return 2;
  return Math.max(1, 6 - n);
}

export function buildKittensHazardCards(
  mode: KittensMode,
  playerCount: number,
): KittensCard[] {
  const n = Math.max(2, Math.min(5, Math.floor(playerCount)));
  const hazards: KittensCard[] = [];
  if (mode === 'classic') {
    for (let i = 1; i <= n - 1; i += 1) {
      hazards.push(makeKittensCard('exploding_kitten', i));
    }
    return hazards;
  }
  if (mode === 'imploding') {
    const ekCount = Math.max(1, n - 2);
    for (let i = 1; i <= ekCount; i += 1) {
      hazards.push(makeKittensCard('exploding_kitten', i));
    }
    hazards.push(makeKittensCard('imploding_kitten', 1, false));
    return hazards;
  }
  for (let i = 1; i <= n; i += 1) {
    hazards.push(makeKittensCard('exploding_kitten', i));
  }
  hazards.push(makeKittensCard('imploding_kitten', 1, false));
  return hazards;
}

/**
 * Validates selected cards for Special Combos:
 * - 'pair': 2 cards with identical code OR (cat + feral_cat) OR 2x feral_cat
 * - 'triple': 3 cards with identical code OR matching cat(s) + feral_cat wildcards
 * - 'five': 5 cards with 5 distinct non-hazard codes
 */
export function detectValidCombo(
  selectedCards: readonly KittensCard[],
): KittensComboKind | null {
  const len = selectedCards.length;
  if (len !== 2 && len !== 3 && len !== 5) return null;

  const seenIds = new Set<string>();
  for (const card of selectedCards) {
    if (!card || !card.id || seenIds.has(card.id)) return null;
    seenIds.add(card.id);
    if (card.code === 'blind' || isKittensHazardCode(card.code)) return null;
  }

  if (len === 2) {
    const [a, b] = selectedCards;
    if (a.code === b.code) return 'pair';
    if (
      isKittensCatCode(a.code) &&
      isKittensCatCode(b.code) &&
      (a.code === 'feral_cat' || b.code === 'feral_cat')
    ) {
      return 'pair';
    }
    return null;
  }

  if (len === 3) {
    const [a, b, c] = selectedCards;
    if (a.code === b.code && b.code === c.code) return 'triple';
    const hasFeral =
      a.code === 'feral_cat' ||
      b.code === 'feral_cat' ||
      c.code === 'feral_cat';
    if (!hasFeral) return null;
    const nonFerals = selectedCards.filter((card) => card.code !== 'feral_cat');
    if (nonFerals.length === 0) return 'triple';
    if (!nonFerals.every((card) => isKittensCatCode(card.code))) return null;
    const targetCode = nonFerals[0].code;
    return nonFerals.every((card) => card.code === targetCode)
      ? 'triple'
      : null;
  }

  const distinctCodes = new Set(selectedCards.map((card) => card.code));
  return distinctCodes.size === 5 ? 'five' : null;
}

export function computeBombRiskPct(
  drawPileCount: number,
  explodingRemaining: number,
  topCardPublic: KittensCard | null,
): number {
  if (
    topCardPublic &&
    topCardPublic.code === 'imploding_kitten' &&
    topCardPublic.faceUp
  ) {
    return 100;
  }
  if (drawPileCount <= 0 || explodingRemaining <= 0) return 0;
  return Math.min(100, Math.round((explodingRemaining / drawPileCount) * 100));
}

/**
 * Pure deterministic Mulberry32 PRNG step returning a uniform float in [0, 1)
 * alongside the next uint32 state.
 */
export function nextKittensRng(state: number): {
  value: number;
  rngState: number;
} {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  return { value, rngState: next };
}

export function shuffleKittensCards(
  cards: readonly KittensCard[],
  seedState: number,
): { cards: KittensCard[]; rngState: number } {
  const copy = cards.map((card) => ({ ...card }));
  let rngState = seedState >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const step = nextKittensRng(rngState);
    rngState = step.rngState;
    const j = Math.floor(step.value * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return { cards: copy, rngState };
}
