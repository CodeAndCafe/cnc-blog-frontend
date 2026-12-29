export type MiniGameSlug = 'monopoly' | 'gunny' | 'uno' | 'kittens';

export type MiniGameHubTab = 'lobby' | 'leaderboard' | 'rules';

export interface MiniGameCatalogEntry {
  slug: MiniGameSlug;
  titleVi: string;
  titleEn: string;
  titleJa: string;
  subtitleVi: string;
  subtitleEn: string;
  subtitleJa: string;
  taglineVi: string;
  taglineEn: string;
  taglineJa: string;
  heroBanner: string;
  trophyIcon: string;
  liveBadgeVi: string;
  liveBadgeEn: string;
  liveBadgeJa: string;
  accentTone: 'emerald' | 'sky' | 'rose' | 'orange';
  playerRangeVi: string;
  featureChipsVi: readonly string[];
  supportsSolo: boolean;
  supportsOnline: boolean;
  supportsBossRaid: boolean;
  supportsLeaderboard: boolean;
}

export const MINIGAME_CATALOG: readonly MiniGameCatalogEntry[] = [
  {
    slug: 'monopoly',
    titleVi: 'Ai Là Tỷ Phú?',
    titleEn: 'Who Wants to Be a Billionaire?',
    titleJa: '億万長者は誰だ？',
    subtitleVi: 'Cờ Tỷ Phú Việt Nam 40 Ô',
    subtitleEn: 'Vietnam 40-Tile Monopoly',
    subtitleJa: 'ベトナム40マス・モノポリー',
    taglineVi:
      'Đấu trí bất động sản qua 40 danh thắng Bắc Trung Nam với Bot AI và phòng Online.',
    taglineEn:
      'Conquer 40 Vietnamese landmarks in full official rules vs smart AI bots or online friends.',
    taglineJa:
      'ベトナム40カ所の名所を舞台に、戦略AIやオンライン仲間と公式ルールで対戦。',
    heroBanner: '/minigames/monopoly/hero-banner.webp',
    trophyIcon: '/minigames/monopoly/trophy-gold.webp',
    liveBadgeVi: '3D / 2.5D',
    liveBadgeEn: '3D / 2.5D',
    liveBadgeJa: '3D / 2.5D',
    accentTone: 'emerald',
    playerRangeVi: '2-4 người',
    featureChipsVi: ['40 Ô Danh Thắng', '15 Luật Chuẩn', 'Bảng Vàng ELO'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
  },
  {
    slug: 'gunny',
    titleVi: 'Gunny II: Huyền Thoại Gà',
    titleEn: 'Gunny II: Legend of the Gunner',
    titleJa: 'Gunny II: 伝説のガンナー',
    subtitleVi: 'Bắn Tọa Độ Phá Địa Hình HD',
    subtitleEn: 'HD Destructible Artillery Arena',
    subtitleJa: 'HD 破壊地形・弾道シューティング',
    taglineVi:
      'Canh gió, chỉnh góc, đào hố KO, combo +2/x3/POW và chinh phục 3 Phó Bản Boss kinh điển.',
    taglineEn:
      'Master wind, angle, power combos, crater burying KOs, and 3 classic Boss Raids.',
    taglineJa:
      '風と角度を読み切り、地形破壊KOや+2/x3/POWコンボで3大ボスレイドに挑もう。',
    heroBanner: '/minigames/gunny/hero-banner.webp',
    trophyIcon: '/minigames/gunny/trophy.webp',
    liveBadgeVi: 'Bắn Tọa Độ HD',
    liveBadgeEn: 'HD Artillery',
    liveBadgeJa: 'HD 弾道戦',
    accentTone: 'sky',
    playerRangeVi: '1v1 · 2v2 · Boss',
    featureChipsVi: ['8 Vũ Khí Kinh Điển', '3 Phó Bản Boss', 'Đào Hố & POW'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: true,
    supportsLeaderboard: true,
  },
  {
    slug: 'uno',
    titleVi: 'UNO Đại Chiến HD',
    titleEn: 'UNO Studio-HD',
    titleJa: 'UNO スタジオHD',
    subtitleVi: 'Classic 108 · Party Luật Nhà · No Mercy 168',
    subtitleEn: 'Classic 108, Party House Rules & No Mercy 168',
    subtitleJa: 'クラシック・パーティ・ノーマーシー168枚対戦',
    taglineVi:
      'Chơi UNO chuẩn Mattel 108 lá, 7 Luật Nhà Party và No Mercy 168 lá (+6/+10, Loại >=25 lá) với AI & Online.',
    taglineEn:
      'Play official 108-card Classic, 7-toggle Party House Rules, and 168-card No Mercy Chaos vs AI or Online.',
    taglineJa:
      '公式108枚クラシック、7種のハウスルール、168枚ノーマーシー(+6/+10・25枚脱落)をAIやオンラインで対戦。',
    heroBanner: '/minigames/uno/poster_uno_studio_hd.webp',
    trophyIcon: '/minigames/uno/emblem_uno_crown_callout.webp',
    liveBadgeVi: 'Studio-HD',
    liveBadgeEn: 'Studio-HD',
    liveBadgeJa: 'Studio-HD',
    accentTone: 'rose',
    playerRangeVi: '2-4 người',
    featureChipsVi: ['Classic 108 Lá', '7 Luật Nhà Party', 'No Mercy 168 Lá'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
  },
  {
    slug: 'kittens',
    titleVi: 'Mèo Nổ Đại Chiến HD',
    titleEn: 'Exploding Kittens Studio-HD',
    titleJa: 'こねこ爆発スタジオHD',
    subtitleVi: 'Classic 56 · Imploding Tự Hủy · Chaos Hỗn Chiến',
    subtitleEn: 'Classic 56, Imploding Kittens & Streaking Chaos Pro',
    subtitleJa: 'クラシック・自爆こねこ・カオス大乱戦',
    taglineVi:
      'Rút bài né Mèo Nổ, gài bom bí mật bằng Defuse, chặn bài NOPE/YUP, đánh Combo cướp bài và sinh tồn cuối cùng.',
    taglineEn:
      'Dodge Exploding Kittens, secretly plant Defused bombs, chain NOPE/YUP interrupts, pull steal combos, and be the last cat standing.',
    taglineJa:
      '爆弾こねこを回避し、Defuseで秘密の再配置、NOPE/YUP応酬やコンボ強奪で最後の生存者を目指せ。',
    heroBanner: '/minigames/kittens/poster_kittens_studio_hd.webp',
    trophyIcon: '/minigames/kittens/art_exploding_kitten.webp',
    liveBadgeVi: 'Mèo Nổ HD',
    liveBadgeEn: 'Kittens HD',
    liveBadgeJa: 'こねこHD',
    accentTone: 'orange',
    playerRangeVi: '2-5 người',
    featureChipsVi: ['3 Chế Độ Mèo Nổ', 'Chuỗi NOPE / YUP', 'Combo 2-3-5 Lá'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
  },
] as const;

export const MINIGAME_BY_SLUG: Record<MiniGameSlug, MiniGameCatalogEntry> = {
  monopoly: MINIGAME_CATALOG[0],
  gunny: MINIGAME_CATALOG[1],
  uno: MINIGAME_CATALOG[2],
  kittens: MINIGAME_CATALOG[3],
};

export function isValidMiniGameSlug(raw: unknown): raw is MiniGameSlug {
  return (
    raw === 'monopoly' || raw === 'gunny' || raw === 'uno' || raw === 'kittens'
  );
}

export function isValidMiniGameHubTab(raw: unknown): raw is MiniGameHubTab {
  return raw === 'lobby' || raw === 'leaderboard' || raw === 'rules';
}

export interface NormalizedMiniGameSearch {
  game: MiniGameSlug;
  room?: string;
  tab?: MiniGameHubTab;
}

/**
 * Normalizes `/mini-game` query parameters with strict backward compatibility:
 * - `?room=CODE` without `game` defaults to `monopoly`.
 * - `?game=gunny&room=CODE`, `?game=uno&room=CODE`, and `?game=kittens&room=CODE` route straight into room join.
 * - Unknown/empty `game` values safely fall back to `monopoly`.
 */
export function resolveMiniGameSearch(
  search: Record<string, unknown>,
): NormalizedMiniGameSearch {
  const rawGame =
    typeof search.game === 'string' ? search.game.trim().toLowerCase() : '';
  const game: MiniGameSlug = isValidMiniGameSlug(rawGame)
    ? rawGame
    : 'monopoly';

  const rawRoom = typeof search.room === 'string' ? search.room.trim() : '';
  const room = rawRoom ? rawRoom.toUpperCase() : undefined;

  const rawTab =
    typeof search.tab === 'string' ? search.tab.trim().toLowerCase() : '';
  const tab = isValidMiniGameHubTab(rawTab) ? rawTab : undefined;

  return { game, room, tab };
}

export function buildMiniGameShareUrl(
  origin: string,
  game: MiniGameSlug,
  roomCode?: string,
): string {
  const base = origin.replace(/\/+$/, '');
  const params = new URLSearchParams();
  if (game !== 'monopoly') {
    params.set('game', game);
  }
  if (roomCode && roomCode.trim()) {
    params.set('room', roomCode.trim().toUpperCase());
  }
  const qs = params.toString();
  return qs ? `${base}/mini-game?${qs}` : `${base}/mini-game`;
}
