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
} from 'react';

import { useCookies } from '@/lib/cookies';
import { ensureLocaleLoaded } from '@/lib/i18n/loader';

import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IChatPresenceStatus,
  IChatReplyPreview,
  IChatSticker,
  IChatStreamEvent,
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

const ChatActionsContext = createContext<IChatActionsContextValue | null>(null);
const ChatMetaContext = createContext<IChatMetaContextValue | null>(null);
const ChatStoreContext = createContext<IChatStoreContextValue | null>(null);

const LazyChatRuntime = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/providers/ChatProviderImpl'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

const EMPTY_CONVERSATIONS: IChatConversation[] = [];
const EMPTY_PRESENCE: Record<string, IChatPresenceStatus> = {};
const EMPTY_MESSAGES: Record<string, IChatMessage[]> = {};
const EMPTY_LOADING: Record<string, boolean> = {};
const NOOP = () => {};
const NOOP_UNSUB = () => NOOP;
const NOOP_VOID_ASYNC = async (): Promise<void> => {};
const NOOP_NULL_ASYNC = async (): Promise<null> => null;
const NOOP_LOAD_MESSAGES = async (): Promise<ILoadMessagesResult> => ({
  conversation: null,
  status: 'error',
});

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const pathname = useLocation({ select: (location) => location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [cookies] = useCookies(['accessToken', 'ssoToken']);
  const [mounted, setMounted] = useState(false);
  const [liveActions, setLiveActions] =
    useState<IChatActionsContextValue | null>(null);
  const [liveMeta, setLiveMeta] = useState<IChatMetaContextValue | null>(null);
  const [liveStore, setLiveStore] = useState<IChatStoreContextValue | null>(
    null,
  );

  const liveActionsRef = useRef<IChatActionsContextValue | null>(null);
  liveActionsRef.current = liveActions;
  const pendingRuntimeResolversRef = useRef<
    Array<(actions: IChatActionsContextValue) => void>
  >([]);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  const hasToken = useMemo(() => {
    if (!mounted) return false;
    const raw = cookies.accessToken || cookies.ssoToken;
    return typeof raw === 'string' ? Boolean(raw.trim()) : Boolean(raw);
  }, [mounted, cookies.accessToken, cookies.ssoToken]);

  const hasTokenRef = useRef(hasToken);
  hasTokenRef.current = hasToken;

  const isMessengerRoute =
    pathname === '/messenger' || pathname.startsWith('/messenger/');
  const shouldActivate = mounted && (hasToken || isMessengerRoute);

  useEffect(() => {
    if (!shouldActivate) {
      setLiveActions(null);
      setLiveMeta(null);
      setLiveStore(null);
    }
  }, [shouldActivate]);

  useEffect(() => {
    if (liveActions && pendingRuntimeResolversRef.current.length > 0) {
      const resolvers = pendingRuntimeResolversRef.current;
      pendingRuntimeResolversRef.current = [];
      for (const resolve of resolvers) {
        resolve(liveActions);
      }
    }
  }, [liveActions]);

  const waitForLiveActions =
    useCallback((): Promise<IChatActionsContextValue | null> => {
      if (liveActionsRef.current) {
        return Promise.resolve(liveActionsRef.current);
      }
      if (!hasTokenRef.current) {
        return Promise.resolve(null);
      }
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(liveActionsRef.current), 5000);
        pendingRuntimeResolversRef.current.push((actions) => {
          clearTimeout(timer);
          resolve(actions);
        });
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

  const fallbackActions = useMemo<IChatActionsContextValue>(
    () => ({
      getConversations: () => EMPTY_CONVERSATIONS,
      setActiveConversationId: NOOP,
      setDockView: NOOP,
      showChatNotice: NOOP,
      clearChatNotice: NOOP,
      refreshConversations: NOOP_VOID_ASYNC,
      loadMessages: NOOP_LOAD_MESSAGES,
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
        void waitForLiveActions().then((actions) => {
          actions?.openDock(conversationId);
        });
      },
      closeDock: NOOP,
      openForwardModal: (post, opts) => {
        if (!hasTokenRef.current) {
          redirectToLogin();
          return;
        }
        void waitForLiveActions().then((actions) => {
          actions?.openForwardModal(post, opts);
        });
      },
      closeForwardModal: NOOP,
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

  const fallbackMeta = useMemo<IChatMetaContextValue>(
    () => ({
      mounted,
      isAuthenticated: false,
      currentUserId: '',
      sessionVersion: 0,
      totalUnread: 0,
      forwardModalPost: null,
    }),
    [mounted],
  );

  const fallbackStore = useMemo<IChatStoreContextValue>(
    () => ({
      mounted,
      isAuthenticated: false,
      currentUserId: '',
      currentUsername: '',
      conversations: EMPTY_CONVERSATIONS,
      conversationsLoading: isMessengerRoute && hasToken,
      conversationsError: null,
      hasLoadedConversations: false,
      sessionVersion: 0,
      totalUnread: 0,
      isConnected: false,
      presenceByUserId: EMPTY_PRESENCE,
      messagesByConversation: EMPTY_MESSAGES,
      loadingMessagesByConversation: EMPTY_LOADING,
      activeConversationId: null,
      activeConversation: null,
      dockOpen: false,
      dockView: 'list',
      forwardModalPost: null,
      forwardModalHint: null,
      dmLoadingPostRef: null,
      chatNotice: null,
    }),
    [mounted, isMessengerRoute, hasToken],
  );

  const activeActions =
    shouldActivate && liveActions ? liveActions : fallbackActions;
  const activeMeta = shouldActivate && liveMeta ? liveMeta : fallbackMeta;
  const activeStore = shouldActivate && liveStore ? liveStore : fallbackStore;

  return (
    <ChatActionsContext.Provider value={activeActions}>
      <ChatMetaContext.Provider value={activeMeta}>
        <ChatStoreContext.Provider value={activeStore}>
          {children}
          {shouldActivate && (
            <Suspense fallback={null}>
              <LazyChatRuntime
                onActions={setLiveActions}
                onMeta={setLiveMeta}
                onStore={setLiveStore}
              />
            </Suspense>
          )}
        </ChatStoreContext.Provider>
      </ChatMetaContext.Provider>
    </ChatActionsContext.Provider>
  );
}

export function useChatActions(): IChatActionsContextValue {
  const ctx = useContext(ChatActionsContext);
  if (!ctx) {
    throw new Error('useChatActions must be used within a ChatProvider');
  }
  return ctx;
}

export function useChatMeta(): IChatMetaContextValue {
  const ctx = useContext(ChatMetaContext);
  if (!ctx) {
    throw new Error('useChatMeta must be used within a ChatProvider');
  }
  return ctx;
}

export function useChatStore(): IChatStoreContextValue {
  const ctx = useContext(ChatStoreContext);
  if (!ctx) {
    throw new Error('useChatStore must be used within a ChatProvider');
  }
  return ctx;
}

export function useChat(): IChatContextValue {
  const store = useChatStore();
  const actions = useChatActions();
  return useMemo(() => ({ ...store, ...actions }), [store, actions]);
}
