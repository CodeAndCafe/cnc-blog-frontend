'use client';

import React, {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  type CookieChangeListener,
  getBrowserCookies,
} from '@/lib/cookies';

import { store } from '@/store/auth.store';

import type { IInitialAuthState } from '@/server/loaders';
import { isValidUuid } from '@/utils/auth';
import {
  decodeJwtUser,
  type IDecodedJwtUser,
} from '@/utils/post-ownership';

export interface IAuthViewer {
  mounted: boolean;
  isAuthenticated: boolean;
  token: string;
  userId: string | null;
  username: string;
}

const DEFAULT_INITIAL_AUTH: IInitialAuthState = {
  isAuthenticated: false,
  userId: null,
  username: '',
};

const FALLBACK_ANON_VIEWER: IAuthViewer = Object.freeze({
  mounted: false,
  isAuthenticated: false,
  token: '',
  userId: null,
  username: '',
});

const InitialAuthContext =
  createContext<IInitialAuthState>(DEFAULT_INITIAL_AUTH);

const AuthViewerContext = createContext<IAuthViewer | null>(null);

let cachedJwtToken: string | null = null;
let cachedJwtResult: IDecodedJwtUser | null = null;
let jwtDecodeCallCount = 0;

/**
 * Single-entry memoized JWT payload decoder so repeated lookups across cards,
 * headers, and providers perform at most 1 base64/JSON decode per active token.
 */
export function decodeJwtUserCached(
  token: string | null | undefined,
): IDecodedJwtUser | null {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const trimmed = token.trim();
  if (!trimmed) {
    return null;
  }
  if (cachedJwtToken === trimmed) {
    return cachedJwtResult;
  }
  jwtDecodeCallCount += 1;
  cachedJwtToken = trimmed;
  cachedJwtResult = decodeJwtUser(trimmed);
  return cachedJwtResult;
}

export function getJwtDecodeCount(): number {
  return jwtDecodeCallCount;
}

export function resetJwtDecodeCache(): void {
  cachedJwtToken = null;
  cachedJwtResult = null;
  jwtDecodeCallCount = 0;
}

export const PROFILE_SYNC_STORAGE_KEY = 'cnc_profile_sync_v1';
export const PROFILE_SYNC_TTL_MS = 10 * 60 * 1000;

interface IProfileSyncRecord {
  userId: string;
  username: string;
  tokenSig: string;
  syncedAt: number;
}

export function computeTokenFingerprint(token: string): string {
  const trimmed = token.trim();
  if (!trimmed) return '';
  const tail = trimmed.slice(-12);
  let hash = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    hash = ((hash << 5) - hash + trimmed.charCodeAt(i)) | 0;
  }
  return `${trimmed.length}:${(hash >>> 0).toString(36)}:${tail.length}`;
}

export function hasFreshProfileSync(
  userId: string,
  username: string,
  token: string,
  nowMs = Date.now(),
): boolean {
  if (!userId || !username || !token || typeof window === 'undefined') {
    return false;
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_SYNC_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<IProfileSyncRecord>;
    if (
      parsed.userId !== userId ||
      parsed.username !== username ||
      parsed.tokenSig !== computeTokenFingerprint(token) ||
      typeof parsed.syncedAt !== 'number'
    ) {
      return false;
    }
    return nowMs - parsed.syncedAt >= 0 && nowMs - parsed.syncedAt < PROFILE_SYNC_TTL_MS;
  } catch {
    return false;
  }
}

