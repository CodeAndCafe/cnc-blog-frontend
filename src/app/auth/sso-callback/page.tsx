'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect } from 'react';
import { useCookies } from 'react-cookie';
import { useDispatch } from 'react-redux';

import { login, setUsername } from '@/store/auth.store';

import { getProfileRequest } from '@/requests/auth/loginRequest';

function SsoCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch();
  const [, setCookie] = useCookies([
    'userId',
    'ssoToken',
    'accessToken',
    'isLoggedIn',
    'username',
  ]);

  const token = searchParams.get('token');
  const userId = searchParams.get('userId');
  const error = searchParams.get('error');
  const redirectParam = searchParams.get('redirect');
  const safeRedirectPath =
    redirectParam &&
    redirectParam.startsWith('/') &&
    !redirectParam.startsWith('//')
      ? redirectParam
      : '/';

  useEffect(() => {
    if (error || !token || !userId) {
      router.replace('/login?error=auth_failed');
      return;
    }

    const cookieOpts = { path: '/', maxAge: 30 * 24 * 60 * 60 };
    setCookie('userId', userId, cookieOpts);
    setCookie('ssoToken', token, cookieOpts);
    setCookie('accessToken', token, cookieOpts);
    setCookie('isLoggedIn', true, cookieOpts);
    dispatch(login(userId));

    getProfileRequest(token)
      .then((profile) => {
        if (profile?.username) {
          setCookie('username', profile.username, cookieOpts);
          dispatch(setUsername(profile.username));
        }
      })
      .catch(() => {})
      .finally(() => {
        window.location.href = safeRedirectPath;
      });
  }, [token, userId, error, safeRedirectPath, dispatch, router, setCookie]);

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="text-center text-sm text-[var(--color-05)]">
        Signing you in with Rauthy SSO...
      </div>
    </div>
  );
}

export default function SsoCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center px-6">
          <div className="text-center text-sm text-[var(--color-05)]">
            Completing sign-in...
          </div>
        </div>
      }
    >
      <SsoCallbackHandler />
    </Suspense>
  );
}
