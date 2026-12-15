'use client';

import { useLocation, useRouter } from '@tanstack/react-router';
import { AtSign, Heart, MessageCircle, Reply, X } from 'lucide-react';
import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import {
  getNotificationsRequest,
  getNotificationsStreamUrl,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
} from '@/requests/notifications';
import {
  dispatchFocusCommentEvent,
  formatRelativeTime,
  getAvatarInitials,
} from '@/utils/realtimeUi';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type {
  INotificationActor,
  INotificationItem,
  INotificationStreamConnectedEvent,
  INotificationStreamEvent,
  NotificationKind,
} from '@/types/model/notification';

const TOAST_TTL_MS = 6000;
const MAX_VISIBLE_TOASTS = 3;
const MAX_STORED_NOTIFICATIONS = 50;
const SSE_INITIAL_BACKOFF_MS = 2_000;
const SSE_MAX_BACKOFF_MS = 30_000;

export function getNotificationActionKey(kind: NotificationKind): string {
  switch (kind) {
    case 'reply':
      return 'notifications.actionReply';
    case 'mention':
      return 'notifications.actionMention';
    case 'post_comment':
      return 'notifications.actionPostComment';
    case 'comment_like':
      return 'notifications.actionCommentLike';
    default:
      return 'notifications.actionDefault';
  }
}

export function NotificationKindBadge({ kind }: { kind: NotificationKind }) {
  switch (kind) {
    case 'reply':
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-sky-500 text-white"
        >
          <Reply className="h-2.5 w-2.5" />
        </span>
      );
    case 'mention':
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]"
        >
          <AtSign className="h-2.5 w-2.5" />
        </span>
      );
    case 'comment_like':
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-rose-500 text-white"
        >
          <Heart className="h-2.5 w-2.5 fill-current" />
        </span>
      );
    case 'post_comment':
    default:
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-emerald-500 text-white"
        >
          <MessageCircle className="h-2.5 w-2.5" />
        </span>
      );
  }
}

