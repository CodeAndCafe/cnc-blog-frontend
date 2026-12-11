import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    tanstackStart(),
    viteReact(),
    nitro({
      preset: 'node-server',
      traceDeps: [
        'satori*',
        'harfbuzzjs*',
        '@resvg/resvg-wasm*',
        '@fontsource/inter*',
      ],
      routeRules: {
        '/brand/**': {
          headers: {
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
          },
        },
        '/icons/**': {
          headers: {
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
          },
        },
      },
    }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  ssr: {
    external: [
      'satori',
      'harfbuzzjs',
      '@resvg/resvg-wasm',
      '@fontsource/inter',
    ],
  },
  environments: {
    ssr: {
      build: {
        rolldownOptions: {
          input: './src/server.ts',
        },
      },
    },
  },
});
