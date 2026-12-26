import routesExtraCssUrl from '@/styles/routes-extra.css?url';
import tokensPresetsCssUrl from '@/styles/tokens-presets.css?url';

export const THEME_PRESETS_LINK_ID = 'cnc-theme-presets-css';
export const ROUTES_EXTRA_LINK_ID = 'cnc-routes-extra-css';

const pendingLinkPromises = new Map<string, Promise<void>>();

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
    return Promise.resolve();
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

export function getThemePresetsStylesheetUrl(): string {
  return tokensPresetsCssUrl;
}

export function ensureThemePresetsStylesheet(): void {
  void ensureStylesheetLink(THEME_PRESETS_LINK_ID, tokensPresetsCssUrl);
}

export function ensureRoutesExtraStylesheet(): void {
  void ensureStylesheetLink(ROUTES_EXTRA_LINK_ID, routesExtraCssUrl);
}

export function ensureRoutesExtraStylesheetLoaded(): Promise<void> {
  return ensureStylesheetLink(ROUTES_EXTRA_LINK_ID, routesExtraCssUrl);
}
