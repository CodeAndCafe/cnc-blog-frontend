'use client';

import { useCallback } from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';
import { changeAppLanguage } from '@/lib/i18n/loader';

export const SUPPORTED_LOCALES = ['vi', 'en', 'ja'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_OPTIONS: ReadonlyArray<{
  code: AppLocale;
  shortLabel: string;
  nativeLabel: string;
}> = [
  { code: 'vi', shortLabel: 'VI', nativeLabel: 'Tiếng Việt' },
  { code: 'en', shortLabel: 'EN', nativeLabel: 'English' },
  { code: 'ja', shortLabel: 'JA', nativeLabel: '日本語' },
];

export function normalizeAppLocale(raw?: string | null): AppLocale {
  if (!raw || typeof raw !== 'string') return 'vi';
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (base === 'en' || base === 'ja' || base === 'vi') {
    return base;
  }
  return 'vi';
}

export function useLocale() {
  const { i18n } = useTranslation();
  const [cookies, setCookie] = useCookies(['locale']);

  const currentLocale: AppLocale = normalizeAppLocale(
    i18n.resolvedLanguage || i18n.language || cookies.locale,
  );

  const changeLanguage = useCallback(
    (value: string) => {
      const next = normalizeAppLocale(value);
      setCookie('locale', next, {
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
        sameSite: 'lax',
      });
      if (i18n.language !== next) {
        void changeAppLanguage(next, i18n);
      }
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
    },
    [i18n, setCookie],
  );

  return {
    changeLanguage,
    currentLocale,
  };
}
