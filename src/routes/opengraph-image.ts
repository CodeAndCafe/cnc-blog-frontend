import { createFileRoute } from '@tanstack/react-router';

import { renderDefaultOgImage } from '@/lib/og/render-og';

export const Route = createFileRoute('/opengraph-image')({
  server: {
    handlers: {
      GET: async () => renderDefaultOgImage(),
    },
  },
});
