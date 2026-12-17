'use client';

import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import {
  Check,
  CornerDownRight,
  Heart,
  Loader2,
  LogIn,
  MessageCircle,
  Pencil,
  Send,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import {
  createPostCommentRequest,
  deleteCommentRequest,
  getPostCommentsRequest,
  getPostCommentsStreamUrl,
  toggleCommentLikeRequest,
  updateCommentRequest,
} from '@/requests/comments';
import { isApiError } from '@/utils/error';
import {
  FOCUS_COMMENT_EVENT,
  formatFullTimestamp,
  formatRelativeTime,
  getAvatarInitials,
} from '@/utils/realtimeUi';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type {
  ICommentAuthor,
  ICommentItem,
  ICommentStreamEvent,
} from '@/types/model/comment';
import type { IUserState } from '@/types/store';

export interface PostCommentsSectionProps {
  postId: string;
  postSlug: string;
  postAuthorId?: string;
}

interface IReplyTarget {
  rootCommentId: string;
  replyToCommentId: string;
  targetUser: {
    id: string;
    username: string;
    fullName: string;
  };
}

type SortMode = 'newest' | 'oldest';
type SseStatus = 'connecting' | 'connected' | 'disconnected';

const MAX_COMMENT_LENGTH = 2000;

function extractCommentIdFromHash(hash: string): string | null {
  const match = /^#comment-([0-9a-fA-F-]+)$/.exec(hash.trim());
  return match ? match[1] : null;
}

function isEditedComment(createdAt: string, updatedAt: string): boolean {
  if (!createdAt || !updatedAt || createdAt === updatedAt) return false;
  const createdMs = new Date(createdAt).getTime();
  const updatedMs = new Date(updatedAt).getTime();
  if (Number.isNaN(createdMs) || Number.isNaN(updatedMs)) return false;
  return updatedMs - createdMs > 2000;
}

function countTreeComments(list: ICommentItem[]): number {
  return list.reduce(
    (sum, item) =>
      sum + 1 + (Array.isArray(item.replies) ? item.replies.length : 0),
    0,
  );
}

function sortRepliesChronological(replies: ICommentItem[]): ICommentItem[] {
  return [...replies].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return timeA - timeB;
  });
}

