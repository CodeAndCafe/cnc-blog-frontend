import type { Metadata } from 'next';

import {
  fetchPostsServer,
  fetchRecentPostsServer,
} from '@/lib/seo/server-fetch';
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  toAbsoluteUrl,
} from '@/lib/seo/site';

import HomeClient from './HomeClient';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams?: {
    page?: string | string[];
  };
}

function parsePageParam(raw?: string | string[]): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return 1;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return parsed;
}

export async function generateMetadata({
  searchParams,
}: HomePageProps): Promise<Metadata> {
  const page = parsePageParam(searchParams?.page);
  const canonicalPath = page > 1 ? `/?page=${page}` : '/';
  const canonicalUrl = toAbsoluteUrl(canonicalPath);
  const defaultTitle = `${SITE_NAME} — ${SITE_TAGLINE}`;
  const ogTitle =
    page > 1 ? `Blog — Page ${page} | ${SITE_NAME}` : defaultTitle;
  const description =
    page > 1 ? `${SITE_DESCRIPTION} (Page ${page})` : SITE_DESCRIPTION;

  return {
    title: page > 1 ? `Blog — Page ${page}` : { absolute: defaultTitle },
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName: SITE_NAME,
      title: ogTitle,
      description,
      images: [
        {
          url: '/brand/og-default.png',
          width: 1200,
          height: 630,
          alt: defaultTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description,
      images: ['/brand/og-default.png'],
    },
  };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const page = parsePageParam(searchParams?.page);
  const [recentPosts, postsResult] = await Promise.all([
    fetchRecentPostsServer(3),
    fetchPostsServer(page, 6),
  ]);

  const initialPosts = postsResult ? postsResult.posts : null;
  const initialRecentPosts =
    postsResult !== null || recentPosts.length > 0 ? recentPosts : null;
  const initialTotalPages = postsResult
    ? Math.max(
        1,
        postsResult.totalPage || Math.ceil((postsResult.totalPosts || 0) / 6),
      )
    : 1;

  return (
    <HomeClient
      initialRecentPosts={initialRecentPosts}
      initialPosts={initialPosts}
      initialPage={page}
      initialTotalPages={initialTotalPages}
    />
  );
}
