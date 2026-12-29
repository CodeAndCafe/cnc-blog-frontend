import { randomBytes } from 'node:crypto';

import {
  getServerRuntimeConfig,
  readServerRuntimeEnv,
} from '@/lib/runtime-config';

export const HSTS_HEADER_VALUE = 'max-age=63072000; includeSubDomains; preload';
export const COOP_HEADER_VALUE = 'same-origin';
export const XFO_HEADER_VALUE = 'DENY';
export const NON_HTML_CSP_VALUE =
  "frame-ancestors 'none'; object-src 'none'; base-uri 'none'";

/**
 * Version token mixed into cached SSR weak ETags so any update to the injected
 * Trusted Types bootstrap invalidates cached ETags cleanly.
 */
export const SECURITY_HTML_STAMP_VERSION = 'v2-tt-nonce';

/**
 * Fixed 24-character base64 placeholder matching the exact length of
 * `randomBytes(16).toString('base64')` so cached SSR pages can precompute exact
 * stamped UTF-8 byte lengths.
 */
export const SAMPLE_CSP_NONCE = 'AAAAAAAAAAAAAAAAAAAAAA==';

const PRODUCTION_APP_ORIGIN = 'https://codeandcafe.com';
const PRODUCTION_API_ORIGIN = 'https://api.codeandcafe.com';
const PRODUCTION_API_WS_ORIGIN = 'wss://api.codeandcafe.com';
const PRODUCTION_S3_ORIGIN = 'https://s3.codeandcafe.com';
const PRODUCTION_STREAM_ORIGIN = 'https://stream.codeandcafe.com';
const PRODUCTION_STREAM_WS_ORIGIN = 'wss://stream.codeandcafe.com';
const PRODUCTION_SSO_ORIGIN = 'https://sso.codeandcafe.com';
const CLOUDFLARE_SCRIPT_ORIGIN = 'https://static.cloudflareinsights.com';
const CLOUDFLARE_CONNECT_ORIGIN = 'https://cloudflareinsights.com';

const NON_EXECUTABLE_SCRIPT_TYPES = new Set([
  'application/ld+json',
  'application/json',
  'text/plain',
  'text/html',
  'text/template',
]);

const RAW_HTML_ELEMENTS = new Set(['style', 'textarea', 'title', 'xmp']);

/**
 * Compact self-removing Trusted Types default policy bootstrap injected once
 * immediately before the first executable `<script>` tag.
 *
 * - `createScriptURL`: allows only same-origin http(s)/blob URLs and Cloudflare
 *   Web Analytics `beacon.min.js`. Rejects `javascript:`, `data:`, and untrusted
 *   third-party script origins.
 * - `createHTML`: defense-in-depth sanitizer removing active script/frame/plugin
 *   tags, inline `on*` event handler attributes inside HTML open tags, and
 *   dangerous URI schemes in navigation/media attributes while keeping escaped
 *   code blocks (`&lt;script&gt;`) intact, and allowing React 18's exact inert
 *   empty `<script></script>` element creation probe (`div.innerHTML`).
 * - `createScript`: permits empty strings and valid JSON payloads (used by
 *   `<script type="application/ld+json">` during SPA navigation) and blocks
 *   arbitrary raw script evaluation.
 * - Removes its own `<script>` element immediately after running so React 18
 *   hydration sees the exact server-rendered DOM tree without mismatch.
 */