function normalizeIncomingComment(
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

function upsertCommentInTree(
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

function updateCommentInTree(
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

function removeCommentsFromTree(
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

function updateCommentLikeInTree(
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

/**
 * Pure-React mention renderer — turns `@username` tokens into clickable `<Link>` pills
 * aligned with backend `extract_mentioned_usernames` (up to 40 chars of `[A-Za-z0-9_.-]`,
 * trailing `.` trimmed outside the link, start-of-string or non-word boundary before `@`)
 * without ever using `dangerouslySetInnerHTML`.
 */
function renderCommentContentWithMentions(content: string): React.ReactNode[] {
  if (!content) return [];

  const nodes: React.ReactNode[] = [];
  const regex = /@([A-Za-z0-9_.-]{1,40})/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(content);
  let keyCounter = 0;

  while (match !== null) {
    const matchStart = match.index;
    const rawUsername = match[1] || '';
    const validBoundary =
      matchStart === 0 || !/[A-Za-z0-9_]/.test(content[matchStart - 1]);

    if (!validBoundary) {
      match = regex.exec(content);
      continue;
    }

    const cleanUsername = rawUsername.replace(/\.+$/, '');
    const trailingDots = rawUsername.slice(cleanUsername.length);

    if (!cleanUsername) {
      match = regex.exec(content);
      continue;
    }

    const textBefore = content.slice(lastIndex, matchStart);
    if (textBefore) {
      nodes.push(
        <React.Fragment key={`txt-${keyCounter++}`}>
          {textBefore}
        </React.Fragment>,
      );
    }

    nodes.push(
      <Link
        key={`mention-${keyCounter++}`}
        to="/$username"
        params={{ username: cleanUsername }}
        className="inline break-all rounded-md bg-primary/[0.12] px-1.5 py-0.5 font-semibold text-[var(--color-02)] transition-colors hover:bg-primary/20 hover:underline"
      >
        @{cleanUsername}
      </Link>,
    );

    if (trailingDots) {
      nodes.push(
        <React.Fragment key={`dots-${keyCounter++}`}>
          {trailingDots}
        </React.Fragment>,
      );
    }

    lastIndex = matchStart + match[0].length;
    match = regex.exec(content);
  }

  if (lastIndex < content.length) {
    nodes.push(
      <React.Fragment key={`tail-${keyCounter++}`}>
        {content.slice(lastIndex)}
      </React.Fragment>,
    );
  }

  return nodes;
}

function CommentAvatar({
  author,
  size = 'md',
}: {
  author: Pick<ICommentAuthor, 'username' | 'fullName' | 'avatarUrl'>;
  size?: 'sm' | 'md';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = resolveMediaUrl(author.avatarUrl);
  const displayName = author.fullName || author.username || 'User';
  const initials = getAvatarInitials(displayName);
  const sizeClass = size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs';

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  const avatarContent =
    resolvedUrl && !imgFailed ? (
      <img
        src={resolvedUrl}
        alt={displayName}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-foreground/20 object-cover`}
      />
    ) : (
      <span
        aria-hidden="true"
        className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/15 font-bold text-[var(--color-02)]`}
      >
        {initials}
      </span>
    );

  if (author.username) {
    return (
      <Link
        to="/$username"
        params={{ username: author.username }}
        title={`Xem trang cá nhân của ${displayName}`}
        className="shrink-0 transition-opacity hover:opacity-85"
      >
        {avatarContent}
      </Link>
    );
  }

  return <div className="shrink-0">{avatarContent}</div>;
}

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
  const [sseStatus, setSseStatus] = useState<SseStatus>('connecting');
  const [nowMs, setNowMs] = useState(() => Date.now());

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

  // Deep-link highlight state
  const [highlightedCommentId, setHighlightedCommentId] = useState<
    string | null
  >(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInitialHashRef = useRef<string>('');

  useEffect(() => {
    setMounted(true);
  }, []);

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
  }, [postRef]);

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
  }, [postRef]);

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
    const mentionPrefix = username ? `@${username} ` : '';

    setReplyText((prevText) => {
      const isSameThread = replyTarget?.rootCommentId === rootComment.id;
      if (!isSameThread || !prevText.trim()) {
        return mentionPrefix;
      }

      const prevUsername = replyTarget?.targetUser.username || '';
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
    });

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

  const handleDeleteComment = async (comment: ICommentItem) => {
    if (deletingId) return;
    if (!window.confirm(t('comments.confirmDelete'))) return;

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
    } catch (error: unknown) {
      const message = isApiError(error)
        ? error.message
        : t('comments.deleteError');
      setErrorMessage(message);
    } finally {
      setDeletingId(null);
    }
  };

  const renderCommentNode = (
    comment: ICommentItem,
    rootComment: ICommentItem,
    isReply: boolean,
  ) => {
    const authorName =
      comment.author?.fullName || comment.author?.username || 'Người dùng';
    const authorUsername = comment.author?.username || '';
    const isPostAuthor = Boolean(
      postAuthorId && comment.author?.id && comment.author.id === postAuthorId,
    );
    const canEdit = Boolean(
      isAuthenticated &&
        (comment.isOwner ||
          (currentUserId && comment.author?.id === currentUserId)),
    );
    const canDelete = Boolean(
      isAuthenticated &&
        (canEdit ||
          (currentUserId && postAuthorId && currentUserId === postAuthorId)),
    );
    const isEditing = editingCommentId === comment.id;
    const isHighlighted = highlightedCommentId === comment.id;
    const edited = isEditedComment(comment.createdAt, comment.updatedAt);

    return (
      <div
        key={comment.id}
        id={`comment-${comment.id}`}
        data-comment-id={comment.id}
        className={`group/comment flex items-start gap-2.5 rounded-2xl p-1.5 transition-colors duration-300 ${
          isHighlighted
            ? 'bg-primary/[0.08] ring-2 ring-[var(--color-02)] ring-offset-2 ring-offset-[var(--color-11)]'
            : ''
        }`}
      >
        <CommentAvatar author={comment.author} size={isReply ? 'sm' : 'md'} />

        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div className="rounded-2xl border border-primary/40 bg-[var(--color-11)] p-3 shadow-sm">
              <textarea
                ref={editTextareaRef}
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSaveEdit(comment.id);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    handleCancelEdit();
                  }
                }}
                maxLength={MAX_COMMENT_LENGTH}
                rows={2}
                placeholder={t('comments.edit')}
                className="w-full resize-none bg-transparent text-base leading-relaxed text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] sm:text-sm"
              />
              <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-foreground/15 pt-2 sm:justify-between">
                <span className="hidden text-[11px] text-[var(--color-05)] sm:inline">
                  Enter · Esc
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelEdit}
                    disabled={isSavingEdit}
                    className="h-10 min-h-[40px] px-3 text-xs sm:h-7 sm:min-h-0 sm:px-2.5"
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleSaveEdit(comment.id)}
                    disabled={isSavingEdit || !editText.trim()}
                    className="h-10 min-h-[40px] gap-1 bg-[var(--color-02)] px-3.5 text-xs text-[hsl(var(--primary-foreground))] hover:bg-primary/90 sm:h-7 sm:min-h-0 sm:px-3"
                  >
                    {isSavingEdit ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>{t('common.save')}</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative inline-block max-w-full">
              <div className="rounded-2xl border border-foreground/15 bg-foreground/[0.06] px-3.5 py-2.5 dark:bg-white/[0.07]">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  {authorUsername ? (
                    <Link
                      to="/$username"
                      params={{ username: authorUsername }}
                      className="text-[13px] font-bold leading-snug text-[var(--color-01)] hover:underline"
                    >
                      {authorName}
                    </Link>
                  ) : (
                    <span className="text-[13px] font-bold leading-snug text-[var(--color-01)]">
                      {authorName}
                    </span>
                  )}

                  {authorUsername &&
                    authorName.toLowerCase() !==
                      authorUsername.toLowerCase() && (
                      <span className="text-[11px] text-[var(--color-05)]">
                        @{authorUsername}
                      </span>
                    )}

                  {isPostAuthor && (
                    <span className="inline-flex items-center rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-02)]">
                      {t('comments.authorBadge')}
                    </span>
                  )}
                </div>

                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--color-01)]">
                  {renderCommentContentWithMentions(comment.content)}
                </p>
              </div>

              {/* Floating Facebook-style Like Pill */}
              {comment.likeCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleToggleLike(comment)}
                  title={`${comment.likeCount} lượt thích`}
                  className="absolute -bottom-2.5 right-2 inline-flex items-center gap-1 rounded-full border border-foreground/20 bg-[var(--color-11)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-01)] shadow-sm transition-transform hover:scale-105"
                >
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-white">
                    <Heart className="h-2.5 w-2.5 fill-current" />
                  </span>
                  <span>{comment.likeCount}</span>
                </button>
              )}
            </div>
          )}

          {/* Action Bar */}
          {!isEditing && (
            <div
              className={`mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 px-1 text-xs sm:gap-3 sm:px-2 ${
                comment.likeCount > 0 ? 'pt-3' : ''
              }`}
            >
              <button
                type="button"
                disabled={Boolean(likingIds[comment.id])}
                onClick={() => handleToggleLike(comment)}
                className={`inline-flex min-h-[40px] items-center gap-1 rounded-md px-1.5 font-semibold transition-colors sm:min-h-0 sm:px-0 ${
                  comment.hasLiked
                    ? 'text-[var(--color-02)]'
                    : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                <ThumbsUp
                  className={`h-3.5 w-3.5 ${
                    comment.hasLiked ? 'fill-current' : ''
                  }`}
                />
                <span>
                  {comment.hasLiked ? t('comments.liked') : t('comments.like')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenReply(rootComment, comment)}
                className="inline-flex min-h-[40px] items-center rounded-md px-1.5 font-semibold text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] sm:min-h-0 sm:px-0"
              >
                {t('comments.reply')}
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => handleStartEdit(comment)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-md px-1.5 font-medium text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] sm:min-h-0 sm:px-0"
                >
                  <Pencil className="h-3 w-3" />
                  <span>{t('common.edit')}</span>
                </button>
              )}

              {canDelete && (
                <button
                  type="button"
                  disabled={deletingId === comment.id}
                  onClick={() => handleDeleteComment(comment)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-md px-1.5 font-medium text-[var(--color-05)] transition-colors hover:text-rose-600 dark:hover:text-rose-400 sm:min-h-0 sm:px-0"
                >
                  {deletingId === comment.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                  <span>{t('common.delete')}</span>
                </button>
              )}

              <time
                dateTime={comment.createdAt}
                title={formatFullTimestamp(comment.createdAt, activeLang)}
                className="px-1 text-[11px] text-[var(--color-05)] sm:px-0"
              >
                {formatRelativeTime(comment.createdAt, activeLang, nowMs)}
              </time>

              {edited && (
                <span
                  title={formatFullTimestamp(comment.updatedAt, activeLang)}
                  className="px-1 text-[11px] italic text-[var(--color-05)] sm:px-0"
                >
                  {t('comments.edited')}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!postRef) return null;

  return (
    <section
      aria-label={t('comments.title')}
      className="mt-10 border-t border-foreground/20 pt-8"
    >
      {/* Section Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--color-01)]">
            <MessageCircle className="h-5 w-5 text-[var(--color-02)]" />
            <span>{t('comments.title')}</span>
            <span className="rounded-full border border-foreground/20 bg-foreground/[0.06] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-05)]">
              {totalCount}
            </span>
          </h2>

          {/* Live SSE indicator */}
          {sseStatus === 'connected' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <span
                className="inline-flex h-2 w-2 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              <span>{t('comments.live')}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/20 px-2.5 py-0.5 text-xs font-medium text-[var(--color-05)]">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span>
                {sseStatus === 'connecting'
                  ? t('comments.connecting')
                  : t('comments.offline')}
              </span>
            </span>
          )}
        </div>

        {/* Sort selector */}
        {comments.length > 1 && (
          <div className="inline-flex items-center rounded-full border border-foreground/20 bg-[var(--color-11)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSortMode('newest')}
              className={`min-h-[40px] rounded-full px-3 py-1 font-medium transition-colors sm:min-h-0 ${
                sortMode === 'newest'
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              {t('comments.sortNewest')}
            </button>
            <button
              type="button"
              onClick={() => setSortMode('oldest')}
              className={`min-h-[40px] rounded-full px-3 py-1 font-medium transition-colors sm:min-h-0 ${
                sortMode === 'oldest'
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              {t('comments.sortOldest')}
            </button>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage('')}
            aria-label="Đóng thông báo lỗi"
            className="rounded-full p-1 hover:bg-rose-500/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top-Level Composer or Login CTA */}
      <div className="mb-7">
        {isAuthenticated ? (
          <div className="flex items-start gap-3">
            <CommentAvatar
              author={{
                username: currentUsername,
                fullName: reduxUser.fullName || currentUsername || 'Bạn',
                avatarUrl: reduxUser.avatarImageUrl || '',
              }}
              size="md"
            />
            <div className="min-w-0 flex-1 rounded-2xl border border-foreground/25 bg-foreground/[0.04] px-3.5 py-2.5 transition-colors focus-within:border-[var(--color-02)] focus-within:bg-[var(--color-11)] dark:bg-white/[0.04]">
              <textarea
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmitMainComment();
                  }
                }}
                maxLength={MAX_COMMENT_LENGTH}
                rows={2}
                placeholder={t('comments.placeholder')}
                className="w-full resize-none bg-transparent text-base leading-relaxed text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] sm:text-sm"
              />
              <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-foreground/15 pt-2 sm:justify-between">
                <span className="mr-auto text-[11px] text-[var(--color-05)] sm:mr-0">
                  <span className="hidden sm:inline">
                    {t('comments.mentionHint')}
                  </span>
                  {newCommentText.length > 1500 && (
                    <span>
                      <span className="hidden sm:inline"> · </span>
                      {newCommentText.length}/{MAX_COMMENT_LENGTH}
                    </span>
                  )}
                </span>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSubmittingMain || !newCommentText.trim()}
                  onClick={handleSubmitMainComment}
                  className="h-10 min-h-[40px] gap-1.5 rounded-full bg-[var(--color-02)] px-4 text-xs font-semibold text-[hsl(var(--primary-foreground))] hover:bg-primary/90 sm:h-8 sm:min-h-0"
                >
                  {isSubmittingMain ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{t('comments.submit')}</span>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-foreground/20 bg-foreground/[0.04] p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-[var(--color-01)]">
                {t('comments.title')}
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-05)]">
                {t('comments.loginPrompt')}
              </p>
            </div>
            <Button
              asChild
              className="min-h-[44px] w-full gap-2 rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:bg-primary/90 sm:w-auto"
            >
              <Link to="/login" search={{ redirect: redirectTarget }}>
                <LogIn className="h-4 w-4" />
                <span>{t('comments.loginAction')}</span>
              </Link>
            </Button>
          </div>
        )}
      </div>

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
                {renderCommentNode(rootComment, rootComment, false)}

                {/* Nested 2nd-level replies + inline reply composer */}
                {(rootComment.replies.length > 0 || isReplyingToThisRoot) && (
                  <div className="ml-3 space-y-2.5 border-l-2 border-foreground/20 pl-2.5 sm:ml-10 sm:pl-4">
                    {rootComment.replies.map((reply) =>
                      renderCommentNode(reply, rootComment, true),
                    )}

                    {/* Inline Facebook Reply Composer */}
                    {isReplyingToThisRoot && replyTarget && (
                      <div className="min-w-0 pt-1.5">
                        <div className="mb-2 flex min-w-0 items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/[0.08] px-3 py-1.5 text-xs">
                          <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[var(--color-01)]">
                            <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-[var(--color-02)]" />
                            <span className="min-w-0 break-words">
                              {t('comments.replyingTo')}{' '}
                              <strong className="font-semibold">
                                {replyTarget.targetUser.fullName}
                              </strong>
                              {replyTarget.targetUser.username && (
                                <span className="ml-1 break-all font-medium text-[var(--color-02)]">
                                  (@{replyTarget.targetUser.username})
                                </span>
                              )}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={handleCancelReply}
                            aria-label={t('common.cancel')}
                            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full p-0.5 text-[var(--color-05)] transition-colors hover:bg-foreground/15 hover:text-[var(--color-01)] sm:min-h-[24px] sm:min-w-[24px]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex min-w-0 items-start gap-2.5">
                          <CommentAvatar
                            author={{
                              username: currentUsername,
                              fullName:
                                reduxUser.fullName || currentUsername || 'Bạn',
                              avatarUrl: reduxUser.avatarImageUrl || '',
                            }}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1 rounded-2xl border border-primary/40 bg-[var(--color-11)] px-3 py-2 shadow-sm">
                            <textarea
                              ref={replyTextareaRef}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  handleSubmitReply();
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  handleCancelReply();
                                }
                              }}
                              maxLength={MAX_COMMENT_LENGTH}
                              rows={2}
                              placeholder={t('comments.replyPlaceholder', {
                                username:
                                  replyTarget.targetUser.username ||
                                  replyTarget.targetUser.fullName,
                              })}
                              className="w-full resize-none bg-transparent text-base leading-relaxed text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] sm:text-sm"
                            />
                            <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2 border-t border-foreground/15 pt-1.5 sm:justify-between">
                              <span className="hidden text-[11px] text-[var(--color-05)] sm:inline">
                                Enter · Esc
                              </span>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={handleCancelReply}
                                  disabled={isSubmittingReply}
                                  className="h-10 min-h-[40px] px-3 text-xs sm:h-7 sm:min-h-0 sm:px-2.5"
                                >
                                  {t('common.cancel')}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={
                                    isSubmittingReply || !replyText.trim()
                                  }
                                  onClick={handleSubmitReply}
                                  className="h-10 min-h-[40px] gap-1 rounded-full bg-[var(--color-02)] px-3.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] hover:bg-primary/90 sm:h-7 sm:min-h-0 sm:px-3"
                                >
                                  {isSubmittingReply ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Send className="h-3.5 w-3.5" />
                                  )}
                                  <span>{t('common.send')}</span>
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
