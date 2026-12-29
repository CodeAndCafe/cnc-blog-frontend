import type { TFunction } from '@/lib/i18n/engine';

export interface PostCommentsSectionProps {
  postId: string;
  postSlug: string;
  postAuthorId?: string;
}

export interface IReplyTarget {
  rootCommentId: string;
  replyToCommentId: string;
  targetUser: {
    id: string;
    username: string;
    fullName: string;
  };
}

export interface ICurrentCommentAuthor {
  username: string;
  fullName: string;
  avatarUrl: string;
}

export type SortMode = 'newest' | 'oldest';
export type SseStatus = 'connecting' | 'connected' | 'disconnected';
export type CommentTranslateFn = TFunction;

export const MAX_COMMENT_LENGTH = 2000;
