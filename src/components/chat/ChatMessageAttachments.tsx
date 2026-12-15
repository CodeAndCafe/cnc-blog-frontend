'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  downloadChatAttachmentFile,
  useChatAttachmentBlobUrl,
} from '@/hooks/useChatAttachmentBlobUrl';

import {
  formatAttachmentSize,
  getFileMimeIcon,
} from '@/components/chat/ChatAttachmentComposerStrip';
import { Skeleton } from '@/components/ui/skeleton';

import type { IChatAttachment } from '@/types/model/chat';

export interface ChatAttachmentLightboxProps {
  images: IChatAttachment[];
  activeIndex: number | null;
  onChangeIndex: (index: number | null) => void;
}

export function ChatAttachmentLightbox({
  images,
  activeIndex,
  onChangeIndex,
}: ChatAttachmentLightboxProps) {
  const { t } = useTranslation();
  const [downloading, setDownloading] = useState(false);

  const isOpen =
    activeIndex !== null && activeIndex >= 0 && activeIndex < images.length;
  const current = isOpen ? images[activeIndex] : null;
  const { blobUrl, loading, error, retry } = useChatAttachmentBlobUrl(
    current?.downloadUrl,
    isOpen,
  );

  const hasMultiple = images.length > 1;

  const handlePrev = useCallback(() => {
    if (!hasMultiple || activeIndex === null) return;
    onChangeIndex((activeIndex - 1 + images.length) % images.length);
  }, [activeIndex, hasMultiple, images.length, onChangeIndex]);

  const handleNext = useCallback(() => {
    if (!hasMultiple || activeIndex === null) return;
    onChangeIndex((activeIndex + 1) % images.length);
  }, [activeIndex, hasMultiple, images.length, onChangeIndex]);

  useEffect(() => {
    if (!isOpen || !hasMultiple) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, hasMultiple, handlePrev, handleNext]);

  const handleDownload = async () => {
    if (!current || downloading) return;
    setDownloading(true);
    try {
      await downloadChatAttachmentFile(current);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <DialogPrimitive.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onChangeIndex(null);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        />
        <DialogPrimitive.Content
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) {
              onChangeIndex(null);
            }
          }}
          className="fixed inset-0 z-50 flex flex-col justify-between p-3 outline-none sm:p-6"
        >
          <DialogPrimitive.Title className="sr-only">
            {current?.fileName || t('chat.lightboxTitle')}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {t('chat.lightboxDesc')}
          </DialogPrimitive.Description>

          {/* Header Bar */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-black/55 px-3.5 py-2 text-white backdrop-blur-md">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold sm:text-sm">
                {current?.fileName}
              </p>
              {current && (
                <p className="text-[11px] text-white/70">
                  {formatAttachmentSize(current.sizeBytes)}
                  {hasMultiple && activeIndex !== null
                    ? ` · ${activeIndex + 1} / ${images.length}`
                    : ''}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={downloading || !current}
                onClick={() => void handleDownload()}
                title={t('chat.downloadFileAria')}
                aria-label={t('chat.downloadFileAria')}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/25 disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {t('chat.downloadFile')}
                </span>
              </button>
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label={t('chat.closeLightboxAria')}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                >
                  <X className="h-4 w-4" />
                </button>
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* Image Stage */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                onChangeIndex(null);
              }
            }}
            className="relative flex min-h-0 flex-1 items-center justify-center py-4"
          >
            {hasMultiple && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t('chat.lightboxPrevAria')}
                className="absolute left-1 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/80 sm:left-3"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            {loading ? (
              <div className="flex flex-col items-center gap-2 text-white/80">
                <Loader2 className="h-7 w-7 animate-spin" />
                <span className="text-xs">{t('common.loading')}</span>
              </div>
            ) : error || !blobUrl ? (
              <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-black/60 px-6 py-5 text-center text-white">
                <ImageIcon className="h-8 w-8 text-white/60" />
                <p className="text-xs text-white/80">
                  {t('chat.imageLoadFailed')}
                </p>
                <button
                  type="button"
                  onClick={retry}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t('common.retry')}</span>
                </button>
              </div>
            ) : (
              <img
                src={blobUrl}
                alt={current?.fileName || t('chat.lightboxTitle')}
                className="max-h-[82vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
              />
            )}

            {hasMultiple && (
              <button
                type="button"
                onClick={handleNext}
                aria-label={t('chat.lightboxNextAria')}
                className="absolute right-1 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/80 sm:right-3"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="h-2 shrink-0" />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

interface AuthenticatedImageTileProps {
  attachment: IChatAttachment;
  className: string;
  onClick: () => void;
}

export function AuthenticatedImageTile({
  attachment,
  className,
  onClick,
}: AuthenticatedImageTileProps) {
  const { t } = useTranslation();
  const { blobUrl, loading, error, retry } = useChatAttachmentBlobUrl(
    attachment.downloadUrl,
    true,
  );

  if (loading) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-foreground/15 bg-muted/60 ${className}`}
      >
        <Skeleton className="h-full w-full rounded-none" />
        <ImageIcon className="pointer-events-none absolute h-5 w-5 text-[var(--color-05)]/60" />
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border border-foreground/15 bg-muted/60 p-2 text-center ${className}`}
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
      className={`group relative block overflow-hidden rounded-xl border border-foreground/15 bg-foreground/10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${className}`}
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
    <div
      className={`flex items-center gap-2.5 rounded-xl border bg-[var(--color-11)] text-left text-[var(--color-01)] shadow-sm transition-colors hover:border-[var(--color-02)]/60 ${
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

      <button
        type="button"
        disabled={downloading}
        onClick={(e) => void handleDownload(e)}
        title={t('chat.downloadFileAria')}
        aria-label={t('chat.downloadNamedFileAria', {
          name: attachment.fileName,
        })}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-foreground/15 bg-muted/60 text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:bg-primary/10 hover:text-[var(--color-02)] disabled:opacity-50"
      >
        {downloading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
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

  const { imageAttachments, fileAttachments } = useMemo(() => {
    const imgs: IChatAttachment[] = [];
    const files: IChatAttachment[] = [];
    for (const att of attachments) {
      if (att.kind === 'image') {
        imgs.push(att);
      } else {
        files.push(att);
      }
    }
    return { imageAttachments: imgs, fileAttachments: files };
  }, [attachments]);

  if (attachments.length === 0) return null;

  return (
    <div
      className={`flex flex-col gap-1.5 ${
        isOwnMessage ? 'items-end' : 'items-start'
      }`}
    >
      {imageAttachments.length === 1 && (
        <AuthenticatedImageTile
          attachment={imageAttachments[0]}
          onClick={() => setLightboxIndex(0)}
          className={
            compact
              ? 'h-40 w-[210px] max-w-full'
              : 'h-52 w-[260px] max-w-full sm:w-[290px]'
          }
        />
      )}

      {imageAttachments.length > 1 && (
        <div
          className={`grid gap-1.5 ${
            imageAttachments.length === 2
              ? compact
                ? 'w-[228px] max-w-full grid-cols-2'
                : 'w-[280px] max-w-full grid-cols-2 sm:w-[320px]'
              : compact
                ? 'w-[228px] max-w-full grid-cols-2'
                : 'w-[280px] max-w-full grid-cols-2 sm:w-[340px] sm:grid-cols-3'
          }`}
        >
          {imageAttachments.map((img, idx) => (
            <AuthenticatedImageTile
              key={img.id}
              attachment={img}
              onClick={() => setLightboxIndex(idx)}
              className={compact ? 'h-24 w-full' : 'h-28 w-full'}
            />
          ))}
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

      {imageAttachments.length > 0 && (
        <ChatAttachmentLightbox
          images={imageAttachments}
          activeIndex={lightboxIndex}
          onChangeIndex={setLightboxIndex}
        />
      )}
    </div>
  );
}
