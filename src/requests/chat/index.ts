import axios, { getBrowserCookies } from '@/lib/axios';
import { getRuntimeApiUrl } from '@/lib/runtime-config';

import { API_URL } from '@/constants/api-config';

import type {
  IChatAttachment,
  IChatConversationResponse,
  IChatConversationsResponse,
  IChatMessagesResponse,
  IChatPresenceHeartbeatPayload,
  IChatPresenceHeartbeatResponse,
  IChatPresenceMapResponse,
  IChatStickersCatalogResponse,
  IChatUsersResponse,
  IForwardPostPayload,
  IForwardPostResponse,
  IMarkConversationReadResponse,
  ISendChatMessageResponse,
  IToggleChatReactionResponse,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

export const GROUP_AVATAR_ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const GROUP_AVATAR_ALLOWED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
]);

export const GROUP_AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const GROUP_NICKNAME_MAX_LENGTH = 64;

export function isAllowedGroupAvatarFile(file: File): boolean {
  const mime = normalizeAttachmentMime(file.type);
  if (mime) {
    return GROUP_AVATAR_ALLOWED_MIMES.has(mime);
  }
  const ext = (file.name || '').split('.').pop()?.trim().toLowerCase() || '';
  return Boolean(ext && GROUP_AVATAR_ALLOWED_EXTENSIONS.has(ext));
}

export const SAFE_INLINE_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export const SAFE_INLINE_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
  'video/x-m4v',
  'video/3gpp',
  'video/x-matroska',
]);

export const SAFE_INLINE_IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
]);

export const SAFE_INLINE_VIDEO_EXTENSIONS = new Set([
  'mp4',
  'webm',
  'mov',
  'm4v',
  'ogv',
  '3gp',
  'mkv',
]);

export function getFileNameExtension(fileName?: string | null): string {
  const trimmed = (fileName || '').trim();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return '';
  return trimmed.slice(dotIdx + 1).toLowerCase();
}

export function normalizeAttachmentMime(mimeType?: string | null): string {
  return (mimeType || '').split(';')[0].trim().toLowerCase();
}

export function isSafeInlineImageMime(mimeType?: string | null): boolean {
  return SAFE_INLINE_IMAGE_MIMES.has(normalizeAttachmentMime(mimeType));
}

export function isSafeInlineVideoMime(mimeType?: string | null): boolean {
  return SAFE_INLINE_VIDEO_MIMES.has(normalizeAttachmentMime(mimeType));
}

export function isChatVideoAttachment(
  attachment: Pick<IChatAttachment, 'kind' | 'mimeType'>,
): boolean {
  return (
    attachment.kind === 'video' || isSafeInlineVideoMime(attachment.mimeType)
  );
}

export function isChatImageAttachment(
  attachment: Pick<IChatAttachment, 'kind' | 'mimeType'>,
): boolean {
  const mime = normalizeAttachmentMime(attachment.mimeType);
  if (mime === 'image/svg+xml') return false;
  if (isChatVideoAttachment(attachment)) return false;
  return attachment.kind === 'image' || isSafeInlineImageMime(mime);
}

export function isChatMediaAttachment(
  attachment: Pick<IChatAttachment, 'kind' | 'mimeType'>,
): boolean {
  return (
    isChatImageAttachment(attachment) || isChatVideoAttachment(attachment)
  );
}

export function getChatAuthToken(): string {
  const cookies = getBrowserCookies();
  if (!cookies) return '';
  const raw = cookies.get('accessToken') || cookies.get('ssoToken');
  if (typeof raw === 'string') return raw.trim();
  return raw ? String(raw).trim() : '';
}

/**
 * Builds an authenticated `?inline=1&token=<jwt>` URL for streaming chat media
 * (e.g. `<video>` Range requests) without buffering large files into a JS Blob.
 */
export function getChatAttachmentInlineUrl(
  downloadUrl: string,
  token?: string | null,
): string {
  const trimmed = (downloadUrl || '').trim();
  if (!trimmed) return '';
  if (/^(?:blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }

  const hashIdx = trimmed.indexOf('#');
  const withoutHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const hashSuffix = hashIdx >= 0 ? trimmed.slice(hashIdx) : '';

  const resolvedBase = /^https?:\/\//i.test(withoutHash)
    ? withoutHash
    : `${getRuntimeApiUrl()}${withoutHash.startsWith('/') ? '' : '/'}${withoutHash}`;

  const queryIdx = resolvedBase.indexOf('?');
  const pathPart =
    queryIdx >= 0 ? resolvedBase.slice(0, queryIdx) : resolvedBase;
  const params = new URLSearchParams(
    queryIdx >= 0 ? resolvedBase.slice(queryIdx + 1) : '',
  );

  if (!params.has('inline')) {
    params.set('inline', '1');
  }

  const resolvedToken = (token ?? getChatAuthToken()).trim();
  if (resolvedToken && !params.has('token')) {
    params.set('token', resolvedToken);
  }

  const qs = params.toString();
  return `${pathPart}${qs ? `?${qs}` : ''}${hashSuffix}`;
}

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

export const uploadGroupAvatarRequest = (
  conversationId: string,
  file: File,
) => {
  const formData = new FormData();
  formData.append('file', file);
  return axios
    .post<IChatConversationResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/avatar`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60_000,
      },
    )
    .then((res) => res.data);
};

export const removeGroupAvatarRequest = (conversationId: string) => {
  return axios
    .delete<IChatConversationResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/avatar`,
    )
    .then((res) => res.data);
};

