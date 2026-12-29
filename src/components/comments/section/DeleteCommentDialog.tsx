'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Loader2, Trash2, X } from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

export interface DeleteCommentDialogProps {
  open: boolean;
  deleting: boolean;
  previewText?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteCommentDialog({
  open,
  deleting,
  previewText,
  onCancel,
  onConfirm,
}: DeleteCommentDialogProps) {
  const { t } = useTranslation();

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !deleting) {
      onCancel();
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[140] bg-black/65 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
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
          className="fixed left-1/2 top-1/2 z-[141] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] shadow-2xl duration-200 focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/10 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-base font-bold leading-snug text-[var(--color-01)]">
                  {t('comments.deleteModalTitle', {
                    defaultValue: 'Delete comment?',
                  })}
                </DialogPrimitive.Title>
              </div>
            </div>

            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                if (!deleting) onCancel();
              }}
              aria-label={t('common.close')}
              className="inline-flex h-11 w-11 -mr-2 -mt-1 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3 px-5 py-4">
            <DialogPrimitive.Description className="text-sm leading-relaxed text-[var(--ink-muted)]">
              {t('comments.confirmDelete')}
            </DialogPrimitive.Description>

            {previewText && previewText.trim() && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5">
                <p className="line-clamp-3 break-words text-xs leading-relaxed text-[var(--color-01)]">
                  {previewText.trim()}
                </p>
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
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2 text-sm font-semibold text-[var(--color-01)] transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('common.cancel')}
            </button>

            <button
              type="button"
              disabled={deleting}
              onClick={onConfirm}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65"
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
                  ? t('comments.deleting', { defaultValue: 'Deleting...' })
                  : t('common.delete')}
              </span>
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
