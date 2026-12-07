import type { Metadata } from 'next';

import { buildAboutPageJsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { getSiteUrl, SITE_NAME, toAbsoluteUrl } from '@/lib/seo/site';

import { JsonLd } from '@/components/seo/JsonLd';

import AboutClient from './AboutClient';

export const dynamic = 'force-dynamic';

const ABOUT_DESCRIPTION =
  'Learn about Code & Cafe — Brewing Ideas. Building Futures. A technical blog and interactive developer CV platform.';

export const metadata: Metadata = {
  title: 'About',
  description: ABOUT_DESCRIPTION,
  alternates: {
    canonical: '/about',
  },
  openGraph: {
    type: 'website',
    url: '/about',
    siteName: SITE_NAME,
    title: `About | ${SITE_NAME}`,
    description: ABOUT_DESCRIPTION,
    images: [
      {
        url: '/brand/og-default.png',
        width: 1200,
        height: 630,
        alt: `About ${SITE_NAME}`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `About | ${SITE_NAME}`,
    description: ABOUT_DESCRIPTION,
    images: ['/brand/og-default.png'],
  },
};

export default function AboutPage() {
  const siteUrl = getSiteUrl();

  return (
    <>
      <JsonLd id="jsonld-about-page" data={buildAboutPageJsonLd(siteUrl)} />
      <JsonLd
        id="jsonld-about-breadcrumb"
        data={buildBreadcrumbJsonLd([
          { name: 'Home', url: toAbsoluteUrl('/') },
          { name: 'About', url: toAbsoluteUrl('/about') },
        ])}
      />
      <AboutClient />
    </>
  );
}
