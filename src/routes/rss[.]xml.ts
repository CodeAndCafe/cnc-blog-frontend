import { createFileRoute } from '@tanstack/react-router';

import { fetchPostsServer } from '@/lib/seo/server-fetch';
import {
  getSiteUrl,
  resolveAbsoluteMediaUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

import type { IPostItem } from '@/types/model/posts';

const RSS_MAX_ITEMS = 30;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822Date(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return undefined;
  return new Date(ms).toUTCString();
}

function guessImageMimeType(url: string): string {
  let pathname = url;
  try {
    pathname = new URL(url, 'https://codeandcafe.com').pathname;
  } catch {
    pathname = url.split(/[?#]/, 1)[0] ?? url;
  }
  const lower = pathname.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.avif')) return 'image/avif';
  return 'image/jpeg';
}

export const Route = createFileRoute('/rss.xml')({
  server: {
    handlers: {
      GET: async () => {
        const siteUrl = getSiteUrl();
        const postList = await fetchPostsServer(1, RSS_MAX_ITEMS);
        const seenSlugs = new Set<string>();
        const posts = (postList?.posts ?? []).filter((post) => {
          const meta = post as IPostItem & { deleted?: boolean };
          const slug = typeof post.slug === 'string' ? post.slug.trim() : '';
          if (meta.deleted || !slug || seenSlugs.has(slug)) {
            return false;
          }
          seenSlugs.add(slug);
          return true;
        });

        const latestPostDate = posts
          .map((post) => {
            const p = post as IPostItem & { updatedAt?: string };
            return Date.parse(p.updatedAt || p.createdAt || '');
          })
          .filter((ms) => Number.isFinite(ms))
          .sort((a, b) => b - a)[0];

        const lastBuildDate = Number.isFinite(latestPostDate)
          ? new Date(latestPostDate).toUTCString()
          : new Date().toUTCString();

        const itemsXml = posts
          .map((post) => {
            const slug = (post.slug || '').trim();
            const postUrl = `${siteUrl}/blogs/${encodeURIComponent(slug)}`;
            const postExtra = post as IPostItem & {
              content?: string;
              author?: string;
            };
            const description = truncateDescription(
              stripHtml(post.description) ||
                stripHtml(postExtra.content) ||
                SITE_DESCRIPTION,
              280,
            );
            const pubDate = toRfc822Date(post.createdAt);
            const authorName =
              post.authorProfile?.fullName?.trim() ||
              post.authorProfile?.username?.trim() ||
              postExtra.author?.trim() ||
              SITE_NAME;
            const imageUrl = resolveAbsoluteMediaUrl(post.image);
            const categoriesXml = (post.categories || [])
              .map((cat) => cat.trim())
              .filter(Boolean)
              .map((cat) => `      <category>${escapeXml(cat)}</category>`)
              .join('\n');

            const parts = [
              `      <title>${escapeXml(post.title)}</title>`,
              `      <link>${escapeXml(postUrl)}</link>`,
              `      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>`,
              `      <description>${escapeXml(description)}</description>`,
              `      <author>${escapeXml(authorName)}</author>`,
            ];
            if (pubDate) {
              parts.push(`      <pubDate>${escapeXml(pubDate)}</pubDate>`);
            }
            if (categoriesXml) {
              parts.push(categoriesXml);
            }
            if (imageUrl) {
              parts.push(
                `      <enclosure url="${escapeXml(imageUrl)}" type="${guessImageMimeType(imageUrl)}" length="0" />`,
              );
            }

            return `    <item>\n${parts.join('\n')}\n    </item>`;
          })
          .join('\n');

        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
          '  <channel>',
          `    <title>${escapeXml(SITE_NAME)}</title>`,
          `    <link>${escapeXml(`${siteUrl}/`)}</link>`,
          `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
          '    <language>vi-VN</language>',
          `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
          `    <atom:link href="${escapeXml(`${siteUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
          itemsXml,
          '  </channel>',
          '</rss>',
          '',
        ].join('\n');

        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/rss+xml; charset=utf-8',
            'Cache-Control': 'public, max-age=300, s-maxage=300',
          },
        });
      },
    },
  },
});
