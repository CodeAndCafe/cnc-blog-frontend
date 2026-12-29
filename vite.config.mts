import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import { type Plugin, defineConfig } from 'vite';

const VIRTUAL_I18N_CORE_VI = 'virtual:i18n-core-vi';
const RESOLVED_I18N_CORE_VI = `\0${VIRTUAL_I18N_CORE_VI}`;

const VIRTUAL_I18N_MOBILE_APP_VI = 'virtual:i18n-mobile-app-vi';
const RESOLVED_I18N_MOBILE_APP_VI = `\0${VIRTUAL_I18N_MOBILE_APP_VI}`;

const VIRTUAL_I18N_SSR_RESOURCES = 'virtual:i18n-ssr-resources';
const RESOLVED_I18N_SSR_RESOURCES = `\0${VIRTUAL_I18N_SSR_RESOURCES}`;

const VIRTUAL_ABOUT_SSR_COPY = 'virtual:about-ssr-copy';
const RESOLVED_ABOUT_SSR_COPY = `\0${VIRTUAL_ABOUT_SSR_COPY}`;

const VIRTUAL_THEME_PRESET_BOOT_MAP = 'virtual:theme-preset-boot-map';
const RESOLVED_THEME_PRESET_BOOT_MAP = `\0${VIRTUAL_THEME_PRESET_BOOT_MAP}`;

const RESOLVED_SSR_CLIENT_ONLY_STUB = '\0cnc-ssr-client-only-stub';
const SSR_CLIENT_ONLY_PACKAGES = new Set(['livekit-client', 'react-quill']);

// 6 paint-critical first-frame tokens cover canvas, ink, Tailwind bg/fg, and card
// surfaces across all 13 non-default presets; returning visitors apply all 31
// tokens from localStorage.cncThemeBootCache.
const THEME_PRESET_BOOT_KEYS = [
  '--color-01',
  '--color-11',
  '--background',
  '--foreground',
  '--surface-card',
  '--card',
] as const;

function readCssWithImports(
  entryPath: string,
  addWatchFile: (p: string) => void,
): string {
  addWatchFile(entryPath);
  const raw = fs.readFileSync(entryPath, 'utf8');
  const dir = path.dirname(entryPath);
  return raw.replace(
    /@import\s+['"]([^'"]+)['"]\s*;/g,
    (match, rel: string) => {
      if (!rel.startsWith('.')) return match;
      const target = path.resolve(dir, rel);
      if (!fs.existsSync(target)) return match;
      return readCssWithImports(target, addWatchFile);
    },
  );
}

