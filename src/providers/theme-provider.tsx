'use client';

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type { ThemePresetId } from '@/lib/theme-presets';
import {
  DEFAULT_THEME_PRESET,
  isValidThemePreset,
  THEME_CANVAS_SWATCHES,
  THEME_PRESET_STORAGE_KEY,
} from '@/lib/theme-presets-core';
import {
  isWinterSnowSeason,
  msUntilNextLocalMidnight,
} from '@/lib/winter-season';

import { ensureThemePresetsStylesheet } from '@/styles/stylesheet-loader';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeProviderProps {
  children: React.ReactNode;
  attribute?: 'class';
  defaultTheme?: Theme;
  defaultPreset?: ThemePresetId;
  defaultSnowfallEnabled?: boolean;
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
  storageKey?: string;
  presetStorageKey?: string;
  snowfallStorageKey?: string;
}

export interface UseThemeResult {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: ResolvedTheme | undefined;
  systemTheme: ResolvedTheme;
  themes: Theme[];
  preset: ThemePresetId;
  setPreset: (preset: ThemePresetId) => void;
  isWinterSeason: boolean;
  snowfallEnabled: boolean;
  setSnowfallEnabled: (enabled: boolean) => void;
}

export const SNOWFALL_STORAGE_KEY = 'snowfallEnabled';
const DEFAULT_STORAGE_KEY = 'theme';
const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';
const THEME_VALUES: ReadonlySet<string> = new Set(['light', 'dark', 'system']);

const ThemeContext = createContext<UseThemeResult | undefined>(undefined);

function isValidTheme(value: unknown): value is Theme {
  return typeof value === 'string' && THEME_VALUES.has(value);
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'light';
  }
  return window.matchMedia(DARK_MEDIA_QUERY).matches ? 'dark' : 'light';
}

