'use client';

import { useLocation } from '@tanstack/react-router';
import { useEffect } from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';
import {
  changeAppLanguage,
  ensureLocaleLoaded,
  isRouteLocaleCovered,
} from '@/lib/i18n/loader';

const SUPPORTED_HTML_LANGS = new Set(['vi', 'en', 'ja']);

function normalizeHtmlLang(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_HTML_LANGS.has(base) ? base : null;
}

export function I18nClient({ children }: { children: React.ReactNode }) {
  const { i18n } = useTranslation();
  const pathname = useLocation({ select: (location) => location.pathname });
  const [cookies] = useCookies(['locale', 'i18next', 'NEXT_LOCALE']);
  const cookieLang = normalizeHtmlLang(
    cookies.locale || cookies.i18next || cookies.NEXT_LOCALE,
  );

  useEffect(() => {
    if (cookieLang && i18n.language !== cookieLang) {
      void changeAppLanguage(cookieLang, i18n);
    }

    const activeLang =
      cookieLang ||
      normalizeHtmlLang(i18n.resolvedLanguage || i18n.language) ||
      'vi';
    if (document.documentElement.lang !== activeLang) {
      document.documentElement.lang = activeLang;
    }

    if (!isRouteLocaleCovered(pathname, activeLang, i18n)) {
      void ensureLocaleLoaded(activeLang, i18n);
    }
  }, [cookieLang, i18n, pathname]);

  useEffect(() => {
    const syncDocumentLang = (lng?: string) => {
      const nextLang =
        normalizeHtmlLang(lng || i18n.resolvedLanguage || i18n.language) ||
        'vi';
      if (document.documentElement.lang !== nextLang) {
        document.documentElement.lang = nextLang;
      }
    };

    i18n.on('languageChanged', syncDocumentLang);
    return () => {
      i18n.off('languageChanged', syncDocumentLang);
    };
  }, [i18n]);

  return children;
}
