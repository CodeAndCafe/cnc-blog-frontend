import { createFileRoute } from '@tanstack/react-router';

import type { AboutLocale } from '@/lib/about/meta';
import { preloadRouteStylesheets } from '@/lib/preload-css';
import { buildSeoHead } from '@/lib/seo/head';
import { buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { buildAboutPageJsonLd } from '@/lib/seo/jsonld-about';
import { DEFAULT_SITE_URL, SITE_NAME } from '@/lib/seo/site';

import AboutClient from '@/components/pages/AboutClient';
import { JsonLd } from '@/components/seo/JsonLd';

import { type IAboutLoaderData, getAboutDataFn } from '@/server/loaders';
import aboutCss from '@/styles/about.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';

const OG_LOCALE_MAP: Record<AboutLocale, string> = {
  vi: 'vi_VN',
  en: 'en_US',
  ja: 'ja_JP',
};

const BREADCRUMB_LABELS: Record<AboutLocale, { home: string; about: string }> =
  {
    vi: { home: 'Trang chủ', about: 'Giới thiệu' },
    en: { home: 'Home', about: 'About' },
    ja: { home: 'ホーム', about: 'チーム紹介' },
  };

export const Route = createFileRoute('/about')({
  loader: async () => {
    if (typeof window === 'undefined') {
      return getAboutDataFn();
    }
    const [data] = await Promise.all([
      getAboutDataFn(),
      preloadRouteStylesheets([routesExtraCss, aboutCss]),
    ]);
    return data;
  },
  staleTime: 5 * 60_000,
  preloadStaleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  head: ({ loaderData }) => {
    const data = loaderData as IAboutLoaderData | undefined;
    const locale: AboutLocale = data?.initialLocale ?? 'vi';
    const siteUrl = (data?.siteUrl ?? DEFAULT_SITE_URL).replace(/\/+$/, '');
    const meta = data?.seoMeta ?? {
      title: 'About Code & Cafe Engineering Team',
      description: 'Code & Cafe engineering team, interactive labs, and 3D architecture.',
      keywords: ['Code & Cafe', 'Engineering Team'],
    };
    const ogLocale = OG_LOCALE_MAP[locale] || 'vi_VN';
    const canonicalUrl = `${siteUrl}/about`;

    return buildSeoHead({
      title: meta.title,
      description: meta.description,
      keywords: meta.keywords,
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      ogUrl: canonicalUrl,
      ogLocale,
      ogAlternateLocales: Object.values(OG_LOCALE_MAP).filter(
        (value) => value !== ogLocale,
      ),
      image: {
        url: `${siteUrl}/brand/og-default.png`,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} Engineering Team`,
      },
      extraLinks: [
        { rel: 'stylesheet', href: routesExtraCss },
        { rel: 'stylesheet', href: aboutCss },
      ],
    });
  },
  component: AboutPage,
});

function AboutPage() {
  const { initialLocale, initialTeam, siteUrl } = Route.useLoaderData();
  const baseUrl = siteUrl.replace(/\/+$/, '');
  const breadcrumb = BREADCRUMB_LABELS[initialLocale] || BREADCRUMB_LABELS.vi;

  return (
    <>
      <JsonLd
        id="jsonld-about-page"
        data={buildAboutPageJsonLd(baseUrl, initialLocale, initialTeam)}
      />
      <JsonLd
        id="jsonld-about-breadcrumb"
        data={buildBreadcrumbJsonLd([
          { name: breadcrumb.home, url: `${baseUrl}/` },
          { name: breadcrumb.about, url: `${baseUrl}/about` },
        ])}
      />
      <AboutClient initialLocale={initialLocale} initialTeam={initialTeam} />
    </>
  );
}
