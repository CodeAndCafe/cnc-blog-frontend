'use client';

import { ArrowLeft, EyeOff, Sparkles, UserPlus } from 'lucide-react';
import Link from 'next/link';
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
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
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
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-6 py-20 text-center">
        <div className="border-[var(--border-color-01)]/25 bg-[var(--color-02)]/10 flex h-16 w-16 items-center justify-center rounded-2xl border text-[var(--color-02)]">
          <Sparkles className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)]">
          /{rawUsername}
        </h1>
        <p className="max-w-md text-base text-[var(--color-05)]">
          {errorMessage ||
            'Trang CV cá nhân này chưa tồn tại hoặc đang được đặt ở chế độ riêng tư.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button asChild variant="outline" className="gap-1.5">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              <span>Quay về Code &amp; Cafe</span>
            </Link>
          </Button>
          <Button asChild className="gap-1.5">
            <Link href="/create-account">
              <UserPlus className="h-4 w-4" />
              <span>Tạo tài khoản &amp; sở hữu /{rawUsername}</span>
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
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <EyeOff className="h-4 w-4 text-amber-500" />
              <span>
                Bản nháp riêng tư — chỉ mình bạn thấy trang /
                {data.user.username} này.
              </span>
            </span>
            <Link
              href="/cv-studio"
              className="font-semibold text-[var(--color-02)] underline"
            >
              Mở CV Studio để công khai
            </Link>
          </div>
        </div>
      )}

      {isOwner && !data.isCustomized && (
        <div className="cv-no-print border-[var(--color-02)]/25 bg-[var(--color-02)]/10 border-b px-4 py-3 text-sm text-[var(--color-01)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--color-02)]" />
              <span>
                Đây là trang CV mặc định từ tài khoản{' '}
                <strong>@{data.user.username}</strong> của bạn. Hãy mở CV Studio
                để tự do sáng chế bố cục, màu sắc và các khối nội dung!
              </span>
            </div>
            <Button asChild size="sm" className="gap-1.5">
              <Link href="/cv-studio">
                <Sparkles className="h-3.5 w-3.5" />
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
