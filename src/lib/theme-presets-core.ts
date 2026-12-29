import type { ThemePresetId } from '@/lib/theme-presets';

export const DEFAULT_THEME_PRESET: ThemePresetId = 'apple-glass';
export const THEME_PRESET_STORAGE_KEY = 'themePreset';

export const THEME_CANVAS_SWATCHES: Record<
  ThemePresetId,
  readonly [light: string, dark: string]
> = {
  'apple-glass': ['#f2f2f7', '#07080c'],
  'espresso-roast': ['#f6f1ea', '#110d0b'],
  'cyber-indigo': ['#f4f5fb', '#090d1f'],
  'matcha-zen': ['#f2f5f0', '#0b120e'],
  'nordic-aurora': ['#eef3f8', '#0c131d'],
  'rose-noir': ['#faf2f4', '#141019'],
  catppuccin: ['#eff1f5', '#181825'],
  'tokyo-night': ['#eceef5', '#1a1b26'],
  dracula: ['#f5f0dc', '#21222c'],
  gruvbox: ['#f5edcc', '#1d2021'],
  solarized: ['#fdf6e3', '#002b36'],
  kanagawa: ['#f2ecbc', '#1f1f28'],
  'monokai-pro': ['#f5efec', '#2d2a2e'],
  'geist-mono': ['#fafafa', '#000000'],
};

export function isValidThemePreset(value: unknown): value is ThemePresetId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(THEME_CANVAS_SWATCHES, value)
  );
}
