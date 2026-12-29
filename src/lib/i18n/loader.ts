import coreVi from 'virtual:i18n-core-vi';
import ssrResources from 'virtual:i18n-ssr-resources';

import {
  type I18nSeedPayload,
  extractRouteLocaleSlice,
} from '@/lib/i18n/core-extract';
import {
  type I18nInstance,
  createI18nInstance,
  sharedI18nInstance,
} from '@/lib/i18n/engine';

import { i18nConfig } from '@/i18n/config';

const SUPPORTED_LANGS = new Set(i18nConfig.locales);
const loadedFullLocales = new Set<string>();
const inFlightLocaleLoads = new Map<string, Promise<void>>();
let ssrSeededRoute: { lang: string; pathname: string } | null = null;

function normalizeRoutePath(pathname: string): string {
  const cleaned = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '');
  return cleaned || '/';
}

/**
 * Routes whose Vietnamese UI copy is 100% covered synchronously by `coreVi`
 * (or route-bundled slices such as `virtual:i18n-mobile-app-vi` on `/app`)
 * without downloading the full 56 KB `vi.json` on initial load.
 */
export function isCoreCoveredViRoute(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);
  return (
    normalized === '/' ||
    normalized === '/about' ||
    normalized === '/app' ||
    (normalized.startsWith('/blogs/') && !normalized.endsWith('/edit'))
  );
}

/**
 * Determine whether `pathname` already has all required translations in memory
 * for `rawLang` (via full locale bundle, coreVi/route bundle, or matching SSR
 * bootstrap seed) so `I18nClient` and `__root.tsx` avoid eager `vi-*.js` loads.
 */
export function isRouteLocaleCovered(
  pathname: string,
  rawLang?: string | null,
  instance: I18nInstance = sharedI18nInstance,
): boolean {
  const lang = normalizeLocale(
    rawLang || instance.resolvedLanguage || instance.language,
  );
  if (loadedFullLocales.has(lang)) {
    return true;
  }
  const normalized = normalizeRoutePath(pathname);
  if (lang === 'vi' && isCoreCoveredViRoute(normalized)) {
    return true;
  }
  if (
    ssrSeededRoute &&
    ssrSeededRoute.lang === lang &&
    ssrSeededRoute.pathname === normalized &&
    normalized !== '/messenger' &&
    !normalized.startsWith('/messenger/')
  ) {
    return true;
  }
  return false;
}

/**
 * Synchronously register a route-bundled resource slice (e.g. `mobileApp` on
 * `/app`) on the shared i18n instance regardless of whether `initI18n()` has
 * run yet, guaranteeing hydration parity before React renders.
 */
export function registerRouteResourceBundle(
  rawLang: string,
  resources: Record<string, unknown>,
  instance: I18nInstance = sharedI18nInstance,
): void {
  const lang = normalizeLocale(rawLang);
  instance.addResourceBundle(lang, 'translation', resources, true, false);
}

declare global {
  interface Window {
    __CNC_I18N_SEED__?: I18nSeedPayload;
  }
}

export function normalizeLocale(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') {
    return i18nConfig.defaultLocale;
  }
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGS.has(base) ? base : i18nConfig.defaultLocale;
}

export function getSsrLocaleSeed(
  lang: string,
  pathname: string,
): I18nSeedPayload | null {
  if (!import.meta.env.SSR) {
    return null;
  }
  const resolvedLang = normalizeLocale(lang);
  const full = ssrResources[resolvedLang]?.translation;
  if (!full) {
    return null;
  }

  // `coreVi` is already bundled in client JS; never re-emit it on `vi` routes.
  if (resolvedLang === 'vi') {
    if (isCoreCoveredViRoute(pathname)) {
      return null;
    }
    const slice = extractRouteLocaleSlice(full, pathname);
    const delta: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(slice)) {
      if (
        k === 'common' ||
        k === 'nav' ||
        k === 'header' ||
        k === 'footer' ||
        k === 'errors' ||
        k === 'share'
      ) {
        continue;
      }
      if (k === 'theme' && pathname !== '/cv-studio') {
        continue;
      }
      if (k === 'chat' && !pathname.startsWith('/messenger')) {
        continue;
      }
      delta[k] = v;
    }
    return Object.keys(delta).length > 0 ? { lang: 'vi', data: delta } : null;
  }

  return {
    lang: resolvedLang,
    data: extractRouteLocaleSlice(full, pathname),
  };
}

