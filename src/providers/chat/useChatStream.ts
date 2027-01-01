import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { startTransition, useEffect } from 'react';

import { getChatStreamUrl } from '@/requests/chat';

import {
  getIncomingMessagePreview,
  normalizePresenceStatus,
  patchMessageReactionsInMap,
  replaceOptimisticMessage,
} from './helpers';
import {
  mergeMessagesDeduped,
  sortConversations,
  upsertConversations,
} from './runtimeHelpers';
import {
  type ChatTranslateFn,
  type ILoadMessagesResult,
  SSE_HIDDEN_MAX_BACKOFF_MS,
  SSE_INITIAL_BACKOFF_MS,
  SSE_MAX_BACKOFF_MS,
  SSE_RESYNC_THROTTLE_MS,
} from './types';
import type { AnnounceIncomingMessage } from './useIncomingMessageAlerts';

import type {
  IChatConversation,
  IChatMessage,
  IChatPresenceStatus,
  IChatStreamConnectedEvent,
  IChatStreamEvent,
} from '@/types/model/chat';

interface UseChatStreamParams {
  token: string;
  tokenRef: MutableRefObject<string>;
  tRef: MutableRefObject<ChatTranslateFn>;
  activeLangRef: MutableRefObject<string>;
  currentUserIdRef: MutableRefObject<string>;
  conversationsRef: MutableRefObject<IChatConversation[]>;
  conversationsErrorRef: MutableRefObject<string | null>;
  activeConversationIdRef: MutableRefObject<string | null>;
  globalSseMessageSeqRef: MutableRefObject<number>;
  convSseMessageSeqRef: MutableRefObject<Map<string, number>>;
  callEventListenersRef: MutableRefObject<
    Set<(event: IChatStreamEvent) => void>
  >;
  callResyncListenersRef: MutableRefObject<Set<() => void>>;
  setIsConnected: Dispatch<SetStateAction<boolean>>;
  setTotalUnread: Dispatch<SetStateAction<number>>;
  setMessagesByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessage[]>>
  >;
  refreshConversations: () => Promise<void>;
  fetchPresenceSnapshot: () => Promise<void>;
  loadMessages: (
    conversationId: string,
    opts?: { force?: boolean },
  ) => Promise<ILoadMessagesResult>;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
  syncLoadedMessagesNicknames: (
    updatedConversations: IChatConversation[],
  ) => void;
  seedPresenceFromConversations: (list: IChatConversation[]) => void;
  applyPresenceUpdates: (updates: Record<string, IChatPresenceStatus>) => void;
  claimOptimisticStickerForIncoming: (
    conversationId: string,
    incomingMsg: IChatMessage,
    opts?: { requireRecentTimestamp?: boolean },
  ) => string | null;
  claimOptimisticTextForIncoming: (
    conversationId: string,
    incomingMsg: IChatMessage,
    opts?: { requireRecentTimestamp?: boolean },
  ) => string | null;
  getPresenceSessionId: () => string;
  announceIncomingMessageRef: MutableRefObject<AnnounceIncomingMessage>;
}

export function useChatStream({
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
  announceIncomingMessageRef,
}: UseChatStreamParams) {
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
            setMessagesByConversation((prev) =>
              patchMessageReactionsInMap(prev, convId, msgId, nextReactions),
            );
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

              if (!matchedOptimisticId) {
                announceIncomingMessageRef.current(
                  incomingMsg,
                  payload.conversation as IChatConversation | undefined,
                );
              }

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
                  const preview = getIncomingMessagePreview(
                    incomingMsg,
                    tRef.current,
                    activeLangRef.current,
                  );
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
    announceIncomingMessageRef,
  ]);
}
