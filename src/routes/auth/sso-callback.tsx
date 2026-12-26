import { createFileRoute, useNavigate } from '@tanstack/react-router';
import React, { Suspense, useEffect } from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';

import BrandLogo from '@/components/brand/BrandLogo';

import { login, setUsername } from '@/store/auth.store';

import { getProfileRequest } from '@/requests/auth/loginRequest';
import routesExtraCss from '@/styles/routes-extra.css?url';

type SsoCallbackSearch = {
  token?: string;
  userId?: string;
  error?: string;
  redirect?: string;
};

export const Route = createFileRoute('/auth/sso-callback')({
  validateSearch: (search: Record<string, unknown>): SsoCallbackSearch => ({
    token: typeof search.token === 'string' ? search.token : undefined,
    userId: typeof search.userId === 'string' ? search.userId : undefined,
    error: typeof search.error === 'string' ? search.error : undefined,
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  head: () => ({
    meta: [
      { title: 'Signing In | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
      { name: 'referrer', content: 'no-referrer' },
    ],
    links: [{ rel: 'stylesheet', href: routesExtraCss }],
  }),
  component: SsoCallbackPage,
});

function SsoCallbackHandler() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { token, userId, error, redirect: redirectParam } = Route.useSearch();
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

function SsoCallbackPage() {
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
