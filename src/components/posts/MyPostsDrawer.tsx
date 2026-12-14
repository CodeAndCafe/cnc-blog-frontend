'use client';

import { Link } from '@tanstack/react-router';
import {
  ExternalLink,
  FileText,
  Pencil,
  RotateCcw,
  Search,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/hooks/useLocale';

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

import { getMyPostsRequest } from '@/requests/posts';
import { isApiError } from '@/utils/error';
import {
  getAvailablePostLocales,
  POST_LOCALE_META,
  resolveLocalizedPost,
} from '@/utils/post-i18n';
import { getPostEditRef, resolvePostCoverUrl } from '@/utils/post-ownership';
import { formatEditorialDate } from '@/utils/realtimeUi';

import type { IPostItem } from '@/types/model/posts';

export interface MyPostsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function MyPostsDrawer({
  open,
  onOpenChange,
}: MyPostsDrawerProps) {
  const { t, i18n } = useTranslation();
  const { currentLocale } = useLocale();
  const [posts, setPosts] = useState<IPostItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [query, setQuery] = useState('');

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
    }
  }, [open, loadPosts]);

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
    <Dialog open={open} onOpenChange={onOpenChange}>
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
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        to="/blogs/$blogId"
                        params={{ blogId: editRef }}
                        onClick={() => onOpenChange(false)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-foreground/25 bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-primary hover:text-[var(--color-02)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{t('pages.newPost.viewPost')}</span>
                      </Link>
                      <Link
                        to="/blogs/$blogId/edit"
                        params={{ blogId: editRef }}
                        onClick={() => onOpenChange(false)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{t('pages.newPost.editPost')}</span>
                      </Link>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
