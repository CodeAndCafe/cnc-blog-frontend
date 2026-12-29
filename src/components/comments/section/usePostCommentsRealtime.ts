import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getPostCommentsRequest,
  getPostCommentsStreamUrl,
} from '@/requests/comments';
import { isApiError } from '@/utils/error';
import { FOCUS_COMMENT_EVENT } from '@/utils/realtimeUi';

import {
  extractCommentIdFromHash,
  normalizeIncomingComment,
  removeCommentsFromTree,
  updateCommentInTree,
  updateCommentLikeInTree,
  upsertCommentInTree,
} from './helpers';
import type { CommentTranslateFn, IReplyTarget, SseStatus } from './types';

import type { ICommentItem, ICommentStreamEvent } from '@/types/model/comment';

interface UsePostCommentsRealtimeParams {
  postRef: string;
  currentUserIdRef: MutableRefObject<string | null>;
  tRef: MutableRefObject<CommentTranslateFn>;
  comments: ICommentItem[];
  isLoading: boolean;
  setComments: Dispatch<SetStateAction<ICommentItem[]>>;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  setErrorMessage: Dispatch<SetStateAction<string>>;
  setReplyTarget: Dispatch<SetStateAction<IReplyTarget | null>>;
  setEditingCommentId: Dispatch<SetStateAction<string | null>>;
}

export function usePostCommentsRealtime({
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
}: UsePostCommentsRealtimeParams) {
  const [sseStatus, setSseStatus] = useState<SseStatus>('connecting');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [highlightedCommentId, setHighlightedCommentId] = useState<
    string | null
  >(null);

  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInitialHashRef = useRef<string>('');

  // Periodic clock tick to keep relative timestamps fresh (paused while tab is hidden)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!document.hidden) {
        setNowMs(Date.now());
      }
    }, 60_000);
    const onVisibilityChange = () => {
      if (!document.hidden) {
        setNowMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const focusAndHighlightComment = useCallback((commentId: string) => {
    if (!commentId || typeof document === 'undefined') return;
    const el = document.getElementById(`comment-${commentId}`);
    if (!el) return;

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedCommentId(commentId);

    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedCommentId((prev) => (prev === commentId ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  // Load initial comments
  useEffect(() => {
    if (!postRef) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setErrorMessage('');
    lastInitialHashRef.current = '';

    getPostCommentsRequest(postRef)
      .then((res) => {
        if (cancelled) return;
        const normalized = (res?.comments || []).map((item) =>
          normalizeIncomingComment(item, currentUserIdRef.current, false),
        );
        setComments(normalized);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = isApiError(error)
          ? error.message
          : tRef.current('comments.loadError');
        setErrorMessage(message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    postRef,
    currentUserIdRef,
    tRef,
    setComments,
    setErrorMessage,
    setIsLoading,
  ]);

  // Real-time EventSource SSE subscription
  useEffect(() => {
    if (
      !postRef ||
      typeof window === 'undefined' ||
      typeof EventSource === 'undefined'
    ) {
      return;
    }

    setSseStatus('connecting');
    const es = new EventSource(getPostCommentsStreamUrl(postRef));

    const handleConnected = () => {
      setSseStatus('connected');
    };

    const handleCommentEvent = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as ICommentStreamEvent;
        if (!payload || !payload.kind) return;

        switch (payload.kind) {
          case 'comment_created': {
            if (!payload.comment) return;
            const normalized = normalizeIncomingComment(
              payload.comment,
              currentUserIdRef.current,
              true,
            );
            setComments((prev) => upsertCommentInTree(prev, normalized, true));
            break;
          }
          case 'comment_updated': {
            if (!payload.comment) return;
            setComments((prev) =>
              updateCommentInTree(
                prev,
                payload.comment as ICommentItem,
                currentUserIdRef.current,
                true,
              ),
            );
            break;
          }
          case 'comment_deleted': {
            const ids =
              payload.deletedIds && payload.deletedIds.length > 0
                ? payload.deletedIds
                : payload.commentId
                  ? [payload.commentId]
                  : [];
            if (ids.length > 0) {
              setComments((prev) => removeCommentsFromTree(prev, ids));
              setReplyTarget((prev) =>
                prev &&
                (ids.includes(prev.rootCommentId) ||
                  ids.includes(prev.replyToCommentId))
                  ? null
                  : prev,
              );
              setEditingCommentId((prev) =>
                prev && ids.includes(prev) ? null : prev,
              );
            }
            break;
          }
          case 'comment_liked': {
            if (payload.commentId && typeof payload.likeCount === 'number') {
              const nextLikeCount = payload.likeCount;
              setComments((prev) =>
                updateCommentLikeInTree(prev, payload.commentId, nextLikeCount),
              );
            }
            break;
          }
          default:
            break;
        }
      } catch {
        // Ignore malformed SSE frames gracefully
      }
    };

    const handleError = () => {
      setSseStatus(
        es.readyState === EventSource.CLOSED ? 'disconnected' : 'connecting',
      );
    };

    es.addEventListener('connected', handleConnected as EventListener);
    es.addEventListener('comment', handleCommentEvent as EventListener);
    es.onerror = handleError;

    return () => {
      es.removeEventListener('connected', handleConnected as EventListener);
      es.removeEventListener('comment', handleCommentEvent as EventListener);
      es.close();
    };
  }, [
    postRef,
    currentUserIdRef,
    setComments,
    setEditingCommentId,
    setReplyTarget,
  ]);

  // Deep-link scroll & highlight on initial load + hashchange + same-page custom event
  useEffect(() => {
    if (isLoading || typeof window === 'undefined') return;
    const hash = window.location.hash;
    const commentId = extractCommentIdFromHash(hash);
    if (commentId && lastInitialHashRef.current !== `${postRef}:${commentId}`) {
      const targetEl = document.getElementById(`comment-${commentId}`);
      if (targetEl) {
        lastInitialHashRef.current = `${postRef}:${commentId}`;
        const raf = window.requestAnimationFrame(() => {
          focusAndHighlightComment(commentId);
        });
        return () => window.cancelAnimationFrame(raf);
      }
    }
  }, [isLoading, comments, postRef, focusAndHighlightComment]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleHashChange = () => {
      const commentId = extractCommentIdFromHash(window.location.hash);
      if (commentId) {
        focusAndHighlightComment(commentId);
      }
    };

    const handleCustomFocus = (event: Event) => {
      const customEvent = event as CustomEvent<{ commentId?: string }>;
      const commentId = customEvent.detail?.commentId;
      if (commentId) {
        focusAndHighlightComment(commentId);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener(FOCUS_COMMENT_EVENT, handleCustomFocus);

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener(FOCUS_COMMENT_EVENT, handleCustomFocus);
    };
  }, [focusAndHighlightComment]);

  return {
    sseStatus,
    nowMs,
    highlightedCommentId,
  };
}
