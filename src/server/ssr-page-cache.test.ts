import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  compileHtmlNonceTemplate,
  generateCspNonce,
  SAMPLE_CSP_NONCE,
  stampCompiledHtmlToBytes,
  stampHtmlWithNonce,
} from '@/server/security-headers';
import {
  type ISsrPageCacheEntry,
  BLOG_DETAIL_PAGE_POLICY,
  HOME_PAGE_POLICY,
  resolveSsrFallbackCachePolicy,
  resolveSsrPageCacheMatch,
  SsrPageLruCache,
  STATIC_LIKE_PAGE_POLICY,
} from '@/server/ssr-page-cache';

function makeEntry(
  html: string,
  now: number,
  freshMs = 60_000,
  staleMs = 600_000,
): ISsrPageCacheEntry {
  const bytes = Buffer.byteLength(html, 'utf8');
  return {
    html,
    stampedByteLength: bytes,
    byteLength: bytes,
    etag: `W/"${bytes.toString(16)}-test"`,
    contentType: 'text/html; charset=utf-8',
    freshUntil: now + freshMs,
    staleUntil: now + staleMs,
  };
}

describe('ssr-page-cache route matching', () => {
  it('matches home root and canonical paginated home pages only', () => {
    const root = resolveSsrPageCacheMatch('/', '');
    assert.deepEqual(root, { cacheKeyBase: '/', policy: HOME_PAGE_POLICY });
    assert.equal(root?.policy.anonymousOnly, true);

    const page2 = resolveSsrPageCacheMatch('/', '?page=2');
    assert.deepEqual(page2, {
      cacheKeyBase: '/?page=2',
      policy: HOME_PAGE_POLICY,
    });

    const page500 = resolveSsrPageCacheMatch('/', '?page=500');
    assert.deepEqual(page500, {
      cacheKeyBase: '/?page=500',
      policy: HOME_PAGE_POLICY,
    });

    // Reject non-canonical, invalid, out-of-range, or tracking query strings
    for (const badSearch of [
      '?page=1',
      '?page=0',
      '?page=-2',
      '?page=02',
      '?page=501',
      '?page=abc',
      '?page=2&utm_source=x',
      '?utm_source=twitter',
    ]) {
      assert.equal(
        resolveSsrPageCacheMatch('/', badSearch),
        null,
        `expected null for /${badSearch}`,
      );
    }
  });

  it('matches single-segment /blogs/:slug anonymously and excludes edit/OG/query paths', () => {
    const blog = resolveSsrPageCacheMatch('/blogs/rust-backend-guide', '');
    assert.deepEqual(blog, {
      cacheKeyBase: '/blogs/rust-backend-guide',
      policy: BLOG_DETAIL_PAGE_POLICY,
    });
    assert.equal(blog?.policy.anonymousOnly, true);
    assert.equal(blog?.policy.freshMs, 60_000);
    assert.equal(blog?.policy.staleMs, 10 * 60_000);

    // Preserves case in cache key so case-sensitive 308 redirects never collide with 200
    const mixed = resolveSsrPageCacheMatch('/blogs/Rust-Guide/', '');
    assert.equal(mixed?.cacheKeyBase, '/blogs/Rust-Guide');

    // Never cache edit, OG image, multi-segment, reserved, traversal, or query URLs
    const rejected: Array<[string, string]> = [
      ['/blogs', ''],
      ['/blogs/', ''],
      ['/blogs/rust-guide/edit', ''],
      ['/blogs/rust-guide/edit/', ''],
      ['/blogs/rust-guide/opengraph-image', ''],
      ['/blogs/rust-guide/extra/path', ''],
      ['/blogs/edit', ''],
      ['/blogs/new', ''],
      ['/blogs/opengraph-image', ''],
      ['/blogs/twitter-image', ''],
      ['/blogs/..', ''],
      ['/blogs/a%2fb', ''],
      ['/blogs/rust-guide', '?preview=1'],
      ['/blogs/' + 'a'.repeat(257), ''],
    ];

    for (const [pathname, search] of rejected) {
      assert.equal(
        resolveSsrPageCacheMatch(pathname, search),
        null,
        `expected null for ${pathname}${search}`,
      );
    }
  });

  it('matches /about and /app static-like pages anonymously and excludes private/auth/dynamic paths', () => {
    assert.deepEqual(resolveSsrPageCacheMatch('/about', ''), {
      cacheKeyBase: '/about',
      policy: STATIC_LIKE_PAGE_POLICY,
    });
    assert.equal(STATIC_LIKE_PAGE_POLICY.anonymousOnly, true);
    assert.equal(
      STATIC_LIKE_PAGE_POLICY.privateCacheControl,
      'private, no-store',
    );
    assert.deepEqual(resolveSsrPageCacheMatch('/app/', ''), {
      cacheKeyBase: '/app',
      policy: STATIC_LIKE_PAGE_POLICY,
    });
    assert.equal(resolveSsrPageCacheMatch('/about', '?ref=1'), null);

    for (const nonCacheable of [
      '/login',
      '/create-account',
      '/verify-email',
      '/new-post',
      '/cv-studio',
      '/messenger',
      '/interviews',
      '/hieulm',
      '/api/health',
      '/_serverFn/abc',
    ]) {
      assert.equal(
        resolveSsrPageCacheMatch(nonCacheable, ''),
        null,
        `expected null for ${nonCacheable}`,
      );
    }

    assert.equal(
      resolveSsrFallbackCachePolicy('/blogs/my-post'),
      BLOG_DETAIL_PAGE_POLICY,
    );
    assert.equal(resolveSsrFallbackCachePolicy('/blogs/my-post/edit'), null);
    assert.equal(resolveSsrFallbackCachePolicy('/'), HOME_PAGE_POLICY);
  });
});

