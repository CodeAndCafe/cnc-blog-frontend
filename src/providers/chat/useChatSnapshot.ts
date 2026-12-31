import {
  type MutableRefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useSyncExternalStore,
} from 'react';

import type { ChatExternalStore } from './chatExternalStore';
import {
  isThreadCurrent,
  readChatSnapshot,
  writeChatSnapshot,
} from './chatSnapshot';
import type { ILoadMessagesResult } from './types';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

const SAVE_DEBOUNCE_MS = 1_500;
const PREFETCH_THREAD_COUNT = 4;

interface UseChatSnapshotParams {
  store: ChatExternalStore;
  token: string;
  currentUserId: string;
  /** True while a chat surface (messenger page or dock) is visible. */
  chatVisible: boolean;
  tokenRef: MutableRefObject<string>;
  sessionEpochRef: MutableRefObject<number>;
  conversationsRef: MutableRefObject<IChatConversation[]>;
  messagesByConversationRef: MutableRefObject<Record<string, IChatMessage[]>>;
  loadedConversationsRef: MutableRefObject<Set<string>>;
  activeConversationIdRef: MutableRefObject<string | null>;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
  setMessagesByConversation: (
    action: SetStateAction<Record<string, IChatMessage[]>>,
  ) => void;
  loadMessages: (conversationId: string) => Promise<ILoadMessagesResult>;
}

/**
 * Makes chat open without waiting for the network: restores the last snapshot, prefetches the
 * most recent threads once chat is visible, and saves changes back.
 * Must run after useChatSessionSync, which clears chat state on an account switch.
 */
export function useChatSnapshot({
  store,
  token,
  currentUserId,
  chatVisible,
  tokenRef,
  sessionEpochRef,
  conversationsRef,
  messagesByConversationRef,
  loadedConversationsRef,
  activeConversationIdRef,
  updateConversations,
  setMessagesByConversation,
  loadMessages,
}: UseChatSnapshotParams): void {
  const subscribeConversations = useCallback(
    (onChange: () => void) => store.subscribe('conversations', onChange),
    [store],
  );
  const listLoaded = useSyncExternalStore(
    subscribeConversations,
    () => store.getConversationsSnapshot().hasLoadedConversations,
    () => false,
  );

  useEffect(() => {
    if (!token || !currentUserId) return;
    const snapshot = readChatSnapshot(currentUserId);
    if (!snapshot) return;
    store.batch(() => {
      if (conversationsRef.current.length === 0) {
        updateConversations(() => snapshot.conversations);
        store.setTotalUnread(snapshot.totalUnread);
      }
      setMessagesByConversation((prev) => ({ ...snapshot.messages, ...prev }));
    });
    // A same-user token refresh must not restore older data, so `token` only gates by presence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(token), currentUserId, store]);

  useEffect(() => {
    if (!token || !listLoaded || !chatVisible) return;
    const epoch = sessionEpochRef.current;
    let cancelled = false;
    void (async () => {
      const recent = conversationsRef.current.slice(0, PREFETCH_THREAD_COUNT);
      for (const conv of recent) {
        if (cancelled || sessionEpochRef.current !== epoch) return;
        if (
          loadedConversationsRef.current.has(conv.id) ||
          isThreadCurrent(conv, messagesByConversationRef.current[conv.id])
        ) {
          continue;
        }
        const res = await loadMessages(conv.id);
        if (res.status === 'error') return;
        // Opening the thread later must still refresh it, because only the active
        // thread is resynced after the live connection drops.
        if (activeConversationIdRef.current !== conv.id) {
          loadedConversationsRef.current.delete(conv.id);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    token,
    listLoaded,
    chatVisible,
    sessionEpochRef,
    conversationsRef,
    messagesByConversationRef,
    loadedConversationsRef,
    activeConversationIdRef,
    loadMessages,
  ]);

  useEffect(() => {
    if (!token || !currentUserId || !listLoaded) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const save = () => {
      if (timer === null) return;
      clearTimeout(timer);
      timer = null;
      if (!tokenRef.current) return;
      writeChatSnapshot(currentUserId, {
        conversations: conversationsRef.current,
        totalUnread: store.getTotalUnreadSnapshot(),
        messages: messagesByConversationRef.current,
      });
    };
    const schedule = () => {
      if (timer === null) timer = setTimeout(save, SAVE_DEBOUNCE_MS);
    };
    schedule();
    const unsubscribe = [
      store.subscribe('conversations', schedule),
      store.subscribe('messages', schedule),
    ];
    window.addEventListener('pagehide', save);
    return () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribe.forEach((fn) => fn());
      window.removeEventListener('pagehide', save);
    };
  }, [
    token,
    currentUserId,
    listLoaded,
    store,
    tokenRef,
    conversationsRef,
    messagesByConversationRef,
  ]);
}
