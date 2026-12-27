import { createFileRoute } from '@tanstack/react-router';

import {
  type MobileAppLocale,
  MOBILE_APP_SEO_META,
} from '@/lib/mobile-app/release';
import { preloadRouteStylesheets } from '@/lib/posts-client-cache';
import { buildSeoHead } from '@/lib/seo/head';
import { buildBreadcrumbJsonLd, buildMobileAppJsonLd } from '@/lib/seo/jsonld';
import { DEFAULT_SITE_URL, SITE_NAME } from '@/lib/seo/site';

import MobileAppClient from '@/components/pages/MobileAppClient';
import { JsonLd } from '@/components/seo/JsonLd';

import {
  type IMobileAppLoaderData,
  getMobileAppDataFn,
} from '@/server/loaders';
import routesExtraCss from '@/styles/routes-extra.css?url';

const OG_LOCALE_MAP: Record<MobileAppLocale, string> = {
  vi: 'vi_VN',
  en: 'en_US',
  ja: 'ja_JP',
};

const BREADCRUMB_LABELS: Record<
  MobileAppLocale,
  { home: string; app: string }
> = {
  vi: { home: 'Trang chủ', app: 'Ứng dụng Mobile' },
  en: { home: 'Home', app: 'Mobile App' },
  ja: { home: 'ホーム', app: 'モバイルアプリ' },
};

export const Route = createFileRoute('/app')({
  loader: async () => {
    if (typeof window === 'undefined') {
      return getMobileAppDataFn();
    }
    const [data] = await Promise.all([
      getMobileAppDataFn(),
      preloadRouteStylesheets([routesExtraCss]),
    ]);
    return data;
  },
  staleTime: 5 * 60_000,
  preloadStaleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  head: ({ loaderData }) => {
    const data = loaderData as IMobileAppLoaderData | undefined;
    const locale: MobileAppLocale = data?.initialLocale ?? 'vi';
    const siteUrl = (data?.siteUrl ?? DEFAULT_SITE_URL).replace(/\/+$/, '');
    const meta = MOBILE_APP_SEO_META[locale] || MOBILE_APP_SEO_META.vi;
    const ogLocale = OG_LOCALE_MAP[locale] || 'vi_VN';
    const canonicalUrl = `${siteUrl}/app`;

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
        alt: `${SITE_NAME} Mobile App (Android APK)`,
      },
      extraLinks: [{ rel: 'stylesheet', href: routesExtraCss }],
    });
  },
  component: MobileAppPage,
});

function MobileAppPage() {
  const { initialLocale, siteUrl, release } = Route.useLoaderData();
  const baseUrl = siteUrl.replace(/\/+$/, '');
  const breadcrumb = BREADCRUMB_LABELS[initialLocale] || BREADCRUMB_LABELS.vi;

  return (
    <>
      <JsonLd
        id="jsonld-mobile-app"
        data={buildMobileAppJsonLd(baseUrl, initialLocale, release)}
      />
      <JsonLd
        id="jsonld-mobile-app-breadcrumb"
        data={buildBreadcrumbJsonLd([
          { name: breadcrumb.home, url: `${baseUrl}/` },
          { name: breadcrumb.app, url: `${baseUrl}/app` },
        ])}
      />
      <MobileAppClient initialLocale={initialLocale} release={release} />
    </>
  );
}
