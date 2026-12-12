'use client';

import { useLocation, useRouter } from '@tanstack/react-router';
import {
  AtSign,
  Bell,
  CheckCheck,
  Heart,
  Loader2,
  MessageCircle,
  Reply,
  X,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { Skeleton } from '@/components/ui/skeleton';

import {
  getNotificationsRequest,
  getNotificationsStreamUrl,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
} from '@/requests/notifications';
import {
  dispatchFocusCommentEvent,
  formatFullTimestamp,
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

type FilterTab = 'all' | 'unread';

const TOAST_TTL_MS = 6000;
const MAX_VISIBLE_TOASTS = 3;
const MAX_STORED_NOTIFICATIONS = 50;
const DROPDOWN_MAX_WIDTH = 390;
const DROPDOWN_VIEWPORT_PADDING = 12;
const DROPDOWN_OFFSET_Y = 10;

interface DropdownCoords {
  top: number;
  left: number;
  width: number;
}

function getNotificationActionKey(kind: NotificationKind): string {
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

function NotificationKindBadge({ kind }: { kind: NotificationKind }) {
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
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-[var(--color-02)] text-white"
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

function NotificationAvatar({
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
          onError={() => setImgFailed(true)}
          className="border-[var(--border-color-01)]/20 h-10 w-10 rounded-full border object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="border-[var(--color-02)]/25 bg-[var(--color-02)]/15 inline-flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold text-[var(--color-02)]"
        >
          {initials}
        </span>
      )}
      <NotificationKindBadge kind={kind} />
    </div>
  );
}

export interface NotificationBellProps {
  compact?: boolean;
}

export default function NotificationBell({
  compact = false,
}: NotificationBellProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const [cookies] = useCookies(['accessToken', 'ssoToken', 'isLoggedIn']);

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [notifications, setNotifications] = useState<INotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [toasts, setToasts] = useState<INotificationItem[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dropdownCoords, setDropdownCoords] = useState<DropdownCoords | null>(
    null,
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Periodic clock tick for relative times
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  const token = useMemo(() => {
    if (!mounted) return '';
    const raw = cookies.accessToken || cookies.ssoToken;
    return typeof raw === 'string' ? raw.trim() : '';
  }, [mounted, cookies.accessToken, cookies.ssoToken]);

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
      const withoutDup = prev.filter((t) => t.id !== item.id);
      return [item, ...withoutDup].slice(0, MAX_VISIBLE_TOASTS);
    });

    const timer = setTimeout(() => {
      toastTimersRef.current.delete(item.id);
      setToasts((prev) => prev.filter((t) => t.id !== item.id));
    }, TOAST_TTL_MS);
    toastTimersRef.current.set(item.id, timer);
  }, []);

  // Clean up all toast timers on unmount
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // Fetch initial notifications whenever auth token is available
  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await getNotificationsRequest(30);
      setNotifications(
        Array.isArray(res?.notifications) ? res.notifications : [],
      );
      setUnreadCount(
        typeof res?.unreadCount === 'number' ? res.unreadCount : 0,
      );
    } catch {
      // Fail silently in header bell so navigation isn't disrupted
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      setIsOpen(false);
      setSseConnected(false);
      clearAllToasts();
      return;
    }

    fetchNotifications();
  }, [token, fetchNotifications, clearAllToasts]);

  // Live SSE subscription to /api/notifications/stream?token=...
  useEffect(() => {
    if (
      !token ||
      typeof window === 'undefined' ||
      typeof EventSource === 'undefined'
    ) {
      return;
    }

    const es = new EventSource(getNotificationsStreamUrl(token));

    const handleConnected = (event: MessageEvent<string>) => {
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
    };

    const handleNotification = (event: MessageEvent<string>) => {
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

    const handleError = () => {
      setSseConnected(false);
    };

    es.addEventListener('connected', handleConnected as EventListener);
    es.addEventListener('notification', handleNotification as EventListener);
    es.onerror = handleError;

    return () => {
      es.removeEventListener('connected', handleConnected as EventListener);
      es.removeEventListener(
        'notification',
        handleNotification as EventListener,
      );
      es.close();
      setSseConnected(false);
    };
  }, [token, pushToast]);

  const updateDropdownPosition = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setIsOpen(false);
      return;
    }

    const viewportWidth = window.innerWidth;
    const width = Math.min(
      DROPDOWN_MAX_WIDTH,
      Math.max(260, viewportWidth - DROPDOWN_VIEWPORT_PADDING * 2),
    );
    const preferredLeft = rect.right - width;
    const maxLeft = viewportWidth - DROPDOWN_VIEWPORT_PADDING - width;
    const left = Math.round(
      Math.min(Math.max(DROPDOWN_VIEWPORT_PADDING, preferredLeft), maxLeft),
    );
    const top = Math.round(
      Math.max(DROPDOWN_VIEWPORT_PADDING, rect.bottom + DROPDOWN_OFFSET_Y),
    );

    setDropdownCoords((prev) =>
      prev && prev.top === top && prev.left === left && prev.width === width
        ? prev
        : { top, left, width },
    );
  }, []);

  // Keep portaled dropdown anchored to the bell icon on resize/scroll
  useEffect(() => {
    if (!isOpen) return;

    updateDropdownPosition();
    window.addEventListener('resize', updateDropdownPosition);
    window.addEventListener('scroll', updateDropdownPosition, {
      passive: true,
      capture: true,
    });
    return () => {
      window.removeEventListener('resize', updateDropdownPosition);
      window.removeEventListener('scroll', updateDropdownPosition, {
        capture: true,
      });
    };
  }, [isOpen, updateDropdownPosition]);

  // Close dropdown on click outside & Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideTrigger = containerRef.current?.contains(target);
      const insideDropdown = dropdownRef.current?.contains(target);
      if (!insideTrigger && !insideDropdown) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggleDropdown = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        updateDropdownPosition();
        if (token) {
          fetchNotifications();
        }
      }
      return next;
    });
  };

  const handleNotificationClick = async (item: INotificationItem) => {
    setIsOpen(false);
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

    const isSameBlogPage = (() => {
      if (!pathname) return false;
      try {
        return decodeURIComponent(pathname) === decodeURIComponent(targetPath);
      } catch {
        return pathname === targetPath;
      }
    })();

    if (isSameBlogPage && item.commentId && typeof window !== 'undefined') {
      window.location.hash = `comment-${item.commentId}`;
      dispatchFocusCommentEvent(item.commentId);
    } else {
      void router.navigate({ href: targetUrl });
    }
  };

  const handleMarkAllRead = async () => {
    if (isMarkingAll || unreadCount === 0) return;
    setIsMarkingAll(true);

    const prevNotifications = notifications;
    const prevUnread = unreadCount;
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
  };

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'unread') {
      return notifications.filter((item) => !item.isRead);
    }
    return notifications;
  }, [notifications, activeTab]);

  if (!mounted || !token) return null;

  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div ref={containerRef} className="relative">
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={handleToggleDropdown}
        aria-label={
          unreadCount > 0
            ? t('notifications.bellUnreadAria', { count: unreadCount })
            : t('notifications.bellAria')
        }
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={
          compact
            ? `relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                isOpen
                  ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)]'
              }`
            : `relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                isOpen
                  ? 'border-[var(--brand-accent-ink)] bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)]'
              }`
        }
      >
        <Bell className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
        {unreadCount > 0 && (
          <span
            className={`absolute inline-flex items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-[var(--surface-card)] ${
              compact
                ? '-right-0.5 -top-0.5 min-h-[16px] min-w-[16px]'
                : '-right-1 -top-1 min-h-[18px] min-w-[18px]'
            }`}
          >
            {badgeText}
          </span>
        )}
      </button>

      {/* Dropdown Panel (portaled to document.body and anchored directly to the bell button) */}
      {mounted &&
        isOpen &&
        dropdownCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            role="dialog"
            aria-label={t('notifications.dialogAria')}
            style={{
              top: `${dropdownCoords.top}px`,
              left: `${dropdownCoords.left}px`,
              width: `${dropdownCoords.width}px`,
              boxShadow: 'var(--shadow-popover)',
            }}
            className="fixed z-50 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] backdrop-blur-xl"
          >
            {/* Panel Header */}
            <div className="border-[var(--border-color-01)]/15 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[var(--color-01)]">
                  {t('notifications.title')}
                </h3>
                {sseConnected && (
                  <span
                    title={t('notifications.liveTitle')}
                    className="inline-flex h-2 w-2 rounded-full bg-emerald-500"
                  />
                )}
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={isMarkingAll}
                  onClick={handleMarkAllRead}
                  className="hover:bg-[var(--color-02)]/10 inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--color-02)] transition-colors disabled:opacity-50 sm:min-h-[32px] sm:px-2"
                >
                  {isMarkingAll ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCheck className="h-3.5 w-3.5" />
                  )}
                  <span>{t('notifications.markAllRead')}</span>
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="border-[var(--border-color-01)]/15 flex items-center gap-1.5 border-b px-4 py-2">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`inline-flex min-h-[44px] items-center rounded-full px-3.5 py-1 text-xs font-semibold transition-colors sm:min-h-[32px] sm:px-3 ${
                  activeTab === 'all'
                    ? 'bg-[var(--color-02)]/15 text-[var(--color-02)]'
                    : 'hover:bg-[var(--border-color-01)]/10 text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                {t('notifications.all')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('unread')}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors sm:min-h-[32px] sm:px-3 ${
                  activeTab === 'unread'
                    ? 'bg-[var(--color-02)]/15 text-[var(--color-02)]'
                    : 'hover:bg-[var(--border-color-01)]/10 text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                <span>{t('notifications.unread')}</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {badgeText}
                  </span>
                )}
              </button>
            </div>

            {/* Notification Items List */}
            <div className="divide-[var(--border-color-01)]/10 max-h-[min(420px,calc(100dvh-11rem))] divide-y overflow-y-auto">
              {isLoading && notifications.length === 0 ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div key={idx} className="flex items-start gap-3">
                      <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3.5 w-4/5" />
                        <Skeleton className="h-3 w-3/5" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <Bell className="text-[var(--color-05)]/50 mx-auto mb-2 h-8 w-8" />
                  <p className="text-sm font-medium text-[var(--color-01)]">
                    {activeTab === 'unread'
                      ? t('notifications.emptyUnread')
                      : t('notifications.emptyAll')}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-05)]">
                    {activeTab === 'unread'
                      ? t('notifications.emptyUnreadDesc')
                      : t('notifications.emptyAllDesc')}
                  </p>
                </div>
              ) : (
                filteredNotifications.map((item) => {
                  const actorName =
                    item.actor?.fullName ||
                    item.actor?.username ||
                    t('common.anonymous');

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNotificationClick(item)}
                      className={`hover:bg-[var(--border-color-01)]/[0.06] flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${
                        !item.isRead ? 'bg-[var(--color-02)]/[0.06]' : ''
                      }`}
                    >
                      <NotificationAvatar actor={item.actor} kind={item.kind} />

                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-snug text-[var(--color-01)]">
                          <span className="font-bold">{actorName}</span>{' '}
                          <span>{t(getNotificationActionKey(item.kind))}</span>
                        </p>

                        {item.preview && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--color-05)]">
                            &ldquo;{item.preview}&rdquo;
                          </p>
                        )}

                        <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                          <time
                            dateTime={item.createdAt}
                            title={formatFullTimestamp(
                              item.createdAt,
                              activeLang,
                            )}
                            className={
                              !item.isRead
                                ? 'font-semibold text-[var(--color-02)]'
                                : 'text-[var(--color-05)]'
                            }
                          >
                            {formatRelativeTime(
                              item.createdAt,
                              activeLang,
                              nowMs,
                            )}
                          </time>
                          {item.postTitle && (
                            <span className="truncate text-[var(--color-05)]">
                              · {item.postTitle}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Blue unread dot */}
                      {!item.isRead && (
                        <span
                          aria-label={t('notifications.unread')}
                          className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}

      {/* Facebook-Style Live Toast Stack (portaled to document.body to escape sticky header backdrop-blur) */}
      {mounted &&
        toasts.length > 0 &&
        typeof document !== 'undefined' &&
        createPortal(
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
                  onClick={() => handleNotificationClick(toastItem)}
                  className="border-[var(--color-02)]/30 group cursor-pointer rounded-2xl border bg-[var(--color-11)] p-3.5 shadow-2xl transition-all hover:border-[var(--color-02)]"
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
                        dismissToast(toastItem.id);
                      }}
                      aria-label={t('notifications.toastDismiss')}
                      className="hover:bg-[var(--border-color-01)]/15 -my-2 -mr-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-1 text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] sm:my-0 sm:mr-0 sm:min-h-[28px] sm:min-w-[28px]"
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
                        <span>
                          {t(getNotificationActionKey(toastItem.kind))}
                        </span>
                      </p>
                      {toastItem.preview && (
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--color-05)]">
                          &ldquo;{toastItem.preview}&rdquo;
                        </p>
                      )}
                      <span className="mt-1 block text-[11px] font-semibold text-[var(--color-02)]">
                        {formatRelativeTime(
                          toastItem.createdAt,
                          activeLang,
                          nowMs,
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
