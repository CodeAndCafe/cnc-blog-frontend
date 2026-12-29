import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';

import {
  compressBytesSync,
  createCompressionTransformStream,
  isCompressibleContentType,
  negotiateAcceptEncoding,
} from '@/server/http-compression';
import {
  buildPrecompressedHtmlBuffers,
  SsrPageLruCache,
} from '@/server/ssr-page-cache';

async function readStreamToBuffer(
  stream: ReadableStream<Uint8Array>,
): Promise<Buffer> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  for (
    let next = await reader.read();
    !next.done;
    next = await reader.read()
  ) {
    if (next.value) chunks.push(next.value);
  }
  return Buffer.concat(chunks);
}

describe('HTTP Accept-Encoding negotiation and compression', () => {
  it('prefers br over gzip and respects q-values and explicit q=0 rejections', () => {
    assert.equal(negotiateAcceptEncoding(null), 'identity');
    assert.equal(negotiateAcceptEncoding(''), 'identity');
    assert.equal(negotiateAcceptEncoding('gzip, deflate, br'), 'br');
    assert.equal(negotiateAcceptEncoding('gzip, deflate'), 'gzip');
    assert.equal(negotiateAcceptEncoding('x-gzip'), 'gzip');
    assert.equal(negotiateAcceptEncoding('br;q=0.5, gzip;q=0.9'), 'gzip');
    assert.equal(negotiateAcceptEncoding('br;q=0, gzip;q=1'), 'gzip');
    assert.equal(negotiateAcceptEncoding('br;q=0, gzip;q=0, *;q=0'), 'identity');
    assert.equal(negotiateAcceptEncoding('*'), 'br');
    assert.equal(negotiateAcceptEncoding('br;q=0, *'), 'gzip');
    assert.equal(negotiateAcceptEncoding('identity'), 'identity');
  });

  it('classifies compressible MIME types while excluding SSE and binary formats', () => {
    assert.equal(isCompressibleContentType('text/html; charset=utf-8'), true);
    assert.equal(isCompressibleContentType('application/json'), true);
    assert.equal(isCompressibleContentType('application/rss+xml'), true);
    assert.equal(isCompressibleContentType('image/svg+xml'), true);
    assert.equal(isCompressibleContentType('text/css; charset=utf-8'), true);

    // Must never compress SSE streams or already-compressed binary media
    assert.equal(isCompressibleContentType('text/event-stream'), false);
    assert.equal(
      isCompressibleContentType('text/event-stream; charset=utf-8'),
      false,
    );
    assert.equal(isCompressibleContentType('image/png'), false);
    assert.equal(isCompressibleContentType('image/webp'), false);
    assert.equal(isCompressibleContentType('font/woff2'), false);
    assert.equal(isCompressibleContentType(null), false);
  });

  it('compresses 40 KB SSR HTML down to <= 10 KB via both Brotli and Gzip losslessly', () => {
    const repeatedCard =
      '<article class="post-card"><h2><a href="/blogs/rust-ssr-perf">High-Performance TanStack Start SSR Optimization Guide</a></h2><p>Deep dive into Brotli compression, cache invalidation, and zero-CLS hydration.</p></article>';
    const html = `<!DOCTYPE html><html lang="vi"><head><title>Code &amp; Cafe</title></head><body><main>${repeatedCard.repeat(180)}</main></body></html>`;
    const rawBytes = new TextEncoder().encode(html);
    assert.ok(rawBytes.byteLength >= 38_000, 'Expected ~40 KB HTML sample');

    const br = compressBytesSync(rawBytes, 'br');
    const gz = compressBytesSync(rawBytes, 'gzip');
    assert.ok(br.byteLength <= 10_000, `Expected br <= 10 KB, got ${br.byteLength}`);
    assert.ok(gz.byteLength <= 10_000, `Expected gz <= 10 KB, got ${gz.byteLength}`);
    assert.equal(brotliDecompressSync(br).toString('utf8'), html);
    assert.equal(gunzipSync(gz).toString('utf8'), html);

    // Precompressed cache helper produces both variants cleanly
    const pre = buildPrecompressedHtmlBuffers(rawBytes);
    assert.ok(pre?.br && pre.br.byteLength < rawBytes.byteLength);
    assert.ok(pre?.gzip && pre.gzip.byteLength < rawBytes.byteLength);
    assert.equal(brotliDecompressSync(pre.br).toString('utf8'), html);
    assert.equal(gunzipSync(pre.gzip).toString('utf8'), html);

    // Verify SsrPageLruCache accounts for precompressed entry byte budgets
    const cache = new SsrPageLruCache({ maxEntries: 10, maxBytes: 1_000_000 });
    const now = 1_000_000;
    const totalBytes =
      rawBytes.byteLength + pre.br.byteLength + pre.gzip.byteLength;
    cache.set(
      '/:vi',
      {
        html: '',
        precompressed: pre,
        stampedByteLength: rawBytes.byteLength,
        byteLength: totalBytes,
        etag: 'W/"test"',
        contentType: 'text/html; charset=utf-8',
        freshUntil: now + 30_000,
        staleUntil: now + 300_000,
      },
      now,
    );
    assert.equal(cache.bytes, totalBytes);
    assert.equal(cache.get('/:vi', now + 100)?.entry.precompressed?.br, pre.br);
  });

  it('streams Brotli and Gzip through Web ReadableStream.pipeThrough cleanly', async () => {
    const payload = '<!DOCTYPE html><html><body>' + 'hello world '.repeat(200) + '</body></html>';
    const encoded = new TextEncoder().encode(payload);

    const makeSource = () =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoded.subarray(0, 500));
          controller.enqueue(encoded.subarray(500));
          controller.close();
        },
      });

    const brBuf = await readStreamToBuffer(
      makeSource().pipeThrough(createCompressionTransformStream('br')),
    );
    assert.equal(brotliDecompressSync(brBuf).toString('utf8'), payload);
    assert.ok(brBuf.byteLength < encoded.byteLength);

    const gzBuf = await readStreamToBuffer(
      makeSource().pipeThrough(createCompressionTransformStream('gzip')),
    );
    assert.equal(gunzipSync(gzBuf).toString('utf8'), payload);
    assert.ok(gzBuf.byteLength < encoded.byteLength);
  });
});
