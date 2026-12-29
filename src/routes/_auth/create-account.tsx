import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

export const Route = createFileRoute('/_auth/create-account')({
  head: () => ({
    meta: [{ title: 'Create Account | Code & Cafe' }],
  }),
  component: lazyRouteComponent(
    () => import('@/components/pages/auth/CreateAccountPage'),
  ),
});
