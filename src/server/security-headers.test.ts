import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';

import {
  buildDocumentCsp,
  COOP_HEADER_VALUE,
  createHtmlNonceTransformStream,
  generateCspNonce,
  HSTS_HEADER_VALUE,
  HtmlNonceRewriter,
  isHttpsRequest,
  NON_HTML_CSP_VALUE,
  SAMPLE_CSP_NONCE,
  stampHtmlWithNonce,
  TRUSTED_TYPES_BOOTSTRAP_JS,
  XFO_HEADER_VALUE,
} from './security-headers';

describe('security-headers helpers', () => {
  it('generates 128-bit base64 cryptographic nonces of fixed 24-char length', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 32; i += 1) {
      const nonce = generateCspNonce();
      assert.equal(nonce.length, 24);
      assert.match(nonce, /^[A-Za-z0-9+/]{22}==$/);
      assert.equal(seen.has(nonce), false);
      seen.add(nonce);
    }
    assert.equal(SAMPLE_CSP_NONCE.length, 24);
  });

  it('exposes strong HSTS, COOP, XFO, and non-HTML CSP constants', () => {
    assert.equal(
      HSTS_HEADER_VALUE,
      'max-age=63072000; includeSubDomains; preload',
    );
    assert.equal(COOP_HEADER_VALUE, 'same-origin');
    assert.equal(XFO_HEADER_VALUE, 'DENY');
    assert.match(NON_HTML_CSP_VALUE, /frame-ancestors 'none'/);
  });

  it('detects HTTPS from x-forwarded-proto and URL protocol', () => {
    assert.equal(
      isHttpsRequest(
        new Request('http://127.0.0.1:3000/', {
          headers: { 'x-forwarded-proto': 'https, http' },
        }),
        new URL('http://127.0.0.1:3000/'),
      ),
      true,
    );
    assert.equal(
      isHttpsRequest(
        new Request('http://127.0.0.1:3000/'),
        new URL('http://127.0.0.1:3000/'),
      ),
      false,
    );
    assert.equal(
      isHttpsRequest(
        new Request('https://codeandcafe.com/'),
        new URL('https://codeandcafe.com/'),
      ),
      true,
    );
  });

  it('builds enforcing CSP with strict-dynamic, Cloudflare beacon allowlist, Trusted Types, and runtime origins', () => {
    const nonce = 'AbCdEfGhIjKlMnOpQrStUv==';
    const httpsCsp = buildDocumentCsp({
      nonce,
      isHttps: true,
      runtimeOrigins: {
        apiUrl: 'https://api.codeandcafe.com',
        appUrl: 'https://codeandcafe.com',
        ssoAccountUrl: 'https://sso.codeandcafe.com/auth/v1/account',
      },
    });

    assert.match(httpsCsp, /default-src 'self'/);
    assert.match(httpsCsp, /base-uri 'none'/);
    assert.match(httpsCsp, /object-src 'none'/);
    assert.match(httpsCsp, /frame-ancestors 'none'/);
    assert.match(httpsCsp, /frame-src 'none'/);
    assert.match(
      httpsCsp,
      new RegExp(
        `script-src 'nonce-AbCdEfGhIjKlMnOpQrStUv==' 'strict-dynamic' 'unsafe-inline' https:`,
      ),
    );
    assert.match(
      httpsCsp,
      /script-src-elem 'self' 'nonce-AbCdEfGhIjKlMnOpQrStUv==' https:\/\/static\.cloudflareinsights\.com/,
    );
    assert.match(httpsCsp, /script-src-attr 'none'/);
    assert.match(httpsCsp, /style-src 'self' 'unsafe-inline'/);
    assert.match(httpsCsp, /connect-src[^;]*https:\/\/api\.codeandcafe\.com/);
    assert.match(httpsCsp, /connect-src[^;]*wss:\/\/api\.codeandcafe\.com/);
    assert.match(httpsCsp, /connect-src[^;]*https:\/\/s3\.codeandcafe\.com/);
    assert.match(
      httpsCsp,
      /connect-src[^;]*https:\/\/stream\.codeandcafe\.com/,
    );
    assert.match(httpsCsp, /connect-src[^;]*wss:\/\/stream\.codeandcafe\.com/);
    assert.match(httpsCsp, /connect-src[^;]*https:\/\/sso\.codeandcafe\.com/);
    assert.match(httpsCsp, /connect-src[^;]*https:\/\/cloudflareinsights\.com/);
    assert.match(httpsCsp, /require-trusted-types-for 'script'/);
    assert.match(httpsCsp, /trusted-types default/);
    assert.match(httpsCsp, /upgrade-insecure-requests/);

    const localHttpCsp = buildDocumentCsp({
      nonce,
      isHttps: false,
      runtimeOrigins: {
        apiUrl: 'http://localhost:8080/api',
      },
    });
    assert.equal(localHttpCsp.includes('upgrade-insecure-requests'), false);
    assert.match(localHttpCsp, /connect-src[^;]*http:\/\/localhost:8080/);
    assert.match(localHttpCsp, /connect-src[^;]*ws:\/\/localhost:8080/);
    assert.match(localHttpCsp, /img-src[^;]*http:\/\/localhost:8080/);
  });

  it('stamps nonces on executable scripts, skips JSON-LD, preserves raw script payloads, and is chunk-boundary safe', async () => {
    const sampleHtml = [
      '<!DOCTYPE html><html lang="vi"><head>',
      '<title>Code &amp; Cafe <script>not-a-tag</script></title>',
      '<meta charset="utf-8"/>',
      '<style id="cnc-app-css">.x::after{content:"<script>noop</script>";}</style>',
      '<!-- <script>commented()</script> -->',
      '<script>window.__CNC_RUNTIME_CONFIG__={};</script>',
      '<script nonce="staleNonce">(function(){})();</script>',
      '</head><body>',
      '<header>Top nav</header>',
      '<script id="jsonld-org" type="application/ld+json">{"@context":"https://schema.org"}</script>',
      '<textarea><script>inside-textarea()</script></textarea>',
      '<script data-tsr-stream-part="">const post="<script>escaped-example<\\/script>";</script>',
      '<script type="module" async="" src="/assets/index-abc.js"></script>',
      '<script>document.currentScript.remove();</script>',
      '</body></html>',
    ].join('');

    const nonce1 = generateCspNonce();
    const nonce2 = generateCspNonce();
    const out1 = stampHtmlWithNonce(sampleHtml, nonce1);
    const out2 = stampHtmlWithNonce(sampleHtml, nonce2);

    // Identical UTF-8 byte length across distinct 24-char nonces (critical for cached HEAD/GET)
    assert.equal(
      Buffer.byteLength(out1, 'utf8'),
      Buffer.byteLength(out2, 'utf8'),
    );
    assert.equal(
      Buffer.byteLength(out1, 'utf8'),
      Buffer.byteLength(
        stampHtmlWithNonce(sampleHtml, SAMPLE_CSP_NONCE),
        'utf8',
      ),
    );

    // Bootstrap script injected once right before first executable <script>
    const bootstrapTag = `<script nonce="${nonce1}">${TRUSTED_TYPES_BOOTSTRAP_JS}</script>`;
    const firstBootstrapIdx = out1.indexOf(bootstrapTag);
    assert.ok(firstBootstrapIdx > 0);
    assert.equal(out1.indexOf(bootstrapTag, firstBootstrapIdx + 1), -1);
    assert.ok(
      firstBootstrapIdx <
        out1.indexOf(`<script nonce="${nonce1}">window.__CNC_RUNTIME_CONFIG__`),
    );

    // Existing stale nonce replaced cleanly without duplication
    assert.equal(out1.includes('staleNonce'), false);
    assert.ok(
      out1.includes(`<script nonce="${nonce1}">(function(){})();</script>`),
    );

    // JSON-LD script untouched (no nonce added)
    assert.ok(
      out1.includes(
        '<script id="jsonld-org" type="application/ld+json">{"@context":"https://schema.org"}</script>',
      ),
    );

    // Inner `<script>` strings in <title>, <style>, comment, <textarea>, and SSR payload untouched
    assert.ok(out1.includes('<!-- <script>commented()</script> -->'));
    assert.ok(
      out1.includes('<textarea><script>inside-textarea()</script></textarea>'),
    );
    assert.ok(
      out1.includes(
        `<script nonce="${nonce1}" data-tsr-stream-part="">const post="<script>escaped-example<\\/script>";</script>`,
      ),
    );
    assert.ok(
      out1.includes(
        `<script nonce="${nonce1}" type="module" async="" src="/assets/index-abc.js"></script>`,
      ),
    );

    // Chunk-boundary fuzz: 1-char, 2-char, 7-char chunks must match full-string output identically
    for (const step of [1, 2, 7]) {
      const rewriter = new HtmlNonceRewriter(nonce1);
      let streamed = '';
      for (let i = 0; i < sampleHtml.length; i += step) {
        streamed += rewriter.push(sampleHtml.slice(i, i + step));
      }
      streamed += rewriter.flush();
      assert.equal(streamed, out1, `Chunk step=${step} mismatch`);
    }

    // TransformStream end-to-end equivalence
    const encoder = new TextEncoder();
    const sourceStream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < sampleHtml.length; i += 13) {
          controller.enqueue(encoder.encode(sampleHtml.slice(i, i + 13)));
        }
        controller.close();
      },
    });
    const transformedText = await new Response(
      sourceStream.pipeThrough(createHtmlNonceTransformStream(nonce1)),
    ).text();
    assert.equal(transformedText, out1);
  });

  it('Trusted Types default policy allows safe inputs, blocks dangerous sinks, and self-removes script tag', () => {
    let registeredPolicy: {
      createHTML: (v: string) => string;
      createScriptURL: (v: string) => string;
      createScript: (v: string) => string;
    } | null = null;
    let removedSelf = false;

    const currentScript = {
      parentNode: {
        removeChild(node: unknown) {
          if (node === currentScript) {
            removedSelf = true;
          }
        },
      },
    };

    const sandbox: Record<string, unknown> = {
      URL,
      TypeError,
      JSON,
      String,
      document: { currentScript },
      window: {
        location: { origin: 'https://codeandcafe.com' },
        trustedTypes: {
          defaultPolicy: null,
          createPolicy(
            name: string,
            rules: {
              createHTML: (v: string) => string;
              createScriptURL: (v: string) => string;
              createScript: (v: string) => string;
            },
          ) {
            assert.equal(name, 'default');
            registeredPolicy = rules;
            return rules;
          },
        },
      },
    };

    vm.runInNewContext(TRUSTED_TYPES_BOOTSTRAP_JS, sandbox);
    assert.equal(removedSelf, true);
    assert.ok(registeredPolicy !== null);

    const policy = registeredPolicy as {
      createHTML: (v: string) => string;
      createScriptURL: (v: string) => string;
      createScript: (v: string) => string;
    };

    // createScriptURL
    assert.equal(
      policy.createScriptURL('/assets/index-abc.js'),
      'https://codeandcafe.com/assets/index-abc.js',
    );
    assert.equal(
      policy.createScriptURL(
        'https://static.cloudflareinsights.com/beacon.min.js/v12345',
      ),
      'https://static.cloudflareinsights.com/beacon.min.js/v12345',
    );
    assert.throws(() => policy.createScriptURL('javascript:alert(1)'));
    assert.throws(() =>
      policy.createScriptURL('data:text/javascript,alert(1)'),
    );
    assert.throws(() => policy.createScriptURL('https://evil.example/x.js'));
    assert.throws(() =>
      policy.createScriptURL('https://static.cloudflareinsights.com/other.js'),
    );
    assert.throws(() => policy.createScriptURL('   '));

    // createHTML: preserves React 18's exact inert empty `<script></script>` probe
    // while still stripping any non-empty, attributed, or embedded script tags
    assert.equal(TRUSTED_TYPES_BOOTSTRAP_JS.includes('</script'), false);
    assert.equal(policy.createHTML('<script></script>'), '<script></script>');
    assert.equal(policy.createHTML('<script>alert(1)</script>'), '');
    assert.equal(policy.createHTML('<script src="/evil.js"></script>'), '');
    assert.equal(policy.createHTML('<p><script></script></p>'), '<p></p>');

    // createHTML: safe post HTML and dirty HTML sanitization
    const safePostHtml =
      '<article><h2>Rust</h2><pre><code>const x = "&lt;script&gt;onclick=1";</code></pre><a href="https://codeandcafe.com/about">About</a></article>';
    assert.equal(policy.createHTML(safePostHtml), safePostHtml);

    const dirtyHtml =
      '<p>Hi</p><script>alert(1)</script><iframe src="https://evil.test"></iframe><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">bad</a>';
    const cleaned = policy.createHTML(dirtyHtml);
    assert.equal(cleaned.includes('<script'), false);
    assert.equal(cleaned.includes('<iframe'), false);
    assert.equal(cleaned.toLowerCase().includes('onerror'), false);
    assert.equal(cleaned.toLowerCase().includes('javascript:'), false);
    assert.ok(cleaned.includes('<p>Hi</p>'));

    // createScript
    assert.equal(policy.createScript(''), '');
    assert.equal(policy.createScript('   '), '');
    const jsonLd = '{"@context":"https://schema.org","@type":"WebSite"}';
    assert.equal(policy.createScript(jsonLd), jsonLd);
    assert.throws(() => policy.createScript('alert(1)'));
  });
});
