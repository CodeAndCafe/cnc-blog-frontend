/**
 * Bounded SSR-only in-memory map storing pre-enhanced article HTML bodies
 * during a single SSR render pass so TanStack Start does not duplicate
 * 30-100 KB of article HTML inside both the `<article>` DOM and `$_TSR`.
 */
const MAX_SSR_BODY_ENTRIES = 64;
const SSR_POST_BODY_MAP_KEY = Symbol.for('cnc.ssr.post.body.map.v1');

function getSsrPostBodyMap(): Map<string, string> {
  const globalObj = globalThis as Record<
    symbol,
    Map<string, string> | undefined
  >;
  if (!globalObj[SSR_POST_BODY_MAP_KEY]) {
    globalObj[SSR_POST_BODY_MAP_KEY] = new Map<string, string>();
  }
  return globalObj[SSR_POST_BODY_MAP_KEY];
}

function normalizeBodyRef(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    return decodeURIComponent(trimmed).trim().toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

export function setSsrPostBodyHtml(key: string, html: string): void {
  if (typeof window !== 'undefined' || !key) return;
  const ssrPostBodyMap = getSsrPostBodyMap();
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
  return getSsrPostBodyMap().get(key);
}

/**
 * Evict pre-enhanced SSR post body entries for the specified slug/ID refs
 * (or clear all entries when no refs are provided).
 */
export function invalidateSsrPostBodyHtml(
  refs?: ReadonlyArray<string | null | undefined>,
): number {
  if (typeof window !== 'undefined') return 0;
  const ssrPostBodyMap = getSsrPostBodyMap();
  if (!refs || refs.length === 0) {
    const cleared = ssrPostBodyMap.size;
    ssrPostBodyMap.clear();
    return cleared;
  }

  const targets = new Set<string>();
  for (const raw of refs) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    targets.add(trimmed.toLowerCase());
    const decoded = normalizeBodyRef(trimmed);
    if (decoded) targets.add(decoded);
  }
  if (targets.size === 0) {
    return 0;
  }

  let removed = 0;
  ssrPostBodyMap.forEach((_value, entryKey) => {
    const sepIdx = entryKey.lastIndexOf(':');
    const slugPart = sepIdx >= 0 ? entryKey.slice(0, sepIdx) : entryKey;
    const rawLower = slugPart.trim().toLowerCase();
    const decodedLower = normalizeBodyRef(slugPart);
    if (targets.has(rawLower) || targets.has(decodedLower)) {
      ssrPostBodyMap.delete(entryKey);
      removed += 1;
    }
  });
  return removed;
}
