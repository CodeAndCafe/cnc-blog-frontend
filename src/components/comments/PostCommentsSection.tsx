'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import { MessageCircle } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';

import { Skeleton } from '@/components/ui/skeleton';

import { useSelector } from '@/store/auth.store';

import {
  createPostCommentRequest,
  deleteCommentRequest,
  toggleCommentLikeRequest,
  updateCommentRequest,
} from '@/requests/comments';
import { isApiError } from '@/utils/error';

import {
  MainCommentComposer,
  ReplyCommentComposer,
} from './section/CommentComposer';
import { CommentNode } from './section/CommentNode';
import { CommentSectionHeader } from './section/CommentSectionHeader';
import DeleteCommentDialog from './section/DeleteCommentDialog';
import {
  computeNextReplyText,
  countTreeComments,
  normalizeIncomingComment,
  removeCommentsFromTree,
  sortRepliesChronological,
  updateCommentInTree,
  updateCommentLikeInTree,
  upsertCommentInTree,
} from './section/helpers';
import type {
  IReplyTarget,
  PostCommentsSectionProps,
  SortMode,
} from './section/types';
import { usePostCommentsRealtime } from './section/usePostCommentsRealtime';

import type { ICommentItem } from '@/types/model/comment';
import type { IUserState } from '@/types/store';

export type { PostCommentsSectionProps } from './section/types';

