'use client';

import { useLocation } from '@tanstack/react-router';
import React, { lazy, Suspense, useMemo } from 'react';

import { ensureLocaleLoaded } from '@/lib/i18n/loader';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import DockCollapsedFab from '@/components/chat/dock/DockCollapsedFab';
import SiteNoticeGate from '@/components/site-notice/SiteNoticeGate';

import { LIST_NO_HEADER } from '@/constants/layout';
import { useHasCallOverlay } from '@/providers/CallProvider';
import { useChatDockState, useChatMeta } from '@/providers/ChatProvider';
import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';
import Footer from '@/templates/Footer';
import Header from '@/templates/Header';

const BlogChatRightDock = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/components/chat/BlogChatRightDock'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

const ForwardPostModal = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/components/chat/ForwardPostModal'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

const CallOverlayRoot = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/components/call/CallOverlayRoot'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

function SharedSvgSprite() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden" width="0" height="0" focusable="false">
      <defs>
        <linearGradient id="cc-bg" x1="6" y1="18" x2="58" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--brand-bracket-start,#0f172a)" />
          <stop offset="100%" stopColor="var(--brand-bracket-end,#334155)" />
        </linearGradient>
        <linearGradient id="cc-bn" x1="20" y1="14" x2="44" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--brand-bean-start,#d98032)" />
          <stop offset="100%" stopColor="var(--brand-bean-end,#8f4212)" />
        </linearGradient>
        <linearGradient id="cc-bs" x1="22" y1="14" x2="44" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--brand-bean-shade-start,#c46d22)" />
          <stop offset="100%" stopColor="var(--brand-bean-shade-end,#7b360d)" />
        </linearGradient>
      </defs>
      <symbol id="cc-mk" viewBox="0 0 64 64">
        <path d="M17.5 18 5.5 32l12 14m29-28 12 14-12 14" stroke="url(#cc-bg)" strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36.7 14.4c-5.8-.7-10.3 6.1-13.2 14.7-3 8.6-3.6 16.7 1.4 19.7-.1-6.3 1.8-12 5.9-17.2 4-5.2 6-10.9 5.9-17.2Z" fill="url(#cc-bn)" />
        <path d="M39.2 15.2c5 3 4.3 11.1 1.3 19.7-3 8.6-7.4 15.4-13.2 14.7-.1-6.3 1.9-12 5.9-17.2 4.1-5.1 6.1-10.9 6-17.2Z" fill="url(#cc-bs)" />
      </symbol>
      <symbol id="cc-mk-s" viewBox="0 0 64 64" fill="#eef6ff" stroke="#6894c8" strokeLinejoin="round">
        <path d="M13.9 17.2c.3-2.1 1.9-3.2 3.6-3 1.4.1 2.6 1 2.8 2.4-.7.8-1.9.6-2.9.1-1.1.7-2.6 1.1-3.5.5Zm29.8-.6c.2-1.4 1.4-2.3 2.8-2.4 1.7-.2 3.3.9 3.6 3-.9.6-2.4.2-3.5-.5-1 .5-2.2.7-2.9-.1Z" strokeWidth=".95" />
        <path d="M27.9 18c.5-2.9 2.4-4.9 4.6-5.4.9-1.5 3.1-2 4.7-.9 1.5-.3 3.4.5 4.1 2.1 1 1 1.3 2.7.8 3.9-.9.7-2.3.5-3.3-.7-.9 1.2-2.4 1.6-3.6.4-1.1-.8-2.4-.6-3.5.5-1.1 1-2.9 1-3.8.1Z" strokeWidth="1.05" />
      </symbol>
    </svg>
  );
}

const AuthenticatedChatDockGate = React.memo(function AuthenticatedChatDockGate({
  isMessengerPage,
}: {
  isMessengerPage: boolean;
}) {
  const { dockOpen } = useChatDockState();

  if (isMessengerPage) {
    return null;
  }

  if (!dockOpen) {
    return <DockCollapsedFab />;
  }

  return (
    <Suspense fallback={<DockCollapsedFab />}>
      <BlogChatRightDock />
    </Suspense>
  );
});

const AuthenticatedForwardModalGate = React.memo(
  function AuthenticatedForwardModalGate() {
    const { forwardModalPost } = useChatMeta();
    if (!forwardModalPost) {
      return null;
    }
    return (
      <Suspense fallback={null}>
        <ForwardPostModal />
      </Suspense>
    );
  },
);

const AuthenticatedCallOverlayGate = React.memo(
  function AuthenticatedCallOverlayGate() {
    const hasCallOverlay = useHasCallOverlay();
    if (!hasCallOverlay) {
      return null;
    }
    return (
      <Suspense fallback={null}>
        <CallOverlayRoot />
      </Suspense>
    );
  },
);

export default function MainLayout({
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const viewer = useAuthViewer();

  const showLayout = useMemo(
    () => !LIST_NO_HEADER.includes(pathname),
    [pathname],
  );
  const isMessengerPage = useMemo(
    () =>
      pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/')),
    [pathname],
  );
  const showAuthenticatedChat =
    showLayout && viewer.mounted && viewer.isAuthenticated;

  return (
    <div
      className={
        isMessengerPage
          ? 'flex h-[100vh] flex-col overflow-hidden supports-[height:100dvh]:h-[100dvh]'
          : 'flex min-h-[100dvh] flex-col'
      }
    >
      <SharedSvgSprite />
      {showLayout && <Header />}
      <div
        className={`flex w-full min-w-0 flex-1 flex-col ${
          isMessengerPage ? 'min-h-0 overflow-hidden' : ''
        }`}
        {...props}
      >
        {children}
      </div>
      {showLayout && !isMessengerPage && <Footer />}
      {showAuthenticatedChat && (
        <>
          <AuthenticatedChatDockGate isMessengerPage={isMessengerPage} />
          <AuthenticatedForwardModalGate />
          <AuthenticatedCallOverlayGate />
        </>
      )}
      {showLayout && (
        <SiteNoticeGate
          pathname={pathname}
          isAuthenticated={viewer.mounted && viewer.isAuthenticated}
        />
      )}
    </div>
  );
}
