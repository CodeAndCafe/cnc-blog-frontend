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

const VIRTUAL_THEME_PRESET_BOOT_MAP = 'virtual:theme-preset-boot-map';
const RESOLVED_THEME_PRESET_BOOT_MAP = `\0${VIRTUAL_THEME_PRESET_BOOT_MAP}`;

const THEME_PRESET_BOOT_KEYS = [
  '--background',
  '--foreground',
  '--card',
  '--primary',
  '--primary-foreground',
  '--muted',
  '--muted-foreground',
  '--border',
  '--color-01',
  '--color-02',
  '--color-03',
  '--color-05',
  '--color-11',
  '--color-12',
  '--color-13',
  '--border-color-01',
  '--ink-accent',
  '--ink-muted',
  '--surface-card',
  '--surface-elevated',
  '--surface-glass',
  '--surface-accent-soft',
  '--surface-media-placeholder',
  '--border-subtle',
  '--border-strong',
  '--brand-bracket-end',
  '--brand-amp',
] as const;

function extractThemePresetBootMap(cssText: string): {
  keys: readonly string[];
  presets: Record<string, [string[], string[]]>;
} {
  const blockRe =
    /(:root\[data-theme-preset='([^']+)'\][^{]*\{([^}]+)\}|\.dark\[data-theme-preset='([^']+)'\][^{]*\{([^}]+)\})/g;
  const parsed: Record<
    string,
    { light: Record<string, string>; dark: Record<string, string> }
  > = {};

  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(cssText)) !== null) {
    const isDark = match[1].startsWith('.dark');
    const id = match[2] || match[4];
    const body = match[3] || match[5] || '';
    if (!id) continue;
    if (!parsed[id]) {
      parsed[id] = { light: {}, dark: {} };
    }
    const target = isDark ? parsed[id].dark : parsed[id].light;
    const varRe = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
    let varMatch: RegExpExecArray | null;
    while ((varMatch = varRe.exec(body)) !== null) {
      target[varMatch[1]] = varMatch[2].replace(/\s+/g, ' ').trim();
    }
  }

  const presets: Record<string, [string[], string[]]> = {};
  for (const [id, modes] of Object.entries(parsed)) {
    presets[id] = [
      THEME_PRESET_BOOT_KEYS.map((key) => modes.light[key] || ''),
      THEME_PRESET_BOOT_KEYS.map((key) => modes.dark[key] || ''),
    ];
  }

  return {
    keys: THEME_PRESET_BOOT_KEYS,
    presets,
  };
}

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
  const tokensPresetsPath = path.resolve(
    process.cwd(),
    'src/styles/tokens-presets.css',
  );

  return {
    name: 'cnc-perf-virtual-modules',
    resolveId(id) {
      if (id === VIRTUAL_APP_CSS_INLINE) return RESOLVED_APP_CSS_INLINE;
      if (id === VIRTUAL_I18N_CORE_VI) return RESOLVED_I18N_CORE_VI;
      if (id === VIRTUAL_I18N_SSR_RESOURCES) return RESOLVED_I18N_SSR_RESOURCES;
      if (id === VIRTUAL_THEME_PRESET_BOOT_MAP)
        return RESOLVED_THEME_PRESET_BOOT_MAP;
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

      if (id === RESOLVED_THEME_PRESET_BOOT_MAP) {
        if (isSsr) {
          this.addWatchFile(tokensPresetsPath);
          const cssText = fs.readFileSync(tokensPresetsPath, 'utf8');
          const bootMap = extractThemePresetBootMap(cssText);
          return `export default ${JSON.stringify(bootMap)};\n`;
        }
        return 'export default { keys: [], presets: {} };\n';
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
