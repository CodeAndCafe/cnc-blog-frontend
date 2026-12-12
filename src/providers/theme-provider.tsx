'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  type ThemePresetId,
  type ThemePresetMeta,
  DEFAULT_THEME_PRESET,
  getThemePresetMeta,
  isValidThemePreset,
  THEME_PRESET_STORAGE_KEY,
  THEME_PRESETS,
} from '@/lib/theme-presets';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeProviderProps {
  children: React.ReactNode;
  attribute?: 'class';
  defaultTheme?: Theme;
  defaultPreset?: ThemePresetId;
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
  storageKey?: string;
  presetStorageKey?: string;
}

export interface UseThemeResult {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: ResolvedTheme | undefined;
  systemTheme: ResolvedTheme;
  themes: Theme[];
  preset: ThemePresetId;
  setPreset: (preset: ThemePresetId) => void;
  presets: readonly ThemePresetMeta[];
}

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
  const meta = getThemePresetMeta(preset);
  const bg =
    resolved === 'dark' ? meta.swatches.canvasDark : meta.swatches.canvasLight;
  const tags = document.querySelectorAll('meta[name="theme-color"]');
  tags.forEach((tag) => {
    const media = tag.getAttribute('media');
    if (!media) {
      tag.setAttribute('content', bg);
    } else if (media.includes('dark')) {
      tag.setAttribute('content', meta.swatches.canvasDark);
    } else if (media.includes('light')) {
      tag.setAttribute('content', meta.swatches.canvasLight);
    }
  });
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

  const restoreTransitions = disableTransitionOnChange
    ? disableTransitionsTemporarily()
    : null;

  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-theme-preset', preset);
  root.style.colorScheme = resolved;
  syncThemeColorMeta(resolved, preset);

  restoreTransitions?.();
}

export function ThemeProvider({
  children,
  attribute = 'class',
  defaultTheme = 'system',
  defaultPreset = DEFAULT_THEME_PRESET,
  enableSystem = true,
  disableTransitionOnChange = true,
  storageKey = DEFAULT_STORAGE_KEY,
  presetStorageKey = THEME_PRESET_STORAGE_KEY,
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [preset, setPresetState] = useState<ThemePresetId>(defaultPreset);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setThemeState(readStoredTheme(storageKey, defaultTheme));
    setPresetState(readStoredPreset(presetStorageKey, defaultPreset));
    setSystemTheme(getSystemTheme());

    if (!window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };

    mediaQuery.addEventListener('change', handleMediaChange);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey) {
        setThemeState(
          isValidTheme(event.newValue) ? event.newValue : defaultTheme,
        );
      } else if (event.key === presetStorageKey) {
        setPresetState(
          isValidThemePreset(event.newValue) ? event.newValue : defaultPreset,
        );
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [defaultPreset, defaultTheme, presetStorageKey, storageKey]);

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

  const value = useMemo<UseThemeResult>(
    () => ({
      theme,
      setTheme,
      resolvedTheme,
      systemTheme,
      themes: enableSystem ? ['light', 'dark', 'system'] : ['light', 'dark'],
      preset,
      setPreset,
      presets: THEME_PRESETS,
    }),
    [
      enableSystem,
      preset,
      resolvedTheme,
      setPreset,
      setTheme,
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
      presets: THEME_PRESETS,
    };
  }
  return ctx;
}
