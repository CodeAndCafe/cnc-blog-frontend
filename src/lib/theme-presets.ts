export type ThemePresetId =
  | 'apple-glass'
  | 'espresso-roast'
  | 'cyber-indigo'
  | 'matcha-zen'
  | 'nordic-aurora'
  | 'rose-noir';

export interface ThemePresetSwatches {
  canvasLight: string;
  cardLight: string;
  accentLight: string;
  canvasDark: string;
  cardDark: string;
  accentDark: string;
  brandAmpLight: string;
  brandAmpDark: string;
}

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  labelVi: string;
  taglineVi: string;
  taglineEn: string;
  swatches: ThemePresetSwatches;
}

export const DEFAULT_THEME_PRESET: ThemePresetId = 'apple-glass';
export const THEME_PRESET_STORAGE_KEY = 'themePreset';

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: 'apple-glass',
    name: 'Liquid Glass',
    labelVi: 'Liquid Glass',
    taglineVi: 'Kính mờ tối giản',
    taglineEn: 'Minimal frosted glass & system blue',
    swatches: {
      canvasLight: '#f2f2f7',
      cardLight: '#ffffff',
      accentLight: '#0071e3',
      canvasDark: '#07080c',
      cardDark: '#15161c',
      accentDark: '#0a84ff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'espresso-roast',
    name: 'Espresso Craft',
    labelVi: 'Espresso Craft',
    taglineVi: 'Nâu rang ấm áp',
    taglineEn: 'Warm editorial coffee & roasted copper',
    swatches: {
      canvasLight: '#f6f1ea',
      cardLight: '#fffdf9',
      accentLight: '#b45318',
      canvasDark: '#110d0b',
      cardDark: '#1c1613',
      accentDark: '#c4621d',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'cyber-indigo',
    name: 'Linear Indigo',
    labelVi: 'Linear Indigo',
    taglineVi: 'Chàm tím dân dev',
    taglineEn: 'Crisp midnight indigo & electric violet',
    swatches: {
      canvasLight: '#f4f5fb',
      cardLight: '#ffffff',
      accentLight: '#6344e6',
      canvasDark: '#090d1f',
      cardDark: '#12172f',
      accentDark: '#7c5cff',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'matcha-zen',
    name: 'Matcha Studio',
    labelVi: 'Matcha Studio',
    taglineVi: 'Xanh lá dịu mắt',
    taglineEn: 'Calm Japanese sage & studio emerald',
    swatches: {
      canvasLight: '#f2f5f0',
      cardLight: '#fbfdf9',
      accentLight: '#2e7d5b',
      canvasDark: '#0b120e',
      cardDark: '#131e18',
      accentDark: '#1f8a5f',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'nordic-aurora',
    name: 'Nordic Frost',
    labelVi: 'Nordic Frost',
    taglineVi: 'Lam băng Bắc Âu',
    taglineEn: 'Scandinavian slate & glacial cyan',
    swatches: {
      canvasLight: '#eef3f8',
      cardLight: '#ffffff',
      accentLight: '#0277b5',
      canvasDark: '#0c131d',
      cardDark: '#15202e',
      accentDark: '#0284c7',
      brandAmpLight: '#a85218',
      brandAmpDark: '#d9823b',
    },
  },
  {
    id: 'rose-noir',
    name: 'Sakura Velvet',
    labelVi: 'Sakura Velvet',
    taglineVi: 'Hồng trầm tinh tế',
    taglineEn: 'Rosé Pine silk & luminous blossom',
    swatches: {
      canvasLight: '#faf2f4',
      cardLight: '#fffcfd',
      accentLight: '#be2b60',
      canvasDark: '#141019',
      cardDark: '#1f1927',
      accentDark: '#db3d78',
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
  return (
    THEME_PRESETS.find((item) => item.id === preset) ?? THEME_PRESETS[0]
  );
}
