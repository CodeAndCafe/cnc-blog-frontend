import dayjs from 'dayjs';

/**
 * Format an ISO timestamp into concise Facebook-style Vietnamese relative time.
 */
export function formatRelativeTimeVi(isoString: string, nowMs = Date.now()): string {
  if (!isoString) return '';
  const parsed = dayjs(isoString);
  if (!parsed.isValid()) return '';

  const diffSeconds = Math.floor((nowMs - parsed.valueOf()) / 1000);
  if (diffSeconds < 45) return 'Vừa xong';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} phút`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} ngày`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks} tuần`;

  if (parsed.year() === dayjs(nowMs).year()) {
    return parsed.format('D [thg] M');
  }

  return parsed.format('DD/MM/YYYY');
}

export function formatFullTimestampVi(isoString: string): string {
  if (!isoString) return '';
  const parsed = dayjs(isoString);
  if (!parsed.isValid()) return '';
  return parsed.format('HH:mm, DD/MM/YYYY');
}

/**
 * Extract up to 2 uppercase initials from a full name or username.
 */
export function getAvatarInitials(name?: string | null): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';

  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export const FOCUS_COMMENT_EVENT = 'cnc-focus-comment';

export function dispatchFocusCommentEvent(commentId: string): void {
  if (typeof window === 'undefined' || !commentId) return;
  window.dispatchEvent(
    new CustomEvent<{ commentId: string }>(FOCUS_COMMENT_EVENT, {
      detail: { commentId },
    }),
  );
}
