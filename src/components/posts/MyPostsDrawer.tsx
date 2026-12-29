'use client';

import {
  Link,
  useLocation,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import {
  Check,
  ExternalLink,
  FileText,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { invalidatePostsClientCache } from '@/lib/posts-client-cache';
import { useAuthViewer } from '@/hooks/useAuthViewer';
import { useLocale } from '@/hooks/useLocale';

import DeletePostDialog, {
  getDeletePostErrorMessage,
} from '@/components/posts/DeletePostDialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

import { deletePostRequest, getMyPostsRequest } from '@/requests/posts';
import { invalidatePostCachesFn } from '@/server/loaders';
import { isApiError } from '@/utils/error';
import {
  getAvailablePostLocales,
  POST_LOCALE_META,
  resolveLocalizedPost,
} from '@/utils/post-i18n';
import {
  canEditPost,
  getPostEditRef,
  POST_DELETED_FLASH_KEY,
  resolvePostCoverUrl,
} from '@/utils/post-ownership';
import { formatEditorialDate } from '@/utils/realtimeUi';

import type { IDeletePostResponse, IPostItem } from '@/types/model/posts';

export interface MyPostsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface DeleteTargetState {
  post: IPostItem;
  ref: string;
  title: string;
}

function isCurrentPathForDeletedPost(
  pathname: string,
  post: IPostItem,
  response?: IDeletePostResponse,
): boolean {
  const cleanPath = pathname.replace(/\/+$/, '');
  const refs = [
    response?.slug,
    response?.postId,
    post.slug,
    post.id,
    post._id,
    post.post_id,
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());

  for (const ref of refs) {
    const encodedRef = encodeURIComponent(ref);
    const candidates = encodedRef === ref ? [ref] : [ref, encodedRef];
    for (const candidate of candidates) {
      if (
        cleanPath === `/blogs/${candidate}` ||
        cleanPath === `/blogs/${candidate}/edit`
      ) {
        return true;
      }
    }
  }
  return false;
}

export default function MyPostsDrawer({
  open,
  onOpenChange,
}: MyPostsDrawerProps) {
  const { t, i18n } = useTranslation();
  const { currentLocale } = useLocale();
  const viewer = useAuthViewer();
  const location = useLocation();
  const navigate = useNavigate();
  const router = useRouter();
  const [posts, setPosts] = useState<IPostItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DeleteTargetState | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await getMyPostsRequest();
      setPosts(Array.isArray(res?.posts) ? res.posts : []);
    } catch (error: unknown) {
      const msg =
        isApiError(error) && error.message
          ? error.message
          : t('pages.newPost.myPostsLoadError');
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (open) {
      void loadPosts();
    } else {
      setDeleteTarget(null);
      setDeleteError('');
      setIsDeleting(false);
      setSuccessBanner('');
    }
  }, [open, loadPosts]);

  useEffect(() => {
    if (!successBanner) return;
    const timer = setTimeout(() => setSuccessBanner(''), 4000);
    return () => clearTimeout(timer);
  }, [successBanner]);

  const effectiveViewer = useMemo(
    () => ({
      ...viewer,
      isAuthenticated: viewer.isAuthenticated || posts.length > 0,
    }),
    [viewer, posts.length],
  );

  const handleDrawerOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && (deleteTarget !== null || isDeleting)) {
      return;
    }
    onOpenChange(nextOpen);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      const res = await deletePostRequest(deleteTarget.ref);
      const oldSlug = deleteTarget.post.slug?.trim() || '';
      const postId = String(
        deleteTarget.post.id ||
          deleteTarget.post._id ||
          deleteTarget.post.post_id ||
          '',
      ).trim();
      const affectedRefs = [
        oldSlug,
        res?.slug,
        postId,
        res?.postId,
        deleteTarget.ref,
      ].filter((value): value is string => Boolean(value));

      invalidatePostsClientCache(affectedRefs);
      try {
        await invalidatePostCachesFn({
          data: {
            oldSlug: oldSlug || undefined,
            newSlug: res?.slug || undefined,
            postId: res?.postId || postId || undefined,
            slugs: affectedRefs,
          },
        });
      } catch {
        // Never block drawer delete UX on best-effort server cache purge
      }

      const deletedKeys = new Set(
        [
          deleteTarget.post.id,
          deleteTarget.post._id,
          deleteTarget.post.post_id,
          deleteTarget.post.slug,
          res?.postId,
          res?.slug,
        ]
          .filter(Boolean)
          .map((value) => String(value).trim()),
      );

      setPosts((prev) =>
        prev.filter((item) => {
          const itemKeys = [item.id, item._id, item.post_id, item.slug]
            .filter(Boolean)
            .map((value) => String(value).trim());
          return !itemKeys.some((key) => deletedKeys.has(key));
        }),
      );

      const deletedTitle = deleteTarget.title.trim();
      const shouldLeaveDeletedRoute = isCurrentPathForDeletedPost(
        location.pathname,
        deleteTarget.post,
        res,
      );

      setDeleteTarget(null);

      if (shouldLeaveDeletedRoute) {
        try {
          window.sessionStorage.setItem(POST_DELETED_FLASH_KEY, deletedTitle);
        } catch {
          // Ignore storage errors in restricted environments
        }
        onOpenChange(false);
        await router.invalidate();
        await navigate({ to: '/', replace: true });
        return;
      }

      setSuccessBanner(
        deletedTitle
          ? t('pages.deletePost.deletedToastWithTitle', {
              title: deletedTitle,
            })
          : t('pages.deletePost.deletedToast'),
      );
      await router.invalidate();
    } catch (error: unknown) {
      setDeleteError(getDeletePostErrorMessage(error, t));
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredPosts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return posts;
    return posts.filter((post) => {
      const localized = resolveLocalizedPost(post, currentLocale);
      const inLocalizedTitle = localized.title
        .toLowerCase()
        .includes(normalized);
      const inLocalizedDesc = localized.description
        .toLowerCase()
        .includes(normalized);
      const inTranslations = post.translations
        ? Object.values(post.translations).some(
            (entry) =>
              (entry?.title || '').toLowerCase().includes(normalized) ||
              (entry?.description || '').toLowerCase().includes(normalized),
          )
        : false;
      const inTitle = (post.title || '').toLowerCase().includes(normalized);
      const inDesc = (post.description || '')
        .toLowerCase()
        .includes(normalized);
      const inCats = (post.categories || []).some((cat) =>
        cat.toLowerCase().includes(normalized),
      );
      return (
        inLocalizedTitle ||
        inLocalizedDesc ||
        inTranslations ||
        inTitle ||
        inDesc ||
        inCats
      );
    });
  }, [posts, query, currentLocale]);

  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';

  return (
    <>
      <Dialog open={open} onOpenChange={handleDrawerOpenChange}>
        <DialogContent className="flex max-h-[85dvh] w-[94vw] max-w-2xl flex-col gap-4 overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 text-[var(--color-01)] sm:p-6">
          <DialogHeader className="shrink-0 space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-[var(--color-01)]">
              <FileText
                className="h-5 w-5 shrink-0 text-[var(--color-02)]"
                aria-hidden="true"
              />
              <span>{t('pages.newPost.myPostsTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-sm text-[var(--color-05)]">
              {t('pages.newPost.myPostsSubtitle')}
            </DialogDescription>
          </DialogHeader>

          <div className="relative shrink-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-05)]"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('pages.newPost.myPostsSearchPlaceholder')}
              className="pl-9"
            />
          </div>

          {successBanner && (
            <div
              role="status"
              className="flex shrink-0 items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-[var(--color-01)]"
            >
              <Check
                className="h-4 w-4 shrink-0 text-emerald-500"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 break-words">
                {successBanner}
              </span>
              <button
                type="button"
                onClick={() => setSuccessBanner('')}
                aria-label={t('common.close')}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-xl border border-foreground/15 p-3"
                >
                  <Skeleton className="h-14 w-20 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))
            ) : errorMessage ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-center">
                <p className="text-sm font-medium text-destructive">
                  {errorMessage}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadPosts()}
                  className="gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('common.retry')}</span>
                </Button>
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-xl border border-foreground/15 bg-foreground/[0.02] px-4 py-10 text-center text-sm text-[var(--color-05)]">
                {posts.length === 0
                  ? t('pages.newPost.myPostsEmpty')
                  : t('pages.newPost.myPostsNoMatch')}
              </div>
            ) : (
              filteredPosts.map((post) => {
                const editRef = getPostEditRef(post);
                const coverSrc = resolvePostCoverUrl(post.image);
                const localized = resolveLocalizedPost(post, currentLocale);
                const availableLocales = getAvailablePostLocales(post);
                const canDelete = canEditPost(post, effectiveViewer);

                return (
                  <div
                    key={post.id || post._id || editRef}
                    className="flex flex-col gap-3 rounded-xl border border-foreground/15 bg-[var(--color-11)] p-3 transition-colors hover:border-primary/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      {coverSrc ? (
                        <img
                          src={coverSrc}
                          alt={localized.title || t('pages.posts.cover_alt')}
                          loading="lazy"
                          decoding="async"
                          className="h-14 w-20 shrink-0 rounded-lg border border-foreground/15 object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-foreground/15 bg-foreground/[0.04] text-[var(--color-05)]">
                          <FileText className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="line-clamp-2 break-words text-sm font-semibold leading-snug text-[var(--color-01)]">
                          {localized.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-05)]">
                          <span className="inline-flex items-center gap-1">
                            {availableLocales.map((loc) => (
                              <span
                                key={loc}
                                title={POST_LOCALE_META[loc].nativeLabel}
                                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-wide ${
                                  loc === localized.defaultLocale
                                    ? 'border-primary/35 bg-primary/10 text-[var(--color-02)]'
                                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--color-01)]'
                                }`}
                              >
                                {POST_LOCALE_META[loc].shortLabel}
                              </span>
                            ))}
                          </span>
                          {post.createdAt && (
                            <span>
                              {formatEditorialDate(post.createdAt, activeLang)}
                            </span>
                          )}
                          {post.categories?.length > 0 && (
                            <span className="truncate">
                              · {post.categories.slice(0, 3).join(', ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {editRef && (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Link
                          to="/blogs/$blogId"
                          params={{ blogId: editRef }}
                          onClick={() => onOpenChange(false)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-foreground/25 bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-primary hover:text-[var(--color-02)]"
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>{t('pages.newPost.viewPost')}</span>
                        </Link>
                        <Link
                          to="/blogs/$blogId/edit"
                          params={{ blogId: editRef }}
                          onClick={() => onOpenChange(false)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('pages.newPost.editPost')}</span>
                        </Link>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('');
                              setDeleteTarget({
                                post,
                                ref: editRef,
                                title: localized.title || post.title || '',
                              });
                            }}
                            aria-label={t('pages.deletePost.deletePostAria', {
                              title: localized.title || post.title || '',
                            })}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:border-red-600 hover:bg-red-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-400 dark:hover:border-red-600 dark:hover:bg-red-600 dark:hover:text-white"
                          >
                            <Trash2
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{t('pages.deletePost.buttonShort')}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <DeletePostDialog
        open={Boolean(deleteTarget)}
        postTitle={deleteTarget?.title || ''}
        deleting={isDeleting}
        errorMessage={deleteError}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}