function readStoredTheme(storageKey: string, fallback: Theme): Theme {
  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    return isValidTheme(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

function readStoredPreset(
  storageKey: string,
  fallback: ThemePresetId,
): ThemePresetId {
  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    return isValidThemePreset(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

function parseStoredBoolean(
  raw: string | null | undefined,
  fallback: boolean,
): boolean {
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  return fallback;
}

function readStoredSnowfall(storageKey: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    return parseStoredBoolean(
      window.localStorage.getItem(storageKey),
      fallback,
    );
  } catch {
    return fallback;
  }
}

function disableTransitionsTemporarily(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }
  const style = document.createElement('style');
  style.appendChild(
    document.createTextNode(
      '*,*::before,*::after{-webkit-transition:none!important;-moz-transition:none!important;-o-transition:none!important;-ms-transition:none!important;transition:none!important}',
    ),
  );
  document.head.appendChild(style);

  return () => {
    void window.getComputedStyle(document.body);
    window.setTimeout(() => {
      if (style.parentNode) {
        style.parentNode.removeChild(style);
      }
    }, 1);
  };
}

function syncThemeColorMeta(
  resolved: ResolvedTheme,
  preset: ThemePresetId,
): void {
  if (typeof document === 'undefined') {
    return;
  }
  const [canvasLight, canvasDark] =
    THEME_CANVAS_SWATCHES[preset] ?? THEME_CANVAS_SWATCHES['apple-glass'];
  const bg = resolved === 'dark' ? canvasDark : canvasLight;
  const tags = document.querySelectorAll('meta[name="theme-color"]');
  tags.forEach((tag) => {
    const media = tag.getAttribute('media');
    const nextContent = !media
      ? bg
      : media.includes('dark')
        ? canvasDark
        : media.includes('light')
          ? canvasLight
          : null;
    if (nextContent && tag.getAttribute('content') !== nextContent) {
      tag.setAttribute('content', nextContent);
    }
  });
}

const THEME_BOOT_INLINE_PROPS = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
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
  '--surface-page',
  '--surface-card',
  '--surface-elevated',
  '--surface-glass',
  '--surface-accent-soft',
  '--surface-media-placeholder',
  '--border-subtle',
  '--border-strong',
  '--brand-accent-ink',
  '--brand-bracket-start',
  '--brand-bracket-end',
  '--brand-amp',
] as const;

function clearThemeBootInlineStyles(root: HTMLElement): void {
  root.style.backgroundColor = '';
  root.style.color = '';
  for (const prop of THEME_BOOT_INLINE_PROPS) {
    root.style.removeProperty(prop);
  }
}

function saveThemeBootCache(
  root: HTMLElement,
  preset: ThemePresetId,
  resolved: ResolvedTheme,
): void {
  if (typeof window === 'undefined' || preset === DEFAULT_THEME_PRESET) return;
  try {
    const cs = window.getComputedStyle(root);
    const vars: Record<string, string> = {};
    for (const prop of THEME_BOOT_INLINE_PROPS) {
      const val = cs.getPropertyValue(prop).trim();
      if (val) vars[prop] = val;
    }
    window.localStorage.setItem(
      'cncThemeBootCache',
      JSON.stringify({ p: preset, d: resolved === 'dark' ? 1 : 0, v: vars }),
    );
  } catch {
    // Ignore storage write errors
  }
}

function finishBootTransitionSuppress(root: HTMLElement): void {
  if (root.getAttribute('data-cnc-booting') === '1') {
    void window.getComputedStyle(root).color;
    window.requestAnimationFrame(() => {
      root.removeAttribute('data-cnc-booting');
    });
  }
}

function syncWinterSnowAttr(active: boolean): void {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  if (active) {
    if (root.getAttribute('data-winter-snow') !== '1') {
      root.setAttribute('data-winter-snow', '1');
    }
  } else if (root.hasAttribute('data-winter-snow')) {
    root.removeAttribute('data-winter-snow');
  }
}

function applyDocumentTheme(
  resolved: ResolvedTheme,
  preset: ThemePresetId,
  attribute: 'class',
  disableTransitionOnChange: boolean,
): void {
  if (typeof document === 'undefined' || attribute !== 'class') {
    return;
  }

  const root = document.documentElement;
  const presetsReadyPromise =
    preset !== DEFAULT_THEME_PRESET ? ensureThemePresetsStylesheet() : null;

  const shouldBeDark = resolved === 'dark';
  const alreadyMatchesDom =
    root.classList.contains('dark') === shouldBeDark &&
    root.getAttribute('data-theme-preset') === preset;

  if (alreadyMatchesDom) {
    if (root.style.colorScheme !== resolved) {
      root.style.colorScheme = resolved;
    }
    if (presetsReadyPromise) {
      void presetsReadyPromise.then(() => {
        if (
          document.documentElement.getAttribute('data-theme-preset') === preset
        ) {
          clearThemeBootInlineStyles(document.documentElement);
          finishBootTransitionSuppress(document.documentElement);
          saveThemeBootCache(document.documentElement, preset, resolved);
        }
      });
    } else {
      clearThemeBootInlineStyles(root);
      finishBootTransitionSuppress(root);
    }
    syncThemeColorMeta(resolved, preset);
    return;
  }

  const restoreTransitions = disableTransitionOnChange
    ? disableTransitionsTemporarily()
    : null;

  clearThemeBootInlineStyles(root);
  root.removeAttribute('data-cnc-booting');

  if (shouldBeDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-theme-preset', preset);
  root.style.colorScheme = resolved;
  syncThemeColorMeta(resolved, preset);
  if (presetsReadyPromise) {
    void presetsReadyPromise.then(() => {
      if (document.documentElement.getAttribute('data-theme-preset') === preset) {
        saveThemeBootCache(document.documentElement, preset, resolved);
      }
    });
  } else {
    try {
      window.localStorage.removeItem('cncThemeBootCache');
    } catch {
      // Ignore storage errors
    }
  }

  restoreTransitions?.();
}

export function ThemeProvider({
  children,
  attribute = 'class',
  defaultTheme = 'system',
  defaultPreset = DEFAULT_THEME_PRESET,
  defaultSnowfallEnabled = true,
  enableSystem = true,
  disableTransitionOnChange = true,
  storageKey = DEFAULT_STORAGE_KEY,
  presetStorageKey = THEME_PRESET_STORAGE_KEY,
  snowfallStorageKey = SNOWFALL_STORAGE_KEY,
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [preset, setPresetState] = useState<ThemePresetId>(defaultPreset);
  const [snowfallEnabled, setSnowfallEnabledState] = useState<boolean>(
    defaultSnowfallEnabled,
  );
  const [isWinterSeason, setIsWinterSeason] = useState<boolean>(false);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
      setThemeState(readStoredTheme(storageKey, defaultTheme));
      setPresetState(readStoredPreset(presetStorageKey, defaultPreset));
      setSnowfallEnabledState(
        readStoredSnowfall(snowfallStorageKey, defaultSnowfallEnabled),
      );
      setIsWinterSeason(isWinterSnowSeason());
      setSystemTheme(getSystemTheme());
    });

    if (!window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
    const handleMediaChange = (event: MediaQueryListEvent) => {
      startTransition(() => {
        setSystemTheme(event.matches ? 'dark' : 'light');
      });
    };

    mediaQuery.addEventListener('change', handleMediaChange);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey) {
        startTransition(() => {
          setThemeState(
            isValidTheme(event.newValue) ? event.newValue : defaultTheme,
          );
        });
      } else if (event.key === presetStorageKey) {
        startTransition(() => {
          setPresetState(
            isValidThemePreset(event.newValue) ? event.newValue : defaultPreset,
          );
        });
      } else if (event.key === snowfallStorageKey) {
        startTransition(() => {
          setSnowfallEnabledState(
            parseStoredBoolean(event.newValue, defaultSnowfallEnabled),
          );
        });
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [
    defaultPreset,
    defaultSnowfallEnabled,
    defaultTheme,
    presetStorageKey,
    snowfallStorageKey,
    storageKey,
  ]);

  useEffect(() => {
    if (!mounted || typeof window === 'undefined') {
      return;
    }

    let timeoutId: number | null = null;

    const syncSeason = () => {
      const next = isWinterSnowSeason();
      startTransition(() => {
        setIsWinterSeason((prev) => (prev === next ? prev : next));
      });
    };

    const scheduleMidnightSync = () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      timeoutId = window.setTimeout(() => {
        syncSeason();
        scheduleMidnightSync();
      }, msUntilNextLocalMidnight());
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        syncSeason();
        scheduleMidnightSync();
      }
    };

    scheduleMidnightSync();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [mounted]);

  const resolvedTheme: ResolvedTheme | undefined = useMemo(() => {
    if (!mounted) {
      return undefined;
    }
    if (theme === 'system') {
      return enableSystem ? systemTheme : 'light';
    }
    return theme;
  }, [enableSystem, mounted, systemTheme, theme]);

  useEffect(() => {
    if (!mounted || !resolvedTheme) {
      return;
    }
    applyDocumentTheme(
      resolvedTheme,
      preset,
      attribute,
      disableTransitionOnChange,
    );
  }, [attribute, disableTransitionOnChange, mounted, preset, resolvedTheme]);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    syncWinterSnowAttr(isWinterSeason && snowfallEnabled);
  }, [isWinterSeason, mounted, snowfallEnabled]);

  const setTheme = useCallback(
    (nextTheme: Theme) => {
      setThemeState(nextTheme);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, nextTheme);
        } catch {
          // Ignore storage write errors in restricted browsing contexts
        }
      }
      const nextResolved: ResolvedTheme =
        nextTheme === 'system'
          ? enableSystem
            ? getSystemTheme()
            : 'light'
          : nextTheme;
      applyDocumentTheme(
        nextResolved,
        preset,
        attribute,
        disableTransitionOnChange,
      );
    },
    [attribute, disableTransitionOnChange, enableSystem, preset, storageKey],
  );

  const setPreset = useCallback(
    (nextPreset: ThemePresetId) => {
      const normalized = isValidThemePreset(nextPreset)
        ? nextPreset
        : defaultPreset;
      setPresetState(normalized);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(presetStorageKey, normalized);
        } catch {
          // Ignore storage write errors in restricted browsing contexts
        }
      }
      const nextResolved: ResolvedTheme =
        theme === 'system'
          ? enableSystem
            ? getSystemTheme()
            : 'light'
          : theme;
      applyDocumentTheme(
        nextResolved,
        normalized,
        attribute,
        disableTransitionOnChange,
      );
    },
    [
      attribute,
      defaultPreset,
      disableTransitionOnChange,
      enableSystem,
      presetStorageKey,
      theme,
    ],
  );

  const setSnowfallEnabled = useCallback(
    (enabled: boolean) => {
      setSnowfallEnabledState(enabled);
      syncWinterSnowAttr(isWinterSeason && enabled);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            snowfallStorageKey,
            enabled ? 'true' : 'false',
          );
        } catch {
          // Ignore storage write errors in restricted browsing contexts
        }
      }
    },
    [isWinterSeason, snowfallStorageKey],
  );

  const value = useMemo<UseThemeResult>(
    () => ({
      theme,
      setTheme,
      resolvedTheme,
      systemTheme,
      themes: enableSystem ? ['light', 'dark', 'system'] : ['light', 'dark'],
      preset,
      setPreset,
      isWinterSeason,
      snowfallEnabled,
      setSnowfallEnabled,
    }),
    [
      enableSystem,
      isWinterSeason,
      preset,
      resolvedTheme,
      setPreset,
      setSnowfallEnabled,
      setTheme,
      snowfallEnabled,
      systemTheme,
      theme,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): UseThemeResult {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'system',
      setTheme: () => {},
      resolvedTheme: undefined,
      systemTheme: 'light',
      themes: ['light', 'dark', 'system'],
      preset: DEFAULT_THEME_PRESET,
      setPreset: () => {},
      isWinterSeason: false,
      snowfallEnabled: true,
      setSnowfallEnabled: () => {},
    };
  }
  return ctx;
}
