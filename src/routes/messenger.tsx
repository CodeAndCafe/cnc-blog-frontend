import { createFileRoute } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import React, { Suspense } from 'react';

import MessengerWorkspace from '@/components/chat/MessengerWorkspace';

type MessengerSearch = {
  c?: string;
};

export const Route = createFileRoute('/messenger')({
  validateSearch: (search: Record<string, unknown>): MessengerSearch => ({
    c: typeof search.c === 'string' && search.c.trim() ? search.c : undefined,
  }),
  head: () => ({
    meta: [
      { title: 'Messenger | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
  }),
  component: MessengerPage,
});

function MessengerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-73px)] items-center justify-center bg-[var(--color-11)] supports-[height:100dvh]:h-[calc(100dvh-73px)]">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--color-02)]" />
        </div>
      }
    >
      <MessengerWorkspace />
    </Suspense>
  );
}