function extractThemePresetBootMap(cssText: string): {
  keys: readonly string[];
  presets: Record<string, string>;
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

  const presets: Record<string, string> = {};
  for (const [id, modes] of Object.entries(parsed)) {
    if (id === 'apple-glass') continue;
    presets[id] = [
      ...THEME_PRESET_BOOT_KEYS.map((key) => modes.light[key] || ''),
      ...THEME_PRESET_BOOT_KEYS.map((key) => modes.dark[key] || ''),
    ].join('|');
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
    nav: fullLocale.nav,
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
    resolveId(id, _importer, options) {
      if (id === VIRTUAL_I18N_CORE_VI) return RESOLVED_I18N_CORE_VI;
      if (id === VIRTUAL_I18N_MOBILE_APP_VI) return RESOLVED_I18N_MOBILE_APP_VI;
      if (id === VIRTUAL_I18N_SSR_RESOURCES) return RESOLVED_I18N_SSR_RESOURCES;
      if (id === VIRTUAL_ABOUT_SSR_COPY) return RESOLVED_ABOUT_SSR_COPY;
      if (id === VIRTUAL_THEME_PRESET_BOOT_MAP)
        return RESOLVED_THEME_PRESET_BOOT_MAP;

      const isSsr =
        this.environment?.name === 'ssr' ||
        this.environment?.name === 'nitro' ||
        Boolean(options?.ssr);
      if (isSsr && SSR_CLIENT_ONLY_PACKAGES.has(id)) {
        return RESOLVED_SSR_CLIENT_ONLY_STUB;
      }
      return null;
    },
    load(id, options) {
      const isSsr = this.environment?.name === 'ssr' || Boolean(options?.ssr);

      if (id === RESOLVED_SSR_CLIENT_ONLY_STUB) {
        return 'export default function ClientOnlyStub() { return null; }\n';
      }

      if (id === RESOLVED_I18N_CORE_VI) {
        this.addWatchFile(viLocalePath);
        const fullVi = JSON.parse(
          fs.readFileSync(viLocalePath, 'utf8'),
        ) as Record<string, unknown>;
        const coreVi = extractCoreLocaleSlice(fullVi);
        return `export default ${JSON.stringify(coreVi)};\n`;
      }

      if (id === RESOLVED_I18N_MOBILE_APP_VI) {
        this.addWatchFile(viLocalePath);
        const fullVi = JSON.parse(
          fs.readFileSync(viLocalePath, 'utf8'),
        ) as Record<string, unknown>;
        return `export default ${JSON.stringify(fullVi.mobileApp ?? {})};\n`;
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

      if (id === RESOLVED_ABOUT_SSR_COPY) {
        if (isSsr) {
          return [
            "import { ABOUT_COPY_EN } from '/src/lib/about/team/copy-en.ts';",
            "import { ABOUT_COPY_JA } from '/src/lib/about/team/copy-ja.ts';",
            "import { ABOUT_COPY_VI } from '/src/lib/about/team/copy-vi.ts';",
            'export default { vi: ABOUT_COPY_VI, en: ABOUT_COPY_EN, ja: ABOUT_COPY_JA };',
          ].join('\n');
        }
        return 'export default {};\n';
      }

      if (id === RESOLVED_THEME_PRESET_BOOT_MAP) {
        if (isSsr) {
          const cssText = readCssWithImports(tokensPresetsPath, (p) =>
            this.addWatchFile(p),
          );
          const bootMap = extractThemePresetBootMap(cssText);
          return `export default ${JSON.stringify(bootMap)};\n`;
        }
        return 'export default { keys: [], presets: {} };\n';
      }

      return null;
    },
  };
}

function cssRuleSignature(rule: postcss.Rule): string {
  let ctx = '';
  let parent = rule.parent;
  while (parent && parent.type !== 'root') {
    if (parent.type === 'atrule') {
      ctx = `@${parent.name} ${parent.params}|${ctx}`;
    }
    parent = parent.parent;
  }
  const decls: string[] = [];
  rule.each((node) => {
    if (node.type === 'decl') {
      decls.push(`${node.prop}:${node.value}${node.important ? '!' : ''}`);
    }
  });
  return `${ctx}${rule.selector}=>${decls.join(';')}`;
}

function dedupeRoutesExtraCss(appCss: string, extraCss: string): string {
  const appRoot = postcss.parse(appCss);
  const extraRoot = postcss.parse(extraCss);

  const appRules = new Set<string>();
  appRoot.walkRules((rule) => {
    appRules.add(cssRuleSignature(rule));
  });

  const appKeyframes = new Set<string>();
  appRoot.walkAtRules('keyframes', (atRule) => {
    appKeyframes.add(`${atRule.params}=>${atRule.toString()}`);
  });

  // Track CSS properties modified by unique (non-duplicate) top-level rules
  // in routes-extra.css so we never remove a duplicate @media rule whose
  // property would otherwise be shadowed by a later top-level rule.
  const uniqueExtraTopProps = new Set<string>();
  extraRoot.walkRules((rule) => {
    if (rule.parent?.type === 'root' && !appRules.has(cssRuleSignature(rule))) {
      rule.walkDecls((decl) => {
        uniqueExtraTopProps.add(decl.prop);
      });
    }
  });

  extraRoot.walkAtRules('keyframes', (atRule) => {
    if (appKeyframes.has(`${atRule.params}=>${atRule.toString()}`)) {
      atRule.remove();
    }
  });

  extraRoot.walkRules((rule) => {
    const sig = cssRuleSignature(rule);
    if (!appRules.has(sig)) {
      return;
    }

    if (rule.parent?.type === 'atrule' && rule.parent.name === 'media') {
      let hasPropConflict = false;
      rule.walkDecls((decl) => {
        if (uniqueExtraTopProps.has(decl.prop)) {
          hasPropConflict = true;
        }
      });
      if (hasPropConflict) {
        return;
      }
    }

    rule.remove();
  });

  // Remove any @media / @supports wrappers emptied by deduplication
  extraRoot.walkAtRules((atRule) => {
    if (
      (atRule.name === 'media' || atRule.name === 'supports') &&
      (!atRule.nodes || atRule.nodes.length === 0)
    ) {
      atRule.remove();
    }
  });

  return extraRoot.toString();
}

function cncDedupeRoutesExtraCssPlugin(): Plugin {
  return {
    name: 'cnc-dedupe-routes-extra-css',
    apply: 'build',
    enforce: 'post',
    writeBundle(outputOptions) {
      if (this.environment?.name && this.environment.name !== 'client') {
        return;
      }
      const outDir = outputOptions.dir;
      if (!outDir || !fs.existsSync(outDir)) {
        return;
      }
      const assetsDir = path.join(outDir, 'assets');
      const scanDir = fs.existsSync(assetsDir) ? assetsDir : outDir;
      const files = fs.readdirSync(scanDir);
      const appFile = files.find((f) => /^app-[^/\\]+\.css$/.test(f));
      const extraFiles = files.filter((f) =>
        /^routes-extra-[^/\\]+\.css$/.test(f),
      );
      if (!appFile || extraFiles.length === 0) {
        return;
      }

      const appCss = fs.readFileSync(path.join(scanDir, appFile), 'utf8');
      for (const extraFile of extraFiles) {
        const extraPath = path.join(scanDir, extraFile);
        const extraCss = fs.readFileSync(extraPath, 'utf8');
        const deduped = dedupeRoutesExtraCss(appCss, extraCss);
        if (deduped.length < extraCss.length) {
          fs.writeFileSync(extraPath, deduped, 'utf8');
        }
      }
    },
  };
}

function cncSsrClientOnlyStubPlugin(): Plugin {
  return {
    name: 'cnc-ssr-client-only-stub',
    enforce: 'pre',
    resolveId(id, _importer, options) {
      const isSsr =
        this.environment?.name === 'ssr' ||
        this.environment?.name === 'nitro' ||
        Boolean(options?.ssr);
      if (isSsr && SSR_CLIENT_ONLY_PACKAGES.has(id)) {
        return RESOLVED_SSR_CLIENT_ONLY_STUB;
      }
      return null;
    },
    load(id) {
      if (id === RESOLVED_SSR_CLIENT_ONLY_STUB) {
        return 'export default function ClientOnlyStub() { return null; }\n';
      }
      return null;
    },
  };
}

function nitroClientOnlyStubPlugin() {
  return {
    name: 'cnc-nitro-client-only-stub',
    enforce: 'pre' as const,
    resolveId(id: string) {
      if (SSR_CLIENT_ONLY_PACKAGES.has(id)) {
        return RESOLVED_SSR_CLIENT_ONLY_STUB;
      }
      return null;
    },
    load(id: string) {
      if (id === RESOLVED_SSR_CLIENT_ONLY_STUB) {
        return 'export default function ClientOnlyStub() { return null; }\n';
      }
      return null;
    },
  };
}

function pruneNitroServerNodeModules(serverDir: string): void {
  const nmDir = path.join(serverDir, 'node_modules');
  if (!fs.existsSync(nmDir)) {
    return;
  }

  const removeIfExists = (targetPath: string) => {
    if (fs.existsSync(targetPath)) {
      fs.rmSync(targetPath, { recursive: true, force: true });
    }
  };

  // HarfBuzz test fonts, examples, logo, and unused subsetter (~2.0 MB)
  const hbDir = path.join(nmDir, 'harfbuzzjs');
  if (fs.existsSync(hbDir)) {
    removeIfExists(path.join(hbDir, 'test'));
    removeIfExists(path.join(hbDir, 'examples'));
    removeIfExists(path.join(hbDir, 'logo.png'));
    removeIfExists(path.join(hbDir, 'hb-subset.wasm'));
    removeIfExists(path.join(hbDir, 'hb-subset.symbols'));
    removeIfExists(path.join(hbDir, 'hb.symbols'));
    removeIfExists(path.join(hbDir, 'Makefile'));
    removeIfExists(path.join(hbDir, 'config-override.h'));
    removeIfExists(path.join(hbDir, 'config-override-subset.h'));
    removeIfExists(path.join(hbDir, 'em.runtime'));
  }

  // Satori standalone bundles (only dist/index.* + yoga.wasm are imported)
  const satoriDistDir = path.join(nmDir, 'satori', 'dist');
  if (fs.existsSync(satoriDistDir)) {
    for (const file of fs.readdirSync(satoriDistDir)) {
      if (file.startsWith('standalone.')) {
        removeIfExists(path.join(satoriDistDir, file));
      }
    }
  }

  // Strip dead sourcemaps, TypeScript declarations, docs, and legal txt files
  const walkPrune = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkPrune(fullPath);
        try {
          if (fs.readdirSync(fullPath).length === 0) {
            fs.rmdirSync(fullPath);
          }
        } catch {
          // Ignore non-empty dir cleanup races
        }
        continue;
      }
      if (
        entry.name.endsWith('.map') ||
        entry.name.endsWith('.d.ts') ||
        entry.name.endsWith('.d.cts') ||
        entry.name.endsWith('.d.mts') ||
        entry.name.endsWith('.LEGAL.txt') ||
        /^README(?:\.md)?$/i.test(entry.name)
      ) {
        fs.unlinkSync(fullPath);
      }
    }
  };

  walkPrune(nmDir);
}

