'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';

import { isValidUuid } from '@/utils/auth';

import {
  type ChatDockView,
  type ChatRuntimeProps,
  type IChatActionsContextValue,
  type IChatMetaContextValue,
  type IChatStoreContextValue,
  type ILoadMessagesResult,
  CHAT_NOTICE_AUTO_DISMISS_MS,
} from './chat/types';
import { useChatConversationActions } from './chat/useChatConversationActions';
import { useChatConversationsAndRead } from './chat/useChatConversationsAndRead';
import { useChatMessageActions } from './chat/useChatMessageActions';
import { useChatOptimisticMessages } from './chat/useChatOptimisticMessages';
import {
  useChatPresenceHeartbeat,
  useChatPresenceState,
} from './chat/useChatPresence';
import { useChatSessionSync } from './chat/useChatSessionSync';
import { useChatStream } from './chat/useChatStream';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IChatPresenceStatus,
  IChatStreamEvent,
} from '@/types/model/chat';

export type {
  ChatDockView,
  ChatRuntimeProps,
  IChatActionsContextValue,
  IChatContextValue,
  IChatMetaContextValue,
  IChatStoreContextValue,
  ILoadMessagesResult,
  LoadMessagesStatus,
} from './chat/types';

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

  const {
    getPresenceSessionId,
    applyPresenceUpdates,
    seedPresenceFromConversations,
    fetchPresenceSnapshot,
  } = useChatPresenceState({
    tokenRef,
    sessionEpochRef,
    setPresenceByUserId,
    updateConversations,
  });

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

  const {
    optimisticStickerSeqRef,
    optimisticTextSeqRef,
    lastOptimisticTimestampRef,
    pendingOptimisticStickersRef,
    pendingOptimisticTextsRef,
    rememberReconciledStickerMessageId,
    rememberReconciledTextMessageId,
    claimOptimisticStickerForIncoming,
    claimOptimisticTextForIncoming,
    resetOptimisticTracking,
  } = useChatOptimisticMessages({
    currentUserIdRef,
    currentUsernameRef,
    messagesByConversationRef,
  });

  const showNotice = useCallback((message: string) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setChatNotice(message);
    noticeTimerRef.current = setTimeout(() => {
      setChatNotice(null);
      noticeTimerRef.current = null;
    }, CHAT_NOTICE_AUTO_DISMISS_MS);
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

  const {
    syncLoadedMessagesNicknames,
    refreshConversations,
    loadMessages,
    markRead,
  } = useChatConversationsAndRead({
    tRef,
    tokenRef,
    sessionEpochRef,
    refreshSeqRef,
    inFlightRefreshRef,
    conversationsRef,
    conversationsErrorRef,
    activeConversationIdRef,
    loadedConversationsRef,
    inFlightMessagesRef,
    markingReadRef,
    globalSseMessageSeqRef,
    convSseMessageSeqRef,
    pendingOptimisticStickersRef,
    pendingOptimisticTextsRef,
    setConversationsLoading,
    setConversationsError,
    setHasLoadedConversations,
    setTotalUnread,
    setMessagesByConversation,
    setLoadingMessagesByConversation,
    updateConversations,
    seedPresenceFromConversations,
    claimOptimisticStickerForIncoming,
    claimOptimisticTextForIncoming,
  });

  useChatSessionSync({
    mounted,
    token,
    currentUserId,
    prevTokenRef,
    prevUserIdRef,
    sessionEpochRef,
    inFlightRefreshRef,
    loadedConversationsRef,
    inFlightMessagesRef,
    markingReadRef,
    globalSseMessageSeqRef,
    convSseMessageSeqRef,
    reactionReqSeqRef,
    conversationsErrorRef,
    resetOptimisticTracking,
    setSessionVersion,
    updateConversations,
    setConversationsLoading,
    setConversationsError,
    setHasLoadedConversations,
    setTotalUnread,
    setIsConnected,
    setPresenceByUserId,
    setMessagesByConversation,
    setLoadingMessagesByConversation,
    setActiveConversationId,
    setDockOpen,
    setDockView,
    setForwardModalPost,
    setForwardModalHint,
    setDmLoadingPostRef,
    refreshConversations,
  });

  useChatStream({
    token,
    tokenRef,
    tRef,
    activeLangRef,
    currentUserIdRef,
    conversationsRef,
    conversationsErrorRef,
    activeConversationIdRef,
    globalSseMessageSeqRef,
    convSseMessageSeqRef,
    callEventListenersRef,
    callResyncListenersRef,
    setIsConnected,
    setTotalUnread,
    setMessagesByConversation,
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
  });

  useChatPresenceHeartbeat({
    mounted,
    isAuthenticated,
    currentUserId,
    tokenRef,
    lastAuthTokenRef,
    getPresenceSessionId,
    applyPresenceUpdates,
    fetchPresenceSnapshot,
  });

  const {
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
  } = useChatMessageActions({
    tRef,
    activeLangRef,
    tokenRef,
    sessionEpochRef,
    currentUserIdRef,
    currentUsernameRef,
    conversationsRef,
    messagesByConversationRef,
    reactionReqSeqRef,
    optimisticStickerSeqRef,
    optimisticTextSeqRef,
    lastOptimisticTimestampRef,
    pendingOptimisticStickersRef,
    pendingOptimisticTextsRef,
    setMessagesByConversation,
    updateConversations,
    rememberReconciledTextMessageId,
    rememberReconciledStickerMessageId,
    showNotice,
  });

  const {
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
  } = useChatConversationActions({
    tRef,
    tokenRef,
    sessionEpochRef,
    currentUserIdRef,
    conversationsRef,
    conversationsErrorRef,
    setMessagesByConversation,
    setDockOpen,
    setDockView,
    setForwardModalPost,
    setForwardModalHint,
    setDmLoadingPostRef,
    setActiveConversationId,
    updateConversations,
    seedPresenceFromConversations,
    syncLoadedMessagesNicknames,
    refreshConversations,
    loadMessages,
    markRead,
    isOnMessengerPage,
    redirectToLogin,
    showNotice,
  });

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
