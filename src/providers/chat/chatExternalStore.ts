import type { SetStateAction } from 'react';

import type {
  ChatDockView,
  IChatActionsContextValue,
  IChatMessagePagination,
  IChatMetaContextValue,
  IChatStoreContextValue,
} from './types';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IChatPresenceStatus,
} from '@/types/model/chat';

const chatSessionCleanups = new Set<() => void>();

/**
 * Allows lazy chat modules (draftStore, sendQueue, attachment cache) to register
 * logout/account-switch cleanup handlers without being statically imported by
 * the root ChatProvider runtime on initial blog pages.
 */
export function registerChatSessionCleanup(fn: () => void): () => void {
  chatSessionCleanups.add(fn);
  return () => {
    chatSessionCleanups.delete(fn);
  };
}

export function runChatSessionCleanups(): void {
  chatSessionCleanups.forEach((fn) => {
    try {
      fn();
    } catch {
      // Isolate cleanup handler errors
    }
  });
}

export type ChatStoreSlice =
  | 'meta'
  | 'unread'
  | 'dock'
  | 'presence'
  | 'conversations'
  | 'messages'
  | 'actions'
  | 'all';

export interface IChatDockStateSlice {
  dockOpen: boolean;
  dockView: ChatDockView;
  chatNotice: string | null;
  isConnected: boolean;
  totalUnread: number;
  recentPreviewConversations: IChatConversation[];
}

export interface IChatConversationsStateSlice {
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
  activeConversationId: string | null;
  activeConversation: IChatConversation | null;
  forwardModalPost: IChatPostShareTarget | null;
  forwardModalHint: string | null;
  dmLoadingPostRef: string | null;
  chatNotice: string | null;
}

export interface IChatMessagesStateSlice {
  messagesByConversation: Record<string, IChatMessage[]>;
  loadingMessagesByConversation: Record<string, boolean>;
  messagePaginationByConversation: Record<string, IChatMessagePagination>;
}

const EMPTY_CONVERSATIONS: IChatConversation[] = [];
const EMPTY_PRESENCE: Record<string, IChatPresenceStatus> = {};
const EMPTY_MESSAGES: Record<string, IChatMessage[]> = {};
const EMPTY_LOADING: Record<string, boolean> = {};
const EMPTY_PAGINATION: Record<string, IChatMessagePagination> = {};

function resolveAction<T>(prev: T, action: SetStateAction<T>): T {
  return typeof action === 'function'
    ? (action as (curr: T) => T)(prev)
    : action;
}

function samePreviewConversations(
  a: IChatConversation[],
  b: IChatConversation[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const ca = a[i];
    const cb = b[i];
    if (
      ca.id !== cb.id ||
      ca.title !== cb.title ||
      ca.avatarUrl !== cb.avatarUrl ||
      ca.peerUser?.avatarUrl !== cb.peerUser?.avatarUrl ||
      ca.peerUser?.fullName !== cb.peerUser?.fullName ||
      ca.peerUser?.username !== cb.peerUser?.username
    ) {
      return false;
    }
  }
  return true;
}

