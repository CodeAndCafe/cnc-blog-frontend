'use client';

import {
  AlertCircle,
  File,
  FileArchive,
  FileAudio,
  FileCode,
  FileText,
  FileVideo,
  Film,
  Loader2,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import React, { lazy, Suspense, useMemo, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import type { ChatTranslateFn } from '@/components/chat/chatHelpers';
import {
  isPreviewableChatImageFile,
  isPreviewableChatVideoFile,
} from '@/components/chat/chatQuoteHelpers';

import type { IChatAttachment } from '@/types/model/chat';

const LazyChatMediaViewerModal = lazy(
  () => import('@/components/chat/ChatMediaViewerModal'),
);

export const MAX_CHAT_ATTACHMENTS = 5;
export const MAX_CHAT_ATTACHMENT_FILE_MB = 50;
export const MAX_CHAT_ATTACHMENT_FILE_BYTES =
  MAX_CHAT_ATTACHMENT_FILE_MB * 1024 * 1024; // 50 MB
export const MAX_CHAT_ATTACHMENTS_TOTAL_MB = 100;
export const MAX_CHAT_ATTACHMENTS_TOTAL_BYTES =
  MAX_CHAT_ATTACHMENTS_TOTAL_MB * 1024 * 1024; // 100 MB

export type PendingAttachmentStatus = 'pending' | 'uploading' | 'error';

export interface IPendingChatAttachment {
  localId: string;
  file: File;
  previewUrl?: string;
  isImage: boolean;
  isVideo?: boolean;
  status: PendingAttachmentStatus;
}

export function isPreviewableImageFile(
  file: Pick<File, 'type' | 'name'>,
): boolean {
  return isPreviewableChatImageFile(file);
}

export function isPreviewableVideoFile(
  file: Pick<File, 'type' | 'name'>,
): boolean {
  return isPreviewableChatVideoFile(file);
}

function ComposerVideoThumb({
  previewUrl,
  isUploading,
  compact,
}: {
  previewUrl: string;
  isUploading: boolean;
  compact: boolean;
}) {
  const [decodeFailed, setDecodeFailed] = useState(false);

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg bg-black/85 ${
        compact ? 'h-11 w-11' : 'h-12 w-12'
      }`}
    >
      {!decodeFailed ? (
        <video
          src={`${previewUrl}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          onError={() => setDecodeFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-neutral-900 text-white/75">
          <Film className="h-4 w-4" />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
        {isUploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
        ) : (
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/30 bg-black/55 text-white shadow-sm">
            <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
          </span>
        )}
      </div>
    </div>
  );
}

export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

export function getFileMimeIcon(
  mimeType: string,
  fileName = '',
): React.ComponentType<{ className?: string }> {
  const mime = (mimeType || '').toLowerCase();
  const ext = fileName.toLowerCase().split('.').pop() || '';
  if (mime.startsWith('video/')) return FileVideo;
  if (mime.startsWith('audio/')) return FileAudio;
  if (mime === 'application/pdf' || ext === 'pdf') return FileText;
  if (
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)
  ) {
    return FileArchive;
  }
  if (
    mime.includes('json') ||
    mime.includes('javascript') ||
    mime.includes('typescript') ||
    mime.includes('xml') ||
    mime.startsWith('text/') ||
    [
      'ts',
      'tsx',
      'js',
      'jsx',
      'rs',
      'py',
      'go',
      'md',
      'json',
      'yaml',
      'yml',
      'css',
      'html',
    ].includes(ext)
  ) {
    return FileCode;
  }
  return File;
}

