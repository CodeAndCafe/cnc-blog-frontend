import { isApiError } from '@/utils/error';
import {
  hasMeaningfulHtmlContent,
  normalizePostLocale,
  POST_LOCALE_META,
  POST_LOCALES,
} from '@/utils/post-i18n';

import { hasComplexRichHtml } from './previewSanitizer';
import {
  type DraftCompletionStatus,
  type LocaleDraft,
  type LocaleDraftsMap,
  MAX_POST_CATEGORIES,
} from './types';

import type { IPostItemDetail, PostLocale } from '@/types/model/posts';

export function createEmptyDrafts(): LocaleDraftsMap {
  return {
    vi: { title: '', description: '', content: '' },
    en: { title: '', description: '', content: '' },
    ja: { title: '', description: '', content: '' },
  };
}

export function getDraftStatus(draft: LocaleDraft): DraftCompletionStatus {
  const hasTitle = draft.title.trim().length > 0;
  const hasDescription = draft.description.trim().length > 0;
  const hasBody = hasMeaningfulHtmlContent(draft.content);
  if (hasTitle && hasDescription && hasBody) {
    return 'complete';
  }
  if (!hasTitle && !hasDescription && !hasBody) {
    return 'empty';
  }
  return 'partial';
}

export function formatLocaleDisplay(loc: PostLocale): string {
  const meta = POST_LOCALE_META[loc];
  return `${meta.nativeLabel} (${meta.shortLabel})`;
}

export function countDraftWords(content: string): number {
  if (!content) return 0;
  const plainText = content
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plainText) return 0;
  return plainText.split(' ').filter(Boolean).length;
}

export function getApiErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const obj = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown; data?: { status?: unknown } };
  };
  const raw =
    obj.status ??
    obj.statusCode ??
    obj.response?.status ??
    obj.response?.data?.status;
  const num = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function isAuthError(error: unknown): boolean {
  const status = getApiErrorStatus(error);
  if (status === 401) return true;
  if (isApiError(error) && error.message) {
    const lower = error.message.toLowerCase();
    return (
      lower.includes('token is missing') ||
      lower.includes('token is expired') ||
      lower.includes('not authorized')
    );
  }
  return false;
}

export function normalizeCategories(items: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned.slice(0, MAX_POST_CATEGORIES);
}

export function hydrateDraftsFromPost(fetched: IPostItemDetail): {
  defaultLocale: PostLocale;
  drafts: LocaleDraftsMap;
} {
  const fetchedDefault = normalizePostLocale(fetched.defaultLocale);
  const hydratedDrafts = createEmptyDrafts();

  for (const loc of POST_LOCALES) {
    const entry = fetched.translations?.[loc];
    const isDefault = loc === fetchedDefault;
    hydratedDrafts[loc] = {
      title:
        entry?.title && entry.title.length > 0
          ? entry.title
          : isDefault
            ? fetched.title || ''
            : '',
      description:
        entry?.description && entry.description.length > 0
          ? entry.description
          : isDefault
            ? fetched.description || ''
            : '',
      content:
        entry?.content && entry.content.length > 0
          ? entry.content
          : isDefault
            ? fetched.content || ''
            : '',
    };
  }

  return { defaultLocale: fetchedDefault, drafts: hydratedDrafts };
}

export type ImportedPostParseResult =
  | {
      ok: true;
      defaultLocale: PostLocale;
      drafts: LocaleDraftsMap;
      image: string | undefined;
      categories: string[] | undefined;
      localeCount: number;
    }
  | {
      ok: false;
      error: string;
    };

export function parseImportedPostJson(
  rawText: string,
): ImportedPostParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON root must be an object' };
  }

  const obj = parsed as Record<string, unknown>;
  const defaultLocale = normalizePostLocale(
    typeof obj.defaultLocale === 'string' ? obj.defaultLocale : undefined,
  );

  const topTitle = typeof obj.title === 'string' ? obj.title : '';
  const topDescription =
    typeof obj.description === 'string' ? obj.description : '';
  const topContent = typeof obj.content === 'string' ? obj.content : '';

  const rawTranslations =
    obj.translations &&
    typeof obj.translations === 'object' &&
    !Array.isArray(obj.translations)
      ? (obj.translations as Record<string, unknown>)
      : undefined;

  const drafts = createEmptyDrafts();
  let localeCount = 0;

  for (const loc of POST_LOCALES) {
    const rawEntry = rawTranslations?.[loc];
    const entry =
      rawEntry && typeof rawEntry === 'object' && !Array.isArray(rawEntry)
        ? (rawEntry as Record<string, unknown>)
        : undefined;
    const isDefault = loc === defaultLocale;

    const entryTitle = typeof entry?.title === 'string' ? entry.title : '';
    const entryDescription =
      typeof entry?.description === 'string' ? entry.description : '';
    const entryContent =
      typeof entry?.content === 'string' ? entry.content : '';

    const candidate: LocaleDraft = {
      title: entryTitle.length > 0 ? entryTitle : isDefault ? topTitle : '',
      description:
        entryDescription.length > 0
          ? entryDescription
          : isDefault
            ? topDescription
            : '',
      content:
        entryContent.length > 0 ? entryContent : isDefault ? topContent : '',
    };

    if (
      getDraftStatus(candidate) !== 'empty' ||
      hasComplexRichHtml(candidate.content)
    ) {
      drafts[loc] = candidate;
      localeCount += 1;
    }
  }

  if (localeCount === 0) {
    return { ok: false, error: 'No valid locale entry found' };
  }

  const image = typeof obj.image === 'string' ? obj.image.trim() : undefined;

  let categories: string[] | undefined;
  if (Array.isArray(obj.categories)) {
    categories = normalizeCategories(
      obj.categories.filter((item): item is string => typeof item === 'string'),
    );
  } else if (typeof obj.categories === 'string') {
    categories = normalizeCategories(obj.categories.split(','));
  }

  return {
    ok: true,
    defaultLocale,
    drafts,
    image,
    categories,
    localeCount,
  };
}
