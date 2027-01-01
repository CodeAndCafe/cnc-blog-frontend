'use client';

import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { useTranslation } from '@/lib/i18n/engine';

import BrowserNotificationSetting from '@/components/notifications/BrowserNotificationSetting';
import { Skeleton } from '@/components/ui/skeleton';

import {
  getNotificationActionKey,
  NotificationAvatar,
} from '@/providers/notification-shared';
import { useNotifications } from '@/providers/NotificationProvider';
import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import type { INotificationItem } from '@/types/model/notification';

type FilterTab = 'all' | 'unread';

const DROPDOWN_MAX_WIDTH = 390;
const DROPDOWN_VIEWPORT_PADDING = 12;
const DROPDOWN_OFFSET_Y = 10;

interface DropdownCoords {
  top: number;
  left: number;
  width: number;
}

export interface NotificationBellProps {
  compact?: boolean;
  defaultOpen?: boolean;
}

const NotificationBell = React.memo(function NotificationBell({
  compact = false,
  defaultOpen = false,
}: NotificationBellProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const {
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
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dropdownCoords, setDropdownCoords] = useState<DropdownCoords | null>(
    null,
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const positionRafRef = useRef<number | null>(null);

  // Close dropdown automatically if user logs out
  useEffect(() => {
    if (!isAuthenticated) {
      setIsOpen(false);
    }
  }, [isAuthenticated]);

  // Only tick relative clock while dropdown is actually open
  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNowMs(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, [isOpen]);

  const updateDropdownPosition = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setIsOpen(false);
      return;
    }

    const viewportWidth = window.innerWidth;
    const width = Math.round(
      Math.min(
        DROPDOWN_MAX_WIDTH,
        Math.max(260, viewportWidth - DROPDOWN_VIEWPORT_PADDING * 2),
      ),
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

  // Keep portaled dropdown anchored to the bell icon on resize/scroll (rAF-throttled & passive)
  useEffect(() => {
    if (!isOpen) return;

    const schedulePositionUpdate = () => {
      if (positionRafRef.current !== null) return;
      positionRafRef.current = window.requestAnimationFrame(() => {
        positionRafRef.current = null;
        updateDropdownPosition();
      });
    };

    updateDropdownPosition();
    window.addEventListener('resize', schedulePositionUpdate, {
      passive: true,
    });
    window.addEventListener('scroll', schedulePositionUpdate, {
      passive: true,
      capture: true,
    });
    return () => {
      if (positionRafRef.current !== null) {
        window.cancelAnimationFrame(positionRafRef.current);
        positionRafRef.current = null;
      }
      window.removeEventListener('resize', schedulePositionUpdate);
      window.removeEventListener('scroll', schedulePositionUpdate, {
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

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      void fetchNotifications();
    }
  }, [isOpen, isAuthenticated, fetchNotifications]);

  const handleToggleDropdown = () => {
    setIsOpen((prev) => !prev);
  };

  const handleNotificationClick = async (item: INotificationItem) => {
    setIsOpen(false);
    await openNotification(item);
  };

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'unread') {
      return notifications.filter((item) => !item.isRead);
    }
    return notifications;
  }, [notifications, activeTab]);

  if (!isAuthenticated) return null;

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
            ? `relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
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
            className="fixed z-50 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] backdrop-blur-md"
          >
            {/* Panel Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground/15 px-4 py-3">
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
                  onClick={() => void markAllRead()}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-primary/10 disabled:opacity-50 sm:min-h-[32px] sm:px-2"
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
            <div className="flex items-center gap-1.5 border-b border-foreground/15 px-4 py-2">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`inline-flex min-h-[44px] items-center rounded-full px-3.5 py-1 text-xs font-semibold transition-colors sm:min-h-[32px] sm:px-3 ${
                  activeTab === 'all'
                    ? 'bg-primary/15 text-[var(--color-02)]'
                    : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
                }`}
              >
                {t('notifications.all')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('unread')}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors sm:min-h-[32px] sm:px-3 ${
                  activeTab === 'unread'
                    ? 'bg-primary/15 text-[var(--color-02)]'
                    : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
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
            <div className="max-h-[min(420px,calc(100dvh-11rem))] divide-y divide-foreground/10 overflow-y-auto">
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
                  <Bell className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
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
                      onClick={() => void handleNotificationClick(item)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-foreground/[0.06] ${
                        !item.isRead ? 'bg-primary/[0.06]' : ''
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

                      {/* Theme-synced unread dot */}
                      {!item.isRead && (
                        <span
                          aria-label={t('notifications.unread')}
                          className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <BrowserNotificationSetting />
          </div>,
          document.body,
        )}
    </div>
  );
});

export default NotificationBell;
