'use client';

import { Link } from '@tanstack/react-router';
import React, { useEffect, useState } from 'react';

import '@/styles/site-notice.css';

import {
  requestBrowserNotifications,
  showBrowserNotification,
  useBrowserNotificationState,
} from '@/lib/browser-notifications';
import { useTranslation } from '@/lib/i18n/engine';
import { normalizeSeoLocale } from '@/lib/seo/site';
import {
  cacheRelease,
  canAskForPermission,
  formatMegabytes,
  isAndroid,
  isAppleMobile,
  markPermissionAsked,
  markReleaseSeen,
  readCachedRelease,
  readSeenVersionCode,
  RELEASE_RECHECK_MS,
  type ReleaseNotice,
  shouldAnnounceRelease,
  toReleaseNotice,
} from '@/lib/site-notice/release-notice';
import { getSiteNoticeStrings } from '@/lib/site-notice/strings';

import { getMobileAppDataFn } from '@/server/loaders';

export interface SiteNoticeProps {
  /** False on pages where a card would sit on top of something in use. */
  visible: boolean;
  isReleasePage: boolean;
  isAuthenticated: boolean;
}

export default function SiteNotice({
  visible,
  isReleasePage,
  isAuthenticated,
}: SiteNoticeProps) {
  const { i18n } = useTranslation();
  const locale = normalizeSeoLocale(i18n.resolvedLanguage || i18n.language);
  const text = getSiteNoticeStrings(locale);
  const permission = useBrowserNotificationState();

  const [checked, setChecked] = useState(false);
  const [release, setRelease] = useState<ReleaseNotice | null>(null);
  // After one card was answered, the next question waits for another visit
  const [answered, setAnswered] = useState(false);
  const [canAsk, setCanAsk] = useState(() => canAskForPermission(Date.now()));

  useEffect(() => {
    const { userAgent, maxTouchPoints } = window.navigator;
    if (isAppleMobile(userAgent, maxTouchPoints)) {
      setChecked(true);
      return;
    }
    let disposed = false;
    let lastCheckAt = 0;

    const check = async () => {
      const now = Date.now();
      if (document.hidden || now - lastCheckAt < RELEASE_RECHECK_MS) return;
      lastCheckAt = now;
      let latest = readCachedRelease(locale, now);
      if (!latest) {
        try {
          const data = await getMobileAppDataFn();
          latest = toReleaseNotice(data.release, locale);
          cacheRelease(latest, locale, now);
        } catch {
          // Offline or the server is restarting: the next check tries again
          lastCheckAt = 0;
        }
      }
      if (disposed) return;
      setChecked(true);
      if (latest && shouldAnnounceRelease(latest, readSeenVersionCode(), now)) {
        setRelease(latest);
      }
    };

    void check();
    const handleVisible = () => void check();
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [locale]);

  useEffect(() => {
    if (!isReleasePage || !release) return;
    // The download page already shows this version
    markReleaseSeen(release.versionCode);
    setRelease(null);
  }, [isReleasePage, release]);

  if (!visible) return null;

  if (release) {
    const closeRelease = () => {
      markReleaseSeen(release.versionCode);
      setAnswered(true);
      setRelease(null);
    };
    const onPhone = isAndroid(window.navigator.userAgent);
    return (
      <aside
        className="cnc-site-notice cv-no-print"
        data-raised={isAuthenticated}
        aria-label={text.region}
      >
        <span className="cnc-site-notice__icon">
          <img src="/icon.png" alt="" width={40} height={40} />
        </span>
        <div>
          <p className="cnc-site-notice__title">{text.releaseTitle}</p>
          <p className="cnc-site-notice__meta">
            {text.releaseVersion.replace('{version}', release.versionName)}
            {' · '}
            {formatMegabytes(release.sizeBytes, locale)}
          </p>
          {release.highlight && (
            <p className="cnc-site-notice__text">{release.highlight}</p>
          )}
          <div className="cnc-site-notice__actions">
            {onPhone && (
              <a
                className="cnc-site-notice__button"
                href={release.downloadUrl}
                onClick={closeRelease}
              >
                {text.download}
              </a>
            )}
            <Link
              to="/app"
              className={`cnc-site-notice__button ${
                onPhone ? 'cnc-site-notice__button--quiet' : ''
              }`}
              onClick={closeRelease}
            >
              {onPhone ? text.whatsNew : text.viewRelease}
            </Link>
          </div>
        </div>
        <CloseButton label={text.close} onClick={closeRelease} />
      </aside>
    );
  }

  if (
    !checked ||
    answered ||
    !canAsk ||
    !isAuthenticated ||
    permission !== 'default'
  ) {
    return null;
  }

  const closePermission = () => {
    markPermissionAsked(Date.now());
    setCanAsk(false);
  };
  const enable = async () => {
    const next = await requestBrowserNotifications();
    closePermission();
    if (next === 'on') {
      showBrowserNotification({
        tag: 'enabled',
        title: text.enabledTitle,
        body: text.enabledBody,
      });
    }
  };

  return (
    <aside
      className="cnc-site-notice cv-no-print"
      data-raised="true"
      aria-label={text.region}
    >
      <span className="cnc-site-notice__icon">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      </span>
      <div>
        <p className="cnc-site-notice__title">{text.permissionTitle}</p>
        <p className="cnc-site-notice__text">{text.permissionBody}</p>
        <div className="cnc-site-notice__actions">
          <button
            type="button"
            className="cnc-site-notice__button"
            onClick={() => void enable()}
          >
            {text.enable}
          </button>
          <button
            type="button"
            className="cnc-site-notice__button cnc-site-notice__button--quiet"
            onClick={closePermission}
          >
            {text.later}
          </button>
        </div>
      </div>
      <CloseButton label={text.close} onClick={closePermission} />
    </aside>
  );
}

function CloseButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="cnc-site-notice__close"
      aria-label={label}
      onClick={onClick}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </button>
  );
}
