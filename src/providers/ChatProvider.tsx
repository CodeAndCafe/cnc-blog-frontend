'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import React, {
  createContext,
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { useAuthViewer, useInitialAuth } from '@/hooks/useAuthViewer';

import {
  type ChatExternalStore,
  createChatExternalStore,
  type IChatConversationsStateSlice,
  type IChatDockStateSlice,
  type IChatMessagesStateSlice,
} from '@/providers/chat/chatExternalStore';
import { clearChatSnapshots } from '@/providers/chat/chatSnapshotStorage';
import type {
  ChatDockView,
  IChatActionsContextValue,
  IChatContextValue,
  IChatMessagePagination,
  IChatMetaContextValue,
  IChatStoreContextValue,
  ILoadMessagesResult,
  LoadMessagesStatus,
} from '@/providers/chat/types';

import type {
  IChatConversation,
  IChatPresenceStatus,
} from '@/types/model/chat';

export type {
  ChatDockView,
  IChatActionsContextValue,
  IChatContextValue,
  IChatConversationsStateSlice,
  IChatDockStateSlice,
  IChatMessagePagination,
  IChatMessagesStateSlice,
  IChatMetaContextValue,
  IChatStoreContextValue,
  ILoadMessagesResult,
  LoadMessagesStatus,
};

const ChatExternalStoreContext = createContext<ChatExternalStore | null>(null);
const ChatRuntimeActiveContext = createContext<boolean>(false);

const LazyChatRuntime = lazy(() => import('@/providers/ChatProviderImpl'));

