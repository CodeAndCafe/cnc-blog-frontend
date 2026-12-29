import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { startTransition, useEffect } from 'react';

import { runChatSessionCleanups } from './chatExternalStore';
import type {
  ChatDockView,
  IChatMessagePagination,
  ILoadMessagesResult,
} from './types';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IChatPresenceStatus,
} from '@/types/model/chat';

interface UseChatSessionSyncParams {
  mounted: boolean;
  token: string;
  currentUserId: string;
  prevTokenRef: MutableRefObject<string | null>;
  prevUserIdRef: MutableRefObject<string>;
  sessionEpochRef: MutableRefObject<number>;
  inFlightRefreshRef: MutableRefObject<Promise<void> | null>;
  loadedConversationsRef: MutableRefObject<Set<string>>;
  inFlightMessagesRef: MutableRefObject<
    Map<string, Promise<ILoadMessagesResult>>
  >;
  inFlightOlderRef: MutableRefObject<Map<string, Promise<number>>>;
  markingReadRef: MutableRefObject<Set<string>>;
  globalSseMessageSeqRef: MutableRefObject<number>;
  convSseMessageSeqRef: MutableRefObject<Map<string, number>>;
  reactionReqSeqRef: MutableRefObject<Map<string, number>>;
  conversationsErrorRef: MutableRefObject<string | null>;
  resetOptimisticTracking: () => void;
  setSessionVersion: Dispatch<SetStateAction<number>>;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
  setConversationsLoading: Dispatch<SetStateAction<boolean>>;
  setConversationsError: Dispatch<SetStateAction<string | null>>;
  setHasLoadedConversations: Dispatch<SetStateAction<boolean>>;
  setTotalUnread: Dispatch<SetStateAction<number>>;
  setIsConnected: Dispatch<SetStateAction<boolean>>;
  setPresenceByUserId: Dispatch<
    SetStateAction<Record<string, IChatPresenceStatus>>
  >;
  setMessagesByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessage[]>>
  >;
  setLoadingMessagesByConversation: Dispatch<
    SetStateAction<Record<string, boolean>>
  >;
  setMessagePaginationByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessagePagination>>
  >;
  setActiveConversationId: (conversationId: string | null) => void;
  setDockOpen: Dispatch<SetStateAction<boolean>>;
  setDockView: Dispatch<SetStateAction<ChatDockView>>;
  setForwardModalPost: Dispatch<SetStateAction<IChatPostShareTarget | null>>;
  setForwardModalHint: Dispatch<SetStateAction<string | null>>;
  setDmLoadingPostRef: Dispatch<SetStateAction<string | null>>;
  refreshConversations: () => Promise<void>;
}

export function useChatSessionSync({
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
  setMessagePaginationByConversation,
  setActiveConversationId,
  setDockOpen,
  setDockView,
  setForwardModalPost,
  setForwardModalHint,
  setDmLoadingPostRef,
  refreshConversations,
}: UseChatSessionSyncParams) {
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
      inFlightOlderRef.current.clear();
      markingReadRef.current.clear();
      globalSseMessageSeqRef.current = 0;
      convSseMessageSeqRef.current.clear();
      reactionReqSeqRef.current.clear();
      resetOptimisticTracking();
      runChatSessionCleanups();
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
        setMessagePaginationByConversation({});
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
    setMessagePaginationByConversation,
    setActiveConversationId,
    setDockOpen,
    setDockView,
    setForwardModalPost,
    setForwardModalHint,
    setDmLoadingPostRef,
    refreshConversations,
  ]);
}
