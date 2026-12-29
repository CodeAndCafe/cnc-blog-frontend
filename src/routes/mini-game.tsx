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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-44 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-44 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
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
    const includeMonopolyCss = !deps.game || deps.game === 'monopoly';
    if (typeof window !== 'undefined') {
      const sheets = includeMonopolyCss
        ? [routesExtraCss, minigameMonopolyCss]
        : [routesExtraCss];
      await preloadRouteStylesheets(sheets);
    }
    return {
      siteUrl: getSiteUrl(),
      includeMonopolyCss,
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
    const includeMonopolyCss = loaderData?.includeMonopolyCss ?? true;
    const canonicalUrl = `${siteUrl}/mini-game`;
    const title = `Mini Game Arcade - Ai Là Tỷ Phú?, Gunny II, UNO HD & Mèo Nổ Đại Chiến HD | ${SITE_NAME}`;
    const description =
      'Trung tâm Mini Game trực tuyến Code & Cafe: chơi Ai Là Tỷ Phú? (Cờ Tỷ Phú Việt Nam 40 ô 3D/2.5D), Gunny II: Huyền Thoại Gà (Bắn tọa độ phá địa hình HD, 3 Phó Bản Boss), UNO Studio-HD (Classic 108 lá, Party Luật Nhà & No Mercy 168 lá) và Mèo Nổ Đại Chiến HD (Exploding Kittens Classic, Imploding & Chaos Pro) cùng Bảng Xếp Hạng ELO cho cả Thành viên lẫn Khách.';

    return buildSeoHead({
      title,
      description,
      keywords: [
        'Mini Game',
        'Ai là tỷ phú',
        'Cờ Tỷ Phú Việt Nam',
        'Gunny II Huyền Thoại Gà',
        'Bắn tọa độ online',
        'UNO Studio-HD',
        'UNO Đại Chiến',
        'UNO No Mercy Online',
        'Mèo Nổ Đại Chiến HD',
        'Exploding Kittens Online',
        'Mèo Nổ Online',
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
      extraLinks: includeMonopolyCss
        ? [
            { rel: 'stylesheet', href: routesExtraCss },
            { rel: 'stylesheet', href: minigameMonopolyCss },
          ]
        : [{ rel: 'stylesheet', href: routesExtraCss }],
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
