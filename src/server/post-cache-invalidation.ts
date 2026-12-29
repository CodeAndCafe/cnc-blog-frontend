import {
  collectCachedPostSlugsForRefs,
  invalidateServerPostFetchCache,
  verifyServerAuthSessionToken,
} from '@/lib/seo/server-fetch';
import { invalidateSsrPostBodyHtml } from '@/lib/ssr-post-body';

import {
  type SsrPageLruCache,
  getSharedSsrPageCache,
  invalidateSsrPostCache,
} from '@/server/ssr-page-cache';
import { decodeJwtUser } from '@/utils/post-ownership';

const MAX_INVALIDATION_REFS = 12;
const MAX_INVALIDATION_REF_LEN = 256;

export interface IInvalidatePostCachesInput {
  oldSlug?: string;
  newSlug?: string;
  postId?: string;
  slugs?: string[];
}

export interface IInvalidatePostCachesResult {
  ok: boolean;
  authorized: boolean;
  invalidatedSsr: number;
  invalidatedFetch: number;
  invalidatedBodies: number;
}

export function sanitizePostCacheInvalidationRefs(
  input?: IInvalidatePostCachesInput | null,
): string[] {
  if (!input || typeof input !== 'object') {
    return [];
  }

  const rawList: unknown[] = [
    input.oldSlug,
    input.newSlug,
    input.postId,
    ...(Array.isArray(input.slugs) ? input.slugs : []),
  ];

  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > MAX_INVALIDATION_REF_LEN) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (cleaned.length >= MAX_INVALIDATION_REFS) {
      break;
    }
  }
  return cleaned;
}

export interface IExecutePostCacheInvalidationOptions {
  token: string | null | undefined;
  refs: readonly string[];
  verifyToken?: (token: string) => Promise<boolean>;
  ssrCache?: SsrPageLruCache;
}

/**
 * Verify caller authentication and immediately purge SSR HTML cache, server-fetch
 * LRU cache, and pre-enhanced SSR body cache for the specified post refs.
 * Rejects unauthenticated, malformed, or backend-rejected tokens fail-closed.
 */
export async function executeAuthenticatedPostCacheInvalidation({
  token,
  refs,
  verifyToken = verifyServerAuthSessionToken,
  ssrCache = getSharedSsrPageCache(),
}: IExecutePostCacheInvalidationOptions): Promise<IInvalidatePostCachesResult> {
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken || !decodeJwtUser(cleanToken)) {
    return {
      ok: false,
      authorized: false,
      invalidatedSsr: 0,
      invalidatedFetch: 0,
      invalidatedBodies: 0,
    };
  }

  const validSession = await verifyToken(cleanToken);
  if (!validSession) {
    return {
      ok: false,
      authorized: false,
      invalidatedSsr: 0,
      invalidatedFetch: 0,
      invalidatedBodies: 0,
    };
  }

  const discoveredAliases = collectCachedPostSlugsForRefs(refs);
  const allRefs =
    discoveredAliases.length > 0 ? [...refs, ...discoveredAliases] : refs;

  const invalidatedSsr = invalidateSsrPostCache(allRefs, ssrCache);
  const invalidatedFetch = invalidateServerPostFetchCache(allRefs);
  const invalidatedBodies = invalidateSsrPostBodyHtml(allRefs);

  return {
    ok: true,
    authorized: true,
    invalidatedSsr,
    invalidatedFetch,
    invalidatedBodies,
  };
}
