import type { IChatCall } from '@/types/model/call';

export type ChatConversationKind = 'direct' | 'group';

export type ChatPresenceClient = 'web' | 'mobile';

export interface IChatPresenceStatus {
  userId: string;
  isOnline: boolean;
  onlineClients: ChatPresenceClient[];
  lastSeenAt: string | null;
}

export interface IChatPresenceHeartbeatPayload {
  sessionId: string;
  client: ChatPresenceClient;
  active: boolean;
}

export interface IChatPresenceHeartbeatResponse {
  ok: boolean;
  userId: string;
  isOnline: boolean;
  onlineClients: ChatPresenceClient[];
  lastSeenAt: string | null;
}

export interface IChatPresenceMapResponse {
  presence: Record<string, IChatPresenceStatus>;
}

export interface IChatUserDirectory {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  nickname?: string | null;
  isOnline?: boolean;
  lastSeenAt?: string | null;
  onlineClients?: ChatPresenceClient[];
}

export interface IChatParticipant {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  role: string;
  nickname?: string | null;
  isOnline?: boolean;
  lastSeenAt?: string | null;
  onlineClients?: ChatPresenceClient[];
}

export type IChatUserSummary = IChatUserDirectory;
export type IChatMember = IChatParticipant;

export interface ISharedPostPreview {
  id: string;
  slug: string;
  title: string;
  description: string;
  image: string;
  categories: string[];
  authorUsername: string;
  authorFullName: string;
}

export type ChatAttachmentKind = 'image' | 'video' | 'file';

export interface IChatAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: ChatAttachmentKind;
  downloadUrl: string;
}

export interface IChatReactionSummary {
  emoji: string;
  count: number;
  userIds: string[];
  reactedByMe: boolean;
}

export interface IChatStickerLabel {
  vi: string;
  en: string;
  ja: string;
}

export interface IChatSticker {
  id: string;
  packId: string;
  url: string;
  label: IChatStickerLabel;
  keywords?: string[];
  width: number;
  height: number;
}

export interface IChatStickerPack {
  id: string;
  name: string;
  iconUrl: string;
  stickers: IChatSticker[];
}

export interface IChatStickersCatalogResponse {
  packs: IChatStickerPack[];
}

export interface IChatReplyAttachmentPreview {
  id: string;
  fileName: string;
  mimeType: string;
  kind: ChatAttachmentKind;
  downloadUrl: string;
}

export interface IChatReplyPreview {
  id: string;
  sender: IChatUserDirectory;
  content: string;
  createdAt: string;
  sticker?: IChatSticker | null;
  sharedPostTitle?: string | null;
  attachmentCount?: number;
  firstAttachment?: IChatReplyAttachmentPreview | null;
}

export interface ISendChatReplyOptions {
  replyToMessageId?: string | null;
  replyTo?: IChatReplyPreview | null;
}

export type ChatMessageSendStatus = 'pending' | 'failed';

export interface IChatMessageRetryPayload {
  content: string;
  replyToMessageId?: string | null;
  replyTo?: IChatReplyPreview | null;
}

export interface IChatMessage {
  id: string;
  /** Client-only stable React key preserved when reconciling optimistic messages. */
  clientKey?: string;
  /** Client-only delivery status for optimistic burst-sent messages. */
  sendStatus?: ChatMessageSendStatus;
  /** Client-only error text when sendStatus === 'failed'. */
  sendError?: string;
  /** Client-only retry payload for 1-click retry on failed text bubbles. */
  retryPayload?: IChatMessageRetryPayload;
  conversationId: string;
  sender: IChatUserDirectory;
  content: string;
  messageType?: string;
  sticker?: IChatSticker | null;
  sharedPost?: ISharedPostPreview;
  attachments?: IChatAttachment[];
  reactions?: IChatReactionSummary[];
  replyToMessageId?: string | null;
  replyTo?: IChatReplyPreview | null;
  createdAt: string;
}

export interface IChatConversation {
  id: string;
  kind: ChatConversationKind;
  title: string;
  avatarUrl?: string | null;
  peerUser?: IChatUserDirectory;
  members: IChatParticipant[];
  memberCount: number;
  unreadCount: number;
  lastMessagePreview: string;
  lastMessageSenderId?: string;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface IChatUsersResponse {
  users: IChatUserDirectory[];
}

export interface IChatConversationsResponse {
  totalUnread: number;
  conversations: IChatConversation[];
}

export interface IChatConversationResponse {
  conversation: IChatConversation;
}

export interface IChatMessagesResponse {
  conversation: IChatConversation;
  messages: IChatMessage[];
  hasMore?: boolean;
  nextBeforeId?: string | null;
  hasNewer?: boolean;
  nextAfterId?: string | null;
}

export interface ISendChatMessageResponse {
  message: IChatMessage;
  conversation: IChatConversation;
}

export interface IUploadChatAttachmentsResponse {
  message: IChatMessage;
  conversation: IChatConversation;
  attachments: IChatAttachment[];
}

export interface IToggleChatReactionResponse {
  conversationId: string;
  messageId: string;
  emoji: string;
  reacted: boolean;
  reactions: IChatReactionSummary[];
}

export interface IForwardPostPayload {
  postRef: string;
  conversationIds?: string[];
  dmAuthor?: boolean;
  recipientUserIds?: string[];
  content?: string;
}

export interface IForwardPostResponse {
  forwardedCount: number;
  conversations: IChatConversation[];
  messages: IChatMessage[];
}

export interface IMarkConversationReadResponse {
  conversationId: string;
  unreadCount: number;
  totalUnread: number;
}

export type ChatStreamEventKind =
  | 'message_created'
  | 'message_reaction_updated'
  | 'conversation_created'
  | 'conversation_updated'
  | 'conversation_read'
  | 'presence_updated'
  | 'call_started'
  | 'call_updated'
  | 'call_ended';

export interface IChatStreamConnectedEvent {
  totalUnread: number;
}

export interface IChatStreamEvent {
  kind: ChatStreamEventKind;
  totalUnread?: number;
  conversation?: IChatConversation;
  message?: IChatMessage;
  call?: IChatCall;
  conversationId?: string;
  readerUserId?: string;
  lastReadAt?: string;
  messageId?: string;
  actorUserId?: string;
  emoji?: string;
  reacted?: boolean;
  reactions?: IChatReactionSummary[];
  userId?: string;
  isOnline?: boolean;
  onlineClients?: ChatPresenceClient[];
  lastSeenAt?: string | null;
  presence?: IChatPresenceStatus;
}

export interface IChatPostAuthorPreview {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string;
}

export interface IChatPostShareTarget {
  id?: number | string;
  _id?: string;
  post_id?: string;
  slug?: string;
  user_id?: string;
  title?: string;
  description?: string;
  image?: string;
  categories?: string[];
  author?: string;
  authorProfile?: IChatPostAuthorPreview;
}

export interface IForwardModalOptions {
  isOwnPost?: boolean;
  hint?: string;
}
