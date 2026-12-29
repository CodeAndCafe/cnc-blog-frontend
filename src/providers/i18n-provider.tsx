'use client';

import React, { useMemo } from 'react';

import { I18nextProvider } from '@/lib/i18n/engine';

import { I18nClient } from '@/components/I18nClient';

import { initI18n } from '@/plugins/i18n';

export function I18nProviders({
  children,
  initialLang,
}: {
  children: React.ReactNode;
  initialLang?: string;
}) {
  const i18n = useMemo(() => initI18n(initialLang), [initialLang]);

  return (
    <I18nextProvider i18n={i18n}>
      <I18nClient>{children}</I18nClient>
    </I18nextProvider>
  );
}