export interface ChatExternalStore {
  subscribe: (slice: ChatStoreSlice, listener: () => void) => () => void;
  batch: <T>(fn: () => T) => T;
  getMetaSnapshot: () => IChatMetaContextValue;
  getTotalUnreadSnapshot: () => number;
  getDockSnapshot: () => IChatDockStateSlice;
  getPresenceSnapshot: () => Record<string, IChatPresenceStatus>;
  getConversationsSnapshot: () => IChatConversationsStateSlice;
  getMessagesSnapshot: () => IChatMessagesStateSlice;
  getActionsSnapshot: () => IChatActionsContextValue;
  getStoreSnapshot: () => IChatStoreContextValue;
  /**
   * State at creation, matching the server-rendered HTML. Hydration must read
   * these: lazy routes hydrate after the client identity is already synced, so
   * the live snapshots no longer match the markup (React error #418).
   */
  readonly serverSnapshots: Readonly<{
    meta: IChatMetaContextValue;
    totalUnread: number;
    dock: IChatDockStateSlice;
    presence: Record<string, IChatPresenceStatus>;
    conversations: IChatConversationsStateSlice;
    messages: IChatMessagesStateSlice;
    store: IChatStoreContextValue;
  }>;
  setActions: (actions: IChatActionsContextValue) => void;
  syncAuthIdentity: (next: {
    mounted: boolean;
    isAuthenticated: boolean;
    currentUserId: string;
    currentUsername: string;
    conversationsLoadingFallback?: boolean;
  }) => void;
  resetSessionData: (next?: {
    mounted?: boolean;
    isAuthenticated?: boolean;
    currentUserId?: string;
    currentUsername?: string;
    conversationsLoading?: boolean;
  }) => void;
  setConversations: (action: SetStateAction<IChatConversation[]>) => void;
  setConversationsLoading: (action: SetStateAction<boolean>) => void;
  setConversationsError: (action: SetStateAction<string | null>) => void;
  setHasLoadedConversations: (action: SetStateAction<boolean>) => void;
  setSessionVersion: (action: SetStateAction<number>) => void;
  setTotalUnread: (action: SetStateAction<number>) => void;
  setIsConnected: (action: SetStateAction<boolean>) => void;
  setPresenceByUserId: (
    action: SetStateAction<Record<string, IChatPresenceStatus>>,
  ) => void;
  setMessagesByConversation: (
    action: SetStateAction<Record<string, IChatMessage[]>>,
  ) => void;
  setLoadingMessagesByConversation: (
    action: SetStateAction<Record<string, boolean>>,
  ) => void;
  setMessagePaginationByConversation: (
    action: SetStateAction<Record<string, IChatMessagePagination>>,
  ) => void;
  setActiveConversationId: (action: SetStateAction<string | null>) => void;
  setDockOpen: (action: SetStateAction<boolean>) => void;
  setDockView: (action: SetStateAction<ChatDockView>) => void;
  setForwardModalPost: (
    action: SetStateAction<IChatPostShareTarget | null>,
  ) => void;
  setForwardModalHint: (action: SetStateAction<string | null>) => void;
  setDmLoadingPostRef: (action: SetStateAction<string | null>) => void;
  setChatNotice: (action: SetStateAction<string | null>) => void;
}

