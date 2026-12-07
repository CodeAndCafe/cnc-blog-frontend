import type { MetadataRoute } from 'next';
import { unstable_noStore as noStore } from 'next/cache';

import {
  fetchPostsServer,
  fetchPublicCvIndexServer,
} from '@/lib/seo/server-fetch';
import { getSiteUrl, isReservedUsername } from '@/lib/seo/site';

import type { IPostItem } from '@/types/model/posts';

export const dynamic = 'force-dynamic';

const SITEMAP_POST_PAGE_SIZE = 100;
const SITEMAP_MAX_POST_PAGES = 50;
const SITEMAP_MAX_URLS = 50000;

function toValidDate(raw?: string | null): Date | undefined {
  if (!raw) return undefined;
  const timestamp = Date.parse(raw);
  if (!Number.isFinite(timestamp)) {
    return undefined;
  }
  return new Date(timestamp);
}

async function fetchAllActivePostsForSitemap(): Promise<IPostItem[]> {
  const collected: IPostItem[] = [];
  const seenSlugs = new Set<string>();

  for (let page = 1; page <= SITEMAP_MAX_POST_PAGES; page += 1) {
    const response = await fetchPostsServer(page, SITEMAP_POST_PAGE_SIZE);
    if (!response || response.posts.length === 0) {
      break;
    }

    let addedOnPage = 0;
    for (const post of response.posts) {
      const postMeta = post as IPostItem & { deleted?: boolean };
      if (postMeta.deleted) {
        continue;
      }

      const slug = typeof post.slug === 'string' ? post.slug.trim() : '';
      if (!slug || seenSlugs.has(slug)) {
        continue;
      }

      seenSlugs.add(slug);
      collected.push(post);
      addedOnPage += 1;
    }

    if (addedOnPage === 0 || page >= response.totalPage) {
      break;
    }
  }

  return collected;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  noStore();
  const siteUrl = getSiteUrl();

  const [posts, cvEntries] = await Promise.all([
    fetchAllActivePostsForSitemap(),
    fetchPublicCvIndexServer(),
  ]);

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/about`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];

  for (const post of posts) {
    if (entries.length >= SITEMAP_MAX_URLS) {
      break;
    }

    const slug = post.slug?.trim();
    if (!slug) {
      continue;
    }

    const postWithUpdated = post as IPostItem & { updatedAt?: string };
    const lastModified = toValidDate(
      postWithUpdated.updatedAt || post.createdAt,
    );

    entries.push({
      url: `${siteUrl}/blogs/${encodeURIComponent(slug)}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: 'weekly',
      priority: 0.85,
    });
  }

  const seenUsernames = new Set<string>();
  for (const cv of cvEntries) {
    if (entries.length >= SITEMAP_MAX_URLS) {
      break;
    }

    const username = cv.username?.trim();
    if (!username || isReservedUsername(username)) {
      continue;
    }

    const normalizedKey = username.toLowerCase();
    if (seenUsernames.has(normalizedKey)) {
      continue;
    }
    seenUsernames.add(normalizedKey);

    const lastModified = toValidDate(cv.updatedAt);

    entries.push({
      url: `${siteUrl}/${encodeURIComponent(username)}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }

  return entries;
}
