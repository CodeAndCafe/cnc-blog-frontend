import {
  findStickerByViLabel,
  getLocalizedStickerLabel,
} from '@/lib/chat-stickers';

import type {
  ChatPresenceClient,
  IChatConversation,
  IChatMessage,
  IChatParticipant,
  IChatPostShareTarget,
  IChatPresenceStatus,
  IChatUserDirectory,
} from '@/types/model/chat';

export function getConversationTimestampMs(conv: IChatConversation): number {
  const raw = conv.lastMessageAt || conv.updatedAt || conv.createdAt;
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function sortConversations(
  list: IChatConversation[],
): IChatConversation[] {
  return [...list].sort(
    (a, b) => getConversationTimestampMs(b) - getConversationTimestampMs(a),
  );
}

export function upsertConversations(
  existing: IChatConversation[],
  incoming: IChatConversation[],
): IChatConversation[] {
  if (!incoming.length) return existing;
  const map = new Map<string, IChatConversation>();
  for (const conv of existing) {
    if (conv?.id) {
      map.set(conv.id, conv);
    }
  }
  for (const conv of incoming) {
    if (!conv?.id) continue;
    const prev = map.get(conv.id);
    map.set(
      conv.id,
      prev
        ? {
            ...prev,
            ...conv,
            avatarUrl: conv.avatarUrl ?? null,
          }
        : {
            ...conv,
            avatarUrl: conv.avatarUrl ?? null,
          },
    );
  }
  return sortConversations(Array.from(map.values()));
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
): string {
  const sender = msg.sender;
  if (conversation?.kind === 'group') {
    const member = sender?.id
      ? (conversation.members || []).find((m) => m.id === sender.id)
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
): string {
  const sender = msg.sender;
  const member =
    conversation?.kind === 'group' && sender?.id
      ? (conversation.members || []).find((m) => m.id === sender.id)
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

export function syncConversationMessagesNicknames(
  messages: IChatMessage[],
  conversation: Pick<IChatConversation, 'kind' | 'members'>,
): IChatMessage[] {
  if (
    conversation.kind !== 'group' ||
    !messages.length ||
    !Array.isArray(conversation.members)
  ) {
    return messages;
  }
  const nicknameByMemberId = new Map<string, string | null>();
  for (const member of conversation.members) {
    if (!member?.id) continue;
    const trimmed = getMemberNickname(member);
    nicknameByMemberId.set(member.id, trimmed || null);
  }
  let changed = false;
  const nextMessages = messages.map((msg) => {
    let msgChanged = false;
    let nextSender = msg.sender;
    const senderId = msg.sender?.id;
    if (senderId && nicknameByMemberId.has(senderId)) {
      const nextNickname = nicknameByMemberId.get(senderId) ?? null;
      const currentNickname = getMemberNickname(msg.sender) || null;
      if (currentNickname !== nextNickname) {
        nextSender = {
          ...msg.sender,
          nickname: nextNickname,
        };
        msgChanged = true;
      }
    }

    let nextReplyTo = msg.replyTo;
    const replySenderId = msg.replyTo?.sender?.id;
    if (msg.replyTo && replySenderId && nicknameByMemberId.has(replySenderId)) {
      const nextReplyNickname = nicknameByMemberId.get(replySenderId) ?? null;
      const currentReplyNickname = getMemberNickname(msg.replyTo.sender) || null;
      if (currentReplyNickname !== nextReplyNickname) {
        nextReplyTo = {
          ...msg.replyTo,
          sender: {
            ...msg.replyTo.sender,
            nickname: nextReplyNickname,
          },
        };
        msgChanged = true;
      }
    }

    if (!msgChanged) {
      return msg;
    }
    changed = true;
    return {
      ...msg,
      sender: nextSender,
      ...(nextReplyTo !== msg.replyTo ? { replyTo: nextReplyTo } : {}),
    };
  });
  return changed ? nextMessages : messages;
}

export function mergeMessagesDeduped(
  existing: IChatMessage[],
  incoming: IChatMessage[],
): IChatMessage[] {
  if (!incoming.length) return existing;
  const map = new Map<string, IChatMessage>();
  for (const msg of existing) {
    if (msg?.id) {
      map.set(msg.id, msg);
    }
  }
  for (const msg of incoming) {
    if (msg?.id) {
      const prev = map.get(msg.id);
      const preservedClientKey = prev?.clientKey && !msg.clientKey;
      const preservedReplyTo =
        Boolean(prev?.replyTo) &&
        !msg.replyTo &&
        (!msg.replyToMessageId || msg.replyToMessageId === prev?.replyTo?.id);
      if (preservedClientKey || preservedReplyTo) {
        map.set(msg.id, {
          ...msg,
          ...(preservedClientKey ? { clientKey: prev?.clientKey } : {}),
          ...(preservedReplyTo
            ? {
                replyTo: prev?.replyTo,
                replyToMessageId:
                  msg.replyToMessageId ?? prev?.replyToMessageId ?? prev?.replyTo?.id,
              }
            : {}),
        });
      } else {
        map.set(msg.id, msg);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return (
      (Number.isNaN(timeA) ? 0 : timeA) - (Number.isNaN(timeB) ? 0 : timeB)
    );
  });
}

export type ChatTranslateFn = (
  key: string,
  options?: Record<string, unknown>,
) => string;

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

export function formatConversationLastMessagePreview(
  rawPreview: string | undefined,
  t: ChatTranslateFn,
  lang = 'vi',
): string {
  const trimmed = (rawPreview || '').trim();
  if (!trimmed) {
    return t('chat.startConversationPreview');
  }

  if (trimmed === '[Sticker]' || trimmed.toLowerCase() === 'sticker') {
    return t('chat.stickerPreview');
  }

  const stickerPrefixMatch = /^(?:Nhãn dán|Sticker|スタンプ)\s*:\s*(.+)$/i.exec(
    trimmed,
  );
  if (stickerPrefixMatch) {
    const rawLabel = stickerPrefixMatch[1].trim();
    if (!rawLabel) {
      return t('chat.stickerPreview');
    }
    const matchedSticker = findStickerByViLabel(rawLabel);
    const localizedLabel = matchedSticker
      ? getLocalizedStickerLabel(matchedSticker, lang)
      : rawLabel;
    return t('chat.stickerPreviewWithLabel', { label: localizedLabel });
  }

  return trimmed;
}

export function normalizePresenceClients(
  raw?: unknown,
): ChatPresenceClient[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<ChatPresenceClient>();
  for (const item of raw) {
    if (item === 'web' || item === 'mobile') {
      unique.add(item);
    }
  }
  return Array.from(unique);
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
