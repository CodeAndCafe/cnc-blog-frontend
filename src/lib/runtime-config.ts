export interface IRuntimeConfig {
  apiUrl: string;
  appUrl: string;
  ssoAccountUrl: string;
}

declare global {
  interface Window {
    __CNC_RUNTIME_CONFIG__?: Partial<IRuntimeConfig>;
  }
}

const stripTrailingSlashes = (value?: string | null): string =>
  (value || '').trim().replace(/\/+$/, '');

// Build the prefixes at runtime so Vite / SWC / Rollup DefinePlugin can never
// statically fold `NEXT_PUBLIC_*` or `VITE_*` build-time `.env.local` values into bundles.
const PUBLIC_ENV_PREFIX = ['NEXT', 'PUBLIC'].join('_');
const VITE_ENV_PREFIX = ['VI', 'TE'].join('');

/**
 * Dynamically read a server environment variable at request time without allowing
 * compile-time constant folding. Checks `NEXT_PUBLIC_<suffix>`, `VITE_<suffix>`, then `<suffix>`.
 */
export function readServerRuntimeEnv(suffix: string): string {
  const env =
    (typeof process !== 'undefined' ? process.env : undefined) ??
    globalThis.process?.env;
  if (!env) {
    return '';
  }

  const publicKey = `${PUBLIC_ENV_PREFIX}_${suffix}`;
  const publicValue = Reflect.get(env, publicKey);
  if (typeof publicValue === 'string' && publicValue.trim()) {
    return publicValue.trim();
  }

  const viteKey = `${VITE_ENV_PREFIX}_${suffix}`;
  const viteValue = Reflect.get(env, viteKey);
  if (typeof viteValue === 'string' && viteValue.trim()) {
    return viteValue.trim();
  }

  const plainValue = Reflect.get(env, suffix);
  if (typeof plainValue === 'string' && plainValue.trim()) {
    return plainValue.trim();
  }

  return '';
}

/**
 * Resolve API base URL strictly from runtime environment configuration:
 * - Browser: injected synchronously by `__root.tsx` (and `/runtime-env.js`) into
 *   `window.__CNC_RUNTIME_CONFIG__`.
 * - Server: read dynamically from `process.env` via `Reflect.get` (never baked at build time).
 */
export function getRuntimeApiUrl(): string {
  if (typeof window !== 'undefined') {
    return stripTrailingSlashes(window.__CNC_RUNTIME_CONFIG__?.apiUrl);
  }

  return stripTrailingSlashes(readServerRuntimeEnv('API_URL'));
}

/**
 * Resolve public App URL strictly from runtime environment configuration.
 */
export function getRuntimeAppUrl(): string {
  if (typeof window !== 'undefined') {
    return stripTrailingSlashes(window.__CNC_RUNTIME_CONFIG__?.appUrl);
  }

  return stripTrailingSlashes(readServerRuntimeEnv('APP_URL'));
}

/**
 * Resolve optional Rauthy SSO account portal URL strictly from runtime environment configuration.
 */
export function getRuntimeSsoAccountUrl(): string {
  if (typeof window !== 'undefined') {
    return (window.__CNC_RUNTIME_CONFIG__?.ssoAccountUrl || '').trim();
  }

  return readServerRuntimeEnv('SSO_ACCOUNT_URL');
}

/**
 * Resolve the complete runtime configuration object dynamically on the server.
 */
export function getServerRuntimeConfig(): IRuntimeConfig {
  return {
    apiUrl: getRuntimeApiUrl(),
    appUrl: getRuntimeAppUrl(),
    ssoAccountUrl: getRuntimeSsoAccountUrl(),
  };
}
