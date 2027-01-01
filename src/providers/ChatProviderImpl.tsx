'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import React, {
  lazy,
  type SetStateAction,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import type {
  ChatInteractiveActionHandlers,
  ChatOptimisticClaimers,
} from './chat/ChatInteractiveActionsRuntime';
import {
  CHAT_NOTICE_AUTO_DISMISS_MS,
  type ChatRuntimeProps,
  type IChatActionsContextValue,
  type IChatMessagePagination,
  type ILoadMessagesResult,
} from './chat/types';
import { useChatConversationsAndRead } from './chat/useChatConversationsAndRead';
import {
  useChatPresenceHeartbeat,
  useChatPresenceState,
} from './chat/useChatPresence';
import { useChatSessionSync } from './chat/useChatSessionSync';
import { useChatSnapshot } from './chat/useChatSnapshot';
import { useChatStream } from './chat/useChatStream';
import { useIncomingMessageAlerts } from './chat/useIncomingMessageAlerts';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IChatStreamEvent,
  IForwardModalOptions,
} from '@/types/model/chat';

export type {
  ChatDockView,
  ChatRuntimeProps,
  IChatActionsContextValue,
  IChatContextValue,
  IChatMessagePagination,
  IChatMetaContextValue,
  IChatStoreContextValue,
  ILoadMessagesResult,
  LoadMessagesStatus,
} from './chat/types';

const LazyChatInteractiveActions = lazy(
  () => import('./chat/ChatInteractiveActionsRuntime'),
);

