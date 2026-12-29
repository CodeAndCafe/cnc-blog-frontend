'use client';

import React, {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useCookies } from '@/lib/cookies';

import { useSelector } from '@/store/auth.store';

import type { IInitialAuthState } from '@/server/loaders';
import { isValidUuid } from '@/utils/auth';
import { decodeJwtUser } from '@/utils/post-ownership';

import type { IUserState } from '@/types/store';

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

const InitialAuthContext =
  createContext<IInitialAuthState>(DEFAULT_INITIAL_AUTH);

export function InitialAuthProvider({
  value,
  children,
}: {
  value?: IInitialAuthState;
  children: React.ReactNode;
}) {
  return React.createElement(
    InitialAuthContext.Provider,
    { value: value ?? DEFAULT_INITIAL_AUTH },
    children,
  );
}

export function useInitialAuth(): IInitialAuthState {
  return useContext(InitialAuthContext);
}

/**
 * Hydration-safe client auth viewer state.
 * Uses request-scoped SSR `initialAuth` (anonymous defaults on cached public pages,
 * cookie-derived identity on uncached authenticated pages) before first client mount
 * so server and client trees match on frame 1 without post-hydration layout shifts.
 */
export function useAuthViewer(): IAuthViewer {
  const initialAuth = useInitialAuth();
  const [mounted, setMounted] = useState(false);
  const reduxUserIdRaw = useSelector((state: IUserState) => state.user?.userId);
  const reduxUsernameRaw = useSelector(
    (state: IUserState) => state.user?.username,
  );
  const [cookies] = useCookies([
    'accessToken',
    'ssoToken',
    'userId',
    'username',
  ]);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  return useMemo<IAuthViewer>(() => {
    if (!mounted) {
      return {
        mounted: false,
        isAuthenticated: initialAuth.isAuthenticated,
        token: '',
        userId: initialAuth.userId,
        username: initialAuth.username,
      };
    }

    const rawToken = cookies.accessToken || cookies.ssoToken;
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

    const jwtUser = decodeJwtUser(token);
    const cookieUserId =
      typeof cookies.userId === 'string' && isValidUuid(cookies.userId)
        ? cookies.userId.trim()
        : null;
    const reduxUserId =
      typeof reduxUserIdRaw === 'string' && isValidUuid(reduxUserIdRaw)
        ? reduxUserIdRaw.trim()
        : null;

    const userId = jwtUser?.id || cookieUserId || reduxUserId || null;

    const cookieUsername =
      typeof cookies.username === 'string' ? cookies.username.trim() : '';
    const reduxUsername =
      typeof reduxUsernameRaw === 'string' ? reduxUsernameRaw.trim() : '';
    const username = jwtUser?.username || cookieUsername || reduxUsername || '';

    return {
      mounted: true,
      isAuthenticated: true,
      token,
      userId,
      username,
    };
  }, [
    mounted,
    initialAuth.isAuthenticated,
    initialAuth.userId,
    initialAuth.username,
    cookies.accessToken,
    cookies.ssoToken,
    cookies.userId,
    cookies.username,
    reduxUserIdRaw,
    reduxUsernameRaw,
  ]);
}
