import i18next, { type i18n as I18nInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { i18nConfig } from '@/i18n/config';
import en from '@/locales/en.json';
import ja from '@/locales/ja.json';
import vi from '@/locales/vi.json';

const resources = {
  en: { translation: en },
  vi: { translation: vi },
  ja: { translation: ja },
};

const SUPPORTED_LANGS = new Set(i18nConfig.locales);

export function normalizeLocale(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') {
    return i18nConfig.defaultLocale;
  }
  const base = raw.trim().toLowerCase().split('-')[0];
  return SUPPORTED_LANGS.has(base) ? base : i18nConfig.defaultLocale;
}

export function initI18n(initialLang?: string): I18nInstance {
  const resolvedLang = normalizeLocale(initialLang);

  // Create a dedicated per-request instance on SSR so concurrent requests
  // with different locale cookies never mutate a shared singleton.
  if (typeof window === 'undefined') {
    const serverInstance = i18next.createInstance();
    void serverInstance.use(initReactI18next).init({
      resources,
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

  if (!i18next.isInitialized) {
    void i18next.use(initReactI18next).init({
      resources,
      lng: resolvedLang,
      fallbackLng: i18nConfig.defaultLocale,
      supportedLngs: i18nConfig.locales,
      interpolation: {
        escapeValue: false,
      },
      initImmediate: false,
    });
  } else if (initialLang && i18next.language !== resolvedLang) {
    void i18next.changeLanguage(resolvedLang);
  }

  return i18next;
}
