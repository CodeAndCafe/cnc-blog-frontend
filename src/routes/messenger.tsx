import { createFileRoute } from '@tanstack/react-router';
import React, { Suspense } from 'react';

import { MessengerWorkspaceSkeleton } from '@/components/chat/messenger/MessengerEmptyState';
import MessengerWorkspace from '@/components/chat/MessengerWorkspace';

import routesExtraCss from '@/styles/routes-extra.css?url';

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
    links: [{ rel: 'stylesheet', href: routesExtraCss }],
  }),
  component: MessengerPage,
});

function MessengerPage() {
  return (
    <Suspense fallback={<MessengerWorkspaceSkeleton />}>
      <MessengerWorkspace />
    </Suspense>
  );
}
