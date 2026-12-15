'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AlertCircle, Loader2, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface DeletePostDialogProps {
  open: boolean;
  postTitle: string;
  deleting: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

function getApiErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const obj = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown; data?: { status?: unknown } };
  };
  const raw =
    obj.status ??
    obj.statusCode ??
    obj.response?.status ??
    obj.response?.data?.status;
  const num = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function getDeletePostErrorMessage(
  error: unknown,
  t: (key: string) => string,
): string {
  const status = getApiErrorStatus(error);
  const apiMessage =
    error && typeof error === 'object' && 'message' in error
      ? typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message.trim()
        : ''
      : '';

  if (status === 401) {
    return t('pages.deletePost.unauthorizedError');
  }
  if (status === 403) {
    return t('pages.deletePost.forbiddenError');
  }
  if (status === 404) {
    return t('pages.deletePost.notFoundError');
  }

  if (apiMessage) {
    const lower = apiMessage.toLowerCase();
    if (
      lower.includes('token is missing') ||
      lower.includes('token is expired') ||
      lower.includes('unauthenticated') ||
      lower.includes('not authorized')
    ) {
      return t('pages.deletePost.unauthorizedError');
    }
    if (
      lower.includes('forbidden') ||
      lower.includes('not the owner') ||
      lower.includes('only the author') ||
      lower.includes('permission')
    ) {
      return t('pages.deletePost.forbiddenError');
    }
    if (lower.includes('not found')) {
      return t('pages.deletePost.notFoundError');
    }
    return apiMessage;
  }

  return t('pages.deletePost.deleteError');
}

export default function DeletePostDialog({
  open,
  postTitle,
  deleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeletePostDialogProps) {
  const { t } = useTranslation();

  const displayTitle = postTitle.trim() || t('pages.deletePost.untitledPost');

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !deleting) {
      onCancel();
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[140] bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-modal="true"
          onEscapeKeyDown={(event) => {
            if (deleting) {
              event.preventDefault();
            }
          }}
          onPointerDownOutside={(event) => {
            if (deleting) {
              event.preventDefault();
            }
          }}
          onInteractOutside={(event) => {
            if (deleting) {
              event.preventDefault();
            }
          }}
          className="fixed left-1/2 top-1/2 z-[141] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] shadow-2xl duration-200 focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/10 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-base font-bold leading-snug text-[var(--color-01)]">
                  {t('pages.deletePost.modalTitle')}
                </DialogPrimitive.Title>
                <p className="mt-0.5 text-xs font-medium text-[var(--ink-muted)]">
                  {t('pages.deletePost.confirmPrompt')}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                if (!deleting) onCancel();
              }}
              aria-label={t('common.close')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4 px-5 py-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                {t('pages.deletePost.postLabel')}
              </p>
              <p className="mt-1 line-clamp-2 break-words text-sm font-semibold leading-snug text-[var(--color-01)]">
                {displayTitle}
              </p>
            </div>

            <DialogPrimitive.Description className="text-sm leading-relaxed text-[var(--ink-muted)]">
              {t('pages.deletePost.description')}
            </DialogPrimitive.Description>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-300"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0 break-words">{errorMessage}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                if (!deleting) onCancel();
              }}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2 text-sm font-semibold text-[var(--color-01)] transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('pages.deletePost.cancel')}
            </button>

            <button
              type="button"
              disabled={deleting}
              onClick={onConfirm}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {deleting ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {deleting
                  ? t('pages.deletePost.deleting')
                  : t('pages.deletePost.confirmButton')}
              </span>
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
