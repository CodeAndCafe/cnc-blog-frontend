/**
 * Bounded SSR-only in-memory map storing pre-enhanced article HTML bodies
 * during a single SSR render pass so TanStack Start does not duplicate
 * 30-100 KB of article HTML inside both the `<article>` DOM and `$_TSR`.
 */
const MAX_SSR_BODY_ENTRIES = 64;
const ssrPostBodyMap = new Map<string, string>();

export function setSsrPostBodyHtml(key: string, html: string): void {
  if (typeof window !== 'undefined' || !key) return;
  if (ssrPostBodyMap.has(key)) {
    ssrPostBodyMap.delete(key);
  } else if (ssrPostBodyMap.size >= MAX_SSR_BODY_ENTRIES) {
    const oldest = ssrPostBodyMap.keys().next().value;
    if (oldest !== undefined) {
      ssrPostBodyMap.delete(oldest);
    }
  }
  ssrPostBodyMap.set(key, html);
}

export function getSsrPostBodyHtml(key: string): string | undefined {
  if (typeof window !== 'undefined' || !key) return undefined;
  return ssrPostBodyMap.get(key);
}
