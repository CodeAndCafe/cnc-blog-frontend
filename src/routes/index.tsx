import { createFileRoute } from '@tanstack/react-router';
import { useEffect } from 'react';

import { type SeoLinkTag, buildSeoHead } from '@/lib/seo/head';
import { buildHomeCollectionJsonLd } from '@/lib/seo/jsonld-root';
import {
  DEFAULT_SITE_URL,
  normalizeSeoLocale,
  SITE_METADATA_BY_LOCALE,
} from '@/lib/seo/site';

import HomeClient from '@/components/pages/HomeClient';
import { JsonLd } from '@/components/seo/JsonLd';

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
  staleTime: 30_000,
  preloadStaleTime: 60_000,
  gcTime: 10 * 60_000,
  pendingMs: 120,
  pendingMinMs: 200,
  loader: async ({ deps }) => {
    if (typeof window === 'undefined') {
      return getHomeDataFn({ data: { page: deps.page, slim: true } });
    }
    const { loadHomeDataClient } = await import('@/lib/posts-client-cache');
    return loadHomeDataClient(deps.page, () =>
      getHomeDataFn({ data: { page: deps.page } }),
    );
  },
  head: ({ loaderData }) => {
    const data = loaderData as IHomeLoaderData | undefined;
    const page = data?.initialPage ?? 1;
    const totalPages = Math.max(1, data?.initialTotalPages ?? 1);
    const locale = normalizeSeoLocale(data?.initialLocale);
    const localeMeta =
      SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi;
    const siteUrl = (data?.siteUrl ?? DEFAULT_SITE_URL).replace(/\/+$/, '');
    const canonicalPath = page > 1 ? `/?page=${page}` : '/';
    const canonicalUrl = `${siteUrl}${canonicalPath}`;
    const defaultTitle = localeMeta.title;
    const description =
      page > 1
        ? `${localeMeta.description} (${localeMeta.pageLabel(page)})`
        : localeMeta.description;

    const paginationLinks: SeoLinkTag[] = [];
    if (page > 1) {
      const prevHref =
        page === 2 ? `${siteUrl}/` : `${siteUrl}/?page=${page - 1}`;
      paginationLinks.push({ rel: 'prev', href: prevHref });
    }
    if (page < totalPages) {
      paginationLinks.push({
        rel: 'next',
        href: `${siteUrl}/?page=${page + 1}`,
      });
    }

    return buildSeoHead({
      title:
        page > 1
          ? `${defaultTitle} - ${localeMeta.pageLabel(page)}`
          : defaultTitle,
      titleTemplate: false,
      description,
      keywords: localeMeta.keywords,
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      ogUrl: canonicalUrl,
      ogLocale: localeMeta.ogLocale,
      ogAlternateLocales: localeMeta.alternateLocales,
      image: {
        url: `${siteUrl}/brand/og-default.png`,
        width: 1200,
        height: 630,
        alt: defaultTitle,
      },
      extraLinks: paginationLinks.length > 0 ? paginationLinks : undefined,
    });
  },
  component: HomePage,
});

function HomePage() {
  const data = Route.useLoaderData();

  useEffect(() => {
    void import('@/lib/posts-client-cache').then(({ seedHomeLoaderCache }) => {
      seedHomeLoaderCache(data);
    });
  }, [data]);

  const baseUrl = (data.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const locale = normalizeSeoLocale(data.initialLocale);
  const collectionPosts = data.initialPosts ?? data.initialRecentPosts ?? [];

  return (
    <>
      {collectionPosts.length > 0 && (
        <JsonLd
          id="jsonld-home-collection"
          data={buildHomeCollectionJsonLd(
            collectionPosts,
            baseUrl,
            data.initialPage,
            locale,
          )}
        />
      )}
      <HomeClient
        initialRecentPosts={data.initialRecentPosts}
        initialPosts={data.initialPosts}
        initialPage={data.initialPage}
        initialTotalPages={data.initialTotalPages}
        initialLocale={data.initialLocale}
        ssrTrimmed={data.ssrTrimmed}
      />
    </>
  );
}
