import handler, { createServerEntry } from '@tanstack/react-start/server-entry';
import { createHash } from 'node:crypto';

import {
  compressBytesSync,
  COMPRESSION_MIN_BYTES,
  createCompressionTransformStream,
  isCompressibleContentType,
  negotiateAcceptEncoding,
} from '@/server/http-compression';
import {
  buildDocumentCsp,
  compileHtmlNonceTemplate,
  COOP_HEADER_VALUE,
  createHtmlNonceTransformStream,
  generateCspNonce,
  HSTS_HEADER_VALUE,
  isHttpsRequest,
  NON_HTML_CSP_VALUE,
  SECURITY_HTML_STAMP_VERSION,
  stampCompiledHtmlToBytes,
  stampHtmlWithNonce,
  XFO_HEADER_VALUE,
} from '@/server/security-headers';
import {
  type ISsrPageCacheEntry,
  type ISsrPageCachePolicy,
  buildPrecompressedHtmlBuffers,
  evictSsrCacheOnNonOkResponse,
  getSharedSsrPageCache,
  resolveSsrFallbackCachePolicy,
  resolveSsrPageCacheMatch,
} from '@/server/ssr-page-cache';

const AUTH_SCREENS = new Set([
  '/login',
  '/create-account',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]);
const PROTECTED_EXACT = new Set(['/new-post', '/cv-studio', '/interviews']);

const NOINDEX_EXACT = new Set([
  '/login',
  '/create-account',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/new-post',
  '/cv-studio',
  '/interviews',
  '/messenger',
  '/runtime-env.js',
]);

const NOINDEX_PREFIXES = ['/auth/', '/interviews/', '/messenger/', '/api/'];

const SUPPORTED_LOCALES = new Set(['vi', 'en', 'ja']);

const FORWARDED_SSR_HEADERS = [
  'accept',
  'accept-language',
  'host',
  'x-forwarded-host',
  'x-forwarded-proto',
  'user-agent',
] as const;

type HandlerFetchOpts = Parameters<typeof handler.fetch>[1];

const ssrPageCache = getSharedSsrPageCache();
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

