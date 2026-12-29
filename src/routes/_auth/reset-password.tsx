import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

type ResetPasswordSearch = {
  token?: string;
};

export const Route = createFileRoute('/_auth/reset-password')({
  validateSearch: (search: Record<string, unknown>): ResetPasswordSearch => ({
    token: typeof search.token === 'string' ? search.token : undefined,
  }),
  head: () => ({
    meta: [{ title: 'Reset Password | Code & Cafe' }],
  }),
  component: lazyRouteComponent(
    () => import('@/components/pages/auth/ResetPasswordPage'),
  ),
});