export function validateIncomingChatFiles(
  existing: IPendingChatAttachment[],
  incoming: File[],
  t: ChatTranslateFn,
): { accepted: File[]; error: string | null } {
  const accepted: File[] = [];
  let runningCount = existing.length;
  let runningBytes = existing.reduce((sum, item) => sum + item.file.size, 0);
  let error: string | null = null;

  for (const file of incoming) {
    if (!file || file.size <= 0) {
      error = t('chat.attachmentEmptyFileError');
      continue;
    }
    if (file.size > MAX_CHAT_ATTACHMENT_FILE_BYTES) {
      error = t('chat.attachmentMaxFileSizeError', {
        name: file.name,
        maxMb: MAX_CHAT_ATTACHMENT_FILE_MB,
      });
      continue;
    }
    if (runningCount >= MAX_CHAT_ATTACHMENTS) {
      error = t('chat.attachmentMaxCountError', {
        max: MAX_CHAT_ATTACHMENTS,
      });
      continue;
    }
    if (runningBytes + file.size > MAX_CHAT_ATTACHMENTS_TOTAL_BYTES) {
      error = t('chat.attachmentMaxTotalSizeError', {
        maxMb: MAX_CHAT_ATTACHMENTS_TOTAL_MB,
      });
      continue;
    }
    accepted.push(file);
    runningCount += 1;
    runningBytes += file.size;
  }

  return { accepted, error };
}

export interface ChatAttachmentComposerStripProps {
  items: IPendingChatAttachment[];
  uploadProgress: number | null;
  isUploading: boolean;
  compact?: boolean;
  onRemove: (localId: string) => void;
  onCancelUpload?: () => void;
  onRetry: () => void;
  onRetryFile?: (localId: string) => void;
}

