'use client';

import { Link } from '@tanstack/react-router';
import { ArrowLeft, EyeOff, Sparkles, UserPlus } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useCookies } from 'react-cookie';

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
      setErrorMessage('CV not found');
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
            setErrorMessage('Không tìm thấy trang CV cho tài khoản này.');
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
  }, [initialData, rawUsername]);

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
        <div className="border-[var(--border-color-01)]/25 bg-[var(--color-02)]/10 flex h-16 w-16 items-center justify-center rounded-2xl border text-[var(--color-02)]">
          <Sparkles className="h-8 w-8" />
        </div>
        <h1 className="max-w-full break-all text-3xl font-bold tracking-tight text-[var(--color-01)]">
          /{rawUsername}
        </h1>
        <p className="max-w-md break-words text-base text-[var(--color-05)]">
          {errorMessage ||
            'Trang CV cá nhân này chưa tồn tại hoặc đang được đặt ở chế độ riêng tư.'}
        </p>
        <div className="flex w-full flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            asChild
            variant="outline"
            className="h-auto min-h-[44px] max-w-full gap-1.5 whitespace-normal py-2.5 text-center"
          >
            <Link to="/">
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Quay về Code &amp; Cafe</span>
            </Link>
          </Button>
          <Button
            asChild
            className="h-auto min-h-[44px] max-w-full gap-1.5 whitespace-normal py-2.5 text-center"
          >
            <Link to="/create-account" className="max-w-full break-all">
              <UserPlus className="h-4 w-4 shrink-0" />
              <span className="break-all">
                Tạo tài khoản &amp; sở hữu /{rawUsername}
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
        <div className="cv-no-print border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-center text-sm text-[var(--color-01)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 break-words font-medium">
              <EyeOff className="h-4 w-4 shrink-0 text-amber-500" />
              <span className="break-words">
                Bản nháp riêng tư — chỉ mình bạn thấy trang /
                <span className="break-all">{data.user.username}</span> này.
              </span>
            </span>
            <Link
              to="/cv-studio"
              className="inline-flex min-h-[44px] items-center font-semibold text-[var(--color-02)] underline sm:min-h-0"
            >
              Mở CV Studio để công khai
            </Link>
          </div>
        </div>
      )}

      {isOwner && !data.isCustomized && (
        <div className="cv-no-print border-[var(--color-02)]/25 bg-[var(--color-02)]/10 border-b px-4 py-3 text-sm text-[var(--color-01)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-2 sm:items-center">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-02)] sm:mt-0" />
              <span className="break-words">
                Đây là trang CV mặc định từ tài khoản{' '}
                <strong className="break-all">@{data.user.username}</strong> của
                bạn. Hãy mở CV Studio để tự do sáng chế bố cục, màu sắc và các
                khối nội dung!
              </span>
            </div>
            <Button
              asChild
              size="sm"
              className="min-h-[44px] shrink-0 gap-1.5 sm:min-h-[36px]"
            >
              <Link to="/cv-studio">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Tự do sáng chế CV</span>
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
