import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

type VerifyEmailSearch = {
  token?: string;
};

export const Route = createFileRoute('/_auth/verify-email')({
  validateSearch: (search: Record<string, unknown>): VerifyEmailSearch => ({
    token: typeof search.token === 'string' ? search.token : undefined,
  }),
  head: () => ({
    meta: [{ title: 'Verify Email | Code & Cafe' }],
  }),
  component: lazyRouteComponent(
    () => import('@/components/pages/auth/VerifyEmailPage'),
  ),
});
