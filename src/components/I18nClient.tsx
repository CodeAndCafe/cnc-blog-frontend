'use client';

import { useEffect } from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';

const SUPPORTED_HTML_LANGS = new Set(['vi', 'en', 'ja']);

function normalizeHtmlLang(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const base = raw.trim().toLowerCase().split('-')[0];
  return SUPPORTED_HTML_LANGS.has(base) ? base : null;
}

export function I18nClient({ children }: { children: React.ReactNode }) {
  const { i18n } = useTranslation();
  const [cookies] = useCookies(['locale', 'i18next', 'NEXT_LOCALE']);
  const cookieLang = normalizeHtmlLang(
    cookies.locale || cookies.i18next || cookies.NEXT_LOCALE,
  );

  useEffect(() => {
    if (cookieLang && i18n.language !== cookieLang) {
      void i18n.changeLanguage(cookieLang);
    }

    const activeLang =
      cookieLang ||
      normalizeHtmlLang(i18n.resolvedLanguage || i18n.language) ||
      'vi';
    if (document.documentElement.lang !== activeLang) {
      document.documentElement.lang = activeLang;
    }
  }, [cookieLang, i18n]);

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
