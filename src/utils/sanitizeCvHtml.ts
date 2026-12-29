export { resolveMediaUrl, safeHref } from '@/utils/media-url';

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
