'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import React, {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';

import {
  extractStickerRateLimit,
  findStickerById,
  getLocalizedStickerLabel,
  isOptimisticChatMessageId,
  OPTIMISTIC_STICKER_ID_PREFIX,
  OPTIMISTIC_TEXT_ID_PREFIX,
  recordRecentSticker,
} from '@/lib/chat-stickers';
import { clearChatAttachmentBlobCache } from '@/hooks/useChatAttachmentBlobUrl';

import {
  getPostAuthorId,
  getPostShareRef,
  mergeMessagesDeduped,
  normalizePresenceClients,
  sortConversations,
  syncConversationMessagesNicknames,
  upsertConversations,
} from '@/components/chat/chatHelpers';

import { store } from '@/store/auth.store';

import {
  addChatGroupMembersRequest,
  createChatGroupRequest,
  createDirectChatRequest,
  forwardPostToChatRequest,
  getChatConversationsRequest,
  getChatMessagesRequest,
  getChatPresenceRequest,
  getChatStreamUrl,
  GROUP_NICKNAME_MAX_LENGTH,
  markChatConversationReadRequest,
  removeGroupAvatarRequest,
  sendChatMessageRequest,
  sendChatPresenceHeartbeatKeepalive,
  sendChatPresenceHeartbeatRequest,
  toggleChatMessageReactionRequest,
  updateGroupMemberNicknameRequest,
  uploadChatAttachmentsRequest,
  uploadGroupAvatarRequest,
} from '@/requests/chat';
import { isValidUuid } from '@/utils/auth';
import { isApiError } from '@/utils/error';
import { generateUuidV7 } from '@/utils/uuid';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IChatPresenceStatus,
  IChatReactionSummary,
  IChatReplyPreview,
  IChatSticker,
  IChatStreamConnectedEvent,
  IChatStreamEvent,
  IChatUserDirectory,
  IForwardModalOptions,
  IForwardPostPayload,
  IForwardPostResponse,
  ISendChatMessageResponse,
  ISendChatReplyOptions,
  IToggleChatReactionResponse,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

export type ChatDockView = 'list' | 'thread';

export type LoadMessagesStatus = 'ok' | 'not_found' | 'forbidden' | 'error';

export interface ILoadMessagesResult {
  conversation: IChatConversation | null;
  status: LoadMessagesStatus;
}

const SSE_INITIAL_BACKOFF_MS = 2_000;
const SSE_MAX_BACKOFF_MS = 30_000;
const SSE_HIDDEN_MAX_BACKOFF_MS = 60_000;
const SSE_RESYNC_THROTTLE_MS = 2_000;
const PRESENCE_HEARTBEAT_INTERVAL_MS = 20_000;

function createPresenceSessionId(): string {
  return `web-${generateUuidV7()}`;
}

