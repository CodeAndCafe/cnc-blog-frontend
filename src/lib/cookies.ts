'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
} from 'react';

export interface CookieSetOptions {
  path?: string;
  expires?: Date;
  maxAge?: number;
  domain?: string;
  secure?: boolean;
  sameSite?: boolean | 'none' | 'lax' | 'strict';
  httpOnly?: boolean;
}

export type CookieChangeListener = (change: {
  name: string;
  value?: unknown;
}) => void;

type CookieRecord = Record<string, unknown>;

function decodeCookieValue(raw: string): unknown {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (decoded === 'true') return true;
  if (decoded === 'false') return false;
  if (
    (decoded.startsWith('{') && decoded.endsWith('}')) ||
    (decoded.startsWith('[') && decoded.endsWith(']'))
  ) {
    try {
      return JSON.parse(decoded) as unknown;
    } catch {
      return decoded;
    }
  }
  return decoded;
}

function encodeCookieValue(value: unknown): string {
  if (typeof value === 'string') {
    return encodeURIComponent(value);
  }
  if (typeof value === 'boolean' || typeof value === 'number') {
    return encodeURIComponent(String(value));
  }
  try {
    return encodeURIComponent(JSON.stringify(value));
  } catch {
    return encodeURIComponent(String(value));
  }
}

function parseDocumentCookies(): CookieRecord {
  if (typeof document === 'undefined' || !document.cookie) {
    return {};
  }
  const result: CookieRecord = {};
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const rawKey = part.slice(0, eqIdx).trim();
    if (!rawKey) continue;
    let key = rawKey;
    try {
      key = decodeURIComponent(rawKey);
    } catch {
      key = rawKey;
    }
    const rawVal = part.slice(eqIdx + 1).trim();
    result[key] = decodeCookieValue(rawVal);
  }
  return result;
}

function serializeCookie(
  name: string,
  value: unknown,
  options?: CookieSetOptions,
): string {
  let str = `${encodeURIComponent(name)}=${encodeCookieValue(value)}`;
  if (options) {
    if (typeof options.maxAge === 'number' && Number.isFinite(options.maxAge)) {
      str += `; Max-Age=${Math.floor(options.maxAge)}`;
    }
    if (options.domain) {
      str += `; Domain=${options.domain}`;
    }
    if (options.path) {
      str += `; Path=${options.path}`;
    }
    if (options.expires instanceof Date) {
      str += `; Expires=${options.expires.toUTCString()}`;
    }
    if (options.secure) {
      str += '; Secure';
    }
    if (options.sameSite) {
      const sameSite =
        options.sameSite === true
          ? 'Strict'
          : options.sameSite === 'lax'
            ? 'Lax'
            : options.sameSite === 'strict'
              ? 'Strict'
              : 'None';
      str += `; SameSite=${sameSite}`;
    }
  }
  return str;
}

const globalCookieListeners = new Set<CookieChangeListener>();
let cachedCookieString: string | null = null;
let cachedCookieSnapshot: CookieRecord = {};

function readBrowserSnapshot(): CookieRecord {
  if (typeof document === 'undefined') {
    return EMPTY_COOKIES;
  }
  const current = document.cookie || '';
  if (current !== cachedCookieString) {
    cachedCookieString = current;
    cachedCookieSnapshot = parseDocumentCookies();
  }
  return cachedCookieSnapshot;
}

function notifyAllCookieListeners(name: string, value?: unknown): void {
  cachedCookieString = null;
  globalCookieListeners.forEach((listener) => {
    try {
      listener({ name, value });
    } catch {
      // Ignore individual listener errors
    }
  });
}

const EMPTY_COOKIES: CookieRecord = Object.freeze({});

export class Cookies {
  private readonly localListeners = new Set<CookieChangeListener>();

  get<T = unknown>(name: string): T | undefined {
    const all = readBrowserSnapshot();
    return all[name] as T | undefined;
  }

  getAll(): CookieRecord {
    return readBrowserSnapshot();
  }

  set(name: string, value: unknown, options?: CookieSetOptions): void {
    if (typeof document === 'undefined') return;
    document.cookie = serializeCookie(name, value, options);
    notifyAllCookieListeners(name, value);
    this.localListeners.forEach((listener) => {
      if (!globalCookieListeners.has(listener)) {
        listener({ name, value });
      }
    });
  }

  remove(name: string, options?: CookieSetOptions): void {
    if (typeof document === 'undefined') return;
    const removeOpts: CookieSetOptions = {
      ...options,
      expires: new Date(0),
      maxAge: 0,
    };
    document.cookie = serializeCookie(name, '', removeOpts);
    notifyAllCookieListeners(name, undefined);
    this.localListeners.forEach((listener) => {
      if (!globalCookieListeners.has(listener)) {
        listener({ name, value: undefined });
      }
    });
  }

  addChangeListener(callback: CookieChangeListener): void {
    this.localListeners.add(callback);
    globalCookieListeners.add(callback);
  }

  removeChangeListener(callback: CookieChangeListener): void {
    this.localListeners.delete(callback);
    globalCookieListeners.delete(callback);
  }
}

let defaultBrowserCookies: Cookies | null = null;

/**
 * Returns a shared browser-only `Cookies` instance so HTTP auth handling
 * and React `<CookiesProvider>` stay synchronously in sync.
 * Returns `undefined` during SSR so server requests never share cookie state.
 */
export function getBrowserCookies(): Cookies | undefined {
  if (typeof window === 'undefined') return undefined;
  if (!defaultBrowserCookies) {
    defaultBrowserCookies = new Cookies();
  }
  return defaultBrowserCookies;
}

function getDefaultCookies(): Cookies | undefined {
  return getBrowserCookies();
}

const CookiesContext = createContext<Cookies | undefined>(undefined);

export function CookiesProvider({
  cookies,
  children,
}: {
  cookies?: Cookies;
  children: React.ReactNode;
}) {
  return React.createElement(
    CookiesContext.Provider,
    { value: cookies },
    children,
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CookieValues = Record<string, any>;

export function useCookies(
  dependencies?: string[],
): [
  CookieValues,
  (name: string, value: unknown, options?: CookieSetOptions) => void,
  (name: string, options?: CookieSetOptions) => void,
] {
  const ctxCookies = useContext(CookiesContext);
  const cookiesInstance = ctxCookies ?? getDefaultCookies();
  const depsKey = dependencies ? dependencies.join('\0') : '';

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!cookiesInstance) return () => {};
      const depSet = depsKey ? new Set(depsKey.split('\0')) : null;
      const listener: CookieChangeListener = ({ name }) => {
        if (!depSet || depSet.has(name)) {
          onStoreChange();
        }
      };
      cookiesInstance.addChangeListener(listener);
      return () => {
        cookiesInstance.removeChangeListener(listener);
      };
    },
    [cookiesInstance, depsKey],
  );

  const snapshot = useSyncExternalStore(
    subscribe,
    readBrowserSnapshot,
    () => EMPTY_COOKIES,
  );

  const setCookie = useCallback(
    (name: string, value: unknown, options?: CookieSetOptions) => {
      cookiesInstance?.set(name, value, options);
    },
    [cookiesInstance],
  );

  const removeCookie = useCallback(
    (name: string, options?: CookieSetOptions) => {
      cookiesInstance?.remove(name, options);
    },
    [cookiesInstance],
  );

  return [snapshot as CookieValues, setCookie, removeCookie];
}
