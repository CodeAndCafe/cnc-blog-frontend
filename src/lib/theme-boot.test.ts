import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

import {
  buildThemeInitScript,
  buildThemePresetsInitScript,
  CRITICAL_THEME_BG_CSS,
  THEME_BOOT_INLINE_PROPS,
  THEME_PRESET_BOOT_FALLBACK_KEYS,
} from '@/lib/theme-boot';

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '..', '..');

function createMockBrowserEnv(options: {
  storage?: Record<string, string>;
  prefersDark?: boolean;
  existingLinks?: Array<{
    id?: string;
    rel: string;
    href: string;
    sheet?: object | null;
  }>;
}) {
  const storageMap = new Map<string, string>(
    Object.entries(options.storage ?? {}),
  );
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  const styleProps = new Map<string, string>();
  const headChildren: Array<{
    id: string;
    rel: string;
    href: string;
    sheet: object | null;
    listeners: Map<string, Array<() => void>>;
    addEventListener: (ev: string, fn: () => void) => void;
    trigger: (ev: string) => void;
  }> = [];

  for (const l of options.existingLinks ?? []) {
    const listeners = new Map<string, Array<() => void>>();
    headChildren.push({
      id: l.id ?? '',
      rel: l.rel,
      href: l.href,
      sheet: l.sheet ?? null,
      listeners,
      addEventListener(ev, fn) {
        const list = listeners.get(ev) ?? [];
        list.push(fn);
        listeners.set(ev, list);
      },
      trigger(ev) {
        for (const fn of listeners.get(ev) ?? []) fn();
      },
    });
  }

  let removeStyleAttrCalls = 0;
  let headAppendCalls = 0;
  const rafQueue: Array<() => void> = [];
  const timerQueue: Array<() => void> = [];

  const styleObj = {
    backgroundColor: '',
    color: '',
    colorScheme: '',
    setProperty(name: string, val: string) {
      styleProps.set(name, val);
    },
    removeProperty(name: string) {
      styleProps.delete(name);
    },
    getPropertyValue(name: string) {
      return styleProps.get(name) ?? '';
    },
  };

  const documentElement = {
    style: styleObj,
    classList: {
      toggle(cls: string, force?: boolean) {
        const next = force === undefined ? !classes.has(cls) : Boolean(force);
        if (next) classes.add(cls);
        else classes.delete(cls);
        return next;
      },
      contains(cls: string) {
        return classes.has(cls);
      },
    },
    setAttribute(name: string, val: string) {
      attrs.set(name, val);
    },
    getAttribute(name: string) {
      return attrs.get(name) ?? null;
    },
    removeAttribute(name: string) {
      if (name === 'style') removeStyleAttrCalls += 1;
      attrs.delete(name);
    },
  };

  const doc = {
    documentElement,
    head: {
      appendChild(node: (typeof headChildren)[number]) {
        headAppendCalls += 1;
        headChildren.push(node);
        return node;
      },
    },
    getElementById(id: string) {
      return headChildren.find((n) => n.id === id) ?? null;
    },
    querySelector(selector: string) {
      const m = selector.match(/^link\[rel="stylesheet"\]\[href="([^"]+)"\]$/);
      if (!m) return null;
      return (
        headChildren.find((n) => n.rel === 'stylesheet' && n.href === m[1]) ??
        null
      );
    },
    createElement() {
      const listeners = new Map<string, Array<() => void>>();
      return {
        id: '',
        rel: '',
        href: '',
        sheet: null as object | null,
        listeners,
        addEventListener(ev: string, fn: () => void) {
          const list = listeners.get(ev) ?? [];
          list.push(fn);
          listeners.set(ev, list);
        },
        trigger(ev: string) {
          for (const fn of listeners.get(ev) ?? []) fn();
        },
      };
    },
  };

  const sandbox = {
    document: doc,
    localStorage: {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => storageMap.set(k, v),
    },
    matchMedia: () => ({ matches: Boolean(options.prefersDark) }),
    getComputedStyle: () => ({ color: styleObj.color }),
    requestAnimationFrame: (cb: () => void) => {
      rafQueue.push(cb);
      return rafQueue.length;
    },
    setTimeout: (cb: () => void) => {
      timerQueue.push(cb);
      return timerQueue.length;
    },
    Date,
    Object,
    JSON,
  };

  return {
    sandbox,
    attrs,
    classes,
    styleObj,
    styleProps,
    headChildren,
    getHeadAppendCalls: () => headAppendCalls,
    getRemoveStyleAttrCalls: () => removeStyleAttrCalls,
    flushRaf: () => {
      while (rafQueue.length > 0) rafQueue.shift()?.();
    },
    flushTimers: () => {
      while (timerQueue.length > 0) timerQueue.shift()?.();
    },
  };
}

