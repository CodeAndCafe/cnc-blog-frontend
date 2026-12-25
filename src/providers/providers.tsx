'use client';

import { startTransition, useEffect } from 'react';
import { CookiesProvider } from 'react-cookie';
import { Provider } from 'react-redux';

import { getBrowserCookies } from '@/lib/axios';

import WinterSnowfall from '@/components/WinterSnowfall';

import { persistor, store } from '@/store/auth.store';

import { CallProvider } from '@/providers/CallProvider';
import { ChatProvider } from '@/providers/ChatProvider';
import { I18nProviders } from '@/providers/i18n-provider';
import { NotificationProvider } from '@/providers/NotificationProvider';
import { ThemeProvider } from '@/providers/theme-provider';

export function AppProviders({
  children,
  initialLang,
}: {
  children: React.ReactNode;
  initialLang?: string;
}) {
  useEffect(() => {
    const state = persistor.getState();
    if (!state.bootstrapped && state.registry.length === 0) {
      startTransition(() => {
        persistor.persist();
      });
    }
  }, []);

  return (
    <CookiesProvider cookies={getBrowserCookies()}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <WinterSnowfall />
        <Provider store={store}>
          <I18nProviders initialLang={initialLang}>
            <NotificationProvider>
              <ChatProvider>
                <CallProvider>{children}</CallProvider>
              </ChatProvider>
            </NotificationProvider>
          </I18nProviders>
        </Provider>
      </ThemeProvider>
    </CookiesProvider>
  );
}
