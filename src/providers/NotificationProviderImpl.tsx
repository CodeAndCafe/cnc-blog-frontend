'use client';

import { useLocation, useRouter } from '@tanstack/react-router';
import React, {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { ensureLocaleLoaded } from '@/lib/i18n/loader';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import type { NotificationExternalStore } from '@/providers/notificationExternalStore';
import {
  getNotificationsRequest,
  getNotificationsStreamUrl,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
} from '@/requests/notifications';
import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';
import { dispatchFocusCommentEvent } from '@/utils/realtimeUi';

import type {
  INotificationItem,
  INotificationStreamConnectedEvent,
  INotificationStreamEvent,
} from '@/types/model/notification';

const TOAST_TTL_MS = 6000;
const MAX_VISIBLE_TOASTS = 3;
const MAX_STORED_NOTIFICATIONS = 50;
const SSE_INITIAL_BACKOFF_MS = 2_000;
const SSE_MAX_BACKOFF_MS = 30_000;

const LazyNotificationToastStack = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/providers/NotificationToastStack'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

export interface NotificationRuntimeProps {
  store: NotificationExternalStore;
}

export default function NotificationRuntime({
  store,
}: NotificationRuntimeProps) {
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const viewer = useAuthViewer();
  const mounted = viewer.mounted;
  const token = mounted ? viewer.token : '';
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const [toasts, setToasts] = useState<INotificationItem[]>([]);

  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const sessionEpochRef = useRef(0);
  const inFlightFetchRef = useRef<Promise<void> | null>(null);
  const isMarkingAllRef = useRef(false);

  const dismissToast = useCallback((id: string) => {
    const existingTimer = toastTimersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAllToasts = useCallback(() => {
    toastTimersRef.current.forEach((timer) => clearTimeout(timer));
    toastTimersRef.current.clear();
    setToasts([]);
  }, []);

  const pushToast = useCallback((item: INotificationItem) => {
    const existingTimer = toastTimersRef.current.get(item.id);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    setToasts((prev) => {
      const withoutDup = prev.filter((existing) => existing.id !== item.id);
      return [item, ...withoutDup].slice(0, MAX_VISIBLE_TOASTS);
    });

    const timer = setTimeout(() => {
      toastTimersRef.current.delete(item.id);
      setToasts((prev) => prev.filter((existing) => existing.id !== item.id));
    }, TOAST_TTL_MS);
    toastTimersRef.current.set(item.id, timer);
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const fetchNotifications = useCallback(async () => {
    const currentToken = tokenRef.current;
    if (!currentToken) return;
    if (inFlightFetchRef.current) {
      return inFlightFetchRef.current;
    }
    const epoch = sessionEpochRef.current;
    let requestPromise: Promise<void> | null = null;
    requestPromise = (async () => {
      startTransition(() => {
        store.setIsLoading(true);
      });
      try {
        const res = await getNotificationsRequest(30);
        if (sessionEpochRef.current !== epoch) return;
        startTransition(() => {
          store.batch(() => {
            store.setNotifications(
              Array.isArray(res?.notifications) ? res.notifications : [],
            );
            store.setUnreadCount(
              typeof res?.unreadCount === 'number' ? res.unreadCount : 0,
            );
          });
        });
      } catch {
        // Fail silently in header bell so navigation is not disrupted
      } finally {
        if (inFlightFetchRef.current === requestPromise) {
          inFlightFetchRef.current = null;
        }
        if (sessionEpochRef.current === epoch) {
          startTransition(() => {
            store.setIsLoading(false);
          });
        }
      }
    })();

    inFlightFetchRef.current = requestPromise;
    return requestPromise;
  }, [store]);

  useEffect(() => {
    sessionEpochRef.current += 1;
    inFlightFetchRef.current = null;
    if (!token) {
      startTransition(() => {
        store.batch(() => {
          store.setNotifications([]);
          store.setUnreadCount(0);
          store.setIsLoading(false);
          store.setSseConnected(false);
        });
      });
      clearAllToasts();
      return;
    }

    void fetchNotifications();
  }, [token, fetchNotifications, clearAllToasts, store]);

  useEffect(() => {
    if (
      !token ||
      typeof window === 'undefined' ||
      typeof EventSource === 'undefined'
    ) {
      return;
    }

    let disposed = false;
    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryAttempt = 0;
    let hasConnectedOnce = false;
    let pausedByHidden = false;

    const clearReconnectTimer = () => {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const handleConnected = (event: MessageEvent<string>) => {
      if (disposed) return;
      retryAttempt = 0;
      clearReconnectTimer();
      startTransition(() => {
        store.batch(() => {
          store.setSseConnected(true);
          try {
            const data = JSON.parse(
              event.data,
            ) as INotificationStreamConnectedEvent;
            if (typeof data?.unreadCount === 'number') {
              store.setUnreadCount(data.unreadCount);
            }
          } catch {
            // Ignore malformed connected frame
          }
        });
      });

      if (hasConnectedOnce) {
        void fetchNotifications();
      }
      hasConnectedOnce = true;
    };

    const handleResync = () => {
      if (disposed) return;
      void fetchNotifications();
    };

    const handleNotification = (event: MessageEvent<string>) => {
      if (disposed) return;
      try {
        const payload = JSON.parse(event.data) as INotificationStreamEvent;
        if (!payload || !payload.kind) return;

        store.batch(() => {
          if (typeof payload.unreadCount === 'number') {
            store.setUnreadCount(payload.unreadCount);
          }

          switch (payload.kind) {
            case 'notification_created': {
              if (!payload.notification) return;
              const created = payload.notification;
              store.setNotifications((prev) => {
                const filtered = prev.filter((item) => item.id !== created.id);
                return [created, ...filtered].slice(
                  0,
                  MAX_STORED_NOTIFICATIONS,
                );
              });
              pushToast(created);
              break;
            }
            case 'notification_read': {
              if (payload.notificationId) {
                const targetId = payload.notificationId;
                store.setNotifications((prev) =>
                  prev.map((item) =>
                    item.id === targetId ? { ...item, isRead: true } : item,
                  ),
                );
              }
              break;
            }
            case 'notifications_read_all': {
              store.setNotifications((prev) =>
                prev.map((item) => ({ ...item, isRead: true })),
              );
              store.setUnreadCount(0);
              break;
            }
            default:
              break;
          }
        });
      } catch {
        // Ignore malformed SSE frames gracefully
      }
    };

    const closeCurrentStream = () => {
      if (es) {
        es.removeEventListener('connected', handleConnected as EventListener);
        es.removeEventListener(
          'notification',
          handleNotification as EventListener,
        );
        es.removeEventListener('resync', handleResync as EventListener);
        es.onerror = null;
        es.close();
        es = null;
      }
      startTransition(() => {
        store.setSseConnected(false);
      });
    };

    const scheduleReconnect = () => {
      if (disposed || document.hidden || reconnectTimer !== null) return;
      const delayMs = Math.min(
        SSE_INITIAL_BACKOFF_MS * 2 ** retryAttempt,
        SSE_MAX_BACKOFF_MS,
      );
      retryAttempt = Math.min(retryAttempt + 1, 5);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!disposed && !document.hidden) {
          connect();
        }
      }, delayMs);
    };

    const handleError = () => {
      if (disposed) return;
      closeCurrentStream();
      scheduleReconnect();
    };

    const connect = () => {
      if (disposed || document.hidden) return;
      clearReconnectTimer();
      closeCurrentStream();
      const activeToken = tokenRef.current || token;
      if (!activeToken) return;
      const nextEs = new EventSource(getNotificationsStreamUrl(activeToken));
      es = nextEs;
      nextEs.addEventListener('connected', handleConnected as EventListener);
      nextEs.addEventListener(
        'notification',
        handleNotification as EventListener,
      );
      nextEs.addEventListener('resync', handleResync as EventListener);
      nextEs.onerror = handleError;
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        pausedByHidden = true;
        clearReconnectTimer();
        closeCurrentStream();
      } else if (
        pausedByHidden ||
        !es ||
        es.readyState === EventSource.CLOSED
      ) {
        pausedByHidden = false;
        retryAttempt = 0;
        connect();
      }
    };

    const handlePageUnload = () => {
      clearReconnectTimer();
      closeCurrentStream();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (
        !disposed &&
        event.persisted &&
        !document.hidden &&
        (!es || es.readyState === EventSource.CLOSED)
      ) {
        retryAttempt = 0;
        connect();
      }
    };

    if (!document.hidden) {
      connect();
    } else {
      pausedByHidden = true;
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageUnload);
    window.addEventListener('beforeunload', handlePageUnload);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      disposed = true;
      clearReconnectTimer();
      closeCurrentStream();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageUnload);
      window.removeEventListener('beforeunload', handlePageUnload);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [token, fetchNotifications, pushToast, store]);

  const openNotification = useCallback(
    async (item: INotificationItem) => {
      dismissToast(item.id);

      if (!item.isRead) {
        store.batch(() => {
          store.setNotifications((prev) =>
            prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
          );
          store.setUnreadCount((prev) => Math.max(0, prev - 1));
        });

        try {
          const res = await markNotificationReadRequest(item.id);
          if (typeof res?.unreadCount === 'number') {
            store.setUnreadCount(res.unreadCount);
          }
        } catch {
          // Keep navigation responsive even if mark-read fails transiently
        }
      }

      const postSegment = encodeURIComponent(item.postSlug || item.postId);
      const targetPath = `/blogs/${postSegment}`;
      const hashFragment = item.commentId ? `#comment-${item.commentId}` : '';
      const targetUrl = `${targetPath}${hashFragment}`;
      const currentPath =
        pathnameRef.current ||
        (typeof window !== 'undefined' ? window.location.pathname : '');

      const isSameBlogPage = (() => {
        if (!currentPath) return false;
        try {
          return (
            decodeURIComponent(currentPath) === decodeURIComponent(targetPath)
          );
        } catch {
          return currentPath === targetPath;
        }
      })();

      if (isSameBlogPage && item.commentId && typeof window !== 'undefined') {
        window.location.hash = `comment-${item.commentId}`;
        dispatchFocusCommentEvent(item.commentId);
      } else {
        void router.navigate({ href: targetUrl });
      }
    },
    [dismissToast, router, store],
  );

  const markAllRead = useCallback(async () => {
    const snap = store.getStateSnapshot();
    if (isMarkingAllRef.current || snap.unreadCount === 0) return;
    isMarkingAllRef.current = true;
    store.setIsMarkingAll(true);

    const prevNotifications = snap.notifications;
    const prevUnread = snap.unreadCount;
    store.batch(() => {
      store.setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true })),
      );
      store.setUnreadCount(0);
    });

    try {
      const res = await markAllNotificationsReadRequest();
      store.setUnreadCount(
        typeof res?.unreadCount === 'number' ? res.unreadCount : 0,
      );
    } catch {
      store.batch(() => {
        store.setNotifications(prevNotifications);
        store.setUnreadCount(prevUnread);
      });
    } finally {
      isMarkingAllRef.current = false;
      store.setIsMarkingAll(false);
    }
  }, [store]);

  useEffect(() => {
    store.setActions({
      fetchNotifications,
      openNotification,
      markAllRead,
    });
  }, [store, fetchNotifications, openNotification, markAllRead]);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyNotificationToastStack
        mounted={mounted}
        toasts={toasts}
        onOpen={openNotification}
        onDismiss={dismissToast}
      />
    </Suspense>
  );
}