function computeWeakEtag(bytes: Uint8Array, stampedByteLength: number): string {
  const hash = createHash('sha256')
    .update(SECURITY_HTML_STAMP_VERSION)
    .update('\n')
    .update(bytes)
    .digest('base64url')
    .slice(0, 24);
  return `W/"${stampedByteLength.toString(16)}-${hash}"`;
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
  cacheKeyBase: string,
  sanitizedRequest: Request,
  opts: HandlerFetchOpts,
  policy: ISsrPageCachePolicy,
): Promise<ISsrPageCacheEntry | null> {
  const startEpoch = ssrPageCache.invalidationEpoch;
  const response = await handler.fetch(sanitizedRequest, opts);
  const contentType = response.headers.get('content-type') || '';
  if (response.status !== 200) {
    evictSsrCacheOnNonOkResponse(
      ssrPageCache,
      cacheKey,
      response.status,
      cacheKeyBase,
    );
    void response.body?.cancel().catch(() => undefined);
    return null;
  }

  if (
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

  const compiled = compileHtmlNonceTemplate(html);
  const stampedByteLength = compiled.byteLength;
  const precompressed =
    compiled.slotOffsets.length === 0
      ? buildPrecompressedHtmlBuffers(compiled.templateBytes)
      : undefined;
  const precompressedBytes =
    (precompressed?.br?.byteLength ?? 0) +
    (precompressed?.gzip?.byteLength ?? 0);
  const now = Date.now();
  const entry: ISsrPageCacheEntry = {
    html: '',
    compiled,
    precompressed,
    stampedByteLength,
    byteLength: compiled.byteLength + precompressedBytes,
    etag: computeWeakEtag(compiled.templateBytes, stampedByteLength),
    contentType,
    freshUntil: now + policy.freshMs,
    staleUntil: now + policy.staleMs,
  };
  if (ssrPageCache.invalidationEpoch === startEpoch) {
    ssrPageCache.set(cacheKey, entry, now);
  }
  return entry;
}

function scheduleSsrRevalidate(
  cacheKey: string,
  cacheKeyBase: string,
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
    cacheKeyBase,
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
  url: URL,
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
      { method: request.method, hasAuth, request, url },
    );
  }

  // Always stamp a fresh per-request cryptographic nonce onto cached SSR HTML.
  const nonce = generateCspNonce();
  const encoding = negotiateAcceptEncoding(
    request.headers.get('accept-encoding'),
  );
  headers.set('Content-Type', entry.contentType);

  if (request.method === 'HEAD') {
    if (encoding === 'identity') {
      headers.set('Content-Length', String(entry.stampedByteLength));
    } else if (entry.stampedByteLength >= COMPRESSION_MIN_BYTES) {
      headers.set('Content-Encoding', encoding);
      const preBuf = entry.precompressed?.[encoding];
      if (preBuf) {
        headers.set('Content-Length', String(preBuf.byteLength));
      }
    } else {
      headers.set('Content-Length', String(entry.stampedByteLength));
    }
    return withSecurityHeaders(
      new Response(null, { status: 200, headers }),
      normalizedPath,
      {
        method: 'HEAD',
        hasAuth,
        request,
        url,
        nonce,
        alreadyStamped: true,
        alreadyCompressed: true,
      },
    );
  }

  let responseBytes: Uint8Array;
  const staticPrecompressed =
    entry.compiled &&
    entry.compiled.slotOffsets.length === 0 &&
    encoding !== 'identity'
      ? entry.precompressed?.[encoding]
      : undefined;

  if (staticPrecompressed) {
    headers.set('Content-Encoding', encoding);
    responseBytes = staticPrecompressed;
  } else {
    const stampedBytes = entry.compiled
      ? stampCompiledHtmlToBytes(entry.compiled, nonce)
      : htmlEncoder.encode(stampHtmlWithNonce(entry.html, nonce));

    if (
      encoding !== 'identity' &&
      stampedBytes.byteLength >= COMPRESSION_MIN_BYTES
    ) {
      const compressed = compressBytesSync(stampedBytes, encoding);
      if (compressed.byteLength < stampedBytes.byteLength) {
        headers.set('Content-Encoding', encoding);
        responseBytes = compressed;
      } else {
        responseBytes = stampedBytes;
      }
    } else {
      responseBytes = stampedBytes;
    }
  }

  headers.set('Content-Length', String(responseBytes.byteLength));
  return withSecurityHeaders(
    new Response(responseBytes as unknown as BodyInit, {
      status: 200,
      headers,
    }),
    normalizedPath,
    {
      method: 'GET',
      hasAuth,
      request,
      url,
      nonce,
      alreadyStamped: true,
      alreadyCompressed: true,
    },
  );
}

interface ISecurityHeaderOpts {
  method?: string;
  hasAuth?: boolean;
  request?: Request;
  url?: URL;
  nonce?: string;
  alreadyStamped?: boolean;
  alreadyCompressed?: boolean;
}

