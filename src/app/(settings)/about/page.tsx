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

export default function About() {
  const userId = useSelector((state: IUserState) => state.user.userId);
  const storeUsername = useSelector((state: IUserState) => state.user.username);
  const [cookies] = useCookies(['userId', 'username']);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const rawUserId = mounted ? cookies.userId || userId : null;
  const resolvedUserId =
    rawUserId !== null && rawUserId !== undefined && isValidUuid(String(rawUserId))
      ? String(rawUserId)
      : null;
  const resolvedUsername =
    mounted && resolvedUserId
      ? (cookies.username as string | undefined) || storeUsername || undefined
      : undefined;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-6 py-14 text-center">
      <div className="w-full space-y-4">
        <h1 className="scroll-m-20 border-b border-[var(--border-color-01)]/30 pb-4 text-3xl font-semibold tracking-tight md:text-4xl">
          Welcome to our Blog!
        </h1>
        <p className="mx-auto max-w-xl text-base leading-7 text-[var(--color-05)] md:text-lg">
          This is a blog where you can read about Code Exp, publish your
          stories, and turn your personal account into an interactive CV at{' '}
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
        <section className="mt-4 w-full max-w-md space-y-4 rounded-xl border border-[var(--border-color-01)]/30 p-6">
          <h2 className="text-lg font-semibold text-[var(--color-01)]">
            Thông Tin Người Dùng & CV Cá Nhân
          </h2>
          <div className="space-y-1.5 text-sm text-[var(--color-05)]">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span>User ID:</span>
              <span className="break-all font-mono text-xs text-[var(--color-01)]">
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
            <Link href="/cv-studio">
              <Button className="gap-1.5">
                <Sparkles className="h-4 w-4" />
                <span>CV Studio</span>
              </Button>
            </Link>
            {resolvedUsername && (
              <Link href={`/${encodeURIComponent(resolvedUsername)}`}>
                <Button variant="outline" className="gap-1.5">
                  <UserCircle2 className="h-4 w-4" />
                  <span>Xem CV của tôi</span>
                </Button>
              </Link>
            )}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link href="/">
          <Button variant="outline">Back to Blog</Button>
        </Link>
        {!resolvedUserId && (
          <Link href="/cv-studio">
            <Button className="gap-1.5">
              <Sparkles className="h-4 w-4" />
              <span>Make Your Account Your CV</span>
            </Button>
          </Link>
        )}
      </div>
    </main>
  );
}
