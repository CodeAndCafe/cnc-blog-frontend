import type { Metadata } from 'next';
import { cookies } from 'next/headers';

import {
  type AboutLocale,
  type IAboutTeamPayload,
  ABOUT_METADATA,
  normalizeAboutLocale,
  sanitizeCvForAbout,
  TEAM_USERNAMES,
} from '@/lib/about/team-data';
import { buildAboutPageJsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { fetchPublicCvServer } from '@/lib/seo/server-fetch';
import { getSiteUrl, SITE_NAME, toAbsoluteUrl } from '@/lib/seo/site';

import { JsonLd } from '@/components/seo/JsonLd';

import AboutClient from './AboutClient';

export const dynamic = 'force-dynamic';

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

function resolveInitialAboutLocale(): AboutLocale {
  const cookieStore = cookies();
  const raw =
    cookieStore.get('locale')?.value ||
    cookieStore.get('i18next')?.value ||
    cookieStore.get('NEXT_LOCALE')?.value;
  return normalizeAboutLocale(raw);
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveInitialAboutLocale();
  const meta = ABOUT_METADATA[locale];
  const ogLocale = OG_LOCALE_MAP[locale];

  return {
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
    alternates: {
      canonical: '/about',
    },
    openGraph: {
      type: 'website',
      url: '/about',
      locale: ogLocale,
      alternateLocale: Object.values(OG_LOCALE_MAP).filter(
        (value) => value !== ogLocale,
      ),
      siteName: SITE_NAME,
      title: `${meta.title} | ${SITE_NAME}`,
      description: meta.description,
      images: [
        {
          url: '/brand/og-default.png',
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} Engineering Team`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${meta.title} | ${SITE_NAME}`,
      description: meta.description,
      images: ['/brand/og-default.png'],
    },
  };
}

async function fetchAboutTeamServer(): Promise<IAboutTeamPayload> {
  const [phuocRes, nguyenRes, hieuRes] = await Promise.allSettled([
    fetchPublicCvServer(TEAM_USERNAMES.phuoc),
    fetchPublicCvServer(TEAM_USERNAMES.nguyen),
    fetchPublicCvServer(TEAM_USERNAMES.hieu),
  ]);

  return {
    phuoc: sanitizeCvForAbout(
      TEAM_USERNAMES.phuoc,
      phuocRes.status === 'fulfilled' ? phuocRes.value.data : null,
      'Hồ Thanh Phước',
    ),
    nguyen: sanitizeCvForAbout(
      TEAM_USERNAMES.nguyen,
      nguyenRes.status === 'fulfilled' ? nguyenRes.value.data : null,
      'Nguyễn Đắc Khôi Nguyên',
    ),
    hieu: sanitizeCvForAbout(
      TEAM_USERNAMES.hieu,
      hieuRes.status === 'fulfilled' ? hieuRes.value.data : null,
      'Lương Minh Hiếu',
    ),
  };
}

export default async function AboutPage() {
  const siteUrl = getSiteUrl();
  const initialLocale = resolveInitialAboutLocale();
  const initialTeam = await fetchAboutTeamServer();
  const breadcrumb = BREADCRUMB_LABELS[initialLocale];

  return (
    <>
      <JsonLd
        id="jsonld-about-page"
        data={buildAboutPageJsonLd(siteUrl, initialLocale, initialTeam)}
      />
      <JsonLd
        id="jsonld-about-breadcrumb"
        data={buildBreadcrumbJsonLd([
          { name: breadcrumb.home, url: toAbsoluteUrl('/') },
          { name: breadcrumb.about, url: toAbsoluteUrl('/about') },
        ])}
      />
      <AboutClient initialLocale={initialLocale} initialTeam={initialTeam} />
    </>
  );
}
