import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyImageFallbackOnError,
  buildAvatarImageProps,
  buildOptimizedImageUrl,
  buildPostCoverImageProps,
  clampImageQuality,
  isOptimizableImageUrl,
  snapImageWidth,
} from '@/utils/image-opt';

describe('image-opt helpers', () => {
  it('snaps widths to supported backend buckets without exceeding 1200', () => {
    assert.equal(snapImageWidth(20), 48);
    assert.equal(snapImageWidth(48), 48);
    assert.equal(snapImageWidth(49), 64);
    assert.equal(snapImageWidth(96), 96);
    assert.equal(snapImageWidth(100), 128);
    assert.equal(snapImageWidth(320), 320);
    assert.equal(snapImageWidth(412), 480);
    assert.equal(snapImageWidth(640), 640);
    assert.equal(snapImageWidth(799), 800);
    assert.equal(snapImageWidth(1007), 1200);
    assert.equal(snapImageWidth(2048), 1200);
    assert.equal(snapImageWidth(0), 480);
    assert.equal(snapImageWidth(Number.NaN), 480);
  });

  it('clamps quality to [60, 90] and defaults to 82', () => {
    assert.equal(clampImageQuality(undefined), 82);
    assert.equal(clampImageQuality(Number.NaN), 82);
    assert.equal(clampImageQuality(30), 60);
    assert.equal(clampImageQuality(82), 82);
    assert.equal(clampImageQuality(99), 90);
  });

  it('optimizes api.codeandcafe.com and configured API origin /images/* URLs', () => {
    const prodAvatar =
      'https://api.codeandcafe.com/images/1796580959844-hieulm-avatar.jpg';
    assert.equal(isOptimizableImageUrl(prodAvatar), true);
    assert.equal(
      buildOptimizedImageUrl(prodAvatar, 96),
      'https://api.codeandcafe.com/images/1796580959844-hieulm-avatar.jpg?w=96&q=82',
    );

    const localAvatar = 'http://localhost:8080/images/avatar.png';
    assert.equal(
      buildOptimizedImageUrl(localAvatar, 48, {
        apiOrigin: 'http://localhost:8080',
      }),
      'http://localhost:8080/images/avatar.png?w=48&q=82',
    );

    assert.equal(
      buildOptimizedImageUrl('/images/avatar.jpg', 96, {
        apiOrigin: 'https://api.codeandcafe.com',
      }),
      'https://api.codeandcafe.com/images/avatar.jpg?w=96&q=82',
    );
  });

  it('routes first-party s3.codeandcafe.com/cnc-blog/* images through /api/media/image', () => {
    const s3Cover =
      'https://s3.codeandcafe.com/cnc-blog/blog/images/1796580959844-cover.png';
    assert.equal(
      buildOptimizedImageUrl(s3Cover, 480, {
        apiOrigin: 'https://api.codeandcafe.com',
      }),
      `https://api.codeandcafe.com/api/media/image?url=${encodeURIComponent(s3Cover)}&w=480&q=82`,
    );
  });

  it('passes through third-party, invalid, traversal, data, svg, and gif URLs untouched', () => {
    const untrusted = [
      'https://example.com/photo.jpg',
      'https://s3.codeandcafe.com/other-bucket/photo.png',
      'https://s3.codeandcafe.com/cnc-blog/../secret.png',
      'https://api.codeandcafe.com/images/%2e%2e/secret.jpg',
      'https://api.codeandcafe.com/images/logo.svg',
      'https://api.codeandcafe.com/images/anim.gif',
      'data:image/png;base64,AAAA',
      '/brand/og-default.png',
    ];

    for (const url of untrusted) {
      assert.equal(
        isOptimizableImageUrl(url),
        false,
        `expected passthrough for ${url}`,
      );
      assert.equal(buildOptimizedImageUrl(url, 480), url);
    }
  });

  it('builds avatar responsive props with 48w, 96w and sizes="24px" for 24px avatars', () => {
    const avatarUrl =
      'https://api.codeandcafe.com/images/1796580959844-hieulm-avatar.jpg';
    const props = buildAvatarImageProps(avatarUrl, 24);

    assert.equal(props.isOptimized, true);
    assert.equal(props.sizes, '24px');
    assert.equal(props.fallbackSrc, avatarUrl);
    assert.equal(
      props.src,
      'https://api.codeandcafe.com/images/1796580959844-hieulm-avatar.jpg?w=96&q=82',
    );
    assert.equal(
      props.srcSet,
      'https://api.codeandcafe.com/images/1796580959844-hieulm-avatar.jpg?w=48&q=82 48w, https://api.codeandcafe.com/images/1796580959844-hieulm-avatar.jpg?w=96&q=82 96w',
    );
  });

  it('builds hero and grid post-cover responsive props with exact buckets and sizes', () => {
    const coverUrl = 'https://s3.codeandcafe.com/cnc-blog/blog/images/post.png';
    const hero = buildPostCoverImageProps(coverUrl, 'hero', {
      apiOrigin: 'https://api.codeandcafe.com',
    });
    assert.equal(hero.isOptimized, true);
    assert.equal(hero.sizes, '(max-width: 768px) calc(100vw - 32px), 600px');
    assert.equal(hero.fallbackSrc, coverUrl);
    assert.match(hero.srcSet ?? '', /w=480&q=82 480w/);
    assert.match(hero.srcSet ?? '', /w=640&q=82 640w/);
    assert.match(hero.srcSet ?? '', /w=800&q=82 800w/);
    assert.doesNotMatch(hero.srcSet ?? '', /320w/);

    const grid = buildPostCoverImageProps(coverUrl, 'grid', {
      apiOrigin: 'https://api.codeandcafe.com',
    });
    assert.equal(grid.isOptimized, true);
    assert.equal(grid.sizes, '(max-width: 768px) calc(100vw - 32px), 420px');
    assert.match(grid.srcSet ?? '', /w=320&q=82 320w/);
    assert.match(grid.srcSet ?? '', /w=480&q=82 480w/);
    assert.match(grid.srcSet ?? '', /w=640&q=82 640w/);
    assert.match(grid.srcSet ?? '', /w=800&q=82 800w/);
  });

  it('applies safe one-shot DOM fallback on image error', () => {
    const removed: string[] = [];
    const fakeImg = {
      dataset: {} as Record<string, string>,
      src: 'https://api.codeandcafe.com/api/media/image?url=x&w=480&q=82',
      removeAttribute(attr: string) {
        removed.push(attr);
      },
    } as unknown as HTMLImageElement;

    const raw = 'https://s3.codeandcafe.com/cnc-blog/blog/images/post.png';
    assert.equal(applyImageFallbackOnError(fakeImg, raw), true);
    assert.equal(fakeImg.src, raw);
    assert.deepEqual(removed, ['srcset', 'sizes']);

    // Second call for the same fallback URL is a no-op to prevent error loops
    assert.equal(applyImageFallbackOnError(fakeImg, raw), false);
  });
});
