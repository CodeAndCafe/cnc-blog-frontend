import {
  getConversationTimestampMs,
  mergeMessagesDeduped,
  normalizePresenceClients,
  sortConversations,
  syncConversationMessagesNicknames,
  upsertConversations,
} from '@/providers/chat/runtimeHelpers';

import type {
  IChatConversation,
  IChatMessage,
  IChatParticipant,
  IChatPostShareTarget,
  IChatPresenceStatus,
  IChatUserDirectory,
} from '@/types/model/chat';

export {
  getConversationTimestampMs,
  mergeMessagesDeduped,
  normalizePresenceClients,
  sortConversations,
  syncConversationMessagesNicknames,
  upsertConversations,
};

export type ChatTranslateFn = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export function buildMemberByIdMap(
  members?: readonly IChatParticipant[] | null,
): ReadonlyMap<string, IChatParticipant> {
  const map = new Map<string, IChatParticipant>();
  if (!Array.isArray(members) || members.length === 0) {
    return map;
  }
  for (let i = 0; i < members.length; i += 1) {
    const member = members[i];
    if (member?.id) {
      map.set(member.id, member);
    }
  }
  return map;
}

export function getMemberNickname(
  member?: { nickname?: string | null } | null,
): string {
  return (member?.nickname || '').trim();
}

export function getMemberRealName(
  member?: { fullName?: string | null; username?: string | null } | null,
  fallback = '',
): string {
  return (
    (member?.fullName || '').trim() ||
    (member?.username || '').trim() ||
    fallback
  );
}

export function getMemberDisplayName(
  member?: {
    nickname?: string | null;
    fullName?: string | null;
    username?: string | null;
  } | null,
  fallback = '',
): string {
  return (
    getMemberNickname(member) ||
    getMemberRealName(member, fallback) ||
    fallback
  );
}

export function getGroupMemberSecondaryLabel(
  member: Pick<IChatParticipant, 'nickname' | 'fullName' | 'username'>,
): string {
  const nickname = getMemberNickname(member);
  const fullName = (member.fullName || '').trim();
  const handle = member.username ? `@${member.username}` : '';
  if (nickname && fullName && fullName !== nickname) {
    return handle ? `${fullName} · ${handle}` : fullName;
  }
  return handle || fullName;
}

export function resolveMessageSenderDisplayName(
  msg: Pick<IChatMessage, 'sender'>,
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null,
  fallback = '',
  memberById?: ReadonlyMap<string, IChatParticipant>,
): string {
  const sender = msg.sender;
  if (conversation?.kind === 'group') {
    const member = sender?.id
      ? memberById
        ? memberById.get(sender.id)
        : (conversation.members || []).find((m) => m.id === sender.id)
      : undefined;
    if (member) {
      const liveNickname = getMemberNickname(member);
      if (liveNickname) return liveNickname;
      return (
        (member.fullName || '').trim() ||
        (sender?.fullName || '').trim() ||
        (member.username || '').trim() ||
        (sender?.username || '').trim() ||
        fallback
      );
    }
    return getMemberDisplayName(sender, fallback);
  }
  return getMemberRealName(sender, fallback);
}

export function resolveMessageSenderOriginalIdentity(
  msg: Pick<IChatMessage, 'sender'>,
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null,
  memberById?: ReadonlyMap<string, IChatParticipant>,
): string {
  const sender = msg.sender;
  const member =
    conversation?.kind === 'group' && sender?.id
      ? memberById
        ? memberById.get(sender.id)
        : (conversation.members || []).find((m) => m.id === sender.id)
      : undefined;
  const fullName = (member?.fullName || sender?.fullName || '').trim();
  const username = (member?.username || sender?.username || '').trim();
  if (fullName && username) {
    return `${fullName} (@${username})`;
  }
  if (fullName) return fullName;
  if (username) return `@${username}`;
  return '';
}

export function getConversationDisplayTitle(
  conv: IChatConversation,
  t?: ChatTranslateFn,
): string {
  if (conv.kind === 'direct') {
    return (
      conv.peerUser?.fullName ||
      conv.peerUser?.username ||
      conv.title ||
      (t ? t('chat.directChatFallback') : 'Tin nhắn riêng')
    );
  }
  return conv.title || (t ? t('chat.groupChatFallback') : 'Nhóm chat');
}

export function getConversationSubtitle(
  conv: IChatConversation,
  t?: ChatTranslateFn,
): string {
  if (conv.kind === 'direct') {
    return conv.peerUser?.username
      ? `@${conv.peerUser.username}`
      : t
        ? t('chat.directSubtitleFallback')
        : 'Tin nhắn trực tiếp';
  }
  const count = conv.memberCount || conv.members?.length || 0;
  return t ? t('chat.membersCount', { count }) : `${count} thành viên`;
}

