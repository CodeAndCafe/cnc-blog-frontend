import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

import { requireAuthGuard } from '@/lib/auth-guard';

import routesExtraCss from '@/styles/routes-extra.css?url';

export const Route = createFileRoute('/interviews/')({
  beforeLoad: () => requireAuthGuard('/interviews'),
  head: () => ({
    meta: [
      { title: 'Interview Experiences | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
    links: [{ rel: 'stylesheet', href: routesExtraCss }],
  }),
  component: lazyRouteComponent(
    () => import('@/components/interviews/list/InterviewsIndexPage'),
  ),
});
