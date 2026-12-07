'use client';

import { Sparkles, UserCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useSelector } from 'react-redux';

import '@/styles/about.scss';

import { Button } from '@/components/ui/button';

import { isValidUuid } from '@/utils/auth';

import { IUserState } from '@/types/store';

export default function AboutClient() {
  const userId = useSelector((state: IUserState) => state.user.userId);
  const storeUsername = useSelector((state: IUserState) => state.user.username);
  const [cookies] = useCookies(['userId', 'username']);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const rawUserId = mounted ? cookies.userId || userId : null;
  const resolvedUserId =
    rawUserId !== null &&
    rawUserId !== undefined &&
    isValidUuid(String(rawUserId))
      ? String(rawUserId)
      : null;
  const resolvedUsername =
    mounted && resolvedUserId
      ? (cookies.username as string | undefined) || storeUsername || undefined
      : undefined;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-6 py-14 text-center">
      <div className="w-full space-y-4">
        <h1 className="border-[var(--border-color-01)]/30 scroll-m-20 border-b pb-4 text-3xl font-semibold tracking-tight md:text-4xl">
          Welcome to Code &amp; Cafe!
        </h1>
        <p className="mx-auto max-w-xl text-base leading-7 text-[var(--color-05)] md:text-lg">
          Code &amp; Cafe is where engineers brew ideas, share software
          engineering stories, and turn their personal account into an
          interactive developer CV at{' '}
          <span className="font-medium text-[var(--color-02)]">
            /&lt;username&gt;
          </span>
          .
        </p>
      </div>

      <blockquote className="my-2 border-l-2 border-[var(--color-02)] pl-6 text-left text-lg italic text-[var(--color-01)]">
        &ldquo;Code can&apos;t lie, comments can&rdquo; 🐧
      </blockquote>

      {resolvedUserId && (
        <section className="border-[var(--border-color-01)]/30 mt-4 w-full max-w-md space-y-4 rounded-xl border p-6">
          <h2 className="text-lg font-semibold text-[var(--color-01)]">
            Thông Tin Người Dùng &amp; CV Cá Nhân
          </h2>
          <div className="space-y-1.5 text-sm text-[var(--color-05)]">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span>User ID:</span>
              <span className="font-mono break-all text-xs text-[var(--color-01)]">
                {resolvedUserId}
              </span>
            </div>
            {resolvedUsername && (
              <div>
                Public CV:{' '}
                <Link
                  href={`/${encodeURIComponent(resolvedUsername)}`}
                  className="font-medium text-[var(--color-02)] hover:underline"
                >
                  /{resolvedUsername}
                </Link>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Button asChild className="gap-1.5">
              <Link href="/cv-studio">
                <Sparkles className="h-4 w-4" />
                <span>CV Studio</span>
              </Link>
            </Button>
            {resolvedUsername && (
              <Button asChild variant="outline" className="gap-1.5">
                <Link href={`/${encodeURIComponent(resolvedUsername)}`}>
                  <UserCircle2 className="h-4 w-4" />
                  <span>Xem CV của tôi</span>
                </Link>
              </Button>
            )}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Button asChild variant="outline">
          <Link href="/">Back to Blog</Link>
        </Button>
        {!resolvedUserId && (
          <Button asChild className="gap-1.5">
            <Link href="/cv-studio">
              <Sparkles className="h-4 w-4" />
              <span>Make Your Account Your CV</span>
            </Link>
          </Button>
        )}
      </div>
    </main>
  );
}
