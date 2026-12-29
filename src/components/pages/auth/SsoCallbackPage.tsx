import { getRouteApi, useNavigate } from '@tanstack/react-router';
import React, { Suspense, useEffect } from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';

import BrandLogo from '@/components/brand/BrandLogo';

import { login, setUsername, useDispatch } from '@/store/auth.store';

import { getProfileRequest } from '@/requests/auth/loginRequest';

type SsoCallbackSearch = {
  token?: string;
  userId?: string;
  error?: string;
  redirect?: string;
};

function SsoCallbackHandler() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { token, userId, error, redirect: redirectParam } = getRouteApi('/auth/sso-callback').useSearch();
  const [, setCookie] = useCookies([
    'userId',
    'ssoToken',
    'accessToken',
    'isLoggedIn',
    'username',
  ]);

  const safeRedirectPath =
    redirectParam &&
    redirectParam.startsWith('/') &&
    !redirectParam.startsWith('//')
      ? redirectParam
      : '/';

  useEffect(() => {
    if (error || !token || !userId) {
      void navigate({
        to: '/login',
        search: { error: 'auth_failed' },
        replace: true,
      });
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
  }, [token, userId, error, safeRedirectPath, dispatch, navigate, setCookie]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-6 text-center sm:px-6 sm:py-10">
      <BrandLogo variant="mark" size="lg" />
      <h1 className="text-lg font-semibold leading-snug tracking-tight text-[var(--color-01)]">
        {t('pages.sso.processing')}
      </h1>
      <p className="text-sm text-[var(--color-05)]">Code &amp; Cafe</p>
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
