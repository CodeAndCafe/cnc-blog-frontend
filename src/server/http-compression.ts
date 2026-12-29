import { Duplex } from 'node:stream';
import {
  brotliCompressSync,
  constants as zlibConstants,
  createBrotliCompress,
  createGzip,
  gzipSync,
} from 'node:zlib';

export type ContentEncodingChoice = 'br' | 'gzip' | 'identity';

export const COMPRESSION_MIN_BYTES = 512;
export const DYNAMIC_BROTLI_QUALITY = 4;
export const PRECOMPRESSED_BROTLI_QUALITY = 6;
export const DEFAULT_GZIP_LEVEL = 6;

const COMPRESSIBLE_EXACT_TYPES = new Set([
  'application/javascript',
  'application/x-javascript',
  'application/json',
  'application/manifest+json',
  'application/xml',
  'application/rss+xml',
  'application/atom+xml',
  'application/xhtml+xml',
  'image/svg+xml',
]);

/**
 * Parse RFC 9110 `Accept-Encoding` header and select the best supported
 * encoding (`br` -> `gzip` -> `identity`) honoring q-values and explicit
 * `q=0` rejections.
 */
export function negotiateAcceptEncoding(
  acceptEncoding: string | null | undefined,
): ContentEncodingChoice {
  if (!acceptEncoding || typeof acceptEncoding !== 'string') {
    return 'identity';
  }

  let brQ: number | null = null;
  let gzipQ: number | null = null;
  let wildcardQ: number | null = null;

  for (const rawPart of acceptEncoding.split(',')) {
    const trimmed = rawPart.trim();
    if (!trimmed) continue;

    const segments = trimmed.split(';');
    const coding = segments[0].trim().toLowerCase();
    if (!coding) continue;

    let q = 1;
    for (let i = 1; i < segments.length; i += 1) {
      const param = segments[i].trim();
      const eqIdx = param.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = param.slice(0, eqIdx).trim().toLowerCase();
      if (key !== 'q') continue;
      const parsed = Number.parseFloat(param.slice(eqIdx + 1).trim());
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        q = parsed;
      } else {
        q = 0;
      }
      break;
    }

    if (coding === 'br') {
      brQ = brQ === null ? q : Math.max(brQ, q);
    } else if (coding === 'gzip' || coding === 'x-gzip') {
      gzipQ = gzipQ === null ? q : Math.max(gzipQ, q);
    } else if (coding === '*') {
      wildcardQ = wildcardQ === null ? q : Math.max(wildcardQ, q);
    }
  }

  const effectiveBrQ = brQ !== null ? brQ : (wildcardQ ?? 0);
  const effectiveGzipQ = gzipQ !== null ? gzipQ : (wildcardQ ?? 0);

  if (effectiveBrQ <= 0 && effectiveGzipQ <= 0) {
    return 'identity';
  }
  if (effectiveBrQ >= effectiveGzipQ && effectiveBrQ > 0) {
    return 'br';
  }
  if (effectiveGzipQ > 0) {
    return 'gzip';
  }
  return 'identity';
}

/**
 * Determine whether a response `Content-Type` should be HTTP-compressed.
 * Explicitly excludes SSE streams (`text/event-stream`) and already-compressed
 * binary media (PNG/JPEG/WebP/WOFF2/video/audio).
 */
export function isCompressibleContentType(
  contentType: string | null | undefined,
): boolean {
  if (!contentType || typeof contentType !== 'string') {
    return false;
  }
  const mime = contentType.split(';')[0].trim().toLowerCase();
  if (!mime || mime === 'text/event-stream') {
    return false;
  }
  if (mime.startsWith('text/')) {
    return true;
  }
  if (COMPRESSIBLE_EXACT_TYPES.has(mime)) {
    return true;
  }
  return mime.endsWith('+json') || mime.endsWith('+xml');
}

export interface ICompressBytesOptions {
  brotliQuality?: number;
  gzipLevel?: number;
}

/**
 * Compress a UTF-8 text/HTML/JSON buffer synchronously using Brotli (text mode)
 * or Gzip. Fast enough (~0.4-0.8ms for 40 KB HTML at Brotli Q4) to run after
 * per-request CSP nonce stamping on cached SSR HTML hits.
 */
export function compressBytesSync(
  bytes: Uint8Array,
  encoding: ContentEncodingChoice,
  options?: ICompressBytesOptions,
): Uint8Array {
  if (encoding === 'identity' || bytes.byteLength === 0) {
    return bytes;
  }

  if (encoding === 'br') {
    const quality = options?.brotliQuality ?? DYNAMIC_BROTLI_QUALITY;
    const out = brotliCompressSync(bytes, {
      params: {
        [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
        [zlibConstants.BROTLI_PARAM_QUALITY]: quality,
        [zlibConstants.BROTLI_PARAM_SIZE_HINT]: bytes.byteLength,
      },
    });
    return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
  }

  const level = options?.gzipLevel ?? DEFAULT_GZIP_LEVEL;
  const out = gzipSync(bytes, { level });
  return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
}

/**
 * Create a streaming Web `ReadableWritablePair` backed by Node `zlib` for
 * compressing uncached SSR HTML / JSON / XML streams without buffering the
 * entire response in memory.
 */
export function createCompressionTransformStream(
  encoding: 'br' | 'gzip',
  options?: ICompressBytesOptions,
): ReadableWritablePair<Uint8Array, Uint8Array> {
  const nodeStream =
    encoding === 'br'
      ? createBrotliCompress({
          params: {
            [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
            [zlibConstants.BROTLI_PARAM_QUALITY]:
              options?.brotliQuality ?? DYNAMIC_BROTLI_QUALITY,
          },
        })
      : createGzip({
          level: options?.gzipLevel ?? DEFAULT_GZIP_LEVEL,
        });

  return Duplex.toWeb(nodeStream) as unknown as ReadableWritablePair<
    Uint8Array,
    Uint8Array
  >;
}