export function createChatExternalStore(
  initialActions: IChatActionsContextValue,
  initialIdentity: {
    mounted: boolean;
    isAuthenticated: boolean;
    currentUserId: string;
    currentUsername: string;
    conversationsLoading: boolean;
  },
): ChatExternalStore {
  const listenersBySlice: Record<ChatStoreSlice, Set<() => void>> = {
    meta: new Set(),
    unread: new Set(),
    dock: new Set(),
    presence: new Set(),
    conversations: new Set(),
    messages: new Set(),
    actions: new Set(),
    all: new Set(),
  };

  let mounted = initialIdentity.mounted;
  let isAuthenticated = initialIdentity.isAuthenticated;
  let currentUserId = initialIdentity.currentUserId;
  let currentUsername = initialIdentity.currentUsername;
  let conversations: IChatConversation[] = EMPTY_CONVERSATIONS;
  let conversationsLoading = initialIdentity.conversationsLoading;
  let conversationsError: string | null = null;
  let hasLoadedConversations = false;
  let sessionVersion = 0;
  let totalUnread = 0;
  let isConnected = false;
  let presenceByUserId: Record<string, IChatPresenceStatus> = EMPTY_PRESENCE;
  let messagesByConversation: Record<string, IChatMessage[]> = EMPTY_MESSAGES;
  let loadingMessagesByConversation: Record<string, boolean> = EMPTY_LOADING;
  let messagePaginationByConversation: Record<string, IChatMessagePagination> =
    EMPTY_PAGINATION;
  let activeConversationId: string | null = null;
  let activeConversation: IChatConversation | null = null;
  let dockOpen = false;
  let dockView: ChatDockView = 'list';
  let forwardModalPost: IChatPostShareTarget | null = null;
  let forwardModalHint: string | null = null;
  let dmLoadingPostRef: string | null = null;
  let chatNotice: string | null = null;
  let recentPreviewConversations: IChatConversation[] = EMPTY_CONVERSATIONS;
  let actions: IChatActionsContextValue = initialActions;

  let metaSnap: IChatMetaContextValue = {
    mounted,
    isAuthenticated,
    currentUserId,
    sessionVersion,
    totalUnread,
    forwardModalPost,
  };
  let dockSnap: IChatDockStateSlice = {
    dockOpen,
    dockView,
    chatNotice,
    isConnected,
    totalUnread,
    recentPreviewConversations,
  };
  let convSnap: IChatConversationsStateSlice = {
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
    activeConversationId,
    activeConversation,
    forwardModalPost,
    forwardModalHint,
    dmLoadingPostRef,
    chatNotice,
  };
  let messagesSnap: IChatMessagesStateSlice = {
    messagesByConversation,
    loadingMessagesByConversation,
    messagePaginationByConversation,
  };
  let storeSnap: IChatStoreContextValue = {
    ...convSnap,
    presenceByUserId,
    messagesByConversation,
    loadingMessagesByConversation,
    messagePaginationByConversation,
    dockOpen,
    dockView,
  };

  const serverSnapshots: ChatExternalStore['serverSnapshots'] = {
    meta: metaSnap,
    totalUnread,
    dock: dockSnap,
    presence: presenceByUserId,
    conversations: convSnap,
    messages: messagesSnap,
    store: storeSnap,
  };

  let batchDepth = 0;
  const dirtySlices = new Set<ChatStoreSlice>();

  const recomputeActiveConversation = () => {
    activeConversation = activeConversationId
      ? conversations.find((item) => item.id === activeConversationId) || null
      : null;
  };

  const rebuildSnapshots = (slices: Set<ChatStoreSlice>) => {
    if (slices.has('meta')) {
      metaSnap = {
        mounted,
        isAuthenticated,
        currentUserId,
        sessionVersion,
        totalUnread,
        forwardModalPost,
      };
    }
    if (slices.has('dock')) {
      dockSnap = {
        dockOpen,
        dockView,
        chatNotice,
        isConnected,
        totalUnread,
        recentPreviewConversations,
      };
    }
    if (slices.has('conversations')) {
      recomputeActiveConversation();
      convSnap = {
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
        activeConversationId,
        activeConversation,
        forwardModalPost,
        forwardModalHint,
        dmLoadingPostRef,
        chatNotice,
      };
    }
    if (slices.has('messages')) {
      messagesSnap = {
        messagesByConversation,
        loadingMessagesByConversation,
        messagePaginationByConversation,
      };
    }
    if (
      slices.has('meta') ||
      slices.has('dock') ||
      slices.has('presence') ||
      slices.has('conversations') ||
      slices.has('messages')
    ) {
      slices.add('all');
      storeSnap = {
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
        messagePaginationByConversation,
        activeConversationId,
        activeConversation,
        dockOpen,
        dockView,
        forwardModalPost,
        forwardModalHint,
        dmLoadingPostRef,
        chatNotice,
      };
    }
  };

  const flush = () => {
    if (batchDepth > 0 || dirtySlices.size === 0) return;
    const toNotify = new Set(dirtySlices);
    dirtySlices.clear();
    rebuildSnapshots(toNotify);

    const invoked = new Set<() => void>();
    toNotify.forEach((slice) => {
      listenersBySlice[slice].forEach((listener) => {
        if (!invoked.has(listener)) {
          invoked.add(listener);
          listener();
        }
      });
    });
  };

  const markDirty = (...slices: ChatStoreSlice[]) => {
    for (const s of slices) {
      dirtySlices.add(s);
    }
    flush();
  };

  const batch = <T>(fn: () => T): T => {
    batchDepth += 1;
    try {
      return fn();
    } finally {
      batchDepth -= 1;
      flush();
    }
  };

  return {
    subscribe(slice, listener) {
      listenersBySlice[slice].add(listener);
      return () => {
        listenersBySlice[slice].delete(listener);
      };
    },
    batch,
    getMetaSnapshot: () => metaSnap,
    getTotalUnreadSnapshot: () => totalUnread,
    getDockSnapshot: () => dockSnap,
    getPresenceSnapshot: () => presenceByUserId,
    getConversationsSnapshot: () => convSnap,
    getMessagesSnapshot: () => messagesSnap,
    getActionsSnapshot: () => actions,
    getStoreSnapshot: () => storeSnap,
    serverSnapshots,

    setActions(nextActions) {
      if (actions === nextActions) return;
      actions = nextActions;
      markDirty('actions');
    },

    syncAuthIdentity(next) {
      const nextLoading =
        next.conversationsLoadingFallback !== undefined &&
        !hasLoadedConversations
          ? next.conversationsLoadingFallback
          : conversationsLoading;
      if (
        mounted === next.mounted &&
        isAuthenticated === next.isAuthenticated &&
        currentUserId === next.currentUserId &&
        currentUsername === next.currentUsername &&
        conversationsLoading === nextLoading
      ) {
        return;
      }
      mounted = next.mounted;
      isAuthenticated = next.isAuthenticated;
      currentUserId = next.currentUserId;
      currentUsername = next.currentUsername;
      conversationsLoading = nextLoading;
      markDirty('meta', 'conversations');
    },

    resetSessionData(next) {
      batch(() => {
        if (next?.mounted !== undefined) mounted = next.mounted;
        if (next?.isAuthenticated !== undefined) {
          isAuthenticated = next.isAuthenticated;
        }
        if (next?.currentUserId !== undefined) {
          currentUserId = next.currentUserId;
        }
        if (next?.currentUsername !== undefined) {
          currentUsername = next.currentUsername;
        }
        conversations = EMPTY_CONVERSATIONS;
        recentPreviewConversations = EMPTY_CONVERSATIONS;
        conversationsLoading = next?.conversationsLoading ?? false;
        conversationsError = null;
        hasLoadedConversations = false;
        const prevUnread = totalUnread;
        totalUnread = 0;
        isConnected = false;
        presenceByUserId = EMPTY_PRESENCE;
        messagesByConversation = EMPTY_MESSAGES;
        loadingMessagesByConversation = EMPTY_LOADING;
        messagePaginationByConversation = EMPTY_PAGINATION;
        activeConversationId = null;
        activeConversation = null;
        dockOpen = false;
        dockView = 'list';
        forwardModalPost = null;
        forwardModalHint = null;
        dmLoadingPostRef = null;
        chatNotice = null;
        if (prevUnread !== 0) {
          markDirty(
            'meta',
            'unread',
            'dock',
            'presence',
            'conversations',
            'messages',
          );
        } else {
          markDirty('meta', 'dock', 'presence', 'conversations', 'messages');
        }
      });
    },

    setConversations(action) {
      const next = resolveAction(conversations, action);
      if (next === conversations) return;
      conversations = next;
      const nextPreview = next.slice(0, 2);
      const previewChanged = !samePreviewConversations(
        recentPreviewConversations,
        nextPreview,
      );
      if (previewChanged) {
        recentPreviewConversations = nextPreview;
        markDirty('conversations', 'dock');
      } else {
        markDirty('conversations');
      }
    },

    setConversationsLoading(action) {
      const next = resolveAction(conversationsLoading, action);
      if (next === conversationsLoading) return;
      conversationsLoading = next;
      markDirty('conversations');
    },

    setConversationsError(action) {
      const next = resolveAction(conversationsError, action);
      if (next === conversationsError) return;
      conversationsError = next;
      markDirty('conversations');
    },

    setHasLoadedConversations(action) {
      const next = resolveAction(hasLoadedConversations, action);
      if (next === hasLoadedConversations) return;
      hasLoadedConversations = next;
      markDirty('conversations');
    },

    setSessionVersion(action) {
      const next = resolveAction(sessionVersion, action);
      if (next === sessionVersion) return;
      sessionVersion = next;
      markDirty('meta', 'conversations');
    },

    setTotalUnread(action) {
      const next = resolveAction(totalUnread, action);
      if (next === totalUnread) return;
      totalUnread = next;
      markDirty('meta', 'unread', 'dock', 'conversations');
    },

    setIsConnected(action) {
      const next = resolveAction(isConnected, action);
      if (next === isConnected) return;
      isConnected = next;
      markDirty('dock', 'conversations');
    },

    setPresenceByUserId(action) {
      const next = resolveAction(presenceByUserId, action);
      if (next === presenceByUserId) return;
      presenceByUserId = next;
      markDirty('presence');
    },

    setMessagesByConversation(action) {
      const next = resolveAction(messagesByConversation, action);
      if (next === messagesByConversation) return;
      messagesByConversation = next;
      markDirty('messages');
    },

    setLoadingMessagesByConversation(action) {
      const next = resolveAction(loadingMessagesByConversation, action);
      if (next === loadingMessagesByConversation) return;
      loadingMessagesByConversation = next;
      markDirty('messages');
    },

    setMessagePaginationByConversation(action) {
      const next = resolveAction(messagePaginationByConversation, action);
      if (next === messagePaginationByConversation) return;
      messagePaginationByConversation = next;
      markDirty('messages');
    },

    setActiveConversationId(action) {
      const next = resolveAction(activeConversationId, action);
      if (next === activeConversationId) return;
      activeConversationId = next;
      markDirty('conversations');
    },

    setDockOpen(action) {
      const next = resolveAction(dockOpen, action);
      if (next === dockOpen) return;
      dockOpen = next;
      markDirty('dock');
    },

    setDockView(action) {
      const next = resolveAction(dockView, action);
      if (next === dockView) return;
      dockView = next;
      markDirty('dock');
    },

    setForwardModalPost(action) {
      const next = resolveAction(forwardModalPost, action);
      if (next === forwardModalPost) return;
      forwardModalPost = next;
      markDirty('meta', 'conversations');
    },

    setForwardModalHint(action) {
      const next = resolveAction(forwardModalHint, action);
      if (next === forwardModalHint) return;
      forwardModalHint = next;
      markDirty('conversations');
    },

    setDmLoadingPostRef(action) {
      const next = resolveAction(dmLoadingPostRef, action);
      if (next === dmLoadingPostRef) return;
      dmLoadingPostRef = next;
      markDirty('conversations');
    },

    setChatNotice(action) {
      const next = resolveAction(chatNotice, action);
      if (next === chatNotice) return;
      chatNotice = next;
      markDirty('dock', 'conversations');
    },
  };
}
