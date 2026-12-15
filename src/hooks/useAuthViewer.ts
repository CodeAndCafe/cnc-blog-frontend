'use client';

import { startTransition, useEffect, useMemo, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useSelector } from 'react-redux';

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

/**
 * Hydration-safe client auth viewer state.
 * Always returns unauthenticated defaults during SSR and before first client mount
 * so server and client trees never diverge on hydration.
 */
export function useAuthViewer(): IAuthViewer {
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
        isAuthenticated: false,
        token: '',
        userId: null,
        username: '',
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
    cookies.accessToken,
    cookies.ssoToken,
    cookies.userId,
    cookies.username,
    reduxUserIdRaw,
    reduxUsernameRaw,
  ]);
}
