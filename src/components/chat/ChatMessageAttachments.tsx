'use client';

import {
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Play,
  RotateCcw,
} from 'lucide-react';
import React, { lazy, Suspense, useMemo, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  clearChatAttachmentBlobCache,
  downloadChatAttachmentFile,
  useChatAttachmentBlobUrl,
  useChatAttachmentInlineUrl,
} from '@/hooks/useChatAttachmentBlobUrl';

import {
  formatAttachmentSize,
  getFileMimeIcon,
} from '@/components/chat/ChatAttachmentComposerStrip';
import { Skeleton } from '@/components/ui/skeleton';

import { registerChatSessionCleanup } from '@/providers/chat/chatExternalStore';
import { isChatMediaAttachment, isChatVideoAttachment } from '@/requests/chat';

import type { IChatAttachment } from '@/types/model/chat';

registerChatSessionCleanup(clearChatAttachmentBlobCache);

const LazyChatMediaViewerModal = lazy(
  () => import('@/components/chat/ChatMediaViewerModal'),
);

export interface AuthenticatedImageTileProps {
  attachment: IChatAttachment;
  className: string;
  onClick: () => void;
  roundedClassName?: string;
}

export function AuthenticatedImageTile({
  attachment,
  className,
  onClick,
  roundedClassName = 'rounded-2xl',
}: AuthenticatedImageTileProps) {
  const { t } = useTranslation();
  const { blobUrl, loading, error, retry } = useChatAttachmentBlobUrl(
    attachment.downloadUrl,
    true,
  );

  if (loading) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden border border-foreground/15 bg-muted/60 ${roundedClassName} ${className}`}
      >
        <Skeleton className="h-full w-full rounded-none" />
        <ImageIcon className="pointer-events-none absolute h-5 w-5 text-[var(--color-05)]/60" />
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 border border-foreground/15 bg-muted/60 p-2 text-center ${roundedClassName} ${className}`}
      >
        <ImageIcon className="h-4 w-4 text-[var(--color-05)]" />
        <span className="line-clamp-1 text-[10px] text-[var(--color-05)]">
          {attachment.fileName}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            retry();
          }}
          className="inline-flex items-center gap-1 rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-01)] hover:bg-foreground/20"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          <span>{t('common.retry')}</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={attachment.fileName}
      aria-label={t('chat.openImageAria', { name: attachment.fileName })}
      className={`group relative block overflow-hidden border border-foreground/10 bg-foreground/10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${roundedClassName} ${className}`}
    >
      <img
        src={blobUrl}
        alt={attachment.fileName}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
      />
    </button>
  );
}

export interface ChatVideoPreviewTileProps {
  attachment: IChatAttachment;
  className: string;
  onClick: () => void;
  thumbnail?: boolean;
  roundedClassName?: string;
}

