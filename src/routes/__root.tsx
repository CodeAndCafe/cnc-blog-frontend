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
import ssrThemePresetBootMap from 'virtual:theme-preset-boot-map';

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

const CLIENT_INITIAL_THEME_INIT_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-theme-init')?.textContent ?? '')
    : '';

const CLIENT_INITIAL_THEME_PRESETS_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-theme-presets-init')?.textContent ?? '')
    : '';

function buildThemeInitScript(): string {
  const keysJson = JSON.stringify(ssrThemePresetBootMap.keys);
  const presetsJson = JSON.stringify(ssrThemePresetBootMap.presets);
  // Runs at the very top of <head> (before any CSS or render-blocking links) and
  // only mutates documentElement attributes/styles so React 18 <head> hydration
  // stays exact while matching every preset, dark mode, and winter snow cap on frame 1.
  return `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var p=localStorage.getItem('themePreset');var keys=${keysJson};var map=${presetsJson};var preset=p&&Object.prototype.hasOwnProperty.call(map,p)?p:'apple-glass';var r=document.documentElement;if(d){r.classList.add('dark');}else{r.classList.remove('dark');}r.setAttribute('data-theme-preset',preset);r.style.colorScheme=d?'dark':'light';var now=new Date(),mo=now.getMonth()+1,dy=now.getDate();if(((mo===12&&dy>=10)||(mo===1&&dy<=6))&&localStorage.getItem('snowfallEnabled')!=='false'){r.setAttribute('data-winter-snow','1');}else{r.removeAttribute('data-winter-snow');}if(preset==='apple-glass'){r.style.backgroundColor=d?'#07080c':'#f2f2f7';r.style.color=d?'#f5f5f7':'#1c1c1e';return;}var vals=map[preset][d?1:0];r.setAttribute('data-cnc-booting','1');for(var i=0;i<keys.length;i++){var v=vals[i];if(v){r.style.setProperty(keys[i],v);}}var bg=vals[12],fg=vals[8],fgHsl=vals[1],inkAcc=vals[16];if(bg){r.style.backgroundColor=bg;}if(fg){r.style.color=fg;r.style.setProperty('--brand-bracket-start',fg);}if(fgHsl){r.style.setProperty('--card-foreground',fgHsl);}if(inkAcc){r.style.setProperty('--brand-accent-ink',inkAcc);}}catch(e){}})();`;
}

function buildThemePresetsInitScript(): string {
  const allBootProps = [
    ...ssrThemePresetBootMap.keys,
    '--card-foreground',
    '--brand-accent-ink',
    '--brand-bracket-start',
  ];
  const propsJson = JSON.stringify(allBootProps);
  // Runs at the end of <head> (after <HeadContent />) so any appended preset
  // stylesheet is a trailing <head> sibling (zero hydration mismatch) and sits
  // after cnc-app-css in the cascade. Keeps data-cnc-booting="1" active until
  // after inline vars are cleared and styles flush so 0 CSS transitions fire.
  return `(function(){try{var r=document.documentElement;var preset=r.getAttribute('data-theme-preset');if(!preset||preset==='apple-glass'){r.removeAttribute('data-cnc-booting');return;}var href=${JSON.stringify(tokensPresetsCssUrl)};var props=${propsJson};var done=false;var finish=function(){if(done)return;done=true;if(r.getAttribute('data-theme-preset')===preset){r.style.backgroundColor='';r.style.color='';for(var i=0;i<props.length;i++){r.style.removeProperty(props[i]);}void window.getComputedStyle(r).color;}window.requestAnimationFrame(function(){r.removeAttribute('data-cnc-booting');});};var existing=document.getElementById(${JSON.stringify(THEME_PRESETS_LINK_ID)})||document.querySelector('link[rel="stylesheet"][href="'+href+'"]');if(existing){if(existing.sheet){finish();}else{existing.addEventListener('load',finish,{once:true});existing.addEventListener('error',finish,{once:true});window.setTimeout(finish,2000);}return;}var l=document.createElement('link');l.id=${JSON.stringify(THEME_PRESETS_LINK_ID)};l.rel='stylesheet';l.href=href;l.addEventListener('load',finish,{once:true});l.addEventListener('error',finish,{once:true});window.setTimeout(finish,2000);document.head.appendChild(l);}catch(e){try{document.documentElement.removeAttribute('data-cnc-booting');}catch(_){}}})();`;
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

  const [themePresetsInitScript] = useState<string>(() => {
    if (typeof document !== 'undefined') {
      const existing =
        CLIENT_INITIAL_THEME_PRESETS_SCRIPT ||
        document.getElementById('cnc-theme-presets-init')?.textContent;
      if (existing) {
        return existing;
      }
    }
    return buildThemePresetsInitScript();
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
