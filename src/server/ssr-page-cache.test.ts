import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  clearServerFetchCache,
  fetchPostBySlugServer,
  fetchPostsServer,
} from '@/lib/seo/server-fetch';
import {
  getSsrPostBodyHtml,
  invalidateSsrPostBodyHtml,
  setSsrPostBodyHtml,
} from '@/lib/ssr-post-body';

import {
  executeAuthenticatedPostCacheInvalidation,
  sanitizePostCacheInvalidationRefs,
} from '@/server/post-cache-invalidation';
import {
  compileHtmlNonceTemplate,
  generateCspNonce,
  SAMPLE_CSP_NONCE,
  stampCompiledHtmlToBytes,
  stampHtmlWithNonce,
} from '@/server/security-headers';
import {
  BLOG_DETAIL_PAGE_POLICY,
  evictSsrCacheOnNonOkResponse,
  getSharedSsrPageCache,
  HOME_PAGE_POLICY,
  invalidateSsrPostCache,
  type ISsrPageCacheEntry,
  resolveSsrFallbackCachePolicy,
  resolveSsrPageCacheMatch,
  SsrPageLruCache,
  STATIC_LIKE_PAGE_POLICY,
} from '@/server/ssr-page-cache';

const originalFetch = globalThis.fetch;
const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
const originalInternalApiUrl = process.env.INTERNAL_API_URL;

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearServerFetchCache();
  invalidateSsrPostBodyHtml();
  getSharedSsrPageCache().clear();
  if (originalApiUrl === undefined) {
    delete process.env.NEXT_PUBLIC_API_URL;
  } else {
    process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
  if (originalInternalApiUrl === undefined) {
    delete process.env.INTERNAL_API_URL;
  } else {
    process.env.INTERNAL_API_URL = originalInternalApiUrl;
  }
});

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

  it('evicts stale 200 HTML entries when revalidation returns 308/301/302/307/404/410', () => {
    const cache = new SsrPageLruCache({ maxEntries: 20, maxBytes: 100_000 });
    const t0 = 2_000_000;

    cache.set('/blogs/old-slug:vi', makeEntry('<html>vi</html>', t0), t0);
    cache.set('/blogs/old-slug:en', makeEntry('<html>en</html>', t0), t0);
    cache.set('/blogs/old-slug:ja', makeEntry('<html>ja</html>', t0), t0);
    cache.set('/blogs/other-post:vi', makeEntry('<html>other</html>', t0), t0);

    // 200 leaves cache untouched
    assert.equal(
      evictSsrCacheOnNonOkResponse(
        cache,
        '/blogs/old-slug:vi',
        200,
        '/blogs/old-slug',
      ),
      0,
    );
    assert.equal(cache.size, 4);

    // 308 Permanent Redirect evicts the key and all locale siblings
    const evicted308 = evictSsrCacheOnNonOkResponse(
      cache,
      '/blogs/old-slug:vi',
      308,
      '/blogs/old-slug',
    );
    assert.equal(evicted308, 3);
    assert.equal(cache.get('/blogs/old-slug:vi', t0 + 1), null);
    assert.equal(cache.get('/blogs/old-slug:en', t0 + 1), null);
    assert.equal(cache.get('/blogs/old-slug:ja', t0 + 1), null);
    assert.equal(cache.get('/blogs/other-post:vi', t0 + 1)?.status, 'HIT');

    // 404 Not Found evicts stale 200 entry cleanly
    cache.set('/blogs/deleted-post:vi', makeEntry('<html>del</html>', t0), t0);
    const evicted404 = evictSsrCacheOnNonOkResponse(
      cache,
      '/blogs/deleted-post:vi',
      404,
      '/blogs/deleted-post',
    );
    assert.equal(evicted404, 1);
    assert.equal(cache.get('/blogs/deleted-post:vi', t0 + 1), null);
  });

  it('invalidates all locales for oldSlug, newSlug, home, and paginated home while preserving unrelated pages', () => {
    const cache = getSharedSsrPageCache();
    assert.equal(cache, getSharedSsrPageCache());
    cache.clear();

    const t0 = 3_000_000;
    const keysToEvict = [
      '/:vi',
      '/:en',
      '/:ja',
      '/?page=2:vi',
      '/?page=3:en',
      '/blogs/old-slug:vi',
      '/blogs/old-slug:en',
      '/blogs/old-slug:ja',
      '/blogs/Old-Slug:vi',
      '/blogs/new-slug:vi',
      '/blogs/new-slug:en',
    ];
    const keysToPreserve = ['/blogs/unrelated-post:vi', '/about:vi', '/app:en'];

    for (const k of [...keysToEvict, ...keysToPreserve]) {
      cache.set(k, makeEntry(`<html>${k}</html>`, t0), t0);
    }

    const epochBefore = cache.invalidationEpoch;
    const removed = invalidateSsrPostCache(['old-slug', 'new-slug'], cache);
    assert.equal(removed, keysToEvict.length);
    assert.equal(cache.invalidationEpoch, epochBefore + 1);

    for (const k of keysToEvict) {
      assert.equal(cache.get(k, t0 + 1), null, `expected ${k} to be evicted`);
    }
    for (const k of keysToPreserve) {
      assert.equal(
        cache.get(k, t0 + 1)?.status,
        'HIT',
        `expected ${k} to be preserved`,
      );
    }
  });
});