export function writeProfileSyncRecord(
  userId: string,
  username: string,
  token: string,
  nowMs = Date.now(),
): void {
  if (!userId || !username || !token || typeof window === 'undefined') {
    return;
  }
  try {
    const payload: IProfileSyncRecord = {
      userId,
      username,
      tokenSig: computeTokenFingerprint(token),
      syncedAt: nowMs,
    };
    window.localStorage.setItem(
      PROFILE_SYNC_STORAGE_KEY,
      JSON.stringify(payload),
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearProfileSyncRecord(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROFILE_SYNC_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface IResolveAuthViewerInput {
  mounted: boolean;
  initialAuth: IInitialAuthState;
  accessToken?: unknown;
  ssoToken?: unknown;
  cookieUserId?: unknown;
  cookieUsername?: unknown;
  reduxUserId?: unknown;
  reduxUsername?: unknown;
}

export function resolveAuthViewer({
  mounted,
  initialAuth,
  accessToken,
  ssoToken,
  cookieUserId: rawCookieUserId,
  cookieUsername: rawCookieUsername,
  reduxUserId: rawReduxUserId,
  reduxUsername: rawReduxUsername,
}: IResolveAuthViewerInput): IAuthViewer {
  if (!mounted) {
    return {
      mounted: false,
      isAuthenticated: initialAuth.isAuthenticated,
      token: '',
      userId: initialAuth.userId,
      username: initialAuth.username,
    };
  }

  const rawToken = accessToken || ssoToken;
  const token =
    typeof rawToken === 'string'
      ? rawToken.trim()
      : rawToken
        ? String(rawToken).trim()
        : '';
  const isAuthenticated = Boolean(token);

  if (!isAuthenticated) {
    return {
      mounted: true,
      isAuthenticated: false,
      token: '',
      userId: null,
      username: '',
    };
  }

  const jwtUser = decodeJwtUserCached(token);
  const cookieUserId =
    typeof rawCookieUserId === 'string' && isValidUuid(rawCookieUserId)
      ? rawCookieUserId.trim()
      : null;
  const reduxUserId =
    typeof rawReduxUserId === 'string' && isValidUuid(rawReduxUserId)
      ? rawReduxUserId.trim()
      : null;

  const userId = jwtUser?.id || cookieUserId || reduxUserId || null;

  const cookieUsername =
    typeof rawCookieUsername === 'string' ? rawCookieUsername.trim() : '';
  const reduxUsername =
    typeof rawReduxUsername === 'string' ? rawReduxUsername.trim() : '';
  const username = jwtUser?.username || cookieUsername || reduxUsername || '';

  return {
    mounted: true,
    isAuthenticated: true,
    token,
    userId,
    username,
  };
}

const WATCHED_AUTH_COOKIES = new Set([
  'accessToken',
  'ssoToken',
  'userId',
  'username',
]);

function sameAuthViewer(a: IAuthViewer | null, b: IAuthViewer): boolean {
  return (
    a !== null &&
    a.mounted === b.mounted &&
    a.isAuthenticated === b.isAuthenticated &&
    a.token === b.token &&
    a.userId === b.userId &&
    a.username === b.username
  );
}

function SharedAuthViewerProvider({
  initialAuth,
  children,
}: {
  initialAuth: IInitialAuthState;
  children?: React.ReactNode;
}) {
  const initialAuthRef = useRef(initialAuth);
  initialAuthRef.current = initialAuth;

  const [clientViewer, setClientViewer] = useState<IAuthViewer | null>(null);

  useEffect(() => {
    const cookiesInstance = getBrowserCookies();
    const syncFromClient = () => {
      const allCookies = cookiesInstance?.getAll() ?? {};
      const authUser = store.getState().user;
      const next = resolveAuthViewer({
        mounted: true,
        initialAuth: initialAuthRef.current,
        accessToken: allCookies.accessToken,
        ssoToken: allCookies.ssoToken,
        cookieUserId: allCookies.userId,
        cookieUsername: allCookies.username,
        reduxUserId: authUser?.userId,
        reduxUsername: authUser?.username,
      });
      startTransition(() => {
        setClientViewer((prev) => (sameAuthViewer(prev, next) ? prev : next));
      });
    };

    syncFromClient();

    const onCookieChange: CookieChangeListener = ({ name }) => {
      if (WATCHED_AUTH_COOKIES.has(name)) {
        syncFromClient();
      }
    };
    cookiesInstance?.addChangeListener(onCookieChange);
    const unsubStore = store.subscribe(syncFromClient);

    return () => {
      cookiesInstance?.removeChangeListener(onCookieChange);
      unsubStore();
    };
  }, []);

  const ssrViewer = useMemo<IAuthViewer>(
    () =>
      resolveAuthViewer({
        mounted: false,
        initialAuth,
      }),
    [initialAuth],
  );

  const viewer = clientViewer ?? ssrViewer;

  return React.createElement(
    AuthViewerContext.Provider,
    { value: viewer },
    children,
  );
}

export function InitialAuthProvider({
  value,
  children,
}: {
  value?: IInitialAuthState;
  children?: React.ReactNode;
}) {
  const initialAuth = value ?? DEFAULT_INITIAL_AUTH;
  return React.createElement(
    InitialAuthContext.Provider,
    { value: initialAuth },
    React.createElement(SharedAuthViewerProvider, { initialAuth }, children),
  );
}

export const AuthViewerProvider = InitialAuthProvider;

export function useInitialAuth(): IInitialAuthState {
  return useContext(InitialAuthContext);
}

/**
 * Hydration-safe shared client auth viewer state.
 * Subscribes to ONE root `AuthViewerContext` (single mount transition, single cookie/store
 * subscription, and single memoized JWT decode) so rendering 9+ post cards on `/`
 * incurs zero duplicate effects or JWT base64/JSON parses.
 */
export function useAuthViewer(): IAuthViewer {
  const shared = useContext(AuthViewerContext);
  if (shared !== null) {
    return shared;
  }
  return FALLBACK_ANON_VIEWER;
}
