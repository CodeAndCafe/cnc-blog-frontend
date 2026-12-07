import type { MetadataRoute } from 'next';
import { unstable_noStore as noStore } from 'next/cache';

import { getSiteUrl } from '@/lib/seo/site';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  noStore();
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/login',
          '/create-account',
          '/forgot-password',
          '/auth/',
          '/cv-studio',
          '/new-post',
          '/interviews',
          '/messenger',
          '/api/',
          '/runtime-env.js',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