export const updateGroupMemberNicknameRequest = (
  conversationId: string,
  memberId: string,
  nickname: string | null,
) => {
  return axios
    .patch<IChatConversationResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/members/${encodeURIComponent(memberId)}/nickname`,
      { nickname },
    )
    .then((res) => res.data);
};

export interface IGetChatMessagesParams {
  limit?: number;
  before?: string;
  after?: string;
  around?: string;
}

export const getChatMessagesRequest = (
  conversationId: string,
  limitOrParams: number | IGetChatMessagesParams = 50,
) => {
  const params: Record<string, string | number> =
    typeof limitOrParams === 'number'
      ? { limit: limitOrParams }
      : {
          limit: limitOrParams.limit ?? 50,
          ...(limitOrParams.before ? { before: limitOrParams.before } : {}),
          ...(limitOrParams.after ? { after: limitOrParams.after } : {}),
          ...(limitOrParams.around ? { around: limitOrParams.around } : {}),
        };
  return axios
    .get<IChatMessagesResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        params,
      },
    )
    .then((res) => res.data);
};

export const getChatStickersRequest = () => {
  return axios
    .get<IChatStickersCatalogResponse>(`${API_URL.CHAT}/stickers`)
    .then((res) => res.data);
};

export const sendChatMessageRequest = (
  conversationId: string,
  payload: {
    content?: string;
    sharedPostRef?: string;
    stickerPackId?: string;
    stickerId?: string;
    replyToMessageId?: string;
  },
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
    replyToMessageId?: string;
    onUploadProgress?: (percent: number) => void;
    signal?: AbortSignal;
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
  const trimmedReplyTo = opts?.replyToMessageId?.trim();
  if (trimmedReplyTo) {
    formData.append('replyToMessageId', trimmedReplyTo);
  }

  return axios
    .post<IUploadChatAttachmentsResponse>(
      `${API_URL.CHAT}/conversations/${encodeURIComponent(conversationId)}/attachments`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 300_000,
        signal: opts?.signal,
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
      timeout: 300_000,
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

export const sendChatPresenceHeartbeatRequest = (
  payload: IChatPresenceHeartbeatPayload,
) => {
  return axios
    .post<IChatPresenceHeartbeatResponse>(
      `${API_URL.CHAT}/presence/heartbeat`,
      payload,
    )
    .then((res) => res.data);
};

/**
 * Fire-and-forget presence heartbeat using `fetch(..., { keepalive: true })`
 * so `visibilitychange` (hidden), `pagehide`, `beforeunload`, and logout
 * reliably flip the session offline even as the tab closes.
 */
export const sendChatPresenceHeartbeatKeepalive = (
  payload: IChatPresenceHeartbeatPayload,
  token?: string | null,
): void => {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  const resolvedToken = (token ?? getChatAuthToken()).trim();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (resolvedToken) {
    headers.Authorization = `Bearer ${resolvedToken}`;
  }
  const url = `${getRuntimeApiUrl()}${API_URL.CHAT}/presence/heartbeat`;
  try {
    void fetch(url, {
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers,
      body: JSON.stringify(payload),
    }).catch(() => undefined);
  } catch {
    // Ignore unload-time fetch errors
  }
};

export const getChatPresenceRequest = (userIds?: string[]) => {
  const cleaned = Array.isArray(userIds)
    ? userIds.map((id) => id.trim()).filter(Boolean)
    : [];
  return axios
    .get<IChatPresenceMapResponse>(`${API_URL.CHAT}/presence`, {
      params: cleaned.length > 0 ? { userIds: cleaned.join(',') } : undefined,
    })
    .then((res) => res.data);
};

export const getChatStreamUrl = (
  token: string,
  opts?: {
    sessionId?: string;
    presence?: 'active' | 'background';
  },
): string => {
  const params = new URLSearchParams();
  params.set('token', token);
  if (opts?.presence) {
    params.set('presence', opts.presence);
  }
  if (opts?.sessionId) {
    params.set('sessionId', opts.sessionId);
  }
  return `${getRuntimeApiUrl()}${API_URL.CHAT}/stream?${params.toString()}`;
};
