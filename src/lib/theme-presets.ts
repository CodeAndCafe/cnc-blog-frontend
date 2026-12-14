export type ThemePresetId =
  | 'apple-glass'
  | 'espresso-roast'
  | 'cyber-indigo'
  | 'matcha-zen'
  | 'nordic-aurora'
  | 'rose-noir'
  | 'catppuccin'
  | 'tokyo-night'
  | 'dracula'
  | 'gruvbox'
  | 'solarized'
  | 'kanagawa'
  | 'monokai-pro'
  | 'geist-mono';

export type ThemePresetCategory = 'signature' | 'iconic';

export interface ThemePresetSwatches {
  canvasLight: string;
  cardLight: string;
  accentLight: string;
  accentFgLight: string;
  canvasDark: string;
  cardDark: string;
  accentDark: string;
  accentFgDark: string;
  brandAmpLight: string;
  brandAmpDark: string;
}

export interface ThemePresetMeta {
  id: ThemePresetId;
  category: ThemePresetCategory;
  name: string;
  labelVi: string;
  labelJa: string;
  taglineVi: string;
  taglineEn: string;
  taglineJa: string;
  swatches: ThemePresetSwatches;
}

export const DEFAULT_THEME_PRESET: ThemePresetId = 'apple-glass';
export const THEME_PRESET_STORAGE_KEY = 'themePreset';

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: 'apple-glass',
    category: 'signature',
    name: 'Liquid Glass',
    labelVi: 'Liquid Glass',
    labelJa: 'Liquid Glass',
    taglineVi: 'Kính mờ tối giản',
    taglineEn: 'Minimal frosted glass & system blue',
    taglineJa: '透明感ある標準テーマ',
    swatches: {
      canvasLight: '#f2f2f7',
      cardLight: '#ffffff',
      accentLight: '#0071e3',
      accentFgLight: '#ffffff',
      canvasDark: '#07080c',
      cardDark: '#15161c',
      accentDark: '#0a84ff',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'espresso-roast',
    category: 'signature',
    name: 'Espresso Craft',
    labelVi: 'Espresso Craft',
    labelJa: 'Espresso Craft',
    taglineVi: 'Nâu rang ấm áp',
    taglineEn: 'Warm editorial coffee & roasted copper',
    taglineJa: '深煎りコーヒーの温かみ',
    swatches: {
      canvasLight: '#f6f1ea',
      cardLight: '#fffdf9',
      accentLight: '#b45318',
      accentFgLight: '#ffffff',
      canvasDark: '#110d0b',
      cardDark: '#1c1613',
      accentDark: '#c4621d',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'cyber-indigo',
    category: 'signature',
    name: 'Linear Indigo',
    labelVi: 'Linear Indigo',
    labelJa: 'Linear Indigo',
    taglineVi: 'Chàm tím dân dev',
    taglineEn: 'Crisp midnight indigo & electric violet',
    taglineJa: '開発者向けインディゴ',
    swatches: {
      canvasLight: '#f4f5fb',
      cardLight: '#ffffff',
      accentLight: '#6344e6',
      accentFgLight: '#ffffff',
      canvasDark: '#090d1f',
      cardDark: '#12172f',
      accentDark: '#7c5cff',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'matcha-zen',
    category: 'signature',
    name: 'Matcha Studio',
    labelVi: 'Matcha Studio',
    labelJa: 'Matcha Studio',
    taglineVi: 'Xanh lá dịu mắt',
    taglineEn: 'Calm Japanese sage & studio emerald',
    taglineJa: '目に優しい抹茶グリーン',
    swatches: {
      canvasLight: '#f2f5f0',
      cardLight: '#fbfdf9',
      accentLight: '#2e7d5b',
      accentFgLight: '#ffffff',
      canvasDark: '#0b120e',
      cardDark: '#131e18',
      accentDark: '#1f8a5f',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'nordic-aurora',
    category: 'signature',
    name: 'Nordic Frost',
    labelVi: 'Nordic Frost',
    labelJa: 'Nordic Frost',
    taglineVi: 'Lam băng Bắc Âu',
    taglineEn: 'Scandinavian slate & glacial cyan',
    taglineJa: '北欧スレートと氷河ブルー',
    swatches: {
      canvasLight: '#eef3f8',
      cardLight: '#ffffff',
      accentLight: '#0277b5',
      accentFgLight: '#ffffff',
      canvasDark: '#0c131d',
      cardDark: '#15202e',
      accentDark: '#0284c7',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'rose-noir',
    category: 'signature',
    name: 'Sakura Velvet',
    labelVi: 'Sakura Velvet',
    labelJa: 'Sakura Velvet',
    taglineVi: 'Hồng trầm tinh tế',
    taglineEn: 'Rosé Pine silk & luminous blossom',
    taglineJa: '落ち着いたローズピンク',
    swatches: {
      canvasLight: '#faf2f4',
      cardLight: '#fffcfd',
      accentLight: '#be2b60',
      accentFgLight: '#ffffff',
      canvasDark: '#141019',
      cardDark: '#1f1927',
      accentDark: '#db3d78',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'catppuccin',
    category: 'iconic',
    name: 'Catppuccin',
    labelVi: 'Catppuccin',
    labelJa: 'Catppuccin',
    taglineVi: 'Pastel tím dịu mắt',
    taglineEn: 'Soothing pastel latte & mocha mauve',
    taglineJa: '優しいパステルとモーブ',
    swatches: {
      canvasLight: '#eff1f5',
      cardLight: '#fafbfe',
      accentLight: '#8839ef',
      accentFgLight: '#ffffff',
      canvasDark: '#181825',
      cardDark: '#1e1e2e',
      accentDark: '#8f44f5',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'tokyo-night',
    category: 'iconic',
    name: 'Tokyo Night',
    labelVi: 'Tokyo Night',
    labelJa: 'Tokyo Night',
    taglineVi: 'Đêm xanh phố Tokyo',
    taglineEn: 'Midnight navy & electric Tokyo blue',
    taglineJa: '都会の夜空と電光ブルー',
    swatches: {
      canvasLight: '#eceef5',
      cardLight: '#f8f9fc',
      accentLight: '#2260c4',
      accentFgLight: '#ffffff',
      canvasDark: '#1a1b26',
      cardDark: '#24283b',
      accentDark: '#396ce0',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'dracula',
    category: 'iconic',
    name: 'Dracula',
    labelVi: 'Dracula',
    labelJa: 'Dracula',
    taglineVi: 'Tím gothic tương phản',
    taglineEn: 'Alucard parchment & gothic vampire purple',
    taglineJa: 'ゴシック紫の高コントラスト',
    swatches: {
      canvasLight: '#f5f0dc',
      cardLight: '#fffbeb',
      accentLight: '#644ac9',
      accentFgLight: '#ffffff',
      canvasDark: '#21222c',
      cardDark: '#282a36',
      accentDark: '#8558e6',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'gruvbox',
    category: 'iconic',
    name: 'Gruvbox',
    labelVi: 'Gruvbox',
    labelJa: 'Gruvbox',
    taglineVi: 'Cam đất cổ điển',
    taglineEn: 'Retro warm paper & burnt ochre',
    taglineJa: '温かなレトロ紙と焦がし橙',
    swatches: {
      canvasLight: '#f5edcc',
      cardLight: '#fbf5d9',
      accentLight: '#af3a03',
      accentFgLight: '#ffffff',
      canvasDark: '#1d2021',
      cardDark: '#282828',
      accentDark: '#c74e0e',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'solarized',
    category: 'iconic',
    name: 'Solarized',
    labelVi: 'Solarized',
    labelJa: 'Solarized',
    taglineVi: 'Kem ấm lục lam',
    taglineEn: 'Precision cream & abyssal teal blue',
    taglineJa: '精緻なクリームと深海ティール',
    swatches: {
      canvasLight: '#fdf6e3',
      cardLight: '#f4eedb',
      accentLight: '#1a6fa8',
      accentFgLight: '#ffffff',
      canvasDark: '#002b36',
      cardDark: '#05313d',
      accentDark: '#1b7cb8',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'kanagawa',
    category: 'iconic',
    name: 'Kanagawa',
    labelVi: 'Kanagawa',
    labelJa: 'Kanagawa',
    taglineVi: 'Mực sumi sóng Nhật',
    taglineEn: 'Washi lotus & ukiyo-e sumi indigo',
    taglineJa: '和紙と浮世絵の墨藍',
    swatches: {
      canvasLight: '#f2ecbc',
      cardLight: '#faf6dc',
      accentLight: '#445f91',
      accentFgLight: '#ffffff',
      canvasDark: '#1f1f28',
      cardDark: '#2a2a37',
      accentDark: '#5073b5',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'monokai-pro',
    category: 'iconic',
    name: 'Monokai Pro',
    labelVi: 'Monokai Pro',
    labelJa: 'Monokai Pro',
    taglineVi: 'San hô nền than',
    taglineEn: 'Studio charcoal & warm coral magenta',
    taglineJa: '漆黒チャコールと鮮やか珊瑚',
    swatches: {
      canvasLight: '#f5efec',
      cardLight: '#ffffff',
      accentLight: '#c72857',
      accentFgLight: '#ffffff',
      canvasDark: '#2d2a2e',
      cardDark: '#221f22',
      accentDark: '#d63363',
      accentFgDark: '#ffffff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'geist-mono',
    category: 'iconic',
    name: 'Geist Mono',
    labelVi: 'Geist Mono',
    labelJa: 'Geist Mono',
    taglineVi: 'Đơn sắc Thụy Sĩ',
    taglineEn: 'Pure Swiss monochrome & OLED contrast',
    taglineJa: '極限モノクロと漆黒OLED',
    swatches: {
      canvasLight: '#fafafa',
      cardLight: '#ffffff',
      accentLight: '#171717',
      accentFgLight: '#ffffff',
      canvasDark: '#000000',
      cardDark: '#0a0a0a',
      accentDark: '#f5f5f5',
      accentFgDark: '#0a0a0a',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
];

const PRESET_ID_SET: ReadonlySet<string> = new Set(
  THEME_PRESETS.map((item) => item.id),
);

export function isValidThemePreset(value: unknown): value is ThemePresetId {
  return typeof value === 'string' && PRESET_ID_SET.has(value);
}

export function normalizeThemePreset(value: unknown): ThemePresetId {
  return isValidThemePreset(value) ? value : DEFAULT_THEME_PRESET;
}

export function getThemePresetMeta(preset: ThemePresetId): ThemePresetMeta {
  return THEME_PRESETS.find((item) => item.id === preset) ?? THEME_PRESETS[0];
}
