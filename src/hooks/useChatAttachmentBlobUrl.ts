'use client';

import { startTransition, useCallback, useEffect, useState } from 'react';

import { useCookies } from '@/lib/cookies';

import {
  fetchChatAttachmentBlob,
  getChatAttachmentInlineUrl,
  getChatAuthToken,
} from '@/requests/chat';

import type { IChatAttachment } from '@/types/model/chat';

const REVOKE_GRACE_MS = 30_000;

interface BlobCacheEntry {
  blobUrl: string | null;
  refCount: number;
  promise: Promise<string> | null;
  revokeTimer: ReturnType<typeof setTimeout> | null;
}

const blobCache = new Map<string, BlobCacheEntry>();

function revokeEntry(key: string, entry: BlobCacheEntry): void {
  if (entry.revokeTimer !== null) {
    clearTimeout(entry.revokeTimer);
    entry.revokeTimer = null;
  }
  if (entry.blobUrl && typeof URL !== 'undefined') {
    URL.revokeObjectURL(entry.blobUrl);
    entry.blobUrl = null;
  }
  entry.promise = null;
  if (blobCache.get(key) === entry) {
    blobCache.delete(key);
  }
}

export function clearChatAttachmentBlobCache(): void {
  const entries = Array.from(blobCache.entries());
  blobCache.clear();
  for (const [key, entry] of entries) {
    revokeEntry(key, entry);
  }
}

function acquireBlobEntry(key: string): BlobCacheEntry {
  let entry = blobCache.get(key);
  if (!entry) {
    entry = {
      blobUrl: null,
      refCount: 0,
      promise: null,
      revokeTimer: null,
    };
    blobCache.set(key, entry);
  }
  if (entry.revokeTimer !== null) {
    clearTimeout(entry.revokeTimer);
    entry.revokeTimer = null;
  }
  entry.refCount += 1;
  return entry;
}

function releaseBlobEntry(key: string, entry: BlobCacheEntry): void {
  entry.refCount = Math.max(0, entry.refCount - 1);
  if (entry.refCount > 0) return;

  if (entry.revokeTimer !== null) {
    clearTimeout(entry.revokeTimer);
  }
  entry.revokeTimer = setTimeout(() => {
    entry.revokeTimer = null;
    if (entry.refCount === 0) {
      revokeEntry(key, entry);
    }
  }, REVOKE_GRACE_MS);
}

function loadBlobUrlForEntry(
  key: string,
  entry: BlobCacheEntry,
): Promise<string> {
  if (entry.blobUrl) {
    return Promise.resolve(entry.blobUrl);
  }
  if (entry.promise) {
    return entry.promise;
  }

  const request = fetchChatAttachmentBlob(key, { inline: true })
    .then((blob) => {
      const objectUrl = URL.createObjectURL(blob);
      // If cache was cleared (e.g. logout) while in flight, immediately revoke
      if (blobCache.get(key) !== entry) {
        URL.revokeObjectURL(objectUrl);
        throw new Error('Attachment cache invalidated');
      }
      entry.blobUrl = objectUrl;
      entry.promise = null;
      return objectUrl;
    })
    .catch((err) => {
      entry.promise = null;
      throw err;
    });

  entry.promise = request;
  return request;
}

export interface UseChatAttachmentBlobUrlResult {
  blobUrl: string | null;
  loading: boolean;
  error: boolean;
  retry: () => void;
}

/**
 * Fetches private chat attachment previews (`?inline=1`) through authenticated `axios`
 * and caches ref-counted `blob:` URLs in memory so JWT tokens are never placed in DOM `src`.
 */
export function useChatAttachmentBlobUrl(
  downloadUrl: string | null | undefined,
  enabled = true,
): UseChatAttachmentBlobUrlResult {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<boolean>(false);
  const [retryToken, setRetryToken] = useState<number>(0);

  const retry = useCallback(() => {
    if (downloadUrl) {
      const existing = blobCache.get(downloadUrl);
      if (existing && !existing.blobUrl) {
        existing.promise = null;
      }
    }
    setRetryToken((prev) => prev + 1);
  }, [downloadUrl]);

  useEffect(() => {
    if (!enabled || !downloadUrl || typeof window === 'undefined') {
      startTransition(() => {
        setBlobUrl(null);
        setLoading(false);
        setError(false);
      });
      return;
    }

    if (/^(?:blob:|data:)/i.test(downloadUrl.trim())) {
      startTransition(() => {
        setBlobUrl(downloadUrl.trim());
        setLoading(false);
        setError(false);
      });
      return;
    }

    let cancelled = false;
    const entry = acquireBlobEntry(downloadUrl);

    if (entry.blobUrl) {
      startTransition(() => {
        setBlobUrl(entry.blobUrl);
        setLoading(false);
        setError(false);
      });
    } else {
      startTransition(() => {
        setBlobUrl(null);
        setLoading(true);
        setError(false);
      });

      void loadBlobUrlForEntry(downloadUrl, entry)
        .then((resolvedUrl) => {
          if (cancelled) return;
          startTransition(() => {
            setBlobUrl(resolvedUrl);
            setLoading(false);
            setError(false);
          });
        })
        .catch(() => {
          if (cancelled) return;
          startTransition(() => {
            setBlobUrl(null);
            setLoading(false);
            setError(true);
          });
        });
    }

    return () => {
      cancelled = true;
      releaseBlobEntry(downloadUrl, entry);
    };
  }, [downloadUrl, enabled, retryToken]);

  return { blobUrl, loading, error, retry };
}

/**
 * Resolves an authenticated inline streaming URL (`?inline=1&token=...`) reactively
 * from auth cookies so `<video>` streams directly via HTTP Range `206` without JS Blob buffering.
 */
export function useChatAttachmentInlineUrl(
  downloadUrl: string | null | undefined,
  enabled = true,
): string {
  const [cookies] = useCookies(['accessToken', 'ssoToken']);
  if (!enabled || !downloadUrl) return '';
  const cookieToken = cookies.accessToken || cookies.ssoToken;
  const token =
    typeof cookieToken === 'string' && cookieToken.trim()
      ? cookieToken.trim()
      : getChatAuthToken();
  return getChatAttachmentInlineUrl(downloadUrl, token);
}

/**
 * Downloads any private chat attachment using authenticated `axios` (`responseType: 'blob'`)
 * and triggers a browser file download via a temporary `<a download>` anchor.
 */
export async function downloadChatAttachmentFile(
  attachment: Pick<IChatAttachment, 'downloadUrl' | 'fileName'>,
): Promise<void> {
  const blob = await fetchChatAttachmentBlob(attachment.downloadUrl);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = attachment.fileName || 'download';
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    document.body.removeChild(anchor);
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1_000);
  }
}

export const downloadChatAttachment = downloadChatAttachmentFile;
