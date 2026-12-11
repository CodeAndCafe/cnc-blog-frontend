import { createFileRoute } from '@tanstack/react-router';

import { getServerRuntimeConfig } from '@/lib/runtime-config';

export const Route = createFileRoute('/runtime-env.js')({
  server: {
    handlers: {
      GET: async () => {
        const payload = getServerRuntimeConfig();

        const serialized = JSON.stringify(payload)
          .replace(/</g, '\\u003c')
          .replace(/>/g, '\\u003e')
          .replace(/&/g, '\\u0026')
          .replace(/\u2028/g, '\\u2028')
          .replace(/\u2029/g, '\\u2029');

        const body = `window.__CNC_RUNTIME_CONFIG__=${serialized};`;

        return new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        });
      },
    },
  },
});
