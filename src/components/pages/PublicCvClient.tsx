'use client';

import { Link } from '@tanstack/react-router';
import { ArrowLeft, EyeOff, Sparkles, UserPlus } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';

import CvRenderer from '@/components/cv/CvRenderer';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { getPublicCvRequest } from '@/requests/cv';
import { isApiError } from '@/utils/error';

import type { ICvEnvelopeResponse } from '@/types/model/cv';

export interface PublicCvClientProps {
  username: string;
  initialData: ICvEnvelopeResponse | null;
}

export default function PublicCvClient({
  username,
  initialData,
}: PublicCvClientProps) {
  const { t } = useTranslation();
  const rawUsername = username.trim();
  const [cookies] = useCookies(['userId', 'username']);
  const [fallbackData, setFallbackData] = useState<ICvEnvelopeResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(initialData === null);
  const [errorMessage, setErrorMessage] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (initialData !== null) {
      setLoading(false);
      setErrorMessage('');
      return;
    }

    if (!rawUsername) {
      setLoading(false);
      setErrorMessage(t('pages.cv.notFoundTitle'));
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMessage('');

    getPublicCvRequest(rawUsername)
      .then((res) => {
        if (!cancelled) {
          setFallbackData(res);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFallbackData(null);
          if (isApiError(err) && err.message) {
            setErrorMessage(err.message);
          } else {
            setErrorMessage(t('pages.cv.notFoundDesc'));
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialData, rawUsername, t]);

  const data = initialData ?? fallbackData;

  const isOwner = Boolean(
    data?.isOwner ||
      (mounted &&
        data &&
        ((cookies.userId && String(cookies.userId) === String(data.user.id)) ||
          (typeof cookies.username === 'string' &&
            cookies.username.toLowerCase() ===
              data.user.username.toLowerCase()))),
  );

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-6">
          <Skeleton className="h-52 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-4 py-14 text-center sm:px-6 sm:py-20">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]">
          <Sparkles className="h-8 w-8" />
        </div>
        <h1 className="max-w-full break-all text-3xl font-bold tracking-tight text-[var(--color-01)]">
          /{rawUsername}
        </h1>
        <p className="max-w-md break-words text-base text-[var(--color-05)]">
          {errorMessage || t('pages.cv.notFoundDesc')}
        </p>
        <div className="flex w-full flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            asChild
            variant="outline"
            className="h-auto min-h-[44px] max-w-full gap-1.5 whitespace-normal py-2.5 text-center"
          >
            <Link to="/">
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>{t('pages.register.backToSite')}</span>
            </Link>
          </Button>
          <Button
            asChild
            className="h-auto min-h-[44px] max-w-full gap-1.5 whitespace-normal py-2.5 text-center"
          >
            <Link to="/create-account" className="max-w-full break-all">
              <UserPlus className="h-4 w-4 shrink-0" />
              <span className="break-all">
                {t('pages.cv.claimUsername', { username: rawUsername })}
              </span>
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col">
      {isOwner && !data.cv.isPublished && (
        <div className="cv-no-print border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 text-center text-sm text-[var(--color-01)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 break-words font-medium">
              <EyeOff className="h-4 w-4 shrink-0 text-[var(--color-07)]" />
              <span className="break-words">
                {t('pages.cv.privateDraftNotice', {
                  username: data.user.username,
                })}
              </span>
            </span>
            <Link
              to="/cv-studio"
              className="inline-flex min-h-[44px] items-center font-semibold text-[var(--brand-accent-ink)] underline sm:min-h-0"
            >
              {t('pages.cv.openStudioToPublish')}
            </Link>
          </div>
        </div>
      )}

      {isOwner && !data.isCustomized && (
        <div className="cv-no-print border-b border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] px-4 py-3 text-sm text-[var(--color-01)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-2 sm:items-center">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent-ink)] sm:mt-0" />
              <span className="break-words">
                {t('pages.cv.defaultCvBanner', {
                  username: data.user.username,
                })}
              </span>
            </div>
            <Button
              asChild
              size="sm"
              className="min-h-[44px] shrink-0 gap-1.5 sm:min-h-[36px]"
            >
              <Link to="/cv-studio">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{t('pages.cv.customizeCvBtn')}</span>
              </Link>
            </Button>
          </div>
        </div>
      )}

      <CvRenderer
        user={data.user}
        cv={data.cv}
        posts={data.posts}
        isOwner={isOwner}
      />
    </main>
  );
}
