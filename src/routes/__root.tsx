import {
  type ErrorComponentProps,
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from '@tanstack/react-router';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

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
import appCss from '@/styles/app.css?url';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var p=localStorage.getItem('themePreset');var valid={ 'apple-glass':1,'espresso-roast':1,'cyber-indigo':1,'matcha-zen':1,'nordic-aurora':1,'rose-noir':1,'catppuccin':1,'tokyo-night':1,'dracula':1,'gruvbox':1,'solarized':1,'kanagawa':1,'monokai-pro':1,'geist-mono':1 };var preset=valid[p]?p:'apple-glass';var r=document.documentElement;if(d){r.classList.add('dark');}else{r.classList.remove('dark');}r.setAttribute('data-theme-preset',preset);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export const Route = createRootRoute({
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
        { rel: 'stylesheet', href: appCss },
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
  const initialLang = loaderData?.initialLang ?? 'vi';
  const siteUrl = loaderData?.siteUrl ?? DEFAULT_SITE_URL;
  const runtimeConfig = loaderData?.runtimeConfig ?? {};

  const runtimeConfigScript = `window.__CNC_RUNTIME_CONFIG__=window.__CNC_RUNTIME_CONFIG__||${serializeJsonLd(
    runtimeConfig,
  )};`;

  return (
    <html lang={initialLang} suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: runtimeConfigScript }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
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