describe('SsrPageLruCache', () => {
  it('distinguishes fresh HIT, STALE, and expired entries while tracking bytes', () => {
    const cache = new SsrPageLruCache({ maxEntries: 10, maxBytes: 10_000 });
    const t0 = 1_000_000;
    const html = '<!DOCTYPE html><html><body>Hello</body></html>';
    const entry = makeEntry(html, t0, 60_000, 600_000);

    cache.set('/blogs/a:vi', entry, t0);
    assert.equal(cache.size, 1);
    assert.equal(cache.bytes, entry.byteLength);

    const hit = cache.get('/blogs/a:vi', t0 + 30_000);
    assert.equal(hit?.status, 'HIT');
    assert.equal(hit?.entry.html, html);

    const stale = cache.get('/blogs/a:vi', t0 + 120_000);
    assert.equal(stale?.status, 'STALE');

    const expired = cache.get('/blogs/a:vi', t0 + 600_001);
    assert.equal(expired, null);
    assert.equal(cache.size, 0);
    assert.equal(cache.bytes, 0);
  });

  it('evicts least-recently-used entries when maxEntries or maxBytes cap is exceeded', () => {
    const cache = new SsrPageLruCache({ maxEntries: 3, maxBytes: 10_000 });
    const t0 = 1_000_000;

    cache.set('k1', makeEntry('<html>1</html>', t0), t0);
    cache.set('k2', makeEntry('<html>2</html>', t0), t0);
    cache.set('k3', makeEntry('<html>3</html>', t0), t0);

    // Promote k1 to MRU; k2 becomes LRU
    assert.equal(cache.get('k1', t0 + 1)?.status, 'HIT');

    cache.set('k4', makeEntry('<html>4</html>', t0), t0 + 2);
    assert.equal(cache.size, 3);
    assert.equal(cache.get('k2', t0 + 3), null);
    assert.equal(cache.get('k1', t0 + 3)?.status, 'HIT');
    assert.equal(cache.get('k3', t0 + 3)?.status, 'HIT');
    assert.equal(cache.get('k4', t0 + 3)?.status, 'HIT');

    // Byte-cap enforcement
    const byteBounded = new SsrPageLruCache({ maxEntries: 10, maxBytes: 2048 });
    byteBounded.set('b1', makeEntry('a'.repeat(900), t0), t0);
    byteBounded.set('b2', makeEntry('b'.repeat(900), t0), t0);
    assert.equal(byteBounded.size, 2);
    byteBounded.set('b3', makeEntry('c'.repeat(900), t0), t0);
    assert.equal(byteBounded.size, 2);
    assert.equal(byteBounded.get('b1', t0), null);
    assert.ok(byteBounded.bytes <= 2048);

    // Oversized single entry is skipped cleanly without evicting existing entries
    byteBounded.set('huge', makeEntry('x'.repeat(5000), t0), t0);
    assert.equal(byteBounded.get('huge', t0), null);
    assert.equal(byteBounded.size, 2);
  });

  it('supports per-request cryptographic nonce stamping with stable byte length on cached blog HTML', () => {
    const rawHtml =
      '<!DOCTYPE html><html lang="vi"><head><script>window.__CNC_RUNTIME_CONFIG__={};</script></head><body><main class="blog-detail"><h1>Post</h1></main><script type="module" src="/assets/app.js"></script></body></html>';
    const sampleBytes = Buffer.byteLength(
      stampHtmlWithNonce(rawHtml, SAMPLE_CSP_NONCE),
      'utf8',
    );
    const nonceA = generateCspNonce();
    const nonceB = generateCspNonce();
    assert.notEqual(nonceA, nonceB);

    const stampedA = stampHtmlWithNonce(rawHtml, nonceA);
    const stampedB = stampHtmlWithNonce(rawHtml, nonceB);
    assert.equal(Buffer.byteLength(stampedA, 'utf8'), sampleBytes);
    assert.equal(Buffer.byteLength(stampedB, 'utf8'), sampleBytes);
    assert.ok(stampedA.includes(`nonce="${nonceA}"`));
    assert.ok(stampedB.includes(`nonce="${nonceB}"`));
    assert.equal(stampedA.includes(nonceB), false);

    // O(1) pre-compiled byte template produces exact byte-for-byte parity with stampHtmlWithNonce
    const compiled = compileHtmlNonceTemplate(rawHtml);
    assert.equal(compiled.byteLength, sampleBytes);
    assert.ok(compiled.slotOffsets.length >= 2);
    const fastA = new TextDecoder().decode(
      stampCompiledHtmlToBytes(compiled, nonceA),
    );
    const fastB = new TextDecoder().decode(
      stampCompiledHtmlToBytes(compiled, nonceB),
    );
    assert.equal(fastA, stampedA);
    assert.equal(fastB, stampedB);
    assert.notEqual(fastA, fastB);
  });
});
