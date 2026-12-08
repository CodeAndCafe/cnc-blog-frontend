import type { Metadata, Viewport } from 'next';
import { Inter, Lora } from 'next/font/google';
import { cookies } from 'next/headers';

import '@/styles/globals.scss';
import '@/styles/_variable.scss';

import { buildWebSiteOrganizationJsonLd } from '@/lib/seo/jsonld';
import {
  getServerRuntimeConfig,
  getSiteUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from '@/lib/seo/site';

import { JsonLd, serializeJsonLd } from '@/components/seo/JsonLd';

import MainLayout from '@/layouts/MainLayout';
import { AppProviders } from '@/providers/providers';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-sans',
  display: 'swap',
});

const lora = Lora({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-serif',
  display: 'swap',
});

const SUPPORTED_HTML_LANGS = new Set(['vi', 'en', 'ja']);

function resolveRequestLang(): string {
  const cookieStore = cookies();
  const raw =
    cookieStore.get('locale')?.value ||
    cookieStore.get('i18next')?.value ||
    cookieStore.get('NEXT_LOCALE')?.value;

  if (!raw) {
    return 'vi';
  }

  const base = raw.trim().toLowerCase().split('-')[0];
  return SUPPORTED_HTML_LANGS.has(base) ? base : 'vi';
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#090d1f' },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const defaultTitle = `${SITE_NAME} — ${SITE_TAGLINE}`;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: defaultTitle,
      template: `%s | ${SITE_NAME}`,
    },
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    authors: [{ name: SITE_NAME, url: siteUrl }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    openGraph: {
      siteName: SITE_NAME,
      title: defaultTitle,
      description: SITE_DESCRIPTION,
      url: siteUrl,
      locale: 'vi_VN',
      alternateLocale: ['en_US'],
      type: 'website',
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
      title: defaultTitle,
      description: SITE_DESCRIPTION,
      images: ['/brand/og-default.png'],
    },
    manifest: '/manifest.webmanifest',
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const lang = resolveRequestLang();
  const siteUrl = getSiteUrl();
  const runtimeConfigScript = `window.__CNC_RUNTIME_CONFIG__=${serializeJsonLd(
    getServerRuntimeConfig(),
  )};`;

  return (
    <html
      lang={lang}
      suppressHydrationWarning
      className={`${inter.variable} ${lora.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: runtimeConfigScript }} />
      </head>
      <body className="font-sans antialiased">
        <JsonLd
          id="jsonld-website-organization"
          data={buildWebSiteOrganizationJsonLd(siteUrl)}
        />
        <AppProviders>
          <MainLayout>{children}</MainLayout>
        </AppProviders>
      </body>
    </html>
  );
}
