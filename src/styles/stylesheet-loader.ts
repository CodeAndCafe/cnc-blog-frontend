import routesExtraCssUrl from '@/styles/routes-extra.css?url';
import tokensPresetsCssUrl from '@/styles/tokens-presets.css?url';

export const THEME_PRESETS_LINK_ID = 'cnc-theme-presets-css';
export const ROUTES_EXTRA_LINK_ID = 'cnc-routes-extra-css';

const pendingLinkPromises = new Map<string, Promise<void>>();
const pendingPreloadPromises = new Map<string, Promise<void>>();

function isStylesheetAlreadyLoaded(href: string): boolean {
  if (typeof document === 'undefined' || !href) {
    return true;
  }
  const existing = document.querySelector(
    `link[rel="stylesheet"][href="${href}"]`,
  ) as HTMLLinkElement | null;
  return Boolean(existing?.sheet);
}

function ensureStylesheetLink(id: string, href: string): Promise<void> {
  if (typeof document === 'undefined' || !href) {
    return Promise.resolve();
  }

  const existing = (document.getElementById(id) ||
    document.querySelector(
      `link[rel="stylesheet"][href="${href}"]`,
    )) as HTMLLinkElement | null;

  if (existing) {
    if (existing.sheet) {
      return Promise.resolve();
    }
    const pending = pendingLinkPromises.get(id);
    if (pending) {
      return pending;
    }
    const attachPromise = new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        pendingLinkPromises.delete(id);
        resolve();
      };
      existing.addEventListener('load', done, { once: true });
      existing.addEventListener('error', done, { once: true });
      window.setTimeout(done, 4000);
    });
    pendingLinkPromises.set(id, attachPromise);
    return attachPromise;
  }

  const promise = new Promise<void>((resolve) => {
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = href;

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      pendingLinkPromises.delete(id);
      resolve();
    };

    link.addEventListener('load', done, { once: true });
    link.addEventListener('error', done, { once: true });
    window.setTimeout(done, 4000);
    document.head.appendChild(link);
  });

  pendingLinkPromises.set(id, promise);
  return promise;
}

export function preloadStylesheet(href: string): void {
  void preloadStylesheetLoaded(href);
}

export function preloadStylesheetLoaded(href: string): Promise<void> {
  if (typeof document === 'undefined' || !href) {
    return Promise.resolve();
  }
  if (isStylesheetAlreadyLoaded(href)) {
    return Promise.resolve();
  }

  const pending = pendingPreloadPromises.get(href);
  if (pending) {
    return pending;
  }

  const existingPreload = document.querySelector(
    `link[rel="preload"][as="style"][href="${href}"]`,
  ) as HTMLLinkElement | null;
  if (existingPreload?.dataset.cncLoaded === '1') {
    return Promise.resolve();
  }

  const promise = new Promise<void>((resolve) => {
    const link = existingPreload ?? document.createElement('link');
    if (!existingPreload) {
      link.rel = 'preload';
      link.as = 'style';
      link.href = href;
      link.dataset.cncStylePreload = '1';
    }

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      link.dataset.cncLoaded = '1';
      pendingPreloadPromises.delete(href);
      resolve();
    };

    link.addEventListener('load', done, { once: true });
    link.addEventListener('error', done, { once: true });
    window.setTimeout(done, 2500);

    if (!existingPreload) {
      document.head.appendChild(link);
    }
  });

  pendingPreloadPromises.set(href, promise);
  return promise;
}

export function getThemePresetsStylesheetUrl(): string {
  return tokensPresetsCssUrl;
}

export function ensureThemePresetsStylesheet(): Promise<void> {
  return ensureStylesheetLink(THEME_PRESETS_LINK_ID, tokensPresetsCssUrl);
}

export function isThemePresetsStylesheetLoaded(): boolean {
  if (typeof document === 'undefined' || !tokensPresetsCssUrl) {
    return true;
  }
  const existing = (document.getElementById(THEME_PRESETS_LINK_ID) ||
    document.querySelector(
      `link[rel="stylesheet"][href="${tokensPresetsCssUrl}"]`,
    )) as HTMLLinkElement | null;
  return Boolean(existing?.sheet);
}

export function ensureRoutesExtraStylesheet(): void {
  void ensureStylesheetLink(ROUTES_EXTRA_LINK_ID, routesExtraCssUrl);
}

export function ensureRoutesExtraStylesheetLoaded(): Promise<void> {
  return ensureStylesheetLink(ROUTES_EXTRA_LINK_ID, routesExtraCssUrl);
}
