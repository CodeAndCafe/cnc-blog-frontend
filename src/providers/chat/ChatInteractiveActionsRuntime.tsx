'use client';

import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { useCallback, useEffect, useMemo } from 'react';

import { getChatMessagesRequest } from '@/requests/chat';

import {
  mergeMessagesDeduped,
  syncConversationMessagesNicknames,
} from './runtimeHelpers';
import type {
  ChatDockView,
  ChatTranslateFn,
  IChatActionsContextValue,
  IChatMessagePagination,
  ILoadMessagesResult,
} from './types';
import { useChatConversationActions } from './useChatConversationActions';
import { useChatMessageActions } from './useChatMessageActions';
import { useChatOptimisticMessages } from './useChatOptimisticMessages';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
} from '@/types/model/chat';

export interface ChatOptimisticClaimers {
  claimSticker: (
    conversationId: string,
    incomingMsg: IChatMessage,
    opts?: { requireRecentTimestamp?: boolean },
  ) => string | null;
  claimText: (
    conversationId: string,
    incomingMsg: IChatMessage,
    opts?: { requireRecentTimestamp?: boolean },
  ) => string | null;
  reset: () => void;
}

export type ChatInteractiveActionHandlers = Pick<
  IChatActionsContextValue,
  | 'loadOlderMessages'
  | 'loadMessagesAround'
  | 'sendMessage'
  | 'sendStickerMessage'
  | 'sendAttachmentsMessage'
  | 'toggleMessageReaction'
  | 'retryFailedMessage'
  | 'dismissFailedMessage'
  | 'openDirectChat'
  | 'createGroup'
  | 'addGroupMembers'
  | 'uploadGroupAvatar'
  | 'removeGroupAvatar'
  | 'updateMemberNickname'
  | 'forwardPost'
  | 'dmPostAuthor'
>;

export interface ChatInteractiveActionsRuntimeProps {
  tRef: MutableRefObject<ChatTranslateFn>;
  activeLangRef: MutableRefObject<string>;
  tokenRef: MutableRefObject<string>;
  sessionEpochRef: MutableRefObject<number>;
  currentUserIdRef: MutableRefObject<string>;
  currentUsernameRef: MutableRefObject<string>;
  conversationsRef: MutableRefObject<IChatConversation[]>;
  conversationsErrorRef: MutableRefObject<string | null>;
  messagesByConversationRef: MutableRefObject<Record<string, IChatMessage[]>>;
  reactionReqSeqRef: MutableRefObject<Map<string, number>>;
  messagePaginationByConversationRef: MutableRefObject<
    Record<string, IChatMessagePagination>
  >;
  inFlightOlderRef: MutableRefObject<Map<string, Promise<number>>>;
  optimisticClaimersRef: MutableRefObject<ChatOptimisticClaimers | null>;
  setMessagesByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessage[]>>
  >;
  setMessagePaginationByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessagePagination>>
  >;
  setDockOpen: Dispatch<SetStateAction<boolean>>;
  setDockView: Dispatch<SetStateAction<ChatDockView>>;
  setForwardModalPost: Dispatch<SetStateAction<IChatPostShareTarget | null>>;
  setForwardModalHint: Dispatch<SetStateAction<string | null>>;
  setDmLoadingPostRef: Dispatch<SetStateAction<string | null>>;
  setActiveConversationId: (conversationId: string | null) => void;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
  seedPresenceFromConversations: (list: IChatConversation[]) => void;
  syncLoadedMessagesNicknames: (
    updatedConversations: IChatConversation[],
  ) => void;
  refreshConversations: () => Promise<void>;
  loadMessages: (
    conversationId: string,
    opts?: { force?: boolean },
  ) => Promise<ILoadMessagesResult>;
  markRead: (conversationId: string) => Promise<void>;
  isOnMessengerPage: () => boolean;
  redirectToLogin: () => void;
  showNotice: (message: string) => void;
  onHandlersReady: (handlers: ChatInteractiveActionHandlers) => void;
}

