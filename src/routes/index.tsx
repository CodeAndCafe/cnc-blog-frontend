import { createFileRoute } from '@tanstack/react-router';

import { buildSeoHead } from '@/lib/seo/head';
import {
  DEFAULT_SITE_URL,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from '@/lib/seo/site';

import HomeClient from '@/components/pages/HomeClient';

import { type IHomeLoaderData, getHomeDataFn } from '@/server/loaders';

interface HomeSearch {
  page?: number;
}

function parsePageParam(raw: unknown): number | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed) || parsed <= 1) {
    return undefined;
  }
  return parsed;
}

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): HomeSearch => {
    const page = parsePageParam(search.page);
    return page ? { page } : {};
  },
  loaderDeps: ({ search }) => ({
    page: search.page ?? 1,
  }),
  loader: ({ deps }) => getHomeDataFn({ data: { page: deps.page } }),
  head: ({ loaderData }) => {
    const data = loaderData as IHomeLoaderData | undefined;
    const page = data?.initialPage ?? 1;
    const siteUrl = (data?.siteUrl ?? DEFAULT_SITE_URL).replace(/\/+$/, '');
    const canonicalPath = page > 1 ? `/?page=${page}` : '/';
    const canonicalUrl = `${siteUrl}${canonicalPath}`;
    const defaultTitle = `${SITE_NAME} — ${SITE_TAGLINE}`;
    const description =
      page > 1 ? `${SITE_DESCRIPTION} (Page ${page})` : SITE_DESCRIPTION;

    return buildSeoHead({
      title: page > 1 ? `Blog — Page ${page}` : defaultTitle,
      titleTemplate: page > 1,
      description,
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      ogUrl: canonicalUrl,
      image: {
        url: `${siteUrl}/brand/og-default.png`,
        width: 1200,
        height: 630,
        alt: defaultTitle,
      },
    });
  },
  component: HomePage,
});

function HomePage() {
  const data = Route.useLoaderData();

  return (
    <HomeClient
      initialRecentPosts={data.initialRecentPosts}
      initialPosts={data.initialPosts}
      initialPage={data.initialPage}
      initialTotalPages={data.initialTotalPages}
    />
  );
}
