import { getRuntimeApiUrl } from '@/lib/runtime-config';

export const IMAGE_WIDTH_BUCKETS = [
  48, 64, 96, 128, 320, 480, 640, 800, 1200,
] as const;

export type ImageWidthBucket = (typeof IMAGE_WIDTH_BUCKETS)[number];

export const DEFAULT_IMAGE_QUALITY = 82;
export const MIN_IMAGE_QUALITY = 60;
export const MAX_IMAGE_QUALITY = 90;

const DEFAULT_API_MEDIA_HOST = 'api.codeandcafe.com';
const DEFAULT_API_MEDIA_ORIGIN = 'https://api.codeandcafe.com';
const FIRST_PARTY_S3_HOST = 's3.codeandcafe.com';
const FIRST_PARTY_S3_PREFIX = '/cnc-blog/';
const API_IMAGES_PREFIX = '/images/';
const SKIP_OPTIMIZATION_EXT_RE = /\.(svg|gif|ico)$/i;

export interface IOptimizeImageOptions {
  quality?: number;
  apiOrigin?: string;
}

export interface IResponsiveImageOptions extends IOptimizeImageOptions {
  widths: readonly number[];
  defaultWidth: number;
  sizes: string;
}

export interface IResponsiveImageResult {
  src: string;
  srcSet?: string;
  sizes?: string;
  fallbackSrc: string;
  isOptimized: boolean;
}

export type PostCoverVariant = 'hero' | 'grid' | 'detail';

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function hasPathTraversal(pathname: string): boolean {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return true;
  }
  const segments = decoded.split('/');
  return segments.some((seg) => seg === '..' || seg.includes('\\'));
}

function isSkippableExtension(pathname: string): boolean {
  return SKIP_OPTIMIZATION_EXT_RE.test(pathname);
}

function parseOrigin(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    return '';
  }
  return '';
}

function resolveConfiguredApiOrigin(explicitOrigin?: string): string {
  if (explicitOrigin !== undefined) {
    return parseOrigin(explicitOrigin);
  }
  return parseOrigin(getRuntimeApiUrl());
}

/**
 * Snap a requested CSS/device pixel width to the nearest supported backend bucket
 * without exceeding the maximum bucket (1200).
 */
export function snapImageWidth(width: number): ImageWidthBucket {
  if (!Number.isFinite(width) || width <= 0) {
    return 480;
  }
  for (const bucket of IMAGE_WIDTH_BUCKETS) {
    if (width <= bucket) {
      return bucket;
    }
  }
  return IMAGE_WIDTH_BUCKETS[IMAGE_WIDTH_BUCKETS.length - 1];
}

/**
 * Clamp requested JPEG/WebP quality to the backend-allowed range [60, 90].
 */
export function clampImageQuality(quality?: number): number {
  if (quality === undefined || !Number.isFinite(quality)) {
    return DEFAULT_IMAGE_QUALITY;
  }
  return Math.min(
    MAX_IMAGE_QUALITY,
    Math.max(MIN_IMAGE_QUALITY, Math.round(quality)),
  );
}

type ClassifiedImageSource =
  | { kind: 'api-image'; parsed: URL; relative: boolean }
  | { kind: 's3-image'; rawUrl: string; proxyOrigin: string }
  | { kind: 'passthrough' };

function classifyImageSource(
  rawUrl: string,
  explicitApiOrigin?: string,
): ClassifiedImageSource {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || hasControlChars(trimmed)) {
    return { kind: 'passthrough' };
  }

  const configuredOrigin = resolveConfiguredApiOrigin(explicitApiOrigin);

  // Relative `/images/<file>` path targeting the configured API origin
  if (trimmed.startsWith(API_IMAGES_PREFIX)) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return { kind: 'passthrough' };
    }
    const base = configuredOrigin || DEFAULT_API_MEDIA_ORIGIN;
    try {
      const parsed = new URL(trimmed, base);
      if (
        parsed.pathname.length <= API_IMAGES_PREFIX.length ||
        hasPathTraversal(parsed.pathname) ||
        isSkippableExtension(parsed.pathname)
      ) {
        return { kind: 'passthrough' };
      }
      return {
        kind: 'api-image',
        parsed,
        relative: !configuredOrigin,
      };
    } catch {
      return { kind: 'passthrough' };
    }
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    return { kind: 'passthrough' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'passthrough' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { kind: 'passthrough' };
  }

  if (
    hasPathTraversal(parsed.pathname) ||
    isSkippableExtension(parsed.pathname)
  ) {
    return { kind: 'passthrough' };
  }

  const hostname = parsed.hostname.toLowerCase();
  const matchesDefaultApi =
    parsed.protocol === 'https:' && hostname === DEFAULT_API_MEDIA_HOST;
  const matchesConfiguredApi =
    Boolean(configuredOrigin) &&
    parsed.origin.toLowerCase() === configuredOrigin.toLowerCase();

  if (
    (matchesDefaultApi || matchesConfiguredApi) &&
    parsed.pathname.startsWith(API_IMAGES_PREFIX) &&
    parsed.pathname.length > API_IMAGES_PREFIX.length
  ) {
    return { kind: 'api-image', parsed, relative: false };
  }

  if (
    parsed.protocol === 'https:' &&
    hostname === FIRST_PARTY_S3_HOST &&
    parsed.pathname.startsWith(FIRST_PARTY_S3_PREFIX) &&
    parsed.pathname.length > FIRST_PARTY_S3_PREFIX.length
  ) {
    return {
      kind: 's3-image',
      rawUrl: trimmed,
      proxyOrigin: configuredOrigin || DEFAULT_API_MEDIA_ORIGIN,
    };
  }

  return { kind: 'passthrough' };
}

