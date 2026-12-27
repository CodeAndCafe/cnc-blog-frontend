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
import { THEME_PRESETS_LINK_ID } from '@/styles/stylesheet-loader';
import tokensPresetsCssUrl from '@/styles/tokens-presets.css?url';

const DEFAULT_API_PRECONNECT_ORIGIN = 'https://api.codeandcafe.com';

// Snapshot SSR inline CSS and bootstrap script at module load time (before
// React hydrateRoot runs) so even if a hydration recovery or remount clears
// <head>, core styles are never lost.
const CLIENT_INITIAL_INLINE_APP_CSS =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-app-css')?.textContent ?? '')
    : '';

const CLIENT_INITIAL_BOOTSTRAP_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-bootstrap-script')?.textContent ?? '')
    : '';

// Compact per-preset boot palette applied before first paint:
// [lightBg, darkBg, lightFg, darkFg, lightBgHsl, darkBgHsl, lightCard, darkCard, lightAcc, darkAcc, lightAccStrong, darkAccStrong, lightInkAcc, darkInkAcc]
const THEME_PRESET_BOOT_MAP: Record<string, readonly string[]> = {
  'apple-glass': ['#f2f2f7', '#07080c', '#1c1c1e', '#f5f5f7'],
  'espresso-roast': [
    '#f6f1ea',
    '#110d0b',
    '#261b14',
    '#f5ede4',
    '35 38% 94%',
    '20 21% 5%',
    '#fffdf9',
    '#1c1613',
    '#b45318',
    '#c4621d',
    '#8c3d0e',
    '#a34d14',
    '#9a4310',
    '#f0a35e',
  ],
  'cyber-indigo': [
    '#f4f5fb',
    '#090d1f',
    '#111322',
    '#f4f6ff',
    '231 44% 97%',
    '229 55% 8%',
    '#ffffff',
    '#12172f',
    '#6344e6',
    '#7c5cff',
    '#4b31bd',
    '#6344e6',
    '#5538cf',
    '#a78bfa',
  ],
  'matcha-zen': [
    '#f2f5f0',
    '#0b120e',
    '#19241b',
    '#ecf4ee',
    '96 20% 95%',
    '146 24% 6%',
    '#fbfdf9',
    '#131e18',
    '#2e7d5b',
    '#1f8a5f',
    '#1f6647',
    '#166e4b',
    '#1f6647',
    '#4ade80',
  ],
  'nordic-aurora': [
    '#eef3f8',
    '#0c131d',
    '#14202e',
    '#edf4fb',
    '210 38% 95%',
    '215 41% 8%',
    '#ffffff',
    '#15202e',
    '#0277b5',
    '#0284c7',
    '#035f91',
    '#0369a1',
    '#0369a1',
    '#7dd3fc',
  ],
  'rose-noir': [
    '#faf2f4',
    '#141019',
    '#281820',
    '#f7eef3',
    '345 44% 96%',
    '267 22% 8%',
    '#fffcfd',
    '#1f1927',
    '#be2b60',
    '#db3d78',
    '#9a1f4c',
    '#b82e63',
    '#a82455',
    '#f9a8d4',
  ],
  catppuccin: [
    '#eff1f5',
    '#181825',
    '#353852',
    '#cdd6f4',
    '220 23% 95%',
    '240 21% 12%',
    '#fafbfe',
    '#1e1e2e',
    '#8839ef',
    '#8f44f5',
    '#7227d6',
    '#7a2ee0',
    '#7227d6',
    '#cba6f7',
  ],
  'tokyo-night': [
    '#eceef5',
    '#1a1b26',
    '#1f2c52',
    '#c0caf5',
    '227 31% 94%',
    '235 19% 13%',
    '#f8f9fc',
    '#24283b',
    '#2260c4',
    '#396ce0',
    '#194da3',
    '#2b59c4',
    '#1e55b3',
    '#7aa2f7',
  ],
  dracula: [
    '#f5f0dc',
    '#21222c',
    '#1f1f1f',
    '#f8f8f2',
    '48 56% 91%',
    '235 14% 15%',
    '#fffbeb',
    '#282a36',
    '#644ac9',
    '#8558e6',
    '#5038b0',
    '#7043d4',
    '#583ebd',
    '#bd93f9',
  ],
  gruvbox: [
    '#f5edcc',
    '#1d2021',
    '#282828',
    '#ebdbb2',
    '48 67% 88%',
    '195 6% 12%',
    '#fbf5d9',
    '#282828',
    '#af3a03',
    '#c74e0e',
    '#8f2e02',
    '#ab3f09',
    '#a33603',
    '#fe8019',
  ],
  solarized: [
    '#fdf6e3',
    '#002b36',
    '#173c47',
    '#e4ecea',
    '44 87% 94%',
    '192 100% 11%',
    '#f4eedb',
    '#05313d',
    '#1a6fa8',
    '#1b7cb8',
    '#135785',
    '#156599',
    '#156296',
    '#49b4f2',
  ],
  kanagawa: [
    '#f2ecbc',
    '#1f1f28',
    '#2d2d3d',
    '#dcd7ba',
    '53 67% 84%',
    '240 13% 14%',
    '#faf6dc',
    '#2a2a37',
    '#445f91',
    '#5073b5',
    '#334b78',
    '#40609e',
    '#385282',
    '#7e9cd8',
  ],
  'monokai-pro': [
    '#f5efec',
    '#2d2a2e',
    '#29242a',
    '#fcfcfa',
    '20 31% 94%',
    '285 5% 17%',
    '#ffffff',
    '#221f22',
    '#c72857',
    '#d63363',
    '#a61e47',
    '#b82552',
    '#bd2351',
    '#ff6188',
  ],
  'geist-mono': [
    '#fafafa',
    '#000000',
    '#171717',
    '#ededed',
    '0 0% 98%',
    '0 0% 0%',
    '#ffffff',
    '#0a0a0a',
    '#171717',
    '#f5f5f5',
    '#000000',
    '#d4d4d4',
    '#171717',
    '#f5f5f5',
  ],
};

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

