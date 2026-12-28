import { createFileRoute } from '@tanstack/react-router';

import { getSiteUrl } from '@/lib/seo/site';

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: async () => {
        const siteUrl = getSiteUrl();
        const body = [
          'User-agent: *',
          'Allow: /',
          'Disallow: /login',
          'Disallow: /create-account',
          'Disallow: /forgot-password',
          'Disallow: /reset-password',
          'Disallow: /verify-email',
          'Disallow: /auth/',
          'Disallow: /cv-studio',
          'Disallow: /new-post',
          'Disallow: /blogs/*/edit',
          'Disallow: /interviews',
          'Disallow: /messenger',
          'Disallow: /api/',
          'Disallow: /runtime-env.js',
          '',
          `Sitemap: ${siteUrl}/sitemap.xml`,
          `Host: ${siteUrl}`,
          '',
        ].join('\n');

        return new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=300, s-maxage=300',
          },
        });
      },
    },
  },
});
