'use client';

import { X } from 'lucide-react';
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

export interface CollectorDialogShellProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  disableEscape?: boolean;
  disableBackdropClose?: boolean;
  hideCloseButton?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<CollectorDialogShellProps['size']>,
  string
> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
};

export function CollectorDialogShell({
  open,
  onClose,
  title,
  subtitle,
  badge,
  accentColor = '#059669',
  size = 'md',
  disableEscape = false,
  disableBackdropClose = false,
  hideCloseButton = false,
  footer,
  children,
  className,
}: CollectorDialogShellProps) {
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  useAccessibleDialog({
    open: open && mounted,
    containerRef: dialogRef,
    onClose,
    disableEscape: disableEscape || !onClose,
    lockScroll: true,
  });

  if (!open || !mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5"
      role="presentation"
    >
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
        aria-hidden="true"
        onClick={() => {
          if (!disableBackdropClose && onClose) {
            onClose();
          }
        }}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border shadow-2xl outline-none',
          'border-amber-500/35 bg-[var(--surface-card)] text-[var(--ink-primary)]',
          'dark:border-amber-400/30',
          SIZE_CLASSES[size],
          className,
        )}
      >
        {/* Top gilded accent bar */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${accentColor}, #d97706, #fbbf24, ${accentColor})`,
          }}
        />

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-gradient-to-r from-emerald-950/5 via-amber-500/5 to-transparent px-4 py-3.5 dark:from-emerald-900/20 dark:via-amber-500/10 sm:px-6">
          <div className="min-w-0 flex-1">
            {badge ? (
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                {badge}
              </div>
            ) : null}
            <h2
              id={titleId}
              className="truncate text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl"
            >
              {title}
            </h2>
            {subtitle ? (
              <p
                id={descId}
                className="mt-0.5 text-xs text-[var(--ink-secondary)] sm:text-sm"
              >
                {subtitle}
              </p>
            ) : null}
          </div>

          {!hideCloseButton && onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] transition hover:border-amber-500/50 hover:text-[var(--ink-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {children}
        </div>

        {/* Footer */}
        {footer ? (
          <div className="bg-[var(--surface-elevated)]/80 shrink-0 border-t border-[var(--border-subtle)] px-4 py-3 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