export default function ChatAttachmentComposerStrip({
  items,
  uploadProgress,
  isUploading,
  compact = false,
  onRemove,
  onCancelUpload,
  onRetry,
  onRetryFile,
}: ChatAttachmentComposerStripProps) {
  const { t } = useTranslation();
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const previewableMedia = useMemo(() => {
    const media: Array<{ localId: string; attachment: IChatAttachment }> = [];
    for (const item of items) {
      if ((item.isImage || item.isVideo) && item.previewUrl) {
        media.push({
          localId: item.localId,
          attachment: {
            id: item.localId,
            fileName: item.file.name,
            mimeType:
              item.file.type ||
              (item.isVideo ? 'video/mp4' : 'image/png'),
            sizeBytes: item.file.size,
            kind: item.isVideo ? 'video' : 'image',
            downloadUrl: item.previewUrl,
          },
        });
      }
    }
    return media;
  }, [items]);

  const previewAttachments = useMemo(
    () => previewableMedia.map((entry) => entry.attachment),
    [previewableMedia],
  );

  if (items.length === 0) return null;

  const failedItems = items.filter((item) => item.status === 'error');
  const hasMultipleErrors = failedItems.length > 1;

  const openPreviewForLocalId = (localId: string) => {
    const idx = previewableMedia.findIndex(
      (entry) => entry.localId === localId,
    );
    if (idx >= 0) {
      setPreviewIndex(idx);
    }
  };

  return (
    <div
      className={`shrink-0 border-t border-foreground/15 bg-muted/40 ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2 sm:px-4'
      }`}
    >
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        {items.map((item) => {
          const Icon = getFileMimeIcon(item.file.type, item.file.name);
          const isItemError = item.status === 'error';
          const isItemUploading = item.status === 'uploading';
          const canPreview = Boolean(
            (item.isImage || item.isVideo) && item.previewUrl,
          );

          return (
            <div
              key={item.localId}
              className={`relative flex shrink-0 items-center gap-2 rounded-xl border bg-[var(--color-11)] p-1.5 pr-11 text-left shadow-sm ${
                isItemError
                  ? 'border-rose-500/60 bg-rose-500/5'
                  : 'border-foreground/15'
              } ${compact ? 'max-w-[216px]' : 'max-w-[260px]'}`}
            >
              {canPreview && item.isImage && item.previewUrl ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => openPreviewForLocalId(item.localId)}
                  aria-label={t('chat.previewAttachmentAria', {
                    name: item.file.name,
                    defaultValue: `Preview ${item.file.name}`,
                  })}
                  className={`relative shrink-0 overflow-hidden rounded-lg bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
                    compact ? 'h-11 w-11' : 'h-12 w-12'
                  }`}
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-full w-full object-cover"
                  />
                  {isItemUploading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                    </div>
                  )}
                </button>
              ) : canPreview && item.isVideo && item.previewUrl ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => openPreviewForLocalId(item.localId)}
                  aria-label={t('chat.previewAttachmentAria', {
                    name: item.file.name,
                    defaultValue: `Preview ${item.file.name}`,
                  })}
                  className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
                >
                  <ComposerVideoThumb
                    previewUrl={item.previewUrl}
                    isUploading={isItemUploading}
                    compact={compact}
                  />
                </button>
              ) : (
                <div
                  className={`flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[var(--color-02)] ${
                    compact ? 'h-11 w-11' : 'h-12 w-12'
                  }`}
                >
                  {isItemUploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p
                  title={item.file.name}
                  className={`truncate font-medium text-[var(--color-01)] ${
                    compact ? 'text-[11px]' : 'text-xs'
                  }`}
                >
                  {item.file.name}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--color-05)]">
                  {item.isVideo && (
                    <span className="rounded bg-primary/10 px-1 py-px font-semibold text-[var(--color-02)]">
                      {t('chat.videoBadge')}
                    </span>
                  )}
                  <span>{formatAttachmentSize(item.file.size)}</span>
                  {isItemUploading && (
                    <span className="font-semibold tabular-nums text-[var(--color-02)]">
                      {uploadProgress !== null
                        ? `${uploadProgress}%`
                        : t('chat.attachmentUploadingShort')}
                    </span>
                  )}
                  {isItemError && (
                    <span className="inline-flex items-center gap-0.5 font-semibold text-rose-500">
                      <AlertCircle className="h-2.5 w-2.5" />
                      <span>{t('chat.attachmentFailedBadge')}</span>
                    </span>
                  )}
                </div>
              </div>

              {isItemError && !isUploading && onRetryFile && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onRetryFile(item.localId)}
                  aria-label={t('chat.retryFileAria', {
                    name: item.file.name,
                    defaultValue: `Retry ${item.file.name}`,
                  })}
                  title={t('common.retry')}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-rose-600 transition-colors hover:bg-rose-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                data-chat-attachment-remove={item.localId}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onRemove(item.localId)}
                aria-label={t('chat.attachmentRemoveAria', {
                  name: item.file.name,
                })}
                className="absolute right-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-foreground/10 hover:bg-foreground/20">
                  <X className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          );
        })}

        {hasMultipleErrors && !isUploading && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRetry}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('common.retry')}</span>
          </button>
        )}
      </div>

      {isUploading && (
        <div className="mt-1.5 flex items-center gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[var(--color-05)]">
              <span>{t('chat.attachmentUploading')}</span>
              {uploadProgress !== null && (
                <span className="font-semibold tabular-nums text-[var(--color-02)]">
                  {uploadProgress}%
                </span>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/15">
              <div
                style={{
                  width: `${Math.max(5, Math.min(100, uploadProgress ?? 10))}%`,
                }}
                className="h-full rounded-full bg-[var(--color-02)] transition-[width] duration-150"
              />
            </div>
          </div>
          {onCancelUpload && (
            <button
              type="button"
              data-chat-cancel-upload-btn="true"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onCancelUpload}
              aria-label={t('chat.cancelUploadAria', {
                defaultValue: 'Cancel upload',
              })}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-foreground/20 px-3 text-xs font-semibold text-[var(--color-01)] transition-colors hover:bg-foreground/10"
            >
              <X className="h-3.5 w-3.5" />
              <span>
                {t('chat.cancelUpload', { defaultValue: 'Cancel' })}
              </span>
            </button>
          )}
        </div>
      )}

      {previewAttachments.length > 0 && previewIndex !== null && (
        <Suspense fallback={null}>
          <LazyChatMediaViewerModal
            items={previewAttachments}
            activeIndex={previewIndex}
            onChangeIndex={setPreviewIndex}
          />
        </Suspense>
      )}
    </div>
  );
}
