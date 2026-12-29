import type {
  ChatPresenceClient,
  IChatConversation,
  IChatMessage,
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

function trimNickname(member?: { nickname?: string | null } | null): string {
  return (member?.nickname || '').trim();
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
    const trimmed = trimNickname(member);
    nicknameByMemberId.set(member.id, trimmed || null);
  }
  let changed = false;
  const nextMessages = messages.map((msg) => {
    let msgChanged = false;
    let nextSender = msg.sender;
    const senderId = msg.sender?.id;
    if (senderId && nicknameByMemberId.has(senderId)) {
      const nextNickname = nicknameByMemberId.get(senderId) ?? null;
      const currentNickname = trimNickname(msg.sender) || null;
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
    if (
      msg.replyTo &&
      replySenderId &&
      nicknameByMemberId.has(replySenderId)
    ) {
      const nextReplyNickname = nicknameByMemberId.get(replySenderId) ?? null;
      const currentReplyNickname = trimNickname(msg.replyTo.sender) || null;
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
                  msg.replyToMessageId ??
                  prev?.replyToMessageId ??
                  prev?.replyTo?.id,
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
