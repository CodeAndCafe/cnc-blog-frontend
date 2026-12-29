import { store } from '@/store/auth.store';

import { sortConversations } from './runtimeHelpers';

import type {
  IChatConversation,
  IChatMessage,
  IChatReactionSummary,
  IChatUserDirectory,
} from '@/types/model/chat';

export function applyOptimisticReactionToggle(
  existing: IChatReactionSummary[] | undefined,
  emoji: string,
  userId: string,
): IChatReactionSummary[] {
  const list = Array.isArray(existing) ? existing : [];
  const idx = list.findIndex((item) => item.emoji === emoji);
  if (idx === -1) {
    return [
      ...list,
      {
        emoji,
        count: 1,
        userIds: userId ? [userId] : [],
        reactedByMe: true,
      },
    ];
  }

  const target = list[idx];
  const alreadyReacted =
    target.reactedByMe || (Boolean(userId) && target.userIds.includes(userId));

  if (alreadyReacted) {
    const nextUserIds = userId
      ? target.userIds.filter((id) => id !== userId)
      : target.userIds;
    const nextCount = Math.max(0, target.count - 1);
    if (nextCount <= 0) {
      return [...list.slice(0, idx), ...list.slice(idx + 1)];
    }
    return list.map((item, i) =>
      i === idx
        ? {
            ...item,
            count: nextCount,
            userIds: nextUserIds,
            reactedByMe: false,
          }
        : item,
    );
  }

  const nextUserIds =
    userId && !target.userIds.includes(userId)
      ? [...target.userIds, userId]
      : target.userIds;
  return list.map((item, i) =>
    i === idx
      ? {
          ...item,
          count: item.count + 1,
          userIds: nextUserIds,
          reactedByMe: true,
        }
      : item,
  );
}

export function buildOptimisticSender(
  existingConv: IChatConversation | null,
  currentUserId: string,
  currentUsername: string,
): IChatUserDirectory {
  const selfMember = currentUserId
    ? existingConv?.members?.find((m) => m.id === currentUserId)
    : undefined;
  const reduxUser = store.getState().user;
  return {
    id: currentUserId,
    username: selfMember?.username || currentUsername || '',
    fullName:
      selfMember?.fullName || reduxUser?.fullName || currentUsername || '',
    avatarUrl: selfMember?.avatarUrl || reduxUser?.avatarImageUrl || '',
    nickname: selfMember?.nickname ?? null,
  };
}

export function removeMessageFromConversationMap(
  prev: Record<string, IChatMessage[]>,
  conversationId: string,
  messageId: string,
): Record<string, IChatMessage[]> {
  const list = prev[conversationId];
  if (!list || !list.some((m) => m.id === messageId)) return prev;
  return {
    ...prev,
    [conversationId]: list.filter((m) => m.id !== messageId),
  };
}

export function applyOptimisticConversationPreview(
  prev: IChatConversation[],
  conversationId: string,
  preview: string,
  senderId: string,
  createdAt: string,
): IChatConversation[] {
  return sortConversations(
    prev.map((c) =>
      c.id === conversationId
        ? {
            ...c,
            lastMessagePreview: preview || c.lastMessagePreview,
            lastMessageSenderId: senderId || c.lastMessageSenderId,
            lastMessageAt: createdAt,
            updatedAt: createdAt,
          }
        : c,
    ),
  );
}

export function rollbackOptimisticConversationPreview(
  prev: IChatConversation[],
  conversationId: string,
  expectedCreatedAt: string,
  snapshot: IChatConversation,
): IChatConversation[] {
  return sortConversations(
    prev.map((c) =>
      c.id === conversationId && c.lastMessageAt === expectedCreatedAt
        ? {
            ...c,
            lastMessagePreview: snapshot.lastMessagePreview,
            lastMessageSenderId: snapshot.lastMessageSenderId,
            lastMessageAt: snapshot.lastMessageAt,
            updatedAt: snapshot.updatedAt,
          }
        : c,
    ),
  );
}
