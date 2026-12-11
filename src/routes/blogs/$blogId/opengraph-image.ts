import { createFileRoute } from '@tanstack/react-router';

import { renderBlogOgImage } from '@/lib/og/render-og';

export const Route = createFileRoute('/blogs/$blogId/opengraph-image')({
  server: {
    handlers: {
      GET: async ({ params }) => renderBlogOgImage(params.blogId),
    },
  },
});
