export interface IRuntimeConfig {
  apiUrl: string;
  appUrl: string;
}

declare global {
  interface Window {
    __CNC_RUNTIME_CONFIG__?: Partial<IRuntimeConfig>;
  }
}

const stripTrailingSlashes = (value?: string | null): string =>
  (value || '').trim().replace(/\/+$/, '');

/**
 * Resolve API base URL strictly from runtime environment configuration:
 * - Browser: injected synchronously by `/runtime-env.js` (`window.__CNC_RUNTIME_CONFIG__`),
 *   falling back to `process.env.NEXT_PUBLIC_API_URL` in local `next dev` if needed.
 * - Server: read dynamically from `process.env` via bracket access (never baked at build time).
 */
export function getRuntimeApiUrl(): string {
  if (typeof window !== 'undefined') {
    const injected = stripTrailingSlashes(
      window.__CNC_RUNTIME_CONFIG__?.apiUrl,
    );
    if (injected) {
      return injected;
    }
    return stripTrailingSlashes(process.env.NEXT_PUBLIC_API_URL);
  }

  const runtimeEnv = process.env;
  return stripTrailingSlashes(
    runtimeEnv['NEXT_PUBLIC_API_URL'] || runtimeEnv['API_URL'],
  );
}

/**
 * Resolve public App URL strictly from runtime environment configuration.
 */
export function getRuntimeAppUrl(): string {
  if (typeof window !== 'undefined') {
    const injected = stripTrailingSlashes(
      window.__CNC_RUNTIME_CONFIG__?.appUrl,
    );
    if (injected) {
      return injected;
    }
    return stripTrailingSlashes(process.env.NEXT_PUBLIC_APP_URL);
  }

  const runtimeEnv = process.env;
  return stripTrailingSlashes(
    runtimeEnv['NEXT_PUBLIC_APP_URL'] || runtimeEnv['APP_URL'],
  );
}
