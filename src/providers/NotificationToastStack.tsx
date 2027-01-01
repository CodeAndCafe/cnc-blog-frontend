'use client';

import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { useTranslation } from '@/lib/i18n/engine';

import {
  getNotificationActionKey,
  NotificationAvatar,
} from '@/providers/notification-shared';
import { formatRelativeTime } from '@/utils/realtimeUi';

import type { INotificationItem } from '@/types/model/notification';

export interface NotificationToastStackProps {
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
      data-notification-toasts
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

export default NotificationToastStack;
