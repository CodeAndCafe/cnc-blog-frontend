'use client';

import {
  AlertCircle,
  ArrowLeft,
  LogIn,
  MessageCircle,
  Plus,
  RotateCcw,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { Skeleton } from '@/components/ui/skeleton';

export function MessengerWorkspaceSkeleton() {
  return (
    <main
      aria-busy="true"
      className="relative z-20 flex min-h-0 w-full flex-1 overflow-hidden bg-[var(--color-11)] text-[var(--color-01)]"
    >
      {/* Sidebar list skeleton */}
      <aside className="flex h-full w-full shrink-0 flex-col border-r border-foreground/15 bg-[var(--color-11)] md:w-[320px] lg:w-[340px]">
        <div className="flex items-center justify-between gap-2 border-b border-foreground/15 px-4 py-3">
          <Skeleton className="h-6 w-28 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <div className="border-b border-foreground/15 px-3 py-2.5">
          <Skeleton className="h-9 w-full rounded-xl" />
          <div className="mt-2.5 flex gap-2">
            <Skeleton className="h-7 w-16 rounded-full" />
            <Skeleton className="h-7 w-20 rounded-full" />
            <Skeleton className="h-7 w-16 rounded-full" />
          </div>
        </div>
        <div className="flex-1 space-y-2 overflow-hidden p-2.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 rounded-xl px-2.5 py-2.5"
            >
              <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3.5 w-3/5 rounded-md" />
                <Skeleton className="h-3 w-4/5 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Center active thread skeleton (desktop/tablet) */}
      <section className="hidden min-h-0 min-w-0 flex-1 flex-col bg-[var(--color-11)] md:flex">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-foreground/15 px-4 py-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36 rounded-md" />
              <Skeleton className="h-3 w-24 rounded-md" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-9 rounded-full" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </div>
        <div className="flex-1 space-y-4 overflow-hidden px-5 py-6">
          <Skeleton className="h-12 w-2/5 rounded-2xl" />
          <Skeleton className="ml-auto h-12 w-1/3 rounded-2xl" />
          <Skeleton className="h-16 w-1/2 rounded-2xl" />
          <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
        </div>
        <div className="flex items-center gap-2 border-t border-foreground/15 px-4 py-3">
          <Skeleton className="h-10 flex-1 rounded-2xl" />
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
        </div>
      </section>
    </main>
  );
}

export interface MessengerAuthGateProps {
  queryConversationId: string;
  onLogin: (redirectTarget: string) => void;
}

export function MessengerAuthGate({
  queryConversationId,
  onLogin,
}: MessengerAuthGateProps) {
  const { t } = useTranslation();
  const redirectTarget = queryConversationId
    ? `/messenger?c=${encodeURIComponent(queryConversationId)}`
    : '/messenger';

  return (
    <main className="flex min-h-0 w-full flex-1 items-center justify-center bg-[var(--color-11)] px-4">
      <div className="w-full max-w-md rounded-2xl border border-foreground/20 bg-[var(--color-11)] p-6 text-center shadow-xl sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-[var(--color-02)]">
          <MessageCircle className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-[var(--color-01)]">
          {t('chat.loginToOpenTitle')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-05)]">
          {t('chat.loginToOpenDesc')}
        </p>
        <button
          type="button"
          onClick={() => onLogin(redirectTarget)}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-02)] px-6 py-2.5 text-sm font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90"
        >
          <LogIn className="h-4 w-4" />
          <span>{t('chat.loginNow')}</span>
        </button>
      </div>
    </main>
  );
}

export interface MessengerThreadLoadingSkeletonProps {
  onBackToList: () => void;
}

export function MessengerThreadLoadingSkeleton({
  onBackToList,
}: MessengerThreadLoadingSkeletonProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Thread Loading Skeleton Header with working mobile Back button */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-foreground/15 px-2.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBackToList}
            aria-label={t('chat.backToListAria')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] min-[768px]:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-36 max-w-[65%]" />
            <Skeleton className="h-3 w-24 max-w-[45%]" />
          </div>
        </div>
        <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-5 sm:px-5">
        <Skeleton className="h-12 w-3/5 rounded-2xl" />
        <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
        <Skeleton className="h-16 w-2/3 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
      </div>

      <div className="flex items-center gap-2 border-t border-foreground/15 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4 sm:pt-3">
        <Skeleton className="h-10 flex-1 rounded-2xl" />
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
      </div>
    </>
  );
}

export interface MessengerThreadEmptyStateProps {
  conversationsError: string | null;
  conversationsLoading: boolean;
  onRetry: () => void;
  onBackToList: () => void;
  onOpenCreateGroup: () => void;
}

export function MessengerThreadEmptyState({
  conversationsError,
  conversationsLoading,
  onRetry,
  onBackToList,
  onOpenCreateGroup,
}: MessengerThreadEmptyStateProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      {conversationsError ? (
        <>
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-[var(--color-01)]">
            {conversationsError}
          </h2>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={conversationsLoading}
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-5 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t('common.retry')}</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-[var(--color-02)]">
            <MessageCircle className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-[var(--color-01)]">
            {t('chat.welcomeTitle')}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-[var(--color-05)]">
            {t('chat.welcomeDesc')}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onBackToList}
              className="inline-flex items-center gap-1.5 rounded-full border border-foreground/25 bg-[var(--color-11)] px-4 py-2 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] min-[768px]:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t('chat.conversationListBtn')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreateGroup}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>{t('chat.createNewGroupBtn')}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
