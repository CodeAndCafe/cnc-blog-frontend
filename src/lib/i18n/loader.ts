import i18next, { type i18n as I18nInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import coreVi from 'virtual:i18n-core-vi';
import ssrResources from 'virtual:i18n-ssr-resources';

import {
  type I18nSeedPayload,
  extractRouteLocaleSlice,
} from '@/lib/i18n/core-extract';

import { i18nConfig } from '@/i18n/config';

const SUPPORTED_LANGS = new Set(i18nConfig.locales);
const loadedFullLocales = new Set<string>();
const inFlightLocaleLoads = new Map<string, Promise<void>>();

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
  if (resolvedLang === 'vi' && (pathname === '/' || pathname === '')) {
    return null;
  }
  const full = ssrResources[resolvedLang]?.translation;
  if (!full) {
    return null;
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
  instance: I18nInstance = i18next,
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
      if (instance.isInitialized) {
        instance.addResourceBundle(lang, 'translation', bundle, true, true);
      }
      if (i18next.isInitialized && i18next !== instance) {
        i18next.addResourceBundle(lang, 'translation', bundle, true, true);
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
  instance: I18nInstance = i18next,
): Promise<void> {
  const lang = normalizeLocale(rawLang);
  await ensureLocaleLoaded(lang, instance);
  if (instance.language !== lang) {
    await instance.changeLanguage(lang);
  }
}

export function initI18n(initialLang?: string): I18nInstance {
  const resolvedLang = normalizeLocale(initialLang);

  // Create a dedicated per-request instance on SSR so concurrent requests
  // with different locale cookies never mutate a shared singleton.
  if (typeof window === 'undefined') {
    const serverInstance = i18next.createInstance();
    void serverInstance.use(initReactI18next).init({
      resources: ssrResources,
      lng: resolvedLang,
      fallbackLng: i18nConfig.defaultLocale,
      supportedLngs: i18nConfig.locales,
      interpolation: {
        escapeValue: false,
      },
      initImmediate: false,
    });
    return serverInstance;
  }

  const seed = window.__CNC_I18N_SEED__;
  const clientResources: Record<
    string,
    { translation: Record<string, unknown> }
  > = {
    vi: { translation: coreVi },
  };
  if (seed && seed.lang && seed.data) {
    const seedLang = normalizeLocale(seed.lang);
    if (seedLang === 'vi') {
      clientResources.vi = {
        translation: { ...coreVi, ...seed.data },
      };
    } else {
      clientResources[seedLang] = { translation: seed.data };
    }
  }

  if (!i18next.isInitialized) {
    void i18next.use(initReactI18next).init({
      resources: clientResources,
      lng: resolvedLang,
      fallbackLng: i18nConfig.defaultLocale,
      supportedLngs: i18nConfig.locales,
      partialBundledLanguages: true,
      react: {
        bindI18n: 'languageChanged loaded',
        bindI18nStore: 'added',
        useSuspense: false,
      },
      interpolation: {
        escapeValue: false,
      },
      initImmediate: false,
    });
  } else {
    if (seed && seed.lang && seed.data) {
      const seedLang = normalizeLocale(seed.lang);
      i18next.addResourceBundle(seedLang, 'translation', seed.data, true, true);
    }
    if (initialLang && i18next.language !== resolvedLang) {
      void changeAppLanguage(resolvedLang, i18next);
    }
  }

  return i18next;
}
