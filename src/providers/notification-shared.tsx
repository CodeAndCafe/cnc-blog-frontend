'use client';

import { AtSign, Heart, MessageCircle, Reply } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { getAvatarInitials } from '@/utils/realtimeUi';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type {
  INotificationActor,
  NotificationKind,
} from '@/types/model/notification';

export function getNotificationActionKey(kind: NotificationKind): string {
  switch (kind) {
    case 'reply':
      return 'notifications.actionReply';
    case 'mention':
      return 'notifications.actionMention';
    case 'post_comment':
      return 'notifications.actionPostComment';
    case 'comment_like':
      return 'notifications.actionCommentLike';
    default:
      return 'notifications.actionDefault';
  }
}

export function NotificationKindBadge({ kind }: { kind: NotificationKind }) {
  switch (kind) {
    case 'reply':
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-sky-500 text-white"
        >
          <Reply className="h-2.5 w-2.5" />
        </span>
      );
    case 'mention':
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]"
        >
          <AtSign className="h-2.5 w-2.5" />
        </span>
      );
    case 'comment_like':
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-rose-500 text-white"
        >
          <Heart className="h-2.5 w-2.5 fill-current" />
        </span>
      );
    case 'post_comment':
    default:
      return (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-11)] bg-emerald-500 text-white"
        >
          <MessageCircle className="h-2.5 w-2.5" />
        </span>
      );
  }
}

export function NotificationAvatar({
  actor,
  kind,
}: {
  actor: INotificationActor;
  kind: NotificationKind;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = resolveMediaUrl(actor?.avatarUrl);
  const displayName = actor?.fullName || actor?.username || 'Người dùng';
  const initials = getAvatarInitials(displayName);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  return (
    <div className="relative h-10 w-10 shrink-0">
      {resolvedUrl && !imgFailed ? (
        <img
          src={resolvedUrl}
          alt={displayName}
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-10 w-10 rounded-full border border-foreground/20 object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-primary/25 bg-primary/15 text-xs font-bold text-[var(--color-02)]"
        >
          {initials}
        </span>
      )}
      <NotificationKindBadge kind={kind} />
    </div>
  );
}
