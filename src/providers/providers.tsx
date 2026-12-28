'use client';

import React, {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useState,
} from 'react';
import { CookiesProvider } from 'react-cookie';
import { Provider } from 'react-redux';

import { getBrowserCookies } from '@/lib/axios';
import { InitialAuthProvider } from '@/hooks/useAuthViewer';

import { persistor, store } from '@/store/auth.store';

import { CallProvider } from '@/providers/CallProvider';
import { ChatProvider } from '@/providers/ChatProvider';
import { I18nProviders } from '@/providers/i18n-provider';
import { NotificationProvider } from '@/providers/NotificationProvider';
import { ThemeProvider, useTheme } from '@/providers/theme-provider';
import type { IInitialAuthState } from '@/server/loaders';

const LazyWinterSnowfall = lazy(() => import('@/components/WinterSnowfall'));

function WinterSnowfallGate() {
  const { isWinterSeason, snowfallEnabled } = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isWinterSeason || !snowfallEnabled) {
      return;
    }
    let cancelled = false;
    const activate = () => {
      if (!cancelled) {
        startTransition(() => {
          setReady(true);
        });
      }
    };

    if (typeof window === 'undefined') {
      return;
    }

    const win = window as Window & {
      requestIdleCallback?: (
        cb: IdleRequestCallback,
        opts?: IdleRequestOptions,
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(activate, { timeout: 1500 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }

    const timer = win.setTimeout(activate, 300);
    return () => {
      cancelled = true;
      win.clearTimeout(timer);
    };
  }, [isWinterSeason, snowfallEnabled]);

  if (!ready || !isWinterSeason || !snowfallEnabled) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyWinterSnowfall />
    </Suspense>
  );
}

export function AppProviders({
  children,
  initialLang,
  initialAuth,
}: {
  children: React.ReactNode;
  initialLang?: string;
  initialAuth?: IInitialAuthState;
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
      <InitialAuthProvider value={initialAuth}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <WinterSnowfallGate />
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
      </InitialAuthProvider>
    </CookiesProvider>
  );
}
