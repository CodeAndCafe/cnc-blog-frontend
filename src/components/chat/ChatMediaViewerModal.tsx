'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  downloadChatAttachmentFile,
  useChatAttachmentBlobUrl,
  useChatAttachmentInlineUrl,
} from '@/hooks/useChatAttachmentBlobUrl';

import { formatAttachmentSize } from '@/components/chat/ChatAttachmentComposerStrip';

import { isChatVideoAttachment } from '@/requests/chat';

import type { IChatAttachment } from '@/types/model/chat';

export interface ChatMediaViewerModalProps {
  items: IChatAttachment[];
  activeIndex: number | null;
  onChangeIndex: (index: number | null) => void;
}

export default function ChatMediaViewerModal({
  items,
  activeIndex,
  onChangeIndex,
}: ChatMediaViewerModalProps) {
  const { t } = useTranslation();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoRetryKey, setVideoRetryKey] = useState(0);

  const isOpen =
    activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const current = isOpen ? items[activeIndex] : null;
  const isVideo = Boolean(current && isChatVideoAttachment(current));

  const { blobUrl, loading, error, retry } = useChatAttachmentBlobUrl(
    current?.downloadUrl,
    isOpen && Boolean(current) && !isVideo,
  );
  const videoInlineUrl = useChatAttachmentInlineUrl(
    current?.downloadUrl,
    isOpen && Boolean(current) && isVideo,
  );

  const hasMultiple = items.length > 1;

  useEffect(() => {
    setIsZoomed(false);
    setDownloadError(false);
    setVideoError(false);
    setVideoLoading(isVideo && Boolean(videoInlineUrl));
    setVideoRetryKey(0);
  }, [activeIndex, isOpen, isVideo, videoInlineUrl]);

  const handlePrev = useCallback(() => {
    if (!hasMultiple || activeIndex === null) return;
    onChangeIndex((activeIndex - 1 + items.length) % items.length);
  }, [activeIndex, hasMultiple, items.length, onChangeIndex]);

  const handleNext = useCallback(() => {
    if (!hasMultiple || activeIndex === null) return;
    onChangeIndex((activeIndex + 1) % items.length);
  }, [activeIndex, hasMultiple, items.length, onChangeIndex]);

  useEffect(() => {
    if (!isOpen || !hasMultiple) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        document.activeElement.tagName === 'VIDEO'
      ) {
        return;
      }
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
    setDownloadError(false);
    try {
      await downloadChatAttachmentFile(current);
    } catch {
      setDownloadError(true);
    } finally {
      setDownloading(false);
    }
  };

  const canZoomImage = !isVideo && Boolean(blobUrl) && !loading && !error;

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
          className="fixed inset-0 z-[60] bg-black/90 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        />
        <DialogPrimitive.Content
          onEscapeKeyDown={(e) => {
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') {
              e.stopImmediatePropagation();
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) {
              onChangeIndex(null);
            }
          }}
          className="fixed inset-0 z-[60] flex flex-col justify-between p-3 outline-none sm:p-6"
        >
          <DialogPrimitive.Title className="sr-only">
            {current?.fileName || t('chat.lightboxTitle')}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {t('chat.lightboxDesc')}
          </DialogPrimitive.Description>

          {/* Top Action Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 flex items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-black/65 px-3 py-2 text-white shadow-lg backdrop-blur-md sm:px-4"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/85 sm:inline-flex">
                {isVideo ? (
                  <Film className="h-4 w-4" />
                ) : (
                  <ImageIcon className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  title={current?.fileName}
                  className="truncate text-xs font-semibold sm:text-sm"
                >
                  {current?.fileName}
                </p>
                {current && (
                  <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-white/70">
                    <span>{formatAttachmentSize(current.sizeBytes)}</span>
                    {hasMultiple && activeIndex !== null && (
                      <span>
                        · {activeIndex + 1} / {items.length}
                      </span>
                    )}
                    {downloadError && (
                      <span className="font-medium text-rose-300">
                        · {t('chat.downloadFailed')}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {canZoomImage && (
                <button
                  type="button"
                  onClick={() => setIsZoomed((prev) => !prev)}
                  title={
                    isZoomed ? t('chat.zoomResetAria') : t('chat.zoomInAria')
                  }
                  aria-label={
                    isZoomed ? t('chat.zoomResetAria') : t('chat.zoomInAria')
                  }
                  aria-pressed={isZoomed}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-white transition-colors ${
                    isZoomed
                      ? 'bg-white/30 ring-1 ring-white/30'
                      : 'bg-white/15 hover:bg-white/25'
                  }`}
                >
                  {isZoomed ? (
                    <ZoomOut className="h-4 w-4" />
                  ) : (
                    <ZoomIn className="h-4 w-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={downloading || !current}
                onClick={() => void handleDownload()}
                title={t('chat.downloadFileAria')}
                aria-label={
                  current
                    ? t('chat.downloadNamedFileAria', {
                        name: current.fileName,
                      })
                    : t('chat.downloadFileAria')
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-xs font-semibold text-white ring-1 ring-white/15 transition-colors hover:bg-white/30 disabled:opacity-50 sm:px-3.5"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>
                  {downloading
                    ? t('chat.downloadingShort')
                    : t('chat.downloadFile')}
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

          {/* Media Stage */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                onChangeIndex(null);
              }
            }}
            className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-hidden py-3 sm:py-4"
          >
            {hasMultiple && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                aria-label={t('chat.lightboxPrevAria')}
                className="absolute left-1 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80 sm:left-3"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            {isVideo ? (
              videoError || !videoInlineUrl ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-black/70 px-6 py-5 text-center text-white backdrop-blur-md"
                >
                  <Film className="h-8 w-8 text-white/65" />
                  <p className="max-w-xs text-xs text-white/85">
                    {t('chat.videoLoadFailed')}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setVideoError(false);
                        setVideoLoading(true);
                        setVideoRetryKey((prev) => prev + 1);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/30"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t('common.retry')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => void handleDownload()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t('chat.downloadFile')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex items-center justify-center"
                >
                  <video
                    key={`${current?.id ?? 'video'}-${videoRetryKey}`}
                    src={videoInlineUrl}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    onLoadedData={() => setVideoLoading(false)}
                    onCanPlay={() => setVideoLoading(false)}
                    onError={() => {
                      setVideoLoading(false);
                      setVideoError(true);
                    }}
                    className="max-h-[78vh] max-w-[92vw] rounded-xl bg-black shadow-2xl outline-none"
                  />
                  {videoLoading && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/40">
                      <Loader2 className="h-7 w-7 animate-spin text-white/90" />
                    </div>
                  )}
                </div>
              )
            ) : loading ? (
              <div className="flex flex-col items-center gap-2 text-white/80">
                <Loader2 className="h-7 w-7 animate-spin" />
                <span className="text-xs">{t('common.loading')}</span>
              </div>
            ) : error || !blobUrl ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex flex-col items-center gap-2.5 rounded-2xl border border-white/10 bg-black/70 px-6 py-5 text-center text-white backdrop-blur-md"
              >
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
                onClick={(e) => {
                  e.stopPropagation();
                  setIsZoomed((prev) => !prev);
                }}
                className={`max-h-[78vh] max-w-[92vw] select-none rounded-xl object-contain shadow-2xl transition-transform duration-200 ease-out ${
                  isZoomed
                    ? 'scale-[1.9] cursor-zoom-out'
                    : 'scale-100 cursor-zoom-in'
                }`}
              />
            )}

            {hasMultiple && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
                aria-label={t('chat.lightboxNextAria')}
                className="absolute right-1 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80 sm:right-3"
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
