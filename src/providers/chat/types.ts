import type { TFunction } from '@/lib/i18n/engine';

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

export type ChatTranslateFn = TFunction;

export interface IChatMessagePagination {
  hasMore: boolean;
  nextBeforeId: string | null;
  hasNewer: boolean;
  nextAfterId: string | null;
  loadingOlder: boolean;
}

export interface ILoadMessagesResult {
  conversation: IChatConversation | null;
  status: LoadMessagesStatus;
}

export const SSE_INITIAL_BACKOFF_MS = 2_000;
export const SSE_MAX_BACKOFF_MS = 30_000;
export const SSE_HIDDEN_MAX_BACKOFF_MS = 60_000;
export const SSE_RESYNC_THROTTLE_MS = 2_000;
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 20_000;
export const CHAT_NOTICE_AUTO_DISMISS_MS = 4_500;

export interface PendingOptimisticSticker {
  optimisticId: string;
  conversationId: string;
  packId: string;
  stickerId: string;
  replyToMessageId: string | null;
  createdAtMs: number;
}

export interface PendingOptimisticText {
  optimisticId: string;
  conversationId: string;
  content: string;
  replyToMessageId: string | null;
  createdAtMs: number;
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
  loadOlderMessages: (conversationId: string) => Promise<number>;
  loadMessagesAround: (
    conversationId: string,
    messageId: string,
  ) => Promise<boolean>;
  retryFailedMessage: (
    conversationId: string,
    optimisticId: string,
  ) => Promise<void>;
  dismissFailedMessage: (conversationId: string, optimisticId: string) => void;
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
      signal?: AbortSignal;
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
  messagePaginationByConversation: Record<string, IChatMessagePagination>;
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

export interface ChatRuntimeProps {
  store: import('./chatExternalStore').ChatExternalStore;
}
