import { isValidUuid } from '@/utils/auth';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

const SAFE_RASTER_DATA_IMAGE_RE =
  /^data:image\/(png|jpeg|jpg|gif|webp|avif|bmp);base64,[a-z0-9+/=\s]+$/i;

/**
 * Resolve a post cover image URL safely for `<img src>`:
 * - Allows `http(s)://` and safe root-relative paths (prefixing `/images/...` with runtime API URL)
 * - Allows safe raster `data:image/...;base64,...` URIs (aligned with backend `validate_post_image`)
 * - Rejects `javascript:`, `vbscript:`, `data:text/html`, and `data:image/svg+xml`.
 */
export function resolvePostCoverUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const resolved = resolveMediaUrl(trimmed);
  if (resolved) return resolved;
  if (SAFE_RASTER_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export interface IPostViewerIdentity {
  isAuthenticated: boolean;
  userId?: string | null;
  username?: string | null;
}

export interface IPostOwnershipCandidate {
  id?: number | string | null;
  _id?: string | null;
  post_id?: string | null;
  slug?: string | null;
  user_id?: string | null;
  authorProfile?: {
    id?: string | null;
    username?: string | null;
  } | null;
  isOwner?: boolean;
  canEdit?: boolean;
}

export interface IDecodedJwtUser {
  id?: string;
  username?: string;
  email?: string;
}

function normalizeUuid(value: unknown): string | null {
  if (!isValidUuid(value)) {
    return null;
  }
  return value.trim().toLowerCase();
}

function decodeBase64UrlUtf8(input: string): string | null {
  if (!input || typeof atob !== 'function') {
    return null;
  }
  try {
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLength);
    const binary = atob(padded);
    if (typeof TextDecoder !== 'undefined') {
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return binary;
  } catch {
    return null;
  }
}

/**
 * Best-effort client-only JWT payload extractor for UI display (never used for authorization,
 * which is strictly enforced by the backend).
 */
export function decodeJwtUser(
  token: string | null | undefined,
): IDecodedJwtUser | null {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.trim().split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  const decoded = decodeBase64UrlUtf8(parts[1]);
  if (!decoded) {
    return null;
  }

  try {
    const payload = JSON.parse(decoded) as {
      user?: { id?: unknown; username?: unknown; email?: unknown };
      id?: unknown;
      username?: unknown;
      email?: unknown;
    };
    const userObj = payload?.user ?? payload;
    if (!userObj || typeof userObj !== 'object') {
      return null;
    }
    const id =
      typeof userObj.id === 'string' && isValidUuid(userObj.id)
        ? userObj.id.trim()
        : undefined;
    const username =
      typeof userObj.username === 'string' && userObj.username.trim()
        ? userObj.username.trim()
        : undefined;
    const email =
      typeof userObj.email === 'string' && userObj.email.trim()
        ? userObj.email.trim()
        : undefined;

    if (!id && !username && !email) {
      return null;
    }

    return { id, username, email };
  } catch {
    return null;
  }
}

/**
 * Determine whether the signed-in viewer can edit a post.
 *
 * Note: SSR responses (`getHomeDataFn`, `getBlogDetailDataFn`) are fetched without auth headers,
 * so `post.canEdit` / `post.isOwner` are `false` on SSR. We treat `true` as an explicit backend
 * grant (when authenticated) and otherwise compare the viewer's UUID against `post.user_id` or
 * `post.authorProfile.id`. Posts with NULL `user_id` return `false` unless explicitly granted.
 */
export function canEditPost(
  post: IPostOwnershipCandidate | null | undefined,
  viewer: IPostViewerIdentity,
): boolean {
  if (!post || !viewer.isAuthenticated) {
    return false;
  }

  const postOwnerId =
    normalizeUuid(post.user_id) || normalizeUuid(post.authorProfile?.id);
  const viewerUserId = normalizeUuid(viewer.userId);

  // Strict UUID comparison first so a stale cached `canEdit`/`isOwner` flag
  // can never override a mismatched active viewer UUID.
  if (postOwnerId && viewerUserId) {
    return postOwnerId === viewerUserId;
  }

  if (post.canEdit === true || post.isOwner === true) {
    return true;
  }

  if (!postOwnerId) {
    return false;
  }

  const postUsername = (post.authorProfile?.username || '')
    .trim()
    .toLowerCase();
  const viewerUsername = (viewer.username || '').trim().toLowerCase();
  if (postUsername && viewerUsername) {
    return postUsername === viewerUsername;
  }

  return false;
}

/**
 * Return the canonical route param (`slug`, falling back to UUID `id`/`_id`/`post_id`)
 * for linking to `/blogs/$blogId/edit` or submitting updates to `PUT /api/posts/{id_or_slug}`.
 */
export function getPostEditRef(
  post: IPostOwnershipCandidate | null | undefined,
): string {
  if (!post) return '';
  const candidates = [post.slug, post.id, post._id, post.post_id];
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null) {
      const trimmed = String(candidate).trim();
      if (trimmed) return trimmed;
    }
  }
  return '';
}

export const POST_UPDATED_FLASH_KEY = 'cnc_post_updated_ref';
export const POST_DELETED_FLASH_KEY = 'cnc_blog_post_deleted_flash';
