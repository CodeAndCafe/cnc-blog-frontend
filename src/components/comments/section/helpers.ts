import type { IReplyTarget } from './types';

import type { ICommentItem } from '@/types/model/comment';

export function extractCommentIdFromHash(hash: string): string | null {
  const match = /^#comment-([0-9a-fA-F-]+)$/.exec(hash.trim());
  return match ? match[1] : null;
}

export function isEditedComment(createdAt: string, updatedAt: string): boolean {
  if (!createdAt || !updatedAt || createdAt === updatedAt) return false;
  const createdMs = new Date(createdAt).getTime();
  const updatedMs = new Date(updatedAt).getTime();
  if (Number.isNaN(createdMs) || Number.isNaN(updatedMs)) return false;
  return updatedMs - createdMs > 2000;
}

export function countTreeComments(list: ICommentItem[]): number {
  return list.reduce(
    (sum, item) =>
      sum + 1 + (Array.isArray(item.replies) ? item.replies.length : 0),
    0,
  );
}

export function sortRepliesChronological(
  replies: ICommentItem[],
): ICommentItem[] {
  return [...replies].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return timeA - timeB;
  });
}

export function normalizeIncomingComment(
  item: ICommentItem,
  currentUserId: string | null,
  fromSse: boolean,
): ICommentItem {
  const normalizedReplies = Array.isArray(item.replies)
    ? sortRepliesChronological(
        item.replies.map((reply) =>
          normalizeIncomingComment(reply, currentUserId, fromSse),
        ),
      )
    : [];

  return {
    ...item,
    mentionedUsernames: Array.isArray(item.mentionedUsernames)
      ? item.mentionedUsernames
      : [],
    likeCount: typeof item.likeCount === 'number' ? item.likeCount : 0,
    hasLiked: fromSse ? false : Boolean(item.hasLiked),
    isOwner: fromSse
      ? Boolean(currentUserId && item.author?.id === currentUserId)
      : Boolean(
          item.isOwner || (currentUserId && item.author?.id === currentUserId),
        ),
    replies: normalizedReplies,
  };
}

export function upsertCommentInTree(
  prev: ICommentItem[],
  incoming: ICommentItem,
  fromSse: boolean,
): ICommentItem[] {
  if (!incoming.parentId) {
    const existingIndex = prev.findIndex((item) => item.id === incoming.id);
    if (existingIndex !== -1) {
      return prev.map((item, idx) => {
        if (idx !== existingIndex) return item;
        return {
          ...item,
          ...incoming,
          hasLiked: fromSse ? item.hasLiked : incoming.hasLiked,
          isOwner: fromSse
            ? item.isOwner || incoming.isOwner
            : incoming.isOwner,
          replies:
            item.replies.length > 0 && incoming.replies.length === 0
              ? item.replies
              : incoming.replies.length > 0
                ? incoming.replies
                : item.replies,
        };
      });
    }
    return [incoming, ...prev];
  }

  let matchedParent = false;
  const next = prev.map((root) => {
    if (root.id !== incoming.parentId) return root;
    matchedParent = true;
    const existingReplyIdx = root.replies.findIndex(
      (reply) => reply.id === incoming.id,
    );
    if (existingReplyIdx !== -1) {
      const updatedReplies = root.replies.map((reply, idx) => {
        if (idx !== existingReplyIdx) return reply;
        return {
          ...reply,
          ...incoming,
          hasLiked: fromSse ? reply.hasLiked : incoming.hasLiked,
          isOwner: fromSse
            ? reply.isOwner || incoming.isOwner
            : incoming.isOwner,
          replies: [],
        };
      });
      return { ...root, replies: sortRepliesChronological(updatedReplies) };
    }
    return {
      ...root,
      replies: sortRepliesChronological([
        ...root.replies,
        { ...incoming, replies: [] },
      ]),
    };
  });

  return matchedParent ? next : prev;
}

export function updateCommentInTree(
  prev: ICommentItem[],
  incoming: ICommentItem,
  currentUserId: string | null,
  fromSse: boolean,
): ICommentItem[] {
  return prev.map((root) => {
    if (root.id === incoming.id) {
      return {
        ...root,
        content: incoming.content,
        mentionedUsernames: Array.isArray(incoming.mentionedUsernames)
          ? incoming.mentionedUsernames
          : root.mentionedUsernames,
        updatedAt: incoming.updatedAt,
        likeCount:
          typeof incoming.likeCount === 'number'
            ? incoming.likeCount
            : root.likeCount,
        hasLiked: fromSse ? root.hasLiked : incoming.hasLiked,
        isOwner: fromSse
          ? Boolean(currentUserId && root.author.id === currentUserId)
          : incoming.isOwner,
      };
    }

    if (root.replies.some((reply) => reply.id === incoming.id)) {
      return {
        ...root,
        replies: root.replies.map((reply) =>
          reply.id === incoming.id
            ? {
                ...reply,
                content: incoming.content,
                mentionedUsernames: Array.isArray(incoming.mentionedUsernames)
                  ? incoming.mentionedUsernames
                  : reply.mentionedUsernames,
                updatedAt: incoming.updatedAt,
                likeCount:
                  typeof incoming.likeCount === 'number'
                    ? incoming.likeCount
                    : reply.likeCount,
                hasLiked: fromSse ? reply.hasLiked : incoming.hasLiked,
                isOwner: fromSse
                  ? Boolean(currentUserId && reply.author.id === currentUserId)
                  : incoming.isOwner,
              }
            : reply,
        ),
      };
    }

    return root;
  });
}

export function removeCommentsFromTree(
  prev: ICommentItem[],
  deletedIds: string[],
): ICommentItem[] {
  if (!deletedIds.length) return prev;
  const idSet = new Set(deletedIds);
  return prev
    .filter((root) => !idSet.has(root.id))
    .map((root) => ({
      ...root,
      replies: root.replies.filter((reply) => !idSet.has(reply.id)),
    }));
}

export function updateCommentLikeInTree(
  prev: ICommentItem[],
  commentId: string,
  likeCount: number,
  hasLiked?: boolean,
): ICommentItem[] {
  return prev.map((root) => {
    if (root.id === commentId) {
      return {
        ...root,
        likeCount,
        hasLiked: typeof hasLiked === 'boolean' ? hasLiked : root.hasLiked,
      };
    }
    if (root.replies.some((reply) => reply.id === commentId)) {
      return {
        ...root,
        replies: root.replies.map((reply) =>
          reply.id === commentId
            ? {
                ...reply,
                likeCount,
                hasLiked:
                  typeof hasLiked === 'boolean' ? hasLiked : reply.hasLiked,
              }
            : reply,
        ),
      };
    }
    return root;
  });
}

export function computeNextReplyText(
  prevText: string,
  prevTarget: IReplyTarget | null,
  rootCommentId: string,
  username: string,
): string {
  const mentionPrefix = username ? `@${username} ` : '';
  const isSameThread = prevTarget?.rootCommentId === rootCommentId;
  if (!isSameThread || !prevText.trim()) {
    return mentionPrefix;
  }

  const prevUsername = prevTarget?.targetUser.username || '';
  if (prevUsername) {
    const escapedPrev = prevUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const prevTagRegex = new RegExp(`^@${escapedPrev}\\s*`);
    if (prevTagRegex.test(prevText)) {
      return prevText.replace(prevTagRegex, mentionPrefix);
    }
  }

  if (mentionPrefix && !prevText.startsWith(mentionPrefix)) {
    return `${mentionPrefix}${prevText}`;
  }
  return prevText;
}