export default function PostCommentsSection({
  postId,
  postSlug,
  postAuthorId,
}: PostCommentsSectionProps) {
  const { t, i18n } = useTranslation();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const reduxUser = useSelector((state: IUserState) => state.user);
  const [cookies] = useCookies([
    'userId',
    'username',
    'accessToken',
    'ssoToken',
    'isLoggedIn',
  ]);

  const [mounted, setMounted] = useState(false);
  const [comments, setComments] = useState<ICommentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  // Main composer state
  const [newCommentText, setNewCommentText] = useState('');
  const [isSubmittingMain, setIsSubmittingMain] = useState(false);

  // Reply composer state
  const [replyTarget, setReplyTarget] = useState<IReplyTarget | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyFocusNonce, setReplyFocusNonce] = useState(0);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Inline edit state
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Action busy states
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteComment, setPendingDeleteComment] =
    useState<ICommentItem | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isAuthenticated =
    mounted &&
    Boolean(cookies.isLoggedIn || cookies.accessToken || cookies.ssoToken);

  const currentUserId: string | null = useMemo(() => {
    if (!mounted) return null;
    const raw = cookies.userId || reduxUser.userId;
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  }, [mounted, cookies.userId, reduxUser.userId]);

  const currentUsername: string = useMemo(() => {
    if (!mounted) return '';
    const raw = cookies.username || reduxUser.username;
    return typeof raw === 'string' ? raw.trim() : '';
  }, [mounted, cookies.username, reduxUser.username]);

  const currentUserIdRef = useRef<string | null>(currentUserId);
  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  const postRef = (postId || postSlug || '').trim();
  const redirectTarget =
    pathname || `/blogs/${encodeURIComponent(postSlug || postId)}`;

  const { sseStatus, nowMs, highlightedCommentId } = usePostCommentsRealtime({
    postRef,
    currentUserIdRef,
    tRef,
    comments,
    isLoading,
    setComments,
    setIsLoading,
    setErrorMessage,
    setReplyTarget,
    setEditingCommentId,
  });

  const totalCount = useMemo(() => countTreeComments(comments), [comments]);

  const displayedComments = useMemo(() => {
    const sortedRoots = [...comments].sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return sortMode === 'newest' ? timeB - timeA : timeA - timeB;
    });
    return sortedRoots.map((root) => ({
      ...root,
      replies: sortRepliesChronological(root.replies || []),
    }));
  }, [comments, sortMode]);

  const currentAuthor = useMemo(
    () => ({
      username: currentUsername,
      fullName: reduxUser.fullName || currentUsername || 'Bạn',
      avatarUrl: reduxUser.avatarImageUrl || '',
    }),
    [currentUsername, reduxUser.avatarImageUrl, reduxUser.fullName],
  );

  // Focus reply textarea & place cursor at the end whenever a reply target is triggered
  useEffect(() => {
    if (!replyTarget) return;
    const raf = window.requestAnimationFrame(() => {
      const el = replyTextareaRef.current;
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [replyTarget, replyFocusNonce]);

  // Focus edit textarea & place cursor at end
  useEffect(() => {
    if (!editingCommentId) return;
    const raf = window.requestAnimationFrame(() => {
      const el = editTextareaRef.current;
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [editingCommentId]);

  const handleSubmitMainComment = async () => {
    const trimmed = newCommentText.trim();
    if (!trimmed || !postRef || isSubmittingMain) return;
    if (!isAuthenticated) {
      void navigate({ to: '/login', search: { redirect: redirectTarget } });
      return;
    }

    setErrorMessage('');
    setIsSubmittingMain(true);
    try {
      const res = await createPostCommentRequest(postRef, { content: trimmed });
      if (res?.comment) {
        const normalized = normalizeIncomingComment(
          res.comment,
          currentUserIdRef.current,
          false,
        );
        setComments((prev) => upsertCommentInTree(prev, normalized, false));
      }
      setNewCommentText('');
    } catch (error: unknown) {
      const message = isApiError(error)
        ? error.message
        : t('comments.submitError');
      setErrorMessage(message);
    } finally {
      setIsSubmittingMain(false);
    }
  };

  const handleOpenReply = (rootComment: ICommentItem, target: ICommentItem) => {
    if (!isAuthenticated) {
      void navigate({ to: '/login', search: { redirect: redirectTarget } });
      return;
    }

    const username = (target.author?.username || '').trim();
    const fullName =
      (target.author?.fullName || '').trim() || username || 'Người dùng';

    setReplyText((prevText) =>
      computeNextReplyText(prevText, replyTarget, rootComment.id, username),
    );

    setReplyTarget({
      rootCommentId: rootComment.id,
      replyToCommentId: target.id,
      targetUser: {
        id: target.author?.id || '',
        username,
        fullName,
      },
    });
    setReplyFocusNonce((n) => n + 1);
  };

  const handleCancelReply = () => {
    setReplyTarget(null);
    setReplyText('');
  };

  const handleSubmitReply = async () => {
    const trimmed = replyText.trim();
    if (!trimmed || !replyTarget || !postRef || isSubmittingReply) return;
    if (!isAuthenticated) {
      void navigate({ to: '/login', search: { redirect: redirectTarget } });
      return;
    }

    setErrorMessage('');
    setIsSubmittingReply(true);
    try {
      const res = await createPostCommentRequest(postRef, {
        content: trimmed,
        parentId: replyTarget.rootCommentId,
        replyToCommentId: replyTarget.replyToCommentId,
      });
      if (res?.comment) {
        const normalized = normalizeIncomingComment(
          res.comment,
          currentUserIdRef.current,
          false,
        );
        setComments((prev) => upsertCommentInTree(prev, normalized, false));
      }
      setReplyText('');
      setReplyTarget(null);
    } catch (error: unknown) {
      const message = isApiError(error)
        ? error.message
        : t('comments.submitError');
      setErrorMessage(message);
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleToggleLike = async (comment: ICommentItem) => {
    if (!isAuthenticated) {
      void navigate({ to: '/login', search: { redirect: redirectTarget } });
      return;
    }
    if (likingIds[comment.id]) return;

    setLikingIds((prev) => ({ ...prev, [comment.id]: true }));
    setErrorMessage('');

    // Optimistic update for snappy Facebook feel
    const optimisticHasLiked = !comment.hasLiked;
    const optimisticLikeCount = Math.max(
      0,
      comment.likeCount + (optimisticHasLiked ? 1 : -1),
    );
    setComments((prev) =>
      updateCommentLikeInTree(
        prev,
        comment.id,
        optimisticLikeCount,
        optimisticHasLiked,
      ),
    );

    try {
      const res = await toggleCommentLikeRequest(comment.id);
      setComments((prev) =>
        updateCommentLikeInTree(
          prev,
          res.commentId,
          res.likeCount,
          res.hasLiked,
        ),
      );
    } catch (error: unknown) {
      // Revert optimistic state on failure
      setComments((prev) =>
        updateCommentLikeInTree(
          prev,
          comment.id,
          comment.likeCount,
          comment.hasLiked,
        ),
      );
      const message = isApiError(error)
        ? error.message
        : t('comments.likeError');
      setErrorMessage(message);
    } finally {
      setLikingIds((prev) => {
        const next = { ...prev };
        delete next[comment.id];
        return next;
      });
    }
  };

  const handleStartEdit = (comment: ICommentItem) => {
    setEditingCommentId(comment.id);
    setEditText(comment.content);
  };

  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditText('');
  };

  const handleSaveEdit = async (commentId: string) => {
    const trimmed = editText.trim();
    if (!trimmed || isSavingEdit) return;

    setIsSavingEdit(true);
    setErrorMessage('');
    try {
      const res = await updateCommentRequest(commentId, { content: trimmed });
      if (res?.comment) {
        setComments((prev) =>
          updateCommentInTree(
            prev,
            res.comment,
            currentUserIdRef.current,
            false,
          ),
        );
      }
      setEditingCommentId(null);
      setEditText('');
    } catch (error: unknown) {
      const message = isApiError(error)
        ? error.message
        : t('comments.editError');
      setErrorMessage(message);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleRequestDeleteComment = (comment: ICommentItem) => {
    if (deletingId) return;
    setPendingDeleteComment(comment);
  };

  const handleConfirmDeleteComment = async () => {
    const comment = pendingDeleteComment;
    if (!comment || deletingId) return;

    setDeletingId(comment.id);
    setErrorMessage('');
    try {
      const res = await deleteCommentRequest(comment.id);
      const ids =
        res?.deletedIds && res.deletedIds.length > 0
          ? res.deletedIds
          : [comment.id];
      setComments((prev) => removeCommentsFromTree(prev, ids));
      if (
        replyTarget &&
        (ids.includes(replyTarget.rootCommentId) ||
          ids.includes(replyTarget.replyToCommentId))
      ) {
        setReplyTarget(null);
        setReplyText('');
      }
      if (editingCommentId && ids.includes(editingCommentId)) {
        setEditingCommentId(null);
        setEditText('');
      }
      setPendingDeleteComment(null);
    } catch (error: unknown) {
      const message = isApiError(error)
        ? error.message
        : t('comments.deleteError');
      setErrorMessage(message);
    } finally {
      setDeletingId(null);
    }
  };

  if (!postRef) return null;

  return (
    <section
      aria-label={t('comments.title')}
      className="mt-10 border-t border-foreground/20 pt-8"
    >
      <CommentSectionHeader
        totalCount={totalCount}
        rootCommentCount={comments.length}
        sseStatus={sseStatus}
        sortMode={sortMode}
        errorMessage={errorMessage}
        onSortChange={setSortMode}
        onClearError={() => setErrorMessage('')}
        t={t}
      />

      <MainCommentComposer
        isAuthenticated={isAuthenticated}
        currentAuthor={currentAuthor}
        value={newCommentText}
        isSubmitting={isSubmittingMain}
        redirectTarget={redirectTarget}
        onChange={setNewCommentText}
        onSubmit={handleSubmitMainComment}
        t={t}
      />

      {/* Comments List */}
      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex items-start gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-16 w-4/5 rounded-2xl" />
                <Skeleton className="h-3 w-36" />
              </div>
            </div>
          ))}
        </div>
      ) : displayedComments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-foreground/25 px-6 py-10 text-center">
          <MessageCircle className="mx-auto mb-2.5 h-8 w-8 text-muted-foreground/60" />
          <p className="text-sm font-medium text-[var(--color-01)]">
            {t('comments.emptyTitle')}
          </p>
          <p className="mt-1 text-xs text-[var(--color-05)]">
            {t('comments.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {displayedComments.map((rootComment) => {
            const isReplyingToThisRoot =
              replyTarget?.rootCommentId === rootComment.id;

            return (
              <div key={rootComment.id} className="space-y-2">
                {/* Root comment */}
                <CommentNode
                  comment={rootComment}
                  rootComment={rootComment}
                  isReply={false}
                  postAuthorId={postAuthorId}
                  isAuthenticated={isAuthenticated}
                  currentUserId={currentUserId}
                  isEditing={editingCommentId === rootComment.id}
                  editText={editText}
                  isSavingEdit={isSavingEdit}
                  editTextareaRef={editTextareaRef}
                  isHighlighted={highlightedCommentId === rootComment.id}
                  isLiking={Boolean(likingIds[rootComment.id])}
                  isDeleting={deletingId === rootComment.id}
                  activeLang={activeLang}
                  nowMs={nowMs}
                  onEditTextChange={setEditText}
                  onStartEdit={handleStartEdit}
                  onCancelEdit={handleCancelEdit}
                  onSaveEdit={handleSaveEdit}
                  onToggleLike={handleToggleLike}
                  onOpenReply={handleOpenReply}
                  onDeleteComment={handleRequestDeleteComment}
                  t={t}
                />

                {/* Nested 2nd-level replies + inline reply composer */}
                {(rootComment.replies.length > 0 || isReplyingToThisRoot) && (
                  <div className="ml-3 space-y-2.5 border-l-2 border-foreground/20 pl-2.5 sm:ml-10 sm:pl-4">
                    {rootComment.replies.map((reply) => (
                      <CommentNode
                        key={reply.id}
                        comment={reply}
                        rootComment={rootComment}
                        isReply={true}
                        postAuthorId={postAuthorId}
                        isAuthenticated={isAuthenticated}
                        currentUserId={currentUserId}
                        isEditing={editingCommentId === reply.id}
                        editText={editText}
                        isSavingEdit={isSavingEdit}
                        editTextareaRef={editTextareaRef}
                        isHighlighted={highlightedCommentId === reply.id}
                        isLiking={Boolean(likingIds[reply.id])}
                        isDeleting={deletingId === reply.id}
                        activeLang={activeLang}
                        nowMs={nowMs}
                        onEditTextChange={setEditText}
                        onStartEdit={handleStartEdit}
                        onCancelEdit={handleCancelEdit}
                        onSaveEdit={handleSaveEdit}
                        onToggleLike={handleToggleLike}
                        onOpenReply={handleOpenReply}
                        onDeleteComment={handleRequestDeleteComment}
                        t={t}
                      />
                    ))}

                    {/* Inline Facebook Reply Composer */}
                    {isReplyingToThisRoot && replyTarget && (
                      <ReplyCommentComposer
                        replyTarget={replyTarget}
                        currentAuthor={currentAuthor}
                        replyText={replyText}
                        isSubmitting={isSubmittingReply}
                        replyTextareaRef={replyTextareaRef}
                        onChange={setReplyText}
                        onCancel={handleCancelReply}
                        onSubmit={handleSubmitReply}
                        t={t}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <DeleteCommentDialog
        open={Boolean(pendingDeleteComment)}
        deleting={Boolean(deletingId)}
        previewText={pendingDeleteComment?.content}
        onCancel={() => {
          if (!deletingId) setPendingDeleteComment(null);
        }}
        onConfirm={() => void handleConfirmDeleteComment()}
      />
    </section>
  );
}
