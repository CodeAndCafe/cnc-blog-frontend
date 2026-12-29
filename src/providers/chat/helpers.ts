import { getLocalizedStickerLabel } from '@/lib/chat-stickers';

import {
  mergeMessagesDeduped,
  normalizePresenceClients,
  sortConversations,
} from '@/components/chat/chatHelpers';

import { store } from '@/store/auth.store';

import { generateUuidV7 } from '@/utils/uuid';

import type { ChatTranslateFn, LoadMessagesStatus } from './types';

import type {
  IChatConversation,
  IChatMessage,
  IChatPresenceStatus,
  IChatReactionSummary,
  IChatUserDirectory,
  ISendChatReplyOptions,
} from '@/types/model/chat';

export function createPresenceSessionId(): string {
  return `web-${generateUuidV7()}`;
}

export function arePresenceClientsEqual(
  a?: readonly string[],
  b?: readonly string[],
): boolean {
  const listA = a || [];
  const listB = b || [];
  if (listA.length !== listB.length) return false;
  for (let i = 0; i < listA.length; i += 1) {
    if (listA[i] !== listB[i]) return false;
  }
  return true;
}

export function isSamePresenceStatus(
  a: IChatPresenceStatus | undefined,
  b: IChatPresenceStatus,
): boolean {
  if (!a) return false;
  return (
    a.isOnline === b.isOnline &&
    (a.lastSeenAt ?? null) === (b.lastSeenAt ?? null) &&
    arePresenceClientsEqual(a.onlineClients, b.onlineClients)
  );
}

export function normalizePresenceStatus(
  raw: unknown,
): IChatPresenceStatus | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const source =
    candidate.presence && typeof candidate.presence === 'object'
      ? (candidate.presence as Record<string, unknown>)
      : candidate;
  const userId = typeof source.userId === 'string' ? source.userId.trim() : '';
  if (!userId || typeof source.isOnline !== 'boolean') return null;
  return {
    userId,
    isOnline: source.isOnline,
    onlineClients: normalizePresenceClients(source.onlineClients),
    lastSeenAt:
      typeof source.lastSeenAt === 'string' ? source.lastSeenAt : null,
  };
}

export function extractPresenceFromConversations(
  list: IChatConversation[],
): Record<string, IChatPresenceStatus> {
  const map: Record<string, IChatPresenceStatus> = {};
  for (const conv of list) {
    if (conv?.peerUser?.id && typeof conv.peerUser.isOnline === 'boolean') {
      map[conv.peerUser.id] = {
        userId: conv.peerUser.id,
        isOnline: conv.peerUser.isOnline,
        onlineClients: normalizePresenceClients(conv.peerUser.onlineClients),
        lastSeenAt:
          typeof conv.peerUser.lastSeenAt === 'string'
            ? conv.peerUser.lastSeenAt
            : null,
      };
    }
    if (Array.isArray(conv?.members)) {
      for (const member of conv.members) {
        if (member?.id && typeof member.isOnline === 'boolean') {
          map[member.id] = {
            userId: member.id,
            isOnline: member.isOnline,
            onlineClients: normalizePresenceClients(member.onlineClients),
            lastSeenAt:
              typeof member.lastSeenAt === 'string' ? member.lastSeenAt : null,
          };
        }
      }
    }
  }
  return map;
}

export function mergePresenceIntoConversations(
  list: IChatConversation[],
  updates: Record<string, IChatPresenceStatus>,
): IChatConversation[] {
  if (!list.length || Object.keys(updates).length === 0) return list;
  let anyChanged = false;
  const nextList = list.map((conv) => {
    let convChanged = false;
    let nextPeer = conv.peerUser;
    if (nextPeer?.id && updates[nextPeer.id]) {
      const p = updates[nextPeer.id];
      if (
        Boolean(nextPeer.isOnline) !== p.isOnline ||
        (nextPeer.lastSeenAt ?? null) !== p.lastSeenAt ||
        !arePresenceClientsEqual(nextPeer.onlineClients, p.onlineClients)
      ) {
        nextPeer = {
          ...nextPeer,
          isOnline: p.isOnline,
          onlineClients: p.onlineClients,
          lastSeenAt: p.lastSeenAt,
        };
        convChanged = true;
      }
    }

    let nextMembers = conv.members;
    if (Array.isArray(conv.members) && conv.members.length > 0) {
      let membersChanged = false;
      const mappedMembers = conv.members.map((member) => {
        if (!member?.id || !updates[member.id]) return member;
        const p = updates[member.id];
        if (
          Boolean(member.isOnline) === p.isOnline &&
          (member.lastSeenAt ?? null) === p.lastSeenAt &&
          arePresenceClientsEqual(member.onlineClients, p.onlineClients)
        ) {
          return member;
        }
        membersChanged = true;
        return {
          ...member,
          isOnline: p.isOnline,
          onlineClients: p.onlineClients,
          lastSeenAt: p.lastSeenAt,
        };
      });
      if (membersChanged) {
        nextMembers = mappedMembers;
        convChanged = true;
      }
    }

    if (!convChanged) return conv;
    anyChanged = true;
    return {
      ...conv,
      peerUser: nextPeer,
      members: nextMembers,
    };
  });
  return anyChanged ? nextList : list;
}

