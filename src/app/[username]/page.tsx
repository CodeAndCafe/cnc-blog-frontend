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

interface PublicCvPageProps {
  params: {
    username: string;
  };
}

export default function PublicCvPage({ params }: PublicCvPageProps) {
  const rawUsername = decodeURIComponent(params.username || '').trim();
  const [cookies] = useCookies(['userId', 'username']);
  const [data, setData] = useState<ICvEnvelopeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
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
          setData(res);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setData(null);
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
  }, [rawUsername]);

  const isOwner = Boolean(
    data?.isOwner ||
      (mounted &&
        data &&
        ((cookies.userId &&
          String(cookies.userId) === String(data.user.id)) ||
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
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border-color-01)]/25 bg-[var(--color-02)]/10 text-[var(--color-02)]">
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
          <Link href="/">
            <Button variant="outline" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" />
              <span>Quay về CNC Blog</span>
            </Button>
          </Link>
          <Link href="/create-account">
            <Button className="gap-1.5">
              <UserPlus className="h-4 w-4" />
              <span>Tạo tài khoản & sở hữu /{rawUsername}</span>
            </Button>
          </Link>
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
                Bản nháp riêng tư — chỉ mình bạn thấy trang /{data.user.username}{' '}
                này.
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
        <div className="cv-no-print border-b border-[var(--color-02)]/25 bg-[var(--color-02)]/10 px-4 py-3 text-sm text-[var(--color-01)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--color-02)]" />
              <span>
                Đây là trang CV mặc định từ tài khoản{' '}
                <strong>@{data.user.username}</strong> của bạn. Hãy mở CV Studio
                để tự do sáng chế bố cục, màu sắc và các khối nội dung!
              </span>
            </div>
            <Link href="/cv-studio">
              <Button size="sm" className="gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Tự do sáng chế CV</span>
              </Button>
            </Link>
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
