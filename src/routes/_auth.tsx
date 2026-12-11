import { createFileRoute, Outlet } from '@tanstack/react-router';

import { redirectIfAuthenticatedGuard } from '@/lib/auth-guard';

export const Route = createFileRoute('/_auth')({
  beforeLoad: redirectIfAuthenticatedGuard,
  head: () => ({
    meta: [{ name: 'robots', content: 'noindex, nofollow, nocache' }],
  }),
  component: AuthLayout,
});

function AuthLayout() {
  return <Outlet />;
}
