import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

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
  component: lazyRouteComponent(
    () => import('@/components/pages/auth/SsoCallbackPage'),
  ),
});
