import { createFileRoute } from '@tanstack/react-router';
import React, { lazy, Suspense } from 'react';

import {
  type MiniGameHubTab,
  type MiniGameSlug,
  isValidMiniGameHubTab,
  isValidMiniGameSlug,
} from '@/lib/minigame/registry';
import { preloadRouteStylesheets } from '@/lib/preload-css';
import { buildSeoHead } from '@/lib/seo/head';
import { DEFAULT_SITE_URL, getSiteUrl, SITE_NAME } from '@/lib/seo/site';

import minigameMonopolyCss from '@/styles/minigame-monopoly.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';

const LazyMiniGamePage = lazy(
  () => import('@/components/minigame/MiniGamePage'),
);

type MiniGameSearch = {
  game?: MiniGameSlug;
  room?: string;
  tab?: MiniGameHubTab;
};

function MiniGameSkeleton() {
  return (
    <section
      aria-label="Đang tải Trung tâm Mini Game"
      className="mx-auto flex min-h-[calc(100dvh-140px)] w-full max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="h-16 w-full animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="h-44 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-44 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
      </div>
      <div className="h-52 w-full animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] sm:h-64" />
    </section>
  );
}

export const Route = createFileRoute('/mini-game')({
  validateSearch: (search: Record<string, unknown>): MiniGameSearch => {
    const rawGame =
      typeof search.game === 'string' ? search.game.trim().toLowerCase() : '';
    const rawRoom = typeof search.room === 'string' ? search.room.trim() : '';
    const rawTab =
      typeof search.tab === 'string' ? search.tab.trim().toLowerCase() : '';
    return {
      game: isValidMiniGameSlug(rawGame) ? rawGame : undefined,
      room: rawRoom ? rawRoom.toUpperCase() : undefined,
      tab: isValidMiniGameHubTab(rawTab) ? rawTab : undefined,
    };
  },
  loaderDeps: ({ search }) => ({ game: search.game }),
  loader: async ({ deps }) => {
    if (typeof window !== 'undefined') {
      const sheets =
        deps.game === 'gunny'
          ? [routesExtraCss]
          : [routesExtraCss, minigameMonopolyCss];
      await preloadRouteStylesheets(sheets);
    }
    return {
      siteUrl: getSiteUrl(),
    };
  },
  staleTime: 5 * 60_000,
  preloadStaleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  head: ({ loaderData }) => {
    const siteUrl = (loaderData?.siteUrl ?? DEFAULT_SITE_URL).replace(
      /\/+$/,
      '',
    );
    const canonicalUrl = `${siteUrl}/mini-game`;
    const title = `Mini Game Arcade - Ai Là Tỷ Phú? & Gunny II | ${SITE_NAME}`;
    const description =
      'Trung tâm Mini Game trực tuyến Code & Cafe: chơi Ai Là Tỷ Phú? (Cờ Tỷ Phú Việt Nam 40 ô 3D/2.5D) và Gunny II: Huyền Thoại Gà (Bắn tọa độ phá địa hình HD, 3 Phó Bản Boss & PvP Online) cùng Bảng Xếp Hạng ELO cho cả Thành viên lẫn Khách.';

    return buildSeoHead({
      title,
      description,
      keywords: [
        'Mini Game',
        'Ai là tỷ phú',
        'Cờ Tỷ Phú Việt Nam',
        'Gunny II Huyền Thoại Gà',
        'Bắn tọa độ online',
        'Monopoly Vietnam',
        'Code & Cafe',
      ],
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      ogUrl: canonicalUrl,
      ogLocale: 'vi_VN',
      ogAlternateLocales: ['en_US', 'ja_JP'],
      image: {
        url: `${siteUrl}/minigames/monopoly/hero-banner.webp`,
        width: 1200,
        height: 630,
        alt: title,
      },
      extraLinks: [
        { rel: 'stylesheet', href: routesExtraCss },
        { rel: 'stylesheet', href: minigameMonopolyCss },
      ],
    });
  },
  component: MiniGameRoutePage,
});

function MiniGameRoutePage() {
  const search = Route.useSearch();
  return (
    <Suspense fallback={<MiniGameSkeleton />}>
      <LazyMiniGamePage
        initialGame={search.game}
        initialTab={search.tab}
        initialRoom={search.room}
      />
    </Suspense>
  );
}
