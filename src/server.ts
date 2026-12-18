import handler, { createServerEntry } from '@tanstack/react-start/server-entry';
import { createHash } from 'node:crypto';

const AUTH_SCREENS = new Set(['/login', '/create-account', '/forgot-password']);
const PROTECTED_EXACT = new Set(['/new-post', '/cv-studio', '/interviews']);

const NOINDEX_EXACT = new Set([
  '/login',
  '/create-account',
  '/forgot-password',
  '/new-post',
  '/cv-studio',
  '/interviews',
  '/messenger',
  '/runtime-env.js',
]);

const NOINDEX_PREFIXES = ['/auth/', '/interviews/', '/messenger/', '/api/'];

const SUPPORTED_LOCALES = new Set(['vi', 'en', 'ja']);

interface ISsrPageCachePolicy {
  freshMs: number;
  staleMs: number;
  publicCacheControl: string;
  privateCacheControl: string;
}

const STATIC_LIKE_PAGE_POLICY: ISsrPageCachePolicy = {
  freshMs: 5 * 60_000,
  staleMs: 24 * 60 * 60_000,
  publicCacheControl:
    'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400',
  privateCacheControl: 'private, max-age=300, stale-while-revalidate=86400',
};

const CACHEABLE_SSR_PAGES = new Map<string, ISsrPageCachePolicy>([
  ['/app', STATIC_LIKE_PAGE_POLICY],
  ['/about', STATIC_LIKE_PAGE_POLICY],
]);

const FORWARDED_SSR_HEADERS = [
  'accept',
  'accept-language',
  'host',
  'x-forwarded-host',
  'x-forwarded-proto',
  'user-agent',
] as const;

type HandlerFetchOpts = Parameters<typeof handler.fetch>[1];

interface ISsrPageCacheEntry {
  html: string;
  byteLength: number;
  etag: string;
  contentType: string;
  freshUntil: number;
  staleUntil: number;
}

const ssrPageCache = new Map<string, ISsrPageCacheEntry>();
const inflightSsrRenders = new Map<
  string,
  Promise<ISsrPageCacheEntry | null>
>();
const htmlEncoder = new TextEncoder();

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) continue;

    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

function getEffectiveHostname(request: Request, url: URL): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const hostHeader = request.headers.get('host');
  const rawHost = (forwardedHost || hostHeader || url.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (!rawHost) {
    return '';
  }

  // Strip optional port (ignore IPv6 bracket edge cases since www.codeandcafe.com is DNS)
  const colonIdx = rawHost.indexOf(':');
  return colonIdx > -1 ? rawHost.slice(0, colonIdx) : rawHost;
}

function shouldBypassAuthRedirect(normalizedPath: string): boolean {
  if (
    normalizedPath === '/favicon.ico' ||
    normalizedPath === '/robots.txt' ||
    normalizedPath === '/sitemap.xml' ||
    normalizedPath === '/manifest.webmanifest' ||
    normalizedPath === '/runtime-env.js' ||
    normalizedPath === '/icon.png' ||
    normalizedPath === '/apple-icon.png' ||
    normalizedPath === '/api' ||
    normalizedPath.startsWith('/api/') ||
    normalizedPath.startsWith('/_next/') ||
    normalizedPath.startsWith('/_serverfn') ||
    normalizedPath.startsWith('/brand/') ||
    normalizedPath.startsWith('/icons/') ||
    normalizedPath.startsWith('/assets/')
  ) {
    return true;
  }

  if (
    /(?:^|\/)(?:opengraph-image|twitter-image)(?:\/|$)/.test(normalizedPath)
  ) {
    return true;
  }

  if (
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|map)$/i.test(
      normalizedPath,
    )
  ) {
    return true;
  }

  return false;
}

function isProtectedRoute(normalizedPath: string): boolean {
  return (
    PROTECTED_EXACT.has(normalizedPath) ||
    normalizedPath.startsWith('/interviews/')
  );
}

function shouldSetNoIndex(normalizedPath: string): boolean {
  if (
    NOINDEX_EXACT.has(normalizedPath) ||
    normalizedPath === '/api' ||
    normalizedPath === '/auth'
  ) {
    return true;
  }
  return NOINDEX_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix));
}

function mergeVaryTokens(headers: Headers, tokens: string[]) {
  const existing = headers.get('Vary') || '';
  const parts = existing
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const seen = new Set(parts.map((item) => item.toLowerCase()));
  for (const token of tokens) {
    if (!seen.has(token.toLowerCase())) {
      parts.push(token);
      seen.add(token.toLowerCase());
    }
  }
  if (parts.length > 0) {
    headers.set('Vary', parts.join(', '));
  }
}

