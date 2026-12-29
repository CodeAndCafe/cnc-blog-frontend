import { createRouter } from '@tanstack/react-router';
import React from 'react';

import { routeTree } from './routeTree.gen';

function DefaultRoutePending() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-5 px-4 py-8 sm:px-6 lg:px-12"
    >
      <div className="h-8 w-56 animate-pulse rounded-lg bg-[var(--surface-media-placeholder)]" />
      <div className="h-44 w-full animate-pulse rounded-2xl bg-[var(--surface-media-placeholder)]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-32 animate-pulse rounded-xl bg-[var(--surface-media-placeholder)]" />
        <div className="h-32 animate-pulse rounded-xl bg-[var(--surface-media-placeholder)]" />
        <div className="h-32 animate-pulse rounded-xl bg-[var(--surface-media-placeholder)]" />
      </div>
    </main>
  );
}

export function getRouter() {
  return createRouter({
    routeTree,
    defaultPreload: 'intent',
    defaultPreloadDelay: 50,
    defaultStaleTime: 60_000,
    defaultPreloadStaleTime: 60_000,
    defaultGcTime: 10 * 60_000,
    defaultPendingMs: 120,
    defaultPendingMinMs: 200,
    defaultPendingComponent: DefaultRoutePending,
    scrollRestoration: true,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
