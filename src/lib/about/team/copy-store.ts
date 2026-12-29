import type { AboutLocale } from '@/lib/about/meta';

import type { IAboutCopy } from './types';

declare global {
  interface Window {
    __CNC_ABOUT_COPY__?: {
      locale: AboutLocale;
      copy: IAboutCopy;
    };
  }
}

const loadedAboutCopy: Partial<Record<AboutLocale, IAboutCopy>> = {};
const inflightAboutCopyLoads = new Map<AboutLocale, Promise<IAboutCopy>>();

/**
 * Register preloaded locale bundles (used on SSR via `virtual:about-ssr-copy`
 * so server renders all 3 locales synchronously without bundling locale copy
 * into the root app shell).
 */
export function registerAboutCopyMap(
  map: Partial<Record<AboutLocale, IAboutCopy>>,
): void {
  if (map.vi) loadedAboutCopy.vi = map.vi;
  if (map.en) loadedAboutCopy.en = map.en;
  if (map.ja) loadedAboutCopy.ja = map.ja;
}

export function registerAboutCopyLocale(
  locale: AboutLocale,
  copy: IAboutCopy,
): void {
  loadedAboutCopy[locale] = copy;
}

export function hydrateWindowAboutCopy(
  locale: AboutLocale,
): IAboutCopy | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const seed = window.__CNC_ABOUT_COPY__;
  if (seed && seed.locale === locale && seed.copy) {
    loadedAboutCopy[locale] = seed.copy;
    return seed.copy;
  }
  return undefined;
}

export function getLoadedAboutCopy(
  locale: AboutLocale,
): IAboutCopy | undefined {
  return loadedAboutCopy[locale] || hydrateWindowAboutCopy(locale);
}

export function hasAboutCopyLoaded(locale: AboutLocale): boolean {
  return Boolean(getLoadedAboutCopy(locale));
}

export async function loadAboutCopy(locale: AboutLocale): Promise<IAboutCopy> {
  const cached = getLoadedAboutCopy(locale);
  if (cached) {
    return cached;
  }

  const inflight = inflightAboutCopyLoads.get(locale);
  if (inflight) {
    return inflight;
  }

  const loaderPromise: Promise<IAboutCopy> = (
    locale === 'en'
      ? import('./copy-en').then((mod) => mod.ABOUT_COPY_EN)
      : locale === 'ja'
        ? import('./copy-ja').then((mod) => mod.ABOUT_COPY_JA)
        : import('./copy-vi').then((mod) => mod.ABOUT_COPY_VI)
  )
    .then((bundle) => {
      loadedAboutCopy[locale] = bundle;
      return bundle;
    })
    .finally(() => {
      inflightAboutCopyLoads.delete(locale);
    });

  inflightAboutCopyLoads.set(locale, loaderPromise);
  return loaderPromise;
}
