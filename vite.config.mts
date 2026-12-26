import fs from 'node:fs';
import path from 'node:path';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { type Plugin, defineConfig } from 'vite';

const VIRTUAL_APP_CSS_INLINE = 'virtual:app-css-inline';
const RESOLVED_APP_CSS_INLINE = `\0${VIRTUAL_APP_CSS_INLINE}`;

const VIRTUAL_I18N_CORE_VI = 'virtual:i18n-core-vi';
const RESOLVED_I18N_CORE_VI = `\0${VIRTUAL_I18N_CORE_VI}`;

const VIRTUAL_I18N_SSR_RESOURCES = 'virtual:i18n-ssr-resources';
const RESOLVED_I18N_SSR_RESOURCES = `\0${VIRTUAL_I18N_SSR_RESOURCES}`;

const HOME_CHAT_KEYS = [
  'authorPrefix',
  'dmAuthor',
  'dmAuthorFull',
  'shareSectionTitle',
  'welcomeDesc',
] as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function pickKeys(
  source: Record<string, unknown> | null,
  keys: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!source) return out;
  for (const key of keys) {
    if (key in source) {
      out[key] = source[key];
    }
  }
  return out;
}

function extractCoreLocaleSlice(
  fullLocale: Record<string, unknown>,
): Record<string, unknown> {
  const pages = asRecord(fullLocale.pages);
  const chat = asRecord(fullLocale.chat);
  const theme = asRecord(fullLocale.theme);
  const themePresets = asRecord(theme?.presets);
  const compactThemePresets: Record<string, unknown> = {};

  if (themePresets) {
    for (const [presetId, presetVal] of Object.entries(themePresets)) {
      const presetObj = asRecord(presetVal);
      if (presetObj && 'name' in presetObj) {
        compactThemePresets[presetId] = { name: presetObj.name };
      }
    }
  }

  return {
    common: fullLocale.common,
    header: fullLocale.header,
    footer: fullLocale.footer,
    errors: fullLocale.errors,
    share: fullLocale.share,
    theme: theme
      ? {
          triggerAria: theme.triggerAria,
          triggerTitle: theme.triggerTitle,
          presets: compactThemePresets,
        }
      : {},
    pages: pickKeys(pages, ['posts', 'deletePost']),
    chat: pickKeys(chat, HOME_CHAT_KEYS),
  };
}

function cncPerfVirtualModulesPlugin(): Plugin {
  const viLocalePath = path.resolve(process.cwd(), 'src/locales/vi.json');

  return {
    name: 'cnc-perf-virtual-modules',
    resolveId(id) {
      if (id === VIRTUAL_APP_CSS_INLINE) return RESOLVED_APP_CSS_INLINE;
      if (id === VIRTUAL_I18N_CORE_VI) return RESOLVED_I18N_CORE_VI;
      if (id === VIRTUAL_I18N_SSR_RESOURCES) return RESOLVED_I18N_SSR_RESOURCES;
      return null;
    },
    load(id, options) {
      const isSsr = this.environment?.name === 'ssr' || Boolean(options?.ssr);

      if (id === RESOLVED_APP_CSS_INLINE) {
        if (isSsr) {
          return "import css from '/src/styles/app.css?inline';\nexport default css;\n";
        }
        return "export default '';\n";
      }

      if (id === RESOLVED_I18N_CORE_VI) {
        this.addWatchFile(viLocalePath);
        const fullVi = JSON.parse(
          fs.readFileSync(viLocalePath, 'utf8'),
        ) as Record<string, unknown>;
        const coreVi = extractCoreLocaleSlice(fullVi);
        return `export default ${JSON.stringify(coreVi)};\n`;
      }

      if (id === RESOLVED_I18N_SSR_RESOURCES) {
        if (isSsr) {
          return [
            "import en from '/src/locales/en.json';",
            "import ja from '/src/locales/ja.json';",
            "import vi from '/src/locales/vi.json';",
            'export default { en: { translation: en }, vi: { translation: vi }, ja: { translation: ja } };',
          ].join('\n');
        }
        return 'export default {};\n';
      }

      return null;
    },
  };
}

export default defineConfig({
  plugins: [
    cncPerfVirtualModulesPlugin(),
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
    client: {
      build: {
        sourcemap: true,
      },
    },
    ssr: {
      build: {
        rolldownOptions: {
          input: './src/server.ts',
        },
      },
    },
  },
});
