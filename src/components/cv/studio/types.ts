import type { ICvProfile } from '@/types/model/cv';

export type StudioTab = 'identity' | 'blocks' | 'theme';
export type ViewMode = 'split' | 'editor' | 'preview';

export interface StatusBannerState {
  kind: 'success' | 'error';
  text: string;
}

export type UpdateCvFn = (updater: (prev: ICvProfile) => ICvProfile) => void;

export const AVATAR_QUICK_SEEDS = [
  'cnc',
  'builder',
  'designer',
  'rust',
  'editorial',
] as const;