export const TRUSTED_TYPES_BOOTSTRAP_JS =
  "(function(){try{var t=window.trustedTypes;if(t&&t.createPolicy&&!t.defaultPolicy){var d=/<(script|iframe|object|embed|base)\\b[^>]*>[\\s\\S]*?<\\/\\1>/gi,u=/<(script|iframe|object|embed|base)\\b[^>]*\\/?>/gi,g=/<[a-z][a-z0-9:-]*\\b(?:\"[^\"]*\"|'[^']*'|[^>\"'])*>/gi,h=/\\s+on[a-z]+\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s>\\/]+)/gi,p=/(\\s+(?:href|src|xlink:href|action|formaction)\\s*=\\s*)(?:\"[\\s\\x00-\\x20]*(?:javascript|vbscript|data\\s*:\\s*(?:text\\/html|image\\/svg\\+xml))[^\"]*\"|'[\\s\\x00-\\x20]*(?:javascript|vbscript|data\\s*:\\s*(?:text\\/html|image\\/svg\\+xml))[^']*'|[\\s\\x00-\\x20]*(?:javascript|vbscript|data\\s*:\\s*(?:text\\/html|image\\/svg\\+xml))[^\\s>\\/]*)/gi;t.createPolicy('default',{createHTML:function(v){var s=String(v);if(s==='<script><'+'/script>')return s;return s.replace(d,'').replace(u,'').replace(g,function(m){return m.replace(h,'').replace(p,'$1\"\"');});},createScriptURL:function(v){var r=String(v).trim();if(!r)throw new TypeError('Blocked empty ScriptURL');var o=new URL(r,window.location.origin);if(o.origin===window.location.origin&&(o.protocol==='https:'||o.protocol==='http:'||o.protocol==='blob:'))return o.href;if(o.origin==='https://static.cloudflareinsights.com'&&o.pathname.indexOf('/beacon.min.js')===0)return o.href;throw new TypeError('Blocked untrusted ScriptURL');},createScript:function(v){var s=String(v),c=s.trim();if(!c)return '';try{JSON.parse(c);return s;}catch(e){}throw new TypeError('Blocked untrusted Script');}});}}catch(e){}var s=document.currentScript;if(s&&s.parentNode)s.parentNode.removeChild(s);})();";

export interface ICspRuntimeOrigins {
  apiUrl?: string;
  appUrl?: string;
  ssoAccountUrl?: string;
  livekitUrl?: string;
}

export interface IBuildDocumentCspOptions {
  nonce: string;
  isHttps: boolean;
  runtimeOrigins?: ICspRuntimeOrigins;
}

export function generateCspNonce(): string {
  return randomBytes(16).toString('base64');
}

export function isHttpsRequest(request: Request, url: URL): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    const firstProto = forwardedProto.split(',')[0].trim().toLowerCase();
    if (firstProto === 'https') {
      return true;
    }
    if (firstProto === 'http') {
      return false;
    }
  }
  return url.protocol === 'https:';
}

export function readCspRuntimeOrigins(): ICspRuntimeOrigins {
  const config = getServerRuntimeConfig();
  return {
    apiUrl: config.apiUrl,
    appUrl: config.appUrl,
    ssoAccountUrl: config.ssoAccountUrl,
    livekitUrl: readServerRuntimeEnv('LIVEKIT_URL'),
  };
}

function parseHttpOrigin(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
    if (parsed.protocol === 'ws:') {
      return `http://${parsed.host}`;
    }
    if (parsed.protocol === 'wss:') {
      return `https://${parsed.host}`;
    }
    return null;
  } catch {
    return null;
  }
}

function toWebSocketOrigin(httpOrigin: string): string | null {
  if (httpOrigin.startsWith('https://')) {
    return `wss://${httpOrigin.slice('https://'.length)}`;
  }
  if (httpOrigin.startsWith('http://')) {
    return `ws://${httpOrigin.slice('http://'.length)}`;
  }
  return null;
}

