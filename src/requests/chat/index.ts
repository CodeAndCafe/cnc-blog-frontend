import axios from '@/lib/axios';
import { getRuntimeApiUrl } from '@/lib/runtime-config';

import { API_URL } from '@/constants/api-config';

import type {
  IChatConversationResponse,
  IChatConversationsResponse,
  IChatMessagesResponse,
  IChatUsersResponse,
  IForwardPostPayload,
  IForwardPostResponse,
  IMarkConversationReadResponse,
  ISendChatMessageResponse,
  IToggleChatReactionResponse,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

export const searchChatUsersRequest = (q = '', limit = 20) => {
  return axios
    .get<IChatUsersResponse>(`${API_URL.CHAT}/users`, {
      params: { q, limit },
    })
    .then((res) => res.data);
};

export const getChatConversationsRequest = (limit = 50) => {
  return axios
    .get<IChatConversationsResponse>(`${API_URL.CHAT}/conversations`, {
      params: { limit },
    })
    .then((res) => res.data);
};

export const createDirectChatRequest = (payload: {
  recipientUserId?: string;
  recipientUsername?: string;
}) => {
  return axios
    .post<IChatConversationResponse>(`${API_URL.CHAT}/direct`, payload)
    .then((res) => res.data);
};

export const createChatGroupRequest = (payload: {
  title: string;
  memberIds: string[];
}) => {
  return axios
    .post<IChatConversationResponse>(`${API_URL.CHAT}/groups`, payload)
    .then((res) => res.data);
};

export const addChatGroupMembersRequest = (
  conversationId: string,
  memberIds: string[],
) => {
  return axios
    .post<IChatConversationResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/members`,
      { memberIds },
    )
    .then((res) => res.data);
};

export const getChatMessagesRequest = (conversationId: string, limit = 50) => {
  return axios
    .get<IChatMessagesResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        params: { limit },
      },
    )
    .then((res) => res.data);
};

export const sendChatMessageRequest = (
  conversationId: string,
  payload: { content?: string; sharedPostRef?: string },
) => {
  return axios
    .post<ISendChatMessageResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/messages`,
      payload,
    )
    .then((res) => res.data);
};

export const uploadChatAttachmentsRequest = (
  conversationId: string,
  files: File[],
  opts?: {
    content?: string;
    onUploadProgress?: (percent: number) => void;
  },
) => {
  const formData = new FormData();
  for (const file of files) {
    formData.append('file', file);
  }
  const trimmedContent = opts?.content?.trim();
  if (trimmedContent) {
    formData.append('content', trimmedContent);
  }

  return axios
    .post<IUploadChatAttachmentsResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/attachments`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 120_000,
        onUploadProgress: opts?.onUploadProgress
          ? (event) => {
              const total = event.total || 0;
              if (total > 0) {
                const percent = Math.min(
                  100,
                  Math.max(0, Math.round((event.loaded * 100) / total)),
                );
                opts.onUploadProgress?.(percent);
              }
            }
          : undefined,
      },
    )
    .then((res) => res.data);
};

export const fetchChatAttachmentBlob = (
  downloadUrl: string,
  opts?: {
    inline?: boolean;
    signal?: AbortSignal;
  },
) => {
  const params =
    opts?.inline && !downloadUrl.includes('inline=') ? { inline: 1 } : undefined;

  return axios
    .get<Blob>(downloadUrl, {
      responseType: 'blob',
      timeout: 120_000,
      params,
      signal: opts?.signal,
    })
    .then((res) => res.data);
};

export const toggleChatMessageReactionRequest = (
  messageId: string,
  emoji: string,
) => {
  return axios
    .post<IToggleChatReactionResponse>(
      `${API_URL.CHAT}/messages/${encodeURIComponent(messageId)}/reactions`,
      { emoji },
    )
    .then((res) => res.data);
};

export const forwardPostToChatRequest = (payload: IForwardPostPayload) => {
  return axios
    .post<IForwardPostResponse>(`${API_URL.CHAT}/forward-post`, payload)
    .then((res) => res.data);
};

export const markChatConversationReadRequest = (conversationId: string) => {
  return axios
    .post<IMarkConversationReadResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/read`,
    )
    .then((res) => res.data);
};

export const getChatStreamUrl = (token: string): string => {
  return `${getRuntimeApiUrl()}${API_URL.CHAT}/stream?token=${encodeURIComponent(token)}`;
};
