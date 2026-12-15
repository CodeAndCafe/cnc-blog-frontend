'use client';

import { useLocation } from '@tanstack/react-router';
import React, { lazy, Suspense, useMemo } from 'react';

import { LIST_NO_HEADER } from '@/constants/layout';
import { useChatMeta } from '@/providers/ChatProvider';
import Footer from '@/templates/Footer';
import Header from '@/templates/Header';

const BlogChatRightDock = lazy(
  () => import('@/components/chat/BlogChatRightDock'),
);

const ForwardPostModal = lazy(
  () => import('@/components/chat/ForwardPostModal'),
);

const CallOverlayRoot = lazy(() => import('@/components/call/CallOverlayRoot'));

export default function MainLayout({
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { mounted, isAuthenticated, forwardModalPost } = useChatMeta();

  const showLayout = useMemo(
    () => !LIST_NO_HEADER.includes(pathname),
    [pathname],
  );
  const isMessengerPage = useMemo(
    () =>
      pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/')),
    [pathname],
  );
  const showAuthenticatedChat = showLayout && mounted && isAuthenticated;

  return (
    <div
      className={
        isMessengerPage
          ? 'flex h-[100vh] flex-col overflow-hidden supports-[height:100dvh]:h-[100dvh]'
          : 'flex min-h-[100dvh] flex-col'
      }
    >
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
        <Suspense fallback={null}>
          <BlogChatRightDock />
          {forwardModalPost ? <ForwardPostModal /> : null}
          <CallOverlayRoot />
        </Suspense>
      )}
    </div>
  );
}
