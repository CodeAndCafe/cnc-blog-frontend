'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import React, { useMemo } from 'react';

import { LIST_NO_HEADER } from '@/constants/layout';
import { useChat } from '@/providers/ChatProvider';
import Footer from '@/templates/Footer';
import Header from '@/templates/Header';

const BlogChatRightDock = dynamic(
  () => import('@/components/chat/BlogChatRightDock'),
  { ssr: false },
);

const ForwardPostModal = dynamic(
  () => import('@/components/chat/ForwardPostModal'),
  { ssr: false },
);

export default function MainLayout({
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const pathname = usePathname();
  const { mounted, isAuthenticated, forwardModalPost } = useChat();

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
    <div className="flex min-h-[100dvh] flex-col">
      {showLayout && <Header />}
      <div className="flex w-full min-w-0 flex-1 flex-col" {...props}>
        {children}
      </div>
      {showLayout && !isMessengerPage && <Footer />}
      {showAuthenticatedChat && (
        <>
          <BlogChatRightDock />
          {forwardModalPost ? <ForwardPostModal /> : null}
        </>
      )}
    </div>
  );
}
