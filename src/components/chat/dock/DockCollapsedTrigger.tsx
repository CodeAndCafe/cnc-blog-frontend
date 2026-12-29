'use client';

import { MessageCircle } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';

import type { IChatConversation } from '@/types/model/chat';

interface DockCollapsedTriggerProps {
  isAuthenticated: boolean;
  isConnected: boolean;
  totalUnread: number;
  unreadBadge: string;
  recentPreviewConversations: IChatConversation[];
  onOpenDock: () => void;
}

export default function DockCollapsedTrigger({
  isAuthenticated,
  isConnected,
  totalUnread,
  unreadBadge,
  recentPreviewConversations,
  onOpenDock,
}: DockCollapsedTriggerProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onOpenDock}
      aria-label={
        totalUnread > 0
          ? t('chat.openChatBoxUnreadAria', { count: totalUnread })
          : t('chat.openChatBoxAria')
      }
      className="group fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-foreground/25 bg-[var(--color-11)] p-0 text-[var(--color-01)] shadow-xl transition-colors hover:border-primary/60 sm:bottom-10 sm:right-0 sm:h-auto sm:w-auto sm:gap-2 sm:rounded-l-2xl sm:rounded-r-none sm:border-r-0 sm:py-2.5 sm:pl-3 sm:pr-3.5"
    >
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm sm:h-8 sm:w-8">
        <MessageCircle className="h-4 w-4" />
        {isAuthenticated && isConnected && (
          <span
            title={t('chat.liveConnectedTitle')}
            className="absolute -bottom-0.5 -right-0.5 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--color-11)]"
          />
        )}
      </span>

      <div className="hidden flex-col items-start leading-tight sm:flex">
        <span className="text-xs font-bold text-[var(--color-01)]">
          {t('chat.chatLabel')}
        </span>
        <span className="text-[10px] text-[var(--color-05)]">
          {isAuthenticated
            ? totalUnread > 0
              ? t('chat.newMessagesBadge', { badge: unreadBadge })
              : t('chat.title')
            : t('header.login')}
        </span>
      </div>

      {isAuthenticated && recentPreviewConversations.length > 0 && (
        <div className="hidden items-center -space-x-2 pl-0.5 sm:flex">
          {recentPreviewConversations.map((conv) => (
            <div
              key={conv.id}
              className="rounded-full ring-2 ring-[var(--color-11)]"
            >
              <ChatConversationAvatar conversation={conv} size="xs" />
            </div>
          ))}
        </div>
      )}

      {isAuthenticated && totalUnread > 0 && (
        <span className="absolute -right-1 -top-1 inline-flex min-h-[19px] min-w-[19px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold leading-none text-white shadow-sm sm:static">
          {unreadBadge}
        </span>
      )}
    </button>
  );
}
