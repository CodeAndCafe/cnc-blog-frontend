/**
 * Enhance Quill-authored blog post HTML for safe, responsive rendering:
 * - Demotes embedded `<h1>` tags to `<h2>` so the page has a single semantic `<h1>`.
 * - Wraps bare `<table>` elements in `.post-table-wrap` for horizontal scrolling.
 * - Ensures inline `<img>` elements carry `loading="lazy"` and `decoding="async"`.
 */
export function enhancePostHtml(html?: string | null): string {
  if (!html) return '';
  const demoted = html
    .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
    .replace(/<\/h1>/gi, '</h2>');
  const wrappedTables = demoted.replace(
    /(<div\s+class=["'][^"']*\bpost-table-wrap\b[^"']*["'][^>]*>[\s\S]*?<\/div>)|(<table\b[^>]*>[\s\S]*?<\/table>)/gi,
    (
      match,
      alreadyWrapped: string | undefined,
      tableHtml: string | undefined,
    ) => {
      if (alreadyWrapped) return alreadyWrapped;
      return `<div class="post-table-wrap">${tableHtml ?? match}</div>`;
    },
  );
  return wrappedTables.replace(
    /<img\b([^>]*)>/gi,
    (fullMatch, attrs: string) => {
      const hasLoading = /\bloading\s*=/i.test(attrs);
      const hasDecoding = /\bdecoding\s*=/i.test(attrs);
      if (hasLoading && hasDecoding) {
        return fullMatch;
      }
      const trimmed = attrs.trimEnd();
      const selfClosing = trimmed.endsWith('/');
      const body = selfClosing ? trimmed.slice(0, -1).trimEnd() : trimmed;
      const additions = [
        hasLoading ? '' : 'loading="lazy"',
        hasDecoding ? '' : 'decoding="async"',
      ]
        .filter(Boolean)
        .join(' ');
      return `<img${body ? ` ${body.trimStart()}` : ''} ${additions}${selfClosing ? ' />' : '>'}`;
    },
  );
}
