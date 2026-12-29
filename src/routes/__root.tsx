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
import React, { useEffect, useState } from 'react';
import ssrThemePresetBootMap from 'virtual:theme-preset-boot-map';

import { useTranslation } from '@/lib/i18n/engine';
import { ensureLocaleLoaded, getSsrLocaleSeed } from '@/lib/i18n/loader';
import { buildWebSiteOrganizationJsonLd } from '@/lib/seo/jsonld-root';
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

function buildThemeInitScript(): string {
  if (!import.meta.env.SSR) return '';
  const m = JSON.stringify(ssrThemePresetBootMap.presets);
  const h = JSON.stringify(tokensPresetsCssUrl);
  const id = JSON.stringify(THEME_PRESETS_LINK_ID);
  return `(function(){try{var l=localStorage,t=l.getItem('theme'),d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches),p=l.getItem('themePreset'),m=${m},pr=p&&m[p]?p:'apple-glass',r=document.documentElement,s=r.style;r.classList.toggle('dark',d);r.setAttribute('data-theme-preset',pr);s.colorScheme=d?'dark':'light';var n=new Date(),mo=n.getMonth()+1,dy=n.getDate();if(((mo===12&&dy>=10)||(mo===1&&dy<=6))&&l.getItem('snowfallEnabled')!=='false')r.setAttribute('data-winter-snow','1');else r.removeAttribute('data-winter-snow');if(pr==='apple-glass'){s.backgroundColor=d?'#07080c':'#f2f2f7';s.color=d?'#f5f5f7':'#1c1c1e';return;}r.setAttribute('data-cnc-booting','1');var c=l.getItem('cncThemeBootCache'),ok=0;if(c){try{var j=JSON.parse(c);if(j&&j.p===pr&&j.d===(d?1:0)&&j.v){for(var x in j.v)s.setProperty(x,j.v[x]);if(j.v['--color-11'])s.backgroundColor=j.v['--color-11'];if(j.v['--color-01'])s.color=j.v['--color-01'];ok=1;}}catch(_){}}if(!ok){var v=m[pr].split(',');var fg=v[d?2:0],bg=v[d?3:1];if(fg){s.setProperty('--color-01',fg);s.color=fg;}if(bg){s.setProperty('--color-11',bg);s.backgroundColor=bg;}}var done=0,fin=function(){if(done)return;done=1;if(r.getAttribute('data-theme-preset')===pr){r.removeAttribute('style');s.colorScheme=r.classList.contains('dark')?'dark':'light';void getComputedStyle(r).color;}requestAnimationFrame(function(){r.removeAttribute('data-cnc-booting');});};var lk=document.getElementById(${id});if(!lk){lk=document.createElement('link');lk.id=${id};lk.rel='stylesheet';lk.href=${h};document.head.appendChild(lk);}if(lk.sheet)fin();else{lk.onload=lk.onerror=fin;setTimeout(fin,2000);}}catch(_){try{document.documentElement.removeAttribute('data-cnc-booting');}catch(__){}}})();`;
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

export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    if (typeof window !== 'undefined' && location.pathname !== '/') {
      const isCoreCoveredRoute =
        location.pathname === '/about' ||
        (location.pathname.startsWith('/blogs/') &&
          !location.pathname.endsWith('/edit'));
      if (isCoreCoveredRoute) {
        void ensureLocaleLoaded();
      } else {
        await ensureLocaleLoaded();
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
    return buildThemeInitScript();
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
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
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
        <link rel="stylesheet" href={appCssUrl} />
        <HeadContent />
        <script
          id="cnc-bootstrap-script"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: bootstrapScript }}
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
