import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

export const Route = createFileRoute('/_auth/forgot-password')({
  head: () => ({
    meta: [{ title: 'Forgot Password | Code & Cafe' }],
  }),
  component: lazyRouteComponent(
    () => import('@/components/pages/auth/ForgotPasswordPage'),
  ),
});
