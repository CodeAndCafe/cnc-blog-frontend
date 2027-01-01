import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';
import quillSnowCss from 'react-quill-new/dist/quill.snow.css?url';

import { requireAuthGuard } from '@/lib/auth-guard';

import cvCss from '@/styles/cv.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';
import tokensPresetsCss from '@/styles/tokens-presets.css?url';

export const Route = createFileRoute('/cv-studio')({
  beforeLoad: () => requireAuthGuard('/cv-studio'),
  head: () => ({
    meta: [
      { title: 'CV Studio | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
    links: [
      { rel: 'stylesheet', href: routesExtraCss },
      { rel: 'stylesheet', href: tokensPresetsCss },
      { rel: 'stylesheet', href: quillSnowCss },
      { rel: 'stylesheet', href: cvCss },
    ],
  }),
  component: lazyRouteComponent(
    () => import('@/components/cv/studio/CvStudioPage'),
  ),
});
