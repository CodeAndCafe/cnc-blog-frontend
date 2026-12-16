import {
  findStickerByViLabel,
  getLocalizedStickerLabel,
} from '@/lib/chat-stickers';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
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
    map.set(conv.id, prev ? { ...prev, ...conv } : conv);
  }
  return sortConversations(Array.from(map.values()));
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
      map.set(
        msg.id,
        prev?.clientKey && !msg.clientKey
          ? { ...msg, clientKey: prev.clientKey }
          : msg,
      );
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
