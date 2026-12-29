'use client';

import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useMemo } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { peekPostPreview } from '@/lib/posts-client-cache';
import { useLocale } from '@/hooks/useLocale';

import BaseTab from '@/components/base/BaseTab';
import { Skeleton } from '@/components/ui/skeleton';

import { resolveLocalizedPost } from '@/utils/post-i18n';
import { formatEditorialDate } from '@/utils/realtimeUi';

export default function BlogDetailPending() {
  const { t, i18n } = useTranslation();
  const { currentLocale } = useLocale();
  const params = useParams({ strict: false }) as { blogId?: string };

  const preview = useMemo(
    () => peekPostPreview(params?.blogId),
    [params?.blogId],
  );
  const localized = useMemo(
    () => (preview ? resolveLocalizedPost(preview, currentLocale) : null),
    [preview, currentLocale],
  );
  const formattedDate = useMemo(() => {
    if (!preview?.createdAt) return '';
    return formatEditorialDate(
      preview.createdAt,
      i18n.resolvedLanguage || i18n.language,
    );
  }, [preview?.createdAt, i18n.resolvedLanguage, i18n.language]);

  const authorName =
    preview?.authorProfile?.fullName?.trim() ||
    preview?.authorProfile?.username?.trim() ||
    '';

  return (
    <main
      className="blog-detail mx-auto w-full px-4 py-6 sm:px-6"
      style={{ maxWidth: '1280px' }}
      aria-busy="true"
    >
      <span className="sr-only" role="status" aria-live="polite">
        {t('common.loading', { defaultValue: 'Loading article...' })}
      </span>

      <article className="post-detail flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="back-link inline-flex items-center gap-2 text-sm font-medium text-[var(--color-05)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('pages.posts.back_to_all')}</span>
          </Link>
        </div>

        {preview && localized ? (
          <>
            <div className="post-date flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-[var(--ink-accent)]">
              {authorName && (
                <>
                  <span>{authorName}</span>
                  {formattedDate && <span aria-hidden="true">-</span>}
                </>
              )}
              {formattedDate && <span>{formattedDate}</span>}
            </div>

            <h1
              className="post-title m-0 font-bold text-[var(--ink-primary)]"
              style={{ fontSize: 'clamp(26px, 3.2vw, 36px)', lineHeight: 1.28 }}
            >
              {localized.title}
            </h1>

            {localized.description && (
              <p
                className="post-description m-0 text-[var(--ink-secondary)]"
                style={{ fontSize: '17px', lineHeight: 1.65 }}
              >
                {localized.description}
              </p>
            )}

            {!!preview.categories?.length && (
              <div className="post-category flex flex-wrap gap-2">
                {preview.categories.map((item, index) => (
                  <BaseTab key={`${item}-${index}`} name={item} />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-10 w-4/5 rounded-md" />
            <Skeleton className="h-6 w-full rounded-md" />
            <Skeleton className="h-6 w-5/6 rounded-md" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-28 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
          </div>
        )}

        <Skeleton
          className="aspect-[16/10] w-full rounded-xl"
          style={{ maxHeight: '400px' }}
        />

        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-5/6 rounded-md" />
          <Skeleton className="h-4 w-3/4 rounded-md" />
        </div>

        <div className="flex flex-col gap-3">
          <Skeleton className="h-6 w-1/2 rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-4/5 rounded-md" />
        </div>
      </article>

      <aside className="recent-post flex flex-col gap-5" aria-hidden="true">
        <Skeleton className="h-7 w-40 rounded-md" />
        <div className="recent-content flex flex-col gap-5">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 sm:p-4"
            >
              <Skeleton className="aspect-[16/10] w-full rounded-xl" />
              <Skeleton className="h-4 w-28 rounded-md" />
              <Skeleton className="h-6 w-4/5 rounded-md" />
              <Skeleton className="h-4 w-full rounded-md" />
            </div>
          ))}
        </div>
      </aside>
    </main>
  );
}
