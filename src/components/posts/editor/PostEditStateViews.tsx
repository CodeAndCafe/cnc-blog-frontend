import { Link } from '@tanstack/react-router';
import { ArrowLeft, Lock, RotateCcw } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import type { LoadErrorKind } from './types';

export function PostEditLoadingSkeleton() {
  return (
    <div className="new-post">
      <main className="new-post-container gap-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-8 w-44 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-full" />
        </div>
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-[420px] w-full rounded-2xl" />
      </main>
    </div>
  );
}

export interface PostEditErrorViewProps {
  loadErrorKind: LoadErrorKind;
  loadErrorMessage: string;
  backToPostRef: string;
  onRetry: () => void;
}

export function PostEditErrorView({
  loadErrorKind,
  loadErrorMessage,
  backToPostRef,
  onRetry,
}: PostEditErrorViewProps) {
  const { t } = useTranslation();
  const isForbidden = loadErrorKind === 'forbidden';
  const isNotFound = loadErrorKind === 'not_found';

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-4 py-14 text-center sm:px-6 sm:py-20">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <Lock className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold text-[var(--color-01)]">
        {isForbidden
          ? t('pages.editPost.forbiddenTitle')
          : isNotFound
            ? t('pages.editPost.notFoundTitle')
            : t('errors.genericTitle')}
      </h1>
      <p className="max-w-md break-words text-sm text-[var(--color-05)]">
        {loadErrorMessage ||
          (isForbidden
            ? t('pages.editPost.forbiddenDesc')
            : t('pages.editPost.loadError'))}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {loadErrorKind === 'error' && (
          <Button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] gap-2"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t('common.retry')}</span>
          </Button>
        )}
        {backToPostRef && isForbidden && (
          <Button asChild variant="outline" className="min-h-[44px] gap-2">
            <Link to="/blogs/$blogId" params={{ blogId: backToPostRef }}>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('pages.editPost.backToPost')}</span>
            </Link>
          </Button>
        )}
        <Button asChild variant="outline" className="min-h-[44px] gap-2">
          <Link to="/">
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('pages.posts.back_to_all')}</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
