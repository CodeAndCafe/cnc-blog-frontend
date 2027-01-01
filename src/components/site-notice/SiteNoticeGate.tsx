'use client';

import React, { lazy, Suspense, useEffect, useState } from 'react';

const LazySiteNotice = lazy(
  () => import('@/components/site-notice/SiteNotice'),
);

const SHOW_AFTER_MS = 2500;

/** Pages with their own composer or editor at the bottom of the screen. */
const QUIET_PATHS = ['/messenger', '/cv-studio', '/new-post'];

/** Waits until the page has settled, so the notice never competes with the first load. */
const SiteNoticeGate = React.memo(function SiteNoticeGate({
  pathname,
  isAuthenticated,
}: {
  pathname: string;
  isAuthenticated: boolean;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idleId: number | null = null;
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(() => setReady(true), {
          timeout: 3000,
        });
      } else {
        setReady(true);
      }
    }, SHOW_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      if (idleId !== null) window.cancelIdleCallback(idleId);
    };
  }, []);

  if (!ready) return null;

  const isReleasePage = pathname === '/app';
  const isQuiet = QUIET_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  return (
    <Suspense fallback={null}>
      <LazySiteNotice
        visible={!isReleasePage && !isQuiet}
        isReleasePage={isReleasePage}
        isAuthenticated={isAuthenticated}
      />
    </Suspense>
  );
});

export default SiteNoticeGate;
