import interLatinWoff2 from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import interVietnameseWoff2 from '@fontsource-variable/inter/files/inter-vietnamese-wght-normal.woff2?url';
import {
  type ErrorComponentProps,
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useLocation,
} from '@tanstack/react-router';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ssrAppCssInline from 'virtual:app-css-inline';

import { ensureLocaleLoaded, getSsrLocaleSeed } from '@/lib/i18n/loader';
import { buildWebSiteOrganizationJsonLd } from '@/lib/seo/jsonld';
import {
  DEFAULT_SITE_URL,
  normalizeSeoLocale,
  SITE_METADATA_BY_LOCALE,
  SITE_NAME,
} from '@/lib/seo/site';

import { JsonLd, serializeJsonLd } from '@/components/seo/JsonLd';
import { Button } from '@/components/ui/button';

import MainLayout from '@/layouts/MainLayout';
import { AppProviders } from '@/providers/providers';
import {
  type IRootShellLoaderData,
  getRootShellDataFn,
} from '@/server/loaders';
import appCssUrl from '@/styles/app.css?url';
import tokensPresetsCssUrl from '@/styles/tokens-presets.css?url';

const DEFAULT_API_PRECONNECT_ORIGIN = 'https://api.codeandcafe.com';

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

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var p=localStorage.getItem('themePreset');var valid={'apple-glass':1,'espresso-roast':1,'cyber-indigo':1,'matcha-zen':1,'nordic-aurora':1,'rose-noir':1,'catppuccin':1,'tokyo-night':1,'dracula':1,'gruvbox':1,'solarized':1,'kanagawa':1,'monokai-pro':1,'geist-mono':1};var preset=valid[p]?p:'apple-glass';var r=document.documentElement;if(d){r.classList.add('dark');}else{r.classList.remove('dark');}r.setAttribute('data-theme-preset',preset);r.style.colorScheme=d?'dark':'light';if(preset!=='apple-glass'&&!document.getElementById('cnc-theme-presets-css')){var l=document.createElement('link');l.id='cnc-theme-presets-css';l.rel='stylesheet';l.href=${JSON.stringify(tokensPresetsCssUrl)};document.head.appendChild(l);}}catch(e){}})();`;

export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    if (typeof window !== 'undefined' && location.pathname !== '/') {
      await ensureLocaleLoaded();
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
    const apiPreconnectOrigin =
      parseHttpOrigin(data?.runtimeConfig?.apiUrl) ??
      DEFAULT_API_PRECONNECT_ORIGIN;
    const siteOrigin = parseHttpOrigin(data?.siteUrl || DEFAULT_SITE_URL);
    const apiPreconnectLinks =
      apiPreconnectOrigin && apiPreconnectOrigin !== siteOrigin
        ? [
            {
              rel: 'preconnect',
              href: apiPreconnectOrigin,
              crossOrigin: 'anonymous' as const,
            },
          ]
        : [];
    return {
      meta: [
        { charSet: 'utf-8' },
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1, viewport-fit=cover',
        },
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
        ...apiPreconnectLinks,
        {
          rel: 'preload',
          as: 'font',
          type: 'font/woff2',
          href: interLatinWoff2,
          crossOrigin: 'anonymous',
        },
        {
          rel: 'preload',
          as: 'font',
          type: 'font/woff2',
          href: interVietnameseWoff2,
          crossOrigin: 'anonymous',
        },
        ...(import.meta.env.DEV
          ? [{ rel: 'stylesheet', href: appCssUrl }]
          : []),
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

  const [inlineAppCss] = useState<string>(() => {
    if (import.meta.env.DEV) {
      return '';
    }
    if (typeof document !== 'undefined') {
      return document.getElementById('cnc-app-css')?.textContent ?? '';
    }
    return ssrAppCssInline;
  });

  const [bootstrapScript] = useState<string>(() => {
    if (typeof document !== 'undefined') {
      const existing = document.getElementById(
        'cnc-bootstrap-script',
      )?.textContent;
      if (existing) {
        return existing;
      }
    }
    const base = `window.__CNC_RUNTIME_CONFIG__=window.__CNC_RUNTIME_CONFIG__||${serializeJsonLd(
      runtimeConfig,
    )};`;
    const localeSeed = getSsrLocaleSeed(initialLang, pathname);
    if (!localeSeed) {
      return base;
    }
    return `${base}window.__CNC_I18N_SEED__=${serializeJsonLd(localeSeed)};`;
  });

  return (
    <html lang={initialLang} suppressHydrationWarning>
      <head>
        <HeadContent />
        {!import.meta.env.DEV && inlineAppCss && (
          <style
            id="cnc-app-css"
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: inlineAppCss }}
          />
        )}
        <script
          id="cnc-bootstrap-script"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: bootstrapScript }}
        />
        <script
          id="cnc-theme-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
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
        <AppProviders initialLang={initialLang}>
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
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t('errors.tryAgain')}</span>
          </Button>
        )}
        <Button asChild variant="outline" className="gap-2">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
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
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t('errors.returnHome')}</span>
          </Link>
        </Button>
      </div>
    </main>
  );
}