function dedupeSources(sources: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of sources) {
    if (!item) continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

/**
 * Build an enforcing Content-Security-Policy header for HTML documents.
 *
 * Security properties:
 * - Per-request cryptographic nonce (`'nonce-<24-char-base64>'`) for all SSR
 *   executable inline and module scripts.
 * - `script-src 'nonce-...' 'strict-dynamic' 'unsafe-inline' https:` satisfies
 *   Lighthouse `csp-xss` (`csp_evaluator`) with zero High, Medium, or Syntax
 *   findings and preserves CSP1/CSP2 backward-compatible fallback tokens.
 * - `script-src-elem 'self' 'nonce-...' https://static.cloudflareinsights.com`
 *   and `script-src-attr 'none'` block un-nonced inline scripts, inline event
 *   handlers, `eval()`, and third-party script hosts while allowing Vite ES
 *   module chunks on `'self'` and Cloudflare's edge-injected Web Analytics
 *   beacon without console errors.
 * - `require-trusted-types-for 'script'` + `trusted-types default` mitigates
 *   DOM XSS sinks and passes Lighthouse `trusted-types-xss`.
 * - `frame-ancestors 'none'`, `frame-src 'none'`, `object-src 'none'`, and
 *   `base-uri 'none'` lock down framing, plugins, and `<base>` hijacking.
 */
export function buildDocumentCsp(options: IBuildDocumentCspOptions): string {
  const runtime = options.runtimeOrigins ?? readCspRuntimeOrigins();
  const apiOrigin = parseHttpOrigin(runtime.apiUrl);
  const apiWsOrigin = apiOrigin ? toWebSocketOrigin(apiOrigin) : null;
  const appOrigin = parseHttpOrigin(runtime.appUrl);
  const ssoOrigin = parseHttpOrigin(runtime.ssoAccountUrl);
  const livekitOrigin = parseHttpOrigin(runtime.livekitUrl);
  const livekitWsOrigin = livekitOrigin
    ? toWebSocketOrigin(livekitOrigin)
    : null;

  const isApiHttp = Boolean(apiOrigin && apiOrigin.startsWith('http://'));
  const isLivekitHttp = Boolean(
    livekitOrigin && livekitOrigin.startsWith('http://'),
  );

  const formActionSources = dedupeSources([
    "'self'",
    PRODUCTION_APP_ORIGIN,
    PRODUCTION_API_ORIGIN,
    PRODUCTION_SSO_ORIGIN,
    appOrigin,
    apiOrigin,
    ssoOrigin,
  ]);

  const imgSources = dedupeSources([
    "'self'",
    'data:',
    'blob:',
    'https:',
    isApiHttp ? apiOrigin : null,
  ]);

  const mediaSources = dedupeSources([
    "'self'",
    'blob:',
    'data:',
    PRODUCTION_API_ORIGIN,
    PRODUCTION_S3_ORIGIN,
    PRODUCTION_STREAM_ORIGIN,
    apiOrigin,
    livekitOrigin,
    isLivekitHttp ? livekitOrigin : null,
  ]);

  const connectSources = dedupeSources([
    "'self'",
    'blob:',
    PRODUCTION_APP_ORIGIN,
    PRODUCTION_API_ORIGIN,
    PRODUCTION_API_WS_ORIGIN,
    PRODUCTION_S3_ORIGIN,
    PRODUCTION_STREAM_ORIGIN,
    PRODUCTION_STREAM_WS_ORIGIN,
    PRODUCTION_SSO_ORIGIN,
    CLOUDFLARE_SCRIPT_ORIGIN,
    CLOUDFLARE_CONNECT_ORIGIN,
    appOrigin,
    apiOrigin,
    apiWsOrigin,
    ssoOrigin,
    livekitOrigin,
    livekitWsOrigin,
  ]);

  const nonceToken = `'nonce-${options.nonce}'`;
  const directives = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    `form-action ${formActionSources.join(' ')}`,
    `script-src ${nonceToken} 'strict-dynamic' 'unsafe-inline' https:`,
    `script-src-elem 'self' ${nonceToken} ${CLOUDFLARE_SCRIPT_ORIGIN}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(' ')}`,
    "font-src 'self' data:",
    `media-src ${mediaSources.join(' ')}`,
    `connect-src ${connectSources.join(' ')}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "require-trusted-types-for 'script'",
    'trusted-types default',
  ];

  if (options.isHttps) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

function isTagNameBoundary(ch: string | undefined): boolean {
  return (
    ch === '>' ||
    ch === '/' ||
    ch === ' ' ||
    ch === '\t' ||
    ch === '\n' ||
    ch === '\r' ||
    ch === '\f'
  );
}

function findUnquotedTagEnd(text: string, startIndex: number): number {
  let quote: '"' | "'" | null = null;
  for (let i = startIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

interface IParsedAttr {
  nameLower: string;
  value: string;
  start: number;
  end: number;
}

function parseTagAttributes(openTag: string): IParsedAttr[] {
  const attrs: IParsedAttr[] = [];
  let i = 1;
  // Skip tag name
  while (i < openTag.length && !isTagNameBoundary(openTag[i])) {
    i += 1;
  }

  while (i < openTag.length) {
    while (
      i < openTag.length &&
      (openTag[i] === ' ' ||
        openTag[i] === '\t' ||
        openTag[i] === '\n' ||
        openTag[i] === '\r' ||
        openTag[i] === '\f')
    ) {
      i += 1;
    }
    if (i >= openTag.length || openTag[i] === '>' || openTag[i] === '/') {
      break;
    }

    const attrStart = i;
    while (
      i < openTag.length &&
      openTag[i] !== '=' &&
      !isTagNameBoundary(openTag[i])
    ) {
      i += 1;
    }
    const nameLower = openTag.slice(attrStart, i).toLowerCase();

    while (
      i < openTag.length &&
      (openTag[i] === ' ' ||
        openTag[i] === '\t' ||
        openTag[i] === '\n' ||
        openTag[i] === '\r' ||
        openTag[i] === '\f')
    ) {
      i += 1;
    }

    let value = '';
    if (i < openTag.length && openTag[i] === '=') {
      i += 1;
      while (
        i < openTag.length &&
        (openTag[i] === ' ' ||
          openTag[i] === '\t' ||
          openTag[i] === '\n' ||
          openTag[i] === '\r' ||
          openTag[i] === '\f')
      ) {
        i += 1;
      }
      if (i < openTag.length && (openTag[i] === '"' || openTag[i] === "'")) {
        const quote = openTag[i];
        i += 1;
        const valStart = i;
        while (i < openTag.length && openTag[i] !== quote) {
          i += 1;
        }
        value = openTag.slice(valStart, i);
        if (i < openTag.length && openTag[i] === quote) {
          i += 1;
        }
      } else {
        const valStart = i;
        while (
          i < openTag.length &&
          openTag[i] !== '>' &&
          openTag[i] !== ' ' &&
          openTag[i] !== '\t' &&
          openTag[i] !== '\n' &&
          openTag[i] !== '\r' &&
          openTag[i] !== '\f'
        ) {
          i += 1;
        }
        value = openTag.slice(valStart, i);
      }
    }

    attrs.push({
      nameLower,
      value,
      start: attrStart,
      end: i,
    });
  }

  return attrs;
}

function rewriteScriptOpenTag(
  openTag: string,
  nonce: string,
): { tag: string; isExecutable: boolean } {
  const attrs = parseTagAttributes(openTag);
  const typeAttr = attrs.find((a) => a.nameLower === 'type');
  if (typeAttr) {
    const normalizedType = typeAttr.value.trim().toLowerCase().split(';')[0];
    if (NON_EXECUTABLE_SCRIPT_TYPES.has(normalizedType)) {
      return { tag: openTag, isExecutable: false };
    }
  }

  const nonceAttr = attrs.find((a) => a.nameLower === 'nonce');
  if (nonceAttr) {
    const replaced = `${openTag.slice(0, nonceAttr.start)}nonce="${nonce}"${openTag.slice(nonceAttr.end)}`;
    return { tag: replaced, isExecutable: true };
  }

  // Insert right after `<script` so attribute ordering stays clean
  const insertPos = '<script'.length;
  return {
    tag: `${openTag.slice(0, insertPos)} nonce="${nonce}"${openTag.slice(insertPos)}`,
    isExecutable: true,
  };
}

function findRawCloseStart(
  text: string,
  tagName: string,
  fromIndex: number,
): number {
  const target = `</${tagName}`;
  const lower = text.toLowerCase();
  let searchFrom = fromIndex;
  while (searchFrom < lower.length) {
    const idx = lower.indexOf(target, searchFrom);
    if (idx === -1) {
      return -1;
    }
    const boundaryIdx = idx + target.length;
    if (boundaryIdx >= text.length) {
      // Need more bytes to verify boundary
      return -2;
    }
    if (isTagNameBoundary(text[boundaryIdx])) {
      return idx;
    }
    searchFrom = idx + 2;
  }
  return -1;
}

type RewriterState = 'DATA' | 'TAG_OPEN' | 'COMMENT' | 'RAW_ELEMENT';

/**
 * Chunk-boundary-safe streaming HTML rewriter that:
 * 1. Injects the self-removing Trusted Types default policy bootstrap `<script>`
 *    immediately before the first executable `<script>` tag.
 * 2. Stamps per-request `nonce="..."` on every executable `<script>` opening tag
 *    (skipping non-executable data blocks such as `type="application/ld+json"`).
 * 3. Respects HTML5 raw-text elements (`<script>`, `<style>`, `<textarea>`,
 *    `<title>`, `<xmp>`) and HTML comments so `<script>` substrings inside
 *    serialized SSR loader payloads or code examples are never modified.
 */
export class HtmlNonceRewriter {
  private readonly nonce: string;
  private readonly bootstrapTag: string;
  private state: RewriterState = 'DATA';
  private rawTagName = '';
  private buffer = '';
  private bootstrapInjected = false;

  constructor(nonce: string) {
    this.nonce = nonce;
    this.bootstrapTag = `<script nonce="${nonce}">${TRUSTED_TYPES_BOOTSTRAP_JS}</script>`;
  }

  push(chunk: string): string {
    if (!chunk) {
      return '';
    }
    this.buffer += chunk;
    return this.drain(false);
  }

  flush(): string {
    return this.drain(true);
  }

  private drain(isFinal: boolean): string {
    let out = '';

    while (this.buffer.length > 0) {
      if (this.state === 'DATA') {
        const ltIdx = this.buffer.indexOf('<');
        if (ltIdx === -1) {
          out += this.buffer;
          this.buffer = '';
          break;
        }
        if (ltIdx > 0) {
          out += this.buffer.slice(0, ltIdx);
          this.buffer = this.buffer.slice(ltIdx);
        }
        this.state = 'TAG_OPEN';
        continue;
      }

      if (this.state === 'COMMENT') {
        const closeIdx = this.buffer.indexOf('-->');
        if (closeIdx === -1) {
          if (isFinal) {
            out += this.buffer;
            this.buffer = '';
            break;
          }
          // Retain up to 2 trailing chars so a split `-->` across chunks matches
          if (this.buffer.length > 2) {
            out += this.buffer.slice(0, this.buffer.length - 2);
            this.buffer = this.buffer.slice(this.buffer.length - 2);
          }
          break;
        }
        out += this.buffer.slice(0, closeIdx + 3);
        this.buffer = this.buffer.slice(closeIdx + 3);
        this.state = 'DATA';
        continue;
      }

      if (this.state === 'RAW_ELEMENT') {
        const closePos = findRawCloseStart(this.buffer, this.rawTagName, 0);
        if (closePos === -1) {
          if (isFinal) {
            out += this.buffer;
            this.buffer = '';
            break;
          }
          // Retain enough trailing chars to match a split `</tagName ` boundary
          const keepLen = this.rawTagName.length + 3;
          if (this.buffer.length > keepLen) {
            out += this.buffer.slice(0, this.buffer.length - keepLen);
            this.buffer = this.buffer.slice(this.buffer.length - keepLen);
          }
          break;
        }
        if (closePos === -2) {
          if (isFinal) {
            out += this.buffer;
            this.buffer = '';
          }
          break;
        }
        const closeTagEnd = this.buffer.indexOf('>', closePos);
        if (closeTagEnd === -1) {
          if (isFinal) {
            out += this.buffer;
            this.buffer = '';
          }
          break;
        }
        out += this.buffer.slice(0, closeTagEnd + 1);
        this.buffer = this.buffer.slice(closeTagEnd + 1);
        this.rawTagName = '';
        this.state = 'DATA';
        continue;
      }

      // state === 'TAG_OPEN' (this.buffer starts with '<')
      if (this.buffer.startsWith('<!--')) {
        out += '<!--';
        this.buffer = this.buffer.slice(4);
        this.state = 'COMMENT';
        continue;
      }

      // Need enough chars to rule out `<!--`
      if (this.buffer.length < 4 && '<!--'.startsWith(this.buffer)) {
        if (isFinal) {
          out += this.buffer;
          this.buffer = '';
        }
        break;
      }

      // Non-opening constructs (`</`, `<!`, `<?`, or stray `<` followed by non-letter)
      const second = this.buffer[1];
      if (!second) {
        if (isFinal) {
          out += this.buffer;
          this.buffer = '';
        }
        break;
      }

      if (!/[a-zA-Z]/.test(second)) {
        out += this.buffer[0];
        this.buffer = this.buffer.slice(1);
        this.state = 'DATA';
        continue;
      }

      // Scan tag name
      let nameEnd = 1;
      while (
        nameEnd < this.buffer.length &&
        /[a-zA-Z0-9:-]/.test(this.buffer[nameEnd])
      ) {
        nameEnd += 1;
      }

      if (nameEnd === this.buffer.length) {
        if (isFinal) {
          out += this.buffer;
          this.buffer = '';
        }
        break;
      }

      const tagNameLower = this.buffer.slice(1, nameEnd).toLowerCase();
      const boundaryChar = this.buffer[nameEnd];
      const isSpecialTag =
        (tagNameLower === 'script' || RAW_HTML_ELEMENTS.has(tagNameLower)) &&
        isTagNameBoundary(boundaryChar);

      if (!isSpecialTag) {
        // Emit `<tagName` and return to DATA
        out += this.buffer.slice(0, nameEnd);
        this.buffer = this.buffer.slice(nameEnd);
        this.state = 'DATA';
        continue;
      }

      const tagEnd = findUnquotedTagEnd(this.buffer, nameEnd);
      if (tagEnd === -1) {
        if (isFinal) {
          out += this.buffer;
          this.buffer = '';
        }
        break;
      }

      const openTag = this.buffer.slice(0, tagEnd + 1);
      this.buffer = this.buffer.slice(tagEnd + 1);

      if (tagNameLower === 'script') {
        const { tag, isExecutable } = rewriteScriptOpenTag(openTag, this.nonce);
        if (isExecutable && !this.bootstrapInjected) {
          out += this.bootstrapTag;
          this.bootstrapInjected = true;
        }
        out += tag;
        this.rawTagName = 'script';
        this.state = 'RAW_ELEMENT';
      } else {
        out += openTag;
        this.rawTagName = tagNameLower;
        this.state = 'RAW_ELEMENT';
      }
    }

    return out;
  }
}

export function stampHtmlWithNonce(html: string, nonce: string): string {
  const rewriter = new HtmlNonceRewriter(nonce);
  return rewriter.push(html) + rewriter.flush();
}

const NONCE_SLOT_SENTINEL = '__CNC_NONCE_SLOT_00001__';
const NONCE_BYTE_LENGTH = 24;
const sharedUtf8Encoder = new TextEncoder();
const SENTINEL_BYTES = sharedUtf8Encoder.encode(NONCE_SLOT_SENTINEL);

export interface ICompiledNonceHtml {
  templateBytes: Uint8Array;
  slotOffsets: number[];
  byteLength: number;
}

/**
 * Pre-compile an SSR HTML document ONCE into UTF-8 bytes plus exact byte
 * offsets of every 24-byte CSP nonce slot so cached HIT responses stamp a
 * fresh per-request nonce in O(slots) memcpy without re-parsing HTML.
 */
export function compileHtmlNonceTemplate(html: string): ICompiledNonceHtml {
  const marked = stampHtmlWithNonce(html, NONCE_SLOT_SENTINEL);
  const templateBytes = sharedUtf8Encoder.encode(marked);
  const slotOffsets: number[] = [];
  const limit = templateBytes.byteLength - NONCE_BYTE_LENGTH;
  const firstByte = SENTINEL_BYTES[0];

  outer: for (let i = 0; i <= limit; i += 1) {
    if (templateBytes[i] !== firstByte) continue;
    for (let j = 1; j < NONCE_BYTE_LENGTH; j += 1) {
      if (templateBytes[i + j] !== SENTINEL_BYTES[j]) continue outer;
    }
    slotOffsets.push(i);
    i += NONCE_BYTE_LENGTH - 1;
  }

  return {
    templateBytes,
    slotOffsets,
    byteLength: templateBytes.byteLength,
  };
}

/**
 * Stamp a fresh 24-character ASCII cryptographic nonce directly into a cloned
 * pre-encoded HTML byte buffer in O(slots).
 */
export function stampCompiledHtmlToBytes(
  compiled: ICompiledNonceHtml,
  nonce: string,
): Uint8Array {
  if (nonce.length !== NONCE_BYTE_LENGTH) {
    throw new Error('Expected 24-char base64 CSP nonce');
  }
  const out = compiled.templateBytes.slice();
  const offsets = compiled.slotOffsets;
  for (let s = 0; s < offsets.length; s += 1) {
    const base = offsets[s];
    for (let i = 0; i < NONCE_BYTE_LENGTH; i += 1) {
      out[base + i] = nonce.charCodeAt(i);
    }
  }
  return out;
}

export function createHtmlNonceTransformStream(
  nonce: string,
): TransformStream<Uint8Array, Uint8Array> {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const encoder = new TextEncoder();
  const rewriter = new HtmlNonceRewriter(nonce);

  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      const text = decoder.decode(chunk, { stream: true });
      const rewritten = rewriter.push(text);
      if (rewritten) {
        controller.enqueue(encoder.encode(rewritten));
      }
    },
    flush(controller) {
      const tailText = decoder.decode();
      const rewritten = rewriter.push(tailText) + rewriter.flush();
      if (rewritten) {
        controller.enqueue(encoder.encode(rewritten));
      }
    },
  });
}
