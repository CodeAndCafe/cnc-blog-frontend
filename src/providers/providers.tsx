'use client';

import { useEffect } from 'react';
import { Provider } from 'react-redux';

import { persistor, store } from '@/store/auth.store';

import { ChatProvider } from '@/providers/ChatProvider';
import { I18nProviders } from '@/providers/i18n-provider';
import { ThemeProvider } from '@/providers/theme-provider';

export function AppProviders({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const state = persistor.getState();
    if (!state.bootstrapped && state.registry.length === 0) {
      persistor.persist();
    }
  }, []);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <Provider store={store}>
        <I18nProviders>
          <ChatProvider>{children}</ChatProvider>
        </I18nProviders>
      </Provider>
    </ThemeProvider>
  );
}
