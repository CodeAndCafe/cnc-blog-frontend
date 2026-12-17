import handler, { createServerEntry } from '@tanstack/react-start/server-entry';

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
    opts?.method === 'GET' &&
    response.status === 200 &&
    contentType.includes('text/html') &&
    !headers.has('cache-control')
  ) {
    if (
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

    const response = await handler.fetch(request, opts);
    return withSecurityHeaders(response, normalizedPath, {
      method: request.method,
      hasAuth,
    });
  },
});
