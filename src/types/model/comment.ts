export interface ICommentAuthor {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string;
}

export interface IReplyToUser {
  id: string;
  username: string;
  fullName: string;
}

export interface ICommentItem {
  id: string;
  postId: string;
  postSlug: string;
  parentId: string | null;
  replyToCommentId: string | null;
  replyToUser: IReplyToUser | null;
  author: ICommentAuthor;
  content: string;
  mentionedUsernames: string[];
  likeCount: number;
  hasLiked: boolean;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
  replies: ICommentItem[];
}

export interface ICommentListResponse {
  postId: string;
  postSlug: string;
  totalCount: number;
  comments: ICommentItem[];
}

export interface ICreateCommentPayload {
  content: string;
  parentId?: string | null;
  replyToCommentId?: string | null;
}

export interface IUpdateCommentPayload {
  content: string;
}

export interface ICommentMutationResponse {
  message: string;
  comment: ICommentItem;
}

export interface IDeleteCommentResponse {
  message: string;
  deletedIds: string[];
}

export interface ICommentLikeResponse {
  commentId: string;
  likeCount: number;
  hasLiked: boolean;
}

export type CommentStreamEventKind =
  | 'comment_created'
  | 'comment_updated'
  | 'comment_deleted'
  | 'comment_liked';

export interface ICommentStreamConnectedEvent {
  postId: string;
  postSlug: string;
}

export interface ICommentStreamEvent {
  kind: CommentStreamEventKind;
  postId: string;
  postSlug: string;
  commentId: string;
  parentId: string | null;
  comment?: ICommentItem;
  deletedIds?: string[];
  likeCount?: number;
  actorUserId: string;
}