function resolveLocaleFromCookies(cookies: Record<string, string>): string {
  const raw = cookies.locale || cookies.i18next || cookies.NEXT_LOCALE;
  if (!raw) {
    return 'vi';
  }
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LOCALES.has(base) ? base : 'vi';
}

function computeWeakEtag(bytes: Uint8Array): string {
  const hash = createHash('sha256')
    .update(bytes)
    .digest('base64url')
    .slice(0, 24);
  return `W/"${bytes.byteLength.toString(16)}-${hash}"`;
}

function stripWeakPrefix(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith('W/') || trimmed.startsWith('w/')
    ? trimmed.slice(2).trim()
    : trimmed;
}

function matchesIfNoneMatch(headerValue: string | null, etag: string): boolean {
  if (!headerValue) {
    return false;
  }
  const target = stripWeakPrefix(etag);
  return headerValue.split(',').some((candidate) => {
    const cleaned = stripWeakPrefix(candidate);
    return cleaned === '*' || cleaned === target;
  });
}

function buildSanitizedGetRequest(request: Request, locale: string): Request {
  const headers = new Headers();
  for (const name of FORWARDED_SSR_HEADERS) {
    const value = request.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }
  headers.set('cookie', `locale=${locale}`);
  return new Request(request.url, {
    method: 'GET',
    headers,
  });
}

async function renderAndCacheSsrPage(
  cacheKey: string,
  sanitizedRequest: Request,
  opts: HandlerFetchOpts,
  policy: ISsrPageCachePolicy,
): Promise<ISsrPageCacheEntry | null> {
  const response = await handler.fetch(sanitizedRequest, opts);
  const contentType = response.headers.get('content-type') || '';
  if (
    response.status !== 200 ||
    response.headers.has('set-cookie') ||
    response.headers.has('content-encoding') ||
    !contentType.toLowerCase().includes('text/html')
  ) {
    void response.body?.cancel().catch(() => undefined);
    return null;
  }

  const html = await response.text();
  if (!html || !html.toLowerCase().includes('</html>')) {
    return null;
  }

  const bytes = htmlEncoder.encode(html);
  const now = Date.now();
  const entry: ISsrPageCacheEntry = {
    html,
    byteLength: bytes.byteLength,
    etag: computeWeakEtag(bytes),
    contentType,
    freshUntil: now + policy.freshMs,
    staleUntil: now + policy.staleMs,
  };
  ssrPageCache.set(cacheKey, entry);
  return entry;
}

function scheduleSsrRevalidate(
  cacheKey: string,
  sanitizedRequest: Request,
  opts: HandlerFetchOpts,
  policy: ISsrPageCachePolicy,
): Promise<ISsrPageCacheEntry | null> {
  const existing = inflightSsrRenders.get(cacheKey);
  if (existing) {
    return existing;
  }
  const promise = renderAndCacheSsrPage(
    cacheKey,
    sanitizedRequest,
    opts,
    policy,
  )
    .catch(() => null)
    .finally(() => {
      inflightSsrRenders.delete(cacheKey);
    });
  inflightSsrRenders.set(cacheKey, promise);
  return promise;
}

function buildCachedPageResponse(
  entry: ISsrPageCacheEntry,
  request: Request,
  normalizedPath: string,
  policy: ISsrPageCachePolicy,
  hasAuth: boolean,
  cacheStatus: 'HIT' | 'STALE' | 'MISS',
): Response {
  const headers = new Headers();
  headers.set('ETag', entry.etag);
  headers.set(
    'Cache-Control',
    hasAuth ? policy.privateCacheControl : policy.publicCacheControl,
  );
  headers.set('Vary', 'Cookie, Accept-Encoding');
  headers.set('X-Page-Cache', cacheStatus);

  if (matchesIfNoneMatch(request.headers.get('if-none-match'), entry.etag)) {
    return withSecurityHeaders(
      new Response(null, { status: 304, headers }),
      normalizedPath,
      { method: request.method, hasAuth },
    );
  }

  headers.set('Content-Type', entry.contentType);
  if (request.method === 'HEAD') {
    headers.set('Content-Length', String(entry.byteLength));
    return withSecurityHeaders(
      new Response(null, { status: 200, headers }),
      normalizedPath,
      { method: 'HEAD', hasAuth },
    );
  }

  return withSecurityHeaders(
    new Response(entry.html, { status: 200, headers }),
    normalizedPath,
    { method: 'GET', hasAuth },
  );
}

