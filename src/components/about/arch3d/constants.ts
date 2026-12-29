import type { Vec3 } from '@/lib/about/math3d';
import type { AboutLocale, StackLayerId } from '@/lib/about/team-data';

export type CameraPreset = 'iso' | 'side' | 'top';

export const CAMERA_PRESETS: Record<
  CameraPreset,
  { az: number; el: number; dist: number }
> = {
  iso: { az: 0.62, el: 0.42, dist: 6.3 },
  side: { az: 0.06, el: 0.08, dist: 6.1 },
  top: { az: 0.46, el: 1.18, dist: 6.6 },
};

export const LAYER_COLORS: Record<
  StackLayerId,
  {
    light: [number, number, number];
    dark: [number, number, number];
    hexLight: string;
    hexDark: string;
  }
> = {
  clients: {
    light: [0.412, 0.255, 0.776],
    dark: [0.714, 0.573, 0.965],
    hexLight: '#6941c6',
    hexDark: '#b692f6',
  },
  realtime: {
    light: [0.008, 0.416, 0.635],
    dark: [0.22, 0.741, 0.973],
    hexLight: '#026aa2',
    hexDark: '#38bdf8',
  },
  'rust-core': {
    light: [0.722, 0.176, 0.031],
    dark: [0.984, 0.573, 0.235],
    hexLight: '#b82d08',
    hexDark: '#fb923c',
  },
  security: {
    light: [0.208, 0.22, 0.804],
    dark: [0.506, 0.549, 0.973],
    hexLight: '#3538cd',
    hexDark: '#818cf8',
  },
  'data-runtime': {
    light: [0.008, 0.478, 0.282],
    dark: [0.204, 0.827, 0.6],
    hexLight: '#027a48',
    hexDark: '#34d399',
  },
};

export const CONDUIT_OFFSETS: readonly [number, number][] = [
  [-0.92, -0.56],
  [0.92, -0.56],
  [0.92, 0.56],
  [-0.92, 0.56],
];

export const PLATE_W = 2.86;
export const PLATE_H = 0.24;
export const PLATE_D = 1.92;
export const PLATE_HALF: Vec3 = [PLATE_W * 0.5, PLATE_H * 0.52, PLATE_D * 0.5];

export const ARCH_UI_FALLBACK: Record<
  AboutLocale,
  {
    iso: string;
    side: string;
    top: string;
    reset: string;
    explode: string;
    protocol: string;
    stack: string;
    decision: string;
    owners: string;
    canvasAria: string;
  }
> = {
  vi: {
    iso: 'Isometric',
    side: 'Mặt cạnh',
    top: 'Từ trên',
    reset: 'Đặt lại',
    explode: 'Độ tách lớp 3D',
    protocol: 'Giao thức',
    stack: 'Thành phần thực tế',
    decision: 'Quyết định kỹ thuật',
    owners: 'Kỹ sư phụ trách',
    canvasAria: 'Mô hình 3D tách lớp 5 tầng kiến trúc Code & Cafe',
  },
  en: {
    iso: 'Isometric',
    side: 'Side',
    top: 'Top',
    reset: 'Reset',
    explode: 'Explode Depth',
    protocol: 'Protocol',
    stack: 'Production Stack',
    decision: 'Architectural Decision',
    owners: 'Contributors',
    canvasAria: 'Interactive 3D exploded 5-layer architecture of Code & Cafe',
  },
  ja: {
    iso: 'アイソメ',
    side: '側面',
    top: '上面',
    reset: 'リセット',
    explode: '展開深度',
    protocol: 'プロトコル',
    stack: '構成技術',
    decision: '設計判断',
    owners: '担当エンジニア',
    canvasAria: 'Code & Cafe 5層アーキテクチャの3D分解ビュー',
  },
};

export function rgbCss(c: [number, number, number], alpha = 1): string {
  return `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${alpha.toFixed(3)})`;
}
