import interLatinWoff2 from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import interVietnameseWoff2 from '@fontsource-variable/inter/files/inter-vietnamese-wght-normal.woff2?url';
import {
  createRootRoute,
  type ErrorComponentProps,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useLocation,
} from '@tanstack/react-router';
import React, { useEffect, useState } from 'react';
import ssrAboutCopy from 'virtual:about-ssr-copy';
import ssrThemePresetBootMap from 'virtual:theme-preset-boot-map';

import {
  loadAboutCopy,
  registerAboutCopyMap,
} from '@/lib/about/team/copy-store';
import { sharedI18nInstance, useTranslation } from '@/lib/i18n/engine';
import {
  ensureLocaleLoaded,
  getSsrLocaleSeed,
  isRouteLocaleCovered,
} from '@/lib/i18n/loader';
import { buildWebSiteOrganizationJsonLd } from '@/lib/seo/jsonld-root';
import {
  DEFAULT_SITE_URL,
  normalizeSeoLocale,
  SITE_METADATA_BY_LOCALE,
  SITE_NAME,
} from '@/lib/seo/site';
import {
  buildThemeInitScript,
  buildThemePresetsInitScript,
  CRITICAL_THEME_BG_CSS,
} from '@/lib/theme-boot';

import NewYearCelebrationOverlay from '@/components/new-year/NewYearCelebrationOverlay';
import { JsonLd, serializeJsonLd } from '@/components/seo/JsonLd';
import { Button } from '@/components/ui/button';

import MainLayout from '@/layouts/MainLayout';
import { AppProviders } from '@/providers/providers';
import {
  getRootShellDataFn,
  type IRootShellLoaderData,
} from '@/server/loaders';
import appCssUrl from '@/styles/app.css?url';
import { THEME_PRESETS_LINK_ID } from '@/styles/stylesheet-loader';
import tokensPresetsCssUrl from '@/styles/tokens-presets.css?url';

const DEFAULT_API_PRECONNECT_ORIGIN = 'https://api.codeandcafe.com';

const CLIENT_INITIAL_BOOTSTRAP_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-bootstrap-script')?.textContent ?? '')
    : '';

const CLIENT_INITIAL_THEME_INIT_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-theme-init')?.textContent ?? '')
    : '';

const CLIENT_INITIAL_THEME_PRESETS_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-theme-presets-init')?.textContent ?? '')
    : '';

function buildSsrThemeInitScript(): string {
  if (!import.meta.env.SSR) return '';
  return buildThemeInitScript(ssrThemePresetBootMap.presets);
}

function buildSsrThemePresetsInitScript(): string {
  if (!import.meta.env.SSR) return '';
  return buildThemePresetsInitScript(
    tokensPresetsCssUrl,
    THEME_PRESETS_LINK_ID,
  );
}

function parseHttpOrigin(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Ignore malformed URLs and fall back cleanly
  }
  return null;
}

if (import.meta.env.SSR) {
  registerAboutCopyMap(ssrAboutCopy);
}

