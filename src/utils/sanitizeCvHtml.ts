import { getRuntimeApiUrl } from '@/lib/runtime-config';

function compactForProtocolCheck(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f) {
      out += value[i];
    }
  }
  return out.toLowerCase();
}

/**
 * Validate a user-supplied URL for anchor href / media src.
 * Permits http(s), mailto, tel, and root-relative paths.
 */
export function safeHref(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const compact = compactForProtocolCheck(trimmed);
  if (
    compact.startsWith('javascript:') ||
    compact.startsWith('vbscript:') ||
    compact.startsWith('data:text/html')
  ) {
    return '';
  }

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  return `https://${trimmed}`;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Resolve image URLs, converting backend-relative `/images/...` paths to full backend URLs,
 * while enforcing a strict safe-scheme allowlist (`https://`, `http://`, or single leading `/`).
 */
export function resolveMediaUrl(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Reject ASCII control characters anywhere in the URL
  if (hasControlChars(trimmed)) {
    return '';
  }

  // Allow single leading `/` paths, rejecting protocol-relative `//` and `/\`
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return '';
    }
    if (trimmed.startsWith('/images/')) {
      const apiBase = getRuntimeApiUrl();
      return apiBase ? `${apiBase}${trimmed}` : trimmed;
    }
    return trimmed;
  }

  // Allowlist only explicit http:// and https:// URLs
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return trimmed;
      }
    } catch {
      return '';
    }
  }

  return '';
}

/**
 * Client-safe HTML sanitizer for free-form ReactQuill CV blocks.
 * Strips dangerous tags (`script`, `iframe`, `object`, `embed`, `form`, `style`),
 * inline `on*` event handler attributes, and dangerous URL protocols.
 */
export function sanitizeCvHtml(html?: string | null): string {
  if (!html) return '';

  // Remove dangerous block tags
  let cleaned = html
    .replace(
      /<(script|iframe|object|embed|style|form)[^>]*>[\s\S]*?<\/\1>/gi,
      '',
    )
    .replace(
      /<(script|iframe|object|embed|style|form|meta|link)[^>]*\/?>/gi,
      '',
    );

  // Strip inline event handler attributes (onclick, onerror, onload, etc.)
  cleaned = cleaned
    .replace(/\s+on[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*[^\s>]+/gi, '');

  // Neutralize javascript:/vbscript:/data:text/html inside href or src attributes
  cleaned = cleaned.replace(
    /(href|src)\s*=\s*(["'])\s*(javascript:|vbscript:|data:text\/html)[^"']*\2/gi,
    '$1="#"',
  );

  return cleaned;
}