async function importLocaleJson(
  lang: string,
): Promise<Record<string, unknown>> {
  if (lang === 'en') {
    const mod = await import('@/locales/en.json');
    return mod.default as unknown as Record<string, unknown>;
  }
  if (lang === 'ja') {
    const mod = await import('@/locales/ja.json');
    return mod.default as unknown as Record<string, unknown>;
  }
  const mod = await import('@/locales/vi.json');
  return mod.default as unknown as Record<string, unknown>;
}

export function isLocaleFullyLoaded(rawLang?: string | null): boolean {
  const lang = normalizeLocale(rawLang);
  return loadedFullLocales.has(lang);
}

export async function ensureLocaleLoaded(
  rawLang?: string | null,
  instance: I18nInstance = sharedI18nInstance,
): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }
  const lang = normalizeLocale(
    rawLang || instance.resolvedLanguage || instance.language,
  );
  if (loadedFullLocales.has(lang)) {
    return;
  }
  const existing = inFlightLocaleLoads.get(lang);
  if (existing) {
    return existing;
  }
  const promise = importLocaleJson(lang)
    .then((bundle) => {
      // Always register onto the i18n instance even if called before initI18n()
      // completes so preloaded route locales are never silently dropped.
      instance.addResourceBundle(lang, 'translation', bundle, true, true);
      if (sharedI18nInstance !== instance) {
        sharedI18nInstance.addResourceBundle(
          lang,
          'translation',
          bundle,
          true,
          true,
        );
      }
      loadedFullLocales.add(lang);
    })
    .finally(() => {
      inFlightLocaleLoads.delete(lang);
    });
  inFlightLocaleLoads.set(lang, promise);
  return promise;
}

export async function changeAppLanguage(
  rawLang: string,
  instance: I18nInstance = sharedI18nInstance,
): Promise<void> {
  const lang = normalizeLocale(rawLang);
  await ensureLocaleLoaded(lang, instance);
  if (instance.language !== lang) {
    await instance.changeLanguage(lang);
  }
}

export function initI18n(initialLang?: string): I18nInstance {
  const resolvedLang = normalizeLocale(initialLang);

  // Create a dedicated lightweight per-request instance on SSR so concurrent
  // requests with different locale cookies never mutate shared state.
  if (typeof window === 'undefined') {
    return createI18nInstance({
      resources: ssrResources,
      lng: resolvedLang,
      fallbackLng: i18nConfig.defaultLocale,
    });
  }

  const seed = window.__CNC_I18N_SEED__;
  if (!sharedI18nInstance.isInitialized) {
    sharedI18nInstance.isInitialized = true;
    // Use overwrite=false so route bundles registered at module load time
    // (such as mobileAppVi on /app) or full locales preloaded early stay intact.
    sharedI18nInstance.addResourceBundle(
      'vi',
      'translation',
      coreVi,
      true,
      false,
    );
    if (seed && seed.lang && seed.data) {
      const seedLang = normalizeLocale(seed.lang);
      ssrSeededRoute = {
        lang: seedLang,
        pathname: normalizeRoutePath(window.location?.pathname || '/'),
      };
      sharedI18nInstance.addResourceBundle(
        seedLang,
        'translation',
        seed.data,
        true,
        !loadedFullLocales.has(seedLang),
      );
    }
    if (sharedI18nInstance.language !== resolvedLang) {
      void sharedI18nInstance.changeLanguage(resolvedLang);
    }
  } else {
    if (seed && seed.lang && seed.data) {
      const seedLang = normalizeLocale(seed.lang);
      if (!ssrSeededRoute) {
        ssrSeededRoute = {
          lang: seedLang,
          pathname: normalizeRoutePath(window.location?.pathname || '/'),
        };
      }
      sharedI18nInstance.addResourceBundle(
        seedLang,
        'translation',
        seed.data,
        true,
        !loadedFullLocales.has(seedLang),
      );
    }
    if (initialLang && sharedI18nInstance.language !== resolvedLang) {
      void changeAppLanguage(resolvedLang, sharedI18nInstance);
    }
  }

  return sharedI18nInstance;
}