const STATIC_ROOT_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=2592000, stale-while-revalidate=31536000',
  'X-Content-Type-Options': 'nosniff',
};

const IMMUTABLE_ASSET_HEADERS = {
  'Cache-Control': 'public, max-age=31536000, immutable',
  'X-Content-Type-Options': 'nosniff',
};

export default defineConfig({
  plugins: [
    cncSsrClientOnlyStubPlugin(),
    cncPerfVirtualModulesPlugin(),
    cncDedupeRoutesExtraCssPlugin(),
    tanstackStart(),
    viteReact(),
    nitro({
      preset: 'node-server',
      compressPublicAssets: {
        gzip: true,
        brotli: true,
      },
      buildPlugins: [nitroClientOnlyStubPlugin()],
      traceDeps: ['satori*', 'harfbuzzjs*', '@resvg/resvg-wasm*'],
      hooks: {
        compiled(nitroInstance) {
          pruneNitroServerNodeModules(nitroInstance.options.output.serverDir);
        },
      },
      routeRules: {
        '/assets/**': { headers: IMMUTABLE_ASSET_HEADERS },
        '/brand/**': { headers: IMMUTABLE_ASSET_HEADERS },
        '/icons/**': { headers: IMMUTABLE_ASSET_HEADERS },
        '/minigames/**': { headers: IMMUTABLE_ASSET_HEADERS },
        '/s.svg': { headers: IMMUTABLE_ASSET_HEADERS },
        '/icon.png': { headers: STATIC_ROOT_CACHE_HEADERS },
        '/apple-icon.png': { headers: STATIC_ROOT_CACHE_HEADERS },
        '/favicon.ico': { headers: STATIC_ROOT_CACHE_HEADERS },
        '/images/**': { headers: STATIC_ROOT_CACHE_HEADERS },
      },
    }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  ssr: {
    external: ['satori', 'harfbuzzjs', '@resvg/resvg-wasm'],
  },
  environments: {
    client: {
      build: {
        sourcemap: false,
        rolldownOptions: {
          output: {
            codeSplitting: {
              minSize: 8000,
              groups: [
                {
                  name: 'vendor-react',
                  test: /[\\/]node_modules[\\/](react|react-dom|scheduler|use-sync-external-store)[\\/]/,
                  priority: 30,
                  includeDependenciesRecursively: false,
                },
                {
                  name: 'vendor-tanstack',
                  test: /[\\/]node_modules[\\/](@tanstack[\\/](router-core|react-router|start-client-core|history|store|react-store)|seroval|seroval-plugins|cookie-es)[\\/]/,
                  priority: 25,
                  includeDependenciesRecursively: false,
                },
                {
                  name: 'vendor-icons',
                  test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                  priority: 20,
                  includeDependenciesRecursively: false,
                },
                {
                  name: 'app-shell',
                  tags: ['$initial'],
                  priority: 10,
                  includeDependenciesRecursively: false,
                },
              ],
            },
          },
        },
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