const EMPTY_CONVERSATIONS: IChatConversation[] = [];
const NOOP = () => {};
const NOOP_UNSUB = () => NOOP;
const NOOP_VOID_ASYNC = async (): Promise<void> => {};
const NOOP_NULL_ASYNC = async (): Promise<null> => null;
const NOOP_ZERO_ASYNC = async (): Promise<number> => 0;
const NOOP_FALSE_ASYNC = async (): Promise<boolean> => false;
const NOOP_LOAD_MESSAGES = async (): Promise<ILoadMessagesResult> => ({
  conversation: null,
  status: 'error',
});

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const initialAuth = useInitialAuth();
  const viewer = useAuthViewer();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const pathname = useLocation({ select: (location) => location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const hasToken = viewer.mounted && viewer.isAuthenticated;
  const hasTokenRef = useRef(hasToken);
  hasTokenRef.current = hasToken;

  const isMessengerRoute =
    pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/'));
  const shouldActivate = viewer.mounted && (hasToken || isMessengerRoute);

  // Saved chats must not outlive the session, however it ended (logout, expiry, other tab)
  useEffect(() => {
    if (viewer.mounted && !hasToken) {
      clearChatSnapshots();
    }
  }, [viewer.mounted, hasToken]);

  const [idleReady, setIdleReady] = useState(false);
  const [eagerRequested, setEagerRequested] = useState(false);

  const liveActionsRef = useRef<IChatActionsContextValue | null>(null);
  const pendingRuntimeResolversRef = useRef<
    Array<(actions: IChatActionsContextValue) => void>
  >([]);

  const requestRuntimeNow = useCallback(() => {
    startTransition(() => {
      setEagerRequested(true);
    });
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

  const waitForLiveActions =
    useCallback((): Promise<IChatActionsContextValue | null> => {
      if (liveActionsRef.current) {
        return Promise.resolve(liveActionsRef.current);
      }
      if (!hasTokenRef.current) {
        return Promise.resolve(null);
      }
      requestRuntimeNow();
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(liveActionsRef.current), 5000);
        pendingRuntimeResolversRef.current.push((actions) => {
          clearTimeout(timer);
          resolve(actions);
        });
      });
    }, [requestRuntimeNow]);

  const storeRef = useRef<ChatExternalStore | null>(null);

  const fallbackActions = useMemo<IChatActionsContextValue>(
    () => ({
      getConversations: () => EMPTY_CONVERSATIONS,
      setActiveConversationId: NOOP,
      setDockView: NOOP,
      showChatNotice: NOOP,
      clearChatNotice: NOOP,
      refreshConversations: NOOP_VOID_ASYNC,
      loadMessages: NOOP_LOAD_MESSAGES,
      loadOlderMessages: NOOP_ZERO_ASYNC,
      loadMessagesAround: NOOP_FALSE_ASYNC,
      retryFailedMessage: NOOP_VOID_ASYNC,
      dismissFailedMessage: NOOP,
      sendMessage: NOOP_NULL_ASYNC,
      sendStickerMessage: NOOP_NULL_ASYNC,
      sendAttachmentsMessage: NOOP_NULL_ASYNC,
      toggleMessageReaction: NOOP_NULL_ASYNC,
      markRead: NOOP_VOID_ASYNC,
      openDirectChat: async (recipientUserId, opts) => {
        if (!hasTokenRef.current) {
          redirectToLogin();
          return null;
        }
        const actions = await waitForLiveActions();
        return actions ? actions.openDirectChat(recipientUserId, opts) : null;
      },
      createGroup: async (title, memberIds, opts) => {
        if (!hasTokenRef.current) {
          redirectToLogin();
          return null;
        }
        const actions = await waitForLiveActions();
        return actions ? actions.createGroup(title, memberIds, opts) : null;
      },
      addGroupMembers: NOOP_NULL_ASYNC,
      uploadGroupAvatar: NOOP_NULL_ASYNC,
      removeGroupAvatar: NOOP_NULL_ASYNC,
      updateMemberNickname: NOOP_NULL_ASYNC,
      openDock: (conversationId) => {
        if (!hasTokenRef.current) {
          redirectToLogin();
          return;
        }
        storeRef.current?.setDockOpen(true);
        if (conversationId) {
          storeRef.current?.setActiveConversationId(conversationId);
          storeRef.current?.setDockView('thread');
        }
        void waitForLiveActions().then((actions) => {
          actions?.openDock(conversationId);
        });
      },
      closeDock: () => {
        storeRef.current?.setDockOpen(false);
      },
      openForwardModal: (post, opts) => {
        if (!hasTokenRef.current) {
          redirectToLogin();
          return;
        }
        storeRef.current?.setForwardModalPost(post);
        void waitForLiveActions().then((actions) => {
          actions?.openForwardModal(post, opts);
        });
      },
      closeForwardModal: () => {
        storeRef.current?.setForwardModalPost(null);
        storeRef.current?.setForwardModalHint(null);
      },
      forwardPost: async (payload) => {
        if (!hasTokenRef.current) {
          redirectToLogin();
          return null;
        }
        const actions = await waitForLiveActions();
        return actions ? actions.forwardPost(payload) : null;
      },
      dmPostAuthor: async (post) => {
        if (!hasTokenRef.current) {
          redirectToLogin();
          return null;
        }
        const actions = await waitForLiveActions();
        return actions ? actions.dmPostAuthor(post) : null;
      },
      subscribeCallEvents: NOOP_UNSUB,
      subscribeCallResync: NOOP_UNSUB,
    }),
    [redirectToLogin, waitForLiveActions],
  );

  const [store] = useState<ChatExternalStore>(() => {
    const fallbackAuth = viewer.mounted
      ? hasToken
      : initialAuth.isAuthenticated;
    return createChatExternalStore(fallbackActions, {
      mounted: viewer.mounted,
      isAuthenticated: fallbackAuth,
      currentUserId: fallbackAuth ? viewer.userId || initialAuth.userId || '' : '',
      currentUsername: fallbackAuth ? viewer.username || initialAuth.username : '',
      conversationsLoading: isMessengerRoute && fallbackAuth,
    });
  });
  storeRef.current = store;

  // Resolve any pending callers once live runtime attaches actions
  useEffect(() => {
    return store.subscribe('actions', () => {
      const currentActions = store.getActionsSnapshot();
      if (currentActions !== fallbackActions) {
        liveActionsRef.current = currentActions;
        if (pendingRuntimeResolversRef.current.length > 0) {
          const resolvers = pendingRuntimeResolversRef.current;
          pendingRuntimeResolversRef.current = [];
          for (const resolve of resolvers) {
            resolve(currentActions);
          }
        }
      } else {
        liveActionsRef.current = null;
      }
    });
  }, [store, fallbackActions]);

  // Synchronize auth identity into external store without re-rendering tree via provider state
  useEffect(() => {
    const effectiveAuth = viewer.mounted
      ? hasToken
      : initialAuth.isAuthenticated;
    if (!shouldActivate) {
      liveActionsRef.current = null;
      store.setActions(fallbackActions);
      store.resetSessionData({
        mounted: viewer.mounted,
        isAuthenticated: effectiveAuth,
        currentUserId: effectiveAuth ? viewer.userId || '' : '',
        currentUsername: effectiveAuth ? viewer.username || '' : '',
        conversationsLoading: false,
      });
      setIdleReady(false);
      setEagerRequested(false);
      return;
    }

    store.syncAuthIdentity({
      mounted: viewer.mounted,
      isAuthenticated: effectiveAuth,
      currentUserId: effectiveAuth ? viewer.userId || '' : '',
      currentUsername: effectiveAuth ? viewer.username || '' : '',
      conversationsLoadingFallback: isMessengerRoute && effectiveAuth,
    });
  }, [
    store,
    shouldActivate,
    viewer.mounted,
    hasToken,
    viewer.userId,
    viewer.username,
    initialAuth.isAuthenticated,
    isMessengerRoute,
    fallbackActions,
  ]);

  // Defer background chat runtime activation briefly past first paint on non-/messenger routes
  useEffect(() => {
    if (!shouldActivate) return;
    if (isMessengerRoute || eagerRequested || idleReady) return;
    if (typeof window === 'undefined') return;

    let cancelled = false;
    let rafId: number | null = null;
    let idleId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const activate = () => {
      if (!cancelled) {
        startTransition(() => {
          setIdleReady(true);
        });
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (
        cb: IdleRequestCallback,
        opts?: IdleRequestOptions,
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      if (cancelled) return;
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(activate, { timeout: 1200 });
      } else {
        timerId = setTimeout(activate, 350);
      }
    });

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (idleId !== null) win.cancelIdleCallback?.(idleId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [shouldActivate, isMessengerRoute, eagerRequested, idleReady]);

  const runtimeActive =
    shouldActivate && (isMessengerRoute || eagerRequested || idleReady);

  return (
    <ChatExternalStoreContext.Provider value={store}>
      <ChatRuntimeActiveContext.Provider value={runtimeActive}>
        {children}
        {runtimeActive && (
          <Suspense fallback={null}>
            <LazyChatRuntime store={store} />
          </Suspense>
        )}
      </ChatRuntimeActiveContext.Provider>
    </ChatExternalStoreContext.Provider>
  );
}

function useChatExternalStore(): ChatExternalStore {
  const store = useContext(ChatExternalStoreContext);
  if (!store) {
    throw new Error('useChat hooks must be used within a ChatProvider');
  }
  return store;
}

export function useChatRuntimeActive(): boolean {
  return useContext(ChatRuntimeActiveContext);
}

export function useChatActions(): IChatActionsContextValue {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('actions', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getActionsSnapshot,
    store.getActionsSnapshot,
  );
}

export function useChatMeta(): IChatMetaContextValue {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('meta', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getMetaSnapshot,
    () => store.serverSnapshots.meta,
  );
}

export function useChatTotalUnread(): number {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('unread', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getTotalUnreadSnapshot,
    () => store.serverSnapshots.totalUnread,
  );
}

export function useChatDockState(): IChatDockStateSlice {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('dock', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getDockSnapshot,
    () => store.serverSnapshots.dock,
  );
}

export function useChatPresence(): Record<string, IChatPresenceStatus> {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('presence', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getPresenceSnapshot,
    () => store.serverSnapshots.presence,
  );
}

export function useChatConversations(): IChatConversationsStateSlice {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      store.subscribe('conversations', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getConversationsSnapshot,
    () => store.serverSnapshots.conversations,
  );
}

export function useChatMessagesState(): IChatMessagesStateSlice {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('messages', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getMessagesSnapshot,
    () => store.serverSnapshots.messages,
  );
}

export function useChatStore(): IChatStoreContextValue {
  const store = useChatExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('all', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getStoreSnapshot,
    () => store.serverSnapshots.store,
  );
}

export function useChat(): IChatContextValue {
  const store = useChatStore();
  const actions = useChatActions();
  return useMemo(() => ({ ...store, ...actions }), [store, actions]);
}
