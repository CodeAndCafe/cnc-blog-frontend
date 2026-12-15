import axios, { getBrowserCookies } from '@/lib/axios';
import { getRuntimeApiUrl } from '@/lib/runtime-config';

import { API_URL } from '@/constants/api-config';

import type {
  CallType,
  IActiveCallsResponse,
  IActiveConversationCallResponse,
  ICallActionResponse,
  ICallConfigResponse,
  ICallTokenResponse,
} from '@/types/model/call';

export const getCallConfigRequest = () => {
  return axios
    .get<ICallConfigResponse>(`${API_URL.CHAT}/calls/config`)
    .then((res) => res.data);
};

export const getActiveCallsRequest = () => {
  return axios
    .get<IActiveCallsResponse>(`${API_URL.CHAT}/calls/active`)
    .then((res) => res.data);
};

export const getConversationActiveCallRequest = (conversationId: string) => {
  return axios
    .get<IActiveConversationCallResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/call/active`,
    )
    .then((res) => res.data);
};

export const startConversationCallRequest = (
  conversationId: string,
  callType: CallType = 'audio',
) => {
  return axios
    .post<ICallTokenResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/call/start`,
      { callType },
    )
    .then((res) => res.data);
};

export const joinCallRequest = (callId: string) => {
  return axios
    .post<ICallTokenResponse>(
      `${API_URL.CHAT}/calls/${encodeURIComponent(callId)}/join`,
      {},
    )
    .then((res) => res.data);
};

export const declineCallRequest = (callId: string) => {
  return axios
    .post<ICallActionResponse>(
      `${API_URL.CHAT}/calls/${encodeURIComponent(callId)}/decline`,
      {},
    )
    .then((res) => res.data);
};

export const leaveCallRequest = (callId: string) => {
  return axios
    .post<ICallActionResponse>(
      `${API_URL.CHAT}/calls/${encodeURIComponent(callId)}/leave`,
      {},
    )
    .then((res) => res.data);
};

export const endCallRequest = (callId: string) => {
  return axios
    .post<ICallActionResponse>(
      `${API_URL.CHAT}/calls/${encodeURIComponent(callId)}/end`,
      {},
    )
    .then((res) => res.data);
};

/**
 * Best-effort keepalive POST /leave used during browser `pagehide` so closing
 * a tab or navigating away notifies the backend even as the document unloads.
 */
export const leaveCallKeepalive = (callId: string, explicitToken?: string) => {
  if (typeof window === 'undefined' || typeof fetch !== 'function' || !callId) {
    return;
  }

  let bearer = (explicitToken || '').trim();
  if (!bearer) {
    const cookies = getBrowserCookies();
    const raw = cookies?.get('accessToken') || cookies?.get('ssoToken');
    if (typeof raw === 'string') {
      bearer = raw.trim();
    } else if (raw) {
      bearer = String(raw).trim();
    }
  }

  const url = `${getRuntimeApiUrl()}${API_URL.CHAT}/calls/${encodeURIComponent(callId)}/leave`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }

  try {
    void fetch(url, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers,
      body: '{}',
    }).catch(() => {
      // Ignore network cancellation errors during page unload
    });
  } catch {
    // Ignore synchronous fetch restrictions during teardown
  }
};
