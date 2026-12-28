'use client';

import React, {
  createContext,
  lazy,
  startTransition,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';

import { ensureLocaleLoaded } from '@/lib/i18n/loader';
import { useInitialAuth } from '@/hooks/useAuthViewer';

import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';

import type { INotificationItem } from '@/types/model/notification';

export {
  getNotificationActionKey,
  NotificationAvatar,
  NotificationKindBadge,
} from '@/providers/notification-shared';

export interface INotificationContextValue {
  mounted: boolean;
  isAuthenticated: boolean;
  notifications: INotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  isMarkingAll: boolean;
  sseConnected: boolean;
  fetchNotifications: () => Promise<void>;
  openNotification: (item: INotificationItem) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<INotificationContextValue | null>(
  null,
);

const LazyNotificationRuntime = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/providers/NotificationProviderImpl'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

const NOOP_ASYNC = async (): Promise<void> => {};
const EMPTY_NOTIFICATIONS: INotificationItem[] = [];

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialAuth = useInitialAuth();
  const [cookies] = useCookies(['accessToken', 'ssoToken']);
  const [mounted, setMounted] = useState(false);
  const [liveValue, setLiveValue] = useState<INotificationContextValue | null>(
    null,
  );

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  const hasToken = useMemo(() => {
    if (!mounted) return false;
    const raw = cookies.accessToken || cookies.ssoToken;
    return typeof raw === 'string' ? Boolean(raw.trim()) : Boolean(raw);
  }, [mounted, cookies.accessToken, cookies.ssoToken]);

  useEffect(() => {
    if (!hasToken) {
      setLiveValue(null);
    }
  }, [hasToken]);

  const isAuthenticatedFallback = mounted
    ? hasToken
    : initialAuth.isAuthenticated;

  const fallbackValue = useMemo<INotificationContextValue>(
    () => ({
      mounted,
      isAuthenticated: isAuthenticatedFallback,
      notifications: EMPTY_NOTIFICATIONS,
      unreadCount: 0,
      isLoading: false,
      isMarkingAll: false,
      sseConnected: false,
      fetchNotifications: NOOP_ASYNC,
      openNotification: NOOP_ASYNC,
      markAllRead: NOOP_ASYNC,
    }),
    [mounted, isAuthenticatedFallback],
  );

  const contextValue = hasToken && liveValue ? liveValue : fallbackValue;

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
      {hasToken && (
        <Suspense fallback={null}>
          <LazyNotificationRuntime onBridge={setLiveValue} />
        </Suspense>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): INotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      'useNotifications must be used within a NotificationProvider',
    );
  }
  return ctx;
}
