import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

type LoginSearch = {
  error?: string;
  token?: string;
  userId?: string;
  redirect?: string;
  verified?: string | number;
};

function normalizeVerifiedSearchParam(raw: unknown): 1 | undefined {
  if (raw === 1 || raw === true) return 1;
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    return trimmed === '1' || trimmed === 'true' ? 1 : undefined;
  }
  return undefined;
}

export const Route = createFileRoute('/_auth/login')({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    error: typeof search.error === 'string' ? search.error : undefined,
    token: typeof search.token === 'string' ? search.token : undefined,
    userId: typeof search.userId === 'string' ? search.userId : undefined,
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
    verified: normalizeVerifiedSearchParam(search.verified),
  }),
  head: () => ({
    meta: [{ title: 'Login | Code & Cafe' }],
  }),
  component: lazyRouteComponent(
    () => import('@/components/pages/auth/LoginPage'),
  ),
});