function withSecurityHeaders(
  response: Response,
  normalizedPath: string,
  opts?: ISecurityHeaderOpts,
): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', HSTS_HEADER_VALUE);
  headers.set('Cross-Origin-Opener-Policy', COOP_HEADER_VALUE);
  headers.set('X-Frame-Options', XFO_HEADER_VALUE);
  headers.set('X-Content-Type-Options', 'nosniff');

  if (
    normalizedPath === '/auth/sso-callback' ||
    normalizedPath.startsWith('/auth/sso-callback/') ||
    normalizedPath === '/verify-email' ||
    normalizedPath === '/reset-password'
  ) {
    headers.set('Referrer-Policy', 'no-referrer');
  } else if (!headers.has('Referrer-Policy')) {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  }

  if (response.status >= 400 || shouldSetNoIndex(normalizedPath)) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  const contentType = (headers.get('content-type') || '').toLowerCase();
  const isHtml = contentType.includes('text/html');
  const isNoBodyStatus = response.status === 304 || response.status === 204;

  if (
    (opts?.method === 'GET' || opts?.method === 'HEAD') &&
    response.status === 308 &&
    !headers.has('cache-control')
  ) {
    // Allow brief caching of canonical 308 redirects while requiring revalidation
    // so reverted slugs (A -> B -> A) are never trapped permanently in browser cache.
    headers.set(
      'Cache-Control',
      'public, max-age=60, s-maxage=60, must-revalidate',
    );
  }

  if (
    (opts?.method === 'GET' || opts?.method === 'HEAD') &&
    response.status === 200 &&
    isHtml &&
    !headers.has('cache-control')
  ) {
    const pagePolicy = resolveSsrFallbackCachePolicy(normalizedPath);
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

  let body: BodyInit | null = response.body;
  if (!isNoBodyStatus) {
    if (isHtml) {
      const nonce = opts?.nonce ?? generateCspNonce();
      const isHttps =
        opts?.request && opts?.url
          ? isHttpsRequest(opts.request, opts.url)
          : false;
      headers.set(
        'Content-Security-Policy',
        buildDocumentCsp({ nonce, isHttps }),
      );

      if (!opts?.alreadyStamped && !headers.has('content-encoding')) {
        if (opts?.method === 'HEAD') {
          headers.delete('content-length');
        } else if (response.body) {
          headers.delete('content-length');
          body = response.body.pipeThrough(
            createHtmlNonceTransformStream(nonce),
          );
        }
      }
    } else if (!headers.has('content-security-policy')) {
      headers.set('Content-Security-Policy', NON_HTML_CSP_VALUE);
    }

    if (
      !opts?.alreadyCompressed &&
      !headers.has('content-encoding') &&
      isCompressibleContentType(contentType)
    ) {
      mergeVaryTokens(headers, ['Accept-Encoding']);
      const rawLength = headers.get('content-length');
      const knownLength = rawLength ? Number.parseInt(rawLength, 10) : NaN;
      const meetsMinSize =
        !Number.isFinite(knownLength) || knownLength >= COMPRESSION_MIN_BYTES;

      if (
        meetsMinSize &&
        opts?.method !== 'HEAD' &&
        opts?.request &&
        body instanceof ReadableStream
      ) {
        const encoding = negotiateAcceptEncoding(
          opts.request.headers.get('accept-encoding'),
        );
        if (encoding !== 'identity') {
          headers.set('Content-Encoding', encoding);
          headers.delete('content-length');
          body = body.pipeThrough(createCompressionTransformStream(encoding));
        }
      }
    }
  }

  return new Response(body, {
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
      return withSecurityHeaders(
        new Response(null, {
          status: 301,
          headers: {
            Location: `https://codeandcafe.com${pathname}${url.search}`,
          },
        }),
        normalizedPath,
        { method: request.method, hasAuth: false, request, url },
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
          { method: request.method, hasAuth, request, url },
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
          { method: request.method, hasAuth, request, url },
        );
      }
    }

    const cacheMatch = resolveSsrPageCacheMatch(pathname, url.search);
    if (
      cacheMatch &&
      (!cacheMatch.policy.anonymousOnly || !hasAuth) &&
      (request.method === 'GET' || request.method === 'HEAD')
    ) {
      const locale = resolveLocaleFromCookies(cookies);
      const cacheKey = `${cacheMatch.cacheKeyBase}:${locale}`;
      const cached = ssrPageCache.get(cacheKey);

      if (cached && cached.status === 'HIT') {
        return buildCachedPageResponse(
          cached.entry,
          request,
          url,
          normalizedPath,
          cacheMatch.policy,
          hasAuth,
          'HIT',
        );
      }

      if (cached && cached.status === 'STALE') {
        void scheduleSsrRevalidate(
          cacheKey,
          cacheMatch.cacheKeyBase,
          buildSanitizedGetRequest(request, locale),
          opts,
          cacheMatch.policy,
        );
        return buildCachedPageResponse(
          cached.entry,
          request,
          url,
          normalizedPath,
          cacheMatch.policy,
          hasAuth,
          'STALE',
        );
      }

      if (request.method === 'GET') {
        const rendered = await scheduleSsrRevalidate(
          cacheKey,
          cacheMatch.cacheKeyBase,
          buildSanitizedGetRequest(request, locale),
          opts,
          cacheMatch.policy,
        );
        if (rendered) {
          return buildCachedPageResponse(
            rendered,
            request,
            url,
            normalizedPath,
            cacheMatch.policy,
            hasAuth,
            'MISS',
          );
        }
      }
    }

    const response = await handler.fetch(request, opts);
    if (
      cacheMatch &&
      response.status !== 200 &&
      (request.method === 'GET' || request.method === 'HEAD')
    ) {
      const locale = resolveLocaleFromCookies(cookies);
      evictSsrCacheOnNonOkResponse(
        ssrPageCache,
        `${cacheMatch.cacheKeyBase}:${locale}`,
        response.status,
        cacheMatch.cacheKeyBase,
      );
    }
    return withSecurityHeaders(response, normalizedPath, {
      method: request.method,
      hasAuth,
      request,
      url,
    });
  },
});
