'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect } from 'react';
import { useCookies } from 'react-cookie';
import { useDispatch } from 'react-redux';

import BrandLogo from '@/components/brand/BrandLogo';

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
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-6 text-center sm:px-6 sm:py-10">
      <BrandLogo variant="mark" size="lg" />
      <h1 className="text-lg font-semibold leading-snug tracking-tight text-[var(--color-01)]">
        Signing you in to Code &amp; Cafe
      </h1>
      <p className="text-sm text-[var(--color-05)]">
        Completing Rauthy SSO authentication...
      </p>
    </main>
  );
}

export default function SsoCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-6 text-center sm:px-6 sm:py-10">
          <BrandLogo variant="mark" size="lg" />
          <h1 className="text-lg font-semibold leading-snug tracking-tight text-[var(--color-01)]">
            Completing sign-in
          </h1>
          <p className="text-sm text-[var(--color-05)]">
            Preparing your Code &amp; Cafe session...
          </p>
        </main>
      }
    >
      <SsoCallbackHandler />
    </Suspense>
  );
}
