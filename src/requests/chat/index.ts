import axios from '@/lib/axios';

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
} from '@/types/model/chat';

const getApiBaseUrl = (): string =>
  (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(
    /\/+$/,
    '',
  );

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
  return `${getApiBaseUrl()}${API_URL.CHAT}/stream?token=${encodeURIComponent(token)}`;
};
