import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { startTransition, useCallback } from 'react';

import {
  getChatConversationsRequest,
  getChatMessagesRequest,
  markChatConversationReadRequest,
} from '@/requests/chat';
import { isApiError } from '@/utils/error';

import { dropDisconnectedHistory } from './chatSnapshot';
import { classifyLoadMessagesError, replaceOptimisticMessage } from './helpers';
import {
  mergeMessagesDeduped,
  sortConversations,
  syncConversationMessagesNicknames,
  upsertConversations,
} from './runtimeHelpers';
import type {
  ChatTranslateFn,
  IChatMessagePagination,
  ILoadMessagesResult,
} from './types';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

interface UseChatConversationsAndReadParams {
  tRef: MutableRefObject<ChatTranslateFn>;
  tokenRef: MutableRefObject<string>;
  sessionEpochRef: MutableRefObject<number>;
  refreshSeqRef: MutableRefObject<number>;
  inFlightRefreshRef: MutableRefObject<Promise<void> | null>;
  conversationsRef: MutableRefObject<IChatConversation[]>;
  conversationsErrorRef: MutableRefObject<string | null>;
  activeConversationIdRef: MutableRefObject<string | null>;
  loadedConversationsRef: MutableRefObject<Set<string>>;
  inFlightMessagesRef: MutableRefObject<
    Map<string, Promise<ILoadMessagesResult>>
  >;
  markingReadRef: MutableRefObject<Set<string>>;
  globalSseMessageSeqRef: MutableRefObject<number>;
  convSseMessageSeqRef: MutableRefObject<Map<string, number>>;
  setConversationsLoading: Dispatch<SetStateAction<boolean>>;
  setConversationsError: Dispatch<SetStateAction<string | null>>;
  setHasLoadedConversations: Dispatch<SetStateAction<boolean>>;
  setTotalUnread: Dispatch<SetStateAction<number>>;
  setMessagesByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessage[]>>
  >;
  setLoadingMessagesByConversation: Dispatch<
    SetStateAction<Record<string, boolean>>
  >;
  setMessagePaginationByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessagePagination>>
  >;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
  seedPresenceFromConversations: (list: IChatConversation[]) => void;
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
}

export function useChatConversationsAndRead({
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
  setConversationsLoading,
  setConversationsError,
  setHasLoadedConversations,
  setTotalUnread,
  setMessagesByConversation,
  setLoadingMessagesByConversation,
  setMessagePaginationByConversation,
  updateConversations,
  seedPresenceFromConversations,
  claimOptimisticStickerForIncoming,
  claimOptimisticTextForIncoming,
}: UseChatConversationsAndReadParams) {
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
    [setMessagesByConversation],
  );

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
    activeConversationIdRef,
    conversationsErrorRef,
    inFlightRefreshRef,
    refreshSeqRef,
    seedPresenceFromConversations,
    sessionEpochRef,
    setConversationsError,
    setConversationsLoading,
    setHasLoadedConversations,
    setTotalUnread,
    syncLoadedMessagesNicknames,
    tRef,
    tokenRef,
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
          const isFirstLoad =
            !loadedConversationsRef.current.has(conversationId);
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
          const hasMore = Boolean(res?.hasMore);
          const nextBeforeId =
            typeof res?.nextBeforeId === 'string' && res.nextBeforeId
              ? res.nextBeforeId
              : hasMore && incomingMessages.length > 0
                ? incomingMessages[0].id
                : null;
          setMessagePaginationByConversation((prev) => {
            const existing = prev[conversationId];
            const keepCursor =
              existing && existing.nextBeforeId && !opts?.force && !isFirstLoad;
            return {
              ...prev,
              [conversationId]: {
                hasMore:
                  keepCursor
                    ? existing.hasMore
                    : hasMore,
                nextBeforeId:
                  keepCursor
                    ? existing.nextBeforeId
                    : nextBeforeId,
                hasNewer: Boolean(res?.hasNewer),
                nextAfterId:
                  typeof res?.nextAfterId === 'string'
                    ? res.nextAfterId
                    : null,
                loadingOlder: existing?.loadingOlder ?? false,
              },
            };
          });
          const matchedPairs: Array<{ optId: string; msg: IChatMessage }> = [];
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
          setMessagesByConversation((prev) => {
            let nextList = dropDisconnectedHistory(
              prev[conversationId] || [],
              incomingMessages,
              isFirstLoad && hasMore,
            );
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
      conversationsRef,
      inFlightMessagesRef,
      loadedConversationsRef,
      seedPresenceFromConversations,
      sessionEpochRef,
      setLoadingMessagesByConversation,
      setMessagePaginationByConversation,
      setMessagesByConversation,
      tokenRef,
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
    [
      convSseMessageSeqRef,
      conversationsRef,
      globalSseMessageSeqRef,
      markingReadRef,
      sessionEpochRef,
      setTotalUnread,
      tokenRef,
      updateConversations,
    ],
  );

  return {
    syncLoadedMessagesNicknames,
    refreshConversations,
    loadMessages,
    markRead,
  };
}
