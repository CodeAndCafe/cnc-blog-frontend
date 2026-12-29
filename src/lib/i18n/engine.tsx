import React, {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';

export type TOptions = Record<string, unknown> & {
  defaultValue?: string;
  returnObjects?: boolean;
};

export interface TFunction {
  (key: string, defaultValue?: string): string;
  (key: string, options: TOptions & { returnObjects: true }): unknown;
  (key: string, options?: TOptions): string;
}

type LanguageChangeListener = (lng: string) => void;
type StoreListener = () => void;

export interface I18nInstance {
  language: string;
  resolvedLanguage: string;
  isInitialized: boolean;
  t: TFunction;
  changeLanguage(lang: string): Promise<void>;
  addResourceBundle(
    lng: string,
    ns: string,
    resources: Record<string, unknown>,
    deep?: boolean,
    overwrite?: boolean,
  ): I18nInstance;
  on(event: string, listener: LanguageChangeListener): void;
  off(event: string, listener: LanguageChangeListener): void;
  subscribe(listener: StoreListener): () => void;
  getVersion(): number;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function deepMergeTracked(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
  overwrite: boolean,
): { merged: Record<string, unknown>; changed: boolean } {
  let changed = false;
  const out: Record<string, unknown> = { ...target };
  for (const [key, val] of Object.entries(source)) {
    const prev = out[key];
    if (isPlainObject(prev) && isPlainObject(val)) {
      const nested = deepMergeTracked(prev, val, overwrite);
      if (nested.changed) {
        out[key] = nested.merged;
        changed = true;
      }
    } else if (overwrite || !(key in out)) {
      if (!Object.is(prev, val)) {
        out[key] = val;
        changed = true;
      }
    }
  }
  return { merged: changed ? out : target, changed };
}

function lookupPath(
  root: Record<string, unknown> | undefined,
  key: string,
): unknown {
  if (!root) return undefined;
  if (key in root) return root[key];
  const parts = key.split('.');
  let curr: unknown = root;
  for (let i = 0; i < parts.length; i += 1) {
    if (!isPlainObject(curr)) return undefined;
    curr = curr[parts[i]];
    if (curr === undefined) return undefined;
  }
  return curr;
}

function interpolate(
  template: string,
  params?: Record<string, unknown>,
): string {
  if (!params || !template.includes('{{')) return template;
  return template.replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (match, name: string) => {
    const val = params[name];
    if (val === undefined || val === null) return match;
    return String(val);
  });
}

export function createI18nInstance(options: {
  resources: Record<string, { translation: Record<string, unknown> }>;
  lng: string;
  fallbackLng?: string;
}): I18nInstance {
  const fallbackLng = options.fallbackLng || 'vi';
  const bundles: Record<string, Record<string, unknown>> = {};
  for (const [lang, entry] of Object.entries(options.resources)) {
    bundles[lang] = entry?.translation ? { ...entry.translation } : {};
  }

  let currentLang = options.lng || fallbackLng;
  let version = 0;
  const langListeners = new Set<LanguageChangeListener>();
  const storeListeners = new Set<StoreListener>();

  const notifyStore = () => {
    version += 1;
    storeListeners.forEach((fn) => {
      fn();
    });
  };

  const tImpl = (
    key: string,
    second?: string | TOptions,
  ): string | unknown => {
    const opts = typeof second === 'object' && second !== null ? second : undefined;
    const defaultValue =
      typeof second === 'string'
        ? second
        : typeof opts?.defaultValue === 'string'
          ? opts.defaultValue
          : undefined;

    let raw = lookupPath(bundles[currentLang], key);
    if (raw === undefined && currentLang !== fallbackLng) {
      raw = lookupPath(bundles[fallbackLng], key);
    }

    if (opts?.returnObjects) {
      if (raw !== undefined) return raw;
      return defaultValue ?? key;
    }

    if (typeof raw === 'string') {
      return interpolate(raw, opts);
    }
    if (typeof raw === 'number' || typeof raw === 'boolean') {
      return String(raw);
    }
    if (defaultValue !== undefined) {
      return interpolate(defaultValue, opts);
    }
    return key;
  };

  const instance: I18nInstance = {
    get language() {
      return currentLang;
    },
    get resolvedLanguage() {
      return currentLang;
    },
    isInitialized: true,
    t: tImpl as TFunction,
    async changeLanguage(lang: string) {
      const next = (lang || fallbackLng).trim();
      if (next === currentLang) return;
      currentLang = next;
      notifyStore();
      langListeners.forEach((fn) => {
        try {
          fn(next);
        } catch {
          // Ignore individual listener failures
        }
      });
    },
    addResourceBundle(
      lng: string,
      _ns: string,
      resources: Record<string, unknown>,
      deep = true,
      overwrite = true,
    ) {
      const existing = bundles[lng] || {};
      if (deep) {
        const result = deepMergeTracked(existing, resources, overwrite);
        if (!result.changed) {
          return instance;
        }
        bundles[lng] = result.merged;
      } else {
        const next = overwrite
          ? { ...existing, ...resources }
          : { ...resources, ...existing };
        bundles[lng] = next;
      }
      if (storeListeners.size > 0) {
        notifyStore();
      } else {
        version += 1;
      }
      return instance;
    },
    on(event: string, listener: LanguageChangeListener) {
      if (event === 'languageChanged') {
        langListeners.add(listener);
      }
    },
    off(event: string, listener: LanguageChangeListener) {
      if (event === 'languageChanged') {
        langListeners.delete(listener);
      }
    },
    subscribe(listener: StoreListener) {
      storeListeners.add(listener);
      return () => {
        storeListeners.delete(listener);
      };
    },
    getVersion() {
      return version;
    },
  };

  return instance;
}

const defaultClientSingleton = createI18nInstance({
  resources: {},
  lng: 'vi',
  fallbackLng: 'vi',
});
defaultClientSingleton.isInitialized = false;

export const sharedI18nInstance = defaultClientSingleton;

const I18nContext = createContext<I18nInstance>(defaultClientSingleton);

export function I18nextProvider({
  i18n,
  children,
}: {
  i18n: I18nInstance;
  children: React.ReactNode;
}) {
  return React.createElement(I18nContext.Provider, { value: i18n }, children);
}

export function useTranslation(): {
  t: TFunction;
  i18n: I18nInstance;
  ready: boolean;
} {
  const i18n = useContext(I18nContext);
  const version = useSyncExternalStore(
    i18n.subscribe,
    i18n.getVersion,
    i18n.getVersion,
  );
  return useMemo(
    () => ({
      t: i18n.t,
      i18n,
      ready: version >= 0,
    }),
    [i18n, version],
  );
}