describe('authenticated server post cache invalidation', () => {
  function makeUnsignedTestJwt(userId: string): string {
    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ id: userId, username: 'alice' }),
    ).toString('base64url');
    return `${header}.${payload}.sig`;
  }

  it('sanitizes and deduplicates invalidation refs safely', () => {
    assert.deepEqual(
      sanitizePostCacheInvalidationRefs({
        oldSlug: '  old-slug ',
        newSlug: 'new-slug',
        postId: '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60',
        slugs: ['OLD-SLUG', '', '   ', 'a'.repeat(300), 'extra-slug'],
      }),
      [
        'old-slug',
        'new-slug',
        '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60',
        'extra-slug',
      ],
    );
  });

  it('rejects unauthenticated or forged tokens without touching caches and purges all layers when verified', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    const ssrCache = new SsrPageLruCache({ maxEntries: 20, maxBytes: 100_000 });
    const t0 = 4_000_000;
    ssrCache.set('/blogs/old-slug:vi', makeEntry('<html>old</html>', t0), t0);
    ssrCache.set('/:vi', makeEntry('<html>home</html>', t0), t0);
    setSsrPostBodyHtml('old-slug:vi', '<p>old body</p>');

    let fetchCount = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      fetchCount += 1;
      const url = String(input);
      if (url.includes('/api/posts?')) {
        return new Response(
          JSON.stringify({
            posts: [
              {
                id: '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60',
                slug: 'old-slug',
                title: 'Old Title',
                description: 'Desc',
                image: '',
                categories: ['rust'],
                createdAt: '2026-12-20T00:00:00Z',
              },
            ],
            currentPage: 1,
            totalPage: 1,
            totalPosts: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          id: '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60',
          slug: 'old-slug',
          title: 'Old Title',
          description: 'Desc',
          content: '<p>Body</p>',
          author: 'Alice',
          image: '',
          categories: ['rust'],
          createdAt: '2026-12-20T00:00:00Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    await fetchPostBySlugServer('old-slug');
    await fetchPostsServer(1, 6);
    assert.equal(fetchCount, 2);

    // 1. Missing token rejected
    const missingRes = await executeAuthenticatedPostCacheInvalidation({
      token: null,
      refs: ['old-slug', 'new-slug'],
      verifyToken: async () => true,
      ssrCache,
    });
    assert.equal(missingRes.authorized, false);
    assert.equal(ssrCache.get('/blogs/old-slug:vi', t0 + 1)?.status, 'HIT');
    assert.equal(getSsrPostBodyHtml('old-slug:vi'), '<p>old body</p>');

    // 2. Malformed token rejected without calling verifyToken
    let verifyCalled = false;
    const malformedRes = await executeAuthenticatedPostCacheInvalidation({
      token: 'not-a-jwt',
      refs: ['old-slug', 'new-slug'],
      verifyToken: async () => {
        verifyCalled = true;
        return true;
      },
      ssrCache,
    });
    assert.equal(malformedRes.authorized, false);
    assert.equal(verifyCalled, false);
    assert.equal(ssrCache.get('/blogs/old-slug:vi', t0 + 1)?.status, 'HIT');

    // 3. Forged JWT rejected by backend verification
    const validShapeJwt = makeUnsignedTestJwt(
      '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60',
    );
    const rejectedRes = await executeAuthenticatedPostCacheInvalidation({
      token: validShapeJwt,
      refs: ['old-slug', 'new-slug'],
      verifyToken: async () => false,
      ssrCache,
    });
    assert.equal(rejectedRes.authorized, false);
    assert.equal(ssrCache.get('/blogs/old-slug:vi', t0 + 1)?.status, 'HIT');

    // 4. Verified session purges SSR HTML cache, server-fetch LRU, and SSR body HTML
    const okRes = await executeAuthenticatedPostCacheInvalidation({
      token: validShapeJwt,
      refs: ['old-slug', 'new-slug', '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60'],
      verifyToken: async () => true,
      ssrCache,
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.authorized, true);
    assert.equal(okRes.invalidatedSsr, 2);
    assert.equal(okRes.invalidatedFetch, 2);
    assert.equal(okRes.invalidatedBodies, 1);
    assert.equal(ssrCache.get('/blogs/old-slug:vi', t0 + 1), null);
    assert.equal(ssrCache.get('/:vi', t0 + 1), null);
    assert.equal(getSsrPostBodyHtml('old-slug:vi'), undefined);

    // Next fetchPostBySlugServer must hit network (cache miss)
    await fetchPostBySlugServer('old-slug');
    assert.equal(fetchCount, 3);
  });

  it('discovers and purges historical slug aliases across SSR HTML, server-fetch, and SSR body caches on A -> B -> C', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    const postId = '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60';
    const ssrCache = new SsrPageLruCache({ maxEntries: 20, maxBytes: 100_000 });
    const t0 = 5_000_000;
    ssrCache.set('/blogs/slug-a:vi', makeEntry('<html>a</html>', t0), t0);
    ssrCache.set('/blogs/slug-b:vi', makeEntry('<html>b</html>', t0), t0);
    ssrCache.set('/blogs/other:vi', makeEntry('<html>other</html>', t0), t0);
    setSsrPostBodyHtml('slug-a:vi', '<p>body a</p>');

    let fetchCount = 0;
    globalThis.fetch = (async () => {
      fetchCount += 1;
      return new Response(
        JSON.stringify({
          id: postId,
          slug: 'slug-b',
          title: 'Title B',
          description: 'Desc',
          content: '<p>Body B</p>',
          author: 'Alice',
          image: '',
          categories: ['rust'],
          createdAt: '2026-12-20T00:00:00Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    // Historical slug-a is cached in publicGetCache resolving to { id: postId, slug: 'slug-b' }
    await fetchPostBySlugServer('slug-a');
    assert.equal(fetchCount, 1);

    const validJwt = makeUnsignedTestJwt(postId);
    // Rename B -> C passes ONLY [slug-b, slug-c, postId] (no slug-a)
    const res = await executeAuthenticatedPostCacheInvalidation({
      token: validJwt,
      refs: ['slug-b', 'slug-c', postId],
      verifyToken: async () => true,
      ssrCache,
    });

    assert.equal(res.ok, true);
    assert.equal(res.invalidatedSsr, 2);
    assert.equal(res.invalidatedFetch, 1);
    assert.equal(res.invalidatedBodies, 1);
    assert.equal(ssrCache.get('/blogs/slug-a:vi', t0 + 1), null);
    assert.equal(ssrCache.get('/blogs/slug-b:vi', t0 + 1), null);
    assert.equal(ssrCache.get('/blogs/other:vi', t0 + 1)?.status, 'HIT');
    assert.equal(getSsrPostBodyHtml('slug-a:vi'), undefined);

    // Next fetchPostBySlugServer('slug-a') must miss cache and re-fetch
    await fetchPostBySlugServer('slug-a');
    assert.equal(fetchCount, 2);
  });
});
