import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  clearMobileReleaseCache,
  fetchLatestMobileReleaseServer,
} from '@/lib/mobile-app/release';
import {
  canUseDirectBrowserApiFetch,
  getClientPostCacheVersion,
  invalidateClientPostCache,
  invalidatePostsClientCache,
  peekCachedRecentPostsClient,
  peekPostPreview,
  seedBlogDetailLoaderCache,
  seedHomeLoaderCache,
} from '@/lib/posts-client-cache';
import {
  clearServerFetchCache,
  fetchPostBySlugServer,
  fetchPostsServer,
  fetchPublicCvServer,
  fetchRecentPostsServer,
  invalidateServerCvCache,
  invalidateServerPostFetchCache,
  peekCachedRecentPostsServer,
  resolveServerApiUrl,
  verifyServerAuthSessionToken,
} from '@/lib/seo/server-fetch';
import {
  getSsrPostBodyHtml,
  invalidateSsrPostBodyHtml,
  setSsrPostBodyHtml,
} from '@/lib/ssr-post-body';

import { BoundedNegativeTtlCache } from '@/server/cv-not-found-cache';

import type { IPostItem, IPostItemDetail } from '@/types/model/posts';

const originalFetch = globalThis.fetch;
const originalInternalApiUrl = process.env.INTERNAL_API_URL;
const originalNextPublicApiUrl = process.env.NEXT_PUBLIC_API_URL;

function makeMockPost(slug: string, index: number): IPostItem {
  return {
    id: `post-${index}`,
    slug,
    title: `Title ${slug}`,
    description: `Description ${slug}`,
    image: '',
    categories: ['rust'],
    createdAt: '2026-12-20T00:00:00Z',
  };
}

function makeMockPostDetail(slug: string): IPostItemDetail {
  return {
    ...makeMockPost(slug, 1),
    author: 'CNC Team',
    content: '<p>Full body</p>',
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearServerFetchCache();
  clearMobileReleaseCache();
  invalidateClientPostCache();
  invalidateSsrPostBodyHtml();

  if (originalInternalApiUrl === undefined) {
    delete process.env.INTERNAL_API_URL;
  } else {
    process.env.INTERNAL_API_URL = originalInternalApiUrl;
  }
  if (originalNextPublicApiUrl === undefined) {
    delete process.env.NEXT_PUBLIC_API_URL;
  } else {
    process.env.NEXT_PUBLIC_API_URL = originalNextPublicApiUrl;
  }
});

