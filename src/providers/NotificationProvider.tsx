'use client';

import { useLocation } from '@tanstack/react-router';
import React, {
  createContext,
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';

import { useAuthViewer, useInitialAuth } from '@/hooks/useAuthViewer';

import {
  createNotificationExternalStore,
  type NotificationExternalStore,
} from '@/providers/notificationExternalStore';

import type { INotificationItem } from '@/types/model/notification';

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

const NotificationStoreContext =
  createContext<NotificationExternalStore | null>(null);
const RequestNotificationRuntimeContext = createContext<() => void>(() => {});

const LazyNotificationRuntime = lazy(
  () => import('@/providers/NotificationProviderImpl'),
);

const NOOP_ASYNC = async (): Promise<void> => {};
const EMPTY_NOTIFICATIONS: INotificationItem[] = [];

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialAuth = useInitialAuth();
  const viewer = useAuthViewer();
  const pathname = useLocation({ select: (location) => location.pathname });

  const hasToken = viewer.mounted && viewer.isAuthenticated;
  const isMessengerRoute =
    pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/'));

  const [idleReady, setIdleReady] = useState(false);
  const [eagerRequested, setEagerRequested] = useState(false);

  const requestRuntimeNow = useCallback(() => {
    startTransition(() => {
      setEagerRequested(true);
    });
  }, []);

  const [store] = useState<NotificationExternalStore>(() => {
    const isAuthFallback = viewer.mounted
      ? hasToken
      : initialAuth.isAuthenticated;
    return createNotificationExternalStore({
      mounted: viewer.mounted,
      isAuthenticated: isAuthFallback,
      notifications: EMPTY_NOTIFICATIONS,
      unreadCount: 0,
      isLoading: false,
      isMarkingAll: false,
      sseConnected: false,
      fetchNotifications: NOOP_ASYNC,
      openNotification: NOOP_ASYNC,
      markAllRead: NOOP_ASYNC,
    });
  });

  useEffect(() => {
    const effectiveAuth = viewer.mounted
      ? hasToken
      : initialAuth.isAuthenticated;
    if (!hasToken) {
      store.reset({
        mounted: viewer.mounted,
        isAuthenticated: effectiveAuth,
        fetchNotifications: NOOP_ASYNC,
        openNotification: NOOP_ASYNC,
        markAllRead: NOOP_ASYNC,
      });
      setIdleReady(false);
      setEagerRequested(false);
      return;
    }

    store.syncAuth({
      mounted: viewer.mounted,
      isAuthenticated: true,
    });
  }, [store, viewer.mounted, hasToken, initialAuth.isAuthenticated]);

  // Defer background notification fetches & SSE briefly past first paint on non-/messenger routes
  useEffect(() => {
    if (!hasToken) return;
    if (isMessengerRoute || eagerRequested || idleReady) return;
    if (typeof window === 'undefined') return;

    let cancelled = false;
    let rafId: number | null = null;
    let idleId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const activate = () => {
      if (!cancelled) {
        startTransition(() => {
          setIdleReady(true);
        });
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (
        cb: IdleRequestCallback,
        opts?: IdleRequestOptions,
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      if (cancelled) return;
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(activate, { timeout: 1200 });
      } else {
        timerId = setTimeout(activate, 350);
      }
    });

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (idleId !== null) win.cancelIdleCallback?.(idleId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [hasToken, isMessengerRoute, eagerRequested, idleReady]);

  const runtimeActive =
    hasToken && (isMessengerRoute || eagerRequested || idleReady);

  return (
    <NotificationStoreContext.Provider value={store}>
      <RequestNotificationRuntimeContext.Provider value={requestRuntimeNow}>
        {children}
        {runtimeActive && (
          <Suspense fallback={null}>
            <LazyNotificationRuntime store={store} />
          </Suspense>
        )}
      </RequestNotificationRuntimeContext.Provider>
    </NotificationStoreContext.Provider>
  );
}

function useNotificationStore(): NotificationExternalStore {
  const store = useContext(NotificationStoreContext);
  if (!store) {
    throw new Error(
      'useNotifications must be used within a NotificationProvider',
    );
  }
  return store;
}

export function useRequestNotificationRuntime(): () => void {
  return useContext(RequestNotificationRuntimeContext);
}

export function useNotificationUnreadCount(): number {
  const store = useNotificationStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('unread', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getUnreadCountSnapshot,
    store.getUnreadCountSnapshot,
  );
}

export function useNotifications(): INotificationContextValue {
  const store = useNotificationStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('state', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getStateSnapshot,
    store.getStateSnapshot,
  );
}
