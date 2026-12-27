import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  canUseDirectBrowserApiFetch,
  invalidateClientPostCache,
  peekCachedRecentPostsClient,
  peekPostPreview,
  seedHomeLoaderCache,
} from '@/lib/posts-client-cache';
import {
  clearServerFetchCache,
  fetchPostBySlugServer,
  fetchPostsServer,
  fetchRecentPostsServer,
  peekCachedRecentPostsServer,
  resolveServerApiUrl,
} from '@/lib/seo/server-fetch';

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
  invalidateClientPostCache();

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
});