function arePresenceClientsEqual(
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

function isSamePresenceStatus(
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

function normalizePresenceStatus(raw: unknown): IChatPresenceStatus | null {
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

function extractPresenceFromConversations(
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

function mergePresenceIntoConversations(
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

interface PendingOptimisticSticker {
  optimisticId: string;
  conversationId: string;
  packId: string;
  stickerId: string;
  replyToMessageId: string | null;
  createdAtMs: number;
}

interface PendingOptimisticText {
  optimisticId: string;
  conversationId: string;
  content: string;
  replyToMessageId: string | null;
  createdAtMs: number;
}

function replaceOptimisticMessage(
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
          ...(resolvedReplyTo !== undefined ? { replyTo: resolvedReplyTo } : {}),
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

function classifyLoadMessagesError(error: unknown): LoadMessagesStatus {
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

function applyOptimisticReactionToggle(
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

export interface IChatMetaContextValue {
  mounted: boolean;
  isAuthenticated: boolean;
  currentUserId: string;
  sessionVersion: number;
  totalUnread: number;
  forwardModalPost: IChatPostShareTarget | null;
}

export interface IChatActionsContextValue {
  getConversations: () => IChatConversation[];
  setActiveConversationId: (conversationId: string | null) => void;
  setDockView: (view: ChatDockView) => void;
  showChatNotice: (message: string) => void;
  clearChatNotice: () => void;
  refreshConversations: () => Promise<void>;
  loadMessages: (
    conversationId: string,
    opts?: { force?: boolean },
  ) => Promise<ILoadMessagesResult>;
  sendMessage: (
    conversationId: string,
    content: string,
    sharedPostRef?: string,
    opts?: ISendChatReplyOptions,
  ) => Promise<ISendChatMessageResponse | null>;
  sendStickerMessage: (
    conversationId: string,
    stickerOrPackId: IChatSticker | string,
    stickerId?: string,
    opts?: ISendChatReplyOptions,
  ) => Promise<ISendChatMessageResponse | null>;
  sendAttachmentsMessage: (
    conversationId: string,
    files: File[],
    opts?: {
      content?: string;
      replyToMessageId?: string | null;
      replyTo?: IChatReplyPreview | null;
      onUploadProgress?: (percent: number) => void;
    },
  ) => Promise<IUploadChatAttachmentsResponse | null>;
  toggleMessageReaction: (
    conversationId: string,
    messageId: string,
    emoji: string,
  ) => Promise<IToggleChatReactionResponse | null>;
  markRead: (conversationId: string) => Promise<void>;
  openDirectChat: (
    recipientUserId: string,
    opts?: { openInDock?: boolean },
  ) => Promise<IChatConversation | null>;
  createGroup: (
    title: string,
    memberIds: string[],
    opts?: { openInDock?: boolean; select?: boolean },
  ) => Promise<IChatConversation | null>;
  addGroupMembers: (
    conversationId: string,
    memberIds: string[],
  ) => Promise<IChatConversation | null>;
  uploadGroupAvatar: (
    conversationId: string,
    file: File,
  ) => Promise<IChatConversation | null>;
  removeGroupAvatar: (
    conversationId: string,
  ) => Promise<IChatConversation | null>;
  updateMemberNickname: (
    conversationId: string,
    memberId: string,
    nickname: string | null,
  ) => Promise<IChatConversation | null>;
  openDock: (conversationId?: string) => void;
  closeDock: () => void;
  openForwardModal: (
    post: IChatPostShareTarget,
    opts?: IForwardModalOptions,
  ) => void;
  closeForwardModal: () => void;
  forwardPost: (
    payload: IForwardPostPayload,
  ) => Promise<IForwardPostResponse | null>;
  dmPostAuthor: (
    post: IChatPostShareTarget,
  ) => Promise<IForwardPostResponse | null>;
  subscribeCallEvents: (
    listener: (event: IChatStreamEvent) => void,
  ) => () => void;
  subscribeCallResync: (listener: () => void) => () => void;
}

export interface IChatStoreContextValue {
  mounted: boolean;
  isAuthenticated: boolean;
  currentUserId: string;
  currentUsername: string;
  conversations: IChatConversation[];
  conversationsLoading: boolean;
  conversationsError: string | null;
  hasLoadedConversations: boolean;
  sessionVersion: number;
  totalUnread: number;
  isConnected: boolean;
  presenceByUserId: Record<string, IChatPresenceStatus>;
  messagesByConversation: Record<string, IChatMessage[]>;
  loadingMessagesByConversation: Record<string, boolean>;
  activeConversationId: string | null;
  activeConversation: IChatConversation | null;
  dockOpen: boolean;
  dockView: ChatDockView;
  forwardModalPost: IChatPostShareTarget | null;
  forwardModalHint: string | null;
  dmLoadingPostRef: string | null;
  chatNotice: string | null;
}

export type IChatContextValue = IChatStoreContextValue &
  IChatActionsContextValue;

export interface ChatRuntimeProps {
  onActions: (actions: IChatActionsContextValue) => void;
  onMeta: (meta: IChatMetaContextValue) => void;
  onStore: (store: IChatStoreContextValue) => void;
}

export default function ChatRuntime({
  onActions,
  onMeta,
  onStore,
}: ChatRuntimeProps) {
  const { t, i18n } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const activeLangRef = useRef(i18n.resolvedLanguage || i18n.language || 'vi');
  activeLangRef.current = i18n.resolvedLanguage || i18n.language || 'vi';

  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const pathname = useLocation({ select: (location) => location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [cookies] = useCookies([
    'accessToken',
    'ssoToken',
    'userId',
    'username',
    'isLoggedIn',
  ]);

  const [mounted, setMounted] = useState(false);
  const [conversations, setConversations] = useState<IChatConversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [conversationsError, setConversationsError] = useState<string | null>(
    null,
  );
  const [hasLoadedConversations, setHasLoadedConversations] = useState(false);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [totalUnread, setTotalUnread] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [presenceByUserId, setPresenceByUserId] = useState<
    Record<string, IChatPresenceStatus>
  >({});
  const [messagesByConversation, setMessagesByConversation] = useState<
    Record<string, IChatMessage[]>
  >({});
  const [loadingMessagesByConversation, setLoadingMessagesByConversation] =
    useState<Record<string, boolean>>({});
  const [activeConversationId, setActiveConversationIdState] = useState<
    string | null
  >(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockView, setDockView] = useState<ChatDockView>('list');
  const [forwardModalPost, setForwardModalPost] =
    useState<IChatPostShareTarget | null>(null);
  const [forwardModalHint, setForwardModalHint] = useState<string | null>(null);
  const [dmLoadingPostRef, setDmLoadingPostRef] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);

  const loadedConversationsRef = useRef<Set<string>>(new Set());
  const inFlightMessagesRef = useRef<Map<string, Promise<ILoadMessagesResult>>>(
    new Map(),
  );
  const markingReadRef = useRef<Set<string>>(new Set());
  const conversationsRef = useRef<IChatConversation[]>([]);
  const messagesByConversationRef = useRef<Record<string, IChatMessage[]>>({});
  messagesByConversationRef.current = messagesByConversation;
  const reactionReqSeqRef = useRef<Map<string, number>>(new Map());
  const conversationsErrorRef = useRef<string | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);
  const prevTokenRef = useRef<string | null>(null);
  const prevUserIdRef = useRef<string>('');
  const sessionEpochRef = useRef<number>(0);
  const refreshSeqRef = useRef<number>(0);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const globalSseMessageSeqRef = useRef<number>(0);
  const convSseMessageSeqRef = useRef<Map<string, number>>(new Map());
  const currentUserIdRef = useRef<string>('');
  const currentUsernameRef = useRef<string>('');
  const tokenRef = useRef<string>('');
  const lastAuthTokenRef = useRef<string>('');
  const presenceSessionIdRef = useRef<string>('');
  const optimisticStickerSeqRef = useRef<number>(0);
  const optimisticTextSeqRef = useRef<number>(0);
  const lastOptimisticTimestampRef = useRef<number>(0);
  const pendingOptimisticStickersRef = useRef<
    Map<string, PendingOptimisticSticker>
  >(new Map());
  const pendingOptimisticTextsRef = useRef<Map<string, PendingOptimisticText>>(
    new Map(),
  );
  const reconciledStickerMessageIdsRef = useRef<Set<string>>(new Set());
  const reconciledTextMessageIdsRef = useRef<Set<string>>(new Set());
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callEventListenersRef = useRef<Set<(event: IChatStreamEvent) => void>>(
    new Set(),
  );
  const callResyncListenersRef = useRef<Set<() => void>>(new Set());

  const subscribeCallEvents = useCallback(
    (listener: (event: IChatStreamEvent) => void) => {
      callEventListenersRef.current.add(listener);
      return () => {
        callEventListenersRef.current.delete(listener);
      };
    },
    [],
  );

  const subscribeCallResync = useCallback((listener: () => void) => {
    callResyncListenersRef.current.add(listener);
    return () => {
      callResyncListenersRef.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  const getConversations = useCallback(() => conversationsRef.current, []);

  const setActiveConversationId = useCallback(
    (conversationId: string | null) => {
      activeConversationIdRef.current = conversationId;
      setActiveConversationIdState(conversationId);
    },
    [],
  );

  const updateConversations = useCallback(
    (updater: (prev: IChatConversation[]) => IChatConversation[]) => {
      const next = updater(conversationsRef.current);
      conversationsRef.current = next;
      setConversations(next);
      return next;
    },
    [],
  );

  const getPresenceSessionId = useCallback((): string => {
    if (!presenceSessionIdRef.current) {
      presenceSessionIdRef.current = createPresenceSessionId();
    }
    return presenceSessionIdRef.current;
  }, []);

  const mergePresenceMap = useCallback(
    (updates: Record<string, IChatPresenceStatus>) => {
      const entries = Object.entries(updates);
      if (entries.length === 0) return;
      setPresenceByUserId((prev) => {
        let next: Record<string, IChatPresenceStatus> | null = null;
        for (const [uid, status] of entries) {
          if (!isSamePresenceStatus(prev[uid], status)) {
            if (!next) next = { ...prev };
            next[uid] = status;
          }
        }
        return next || prev;
      });
    },
    [],
  );

  const applyPresenceUpdates = useCallback(
    (updates: Record<string, IChatPresenceStatus>) => {
      if (Object.keys(updates).length === 0) return;
      mergePresenceMap(updates);
      updateConversations((prev) =>
        mergePresenceIntoConversations(prev, updates),
      );
    },
    [mergePresenceMap, updateConversations],
  );

  const seedPresenceFromConversations = useCallback(
    (list: IChatConversation[]) => {
      const extracted = extractPresenceFromConversations(list);
      if (Object.keys(extracted).length > 0) {
        mergePresenceMap(extracted);
      }
    },
    [mergePresenceMap],
  );

  const fetchPresenceSnapshot = useCallback(async () => {
    if (!tokenRef.current) return;
    const epoch = sessionEpochRef.current;
    try {
      const res = await getChatPresenceRequest();
      if (sessionEpochRef.current !== epoch) return;
      const rawMap = res?.presence;
      if (!rawMap || typeof rawMap !== 'object') return;
      const normalized: Record<string, IChatPresenceStatus> = {};
      for (const [key, value] of Object.entries(rawMap)) {
        const status = normalizePresenceStatus(
          value && typeof value === 'object'
            ? { ...value, userId: value.userId || key }
            : null,
        );
        if (status) {
          normalized[status.userId] = status;
        }
      }
      if (Object.keys(normalized).length > 0) {
        applyPresenceUpdates(normalized);
      }
    } catch {
      // Keep UI responsive if presence snapshot endpoint is unavailable
    }
  }, [applyPresenceUpdates]);

  const syncLoadedMessagesNicknames = useCallback(
    (updatedConversations: IChatConversation[]) => {
      const groupUpdates = updatedConversations.filter(
        (conv) =>
          conv?.id && conv.kind === 'group' && Array.isArray(conv.members),
      );
      if (groupUpdates.length === 0) return;

      setMessagesByConversation((prev) => {
        let nextMap: Record<string, IChatMessage[]> | null = null;
        for (const conv of groupUpdates) {
          const existingList = prev[conv.id];
          if (!existingList || existingList.length === 0) continue;
          const syncedList = syncConversationMessagesNicknames(
            existingList,
            conv,
          );
          if (syncedList !== existingList) {
            if (!nextMap) {
              nextMap = { ...prev };
            }
            nextMap[conv.id] = syncedList;
          }
        }
        return nextMap || prev;
      });
    },
    [],
  );

  const token = useMemo(() => {
    if (!mounted) return '';
    const raw = cookies.accessToken || cookies.ssoToken;
    return typeof raw === 'string' ? raw.trim() : '';
  }, [mounted, cookies.accessToken, cookies.ssoToken]);

  const currentUserId = useMemo(() => {
    if (!mounted) return '';
    return isValidUuid(cookies.userId) ? cookies.userId.trim() : '';
  }, [mounted, cookies.userId]);

  const currentUsername = useMemo(() => {
    if (!mounted) return '';
    return typeof cookies.username === 'string' ? cookies.username.trim() : '';
  }, [mounted, cookies.username]);

  const isAuthenticated = Boolean(token);

  tokenRef.current = token;
  if (token) {
    lastAuthTokenRef.current = token;
  }
  currentUserIdRef.current = currentUserId;
  currentUsernameRef.current = currentUsername;

  const rememberReconciledStickerMessageId = useCallback(
    (messageId: string) => {
      const set = reconciledStickerMessageIdsRef.current;
      set.add(messageId);
      if (set.size > 100) {
        const oldest = set.values().next().value;
        if (oldest) {
          set.delete(oldest);
        }
      }
    },
    [],
  );

  const rememberReconciledTextMessageId = useCallback((messageId: string) => {
    const set = reconciledTextMessageIdsRef.current;
    set.add(messageId);
    if (set.size > 100) {
      const oldest = set.values().next().value;
      if (oldest) {
        set.delete(oldest);
      }
    }
  }, []);

  const isIncomingFromCurrentUser = useCallback((msg: IChatMessage) => {
    if (currentUserIdRef.current && msg.sender?.id) {
      return msg.sender.id === currentUserIdRef.current;
    }
    if (currentUsernameRef.current && msg.sender?.username) {
      return msg.sender.username === currentUsernameRef.current;
    }
    return false;
  }, []);

  const claimOptimisticStickerForIncoming = useCallback(
    (
      conversationId: string,
      incomingMsg: IChatMessage,
      opts?: { requireRecentTimestamp?: boolean },
    ): string | null => {
      if (
        !incomingMsg?.id ||
        !incomingMsg.sticker?.packId ||
        !incomingMsg.sticker?.id
      ) {
        return null;
      }
      if (reconciledStickerMessageIdsRef.current.has(incomingMsg.id)) {
        return null;
      }
      const currentList =
        messagesByConversationRef.current[conversationId] || [];
      if (currentList.some((m) => m.id === incomingMsg.id)) {
        return null;
      }
      if (!isIncomingFromCurrentUser(incomingMsg)) {
        return null;
      }

      const incomingCreatedAtMs = new Date(incomingMsg.createdAt).getTime();
      const incomingReplyId =
        incomingMsg.replyToMessageId || incomingMsg.replyTo?.id || null;

      for (const [optId, pending] of Array.from(
        pendingOptimisticStickersRef.current.entries(),
      )) {
        if (
          pending.conversationId !== conversationId ||
          pending.packId !== incomingMsg.sticker.packId ||
          pending.stickerId !== incomingMsg.sticker.id ||
          (pending.replyToMessageId !== null &&
            incomingReplyId !== null &&
            pending.replyToMessageId !== incomingReplyId)
        ) {
          continue;
        }
        if (
          opts?.requireRecentTimestamp &&
          Number.isFinite(incomingCreatedAtMs) &&
          incomingCreatedAtMs < pending.createdAtMs - 30_000
        ) {
          continue;
        }
        pendingOptimisticStickersRef.current.delete(optId);
        rememberReconciledStickerMessageId(incomingMsg.id);
        return optId;
      }
      return null;
    },
    [isIncomingFromCurrentUser, rememberReconciledStickerMessageId],
  );

  const claimOptimisticTextForIncoming = useCallback(
    (
      conversationId: string,
      incomingMsg: IChatMessage,
      opts?: { requireRecentTimestamp?: boolean },
    ): string | null => {
      if (
        !incomingMsg?.id ||
        incomingMsg.sticker ||
        incomingMsg.sharedPost ||
        (Array.isArray(incomingMsg.attachments) &&
          incomingMsg.attachments.length > 0)
      ) {
        return null;
      }
      const trimmedIncoming = (incomingMsg.content || '').trim();
      if (!trimmedIncoming) {
        return null;
      }
      if (reconciledTextMessageIdsRef.current.has(incomingMsg.id)) {
        return null;
      }
      const currentList =
        messagesByConversationRef.current[conversationId] || [];
      if (currentList.some((m) => m.id === incomingMsg.id)) {
        return null;
      }
      if (!isIncomingFromCurrentUser(incomingMsg)) {
        return null;
      }

      const incomingCreatedAtMs = new Date(incomingMsg.createdAt).getTime();
      const incomingReplyId =
        incomingMsg.replyToMessageId || incomingMsg.replyTo?.id || null;

      for (const [optId, pending] of Array.from(
        pendingOptimisticTextsRef.current.entries(),
      )) {
        if (
          pending.conversationId !== conversationId ||
          pending.content !== trimmedIncoming ||
          (pending.replyToMessageId !== null &&
            incomingReplyId !== null &&
            pending.replyToMessageId !== incomingReplyId)
        ) {
          continue;
        }
        if (
          opts?.requireRecentTimestamp &&
          Number.isFinite(incomingCreatedAtMs) &&
          incomingCreatedAtMs < pending.createdAtMs - 30_000
        ) {
          continue;
        }
        pendingOptimisticTextsRef.current.delete(optId);
        rememberReconciledTextMessageId(incomingMsg.id);
        return optId;
      }
      return null;
    },
    [isIncomingFromCurrentUser, rememberReconciledTextMessageId],
  );

  const showNotice = useCallback((message: string) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setChatNotice(message);
    noticeTimerRef.current = setTimeout(() => {
      setChatNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  }, []);

  const clearChatNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setChatNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const isOnMessengerPage = useCallback(() => {
    const currentPath =
      pathnameRef.current ||
      (typeof window !== 'undefined' ? window.location.pathname : '');
    return (
      currentPath === '/messenger' ||
      Boolean(currentPath?.startsWith('/messenger/'))
    );
  }, []);

  const redirectToLogin = useCallback(() => {
    let target = pathnameRef.current || '/';
    if (typeof window !== 'undefined') {
      const fullPath = `${window.location.pathname}${window.location.search}`;
      if (fullPath.startsWith('/') && !fullPath.startsWith('//')) {
        target = fullPath;
      }
    }
    if (target && target !== '/login') {
      void navigateRef.current({ to: '/login', search: { redirect: target } });
    } else {
      void navigateRef.current({ to: '/login' });
    }
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!tokenRef.current) return;
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }
    const epoch = sessionEpochRef.current;
    const reqSeq = ++refreshSeqRef.current;
    let requestPromise: Promise<void> | null = null;
    requestPromise = (async () => {
      startTransition(() => {
        setConversationsLoading(true);
      });
      try {
        const res = await getChatConversationsRequest(50);
        if (
          sessionEpochRef.current !== epoch ||
          refreshSeqRef.current !== reqSeq
        ) {
          return;
        }
        conversationsErrorRef.current = null;
        const fetched = Array.isArray(res?.conversations)
          ? sortConversations(res.conversations)
          : [];
        startTransition(() => {
          setConversationsError(null);
          const merged = updateConversations((prev) => {
            const activeId = activeConversationIdRef.current;
            if (!activeId || fetched.some((item) => item.id === activeId)) {
              return fetched;
            }
            const existingActive = prev.find((item) => item.id === activeId);
            return existingActive
              ? upsertConversations(fetched, [existingActive])
              : fetched;
          });
          setTotalUnread(
            typeof res?.totalUnread === 'number'
              ? res.totalUnread
              : merged.reduce((sum, item) => sum + (item.unreadCount || 0), 0),
          );
          syncLoadedMessagesNicknames(fetched);
          seedPresenceFromConversations(fetched);
        });
      } catch (error: unknown) {
        if (
          sessionEpochRef.current !== epoch ||
          refreshSeqRef.current !== reqSeq
        ) {
          return;
        }
        const message =
          isApiError(error) && error.message.trim()
            ? error.message.trim()
            : tRef.current('chat.loadConvError');
        conversationsErrorRef.current = message;
        startTransition(() => {
          setConversationsError(message);
        });
      } finally {
        if (inFlightRefreshRef.current === requestPromise) {
          inFlightRefreshRef.current = null;
        }
        if (
          sessionEpochRef.current === epoch &&
          refreshSeqRef.current === reqSeq
        ) {
          startTransition(() => {
            setConversationsLoading(false);
            setHasLoadedConversations(true);
          });
        }
      }
    })();

    inFlightRefreshRef.current = requestPromise;
    return requestPromise;
  }, [
    seedPresenceFromConversations,
    syncLoadedMessagesNicknames,
    updateConversations,
  ]);

  const loadMessages = useCallback(
    async (
      conversationId: string,
      opts?: { force?: boolean },
    ): Promise<ILoadMessagesResult> => {
      if (!tokenRef.current || !conversationId) {
        return { conversation: null, status: 'error' };
      }

      const existingConversation =
        conversationsRef.current.find((item) => item.id === conversationId) ||
        null;

      if (
        !opts?.force &&
        loadedConversationsRef.current.has(conversationId) &&
        existingConversation
      ) {
        return { conversation: existingConversation, status: 'ok' };
      }

      if (!opts?.force) {
        const existingPromise = inFlightMessagesRef.current.get(conversationId);
        if (existingPromise) {
          return existingPromise;
        }
      }

      const epoch = sessionEpochRef.current;
      let requestPromise: Promise<ILoadMessagesResult> | null = null;
      requestPromise = (async () => {
        setLoadingMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: true,
        }));
        try {
          const res = await getChatMessagesRequest(conversationId, 50);
          if (sessionEpochRef.current !== epoch) {
            return { conversation: null, status: 'error' };
          }
          loadedConversationsRef.current.add(conversationId);

          if (res?.conversation) {
            updateConversations((prev) =>
              upsertConversations(prev, [res.conversation]),
            );
            seedPresenceFromConversations([res.conversation]);
          }
          const incomingMessages = Array.isArray(res?.messages)
            ? res.messages
            : [];
          const matchedPairs: Array<{ optId: string; msg: IChatMessage }> = [];
          if (
            pendingOptimisticStickersRef.current.size > 0 ||
            pendingOptimisticTextsRef.current.size > 0
          ) {
            for (const incomingMsg of incomingMessages) {
              const matchedOptId =
                claimOptimisticStickerForIncoming(conversationId, incomingMsg, {
                  requireRecentTimestamp: true,
                }) ||
                claimOptimisticTextForIncoming(conversationId, incomingMsg, {
                  requireRecentTimestamp: true,
                });
              if (matchedOptId) {
                matchedPairs.push({ optId: matchedOptId, msg: incomingMsg });
              }
            }
          }
          setMessagesByConversation((prev) => {
            let nextList = prev[conversationId] || [];
            for (const pair of matchedPairs) {
              nextList = replaceOptimisticMessage(
                nextList,
                pair.optId,
                pair.msg,
              );
            }
            const mergedList = mergeMessagesDeduped(nextList, incomingMessages);
            return {
              ...prev,
              [conversationId]: res?.conversation
                ? syncConversationMessagesNicknames(
                    mergedList,
                    res.conversation,
                  )
                : mergedList,
            };
          });
          const resolvedConversation =
            res?.conversation ||
            conversationsRef.current.find(
              (item) => item.id === conversationId,
            ) ||
            null;
          return {
            conversation: resolvedConversation,
            status: resolvedConversation ? 'ok' : 'not_found',
          };
        } catch (error: unknown) {
          if (sessionEpochRef.current !== epoch) {
            return { conversation: null, status: 'error' };
          }
          return {
            conversation: null,
            status: classifyLoadMessagesError(error),
          };
        } finally {
          if (
            requestPromise &&
            inFlightMessagesRef.current.get(conversationId) === requestPromise
          ) {
            inFlightMessagesRef.current.delete(conversationId);
          }
          if (sessionEpochRef.current === epoch) {
            setLoadingMessagesByConversation((prev) => ({
              ...prev,
              [conversationId]: false,
            }));
          }
        }
      })();

      inFlightMessagesRef.current.set(conversationId, requestPromise);
      return requestPromise;
    },
    [
      claimOptimisticStickerForIncoming,
      claimOptimisticTextForIncoming,
      seedPresenceFromConversations,
      updateConversations,
    ],
  );

  const markRead = useCallback(
    async (conversationId: string) => {
      if (!tokenRef.current || !conversationId) return;
      if (markingReadRef.current.has(conversationId)) return;

      const epoch = sessionEpochRef.current;
      const globalSeqBefore = globalSseMessageSeqRef.current;
      const convSeqBefore =
        convSseMessageSeqRef.current.get(conversationId) || 0;

      markingReadRef.current.add(conversationId);

      // Compute unread delta from conversationsRef outside any state updater
      const existingConv = conversationsRef.current.find(
        (c) => c.id === conversationId,
      );
      const delta = existingConv?.unreadCount || 0;
      if (delta > 0) {
        setTotalUnread((curr) => Math.max(0, curr - delta));
        updateConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId ? { ...c, unreadCount: 0 } : c,
          ),
        );
      }

      try {
        const res = await markChatConversationReadRequest(conversationId);
        if (sessionEpochRef.current !== epoch) return;

        // Guard against an older POST /read response clobbering newer SSE message_created unread counts
        if (
          typeof res?.totalUnread === 'number' &&
          globalSseMessageSeqRef.current === globalSeqBefore
        ) {
          setTotalUnread(res.totalUnread);
        }

        const convSeqAfter =
          convSseMessageSeqRef.current.get(conversationId) || 0;
        if (convSeqAfter === convSeqBefore) {
          const nextUnread =
            typeof res?.unreadCount === 'number' ? res.unreadCount : 0;
          updateConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId ? { ...c, unreadCount: nextUnread } : c,
            ),
          );
        }
      } catch {
        // Keep UI responsive if transient network error occurs
      } finally {
        if (sessionEpochRef.current === epoch) {
          markingReadRef.current.delete(conversationId);
        }
      }
    },
    [updateConversations],
  );

  // Manage session-scoped refs & state across hydration, logout, account switch, and JWT refresh.
  // Never clear activeConversationId or bump sessionEpochRef on initial hydration or same-user token refresh
  // (child effects like MessengerWorkspace ?c= sync run before parent effects in the same commit).
  useEffect(() => {
    if (!mounted) return;

    const prevToken = prevTokenRef.current;
    const prevUserId = prevUserIdRef.current;
    const nextUserId = currentUserId;

    const isInitialHydration = prevToken === null;
    const isLogout = Boolean(prevToken) && !token;
    const isAccountSwitch =
      Boolean(prevUserId) && Boolean(nextUserId) && prevUserId !== nextUserId;

    prevTokenRef.current = token;
    if (nextUserId) {
      prevUserIdRef.current = nextUserId;
    } else if (!token) {
      prevUserIdRef.current = '';
    }

    if (isLogout || isAccountSwitch) {
      sessionEpochRef.current += 1;
      inFlightRefreshRef.current = null;
      loadedConversationsRef.current.clear();
      inFlightMessagesRef.current.clear();
      markingReadRef.current.clear();
      globalSseMessageSeqRef.current = 0;
      convSseMessageSeqRef.current.clear();
      reactionReqSeqRef.current.clear();
      pendingOptimisticStickersRef.current.clear();
      pendingOptimisticTextsRef.current.clear();
      reconciledStickerMessageIdsRef.current.clear();
      reconciledTextMessageIdsRef.current.clear();
      lastOptimisticTimestampRef.current = 0;
      clearChatAttachmentBlobCache();
      conversationsErrorRef.current = null;
      startTransition(() => {
        setSessionVersion((v) => v + 1);
        updateConversations(() => []);
        setConversationsLoading(false);
        setConversationsError(null);
        setHasLoadedConversations(false);
        setTotalUnread(0);
        setIsConnected(false);
        setPresenceByUserId({});
        setMessagesByConversation({});
        setLoadingMessagesByConversation({});
        setActiveConversationId(null);
        setDockOpen(false);
        setDockView('list');
        setForwardModalPost(null);
        setForwardModalHint(null);
        setDmLoadingPostRef(null);
      });
    }

    if (!token) {
      return;
    }

    if (
      isInitialHydration ||
      !prevToken ||
      isAccountSwitch ||
      prevToken !== token
    ) {
      void refreshConversations();
    }
  }, [
    mounted,
    token,
    currentUserId,
    refreshConversations,
    setActiveConversationId,
    updateConversations,
  ]);

  // Single app-wide SSE connection to /api/chat/stream?token=...
  // Stays alive in background tabs so incoming calls and call-ended events arrive
  // reliably while the user is working in another tab/window. Uses gentler backoff
  // if dropped while hidden, immediately recovers + resyncs on foreground/online,
  // and closes only on pagehide/beforeunload/unmount.
  useEffect(() => {
    if (
      !token ||
      typeof window === 'undefined' ||
      typeof EventSource === 'undefined'
    ) {
      return;
    }

    let disposed = false;
    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryAttempt = 0;
    let hasConnectedOnce = false;
    let lastResyncAt = 0;

    const clearReconnectTimer = () => {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const resyncState = (opts?: { force?: boolean }) => {
      const now = Date.now();
      if (!opts?.force && now - lastResyncAt < SSE_RESYNC_THROTTLE_MS) {
        return;
      }
      lastResyncAt = now;
      void refreshConversations();
      void fetchPresenceSnapshot();
      const activeId = activeConversationIdRef.current;
      if (activeId) {
        void loadMessages(activeId, { force: true });
      }
      callResyncListenersRef.current.forEach((listener) => {
        try {
          listener();
        } catch {
          // Isolate call resync listener errors from chat SSE stream
        }
      });
    };

    const handleConnected = (event: MessageEvent<string>) => {
      if (disposed) return;
      retryAttempt = 0;
      clearReconnectTimer();
      startTransition(() => {
        setIsConnected(true);
        try {
          const data = JSON.parse(event.data) as IChatStreamConnectedEvent;
          if (typeof data?.totalUnread === 'number') {
            setTotalUnread(data.totalUnread);
          }
        } catch {
          // Ignore malformed connected frame
        }
      });

      if (hasConnectedOnce || conversationsErrorRef.current) {
        resyncState();
      }
      hasConnectedOnce = true;
    };

    const handleResync = () => {
      if (disposed) return;
      resyncState({ force: true });
    };

    const handlePresenceEvent = (event: MessageEvent<string>) => {
      if (disposed) return;
      try {
        const raw = JSON.parse(event.data) as unknown;
        const status = normalizePresenceStatus(raw);
        if (!status) return;
        applyPresenceUpdates({ [status.userId]: status });
      } catch {
        // Ignore malformed presence_updated SSE frames
      }
    };

    const handleChatEvent = (event: MessageEvent<string>) => {
      if (disposed) return;
      try {
        const payload = JSON.parse(event.data) as IChatStreamEvent;
        if (!payload || !payload.kind) return;

        // Presence updates patch ONLY presenceByUserId & participant presence fields
        if (payload.kind === 'presence_updated') {
          const status = normalizePresenceStatus(payload);
          if (status) {
            applyPresenceUpdates({ [status.userId]: status });
          }
          return;
        }

        // Reaction updates patch ONLY message.reactions in place: never touch
        // totalUnread, conversation unreadCount/lastMessageAt, or auto-scroll counters.
        if (payload.kind === 'message_reaction_updated') {
          const convId = payload.conversationId;
          const msgId = payload.messageId;
          if (convId && msgId && Array.isArray(payload.reactions)) {
            const nextReactions = payload.reactions;
            setMessagesByConversation((prev) => {
              const list = prev[convId];
              if (!list || list.length === 0) return prev;
              let changed = false;
              const nextList = list.map((msg) => {
                if (msg.id !== msgId) return msg;
                changed = true;
                return { ...msg, reactions: nextReactions };
              });
              return changed ? { ...prev, [convId]: nextList } : prev;
            });
          }
          return;
        }

        if (typeof payload.totalUnread === 'number') {
          setTotalUnread(payload.totalUnread);
        }

        if (payload.conversation) {
          const updatedConv = payload.conversation as IChatConversation;
          updateConversations((prev) =>
            upsertConversations(prev, [updatedConv]),
          );
          syncLoadedMessagesNicknames([updatedConv]);
          seedPresenceFromConversations([updatedConv]);
        }

        switch (payload.kind) {
          case 'message_created': {
            const incomingMsg = payload.message;
            if (incomingMsg?.id && incomingMsg.conversationId) {
              globalSseMessageSeqRef.current += 1;
              convSseMessageSeqRef.current.set(
                incomingMsg.conversationId,
                (convSseMessageSeqRef.current.get(incomingMsg.conversationId) ||
                  0) + 1,
              );

              const matchedOptimisticId =
                claimOptimisticStickerForIncoming(
                  incomingMsg.conversationId,
                  incomingMsg,
                ) ||
                claimOptimisticTextForIncoming(
                  incomingMsg.conversationId,
                  incomingMsg,
                );

              setMessagesByConversation((prev) => ({
                ...prev,
                [incomingMsg.conversationId]: matchedOptimisticId
                  ? replaceOptimisticMessage(
                      prev[incomingMsg.conversationId] || [],
                      matchedOptimisticId,
                      incomingMsg,
                    )
                  : mergeMessagesDeduped(
                      prev[incomingMsg.conversationId] || [],
                      [incomingMsg],
                    ),
              }));

              if (!payload.conversation) {
                const exists = conversationsRef.current.some(
                  (c) => c.id === incomingMsg.conversationId,
                );
                if (!exists) {
                  void refreshConversations();
                } else {
                  const isOwn =
                    Boolean(currentUserIdRef.current) &&
                    incomingMsg.sender?.id === currentUserIdRef.current;
                  const firstAttachment = incomingMsg.attachments?.[0];
                  const attachmentCount = incomingMsg.attachments?.length || 0;
                  const preview =
                    incomingMsg.content?.trim() ||
                    (incomingMsg.sticker
                      ? tRef.current('chat.stickerPreviewWithLabel', {
                          label: getLocalizedStickerLabel(
                            incomingMsg.sticker,
                            activeLangRef.current,
                          ),
                        })
                      : incomingMsg.sharedPost
                        ? tRef.current('chat.sharedPostPreview', {
                            title: incomingMsg.sharedPost.title,
                          })
                        : attachmentCount > 0
                          ? firstAttachment?.fileName || ''
                          : '');
                  updateConversations((prev) =>
                    sortConversations(
                      prev.map((c) =>
                        c.id === incomingMsg.conversationId
                          ? {
                              ...c,
                              lastMessagePreview:
                                preview || c.lastMessagePreview,
                              lastMessageSenderId: incomingMsg.sender?.id,
                              lastMessageAt: incomingMsg.createdAt,
                              updatedAt: incomingMsg.createdAt,
                              unreadCount: isOwn
                                ? c.unreadCount
                                : (c.unreadCount || 0) + 1,
                            }
                          : c,
                      ),
                    ),
                  );
                }
              }
            }
            break;
          }
          case 'conversation_created':
          case 'conversation_updated': {
            if (!payload.conversation) {
              void refreshConversations();
            }
            break;
          }
          case 'conversation_read': {
            const convId = payload.conversationId;
            if (!convId) break;
            if (
              !payload.readerUserId ||
              (Boolean(currentUserIdRef.current) &&
                payload.readerUserId === currentUserIdRef.current)
            ) {
              updateConversations((prev) =>
                prev.map((c) =>
                  c.id === convId ? { ...c, unreadCount: 0 } : c,
                ),
              );
            } else if (!currentUserIdRef.current) {
              void refreshConversations();
            }
            break;
          }
          case 'call_started':
          case 'call_updated':
          case 'call_ended': {
            callEventListenersRef.current.forEach((listener) => {
              try {
                listener(payload);
              } catch {
                // Isolate call event listener errors from chat SSE stream
              }
            });
            break;
          }
          default:
            break;
        }
      } catch {
        // Ignore malformed SSE frames
      }
    };

    const closeCurrentStream = () => {
      if (es) {
        es.removeEventListener('connected', handleConnected as EventListener);
        es.removeEventListener('chat', handleChatEvent as EventListener);
        es.removeEventListener(
          'presence_updated',
          handlePresenceEvent as EventListener,
        );
        es.removeEventListener('resync', handleResync as EventListener);
        es.onerror = null;
        es.close();
        es = null;
      }
      startTransition(() => {
        setIsConnected(false);
      });
    };

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer !== null) return;
      const isHidden = document.hidden;
      const baseBackoffMs = isHidden
        ? SSE_INITIAL_BACKOFF_MS * 2
        : SSE_INITIAL_BACKOFF_MS;
      const maxBackoffMs = isHidden
        ? SSE_HIDDEN_MAX_BACKOFF_MS
        : SSE_MAX_BACKOFF_MS;
      const delayMs = Math.min(baseBackoffMs * 2 ** retryAttempt, maxBackoffMs);
      retryAttempt = Math.min(retryAttempt + 1, 6);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!disposed) {
          connect();
        }
      }, delayMs);
    };

    const handleError = () => {
      if (disposed) return;
      // Close and reconnect with exponential backoff so EventSource.CLOSED
      // (401/429/502/503) or dropped proxies never leave the stream permanently dead.
      closeCurrentStream();
      scheduleReconnect();
    };

    const connect = () => {
      if (disposed) return;
      clearReconnectTimer();
      closeCurrentStream();
      const activeToken = tokenRef.current || token;
      if (!activeToken) return;
      const sessionId = getPresenceSessionId();
      const presenceMode =
        document.visibilityState === 'visible' ? 'active' : 'background';
      const nextEs = new EventSource(
        getChatStreamUrl(activeToken, { sessionId, presence: presenceMode }),
      );
      es = nextEs;
      nextEs.addEventListener('connected', handleConnected as EventListener);
      nextEs.addEventListener('chat', handleChatEvent as EventListener);
      nextEs.addEventListener(
        'presence_updated',
        handlePresenceEvent as EventListener,
      );
      nextEs.addEventListener('resync', handleResync as EventListener);
      nextEs.onerror = handleError;
    };

    const recoverAndResync = () => {
      if (disposed) return;
      if (!es || es.readyState === EventSource.CLOSED) {
        retryAttempt = 0;
        clearReconnectTimer();
        connect();
      }
      resyncState();
    };

    const handleVisibilityChange = () => {
      if (disposed || document.hidden) return;
      recoverAndResync();
    };

    const handleOnline = () => {
      recoverAndResync();
    };

    const handlePageUnload = () => {
      clearReconnectTimer();
      closeCurrentStream();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!disposed && event.persisted) {
        recoverAndResync();
      }
    };

    connect();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('pagehide', handlePageUnload);
    window.addEventListener('beforeunload', handlePageUnload);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      disposed = true;
      clearReconnectTimer();
      closeCurrentStream();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pagehide', handlePageUnload);
      window.removeEventListener('beforeunload', handlePageUnload);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [
    token,
    refreshConversations,
    fetchPresenceSnapshot,
    loadMessages,
    updateConversations,
    syncLoadedMessagesNicknames,
    seedPresenceFromConversations,
    applyPresenceUpdates,
    claimOptimisticStickerForIncoming,
    claimOptimisticTextForIncoming,
    getPresenceSessionId,
  ]);

  // Foreground-only web presence heartbeat lifecycle (20s refresh when visible;
  // immediate keepalive active:false on tab hidden, pagehide, beforeunload, logout).
  useEffect(() => {
    if (
      !mounted ||
      !isAuthenticated ||
      typeof window === 'undefined' ||
      typeof document === 'undefined'
    ) {
      return;
    }

    let disposed = false;
    let reportedActive = false;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    const sessionId = getPresenceSessionId();

    const stopHeartbeatTimer = () => {
      if (heartbeatTimer !== null) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    };

    const sendActiveHeartbeat = async () => {
      if (disposed || document.visibilityState !== 'visible') return;
      if (!tokenRef.current) return;
      reportedActive = true;
      try {
        const res = await sendChatPresenceHeartbeatRequest({
          sessionId,
          client: 'web',
          active: true,
        });
        if (disposed) return;
        const status = normalizePresenceStatus(res);
        if (status) {
          applyPresenceUpdates({ [status.userId]: status });
        }
      } catch {
        // Ignore transient network errors; next heartbeat tick will retry
      }
    };

    const startHeartbeatTimer = () => {
      stopHeartbeatTimer();
      heartbeatTimer = setInterval(() => {
        if (!disposed && document.visibilityState === 'visible') {
          void sendActiveHeartbeat();
        }
      }, PRESENCE_HEARTBEAT_INTERVAL_MS);
    };

    const sendOfflineKeepalive = () => {
      if (!reportedActive) return;
      reportedActive = false;
      const offlineToken = tokenRef.current || lastAuthTokenRef.current;
      sendChatPresenceHeartbeatKeepalive(
        { sessionId, client: 'web', active: false },
        offlineToken,
      );
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'visible') {
        void sendActiveHeartbeat();
        startHeartbeatTimer();
      } else {
        stopHeartbeatTimer();
        sendOfflineKeepalive();
      }
    };

    const handlePageHide = () => {
      stopHeartbeatTimer();
      sendOfflineKeepalive();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (disposed) return;
      if (event.persisted && document.visibilityState === 'visible') {
        void sendActiveHeartbeat();
        startHeartbeatTimer();
      }
    };

    const handleOnline = () => {
      if (!disposed && document.visibilityState === 'visible') {
        void sendActiveHeartbeat();
      }
    };

    void fetchPresenceSnapshot();
    if (document.visibilityState === 'visible') {
      void sendActiveHeartbeat();
      startHeartbeatTimer();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('online', handleOnline);

    return () => {
      disposed = true;
      stopHeartbeatTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('online', handleOnline);
      sendOfflineKeepalive();
    };
  }, [
    mounted,
    isAuthenticated,
    currentUserId,
    getPresenceSessionId,
    applyPresenceUpdates,
    fetchPresenceSnapshot,
  ]);

  const sendMessage = useCallback(
    async (
      conversationId: string,
      content: string,
      sharedPostRef?: string,
      opts?: ISendChatReplyOptions,
    ): Promise<ISendChatMessageResponse | null> => {
      if (!tokenRef.current || !conversationId) return null;
      const trimmed = content.trim();
      if (!trimmed && !sharedPostRef) return null;

      const replyToMessageId =
        (opts?.replyToMessageId || opts?.replyTo?.id || '').trim() || undefined;
      const replyPreview = opts?.replyTo ?? null;

      if (sharedPostRef) {
        const res = await sendChatMessageRequest(conversationId, {
          ...(trimmed ? { content: trimmed } : {}),
          sharedPostRef,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        });

        if (res?.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [res.conversation]),
          );
        }
        if (res?.message) {
          const hydratedMsg: IChatMessage =
            !res.message.replyTo && replyPreview
              ? {
                  ...res.message,
                  replyTo: replyPreview,
                  replyToMessageId:
                    res.message.replyToMessageId ?? replyToMessageId ?? null,
                }
              : res.message;
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: mergeMessagesDeduped(
              prev[conversationId] || [],
              [hydratedMsg],
            ),
          }));
        }

        return res;
      }

      const epoch = sessionEpochRef.current;
      const nowMs = Date.now();
      const existingMsgs =
        messagesByConversationRef.current[conversationId] || [];
      const lastExisting = existingMsgs[existingMsgs.length - 1];
      const lastExistingMs = lastExisting
        ? new Date(lastExisting.createdAt).getTime()
        : 0;
      const optimisticTimestampMs = Math.max(
        nowMs,
        Number.isFinite(lastExistingMs) ? lastExistingMs + 1 : 0,
        lastOptimisticTimestampRef.current + 1,
      );
      lastOptimisticTimestampRef.current = optimisticTimestampMs;
      const optimisticCreatedAt = new Date(optimisticTimestampMs).toISOString();
      optimisticTextSeqRef.current += 1;
      const optimisticId = `${OPTIMISTIC_TEXT_ID_PREFIX}${nowMs}-${optimisticTextSeqRef.current}`;

      const existingConv =
        conversationsRef.current.find((c) => c.id === conversationId) || null;
      const prevConvSnapshot = existingConv;

      const selfMember = currentUserIdRef.current
        ? existingConv?.members?.find((m) => m.id === currentUserIdRef.current)
        : undefined;
      const reduxUser = store.getState().user;
      const optimisticSender: IChatUserDirectory = {
        id: currentUserIdRef.current,
        username: selfMember?.username || currentUsernameRef.current || '',
        fullName:
          selfMember?.fullName ||
          reduxUser?.fullName ||
          currentUsernameRef.current ||
          '',
        avatarUrl: selfMember?.avatarUrl || reduxUser?.avatarImageUrl || '',
        nickname: selfMember?.nickname ?? null,
      };

      const optimisticMessage: IChatMessage = {
        id: optimisticId,
        clientKey: optimisticId,
        conversationId,
        sender: optimisticSender,
        content: trimmed,
        messageType: 'text',
        attachments: [],
        reactions: [],
        ...(replyToMessageId ? { replyToMessageId } : {}),
        ...(replyPreview ? { replyTo: replyPreview } : {}),
        createdAt: optimisticCreatedAt,
      };

      pendingOptimisticTextsRef.current.set(optimisticId, {
        optimisticId,
        conversationId,
        content: trimmed,
        replyToMessageId: replyToMessageId ?? null,
        createdAtMs: nowMs,
      });

      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: [...(prev[conversationId] || []), optimisticMessage],
      }));

      if (existingConv) {
        updateConversations((prev) =>
          sortConversations(
            prev.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    lastMessagePreview: trimmed || c.lastMessagePreview,
                    lastMessageSenderId:
                      currentUserIdRef.current || c.lastMessageSenderId,
                    lastMessageAt: optimisticCreatedAt,
                    updatedAt: optimisticCreatedAt,
                  }
                : c,
            ),
          ),
        );
      }

      try {
        const res = await sendChatMessageRequest(conversationId, {
          content: trimmed,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        });

        pendingOptimisticTextsRef.current.delete(optimisticId);

        if (sessionEpochRef.current !== epoch) {
          return null;
        }

        if (res?.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [res.conversation]),
          );
        }
        if (res?.message) {
          if (res.message.id) {
            rememberReconciledTextMessageId(res.message.id);
          }
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: replaceOptimisticMessage(
              prev[conversationId] || [],
              optimisticId,
              res.message,
              { replyToMessageId: replyToMessageId ?? null, replyTo: replyPreview },
            ),
          }));
        } else {
          setMessagesByConversation((prev) => {
            const list = prev[conversationId];
            if (!list || !list.some((m) => m.id === optimisticId)) return prev;
            return {
              ...prev,
              [conversationId]: list.filter((m) => m.id !== optimisticId),
            };
          });
        }

        return res;
      } catch (error: unknown) {
        pendingOptimisticTextsRef.current.delete(optimisticId);

        if (sessionEpochRef.current === epoch) {
          setMessagesByConversation((prev) => {
            const list = prev[conversationId];
            if (!list || !list.some((m) => m.id === optimisticId)) return prev;
            return {
              ...prev,
              [conversationId]: list.filter((m) => m.id !== optimisticId),
            };
          });

          if (prevConvSnapshot) {
            updateConversations((prev) =>
              sortConversations(
                prev.map((c) =>
                  c.id === conversationId &&
                  c.lastMessageAt === optimisticCreatedAt
                    ? {
                        ...c,
                        lastMessagePreview: prevConvSnapshot.lastMessagePreview,
                        lastMessageSenderId:
                          prevConvSnapshot.lastMessageSenderId,
                        lastMessageAt: prevConvSnapshot.lastMessageAt,
                        updatedAt: prevConvSnapshot.updatedAt,
                      }
                    : c,
                ),
              ),
            );
          }
        }
        throw error;
      }
    },
    [rememberReconciledTextMessageId, updateConversations],
  );

  const sendStickerMessage = useCallback(
    async (
      conversationId: string,
      stickerOrPackId: IChatSticker | string,
      stickerId?: string,
      opts?: ISendChatReplyOptions,
    ): Promise<ISendChatMessageResponse | null> => {
      const resolvedSticker: IChatSticker | null =
        typeof stickerOrPackId === 'string'
          ? findStickerById(stickerOrPackId, stickerId || '')
          : stickerOrPackId;
      const packId = (
        typeof stickerOrPackId === 'string'
          ? stickerOrPackId
          : stickerOrPackId?.packId || ''
      ).trim();
      const normalizedStickerId = (
        typeof stickerOrPackId === 'string'
          ? stickerId || ''
          : stickerOrPackId?.id || ''
      ).trim();
      const replyToMessageId =
        (opts?.replyToMessageId || opts?.replyTo?.id || '').trim() || undefined;
      const replyPreview = opts?.replyTo ?? null;

      if (
        !tokenRef.current ||
        !conversationId ||
        !packId ||
        !normalizedStickerId
      ) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      recordRecentSticker(packId, normalizedStickerId);

      let optimisticId: string | null = null;
      let optimisticCreatedAt: string | null = null;
      let prevConvSnapshot: IChatConversation | null = null;

      if (resolvedSticker) {
        const nowMs = Date.now();
        const existingMsgs =
          messagesByConversationRef.current[conversationId] || [];
        const lastExisting = existingMsgs[existingMsgs.length - 1];
        const lastExistingMs = lastExisting
          ? new Date(lastExisting.createdAt).getTime()
          : 0;
        const optimisticTimestampMs = Math.max(
          nowMs,
          Number.isFinite(lastExistingMs) ? lastExistingMs + 1 : 0,
          lastOptimisticTimestampRef.current + 1,
        );
        lastOptimisticTimestampRef.current = optimisticTimestampMs;
        optimisticCreatedAt = new Date(optimisticTimestampMs).toISOString();
        optimisticStickerSeqRef.current += 1;
        optimisticId = `${OPTIMISTIC_STICKER_ID_PREFIX}${nowMs}-${optimisticStickerSeqRef.current}`;

        const existingConv =
          conversationsRef.current.find((c) => c.id === conversationId) || null;
        prevConvSnapshot = existingConv;

        const selfMember = currentUserIdRef.current
          ? existingConv?.members?.find(
              (m) => m.id === currentUserIdRef.current,
            )
          : undefined;
        const reduxUser = store.getState().user;
        const optimisticSender: IChatUserDirectory = {
          id: currentUserIdRef.current,
          username: selfMember?.username || currentUsernameRef.current || '',
          fullName:
            selfMember?.fullName ||
            reduxUser?.fullName ||
            currentUsernameRef.current ||
            '',
          avatarUrl: selfMember?.avatarUrl || reduxUser?.avatarImageUrl || '',
          nickname: selfMember?.nickname ?? null,
        };

        const optimisticMessage: IChatMessage = {
          id: optimisticId,
          clientKey: optimisticId,
          conversationId,
          sender: optimisticSender,
          content: '',
          messageType: 'sticker',
          sticker: resolvedSticker,
          attachments: [],
          reactions: [],
          ...(replyToMessageId ? { replyToMessageId } : {}),
          ...(replyPreview ? { replyTo: replyPreview } : {}),
          createdAt: optimisticCreatedAt,
        };

        pendingOptimisticStickersRef.current.set(optimisticId, {
          optimisticId,
          conversationId,
          packId,
          stickerId: normalizedStickerId,
          replyToMessageId: replyToMessageId ?? null,
          createdAtMs: nowMs,
        });

        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: [
            ...(prev[conversationId] || []),
            optimisticMessage,
          ],
        }));

        if (existingConv) {
          const preview = tRef.current('chat.stickerPreviewWithLabel', {
            label: getLocalizedStickerLabel(
              resolvedSticker,
              activeLangRef.current,
            ),
          });
          const nextCreatedAt = optimisticCreatedAt;
          updateConversations((prev) =>
            sortConversations(
              prev.map((c) =>
                c.id === conversationId
                  ? {
                      ...c,
                      lastMessagePreview: preview || c.lastMessagePreview,
                      lastMessageSenderId:
                        currentUserIdRef.current || c.lastMessageSenderId,
                      lastMessageAt: nextCreatedAt,
                      updatedAt: nextCreatedAt,
                    }
                  : c,
              ),
            ),
          );
        }
      }

      try {
        const res = await sendChatMessageRequest(conversationId, {
          stickerPackId: packId,
          stickerId: normalizedStickerId,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        });

        if (optimisticId) {
          pendingOptimisticStickersRef.current.delete(optimisticId);
        }

        if (sessionEpochRef.current !== epoch) {
          return null;
        }

        if (res?.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [res.conversation]),
          );
        }

        if (res?.message) {
          if (res.message.id) {
            rememberReconciledStickerMessageId(res.message.id);
          }
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: replaceOptimisticMessage(
              prev[conversationId] || [],
              optimisticId,
              res.message,
              {
                replyToMessageId: replyToMessageId ?? null,
                replyTo: replyPreview,
              },
            ),
          }));
        } else if (optimisticId) {
          const failedOptId = optimisticId;
          setMessagesByConversation((prev) => {
            const list = prev[conversationId];
            if (!list || !list.some((m) => m.id === failedOptId)) return prev;
            return {
              ...prev,
              [conversationId]: list.filter((m) => m.id !== failedOptId),
            };
          });
        }

        return res;
      } catch (error: unknown) {
        if (optimisticId) {
          pendingOptimisticStickersRef.current.delete(optimisticId);
        }

        if (sessionEpochRef.current === epoch) {
          if (optimisticId) {
            const failedOptId = optimisticId;
            setMessagesByConversation((prev) => {
              const list = prev[conversationId];
              if (!list || !list.some((m) => m.id === failedOptId)) {
                return prev;
              }
              return {
                ...prev,
                [conversationId]: list.filter((m) => m.id !== failedOptId),
              };
            });
          }

          if (prevConvSnapshot && optimisticCreatedAt) {
            const snap = prevConvSnapshot;
            const optTime = optimisticCreatedAt;
            updateConversations((prev) =>
              sortConversations(
                prev.map((c) =>
                  c.id === conversationId && c.lastMessageAt === optTime
                    ? {
                        ...c,
                        lastMessagePreview: snap.lastMessagePreview,
                        lastMessageSenderId: snap.lastMessageSenderId,
                        lastMessageAt: snap.lastMessageAt,
                        updatedAt: snap.updatedAt,
                      }
                    : c,
                ),
              ),
            );
          }

          const rateLimit = extractStickerRateLimit(error);
          if (rateLimit.isRateLimited) {
            const seconds = Math.max(
              1,
              Math.ceil(rateLimit.retryAfterMs / 1000),
            );
            showNotice(
              tRef.current('chat.stickerRateLimitedToast', { seconds }),
            );
          } else {
            const msg =
              isApiError(error) && error.message.trim()
                ? error.message.trim()
                : tRef.current('chat.stickerSendFailed');
            showNotice(msg);
          }
        }
        throw error;
      }
    },
    [rememberReconciledStickerMessageId, showNotice, updateConversations],
  );

  const sendAttachmentsMessage = useCallback(
    async (
      conversationId: string,
      files: File[],
      opts?: {
        content?: string;
        replyToMessageId?: string | null;
        replyTo?: IChatReplyPreview | null;
        onUploadProgress?: (percent: number) => void;
      },
    ): Promise<IUploadChatAttachmentsResponse | null> => {
      if (!tokenRef.current || !conversationId || files.length === 0) {
        return null;
      }

      const replyToMessageId =
        (opts?.replyToMessageId || opts?.replyTo?.id || '').trim() || undefined;
      const replyPreview = opts?.replyTo ?? null;

      const res = await uploadChatAttachmentsRequest(conversationId, files, {
        content: opts?.content,
        replyToMessageId,
        onUploadProgress: opts?.onUploadProgress,
      });

      if (res?.conversation) {
        updateConversations((prev) =>
          upsertConversations(prev, [res.conversation]),
        );
      }
      if (res?.message) {
        const withAttachments: IChatMessage =
          !res.message.attachments?.length && res.attachments?.length
            ? { ...res.message, attachments: res.attachments }
            : res.message;
        const mergedMessage: IChatMessage =
          !withAttachments.replyTo && replyPreview
            ? {
                ...withAttachments,
                replyTo: replyPreview,
                replyToMessageId:
                  withAttachments.replyToMessageId ?? replyToMessageId ?? null,
              }
            : withAttachments;
        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: mergeMessagesDeduped(prev[conversationId] || [], [
            mergedMessage,
          ]),
        }));
      }

      return res;
    },
    [updateConversations],
  );

  const toggleMessageReaction = useCallback(
    async (
      conversationId: string,
      messageId: string,
      emoji: string,
    ): Promise<IToggleChatReactionResponse | null> => {
      const trimmedEmoji = emoji.trim();
      if (
        !tokenRef.current ||
        !conversationId ||
        !messageId ||
        !trimmedEmoji ||
        isOptimisticChatMessageId(messageId)
      ) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      const reqSeq = (reactionReqSeqRef.current.get(messageId) || 0) + 1;
      reactionReqSeqRef.current.set(messageId, reqSeq);

      const currentList =
        messagesByConversationRef.current[conversationId] || [];
      const targetMsg = currentList.find((msg) => msg.id === messageId);
      const prevReactions = targetMsg?.reactions;
      const optimisticReactions = applyOptimisticReactionToggle(
        prevReactions,
        trimmedEmoji,
        currentUserIdRef.current,
      );

      setMessagesByConversation((prev) => {
        const list = prev[conversationId];
        if (!list || list.length === 0) return prev;
        let changed = false;
        const nextList = list.map((msg) => {
          if (msg.id !== messageId) return msg;
          changed = true;
          return { ...msg, reactions: optimisticReactions };
        });
        return changed ? { ...prev, [conversationId]: nextList } : prev;
      });

      try {
        const res = await toggleChatMessageReactionRequest(
          messageId,
          trimmedEmoji,
        );
        if (sessionEpochRef.current !== epoch) {
          return null;
        }
        if (
          reactionReqSeqRef.current.get(messageId) === reqSeq &&
          Array.isArray(res?.reactions)
        ) {
          const reconciledReactions = res.reactions;
          setMessagesByConversation((prev) => {
            const list = prev[conversationId];
            if (!list || list.length === 0) return prev;
            let changed = false;
            const nextList = list.map((msg) => {
              if (msg.id !== messageId) return msg;
              changed = true;
              return { ...msg, reactions: reconciledReactions };
            });
            return changed ? { ...prev, [conversationId]: nextList } : prev;
          });
        }
        return res;
      } catch (error: unknown) {
        if (
          sessionEpochRef.current === epoch &&
          reactionReqSeqRef.current.get(messageId) === reqSeq
        ) {
          setMessagesByConversation((prev) => {
            const list = prev[conversationId];
            if (!list || list.length === 0) return prev;
            let changed = false;
            const nextList = list.map((msg) => {
              if (msg.id !== messageId) return msg;
              changed = true;
              return { ...msg, reactions: prevReactions };
            });
            return changed ? { ...prev, [conversationId]: nextList } : prev;
          });
          const errMessage =
            isApiError(error) && error.message.trim()
              ? error.message.trim()
              : tRef.current('chat.reactionFailed');
          showNotice(errMessage);
        }
        return null;
      }
    },
    [showNotice],
  );

  const openDirectChat = useCallback(
    async (
      recipientUserId: string,
      opts?: { openInDock?: boolean },
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current) {
        redirectToLogin();
        return null;
      }
      if (!recipientUserId) return null;

      const res = await createDirectChatRequest({ recipientUserId });
      const conv = res?.conversation;
      if (!conv?.id) return null;

      updateConversations((prev) => upsertConversations(prev, [conv]));
      seedPresenceFromConversations([conv]);
      setActiveConversationId(conv.id);
      void loadMessages(conv.id);
      if (conv.unreadCount > 0) {
        void markRead(conv.id);
      }

      if (opts?.openInDock !== false && !isOnMessengerPage()) {
        setDockView('thread');
        setDockOpen(true);
      }

      return conv;
    },
    [
      redirectToLogin,
      updateConversations,
      seedPresenceFromConversations,
      setActiveConversationId,
      loadMessages,
      markRead,
      isOnMessengerPage,
    ],
  );

  const createGroup = useCallback(
    async (
      title: string,
      memberIds: string[],
      opts?: { openInDock?: boolean; select?: boolean },
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current) {
        redirectToLogin();
        return null;
      }
      const trimmedTitle = title.trim();
      if (!trimmedTitle) return null;

      const res = await createChatGroupRequest({
        title: trimmedTitle,
        memberIds,
      });
      const conv = res?.conversation;
      if (!conv?.id) return null;

      updateConversations((prev) => upsertConversations(prev, [conv]));
      seedPresenceFromConversations([conv]);

      if (opts?.select !== false) {
        setActiveConversationId(conv.id);
        void loadMessages(conv.id);
        if (opts?.openInDock !== false && !isOnMessengerPage()) {
          setDockView('thread');
          setDockOpen(true);
        }
      }

      return conv;
    },
    [
      redirectToLogin,
      updateConversations,
      seedPresenceFromConversations,
      setActiveConversationId,
      loadMessages,
      isOnMessengerPage,
    ],
  );

  const addGroupMembers = useCallback(
    async (
      conversationId: string,
      memberIds: string[],
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId || !memberIds.length) {
        return null;
      }

      const res = await addChatGroupMembersRequest(conversationId, memberIds);
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) => upsertConversations(prev, [conv]));
        syncLoadedMessagesNicknames([conv]);
        seedPresenceFromConversations([conv]);
      }
      return conv || null;
    },
    [
      seedPresenceFromConversations,
      syncLoadedMessagesNicknames,
      updateConversations,
    ],
  );

  const uploadGroupAvatar = useCallback(
    async (
      conversationId: string,
      file: File,
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId || !file) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      const res = await uploadGroupAvatarRequest(conversationId, file);
      if (sessionEpochRef.current !== epoch) {
        return null;
      }
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) => upsertConversations(prev, [conv]));
      }
      return conv || null;
    },
    [updateConversations],
  );

  const removeGroupAvatar = useCallback(
    async (conversationId: string): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      const res = await removeGroupAvatarRequest(conversationId);
      if (sessionEpochRef.current !== epoch) {
        return null;
      }
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) =>
          upsertConversations(prev, [
            { ...conv, avatarUrl: conv.avatarUrl ?? null },
          ]),
        );
      }
      return conv || null;
    },
    [updateConversations],
  );

  const updateMemberNickname = useCallback(
    async (
      conversationId: string,
      memberId: string,
      nickname: string | null,
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId || !memberId) {
        return null;
      }

      const trimmed = typeof nickname === 'string' ? nickname.trim() : '';
      const normalized =
        trimmed.length > 0 ? trimmed.slice(0, GROUP_NICKNAME_MAX_LENGTH) : null;

      const epoch = sessionEpochRef.current;
      const res = await updateGroupMemberNicknameRequest(
        conversationId,
        memberId,
        normalized,
      );
      if (sessionEpochRef.current !== epoch) {
        return null;
      }
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) => upsertConversations(prev, [conv]));
        syncLoadedMessagesNicknames([conv]);
        seedPresenceFromConversations([conv]);
      }
      return conv || null;
    },
    [
      seedPresenceFromConversations,
      syncLoadedMessagesNicknames,
      updateConversations,
    ],
  );

  const openDock = useCallback(
    (conversationId?: string) => {
      if (!tokenRef.current) {
        redirectToLogin();
        return;
      }
      if (isOnMessengerPage()) {
        if (conversationsErrorRef.current) {
          void refreshConversations();
        }
        if (conversationId) {
          setActiveConversationId(conversationId);
          void loadMessages(conversationId);
          void markRead(conversationId);
        }
        return;
      }

      setDockOpen(true);
      if (conversationId) {
        setActiveConversationId(conversationId);
        setDockView('thread');
        if (
          conversationsErrorRef.current ||
          conversationsRef.current.length === 0
        ) {
          void refreshConversations();
        }
        void loadMessages(conversationId);
        void markRead(conversationId);
      } else {
        setDockView('list');
        void refreshConversations();
      }
    },
    [
      redirectToLogin,
      isOnMessengerPage,
      setActiveConversationId,
      loadMessages,
      markRead,
      refreshConversations,
    ],
  );

  const closeDock = useCallback(() => {
    setDockOpen(false);
  }, []);

  const openForwardModal = useCallback(
    (post: IChatPostShareTarget, opts?: IForwardModalOptions) => {
      if (!tokenRef.current) {
        redirectToLogin();
        return;
      }
      setForwardModalPost(post);
      setForwardModalHint(
        opts?.hint ||
          (opts?.isOwnPost ? tRef.current('chat.ownPostHint') : null),
      );
      void refreshConversations();
    },
    [redirectToLogin, refreshConversations],
  );

  const closeForwardModal = useCallback(() => {
    setForwardModalPost(null);
    setForwardModalHint(null);
  }, []);

  const mergeForwardResult = useCallback(
    (res: IForwardPostResponse) => {
      const returnedConversations = Array.isArray(res?.conversations)
        ? res.conversations
        : [];
      const returnedMessages = Array.isArray(res?.messages) ? res.messages : [];

      if (returnedConversations.length) {
        updateConversations((prev) =>
          upsertConversations(prev, returnedConversations),
        );
      }

      if (returnedMessages.length) {
        setMessagesByConversation((prev) => {
          const next = { ...prev };
          for (const msg of returnedMessages) {
            if (!msg?.id || !msg.conversationId) continue;
            next[msg.conversationId] = mergeMessagesDeduped(
              next[msg.conversationId] || [],
              [msg],
            );
          }
          return next;
        });
      }

      const firstConv = returnedConversations[0];
      if (firstConv?.id) {
        setActiveConversationId(firstConv.id);
        void loadMessages(firstConv.id);
        if (firstConv.unreadCount > 0) {
          void markRead(firstConv.id);
        }
        if (!isOnMessengerPage()) {
          setDockView('thread');
          setDockOpen(true);
        }
      }
    },
    [
      updateConversations,
      setActiveConversationId,
      loadMessages,
      markRead,
      isOnMessengerPage,
    ],
  );

  const forwardPost = useCallback(
    async (
      payload: IForwardPostPayload,
    ): Promise<IForwardPostResponse | null> => {
      if (!tokenRef.current) {
        redirectToLogin();
        return null;
      }

      const res = await forwardPostToChatRequest(payload);
      mergeForwardResult(res);
      return res;
    },
    [redirectToLogin, mergeForwardResult],
  );

  const dmPostAuthor = useCallback(
    async (
      post: IChatPostShareTarget,
    ): Promise<IForwardPostResponse | null> => {
      if (!tokenRef.current) {
        redirectToLogin();
        return null;
      }

      const postRef = getPostShareRef(post);
      if (!postRef) {
        showNotice(tRef.current('chat.postRefMissing'));
        return null;
      }

      const authorId = getPostAuthorId(post);
      if (
        authorId &&
        currentUserIdRef.current &&
        authorId === currentUserIdRef.current
      ) {
        openForwardModal(post, { isOwnPost: true });
        return null;
      }

      setDmLoadingPostRef(postRef);
      try {
        const res = await forwardPostToChatRequest({
          postRef,
          dmAuthor: true,
        });
        mergeForwardResult(res);
        return res;
      } catch (error: unknown) {
        const errMessage = isApiError(error) ? error.message : '';
        const lower = errMessage.toLowerCase();
        if (
          lower.includes('chính mình') ||
          lower.includes('yourself') ||
          lower.includes('own post') ||
          lower.includes('tác giả')
        ) {
          openForwardModal(post, { isOwnPost: true });
        } else {
          showNotice(errMessage || tRef.current('chat.dmAuthorFailed'));
        }
        return null;
      } finally {
        setDmLoadingPostRef((prev) => (prev === postRef ? null : prev));
      }
    },
    [redirectToLogin, openForwardModal, mergeForwardResult, showNotice],
  );

  const activeConversation = useMemo(() => {
    if (!activeConversationId) return null;
    return (
      conversations.find((item) => item.id === activeConversationId) || null
    );
  }, [conversations, activeConversationId]);

  const actionsValue = useMemo<IChatActionsContextValue>(
    () => ({
      getConversations,
      setActiveConversationId,
      setDockView,
      showChatNotice: showNotice,
      clearChatNotice,
      refreshConversations,
      loadMessages,
      sendMessage,
      sendStickerMessage,
      sendAttachmentsMessage,
      toggleMessageReaction,
      markRead,
      openDirectChat,
      createGroup,
      addGroupMembers,
      uploadGroupAvatar,
      removeGroupAvatar,
      updateMemberNickname,
      openDock,
      closeDock,
      openForwardModal,
      closeForwardModal,
      forwardPost,
      dmPostAuthor,
      subscribeCallEvents,
      subscribeCallResync,
    }),
    [
      getConversations,
      setActiveConversationId,
      showNotice,
      clearChatNotice,
      refreshConversations,
      loadMessages,
      sendMessage,
      sendStickerMessage,
      sendAttachmentsMessage,
      toggleMessageReaction,
      markRead,
      openDirectChat,
      createGroup,
      addGroupMembers,
      uploadGroupAvatar,
      removeGroupAvatar,
      updateMemberNickname,
      openDock,
      closeDock,
      openForwardModal,
      closeForwardModal,
      forwardPost,
      dmPostAuthor,
      subscribeCallEvents,
      subscribeCallResync,
    ],
  );

  const metaValue = useMemo<IChatMetaContextValue>(
    () => ({
      mounted,
      isAuthenticated,
      currentUserId,
      sessionVersion,
      totalUnread,
      forwardModalPost,
    }),
    [
      mounted,
      isAuthenticated,
      currentUserId,
      sessionVersion,
      totalUnread,
      forwardModalPost,
    ],
  );

  const storeValue = useMemo<IChatStoreContextValue>(
    () => ({
      mounted,
      isAuthenticated,
      currentUserId,
      currentUsername,
      conversations,
      conversationsLoading,
      conversationsError,
      hasLoadedConversations,
      sessionVersion,
      totalUnread,
      isConnected,
      presenceByUserId,
      messagesByConversation,
      loadingMessagesByConversation,
      activeConversationId,
      activeConversation,
      dockOpen,
      dockView,
      forwardModalPost,
      forwardModalHint,
      dmLoadingPostRef,
      chatNotice,
    }),
    [
      mounted,
      isAuthenticated,
      currentUserId,
      currentUsername,
      conversations,
      conversationsLoading,
      conversationsError,
      hasLoadedConversations,
      sessionVersion,
      totalUnread,
      isConnected,
      presenceByUserId,
      messagesByConversation,
      loadingMessagesByConversation,
      activeConversationId,
      activeConversation,
      dockOpen,
      dockView,
      forwardModalPost,
      forwardModalHint,
      dmLoadingPostRef,
      chatNotice,
    ],
  );

  useEffect(() => {
    onActions(actionsValue);
  }, [actionsValue, onActions]);

  useEffect(() => {
    onMeta(metaValue);
  }, [metaValue, onMeta]);

  useEffect(() => {
    onStore(storeValue);
  }, [storeValue, onStore]);

  return null;
}
