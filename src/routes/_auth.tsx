import { createFileRoute, Outlet } from '@tanstack/react-router';

import { redirectIfAuthenticatedGuard } from '@/lib/auth-guard';

import routesExtraCss from '@/styles/routes-extra.css?url';

export const Route = createFileRoute('/_auth')({
  beforeLoad: redirectIfAuthenticatedGuard,
  head: () => ({
    meta: [{ name: 'robots', content: 'noindex, nofollow, nocache' }],
    links: [{ rel: 'stylesheet', href: routesExtraCss }],
  }),
  component: AuthLayout,
});

function AuthLayout() {
  return <Outlet />;
}