export function ChatVideoPreviewTile({
  attachment,
  className,
  onClick,
  thumbnail = false,
  roundedClassName = 'rounded-2xl',
}: ChatVideoPreviewTileProps) {
  const { t } = useTranslation();
  const [videoError, setVideoError] = useState(false);
  const inlineUrl = useChatAttachmentInlineUrl(attachment.downloadUrl, true);

  const previewSrc = useMemo(() => {
    if (!inlineUrl) return '';
    return inlineUrl.includes('#') ? inlineUrl : `${inlineUrl}#t=0.1`;
  }, [inlineUrl]);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={attachment.fileName}
      aria-label={t('chat.openVideoAria', { name: attachment.fileName })}
      className={`group relative block overflow-hidden border border-foreground/15 bg-black/85 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${roundedClassName} ${className}`}
    >
      {previewSrc && !videoError ? (
        <video
          src={previewSrc}
          preload="metadata"
          muted
          playsInline
          onError={() => setVideoError(true)}
          className="pointer-events-none h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-900 via-neutral-800 to-neutral-950" />
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/10 to-black/35 transition-colors group-hover:from-black/25 group-hover:to-black/25" />

      {!thumbnail && (
        <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex max-w-[calc(100%-1.25rem)] items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow-sm backdrop-blur-md">
          <Film className="h-2.5 w-2.5 shrink-0" />
          <span className="truncate">
            {t('chat.videoBadge')} ·{' '}
            {formatAttachmentSize(attachment.sizeBytes)}
          </span>
        </span>
      )}

      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white shadow-lg backdrop-blur-md transition-transform duration-200 group-hover:scale-110 group-hover:bg-black/65 ${
          thumbnail ? 'h-8 w-8' : 'h-12 w-12'
        }`}
      >
        <Play
          className={`fill-current ${
            thumbnail ? 'ml-0.5 h-3.5 w-3.5' : 'ml-0.5 h-5 w-5'
          }`}
        />
      </span>
    </button>
  );
}

export interface ChatFileCardProps {
  attachment: IChatAttachment;
  isOwnMessage?: boolean;
  compact?: boolean;
}

export function ChatFileCard({
  attachment,
  isOwnMessage = false,
  compact = false,
}: ChatFileCardProps) {
  const { t } = useTranslation();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const Icon = getFileMimeIcon(attachment.mimeType, attachment.fileName);

  const handleDownload = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    setDownloadError(false);
    try {
      await downloadChatAttachmentFile(attachment);
    } catch {
      setDownloadError(true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={downloading}
      onClick={(e) => void handleDownload(e)}
      title={t('chat.downloadNamedFileAria', { name: attachment.fileName })}
      aria-label={t('chat.downloadNamedFileAria', {
        name: attachment.fileName,
      })}
      className={`group flex items-center gap-2.5 rounded-xl border bg-[var(--color-11)] text-left text-[var(--color-01)] shadow-sm transition-colors hover:border-[var(--color-02)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] disabled:opacity-70 ${
        isOwnMessage ? 'border-primary/30' : 'border-foreground/15'
      } ${compact ? 'w-full max-w-[244px] px-2.5 py-2' : 'w-full max-w-[300px] px-3 py-2.5'}`}
    >
      <div
        className={`flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[var(--color-02)] ${
          compact ? 'h-8 w-8' : 'h-9 w-9'
        }`}
      >
        <Icon className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
      </div>

      <div className="min-w-0 flex-1">
        <p
          title={attachment.fileName}
          className={`truncate font-semibold text-[var(--color-01)] ${
            compact ? 'text-xs' : 'text-[13px]'
          }`}
        >
          {attachment.fileName}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-[var(--color-05)]">
          {downloadError
            ? t('chat.downloadFailed')
            : formatAttachmentSize(attachment.sizeBytes)}
        </p>
      </div>

      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-foreground/15 bg-muted/60 text-[var(--color-01)] transition-colors group-hover:border-[var(--color-02)] group-hover:bg-primary/10 group-hover:text-[var(--color-02)]"
      >
        {downloading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
      </span>
    </button>
  );
}

export interface ChatMessageAttachmentsProps {
  attachments: IChatAttachment[];
  isOwnMessage?: boolean;
  compact?: boolean;
}

export default function ChatMessageAttachments({
  attachments,
  isOwnMessage = false,
  compact = false,
}: ChatMessageAttachmentsProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const { mediaAttachments, fileAttachments } = useMemo(() => {
    const media: IChatAttachment[] = [];
    const files: IChatAttachment[] = [];
    for (const att of attachments) {
      if (isChatMediaAttachment(att)) {
        media.push(att);
      } else {
        files.push(att);
      }
    }
    return { mediaAttachments: media, fileAttachments: files };
  }, [attachments]);

  if (attachments.length === 0) return null;

  return (
    <div
      className={`flex min-w-0 max-w-full flex-col gap-1.5 ${
        isOwnMessage ? 'items-end' : 'items-start'
      }`}
    >
      {mediaAttachments.length === 1 &&
        (isChatVideoAttachment(mediaAttachments[0]) ? (
          <ChatVideoPreviewTile
            attachment={mediaAttachments[0]}
            onClick={() => setLightboxIndex(0)}
            className={
              compact
                ? 'h-40 w-[216px] max-w-full'
                : 'h-48 w-[264px] max-w-full sm:w-[296px]'
            }
          />
        ) : (
          <AuthenticatedImageTile
            attachment={mediaAttachments[0]}
            onClick={() => setLightboxIndex(0)}
            className={
              compact
                ? 'h-40 w-[210px] max-w-full'
                : 'h-52 w-[260px] max-w-full sm:w-[290px]'
            }
          />
        ))}

      {mediaAttachments.length > 1 && (
        <div
          className={`grid gap-1.5 ${
            mediaAttachments.length === 2
              ? compact
                ? 'w-[228px] max-w-full grid-cols-2'
                : 'w-[280px] max-w-full grid-cols-2 sm:w-[320px]'
              : compact
                ? 'w-[228px] max-w-full grid-cols-2'
                : 'w-[280px] max-w-full grid-cols-2 sm:w-[340px] sm:grid-cols-3'
          }`}
        >
          {mediaAttachments.map((mediaItem, idx) =>
            isChatVideoAttachment(mediaItem) ? (
              <ChatVideoPreviewTile
                key={mediaItem.id}
                attachment={mediaItem}
                onClick={() => setLightboxIndex(idx)}
                thumbnail
                className={compact ? 'h-24 w-full' : 'h-28 w-full'}
              />
            ) : (
              <AuthenticatedImageTile
                key={mediaItem.id}
                attachment={mediaItem}
                onClick={() => setLightboxIndex(idx)}
                className={compact ? 'h-24 w-full' : 'h-28 w-full'}
              />
            ),
          )}
        </div>
      )}

      {fileAttachments.length > 0 && (
        <div
          className={`flex flex-col gap-1.5 ${
            isOwnMessage ? 'items-end' : 'items-start'
          }`}
        >
          {fileAttachments.map((file) => (
            <ChatFileCard
              key={file.id}
              attachment={file}
              isOwnMessage={isOwnMessage}
              compact={compact}
            />
          ))}
        </div>
      )}

      {mediaAttachments.length > 0 && lightboxIndex !== null && (
        <Suspense fallback={null}>
          <LazyChatMediaViewerModal
            items={mediaAttachments}
            activeIndex={lightboxIndex}
            onChangeIndex={setLightboxIndex}
          />
        </Suspense>
      )}
    </div>
  );
}