export function NotificationAvatar({
  actor,
  kind,
}: {
  actor: INotificationActor;
  kind: NotificationKind;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = resolveMediaUrl(actor?.avatarUrl);
  const displayName = actor?.fullName || actor?.username || 'Người dùng';
  const initials = getAvatarInitials(displayName);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  return (
    <div className="relative h-10 w-10 shrink-0">
      {resolvedUrl && !imgFailed ? (
        <img
          src={resolvedUrl}
          alt={displayName}
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-10 w-10 rounded-full border border-foreground/20 object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-primary/25 bg-primary/15 text-xs font-bold text-[var(--color-02)]"
        >
          {initials}
        </span>
      )}
      <NotificationKindBadge kind={kind} />
    </div>
  );
}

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

interface NotificationToastStackProps {
  mounted: boolean;
  toasts: INotificationItem[];
  onOpen: (item: INotificationItem) => Promise<void>;
  onDismiss: (id: string) => void;
}

const NotificationToastStack = React.memo(function NotificationToastStack({
  mounted,
  toasts,
  onOpen,
  onDismiss,
}: NotificationToastStackProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (toasts.length === 0) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNowMs(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, [toasts.length]);

  if (!mounted || toasts.length === 0 || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      aria-live="polite"
      aria-label={t('notifications.title')}
      className="fixed inset-x-4 bottom-20 z-50 flex flex-col gap-2.5 sm:bottom-5 sm:left-5 sm:right-auto sm:w-[360px]"
    >
      {toasts.map((toastItem) => {
        const actorName =
          toastItem.actor?.fullName ||
          toastItem.actor?.username ||
          t('common.anonymous');

        return (
          <div
            key={toastItem.id}
            role="status"
            onClick={() => void onOpen(toastItem)}
            className="group cursor-pointer rounded-2xl border border-primary/30 bg-[var(--color-11)] p-3.5 shadow-2xl transition-colors hover:border-[var(--color-02)]"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-02)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-02)]" />
                {t('notifications.title')}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss(toastItem.id);
                }}
                aria-label={t('notifications.toastDismiss')}
                className="-my-2 -mr-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-1 text-[var(--color-05)] transition-colors hover:bg-foreground/15 hover:text-[var(--color-01)] sm:my-0 sm:mr-0 sm:min-h-[28px] sm:min-w-[28px]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-start gap-3">
              <NotificationAvatar
                actor={toastItem.actor}
                kind={toastItem.kind}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] leading-snug text-[var(--color-01)]">
                  <span className="font-bold">{actorName}</span>{' '}
                  <span>{t(getNotificationActionKey(toastItem.kind))}</span>
                </p>
                {toastItem.preview && (
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--color-05)]">
                    &ldquo;{toastItem.preview}&rdquo;
                  </p>
                )}
                <span className="mt-1 block text-[11px] font-semibold text-[var(--color-02)]">
                  {formatRelativeTime(toastItem.createdAt, activeLang, nowMs)}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>,
    document.body,
  );
});

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [cookies] = useCookies(['accessToken', 'ssoToken', 'isLoggedIn']);
  const [mounted, setMounted] = useState(false);
  const [notifications, setNotifications] = useState<INotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [toasts, setToasts] = useState<INotificationItem[]>([]);

  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const sessionEpochRef = useRef(0);
  const inFlightFetchRef = useRef<Promise<void> | null>(null);
  const notificationsRef = useRef<INotificationItem[]>([]);
  notificationsRef.current = notifications;
  const unreadCountRef = useRef(0);
  unreadCountRef.current = unreadCount;
  const isMarkingAllRef = useRef(false);
  isMarkingAllRef.current = isMarkingAll;

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  const token = useMemo(() => {
    if (!mounted) return '';
    const raw = cookies.accessToken || cookies.ssoToken;
    return typeof raw === 'string' ? raw.trim() : '';
  }, [mounted, cookies.accessToken, cookies.ssoToken]);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const isAuthenticated = Boolean(token);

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
        setIsLoading(true);
      });
      try {
        const res = await getNotificationsRequest(30);
        if (sessionEpochRef.current !== epoch) return;
        startTransition(() => {
          setNotifications(
            Array.isArray(res?.notifications) ? res.notifications : [],
          );
          setUnreadCount(
            typeof res?.unreadCount === 'number' ? res.unreadCount : 0,
          );
        });
      } catch {
        // Fail silently in header bell so navigation isn't disrupted
      } finally {
        if (inFlightFetchRef.current === requestPromise) {
          inFlightFetchRef.current = null;
        }
        if (sessionEpochRef.current === epoch) {
          startTransition(() => {
            setIsLoading(false);
          });
        }
      }
    })();

    inFlightFetchRef.current = requestPromise;
    return requestPromise;
  }, []);

  useEffect(() => {
    sessionEpochRef.current += 1;
    inFlightFetchRef.current = null;
    if (!token) {
      startTransition(() => {
        setNotifications([]);
        setUnreadCount(0);
        setIsLoading(false);
        setSseConnected(false);
      });
      clearAllToasts();
      return;
    }

    void fetchNotifications();
  }, [token, fetchNotifications, clearAllToasts]);

  // Single app-wide SSE subscription to /api/notifications/stream?token=...
  // Handles EventSource.CLOSED exponential backoff reconnect, resync events,
  // visibilitychange background pause, and pagehide/beforeunload cleanup.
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
        setSseConnected(true);
        try {
          const data = JSON.parse(
            event.data,
          ) as INotificationStreamConnectedEvent;
          if (typeof data?.unreadCount === 'number') {
            setUnreadCount(data.unreadCount);
          }
        } catch {
          // Ignore malformed connected frame
        }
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

        if (typeof payload.unreadCount === 'number') {
          setUnreadCount(payload.unreadCount);
        }

        switch (payload.kind) {
          case 'notification_created': {
            if (!payload.notification) return;
            const created = payload.notification;
            setNotifications((prev) => {
              const filtered = prev.filter((item) => item.id !== created.id);
              return [created, ...filtered].slice(0, MAX_STORED_NOTIFICATIONS);
            });
            pushToast(created);
            break;
          }
          case 'notification_read': {
            if (payload.notificationId) {
              const targetId = payload.notificationId;
              setNotifications((prev) =>
                prev.map((item) =>
                  item.id === targetId ? { ...item, isRead: true } : item,
                ),
              );
            }
            break;
          }
          case 'notifications_read_all': {
            setNotifications((prev) =>
              prev.map((item) => ({ ...item, isRead: true })),
            );
            setUnreadCount(0);
            break;
          }
          default:
            break;
        }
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
        setSseConnected(false);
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
      // Close and manage exponential backoff reconnect ourselves so
      // EventSource.CLOSED (e.g. 401/502/429) never permanently kills the stream.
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
  }, [token, fetchNotifications, pushToast]);

  const openNotification = useCallback(
    async (item: INotificationItem) => {
      dismissToast(item.id);

      if (!item.isRead) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));

        try {
          const res = await markNotificationReadRequest(item.id);
          if (typeof res?.unreadCount === 'number') {
            setUnreadCount(res.unreadCount);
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
    [dismissToast, router],
  );

  const markAllRead = useCallback(async () => {
    if (isMarkingAllRef.current || unreadCountRef.current === 0) return;
    setIsMarkingAll(true);

    const prevNotifications = notificationsRef.current;
    const prevUnread = unreadCountRef.current;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);

    try {
      const res = await markAllNotificationsReadRequest();
      setUnreadCount(
        typeof res?.unreadCount === 'number' ? res.unreadCount : 0,
      );
    } catch {
      setNotifications(prevNotifications);
      setUnreadCount(prevUnread);
    } finally {
      setIsMarkingAll(false);
    }
  }, []);

  const value = useMemo<INotificationContextValue>(
    () => ({
      mounted,
      isAuthenticated,
      notifications,
      unreadCount,
      isLoading,
      isMarkingAll,
      sseConnected,
      fetchNotifications,
      openNotification,
      markAllRead,
    }),
    [
      mounted,
      isAuthenticated,
      notifications,
      unreadCount,
      isLoading,
      isMarkingAll,
      sseConnected,
      fetchNotifications,
      openNotification,
      markAllRead,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <NotificationToastStack
        mounted={mounted}
        toasts={toasts}
        onOpen={openNotification}
        onDismiss={dismissToast}
      />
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
