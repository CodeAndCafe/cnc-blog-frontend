import type {
  IPostTranslation,
  IPostTranslations,
  PostLocale,
} from '@/types/model/posts';

export const POST_LOCALES: readonly PostLocale[] = ['vi', 'en', 'ja'] as const;

export interface IPostLocaleMeta {
  code: PostLocale;
  shortLabel: string;
  nativeLabel: string;
  bcp47: string;
  ogLocale: string;
}

export const POST_LOCALE_META: Record<PostLocale, IPostLocaleMeta> = {
  vi: {
    code: 'vi',
    shortLabel: 'VI',
    nativeLabel: 'Tiếng Việt',
    bcp47: 'vi-VN',
    ogLocale: 'vi_VN',
  },
  en: {
    code: 'en',
    shortLabel: 'EN',
    nativeLabel: 'English',
    bcp47: 'en-US',
    ogLocale: 'en_US',
  },
  ja: {
    code: 'ja',
    shortLabel: 'JA',
    nativeLabel: '日本語',
    bcp47: 'ja-JP',
    ogLocale: 'ja_JP',
  },
};

export interface ILocalizablePostLike {
  title?: string | null;
  description?: string | null;
  content?: string | null;
  defaultLocale?: PostLocale | string | null;
  availableLocales?: ReadonlyArray<PostLocale | string> | null;
  translations?: IPostTranslations | null;
}

export interface IResolvedLocalizedPost {
  title: string;
  description: string;
  content: string;
  defaultLocale: PostLocale;
  resolvedLocale: PostLocale;
  availableLocales: PostLocale[];
  isFallback: boolean;
}

function parseStrictPostLocale(value?: string | null): PostLocale | null {
  if (!value || typeof value !== 'string') {
    return null;
  }
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  if (base === 'vi' || base === 'en' || base === 'ja') {
    return base;
  }
  return null;
}

function hasNonEmptyText(value?: string | null): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Checks whether an HTML string from Quill contains visible text or embedded media.
 */
export function hasMeaningfulHtmlContent(html?: string | null): boolean {
  if (!html || typeof html !== 'string') {
    return false;
  }
  const trimmed = html.trim();
  if (!trimmed || trimmed === '<p><br></p>' || trimmed === '<p></p>') {
    return false;
  }
  if (/<(img|iframe|video|embed|audio|hr|svg)\b/i.test(trimmed)) {
    return true;
  }
  const plain = trimmed
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 0;
}

/**
 * Normalize an arbitrary locale string to a supported `PostLocale`, defaulting to `'vi'`.
 */
export function normalizePostLocale(value?: string | null): PostLocale {
  return parseStrictPostLocale(value) ?? 'vi';
}

/**
 * Resolve the list of available locales for a post, preferring `availableLocales`,
 * deriving from `translations` keys with a non-empty title, or falling back to `[defaultLocale]`.
 */
export function getAvailablePostLocales(
  post?: ILocalizablePostLike | null,
): PostLocale[] {
  if (!post) {
    return ['vi'];
  }

  if (
    Array.isArray(post.availableLocales) &&
    post.availableLocales.length > 0
  ) {
    const valid = new Set<PostLocale>();
    for (const entry of post.availableLocales) {
      const parsed = parseStrictPostLocale(entry);
      if (parsed) {
        valid.add(parsed);
      }
    }
    if (valid.size > 0) {
      return POST_LOCALES.filter((loc) => valid.has(loc));
    }
  }

  if (post.translations && typeof post.translations === 'object') {
    const derived = POST_LOCALES.filter((loc) =>
      hasNonEmptyText(post.translations?.[loc]?.title),
    );
    if (derived.length > 0) {
      return derived;
    }
  }

  return [normalizePostLocale(post.defaultLocale)];
}

/**
 * Resolve localized `title`, `description`, and `content` for a post against `requestedLocale`.
 *
 * Fallback priority:
 * `translations[requestedLocale]` -> `translations[defaultLocale]` -> `translations.vi`
 * -> `translations.en` -> `translations.ja` -> top-level `{ title, description, content }`.
 */
export function resolveLocalizedPost(
  post: ILocalizablePostLike | null | undefined,
  requestedLocale?: string | null,
): IResolvedLocalizedPost {
  const requested = normalizePostLocale(requestedLocale);
  const defaultLocale = normalizePostLocale(post?.defaultLocale);
  const availableLocales = getAvailablePostLocales(post);

  if (!post) {
    return {
      title: '',
      description: '',
      content: '',
      defaultLocale,
      resolvedLocale: defaultLocale,
      availableLocales,
      isFallback: defaultLocale !== requested,
    };
  }

  const translations = post.translations ?? undefined;
  const candidateOrder: PostLocale[] = [];
  const pushCandidate = (loc: PostLocale) => {
    if (!candidateOrder.includes(loc)) {
      candidateOrder.push(loc);
    }
  };

  pushCandidate(requested);
  pushCandidate(defaultLocale);
  for (const loc of POST_LOCALES) {
    pushCandidate(loc);
  }

  let matchedLocale: PostLocale | null = null;
  let matchedEntry: IPostTranslation | null = null;

  if (translations && typeof translations === 'object') {
    for (const loc of candidateOrder) {
      const candidate = translations[loc];
      if (candidate && hasNonEmptyText(candidate.title)) {
        matchedLocale = loc;
        matchedEntry = candidate;
        break;
      }
    }
  }

  if (matchedLocale && matchedEntry) {
    const defaultEntry = translations?.[defaultLocale];
    const title = matchedEntry.title;
    const description = hasNonEmptyText(matchedEntry.description)
      ? matchedEntry.description
      : matchedLocale === defaultLocale
        ? post.description || ''
        : (hasNonEmptyText(defaultEntry?.description)
            ? defaultEntry.description
            : '') ||
          post.description ||
          '';

    let content = '';
    if (hasNonEmptyText(matchedEntry.content)) {
      content = matchedEntry.content;
    } else if (matchedLocale === defaultLocale) {
      content = post.content || '';
    } else {
      content =
        (hasNonEmptyText(defaultEntry?.content) ? defaultEntry.content : '') ||
        post.content ||
        '';
    }

    return {
      title,
      description,
      content,
      defaultLocale,
      resolvedLocale: matchedLocale,
      availableLocales,
      isFallback: matchedLocale !== requested,
    };
  }

  return {
    title: post.title || '',
    description: post.description || '',
    content: post.content || '',
    defaultLocale,
    resolvedLocale: defaultLocale,
    availableLocales,
    isFallback: defaultLocale !== requested,
  };
}