export function getPostShareRef(post: IChatPostShareTarget): string {
  const candidates = [post.id, post._id, post.post_id, post.slug];
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null) {
      const value = String(candidate).trim();
      if (value) return value;
    }
  }
  return '';
}

export function getPostAuthorId(post: IChatPostShareTarget): string {
  const raw = post.user_id || post.authorProfile?.id || '';
  return typeof raw === 'string' ? raw.trim() : '';
}

export function getPostAuthorDisplay(post: IChatPostShareTarget): string {
  if (post.authorProfile?.fullName) {
    return post.authorProfile.fullName;
  }
  if (post.authorProfile?.username) {
    return `@${post.authorProfile.username}`;
  }
  if (post.author && post.author.trim()) {
    return post.author.trim();
  }
  return '';
}

export function formatUnreadBadge(count: number): string {
  if (count <= 0) return '';
  return count > 99 ? '99+' : String(count);
}

export function resolveUserPresence(
  user?: Partial<IChatUserDirectory> | null,
  presenceByUserId?: Record<string, IChatPresenceStatus>,
): IChatPresenceStatus | null {
  const userId = (user?.id || '').trim();
  if (!userId) return null;
  const live = presenceByUserId?.[userId];
  if (live) {
    return live;
  }
  if (
    typeof user?.isOnline === 'boolean' ||
    user?.lastSeenAt !== undefined ||
    Array.isArray(user?.onlineClients)
  ) {
    return {
      userId,
      isOnline: Boolean(user?.isOnline),
      onlineClients: normalizePresenceClients(user?.onlineClients),
      lastSeenAt: typeof user?.lastSeenAt === 'string' ? user.lastSeenAt : null,
    };
  }
  return null;
}

export function countGroupOnlineMembers(
  conversation?: Pick<IChatConversation, 'members'> | null,
  presenceByUserId?: Record<string, IChatPresenceStatus>,
): number {
  const members = conversation?.members;
  if (!Array.isArray(members) || members.length === 0) return 0;
  let count = 0;
  for (const member of members) {
    const status = resolveUserPresence(member, presenceByUserId);
    if (status?.isOnline) {
      count += 1;
    }
  }
  return count;
}

export function formatLastSeenStatus(
  lastSeenAt: string | null | undefined,
  t: ChatTranslateFn,
  nowMs = Date.now(),
): string {
  if (!lastSeenAt) return '';
  const parsedMs = new Date(lastSeenAt).getTime();
  if (Number.isNaN(parsedMs)) return '';

  const diffSeconds = Math.max(0, Math.floor((nowMs - parsedMs) / 1000));
  if (diffSeconds < 60) {
    return t('chat.presenceActiveJustNow');
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return t('chat.presenceActiveMinutesAgo', { count: diffMinutes });
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return t('chat.presenceActiveHoursAgo', { count: diffHours });
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return t('chat.presenceActiveDaysAgo', { count: diffDays });
  }

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) {
    return t('chat.presenceActiveWeeksAgo', { count: diffWeeks });
  }

  return t('chat.presenceOffline');
}

export function formatDirectPresenceLabel(
  presence: IChatPresenceStatus | null,
  t: ChatTranslateFn,
  nowMs = Date.now(),
): string {
  if (!presence) return '';
  if (presence.isOnline) {
    const clients = normalizePresenceClients(presence.onlineClients);
    if (clients.includes('mobile') && !clients.includes('web')) {
      return t('chat.presenceOnlineApp');
    }
    if (clients.includes('web') && !clients.includes('mobile')) {
      return t('chat.presenceOnlineWeb');
    }
    return t('chat.presenceOnline');
  }
  if (presence.lastSeenAt) {
    return formatLastSeenStatus(presence.lastSeenAt, t, nowMs);
  }
  return '';
}

export function getGroupPresenceSubtitle(
  conv: Pick<IChatConversation, 'memberCount' | 'members'>,
  presenceByUserId: Record<string, IChatPresenceStatus> | undefined,
  t: ChatTranslateFn,
): { text: string; onlineCount: number } {
  const count = conv.memberCount || conv.members?.length || 0;
  const onlineCount = countGroupOnlineMembers(conv, presenceByUserId);
  if (onlineCount >= 1) {
    return {
      text: t('chat.membersWithOnlineCount', { count, onlineCount }),
      onlineCount,
    };
  }
  return {
    text: t('chat.membersCount', { count }),
    onlineCount: 0,
  };
}
