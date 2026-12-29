import { createFileRoute } from '@tanstack/react-router';

import {
  fetchPostsServer,
  fetchPublicCvIndexServer,
} from '@/lib/seo/server-fetch';
import {
  getSiteUrl,
  isReservedUsername,
  resolveAbsoluteMediaUrl,
} from '@/lib/seo/site';

import type { IPostItem } from '@/types/model/posts';

const SITEMAP_POST_PAGE_SIZE = 100;
const SITEMAP_MAX_POST_PAGES = 50;
const SITEMAP_MAX_URLS = 50000;

interface SitemapEntry {
  url: string;
  lastModified?: Date;
  changeFrequency: 'daily' | 'weekly' | 'monthly';
  priority: number;
  image?: {
    loc: string;
    title?: string;
  };
}

function toValidDate(raw?: string | null): Date | undefined {
  if (!raw) return undefined;
  const timestamp = Date.parse(raw);
  if (!Number.isFinite(timestamp)) {
    return undefined;
  }
  return new Date(timestamp);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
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

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const siteUrl = getSiteUrl();

        const [posts, cvEntries] = await Promise.all([
          fetchAllActivePostsForSitemap(),
          fetchPublicCvIndexServer(),
        ]);

        const latestPostModified = posts
          .map((post) => {
            const p = post as IPostItem & { updatedAt?: string };
            return toValidDate(p.updatedAt || p.createdAt);
          })
          .filter((d): d is Date => Boolean(d))
          .sort((a, b) => b.getTime() - a.getTime())[0];

        const entries: SitemapEntry[] = [
          {
            url: `${siteUrl}/`,
            ...(latestPostModified ? { lastModified: latestPostModified } : {}),
            changeFrequency: 'daily',
            priority: 1.0,
          },
          {
            url: `${siteUrl}/about`,
            changeFrequency: 'monthly',
            priority: 0.7,
          },
          {
            url: `${siteUrl}/app`,
            changeFrequency: 'weekly',
            priority: 0.85,
          },
          {
            url: `${siteUrl}/mini-game`,
            changeFrequency: 'weekly',
            priority: 0.85,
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
          const imageLoc = resolveAbsoluteMediaUrl(post.image);

          entries.push({
            url: `${siteUrl}/blogs/${encodeURIComponent(slug)}`,
            ...(lastModified ? { lastModified } : {}),
            changeFrequency: 'weekly',
            priority: 0.9,
            ...(imageLoc
              ? {
                  image: {
                    loc: imageLoc,
                    title: post.title?.trim() || undefined,
                  },
                }
              : {}),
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

        const urlsXml = entries
          .map((entry) => {
            const parts = [`    <loc>${escapeXml(entry.url)}</loc>`];
            if (entry.lastModified) {
              parts.push(
                `    <lastmod>${entry.lastModified.toISOString()}</lastmod>`,
              );
            }
            parts.push(`    <changefreq>${entry.changeFrequency}</changefreq>`);
            parts.push(`    <priority>${entry.priority.toFixed(1)}</priority>`);
            if (entry.image) {
              const imgParts = [
                `      <image:loc>${escapeXml(entry.image.loc)}</image:loc>`,
              ];
              if (entry.image.title) {
                imgParts.push(
                  `      <image:title>${escapeXml(entry.image.title)}</image:title>`,
                );
              }
              parts.push(
                `    <image:image>\n${imgParts.join('\n')}\n    </image:image>`,
              );
            }
            return `  <url>\n${parts.join('\n')}\n  </url>`;
          })
          .join('\n');

        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
          urlsXml,
          '</urlset>',
          '',
        ].join('\n');

        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=300, s-maxage=300',
          },
        });
      },
    },
  },
});
