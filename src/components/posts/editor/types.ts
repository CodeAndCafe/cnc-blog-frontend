import type { IPostTranslations, PostLocale } from '@/types/model/posts';

export const MAX_POST_CATEGORIES = 20;
export const MAX_JSON_IMPORT_BYTES = 4 * 1024 * 1024;

export type LoadErrorKind = 'none' | 'not_found' | 'forbidden' | 'error';
export type DraftCompletionStatus = 'complete' | 'partial' | 'empty';
export type EditorMode = 'visual' | 'html';
export type MobilePane = 'editor' | 'preview';

export interface LocaleDraft {
  title: string;
  description: string;
  content: string;
}

export type LocaleDraftsMap = Record<PostLocale, LocaleDraft>;

export interface EditorToastState {
  kind: 'error' | 'info';
  message: string;
}

export interface SharedPostMeta {
  image: string;
  categoryList: string[];
}

export interface ValidatedPostPayload {
  defaultLocale: PostLocale;
  title: string;
  description: string;
  content: string;
  translations: IPostTranslations;
}

export interface PostDialogState {
  visible: boolean;
  message: string;
  title: string;
  submitBtn: string;
  cancelBtn: string;
  onSubmit: () => void;
  onCancel: () => void;
}

export interface PublishModalState {
  visible: boolean;
  title: string;
  submitBtn: string;
  cancelBtn: string;
}
