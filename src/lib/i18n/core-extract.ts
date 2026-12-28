export interface I18nSeedPayload {
  lang: string;
  data: Record<string, unknown>;
}

const HOME_CHAT_KEYS = [
  'authorPrefix',
  'dmAuthor',
  'dmAuthorFull',
  'shareSectionTitle',
  'welcomeDesc',
] as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function pickKeys(
  source: Record<string, unknown> | null,
  keys: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!source) return out;
  for (const key of keys) {
    if (key in source) {
      out[key] = source[key];
    }
  }
  return out;
}

export function extractCoreLocaleSlice(
  fullLocale: Record<string, unknown>,
): Record<string, unknown> {
  const pages = asRecord(fullLocale.pages);
  const chat = asRecord(fullLocale.chat);
  const theme = asRecord(fullLocale.theme);
  const themePresets = asRecord(theme?.presets);
  const compactThemePresets: Record<string, unknown> = {};

  if (themePresets) {
    for (const [presetId, presetVal] of Object.entries(themePresets)) {
      const presetObj = asRecord(presetVal);
      if (presetObj && 'name' in presetObj) {
        compactThemePresets[presetId] = { name: presetObj.name };
      }
    }
  }

  return {
    common: fullLocale.common,
    header: fullLocale.header,
    footer: fullLocale.footer,
    errors: fullLocale.errors,
    share: fullLocale.share,
    theme: theme
      ? {
          triggerAria: theme.triggerAria,
          triggerTitle: theme.triggerTitle,
          presets: compactThemePresets,
        }
      : {},
    pages: pickKeys(pages, ['posts', 'deletePost']),
    chat: pickKeys(chat, HOME_CHAT_KEYS),
  };
}

export function extractRouteLocaleSlice(
  fullLocale: Record<string, unknown>,
  pathname: string,
): Record<string, unknown> {
  if (pathname === '/' || pathname === '') {
    return extractCoreLocaleSlice(fullLocale);
  }

  const base = extractCoreLocaleSlice(fullLocale);
  const pages = asRecord(fullLocale.pages);

  if (pathname.startsWith('/blogs/')) {
    return {
      ...base,
      comments: fullLocale.comments,
      pages: pickKeys(pages, ['posts', 'deletePost', 'newPost', 'editPost']),
    };
  }

  if (pathname === '/app') {
    return {
      ...base,
      mobileApp: fullLocale.mobileApp,
    };
  }

  if (pathname === '/about') {
    return base;
  }

  if (
    pathname === '/login' ||
    pathname === '/create-account' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    pathname === '/verify-email' ||
    pathname.startsWith('/auth/')
  ) {
    return {
      ...base,
      pages: pickKeys(pages, [
        'posts',
        'deletePost',
        'login',
        'register',
        'forgotPassword',
        'resetPassword',
        'verifyEmail',
        'sso',
      ]),
    };
  }

  if (pathname === '/new-post') {
    return {
      ...base,
      pages: pickKeys(pages, ['posts', 'deletePost', 'newPost', 'editPost']),
    };
  }

  if (pathname.startsWith('/interviews')) {
    return {
      ...base,
      pages: pickKeys(pages, ['posts', 'deletePost', 'interviews']),
    };
  }

  if (pathname === '/cv-studio') {
    return {
      ...base,
      theme: fullLocale.theme,
      pages: pickKeys(pages, ['posts', 'deletePost', 'cv']),
    };
  }

  if (pathname === '/messenger' || pathname.startsWith('/messenger/')) {
    return {
      ...base,
      chat: fullLocale.chat,
      call: fullLocale.call,
      notifications: fullLocale.notifications,
    };
  }

  // Public profile / CV pages (/:username) and fallback routes
  return {
    ...base,
    pages: pickKeys(pages, ['posts', 'deletePost', 'cv']),
  };
}
