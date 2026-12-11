import { createFileRoute } from '@tanstack/react-router';

import { renderCvOgImage } from '@/lib/og/render-og';

export const Route = createFileRoute('/$username/opengraph-image')({
  server: {
    handlers: {
      GET: async ({ params }) => renderCvOgImage(params.username),
    },
  },
});
