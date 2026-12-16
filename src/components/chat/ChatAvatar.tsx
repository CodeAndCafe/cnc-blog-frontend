'use client';

import { Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { getAvatarInitials } from '@/utils/realtimeUi';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type { IChatConversation, IChatUserDirectory } from '@/types/model/chat';

interface UserAvatarProps {
  user?: Partial<IChatUserDirectory> | null;
  fallbackName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showOnlineDot?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-16 w-16 text-lg',
};

const SIZE_PX: Record<NonNullable<UserAvatarProps['size']>, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 64,
};

const ONLINE_DOT_CLASSES: Record<
  NonNullable<UserAvatarProps['size']>,
  string
> = {
  xs: 'h-2 w-2',
  sm: 'h-2.5 w-2.5',
  md: 'h-2.5 w-2.5',
  lg: 'h-3.5 w-3.5',
};

export function ChatUserAvatar({
  user,
  fallbackName = 'Người dùng',
  size = 'md',
  showOnlineDot = false,
  className = '',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = resolveMediaUrl(user?.avatarUrl);
  const displayName =
    (user?.nickname || '').trim() ||
    user?.fullName ||
    user?.username ||
    fallbackName;
  const initials = getAvatarInitials(displayName);
  const sizeClass = SIZE_CLASSES[size];
  const sizePx = SIZE_PX[size];
  const dotSizeClass = ONLINE_DOT_CLASSES[size];

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  const avatarNode =
    resolvedUrl && !imgFailed ? (
      <img
        src={resolvedUrl}
        alt={displayName}
        width={sizePx}
        height={sizePx}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`shrink-0 rounded-full border border-foreground/20 object-cover ${sizeClass} ${showOnlineDot ? '' : className}`}
      />
    ) : (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/15 font-bold text-[var(--color-02)] ${sizeClass} ${showOnlineDot ? '' : className}`}
      >
        {initials}
      </span>
    );

  if (!showOnlineDot) {
    return avatarNode;
  }

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {avatarNode}
      <span
        aria-hidden="true"
        data-online-dot="true"
        className={`absolute bottom-0 right-0 rounded-full bg-emerald-500 ring-2 ring-[var(--color-11)] ${dotSizeClass}`}
      />
    </span>
  );
}

interface ConversationAvatarProps {
  conversation: Pick<
    IChatConversation,
    'kind' | 'title' | 'avatarUrl' | 'peerUser'
  >;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showOnlineDot?: boolean;
  className?: string;
}

export function ChatConversationAvatar({
  conversation,
  size = 'md',
  showOnlineDot = false,
  className = '',
}: ConversationAvatarProps) {
  const [groupImgFailed, setGroupImgFailed] = useState(false);
  const resolvedGroupAvatarUrl =
    conversation.kind === 'group'
      ? resolveMediaUrl(conversation.avatarUrl)
      : '';

  useEffect(() => {
    setGroupImgFailed(false);
  }, [resolvedGroupAvatarUrl]);

  const sizeClass = SIZE_CLASSES[size];
  const sizePx = SIZE_PX[size];
  const iconSize =
    size === 'xs'
      ? 'h-3 w-3'
      : size === 'sm'
        ? 'h-3.5 w-3.5'
        : size === 'lg'
          ? 'h-7 w-7'
          : 'h-4 w-4';

  if (conversation.kind === 'group') {
    if (resolvedGroupAvatarUrl && !groupImgFailed) {
      return (
        <div className="relative inline-flex shrink-0">
          <img
            src={resolvedGroupAvatarUrl}
            alt={conversation.title || 'Nhóm chat'}
            width={sizePx}
            height={sizePx}
            loading="lazy"
            decoding="async"
            onError={() => setGroupImgFailed(true)}
            className={`shrink-0 rounded-full border border-primary/30 object-cover ${sizeClass} ${className}`}
          />
        </div>
      );
    }

    return (
      <div className="relative inline-flex shrink-0">
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center justify-center rounded-full border border-primary/30 bg-gradient-to-br from-primary/20 to-primary/10 text-[var(--color-02)] ${sizeClass} ${className}`}
        >
          <Users className={iconSize} />
        </span>
      </div>
    );
  }

  return (
    <div className="relative inline-flex shrink-0">
      <ChatUserAvatar
        user={conversation.peerUser}
        fallbackName={conversation.title || 'Tin nhắn'}
        size={size}
        className={className}
      />
      {showOnlineDot && (
        <span
          aria-hidden="true"
          data-online-dot="true"
          className={`absolute bottom-0 right-0 rounded-full bg-emerald-500 ring-2 ring-[var(--color-11)] ${ONLINE_DOT_CLASSES[size]}`}
        />
      )}
    </div>
  );
}
