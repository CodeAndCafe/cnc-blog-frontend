'use client';

import { Check, Copy, Mail, Send, Share2, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useTranslation } from '@/lib/i18n/engine';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import {
  type ExternalShareOption,
  type ExternalSharePlatformId,
  buildAbsoluteShareUrl,
  buildExternalShareOptions,
  canUseNativeWebShare,
  copyShareUrlToClipboard,
  openExternalShareTarget,
  triggerNativeWebShare,
} from '@/utils/social-share';

export interface ExternalShareModalProps {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
  description?: string;
  onForwardInApp?: () => void;
}

function PlatformIcon({ id }: { id: ExternalSharePlatformId }) {
  switch (id) {
    case 'facebook':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M13.5 21v-7.65h2.57l.39-2.98H13.5V8.47c0-.86.24-1.45 1.48-1.45h1.58V4.35c-.27-.04-1.22-.12-2.31-.12-2.29 0-3.85 1.4-3.85 3.96v2.18H7.82v2.98h2.58V21h3.1Z" />
        </svg>
      );
    case 'x':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M20.665 3.717 2.935 10.554c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434Z" />
        </svg>
      );
    case 'threads':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M16.82 11.37c-.1-.05-.21-.1-.31-.14-.18-3.35-2.01-5.27-5.08-5.29h-.04c-1.83 0-3.36.78-4.3 2.2l1.64 1.12c.68-1.03 1.75-1.25 2.66-1.25h.03c1.01.01 1.78.3 2.27.87.36.42.6.99.72 1.73-.89-.15-1.86-.2-2.89-.14-2.91.17-4.78 1.87-4.65 4.23.06 1.2.66 2.23 1.68 2.9.86.57 1.97.85 3.12.79 1.52-.08 2.71-.66 3.55-1.72.64-.81 1.04-1.85 1.22-3.16.73.44 1.27 1.02 1.57 1.72.51 1.19.54 3.15-1.06 4.75-1.4 1.4-3.09 2-5.64 2.02-2.83-.02-4.97-.93-6.36-2.7-1.3-1.66-1.97-4.05-2-7.1.03-3.05.7-5.44 2-7.1 1.39-1.77 3.53-2.68 6.36-2.7 2.85.02 5.02.93 6.45 2.71.7.87 1.23 1.97 1.58 3.24l1.92-.51c-.42-1.57-1.08-2.94-1.98-4.06C17.87 2.25 15.2 1.12 11.83 1.1h-.02C8.45 1.12 5.81 2.26 3.96 4.62 2.34 6.69 1.5 9.52 1.47 13.04v.02c.03 3.52.87 6.35 2.49 8.42 1.85 2.36 4.49 3.5 7.85 3.52h.02c3.05-.02 5.21-.82 6.99-2.6 2.32-2.32 2.25-5.22 1.49-6.99-.55-1.28-1.58-2.31-2.99-2.98-.16-.08-.33-.15-.5-.21v.15Zm-5.27 5.05c-1.28.07-2.6-.5-2.67-1.73-.05-.91.65-1.92 2.75-2.04.24-.01.48-.02.71-.02.77 0 1.49.07 2.14.22-.24 3.04-1.67 3.5-2.93 3.57Z" />
        </svg>
      );
    case 'reddit':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10Zm6.67-10.42a1.46 1.46 0 0 0-2.47-1.05 7.12 7.12 0 0 0-3.85-1.21l.65-3.08 2.13.45a1 1 0 1 0 .14-.64l-2.38-.5a.33.33 0 0 0-.39.25l-.73 3.44a7.14 7.14 0 0 0-3.89 1.21 1.46 1.46 0 1 0-1.61 2.39 2.87 2.87 0 0 0-.04.44c0 2.24 2.61 4.06 5.83 4.06s5.83-1.82 5.83-4.06a2.87 2.87 0 0 0-.04-.44 1.45 1.45 0 0 0 .82-1.26ZM9.67 13a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm4.66 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm.2 2.78a3.85 3.85 0 0 1-5.06 0 .33.33 0 1 1 .46-.47 3.2 3.2 0 0 0 4.14 0 .33.33 0 1 1 .46.47Z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.79 14.02c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.14-.96-.31-1.65-.61-2.91-1.26-4.81-4.18-4.96-4.37-.14-.2-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.26-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.51-.1.19-.15.31-.29.48-.15.17-.31.38-.44.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.61 2 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.7.8 1.99.95.29.14.48.21.55.34.07.12.07.7-.17 1.38Z" />
        </svg>
      );
    case 'email':
      return <Mail className="h-5 w-5" aria-hidden="true" />;
  }
}