export default function ChatInteractiveActionsRuntime({
  tRef,
  activeLangRef,
  tokenRef,
  sessionEpochRef,
  currentUserIdRef,
  currentUsernameRef,
  conversationsRef,
  conversationsErrorRef,
  messagesByConversationRef,
  reactionReqSeqRef,
  messagePaginationByConversationRef,
  inFlightOlderRef,
  optimisticClaimersRef,
  setMessagesByConversation,
  setMessagePaginationByConversation,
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
  onHandlersReady,
}: ChatInteractiveActionsRuntimeProps) {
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

  optimisticClaimersRef.current = {
    claimSticker: claimOptimisticStickerForIncoming,
    claimText: claimOptimisticTextForIncoming,
    reset: resetOptimisticTracking,
  };

  useEffect(() => {
    return () => {
      optimisticClaimersRef.current = null;
    };
  }, [optimisticClaimersRef]);

  const loadOlderMessages = useCallback(
    async (conversationId: string): Promise<number> => {
      if (!tokenRef.current || !conversationId) return 0;
      const existingPromise = inFlightOlderRef.current.get(conversationId);
      if (existingPromise) return existingPromise;

      const pageInfo =
        messagePaginationByConversationRef.current[conversationId];
      if (!pageInfo?.hasMore || !pageInfo.nextBeforeId) {
        return 0;
      }

      const epoch = sessionEpochRef.current;
      const cursorBefore = pageInfo.nextBeforeId;
      let promise: Promise<number> | null = null;
      promise = (async () => {
        setMessagePaginationByConversation((prev) => ({
          ...prev,
          [conversationId]: {
            ...(prev[conversationId] ?? {
              hasMore: true,
              nextBeforeId: cursorBefore,
              hasNewer: false,
              nextAfterId: null,
              loadingOlder: false,
            }),
            loadingOlder: true,
          },
        }));
        try {
          const res = await getChatMessagesRequest(conversationId, {
            limit: 50,
            before: cursorBefore,
          });
          if (sessionEpochRef.current !== epoch) return 0;

          const olderMessages = Array.isArray(res?.messages)
            ? res.messages
            : [];
          const hasMore = Boolean(res?.hasMore);
          const nextBeforeId =
            typeof res?.nextBeforeId === 'string' && res.nextBeforeId
              ? res.nextBeforeId
              : hasMore && olderMessages.length > 0
                ? olderMessages[0].id
                : null;

          if (olderMessages.length > 0) {
            setMessagesByConversation((prev) => {
              const merged = mergeMessagesDeduped(
                prev[conversationId] || [],
                olderMessages,
              );
              return {
                ...prev,
                [conversationId]: res?.conversation
                  ? syncConversationMessagesNicknames(merged, res.conversation)
                  : merged,
              };
            });
          }

          setMessagePaginationByConversation((prev) => ({
            ...prev,
            [conversationId]: {
              hasMore,
              nextBeforeId,
              hasNewer: prev[conversationId]?.hasNewer ?? false,
              nextAfterId: prev[conversationId]?.nextAfterId ?? null,
              loadingOlder: false,
            },
          }));
          return olderMessages.length;
        } catch {
          if (sessionEpochRef.current === epoch) {
            setMessagePaginationByConversation((prev) => {
              const curr = prev[conversationId];
              if (!curr) return prev;
              return {
                ...prev,
                [conversationId]: { ...curr, loadingOlder: false },
              };
            });
          }
          return 0;
        } finally {
          if (
            promise &&
            inFlightOlderRef.current.get(conversationId) === promise
          ) {
            inFlightOlderRef.current.delete(conversationId);
          }
        }
      })();

      inFlightOlderRef.current.set(conversationId, promise);
      return promise;
    },
    [
      inFlightOlderRef,
      messagePaginationByConversationRef,
      sessionEpochRef,
      setMessagePaginationByConversation,
      setMessagesByConversation,
      tokenRef,
    ],
  );

  const loadMessagesAround = useCallback(
    async (conversationId: string, messageId: string): Promise<boolean> => {
      if (!tokenRef.current || !conversationId || !messageId) return false;
      const epoch = sessionEpochRef.current;
      try {
        const res = await getChatMessagesRequest(conversationId, {
          limit: 50,
          around: messageId,
        });
        if (sessionEpochRef.current !== epoch) return false;
        const windowMessages = Array.isArray(res?.messages) ? res.messages : [];
        if (windowMessages.length === 0) return false;

        setMessagesByConversation((prev) => {
          const merged = mergeMessagesDeduped(
            prev[conversationId] || [],
            windowMessages,
          );
          return {
            ...prev,
            [conversationId]: res?.conversation
              ? syncConversationMessagesNicknames(merged, res.conversation)
              : merged,
          };
        });

        const hasMore = Boolean(res?.hasMore);
        const nextBeforeId =
          typeof res?.nextBeforeId === 'string' && res.nextBeforeId
            ? res.nextBeforeId
            : hasMore && windowMessages.length > 0
              ? windowMessages[0].id
              : null;

        setMessagePaginationByConversation((prev) => ({
          ...prev,
          [conversationId]: {
            hasMore,
            nextBeforeId,
            hasNewer: Boolean(res?.hasNewer),
            nextAfterId:
              typeof res?.nextAfterId === 'string' ? res.nextAfterId : null,
            loadingOlder: false,
          },
        }));

        return windowMessages.some((m) => m.id === messageId);
      } catch {
        return false;
      }
    },
    [
      sessionEpochRef,
      setMessagePaginationByConversation,
      setMessagesByConversation,
      tokenRef,
    ],
  );

  const {
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    retryFailedMessage,
    dismissFailedMessage,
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

  const handlers = useMemo<ChatInteractiveActionHandlers>(
    () => ({
      loadOlderMessages,
      loadMessagesAround,
      sendMessage,
      sendStickerMessage,
      sendAttachmentsMessage,
      toggleMessageReaction,
      retryFailedMessage,
      dismissFailedMessage,
      openDirectChat,
      createGroup,
      addGroupMembers,
      uploadGroupAvatar,
      removeGroupAvatar,
      updateMemberNickname,
      forwardPost,
      dmPostAuthor,
    }),
    [
      loadOlderMessages,
      loadMessagesAround,
      sendMessage,
      sendStickerMessage,
      sendAttachmentsMessage,
      toggleMessageReaction,
      retryFailedMessage,
      dismissFailedMessage,
      openDirectChat,
      createGroup,
      addGroupMembers,
      uploadGroupAvatar,
      removeGroupAvatar,
      updateMemberNickname,
      forwardPost,
      dmPostAuthor,
    ],
  );

  useEffect(() => {
    onHandlersReady(handlers);
  }, [handlers, onHandlersReady]);

  return null;
}