export default function ChatRuntime({ store }: ChatRuntimeProps) {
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

  const viewer = useAuthViewer();
  const mounted = viewer.mounted;
  const token = mounted ? viewer.token : '';
  const currentUserId = mounted ? viewer.userId || '' : '';
  const currentUsername = mounted ? viewer.username || '' : '';
  const isAuthenticated = Boolean(token);

  const initialConvSnap = store.getConversationsSnapshot();
  const initialMsgSnap = store.getMessagesSnapshot();

  const loadedConversationsRef = useRef<Set<string>>(new Set());
  const inFlightMessagesRef = useRef<Map<string, Promise<ILoadMessagesResult>>>(
    new Map(),
  );
  const inFlightOlderRef = useRef<Map<string, Promise<number>>>(new Map());
  const messagePaginationByConversationRef = useRef<
    Record<string, IChatMessagePagination>
  >(initialMsgSnap.messagePaginationByConversation);
  const markingReadRef = useRef<Set<string>>(new Set());
  const conversationsRef = useRef<IChatConversation[]>(
    initialConvSnap.conversations,
  );
  const messagesByConversationRef = useRef<Record<string, IChatMessage[]>>(
    initialMsgSnap.messagesByConversation,
  );
  const reactionReqSeqRef = useRef<Map<string, number>>(new Map());
  const conversationsErrorRef = useRef<string | null>(
    initialConvSnap.conversationsError,
  );
  const activeConversationIdRef = useRef<string | null>(
    initialConvSnap.activeConversationId,
  );
  const prevTokenRef = useRef<string | null>(null);
  const prevUserIdRef = useRef<string>('');
  const sessionEpochRef = useRef<number>(0);
  const refreshSeqRef = useRef<number>(0);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const globalSseMessageSeqRef = useRef<number>(0);
  const convSseMessageSeqRef = useRef<Map<string, number>>(new Map());
  const currentUserIdRef = useRef<string>(currentUserId);
  const currentUsernameRef = useRef<string>(currentUsername);
  const tokenRef = useRef<string>(token);
  const lastAuthTokenRef = useRef<string>(token);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callEventListenersRef = useRef<Set<(event: IChatStreamEvent) => void>>(
    new Set(),
  );
  const callResyncListenersRef = useRef<Set<() => void>>(new Set());

  const interactiveHandlersRef = useRef<ChatInteractiveActionHandlers | null>(
    null,
  );
  const pendingInteractiveResolversRef = useRef<
    Array<(handlers: ChatInteractiveActionHandlers) => void>
  >([]);
  const [interactiveRequested, setInteractiveRequested] = useState(false);

  const subscribeDock = useCallback(
    (onChange: () => void) => store.subscribe('dock', onChange),
    [store],
  );
  const dockOpen = useSyncExternalStore(
    subscribeDock,
    () => store.getDockSnapshot().dockOpen,
    () => false,
  );
  const subscribeMeta = useCallback(
    (onChange: () => void) => store.subscribe('meta', onChange),
    [store],
  );
  const hasForwardModal = useSyncExternalStore(
    subscribeMeta,
    () => Boolean(store.getMetaSnapshot().forwardModalPost),
    () => false,
  );

  tokenRef.current = token;
  if (token) {
    lastAuthTokenRef.current = token;
  }
  currentUserIdRef.current = currentUserId;
  currentUsernameRef.current = currentUsername;

  const handleInteractiveHandlersReady = useCallback(
    (handlers: ChatInteractiveActionHandlers) => {
      interactiveHandlersRef.current = handlers;
      if (pendingInteractiveResolversRef.current.length > 0) {
        const resolvers = pendingInteractiveResolversRef.current;
        pendingInteractiveResolversRef.current = [];
        for (const resolve of resolvers) {
          resolve(handlers);
        }
      }
    },
    [],
  );

  const waitForInteractiveHandlers =
    useCallback((): Promise<ChatInteractiveActionHandlers | null> => {
      if (interactiveHandlersRef.current) {
        return Promise.resolve(interactiveHandlersRef.current);
      }
      setInteractiveRequested(true);
      return new Promise((resolve) => {
        const timer = setTimeout(
          () => resolve(interactiveHandlersRef.current),
          5000,
        );
        pendingInteractiveResolversRef.current.push((handlers) => {
          clearTimeout(timer);
          resolve(handlers);
        });
      });
    }, []);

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

  const getConversations = useCallback(() => conversationsRef.current, []);

  const setActiveConversationId = useCallback(
    (conversationId: string | null) => {
      activeConversationIdRef.current = conversationId;
      store.setActiveConversationId(conversationId);
    },
    [store],
  );

  const updateConversations = useCallback(
    (updater: (prev: IChatConversation[]) => IChatConversation[]) => {
      const next = updater(conversationsRef.current);
      conversationsRef.current = next;
      store.setConversations(next);
      return next;
    },
    [store],
  );

  const setMessagesByConversation = useCallback(
    (action: SetStateAction<Record<string, IChatMessage[]>>) => {
      store.setMessagesByConversation((prev) => {
        const next = typeof action === 'function' ? action(prev) : action;
        messagesByConversationRef.current = next;
        return next;
      });
    },
    [store],
  );

  const setMessagePaginationByConversation = useCallback(
    (action: SetStateAction<Record<string, IChatMessagePagination>>) => {
      store.setMessagePaginationByConversation((prev) => {
        const next = typeof action === 'function' ? action(prev) : action;
        messagePaginationByConversationRef.current = next;
        return next;
      });
    },
    [store],
  );

  const {
    getPresenceSessionId,
    applyPresenceUpdates,
    seedPresenceFromConversations,
    fetchPresenceSnapshot,
  } = useChatPresenceState({
    tokenRef,
    sessionEpochRef,
    setPresenceByUserId: store.setPresenceByUserId,
  });

  const optimisticClaimersRef = useRef<ChatOptimisticClaimers | null>(null);

  const claimOptimisticStickerForIncoming = useCallback(
    (
      conversationId: string,
      incomingMsg: IChatMessage,
      opts?: { requireRecentTimestamp?: boolean },
    ): string | null =>
      optimisticClaimersRef.current?.claimSticker(
        conversationId,
        incomingMsg,
        opts,
      ) ?? null,
    [],
  );

  const claimOptimisticTextForIncoming = useCallback(
    (
      conversationId: string,
      incomingMsg: IChatMessage,
      opts?: { requireRecentTimestamp?: boolean },
    ): string | null =>
      optimisticClaimersRef.current?.claimText(
        conversationId,
        incomingMsg,
        opts,
      ) ?? null,
    [],
  );

  const resetOptimisticTracking = useCallback(() => {
    optimisticClaimersRef.current?.reset();
  }, []);

  const showNotice = useCallback(
    (message: string) => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      store.setChatNotice(message);
      noticeTimerRef.current = setTimeout(() => {
        store.setChatNotice(null);
        noticeTimerRef.current = null;
      }, CHAT_NOTICE_AUTO_DISMISS_MS);
    },
    [store],
  );

  const clearChatNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    store.setChatNotice(null);
  }, [store]);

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
    setConversationsLoading: store.setConversationsLoading,
    setConversationsError: store.setConversationsError,
    setHasLoadedConversations: store.setHasLoadedConversations,
    setTotalUnread: store.setTotalUnread,
    setMessagesByConversation,
    setLoadingMessagesByConversation: store.setLoadingMessagesByConversation,
    setMessagePaginationByConversation,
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
    inFlightOlderRef,
    markingReadRef,
    globalSseMessageSeqRef,
    convSseMessageSeqRef,
    reactionReqSeqRef,
    conversationsErrorRef,
    resetOptimisticTracking,
    setSessionVersion: store.setSessionVersion,
    updateConversations,
    setConversationsLoading: store.setConversationsLoading,
    setConversationsError: store.setConversationsError,
    setHasLoadedConversations: store.setHasLoadedConversations,
    setTotalUnread: store.setTotalUnread,
    setIsConnected: store.setIsConnected,
    setPresenceByUserId: store.setPresenceByUserId,
    setMessagesByConversation,
    setLoadingMessagesByConversation: store.setLoadingMessagesByConversation,
    setMessagePaginationByConversation,
    setActiveConversationId,
    setDockOpen: store.setDockOpen,
    setDockView: store.setDockView,
    setForwardModalPost: store.setForwardModalPost,
    setForwardModalHint: store.setForwardModalHint,
    setDmLoadingPostRef: store.setDmLoadingPostRef,
    refreshConversations,
  });

  const isMessengerNow =
    pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/'));

  useChatSnapshot({
    store,
    token,
    currentUserId,
    chatVisible: isMessengerNow || dockOpen,
    tokenRef,
    sessionEpochRef,
    conversationsRef,
    messagesByConversationRef,
    loadedConversationsRef,
    activeConversationIdRef,
    updateConversations,
    setMessagesByConversation,
    loadMessages,
  });

  const openConversationRef = useRef<(conversationId: string) => void>(
    () => {},
  );
  const announceIncomingMessage = useIncomingMessageAlerts({
    tRef,
    activeLangRef,
    currentUserIdRef,
    conversationsRef,
    openConversationRef,
  });
  const announceIncomingMessageRef = useRef(announceIncomingMessage);
  announceIncomingMessageRef.current = announceIncomingMessage;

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
    setIsConnected: store.setIsConnected,
    setTotalUnread: store.setTotalUnread,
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
    announceIncomingMessageRef,
  });

  useChatPresenceHeartbeat({
    mounted,
    isAuthenticated,
    currentUserId,
    shouldFetchInitialSnapshot: isMessengerNow,
    tokenRef,
    lastAuthTokenRef,
    getPresenceSessionId,
    applyPresenceUpdates,
    fetchPresenceSnapshot,
  });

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

      store.setDockOpen(true);
      if (conversationId) {
        setActiveConversationId(conversationId);
        store.setDockView('thread');
        if (
          conversationsErrorRef.current ||
          conversationsRef.current.length === 0
        ) {
          void refreshConversations();
        }
        void loadMessages(conversationId);
        void markRead(conversationId);
      } else {
        store.setDockView('list');
        void refreshConversations();
      }
    },
    [
      isOnMessengerPage,
      loadMessages,
      markRead,
      redirectToLogin,
      refreshConversations,
      setActiveConversationId,
      store,
    ],
  );

  openConversationRef.current = (conversationId) => {
    if (isOnMessengerPage()) {
      void navigateRef.current({
        to: '/messenger',
        search: { c: conversationId },
      });
      return;
    }
    openDock(conversationId);
  };

  const closeDock = useCallback(() => {
    store.setDockOpen(false);
  }, [store]);

  const openForwardModal = useCallback(
    (post: IChatPostShareTarget, opts?: IForwardModalOptions) => {
      if (!tokenRef.current) {
        redirectToLogin();
        return;
      }
      store.batch(() => {
        store.setForwardModalPost(post);
        store.setForwardModalHint(
          opts?.hint ||
            (opts?.isOwnPost ? tRef.current('chat.ownPostHint') : null),
        );
      });
      void refreshConversations();
    },
    [redirectToLogin, refreshConversations, store],
  );

  const closeForwardModal = useCallback(() => {
    store.batch(() => {
      store.setForwardModalPost(null);
      store.setForwardModalHint(null);
    });
  }, [store]);

  const actionsValue = useMemo<IChatActionsContextValue>(
    () => ({
      getConversations,
      setActiveConversationId,
      setDockView: store.setDockView,
      showChatNotice: showNotice,
      clearChatNotice,
      refreshConversations,
      loadMessages,
      loadOlderMessages: async (conversationId) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.loadOlderMessages(conversationId) : 0;
      },
      loadMessagesAround: async (conversationId, messageId) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.loadMessagesAround(conversationId, messageId) : false;
      },
      markRead,
      openDock,
      closeDock,
      openForwardModal,
      closeForwardModal,
      subscribeCallEvents,
      subscribeCallResync,
      retryFailedMessage: async (conversationId, optimisticId) => {
        const h = await waitForInteractiveHandlers();
        await h?.retryFailedMessage(conversationId, optimisticId);
      },
      dismissFailedMessage: (conversationId, optimisticId) => {
        if (interactiveHandlersRef.current) {
          interactiveHandlersRef.current.dismissFailedMessage(
            conversationId,
            optimisticId,
          );
          return;
        }
        void waitForInteractiveHandlers().then((h) => {
          h?.dismissFailedMessage(conversationId, optimisticId);
        });
      },
      sendMessage: async (conversationId, content, sharedPostRef, opts) => {
        const h = await waitForInteractiveHandlers();
        return h
          ? h.sendMessage(conversationId, content, sharedPostRef, opts)
          : null;
      },
      sendStickerMessage: async (
        conversationId,
        stickerOrPackId,
        stickerId,
        opts,
      ) => {
        const h = await waitForInteractiveHandlers();
        return h
          ? h.sendStickerMessage(
              conversationId,
              stickerOrPackId,
              stickerId,
              opts,
            )
          : null;
      },
      sendAttachmentsMessage: async (conversationId, files, opts) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.sendAttachmentsMessage(conversationId, files, opts) : null;
      },
      toggleMessageReaction: async (conversationId, messageId, emoji) => {
        const h = await waitForInteractiveHandlers();
        return h
          ? h.toggleMessageReaction(conversationId, messageId, emoji)
          : null;
      },
      openDirectChat: async (recipientUserId, opts) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.openDirectChat(recipientUserId, opts) : null;
      },
      createGroup: async (title, memberIds, opts) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.createGroup(title, memberIds, opts) : null;
      },
      addGroupMembers: async (conversationId, memberIds) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.addGroupMembers(conversationId, memberIds) : null;
      },
      uploadGroupAvatar: async (conversationId, file) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.uploadGroupAvatar(conversationId, file) : null;
      },
      removeGroupAvatar: async (conversationId) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.removeGroupAvatar(conversationId) : null;
      },
      updateMemberNickname: async (conversationId, memberId, nickname) => {
        const h = await waitForInteractiveHandlers();
        return h
          ? h.updateMemberNickname(conversationId, memberId, nickname)
          : null;
      },
      forwardPost: async (payload) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.forwardPost(payload) : null;
      },
      dmPostAuthor: async (post) => {
        const h = await waitForInteractiveHandlers();
        return h ? h.dmPostAuthor(post) : null;
      },
    }),
    [
      getConversations,
      setActiveConversationId,
      store.setDockView,
      showNotice,
      clearChatNotice,
      refreshConversations,
      loadMessages,
      markRead,
      openDock,
      closeDock,
      openForwardModal,
      closeForwardModal,
      subscribeCallEvents,
      subscribeCallResync,
      waitForInteractiveHandlers,
    ],
  );

  useEffect(() => {
    store.setActions(actionsValue);
  }, [store, actionsValue]);

  const shouldMountInteractive =
    isMessengerNow || dockOpen || hasForwardModal || interactiveRequested;

  if (!shouldMountInteractive) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyChatInteractiveActions
        tRef={tRef}
        activeLangRef={activeLangRef}
        tokenRef={tokenRef}
        sessionEpochRef={sessionEpochRef}
        currentUserIdRef={currentUserIdRef}
        currentUsernameRef={currentUsernameRef}
        conversationsRef={conversationsRef}
        conversationsErrorRef={conversationsErrorRef}
        messagesByConversationRef={messagesByConversationRef}
        reactionReqSeqRef={reactionReqSeqRef}
        messagePaginationByConversationRef={messagePaginationByConversationRef}
        inFlightOlderRef={inFlightOlderRef}
        optimisticClaimersRef={optimisticClaimersRef}
        setMessagesByConversation={setMessagesByConversation}
        setMessagePaginationByConversation={setMessagePaginationByConversation}
        setDockOpen={store.setDockOpen}
        setDockView={store.setDockView}
        setForwardModalPost={store.setForwardModalPost}
        setForwardModalHint={store.setForwardModalHint}
        setDmLoadingPostRef={store.setDmLoadingPostRef}
        setActiveConversationId={setActiveConversationId}
        updateConversations={updateConversations}
        seedPresenceFromConversations={seedPresenceFromConversations}
        syncLoadedMessagesNicknames={syncLoadedMessagesNicknames}
        refreshConversations={refreshConversations}
        loadMessages={loadMessages}
        markRead={markRead}
        isOnMessengerPage={isOnMessengerPage}
        redirectToLogin={redirectToLogin}
        showNotice={showNotice}
        onHandlersReady={handleInteractiveHandlersReady}
      />
    </Suspense>
  );
}
