import { createFileRoute } from '@tanstack/react-router';
import React, { lazy, Suspense } from 'react';

import { preloadRouteStylesheets } from '@/lib/preload-css';
import { buildSeoHead } from '@/lib/seo/head';
import { DEFAULT_SITE_URL, getSiteUrl, SITE_NAME } from '@/lib/seo/site';

import minigameMonopolyCss from '@/styles/minigame-monopoly.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';

const LazyMiniGamePage = lazy(
  () => import('@/components/minigame/MiniGamePage'),
);

type MiniGameSearch = {
  room?: string;
  tab?: string;
};

function MiniGameSkeleton() {
  return (
    <section
      aria-label="Đang tải Mini Game Ai là tỷ phú?"
      className="mx-auto flex min-h-[calc(100dvh-140px)] w-full max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="h-52 w-full animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] sm:h-64" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] lg:col-span-7" />
        <div className="h-80 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] lg:col-span-5" />
      </div>
    </section>
  );
}

export const Route = createFileRoute('/mini-game')({
  validateSearch: (search: Record<string, unknown>): MiniGameSearch => ({
    room:
      typeof search.room === 'string' && search.room.trim()
        ? search.room.trim().toUpperCase()
        : undefined,
    tab:
      typeof search.tab === 'string' && search.tab.trim()
        ? search.tab.trim().toLowerCase()
        : undefined,
  }),
  loader: async () => {
    if (typeof window !== 'undefined') {
      await preloadRouteStylesheets([routesExtraCss, minigameMonopolyCss]);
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
    const title = `Mini Game - Ai là tỷ phú? | ${SITE_NAME}`;
    const description =
      'Chơi Cờ Tỷ Phú Việt Nam 40 ô trực tuyến ngay trên trình duyệt với Bot AI thông minh hoặc phòng bạn bè, đầy đủ 15 luật chuẩn quốc tế và Bảng Xếp Hạng Tỷ Phú cho cả Thành viên lẫn Khách.';

    return buildSeoHead({
      title,
      description,
      keywords: [
        'Mini Game',
        'Ai là tỷ phú',
        'Cờ Tỷ Phú Việt Nam',
        'Monopoly Vietnam',
        'Code & Cafe',
        'board game online',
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
  return (
    <Suspense fallback={<MiniGameSkeleton />}>
      <LazyMiniGamePage />
    </Suspense>
  );
}
