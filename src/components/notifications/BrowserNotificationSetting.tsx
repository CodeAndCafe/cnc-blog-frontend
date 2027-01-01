'use client';

import React, { useState } from 'react';

import {
  requestBrowserNotifications,
  setBrowserNotificationsOn,
  showBrowserNotification,
  useBrowserNotificationState,
} from '@/lib/browser-notifications';
import { useTranslation } from '@/lib/i18n/engine';
import { getSiteNoticeStrings } from '@/lib/site-notice/strings';

/**
 * Row that switches desktop alerts for messages and calls on and off: the footer of the
 * bell menu, or (`onlyWhenUndecided`) an offer above the conversation list.
 */
const BrowserNotificationSetting = React.memo(
  function BrowserNotificationSetting({
    onlyWhenUndecided = false,
  }: {
    onlyWhenUndecided?: boolean;
  }) {
    const { i18n } = useTranslation();
    const text = getSiteNoticeStrings(i18n.resolvedLanguage || i18n.language);
    const state = useBrowserNotificationState();
    const [asking, setAsking] = useState(false);

    if (state === 'unsupported') return null;
    if (onlyWhenUndecided && state !== 'default') return null;

    const enable = async () => {
      setAsking(true);
      const next = await requestBrowserNotifications();
      setAsking(false);
      if (next === 'on') {
        showBrowserNotification({
          tag: 'enabled',
          title: text.enabledTitle,
          body: text.enabledBody,
        });
      }
    };

    return (
      <div
        className={`flex items-center gap-3 border-foreground/15 px-4 py-3 ${
          onlyWhenUndecided ? 'border-b' : 'border-t'
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold leading-snug text-[var(--color-01)]">
            {text.settingTitle}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-05)]">
            {state === 'denied' ? text.settingBlocked : text.settingBody}
          </p>
        </div>
        {state === 'default' && (
          <button
            type="button"
            disabled={asking}
            onClick={() => void enable()}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:min-h-[32px]"
          >
            {text.settingEnable}
          </button>
        )}
        {(state === 'on' || state === 'off') && (
          <button
            type="button"
            role="switch"
            aria-checked={state === 'on'}
            aria-label={text.settingTitle}
            onClick={() => setBrowserNotificationsOn(state !== 'on')}
            className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors ${
              state === 'on' ? 'bg-primary' : 'bg-foreground/25'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                state === 'on' ? 'translate-x-[18px]' : 'translate-x-0.5'
              }`}
            />
          </button>
        )}
      </div>
    );
  },
);

export default BrowserNotificationSetting;