/**
 * Returns true if the URL is an eligible first-party API or S3 raster image
 * supported by the backend image optimization endpoints.
 */
export function isOptimizableImageUrl(
  rawUrl?: string | null,
  apiOrigin?: string,
): boolean {
  if (!rawUrl) return false;
  return classifyImageSource(rawUrl, apiOrigin).kind !== 'passthrough';
}

/**
 * Build a backend-optimized image URL for a given width bucket and quality.
 * Non-eligible URLs (third-party hosts, data URIs, SVGs, GIFs) are returned unchanged.
 */
export function buildOptimizedImageUrl(
  rawUrl: string,
  width: number,
  options?: IOptimizeImageOptions,
): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  const classified = classifyImageSource(trimmed, options?.apiOrigin);
  if (classified.kind === 'passthrough') {
    return trimmed;
  }

  const bucket = snapImageWidth(width);
  const quality = clampImageQuality(options?.quality);

  if (classified.kind === 'api-image') {
    const nextUrl = new URL(classified.parsed.toString());
    nextUrl.searchParams.set('w', String(bucket));
    nextUrl.searchParams.set('q', String(quality));
    if (classified.relative) {
      return `${nextUrl.pathname}${nextUrl.search}`;
    }
    return nextUrl.toString();
  }

  return `${classified.proxyOrigin}/api/media/image?url=${encodeURIComponent(classified.rawUrl)}&w=${bucket}&q=${quality}`;
}

/**
 * Build responsive `src`, `srcSet`, `sizes`, and `fallbackSrc` attributes for an `<img>`.
 */
export function buildResponsiveImageProps(
  rawUrl: string,
  options: IResponsiveImageOptions,
): IResponsiveImageResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      src: '',
      fallbackSrc: '',
      isOptimized: false,
    };
  }

  const classified = classifyImageSource(trimmed, options.apiOrigin);
  if (classified.kind === 'passthrough') {
    return {
      src: trimmed,
      fallbackSrc: trimmed,
      isOptimized: false,
    };
  }

  const uniqueBuckets = Array.from(
    new Set(options.widths.map((w) => snapImageWidth(w))),
  ).sort((a, b) => a - b);

  const src = buildOptimizedImageUrl(trimmed, options.defaultWidth, options);
  const srcSet = uniqueBuckets
    .map(
      (bucket) =>
        `${buildOptimizedImageUrl(trimmed, bucket, options)} ${bucket}w`,
    )
    .join(', ');

  return {
    src,
    srcSet,
    sizes: options.sizes,
    fallbackSrc: trimmed,
    isOptimized: true,
  };
}

/**
 * Build responsive image attributes for circular user/author avatars.
 * Uses `48w, 96w` with `sizes="24px"` and `w=96` default `src` for 24px post-card avatars.
 */
export function buildAvatarImageProps(
  rawUrl: string,
  sizePx: number,
  options?: IOptimizeImageOptions,
): IResponsiveImageResult {
  if (sizePx <= 24) {
    return buildResponsiveImageProps(rawUrl, {
      widths: [48, 96],
      defaultWidth: 96,
      sizes: '24px',
      ...options,
    });
  }
  if (sizePx <= 32) {
    return buildResponsiveImageProps(rawUrl, {
      widths: [64, 96],
      defaultWidth: 96,
      sizes: `${sizePx}px`,
      ...options,
    });
  }
  if (sizePx <= 40) {
    return buildResponsiveImageProps(rawUrl, {
      widths: [48, 96, 128],
      defaultWidth: 96,
      sizes: `${sizePx}px`,
      ...options,
    });
  }
  return buildResponsiveImageProps(rawUrl, {
    widths: [64, 128],
    defaultWidth: 128,
    sizes: `${sizePx}px`,
    ...options,
  });
}

const POST_COVER_PRESETS: Record<
  PostCoverVariant,
  { widths: readonly number[]; defaultWidth: number; sizes: string }
> = {
  hero: {
    widths: [480, 640, 800],
    defaultWidth: 800,
    sizes: '(max-width: 768px) calc(100vw - 32px), 600px',
  },
  grid: {
    widths: [320, 480, 640, 800],
    defaultWidth: 640,
    sizes: '(max-width: 768px) calc(100vw - 32px), 420px',
  },
  detail: {
    widths: [480, 640, 800, 1200],
    defaultWidth: 800,
    sizes: '(max-width: 768px) calc(100vw - 32px), 800px',
  },
};

/**
 * Build responsive image attributes for post cover images (hero, grid, or detail).
 */
export function buildPostCoverImageProps(
  rawUrl: string,
  variant: PostCoverVariant,
  options?: IOptimizeImageOptions,
): IResponsiveImageResult {
  const preset = POST_COVER_PRESETS[variant];
  return buildResponsiveImageProps(rawUrl, {
    ...preset,
    ...options,
  });
}

/**
 * Safe `onError` DOM fallback helper: reverts an `<img>` element from an optimized
 * `src`/`srcSet` back to `fallbackSrc` at most once to avoid error loops.
 */
export function applyImageFallbackOnError(
  img: HTMLImageElement | null,
  fallbackSrc: string,
): boolean {
  if (!img || !fallbackSrc || img.dataset.optFallbackSrc === fallbackSrc) {
    return false;
  }
  img.dataset.optFallbackSrc = fallbackSrc;
  img.removeAttribute('srcset');
  img.removeAttribute('sizes');
  img.src = fallbackSrc;
  return true;
}
