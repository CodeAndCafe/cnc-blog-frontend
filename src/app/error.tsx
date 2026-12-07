'use client';

import { ArrowLeft, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset?: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-[var(--color-02)]">
        Error
      </p>
      <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
        Something went wrong!
      </h1>
      <p className="max-w-md text-base text-[var(--color-05)]">
        An unexpected error occurred while loading this page. Please try again
        or return to the homepage.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {reset && (
          <Button type="button" onClick={reset} className="gap-2">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Try Again</span>
          </Button>
        )}
        <Button asChild variant="outline" className="gap-2">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return Home</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