export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    if (typeof window !== 'undefined') {
      const activeLang =
        sharedI18nInstance.resolvedLanguage || sharedI18nInstance.language;
      if (location.pathname === '/about') {
        const aboutLocale = normalizeSeoLocale(activeLang);
        if (aboutLocale !== 'vi') {
          await loadAboutCopy(aboutLocale);
        }
      }
      if (!isRouteLocaleCovered(location.pathname, activeLang)) {
        await ensureLocaleLoaded(activeLang);
      }
    }
  },
  loader: () => getRootShellDataFn(),
  staleTime: Infinity,
  shouldReload: false,
  head: ({ loaderData }) => {
    const data = loaderData as IRootShellLoaderData | undefined;
    const locale = normalizeSeoLocale(data?.initialLang);
    const localeMeta =
      SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi;
    const defaultTitle = localeMeta.title;
    const defaultDesc = localeMeta.description;
    return {
      meta: [
        {
          name: 'theme-color',
          media: '(prefers-color-scheme: light)',
          content: '#f2f2f7',
        },
        {
          name: 'theme-color',
          media: '(prefers-color-scheme: dark)',
          content: '#07080c',
        },
        {
          name: 'format-detection',
          content: 'email=no, address=no, telephone=no',
        },
        { title: defaultTitle },
        { name: 'description', content: defaultDesc },
        { name: 'keywords', content: localeMeta.keywords.join(', ') },
        { name: 'application-name', content: SITE_NAME },
        { name: 'author', content: SITE_NAME },
        { name: 'creator', content: SITE_NAME },
        { name: 'publisher', content: SITE_NAME },
        { property: 'og:site_name', content: SITE_NAME },
        { property: 'og:title', content: defaultTitle },
        { property: 'og:description', content: defaultDesc },
        { property: 'og:locale', content: localeMeta.ogLocale },
        { property: 'og:type', content: 'website' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: defaultTitle },
        { name: 'twitter:description', content: defaultDesc },
      ],
      links: [
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        { rel: 'icon', type: 'image/png', href: '/icon.png' },
        { rel: 'apple-touch-icon', href: '/apple-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        {
          rel: 'alternate',
          type: 'application/rss+xml',
          title: `${SITE_NAME} RSS Feed`,
          href: '/rss.xml',
        },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  errorComponent: RootErrorComponent,
  notFoundComponent: RootNotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  const loaderData = Route.useLoaderData() as IRootShellLoaderData | undefined;
  const pathname = useLocation({ select: (location) => location.pathname });
  const initialLang = loaderData?.initialLang ?? 'vi';
  const siteUrl = loaderData?.siteUrl ?? DEFAULT_SITE_URL;
  const runtimeConfig = loaderData?.runtimeConfig ?? {};
  const apiPreconnectOrigin =
    parseHttpOrigin(loaderData?.runtimeConfig?.apiUrl) ??
    DEFAULT_API_PRECONNECT_ORIGIN;
  const siteOrigin = parseHttpOrigin(siteUrl);

  const [themeInitScript] = useState<string>(() => {
    if (typeof document !== 'undefined') {
      const existing =
        CLIENT_INITIAL_THEME_INIT_SCRIPT ||
        document.getElementById('cnc-theme-init')?.textContent;
      if (existing) {
        return existing;
      }
    }
    return buildSsrThemeInitScript();
  });

  const [themePresetsInitScript] = useState<string>(() => {
    if (typeof document !== 'undefined') {
      const existing =
        CLIENT_INITIAL_THEME_PRESETS_SCRIPT ||
        document.getElementById('cnc-theme-presets-init')?.textContent;
      if (existing) {
        return existing;
      }
    }
    return buildSsrThemePresetsInitScript();
  });

  const [bootstrapScript] = useState<string>(() => {
    if (typeof document !== 'undefined') {
      const existing =
        CLIENT_INITIAL_BOOTSTRAP_SCRIPT ||
        document.getElementById('cnc-bootstrap-script')?.textContent;
      if (existing) {
        return existing;
      }
    }
    let script = `window.__CNC_RUNTIME_CONFIG__=window.__CNC_RUNTIME_CONFIG__||${serializeJsonLd(
      runtimeConfig,
    )};`;
    const localeSeed = getSsrLocaleSeed(initialLang, pathname);
    if (localeSeed) {
      script += `window.__CNC_I18N_SEED__=${serializeJsonLd(localeSeed)};`;
    }
    if (import.meta.env.SSR && pathname === '/about') {
      const aboutLocale = normalizeSeoLocale(initialLang);
      const aboutCopy =
        aboutLocale !== 'vi' ? ssrAboutCopy[aboutLocale] : undefined;
      if (aboutCopy) {
        script += `window.__CNC_ABOUT_COPY__=${serializeJsonLd({
          locale: aboutLocale,
          copy: aboutCopy,
        })};`;
      }
    }
    return script;
  });

  return (
    <html lang={initialLang} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta name="color-scheme" content="light dark" />
        <style
          id="cnc-critical-bg"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: CRITICAL_THEME_BG_CSS }}
        />
        {apiPreconnectOrigin && apiPreconnectOrigin !== siteOrigin && (
          <link
            rel="preconnect"
            href={apiPreconnectOrigin}
            crossOrigin="anonymous"
          />
        )}
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href={interLatinWoff2}
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href={interVietnameseWoff2}
          crossOrigin="anonymous"
        />
        <script
          id="cnc-theme-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
        {/* React 19 hoists route stylesheets (they carry a precedence) above plain links.
            app.css needs one too, so it loads first and defines the Tailwind layer order. */}
        <link rel="stylesheet" href={appCssUrl} precedence="default" />
        <HeadContent />
        <script
          id="cnc-bootstrap-script"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: bootstrapScript }}
        />
        <script
          id="cnc-theme-presets-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themePresetsInitScript }}
        />
      </head>
      <body className="font-sans antialiased">
        <JsonLd
          id="jsonld-website-organization"
          data={buildWebSiteOrganizationJsonLd(
            siteUrl,
            normalizeSeoLocale(initialLang),
          )}
        />
        <AppProviders
          initialLang={initialLang}
          initialAuth={loaderData?.initialAuth}
        >
          <NewYearCelebrationOverlay />
          <MainLayout>{children}</MainLayout>
        </AppProviders>
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return <Outlet />;
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-[var(--color-02)]">
        {t('errors.errorBadge')}
      </p>
      <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
        {t('errors.genericTitle')}
      </h1>
      <p className="max-w-md text-base text-[var(--color-05)]">
        {t('errors.genericDesc')}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {reset && (
          <Button type="button" onClick={() => reset()} className="gap-2">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>{t('errors.tryAgain')}</span>
          </Button>
        )}
        <Button asChild variant="outline" className="gap-2">
          <Link to="/">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m12 19-7-7 7-7M19 12H5" />
            </svg>
            <span>{t('errors.returnHome')}</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}

function RootNotFoundComponent() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-[var(--color-02)]">
        404
      </p>
      <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
        {t('errors.notFoundTitle')}
      </h1>
      <p className="max-w-md text-base text-[var(--color-05)]">
        {t('errors.notFoundDesc')}
      </p>
      <div className="pt-2">
        <Button asChild variant="outline" className="gap-2">
          <Link to="/">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m12 19-7-7 7-7M19 12H5" />
            </svg>
            <span>{t('errors.returnHome')}</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