const PLATFORM_BADGE_CLASSES: Record<ExternalSharePlatformId, string> = {
  facebook: 'bg-[#1877F2]/15 text-[#1877F2] dark:text-[#60A5FA]',
  x: 'bg-foreground/10 text-[var(--color-01)]',
  linkedin: 'bg-[#0A66C2]/15 text-[#0A66C2] dark:text-[#60A5FA]',
  telegram: 'bg-[#26A5E4]/15 text-[#0284C7] dark:text-[#38BDF8]',
  threads: 'bg-foreground/10 text-[var(--color-01)]',
  reddit: 'bg-[#FF4500]/15 text-[#EA580C] dark:text-[#FB923C]',
  whatsapp: 'bg-[#25D366]/15 text-[#16A34A] dark:text-[#4ADE80]',
  email: 'bg-primary/15 text-[var(--color-02)]',
};

export default function ExternalShareModal({
  open,
  onClose,
  url,
  title,
  description,
  onForwardInApp,
}: ExternalShareModalProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [nativeSupported, setNativeSupported] = useState(false);
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);

  useAccessibleDialog({
    open,
    containerRef: dialogPanelRef,
    onClose,
    lockScroll: true,
  });

  const canonicalUrl = useMemo(() => buildAbsoluteShareUrl(url), [url]);
  const options = useMemo(
    () =>
      buildExternalShareOptions({
        url: canonicalUrl,
        title,
        description,
      }),
    [canonicalUrl, title, description],
  );

  useEffect(() => {
    setNativeSupported(canUseNativeWebShare());
  }, []);

  useEffect(() => {
    if (!open) {
      setCopied(false);
    }
  }, [open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const handleCopy = async () => {
    const ok = await copyShareUrlToClipboard(canonicalUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handlePlatformClick = (option: ExternalShareOption) => {
    openExternalShareTarget(option);
  };

  const handleNativeShare = async () => {
    const result = await triggerNativeWebShare({
      url: canonicalUrl,
      title,
      description,
    });
    if (result === 'shared') {
      onClose();
    } else if (result === 'unsupported') {
      await handleCopy();
    }
  };

  const handleForwardShortcut = () => {
    onClose();
    onForwardInApp?.();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/60 p-3 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="external-share-modal-title"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="w-full max-w-[500px] overflow-hidden rounded-2xl border border-foreground/15 bg-[var(--surface-card)] text-[var(--color-01)] shadow-2xl outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-foreground/10 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[var(--color-02)]">
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="external-share-modal-title"
                className="truncate text-base font-bold text-[var(--color-01)]"
              >
                {t('share.modalTitle')}
              </h2>
              <p className="truncate text-xs text-[var(--color-05)]">
                {t('share.modalSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-11 w-11 -mr-2 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-4 px-5 py-4">
          <div className="rounded-xl border border-foreground/10 bg-foreground/5 px-3.5 py-2.5">
            <p className="line-clamp-2 text-sm font-semibold text-[var(--color-01)]">
              {title}
            </p>
            {description && (
              <p className="mt-0.5 line-clamp-1 text-xs text-[var(--color-05)]">
                {description}
              </p>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-05)]">
              {t('share.platformsHeading')}
            </p>
            <div className="grid grid-cols-4 gap-2">
              {options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handlePlatformClick(option)}
                  data-share-platform={option.id}
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-foreground/10 bg-[var(--color-11)] px-2 py-3 text-center transition-colors hover:border-primary/40 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition-transform group-hover:scale-105 ${PLATFORM_BADGE_CLASSES[option.id]}`}
                  >
                    <PlatformIcon id={option.id} />
                  </span>
                  <span className="max-w-full truncate text-[11px] font-semibold text-[var(--color-01)]">
                    {option.id === 'email' ? t('share.email') : option.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-05)]">
              {t('share.copyLinkLabel')}
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-foreground/15 bg-[var(--color-11)] p-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate text-xs text-[var(--color-05)]">
                {canonicalUrl}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-02)] px-3 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {copied ? t('share.copied') : t('share.copyButton')}
                </span>
              </button>
            </div>
          </div>

          {(nativeSupported || onForwardInApp) && (
            <div className="flex flex-col items-stretch gap-2 border-t border-foreground/10 pt-3 sm:flex-row">
              {nativeSupported && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('share.nativeShare')}</span>
                </button>
              )}

              {onForwardInApp && (
                <button
                  type="button"
                  onClick={handleForwardShortcut}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-foreground/20 bg-[var(--color-11)] px-3.5 py-2 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('share.forwardMessenger')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
