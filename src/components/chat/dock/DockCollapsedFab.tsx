'use client';

import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { useChatActions, useChatDockState } from '@/providers/ChatProvider';
import { buildOptimizedImageUrl } from '@/utils/image-opt';
import { resolveMediaUrl } from '@/utils/media-url';
import { getAvatarInitials } from '@/utils/realtimeUi';

import type { IChatConversation } from '@/types/model/chat';

function formatFabBadge(count: number): string {
  if (count <= 0) return '';
  return count > 99 ? '99+' : String(count);
}

function FabPreviewAvatar({ conv }: { conv: IChatConversation }) {
  const rawAvatar =
    conv.kind === 'group' ? conv.avatarUrl : conv.peerUser?.avatarUrl;
  const resolved = resolveMediaUrl(rawAvatar);
  const src = resolved
    ? buildOptimizedImageUrl(resolved, 48, { quality: 75 })
    : '';
  const label =
    conv.kind === 'group'
      ? conv.title || 'G'
      : conv.peerUser?.fullName || conv.peerUser?.username || conv.title || 'U';

  if (src) {
    return (
      <img
        src={src}
        alt=""
        width={24}
        height={24}
        loading="lazy"
        decoding="async"
        className="h-6 w-6 shrink-0 rounded-full border border-foreground/20 object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/[0.08] text-[10px] font-bold text-[var(--ink-accent)]"
    >
      {getAvatarInitials(label)}
    </span>
  );
}

/**
 * Ultra-lightweight (~1.5 KB) standalone collapsed Chat FAB rendered on
 * non-/messenger authenticated pages while the dock is closed.
 * Avoids pulling `BlogChatRightDock`, `ChatComposer`, emoji/sticker catalogs,
 * or `lucide-react` until the user explicitly opens the chat dock.
 */
const DockCollapsedFab = React.memo(function DockCollapsedFab() {
  const { t } = useTranslation();
  const {
    isConnected,
    totalUnread,
    chatNotice,
    recentPreviewConversations,
  } = useChatDockState();
  const { openDock, clearChatNotice } = useChatActions();

  const unreadBadge = formatFabBadge(totalUnread);

  return (
    <div className="cv-no-print print:hidden">
      {chatNotice && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-primary/30 bg-[var(--color-11)] px-3.5 py-2.5 text-xs text-[var(--color-01)] shadow-xl sm:bottom-24 sm:max-w-[320px]"
        >
          <span className="min-w-0 flex-1 break-words">{chatNotice}</span>
          <button
            type="button"
            onClick={clearChatNotice}
            aria-label={t('chat.dismissNoticeAria', {
              defaultValue: 'Đóng thông báo',
            })}
            className="-my-2 -mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] hover:text-[var(--color-01)]"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => openDock()}
        aria-label={
          totalUnread > 0
            ? t('chat.openChatBoxUnreadAria', {
                count: totalUnread,
                defaultValue: `Mở hộp chat (${totalUnread} tin chưa đọc)`,
              })
            : t('chat.openChatBoxAria', {
                defaultValue: 'Mở hộp chat',
              })
        }
        className="group fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-foreground/25 bg-[var(--color-11)] p-0 text-[var(--color-01)] shadow-xl transition-colors hover:border-primary/60 sm:bottom-10 sm:right-0 sm:h-auto sm:w-auto sm:gap-2 sm:rounded-l-2xl sm:rounded-r-none sm:border-r-0 sm:py-2.5 sm:pl-3 sm:pr-3.5"
      >
        <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm sm:h-8 sm:w-8">
          <svg className="h-4 w-4" aria-hidden="true">
            <use href="/s.svg#mc" />
          </svg>
          {isConnected && (
            <span
              title={t('chat.liveConnectedTitle', {
                defaultValue: 'Đang kết nối trực tiếp',
              })}
              className="absolute -bottom-0.5 -right-0.5 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--color-11)]"
            />
          )}
        </span>

        <div className="hidden flex-col items-start leading-tight sm:flex">
          <span className="text-xs font-bold text-[var(--color-01)]">
            {t('chat.chatLabel', { defaultValue: 'Chat' })}
          </span>
          <span className="text-[10px] text-[var(--color-05)]">
            {totalUnread > 0
              ? t('chat.newMessagesBadge', {
                  badge: unreadBadge,
                  defaultValue: `${unreadBadge} tin mới`,
                })
              : t('chat.title', { defaultValue: 'Messenger' })}
          </span>
        </div>

        {recentPreviewConversations.length > 0 && (
          <div className="hidden items-center -space-x-2 pl-0.5 sm:flex">
            {recentPreviewConversations.map((conv) => (
              <div
                key={conv.id}
                className="rounded-full ring-2 ring-[var(--color-11)]"
              >
                <FabPreviewAvatar conv={conv} />
              </div>
            ))}
          </div>
        )}

        {totalUnread > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-h-[19px] min-w-[19px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold leading-none text-white shadow-sm sm:static">
            {unreadBadge}
          </span>
        )}
      </button>
    </div>
  );
});

export default DockCollapsedFab;
