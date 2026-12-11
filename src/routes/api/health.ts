import { createFileRoute } from '@tanstack/react-router';

import { getServerRuntimeConfig } from '@/lib/runtime-config';

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        const { apiUrl, appUrl } = getServerRuntimeConfig();
        const nodeEnv = Reflect.get(globalThis.process?.env ?? {}, 'NODE_ENV');

        if (nodeEnv === 'production') {
          const missing: string[] = [];
          if (!apiUrl) missing.push('NEXT_PUBLIC_API_URL');
          if (!appUrl) missing.push('NEXT_PUBLIC_APP_URL');

          if (missing.length > 0) {
            return Response.json(
              {
                status: 'unhealthy',
                error: `Missing required runtime environment variables: ${missing.join(', ')}`,
              },
              {
                status: 503,
                headers: {
                  'Cache-Control': 'no-store',
                  'X-Robots-Tag': 'noindex, nofollow',
                },
              },
            );
          }
        }

        return Response.json(
          { status: 'ok' },
          {
            status: 200,
            headers: {
              'Cache-Control': 'no-store',
              'X-Robots-Tag': 'noindex, nofollow',
            },
          },
        );
      },
    },
  },
});