describe('server-fetch caching, singleflight, and internal API resolution', () => {
  it('prefers valid INTERNAL_API_URL on the server and falls back to NEXT_PUBLIC_API_URL', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com/';
    delete process.env.INTERNAL_API_URL;
    assert.equal(resolveServerApiUrl(), 'https://api.codeandcafe.com');

    process.env.INTERNAL_API_URL = 'http://backend:8080/';
    assert.equal(resolveServerApiUrl(), 'http://backend:8080');

    process.env.INTERNAL_API_URL = 'ftp://invalid.example';
    assert.equal(resolveServerApiUrl(), 'https://api.codeandcafe.com');

    process.env.INTERNAL_API_URL = 'not-a-valid-url';
    assert.equal(resolveServerApiUrl(), 'https://api.codeandcafe.com');
  });

  it('dedupes concurrent post detail fetches with singleflight and serves warm hits from cache', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    let fetchCount = 0;
    globalThis.fetch = (async () => {
      fetchCount += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return new Response(JSON.stringify(makeMockPostDetail('rust-perf')), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ETag: 'W/"abc-1"',
        },
      });
    }) as typeof fetch;

    const [a, b, c] = await Promise.all([
      fetchPostBySlugServer('rust-perf'),
      fetchPostBySlugServer('rust-perf'),
      fetchPostBySlugServer('rust-perf'),
    ]);

    assert.equal(fetchCount, 1);
    assert.equal(a.status, 200);
    assert.equal(a.data?.title, 'Title rust-perf');
    assert.equal(b.data?.title, 'Title rust-perf');
    assert.equal(c.data?.title, 'Title rust-perf');

    // Warm hit inside fresh TTL makes zero additional upstream calls
    const warm = await fetchPostBySlugServer('rust-perf');
    assert.equal(fetchCount, 1);
    assert.equal(warm.data?.slug, 'rust-perf');
  });

  it('shares canonical page-1 cache across Home, fetchRecentPostsServer(4), and peekCachedRecentPostsServer', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    const requestedUrls: string[] = [];
    const mockPosts = Array.from({ length: 6 }, (_, i) =>
      makeMockPost(`post-${i + 1}`, i + 1),
    );

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      requestedUrls.push(String(input));
      return new Response(
        JSON.stringify({
          posts: mockPosts,
          currentPage: 1,
          totalPage: 3,
          totalPosts: 18,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }) as typeof fetch;

    assert.equal(peekCachedRecentPostsServer(4), null);

    // Home page 1 populates pageNumber=1&pageSize=6
    const homePage1 = await fetchPostsServer(1, 6);
    assert.equal(homePage1?.posts.length, 6);
    assert.equal(requestedUrls.length, 1);
    assert.match(requestedUrls[0], /pageNumber=1&pageSize=6/);

    // Blog detail recentPosts(4) and peek both hit the exact same cached entry (0 extra fetches)
    const peeked = peekCachedRecentPostsServer(4, { allowStale: true });
    assert.equal(peeked?.length, 4);
    assert.equal(peeked?.[0].slug, 'post-1');

    const recent4 = await fetchRecentPostsServer(4);
    assert.equal(recent4.length, 4);
    const recent3 = await fetchRecentPostsServer(3);
    assert.equal(recent3.length, 3);
    assert.equal(requestedUrls.length, 1);
  });

  it('does not cache HTTP 404 responses on fetchPostBySlugServer', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ message: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const first = await fetchPostBySlugServer('missing-post');
    const second = await fetchPostBySlugServer('missing-post');
    assert.equal(first.status, 404);
    assert.equal(first.data, null);
    assert.equal(second.status, 404);
    assert.equal(calls, 2);
  });

  it('invalidates targeted post detail slugs, postId, and all list caches while keeping unrelated posts and CVs', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    const callsByUrl = new Map<string, number>();
    const postId = '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60';
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      callsByUrl.set(url, (callsByUrl.get(url) ?? 0) + 1);
      if (url.includes('/api/cv/')) {
        return new Response(
          JSON.stringify({
            user: { id: 'u1', username: 'alice', fullName: 'Alice' },
            cv: { fullName: 'Alice', blocks: [] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/posts?')) {
        return new Response(
          JSON.stringify({
            posts: [makeMockPost('old-slug', 1)],
            currentPage: 1,
            totalPage: 1,
            totalPosts: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      const slug = url.slice(url.lastIndexOf('/') + 1);
      return new Response(JSON.stringify(makeMockPostDetail(slug)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    await fetchPostBySlugServer('old-slug');
    await fetchPostBySlugServer('new-slug');
    await fetchPostBySlugServer(postId);
    await fetchPostBySlugServer('unrelated-slug');
    await fetchPostsServer(1, 6);
    await fetchPostsServer(1, 30);
    await fetchPostsServer(1, 100);
    await fetchPublicCvServer('alice');

    const removed = invalidateServerPostFetchCache([
      'old-slug',
      'new-slug',
      postId,
    ]);
    assert.equal(removed, 6);

    // Evicted entries re-fetch from upstream
    await fetchPostBySlugServer('old-slug');
    await fetchPostBySlugServer('new-slug');
    await fetchPostBySlugServer(postId);
    await fetchPostsServer(1, 6);
    await fetchPostsServer(1, 100);
    assert.equal(
      callsByUrl.get('https://api.codeandcafe.com/api/posts/old-slug'),
      2,
    );
    assert.equal(
      callsByUrl.get('https://api.codeandcafe.com/api/posts/new-slug'),
      2,
    );
    assert.equal(
      callsByUrl.get(`https://api.codeandcafe.com/api/posts/${postId}`),
      2,
    );
    assert.equal(
      callsByUrl.get(
        'https://api.codeandcafe.com/api/posts?pageNumber=1&pageSize=6',
      ),
      2,
    );
    assert.equal(
      callsByUrl.get(
        'https://api.codeandcafe.com/api/posts?pageNumber=1&pageSize=100',
      ),
      2,
    );

    // Unrelated post detail and public CV remain warm (1 upstream fetch)
    await fetchPostBySlugServer('unrelated-slug');
    await fetchPublicCvServer('alice');
    assert.equal(
      callsByUrl.get('https://api.codeandcafe.com/api/posts/unrelated-slug'),
      1,
    );
    assert.equal(callsByUrl.get('https://api.codeandcafe.com/api/cv/alice'), 1);
  });

  it('verifies bearer session tokens against /api/users/profile fail-closed', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    let seenAuth = '';
    globalThis.fetch = (async (
      _input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const headers = init?.headers as Record<string, string> | undefined;
      seenAuth = headers?.Authorization ?? '';
      const isGood = seenAuth === 'Bearer valid-token';
      return new Response(JSON.stringify({ ok: isGood }), {
        status: isGood ? 200 : 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    assert.equal(await verifyServerAuthSessionToken(''), false);
    assert.equal(await verifyServerAuthSessionToken('bad-token'), false);
    assert.equal(seenAuth, 'Bearer bad-token');
    assert.equal(await verifyServerAuthSessionToken('valid-token'), true);
    assert.equal(seenAuth, 'Bearer valid-token');
  });

  it('resolves historical slugs to canonical post.slug and purges stale entry on rename', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    let renamed = false;
    globalThis.fetch = (async () => {
      const slug = renamed ? 'new-slug-3d4e5f60' : 'old-slug-3d4e5f60';
      return new Response(JSON.stringify(makeMockPostDetail(slug)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const before = await fetchPostBySlugServer('old-slug-3d4e5f60');
    assert.equal(before.status, 200);
    assert.equal(before.data?.slug, 'old-slug-3d4e5f60');

    renamed = true;
    // Before invalidation, fresh LRU still holds old response; invalidation clears it immediately
    invalidateServerPostFetchCache(['old-slug-3d4e5f60', 'new-slug-3d4e5f60']);

    const after = await fetchPostBySlugServer('old-slug-3d4e5f60');
    assert.equal(after.status, 200);
    assert.equal(after.data?.slug, 'new-slug-3d4e5f60');
  });

  it('evicts cached historical slug A on A -> B -> C rename when invalidating with [B, C, postId]', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    const postId = '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60';
    const otherId = '0195f12a-3b4c-7d8e-9f0a-999999999999';
    let currentCanonicalSlug = 'slug-b';
    let slugACalls = 0;
    let otherCalls = 0;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/posts/other-post')) {
        otherCalls += 1;
        return new Response(
          JSON.stringify({
            ...makeMockPostDetail('other-post'),
            id: otherId,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/api/posts/slug-a')) {
        slugACalls += 1;
      }
      return new Response(
        JSON.stringify({
          ...makeMockPostDetail(currentCanonicalSlug),
          id: postId,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    // After A -> B, visiting A caches ".../api/posts/slug-a" -> { id: postId, slug: "slug-b" }
    const step1 = await fetchPostBySlugServer('slug-a');
    assert.equal(step1.status, 200);
    assert.equal(step1.data?.slug, 'slug-b');
    assert.equal(slugACalls, 1);

    await fetchPostBySlugServer('other-post');
    assert.equal(otherCalls, 1);

    // Now B -> C happens; caller only knows [B, C, postId] (not A)
    currentCanonicalSlug = 'slug-c';
    invalidateServerPostFetchCache(['slug-b', 'slug-c', postId]);

    // Immediate lookup of historical slug A MUST hit upstream and resolve 1-hop to slug-c
    const step2 = await fetchPostBySlugServer('slug-a');
    assert.equal(step2.status, 200);
    assert.equal(step2.data?.slug, 'slug-c');
    assert.equal(slugACalls, 2);

    // Unrelated post remains warm in cache
    const unrelated = await fetchPostBySlugServer('other-post');
    assert.equal(unrelated.data?.slug, 'other-post');
    assert.equal(otherCalls, 1);
  });

  it('evicts cached historical slug A on post-rename soft-delete with [B, postId] and cancels in-flight historical fetches', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    const postId = '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60';
    let deleted = false;
    let releaseSlowFetch: () => void = () => undefined;
    let slowFetchStarted = false;
    let fetchCalls = 0;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      fetchCalls += 1;
      if (url.endsWith('/api/posts/slug-inflight') && !slowFetchStarted) {
        slowFetchStarted = true;
        await new Promise<void>((resolve) => {
          releaseSlowFetch = resolve;
        });
        return new Response(
          JSON.stringify({ ...makeMockPostDetail('slug-b'), id: postId }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (deleted) {
        return new Response(JSON.stringify({ message: 'Post not found!' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({ ...makeMockPostDetail('slug-b'), id: postId }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    // 1. Historical slug A cached pointing to canonical B (id = postId)
    const beforeDelete = await fetchPostBySlugServer('slug-a');
    assert.equal(beforeDelete.status, 200);
    assert.equal(beforeDelete.data?.slug, 'slug-b');

    // 2. Start an in-flight fetch on another historical alias before deletion
    const inflightPromise = fetchPostBySlugServer('slug-inflight');
    assert.equal(slowFetchStarted, true);

    // 3. Soft-delete at B invalidates with [B, postId] (without passing A or slug-inflight)
    deleted = true;
    invalidateServerPostFetchCache(['slug-b', postId]);

    // 4. Subsequent request for A immediately sees 404 (zero stale 308 -> B)
    const afterDeleteA = await fetchPostBySlugServer('slug-a');
    assert.equal(afterDeleteA.status, 404);
    assert.equal(afterDeleteA.data, null);

    // 5. Subsequent request for slug-inflight does NOT join the stale pre-delete promise
    const afterDeleteInflight = await fetchPostBySlugServer('slug-inflight');
    assert.equal(afterDeleteInflight.status, 404);
    assert.equal(afterDeleteInflight.data, null);

    // 6. When stale in-flight fetch resolves late, epoch guard prevents caching stale 200
    releaseSlowFetch();
    await inflightPromise;
    const callsBeforeCheck = fetchCalls;
    const verifyNotCached = await fetchPostBySlugServer('slug-inflight');
    assert.equal(verifyNotCached.status, 404);
    assert.equal(fetchCalls, callsBeforeCheck + 1);
  });
});

describe('posts-client-cache CORS safety and preview seeding', () => {
  it('enables direct browser fetch only when CORS-safe', () => {
    assert.equal(
      canUseDirectBrowserApiFetch('https://api.codeandcafe.com', {
        windowOrigin: 'https://codeandcafe.com',
        appUrl: 'https://codeandcafe.com',
      }),
      true,
    );
    assert.equal(
      canUseDirectBrowserApiFetch('http://localhost:8080', {
        windowOrigin: 'http://localhost:3000',
        appUrl: 'http://localhost:3000',
      }),
      true,
    );
    // Local QA pointing at remote production API must stay on same-origin serverFn to avoid CORS errors
    assert.equal(
      canUseDirectBrowserApiFetch('https://api.codeandcafe.com', {
        windowOrigin: 'http://127.0.0.1:3000',
        appUrl: 'https://codeandcafe.com',
      }),
      false,
    );
    assert.equal(
      canUseDirectBrowserApiFetch('https://api.codeandcafe.com', {
        windowOrigin: 'http://localhost:3000',
        appUrl: 'http://localhost:3000',
      }),
      false,
    );
    assert.equal(
      canUseDirectBrowserApiFetch('https://api.codeandcafe.com', {
        windowOrigin: 'https://preview.other-domain.example',
        appUrl: 'https://codeandcafe.com',
      }),
      false,
    );
  });

  it('seeds previews and recent posts from Home data and clears on invalidation', () => {
    const posts = Array.from({ length: 6 }, (_, i) =>
      makeMockPost(`home-slug-${i + 1}`, i + 1),
    );

    // Simulate browser window for seeding helper
    const originalWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {};
    try {
      seedHomeLoaderCache({
        initialRecentPosts: posts.slice(0, 3),
        initialPosts: posts,
        initialPage: 1,
        initialTotalPages: 2,
        initialLocale: 'vi',
        siteUrl: 'https://codeandcafe.com',
      });

      assert.equal(peekPostPreview('home-slug-2')?.title, 'Title home-slug-2');
      assert.equal(peekPostPreview('post-2')?.slug, 'home-slug-2');
      assert.equal(peekCachedRecentPostsClient(4)?.length, 4);

      invalidateClientPostCache();
      assert.equal(peekPostPreview('home-slug-2'), null);
      assert.equal(peekCachedRecentPostsClient(4), null);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });

  it('evicts oldSlug, newSlug, postId, list caches, and bumps version on targeted invalidatePostsClientCache', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    setSsrPostBodyHtml('old-slug:vi', '<p>old ssr html</p>');
    setSsrPostBodyHtml('other-slug:vi', '<p>other ssr html</p>');

    (globalThis as { window?: unknown }).window = {};
    try {
      const postA = makeMockPostDetail('old-slug');
      postA.id = '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60';
      const postB = makeMockPostDetail('other-slug');
      postB.id = '0195f12a-3b4c-7d8e-9f0a-999999999999';

      seedBlogDetailLoaderCache({
        status: 200,
        post: postA,
        recentPosts: [postA, postB],
        slugParam: 'alias-old-slug',
        initialLocale: 'vi',
        siteUrl: 'https://codeandcafe.com',
      });
      seedBlogDetailLoaderCache({
        status: 200,
        post: postB,
        recentPosts: [postA, postB],
        slugParam: 'other-slug',
        initialLocale: 'vi',
        siteUrl: 'https://codeandcafe.com',
      });

      assert.equal(peekPostPreview('old-slug')?.id, postA.id);
      assert.equal(peekPostPreview('other-slug')?.id, postB.id);
      assert.equal(peekCachedRecentPostsClient(4)?.length, 2);

      const versionBefore = getClientPostCacheVersion();
      invalidatePostsClientCache(['old-slug', 'new-slug', postA.id]);

      assert.equal(getClientPostCacheVersion(), versionBefore + 1);
      assert.equal(peekPostPreview('old-slug'), null);
      assert.equal(peekPostPreview(postA.id), null);
      assert.equal(peekCachedRecentPostsClient(4), null);
      // Unrelated post preview stays intact
      assert.equal(peekPostPreview('other-slug')?.id, postB.id);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }

    // Server-side SSR body invalidation works when window is undefined
    invalidatePostsClientCache(['old-slug']);
    assert.equal(getSsrPostBodyHtml('old-slug:vi'), undefined);
    assert.equal(getSsrPostBodyHtml('other-slug:vi'), '<p>other ssr html</p>');
  });
});

describe('public CV negative 404 cache and /app release server API resolution', () => {
  it('caches definitive 404 CV lookups for short TTL, skips caching 5xx, and clears on invalidateServerCvCache', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    delete process.env.INTERNAL_API_URL;

    let cvCalls = 0;
    let statusToReturn = 404;
    globalThis.fetch = (async () => {
      cvCalls += 1;
      if (statusToReturn === 200) {
        return new Response(
          JSON.stringify({
            user: { id: 'u-apps', username: 'apps', fullName: 'Apps User' },
            cv: { fullName: 'Apps User', blocks: [] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ message: 'Not found' }), {
        status: statusToReturn,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    // 1. Typo/bot hit `/apps` hits upstream ONCE and caches negative 404
    const first = await fetchPublicCvServer('apps', { notFoundTtlMs: 30_000 });
    assert.equal(first.status, 404);
    assert.equal(first.data, null);
    assert.equal(cvCalls, 1);

    const second = await fetchPublicCvServer('APPS', { notFoundTtlMs: 30_000 });
    assert.equal(second.status, 404);
    assert.equal(cvCalls, 1, 'Expected 0 upstream calls on warm negative hit');

    // 2. Mutation invalidation immediately clears the negative 404 entry
    statusToReturn = 200;
    invalidateServerCvCache('apps');
    const published = await fetchPublicCvServer('apps');
    assert.equal(published.status, 200);
    assert.equal(published.data?.user.username, 'apps');
    assert.equal(cvCalls, 2);

    // 3. Transient 503 upstream errors must NEVER be negative-cached
    statusToReturn = 503;
    const err1 = await fetchPublicCvServer('transient-user');
    const err2 = await fetchPublicCvServer('transient-user');
    assert.equal(err1.status, 503);
    assert.equal(err2.status, 503);
    assert.equal(cvCalls, 4);
  });

  it('bounds negative 404 CV cache size via LRU eviction', () => {
    const cache = new BoundedNegativeTtlCache(3);
    const t0 = 10_000;
    cache.set('bot-1', 30_000, t0);
    cache.set('bot-2', 30_000, t0);
    cache.set('bot-3', 30_000, t0);
    // Touch bot-1 so bot-2 becomes LRU
    assert.equal(cache.has('bot-1', t0 + 100), true);
    cache.set('bot-4', 30_000, t0 + 200);
    assert.equal(cache.size, 3);
    assert.equal(cache.has('bot-2', t0 + 300), false);
    assert.equal(cache.has('bot-1', t0 + 300), true);
    assert.equal(cache.has('bot-4', t0 + 300), true);
    // Expires cleanly after TTL
    assert.equal(cache.has('bot-4', t0 + 35_000), false);
  });

  it('fetches /app mobile release via INTERNAL_API_URL and hedges cleanly to S3 on API error', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.codeandcafe.com';
    process.env.INTERNAL_API_URL = 'http://internal-api:8080';

    const seenUrls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      seenUrls.push(url);
      if (url.startsWith('http://internal-api:8080/api/mobile-app/release')) {
        return new Response(
          JSON.stringify({
            versionName: '1.3.0',
            versionCode: 16,
            sizeBytes: 2_300_000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('unexpected', { status: 500 });
    }) as typeof fetch;

    const release = await fetchLatestMobileReleaseServer();
    assert.equal(release.versionName, '1.3.0');
    assert.equal(release.versionCode, 16);
    assert.equal(seenUrls.length, 1);
    assert.equal(
      seenUrls[0],
      'http://internal-api:8080/api/mobile-app/release',
    );

    // When internal API returns 500, immediately falls back to S3 without waiting for timeout
    clearMobileReleaseCache();
    seenUrls.length = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      seenUrls.push(url);
      if (url.startsWith('http://internal-api:8080/')) {
        return new Response('err', { status: 500 });
      }
      return new Response(
        JSON.stringify({
          versionName: '1.3.1',
          versionCode: 17,
          sizeBytes: 2_400_000,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const start = Date.now();
    const fallbackRelease = await fetchLatestMobileReleaseServer();
    const elapsedMs = Date.now() - start;
    assert.equal(fallbackRelease.versionName, '1.3.1');
    assert.ok(elapsedMs < 300, `Expected fast fallback, took ${elapsedMs}ms`);
    assert.equal(seenUrls.length, 2);
  });
});