function withSecurityHeaders(
  response: Response,
  normalizedPath: string,
  opts?: { method?: string; hasAuth?: boolean },
): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');

  if (
    normalizedPath === '/auth/sso-callback' ||
    normalizedPath.startsWith('/auth/sso-callback/')
  ) {
    headers.set('Referrer-Policy', 'no-referrer');
  } else if (!headers.has('Referrer-Policy')) {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  }

  if (response.status >= 400 || shouldSetNoIndex(normalizedPath)) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  const contentType = (headers.get('content-type') || '').toLowerCase();
  if (
    (opts?.method === 'GET' || opts?.method === 'HEAD') &&
    response.status === 200 &&
    contentType.includes('text/html') &&
    !headers.has('cache-control')
  ) {
    const pagePolicy = CACHEABLE_SSR_PAGES.get(normalizedPath);
    if (pagePolicy) {
      headers.set(
        'Cache-Control',
        opts.hasAuth
          ? pagePolicy.privateCacheControl
          : pagePolicy.publicCacheControl,
      );
      mergeVaryTokens(headers, ['Cookie', 'Accept-Encoding']);
    } else if (
      !opts.hasAuth &&
      !shouldSetNoIndex(normalizedPath) &&
      !isProtectedRoute(normalizedPath)
    ) {
      headers.set(
        'Cache-Control',
        'public, max-age=30, stale-while-revalidate=120',
      );
      mergeVaryTokens(headers, ['Cookie', 'Accept-Encoding']);
    } else if (opts.hasAuth) {
      headers.set('Cache-Control', 'private, no-store');
      mergeVaryTokens(headers, ['Cookie']);
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default createServerEntry({
  async fetch(request, opts) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const normalizedPath = pathname.toLowerCase().replace(/\/+$/, '') || '/';
    const hostname = getEffectiveHostname(request, url);

    if (hostname === 'www.codeandcafe.com') {
      return Response.redirect(
        `https://codeandcafe.com${pathname}${url.search}`,
        301,
      );
    }

    const cookies = parseCookies(request.headers.get('cookie'));
    const hasAuth = Boolean(
      cookies.accessToken || cookies.refreshToken || cookies.ssoToken,
    );

    if (!shouldBypassAuthRedirect(normalizedPath)) {
      if (!hasAuth && isProtectedRoute(normalizedPath)) {
        const redirectTarget = encodeURIComponent(`${pathname}${url.search}`);
        return withSecurityHeaders(
          new Response(null, {
            status: 307,
            headers: {
              Location: `/login?redirect=${redirectTarget}`,
              'Cache-Control': 'no-store',
            },
          }),
          normalizedPath,
          { method: request.method, hasAuth },
        );
      }

      if (hasAuth && AUTH_SCREENS.has(normalizedPath)) {
        return withSecurityHeaders(
          new Response(null, {
            status: 307,
            headers: {
              Location: '/',
              'Cache-Control': 'no-store',
            },
          }),
          normalizedPath,
          { method: request.method, hasAuth },
        );
      }
    }

    const pagePolicy = CACHEABLE_SSR_PAGES.get(normalizedPath);
    if (
      pagePolicy &&
      url.search === '' &&
      (request.method === 'GET' || request.method === 'HEAD')
    ) {
      const locale = resolveLocaleFromCookies(cookies);
      const cacheKey = `${normalizedPath}:${locale}`;
      const now = Date.now();
      const cached = ssrPageCache.get(cacheKey);

      if (cached && now < cached.freshUntil) {
        return buildCachedPageResponse(
          cached,
          request,
          normalizedPath,
          pagePolicy,
          hasAuth,
          'HIT',
        );
      }

      if (cached && now < cached.staleUntil) {
        void scheduleSsrRevalidate(
          cacheKey,
          buildSanitizedGetRequest(request, locale),
          opts,
          pagePolicy,
        );
        return buildCachedPageResponse(
          cached,
          request,
          normalizedPath,
          pagePolicy,
          hasAuth,
          'STALE',
        );
      }

      if (request.method === 'GET') {
        const rendered = await scheduleSsrRevalidate(
          cacheKey,
          buildSanitizedGetRequest(request, locale),
          opts,
          pagePolicy,
        );
        if (rendered) {
          return buildCachedPageResponse(
            rendered,
            request,
            normalizedPath,
            pagePolicy,
            hasAuth,
            'MISS',
          );
        }
      }
    }

    const response = await handler.fetch(request, opts);
    return withSecurityHeaders(response, normalizedPath, {
      method: request.method,
      hasAuth,
    });
  },
});