// Runs at the very top of <head> (before any CSS or render-blocking links) and
// only mutates documentElement attributes/styles so React 18 <head> hydration
// stays exact while eliminating white flashes on reload in Dark and custom presets.
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var p=localStorage.getItem('themePreset');var m=${JSON.stringify(THEME_PRESET_BOOT_MAP)};var preset=Object.prototype.hasOwnProperty.call(m,p)?p:'apple-glass';var v=m[preset];var r=document.documentElement;if(d){r.classList.add('dark');}else{r.classList.remove('dark');}r.setAttribute('data-theme-preset',preset);r.style.colorScheme=d?'dark':'light';var bg=v[d?1:0];var fg=v[d?3:2];r.style.backgroundColor=bg;r.style.color=fg;if(preset!=='apple-glass'&&v.length>=14){r.style.setProperty('--background',v[d?5:4]);r.style.setProperty('--surface-page',bg);r.style.setProperty('--color-11',bg);r.style.setProperty('--surface-card',v[d?7:6]);r.style.setProperty('--color-01',fg);r.style.setProperty('--color-02',v[d?9:8]);if(preset!=='geist-mono'||!d){r.style.setProperty('--color-03',v[d?11:10]);}r.style.setProperty('--ink-accent',v[d?13:12]);r.style.setProperty('--brand-accent-ink',v[d?13:12]);}}catch(e){}})();`;

// Runs at the end of <head> (after <HeadContent />) so any appended preset
// stylesheet is a trailing <head> sibling (zero hydration mismatch) and sits
// after cnc-app-css in the cascade.
const THEME_PRESETS_INIT_SCRIPT = `(function(){try{var r=document.documentElement;var preset=r.getAttribute('data-theme-preset');if(!preset||preset==='apple-glass')return;var href=${JSON.stringify(tokensPresetsCssUrl)};var clear=function(){if(r.getAttribute('data-theme-preset')!==preset)return;var props=['--background','--surface-page','--color-11','--surface-card','--color-01','--color-02','--color-03','--ink-accent','--brand-accent-ink'];r.style.backgroundColor='';r.style.color='';for(var i=0;i<props.length;i++){r.style.removeProperty(props[i]);}};var existing=document.getElementById(${JSON.stringify(THEME_PRESETS_LINK_ID)})||document.querySelector('link[rel="stylesheet"][href="'+href+'"]');if(existing){if(existing.sheet){clear();}else{existing.addEventListener('load',clear,{once:true});}return;}var l=document.createElement('link');l.id=${JSON.stringify(THEME_PRESETS_LINK_ID)};l.rel='stylesheet';l.href=href;l.addEventListener('load',clear,{once:true});document.head.appendChild(l);}catch(e){}})();`;

export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    if (typeof window !== 'undefined' && location.pathname !== '/') {
      // Core locale bundle already covers Home, About, and Blog Detail reading
      // routes; warm full locale asynchronously so navigation never stalls.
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

  const [inlineAppCss] = useState<string>(() => {
    if (import.meta.env.DEV) {
      return '';
    }
    if (typeof document !== 'undefined') {
      return (
        CLIENT_INITIAL_INLINE_APP_CSS ||
        document.getElementById('cnc-app-css')?.textContent ||
        ''
      );
    }
    return ssrAppCssInline;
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
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        {import.meta.env.DEV ? (
          <link rel="stylesheet" href={appCssUrl} />
        ) : inlineAppCss ? (
          <style
            id="cnc-app-css"
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: inlineAppCss }}
          />
        ) : (
          <link rel="stylesheet" href={appCssUrl} />
        )}
        <HeadContent />
        <script
          id="cnc-bootstrap-script"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: bootstrapScript }}
        />
        <script
          id="cnc-theme-presets-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_PRESETS_INIT_SCRIPT }}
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