const SAMPLE_PRESETS = {
  dracula:
    '#1f1f1f|#f5f0dc|48 47% 91%|0 0% 12%|#fbf8ec|48 52% 96%|#f8f8f2|#21222c|235 14% 15%|60 30% 96%|#282a36|231 15% 18%',
};

test('CRITICAL_THEME_BG_CSS uses zero-specificity :where selectors and covers light + dark canvas', () => {
  assert.match(CRITICAL_THEME_BG_CSS, /:where\(:root\)/);
  assert.match(CRITICAL_THEME_BG_CSS, /prefers-color-scheme:dark/);
  assert.match(CRITICAL_THEME_BG_CSS, /:where\(\.dark\)/);
  assert.match(CRITICAL_THEME_BG_CSS, /#f2f2f7/);
  assert.match(CRITICAL_THEME_BG_CSS, /#07080c/);
  assert.ok(
    !CRITICAL_THEME_BG_CSS.includes('html.dark'),
    'Must not use higher-specificity html.dark selector that overrides non-default presets',
  );
});

test('buildThemeInitScript NEVER mutates <head> DOM (prevents React 18 #418/#423 root teardown)', () => {
  const script = buildThemeInitScript(SAMPLE_PRESETS);
  assert.equal(script.includes('document.head'), false);
  assert.equal(script.includes('appendChild'), false);
  assert.equal(script.includes('createElement'), false);

  const env = createMockBrowserEnv({
    storage: { theme: 'dark', themePreset: 'dracula' },
    prefersDark: true,
  });
  vm.runInNewContext(script, env.sandbox);

  assert.equal(env.getHeadAppendCalls(), 0);
  assert.equal(env.classes.has('dark'), true);
  assert.equal(env.attrs.get('data-theme-preset'), 'dracula');
  assert.equal(env.attrs.get('data-cnc-booting'), '1');
  assert.equal(env.styleObj.backgroundColor, '#21222c');
  assert.equal(env.styleObj.color, '#f8f8f2');
  assert.equal(env.styleProps.get('--background'), '235 14% 15%');
  assert.equal(env.styleProps.get('--foreground'), '60 30% 96%');
  assert.equal(env.styleProps.get('--surface-card'), '#282a36');
  assert.equal(env.styleProps.get('--card'), '231 15% 18%');
  assert.equal(env.styleProps.get('--surface-page'), '#21222c');
});

test('buildThemeInitScript sets apple-glass dark and light canvas immediately without booting flag', () => {
  const script = buildThemeInitScript(SAMPLE_PRESETS);

  const darkEnv = createMockBrowserEnv({
    storage: { theme: 'dark' },
    prefersDark: false,
  });
  vm.runInNewContext(script, darkEnv.sandbox);
  assert.equal(darkEnv.classes.has('dark'), true);
  assert.equal(darkEnv.attrs.get('data-theme-preset'), 'apple-glass');
  assert.equal(darkEnv.attrs.get('data-cnc-booting'), undefined);
  assert.equal(darkEnv.styleObj.backgroundColor, '#07080c');
  assert.equal(darkEnv.styleObj.color, '#f5f5f7');

  const lightEnv = createMockBrowserEnv({
    storage: { theme: 'light' },
    prefersDark: true,
  });
  vm.runInNewContext(script, lightEnv.sandbox);
  assert.equal(lightEnv.classes.has('dark'), false);
  assert.equal(lightEnv.styleObj.backgroundColor, '#f2f2f7');
  assert.equal(lightEnv.styleObj.color, '#1c1c1e');
});

test('buildThemePresetsInitScript appends trailing link, clears only boot inline props on load, and preserves colors on error', () => {
  const initScript = buildThemeInitScript(SAMPLE_PRESETS);
  const presetsScript = buildThemePresetsInitScript(
    '/assets/tokens-presets.css',
    'cnc-theme-presets-css',
  );

  // 1. Default apple-glass is a no-op
  const defaultEnv = createMockBrowserEnv({ storage: { theme: 'dark' } });
  vm.runInNewContext(initScript, defaultEnv.sandbox);
  vm.runInNewContext(presetsScript, defaultEnv.sandbox);
  assert.equal(defaultEnv.getHeadAppendCalls(), 0);

  // 2. Non-default preset appends stylesheet and clears only boot props after load
  const draculaEnv = createMockBrowserEnv({
    storage: { theme: 'dark', themePreset: 'dracula' },
  });
  vm.runInNewContext(initScript, draculaEnv.sandbox);
  vm.runInNewContext(presetsScript, draculaEnv.sandbox);
  assert.equal(draculaEnv.getHeadAppendCalls(), 1);
  assert.equal(draculaEnv.headChildren.length, 1);
  assert.equal(draculaEnv.headChildren[0].id, 'cnc-theme-presets-css');
  assert.equal(draculaEnv.headChildren[0].href, '/assets/tokens-presets.css');
  // Boot inline styles remain until stylesheet loads
  assert.equal(draculaEnv.styleObj.backgroundColor, '#21222c');

  // Simulate stylesheet load completion
  draculaEnv.headChildren[0].sheet = {};
  draculaEnv.headChildren[0].trigger('load');
  assert.equal(draculaEnv.getRemoveStyleAttrCalls(), 0);
  assert.equal(draculaEnv.styleObj.backgroundColor, '');
  assert.equal(draculaEnv.styleObj.color, '');
  assert.equal(draculaEnv.styleObj.colorScheme, 'dark');
  for (const prop of THEME_BOOT_INLINE_PROPS) {
    assert.equal(draculaEnv.styleProps.has(prop), false);
  }
  draculaEnv.flushRaf();
  assert.equal(draculaEnv.attrs.get('data-cnc-booting'), undefined);

  // 3. On stylesheet load error, inline theme colors are preserved so theme never flashes to apple-glass
  const errEnv = createMockBrowserEnv({
    storage: { theme: 'dark', themePreset: 'dracula' },
  });
  vm.runInNewContext(initScript, errEnv.sandbox);
  vm.runInNewContext(presetsScript, errEnv.sandbox);
  errEnv.headChildren[0].trigger('error');
  assert.equal(errEnv.styleObj.backgroundColor, '#21222c');
  assert.equal(errEnv.styleProps.get('--background'), '235 14% 15%');
  errEnv.flushRaf();
  assert.equal(errEnv.attrs.get('data-cnc-booting'), undefined);

  // 4. Existing SSR route link (e.g. CV pages) is reused without duplicating
  const reuseEnv = createMockBrowserEnv({
    storage: { theme: 'dark', themePreset: 'dracula' },
    existingLinks: [
      { rel: 'stylesheet', href: '/assets/tokens-presets.css', sheet: {} },
    ],
  });
  vm.runInNewContext(initScript, reuseEnv.sandbox);
  vm.runInNewContext(presetsScript, reuseEnv.sandbox);
  assert.equal(reuseEnv.getHeadAppendCalls(), 0);
  assert.equal(reuseEnv.styleObj.backgroundColor, '');
});

test('__root.tsx preserves strict <head> element ordering to prevent FOUC and hydration crashes', () => {
  const rootSource = fs.readFileSync(
    path.join(FRONTEND_ROOT, 'src', 'routes', '__root.tsx'),
    'utf8',
  );
  const headMatch = rootSource.match(/<head>([\s\S]*?)<\/head>/);
  assert.ok(headMatch, 'RootShell must render a <head> block');
  const head = headMatch[1];

  const colorSchemeIdx = head.indexOf('name="color-scheme"');
  const criticalBgIdx = head.indexOf('id="cnc-critical-bg"');
  const themeInitIdx = head.indexOf('id="cnc-theme-init"');
  const appCssIdx = head.indexOf('href={appCssUrl}');
  const headContentIdx = head.indexOf('<HeadContent />');
  const bootstrapIdx = head.indexOf('id="cnc-bootstrap-script"');
  const presetsInitIdx = head.indexOf('id="cnc-theme-presets-init"');

  assert.ok(colorSchemeIdx >= 0, 'Missing <meta name="color-scheme">');
  assert.ok(criticalBgIdx > colorSchemeIdx, 'cnc-critical-bg must follow color-scheme');
  assert.ok(themeInitIdx > criticalBgIdx, 'cnc-theme-init must follow cnc-critical-bg');
  assert.ok(appCssIdx > themeInitIdx, 'appCssUrl link must follow cnc-theme-init');
  assert.ok(headContentIdx > appCssIdx, 'HeadContent must follow appCssUrl link');
  assert.match(
    head,
    /<link rel="stylesheet" href=\{appCssUrl\} precedence="default" \/>/,
    'app.css needs a precedence or React 19 loads route stylesheets before it',
  );
  assert.ok(bootstrapIdx > headContentIdx, 'cnc-bootstrap-script must follow HeadContent');
  assert.ok(
    presetsInitIdx > bootstrapIdx,
    'cnc-theme-presets-init must be the VERY LAST script in <head>',
  );

  // Confirm nothing follows cnc-theme-presets-init inside <head>
  const trailingAfterPresets = head.slice(presetsInitIdx);
  assert.equal(
    /<(link|meta|style|script)\b/i.test(
      trailingAfterPresets.replace(/^[\s\S]*?\/>/, ''),
    ),
    false,
    'No <head> element may appear after cnc-theme-presets-init',
  );
});

test('all 13 non-default theme presets define every fallback boot token in both light and dark modes', () => {
  const presetsDir = path.join(FRONTEND_ROOT, 'src', 'styles', 'presets');
  const files = ['editorial.css', 'vibrant.css', 'classic-dev.css'];
  const combined = files
    .map((f) => fs.readFileSync(path.join(presetsDir, f), 'utf8'))
    .join('\n');

  const blockRe =
    /(:root\[data-theme-preset='([^']+)'\][^{]*\{([^}]+)\}|\.dark\[data-theme-preset='([^']+)'\][^{]*\{([^}]+)\})/g;
  const parsed: Record<
    string,
    { light: Record<string, string>; dark: Record<string, string> }
  > = {};

  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(combined)) !== null) {
    const isDark = match[1].startsWith('.dark');
    const id = match[2] || match[4];
    const body = match[3] || match[5] || '';
    if (!id) continue;
    if (!parsed[id]) parsed[id] = { light: {}, dark: {} };
    const target = isDark ? parsed[id].dark : parsed[id].light;
    const varRe = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
    let varMatch: RegExpExecArray | null;
    while ((varMatch = varRe.exec(body)) !== null) {
      target[varMatch[1]] = varMatch[2].replace(/\s+/g, ' ').trim();
    }
  }

  const presetIds = Object.keys(parsed).filter((id) => id !== 'apple-glass');
  assert.equal(presetIds.length, 13, 'Expected all 13 secondary presets');
  for (const id of presetIds) {
    for (const key of THEME_PRESET_BOOT_FALLBACK_KEYS) {
      assert.ok(
        parsed[id].light[key],
        `Preset ${id} light mode missing ${key}`,
      );
      assert.ok(
        parsed[id].dark[key],
        `Preset ${id} dark mode missing ${key}`,
      );
    }
  }
});

test('router.tsx provides a non-blank defaultPendingComponent and MessengerWorkspace avoids blank spinner on SSR', () => {
  const routerSource = fs.readFileSync(
    path.join(FRONTEND_ROOT, 'src', 'router.tsx'),
    'utf8',
  );
  assert.match(routerSource, /defaultPendingComponent\s*:/);

  const messengerWorkspaceSource = fs.readFileSync(
    path.join(FRONTEND_ROOT, 'src', 'components', 'chat', 'MessengerWorkspace.tsx'),
    'utf8',
  );
  assert.match(messengerWorkspaceSource, /MessengerWorkspaceSkeleton/);
  assert.match(messengerWorkspaceSource, /useInitialAuth/);
});