export function replaceOptimisticMessage(
  existing: IChatMessage[],
  optimisticId: string | null,
  realMsg: IChatMessage,
  fallbackReply?: ISendChatReplyOptions,
): IChatMessage[] {
  if (!realMsg?.id) return existing;

  const existingRealIndex = existing.findIndex((m) => m.id === realMsg.id);
  const optimisticIndex = optimisticId
    ? existing.findIndex((m) => m.id === optimisticId)
    : -1;

  const optItem = optimisticIndex !== -1 ? existing[optimisticIndex] : null;
  const existingReal =
    existingRealIndex !== -1 ? existing[existingRealIndex] : null;
  const resolvedReplyTo =
    realMsg.replyTo ??
    optItem?.replyTo ??
    existingReal?.replyTo ??
    fallbackReply?.replyTo ??
    undefined;
  const resolvedReplyToMessageId =
    realMsg.replyToMessageId ??
    optItem?.replyToMessageId ??
    existingReal?.replyToMessageId ??
    fallbackReply?.replyToMessageId ??
    resolvedReplyTo?.id ??
    undefined;

  const withReply: IChatMessage =
    resolvedReplyTo !== undefined || resolvedReplyToMessageId !== undefined
      ? {
          ...realMsg,
          ...(resolvedReplyTo !== undefined
            ? { replyTo: resolvedReplyTo }
            : {}),
          ...(resolvedReplyToMessageId !== undefined
            ? { replyToMessageId: resolvedReplyToMessageId }
            : {}),
        }
      : realMsg;

  if (existingRealIndex !== -1 && existingReal) {
    const clientKey =
      existingReal.clientKey ||
      (optItem ? optItem.clientKey || optItem.id : undefined);
    const mergedReal: IChatMessage = clientKey
      ? { ...withReply, clientKey }
      : withReply;
    return existing
      .map((item, idx) => (idx === existingRealIndex ? mergedReal : item))
      .filter((item) => !optimisticId || item.id !== optimisticId);
  }

  if (optimisticIndex !== -1 && optItem) {
    const clientKey = optItem.clientKey || optItem.id;
    const mergedReal: IChatMessage = { ...withReply, clientKey };
    return existing.map((item, idx) =>
      idx === optimisticIndex ? mergedReal : item,
    );
  }

  return mergeMessagesDeduped(existing, [withReply]);
}

export function classifyLoadMessagesError(error: unknown): LoadMessagesStatus {
  if (!error || typeof error !== 'object') {
    return 'error';
  }
  const errObj = error as {
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
    response?: {
      status?: unknown;
      data?: { status?: unknown; message?: unknown };
    };
  };
  const rawStatus =
    errObj.status ??
    errObj.statusCode ??
    errObj.response?.status ??
    errObj.response?.data?.status;
  const statusNum =
    typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);

  if (statusNum === 403) return 'forbidden';
  if (statusNum === 404 || statusNum === 400) return 'not_found';

  const rawMsg =
    typeof errObj.message === 'string'
      ? errObj.message
      : typeof errObj.response?.data?.message === 'string'
        ? errObj.response.data.message
        : '';
  const lower = rawMsg.toLowerCase();
  if (
    lower.includes('forbidden') ||
    lower.includes('not a member') ||
    lower.includes('không có quyền')
  ) {
    return 'forbidden';
  }
  if (
    lower.includes('not found') ||
    lower.includes('invalid conversation') ||
    lower.includes('invalid uuid') ||
    lower.includes('không tìm thấy')
  ) {
    return 'not_found';
  }
  return 'error';
}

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

export function getIncomingMessagePreview(
  incomingMsg: IChatMessage,
  t: ChatTranslateFn,
  activeLang: string,
): string {
  const firstAttachment = incomingMsg.attachments?.[0];
  const attachmentCount = incomingMsg.attachments?.length || 0;
  return (
    incomingMsg.content?.trim() ||
    (incomingMsg.sticker
      ? t('chat.stickerPreviewWithLabel', {
          label: getLocalizedStickerLabel(incomingMsg.sticker, activeLang),
        })
      : incomingMsg.sharedPost
        ? t('chat.sharedPostPreview', {
            title: incomingMsg.sharedPost.title,
          })
        : attachmentCount > 0
          ? firstAttachment?.fileName || ''
          : '')
  );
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

export function patchMessageReactionsInMap(
  prev: Record<string, IChatMessage[]>,
  conversationId: string,
  messageId: string,
  reactions: IChatReactionSummary[] | undefined,
): Record<string, IChatMessage[]> {
  const list = prev[conversationId];
  if (!list || list.length === 0) return prev;
  let changed = false;
  const nextList = list.map((msg) => {
    if (msg.id !== messageId) return msg;
    changed = true;
    return { ...msg, reactions };
  });
  return changed ? { ...prev, [conversationId]: nextList } : prev;
}
