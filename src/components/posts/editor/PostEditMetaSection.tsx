import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Link2,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import UploadImage from '@/components/uploadImage';

import { POST_LOCALES } from '@/utils/post-i18n';
import { previewUpdatedPostSlug } from '@/utils/post-slug';

import type { LocaleDraftsMap, SharedPostMeta } from './types';

import type {
  IPostItemDetail,
  IPostTranslations,
  PostLocale,
} from '@/types/model/posts';

export interface PostEditMetaSectionProps {
  loadedPost: IPostItemDetail;
  backToPostRef: string;
  drafts: LocaleDraftsMap;
  defaultLocale: PostLocale;
  canDeleteLoadedPost: boolean;
  isSubmitting: boolean;
  isDeleting: boolean;
  formError: string;
  errorBannerRef: React.RefObject<HTMLDivElement | null>;
  sharedMeta: SharedPostMeta;
  category: string;
  categoryMenu: string[];
  categoryDisable: boolean;
  onRequestDelete: () => void;
  onSaveEdit: () => void;
  onCategoryChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCategoryKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onAddCurrentCategory: () => void;
  onAddItemCategoryMenu: (item: string) => void;
  onDeleteCategory: (index: number) => void;
  onUploadImage: (file: string) => Promise<void>;
  onImageUrlChange: (url: string) => void;
}

export function PostEditMetaSection({
  loadedPost,
  backToPostRef,
  drafts,
  defaultLocale,
  canDeleteLoadedPost,
  isSubmitting,
  isDeleting,
  formError,
  errorBannerRef,
  sharedMeta,
  category,
  categoryMenu,
  categoryDisable,
  onRequestDelete,
  onSaveEdit,
  onCategoryChange,
  onCategoryKeyDown,
  onAddCurrentCategory,
  onAddItemCategoryMenu,
  onDeleteCategory,
  onUploadImage,
  onImageUrlChange,
}: PostEditMetaSectionProps) {
  const { t } = useTranslation();

  const currentSlug = (loadedPost.slug || backToPostRef).trim();

  const previewSlug = useMemo(() => {
    const nextDefaultTitle = drafts[defaultLocale]?.title ?? '';
    if (!nextDefaultTitle.trim()) {
      return currentSlug;
    }

    const nextTranslations: IPostTranslations = {};
    for (const loc of POST_LOCALES) {
      const trimmedTitle = drafts[loc].title.trim();
      if (trimmedTitle) {
        nextTranslations[loc] = {
          title: trimmedTitle,
          description: drafts[loc].description.trim(),
        };
      }
    }

    return previewUpdatedPostSlug({
      existingId: String(
        loadedPost.id || loadedPost._id || loadedPost.post_id || '',
      ),
      existingSlug: currentSlug,
      existingTitle: loadedPost.title || '',
      existingTranslations: loadedPost.translations,
      existingDefaultLocale: loadedPost.defaultLocale,
      nextTitle: nextDefaultTitle.trim(),
      nextTranslations,
      nextDefaultLocale: defaultLocale,
    });
  }, [currentSlug, defaultLocale, drafts, loadedPost]);

  const slugChanged = Boolean(
    previewSlug && currentSlug && previewSlug !== currentSlug,
  );

  return (
    <section className="edit-post-details">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Link
            to="/blogs/$blogId"
            params={{ blogId: backToPostRef }}
            className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-[var(--color-05)] transition-colors hover:text-[var(--color-02)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('pages.editPost.backToPost')}</span>
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-01)] sm:text-2xl">
            {t('pages.editPost.title')}
          </h1>

          {slugChanged ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-1.5 space-y-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs dark:border-amber-400/35 dark:bg-amber-500/15"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{t('pages.editPost.slugWillUpdateBadge')}</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 break-all">
                <code className="rounded bg-foreground/10 px-1.5 py-0.5 text-xs text-[var(--color-05)] line-through">
                  /blogs/{currentSlug}
                </code>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300"
                  aria-hidden="true"
                />
                <code className="rounded bg-primary/15 px-1.5 py-0.5 text-xs font-semibold text-[var(--color-01)]">
                  /blogs/{previewSlug}
                </code>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--color-05)]">
                {t('pages.editPost.slugRedirectNote')}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-05)] sm:text-sm">
                <span>{t('pages.editPost.slugPreservedHint')}</span>
                <code className="break-all rounded bg-foreground/10 px-1.5 py-0.5 text-xs font-medium text-[var(--color-01)]">
                  /blogs/{currentSlug}
                </code>
              </p>
              <p className="text-xs text-[var(--color-05)]">
                {t('pages.editPost.slugAutoUpdateHint')}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canDeleteLoadedPost && (
            <button
              type="button"
              disabled={isSubmitting || isDeleting}
              onClick={onRequestDelete}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-600 transition-colors hover:border-red-600 hover:bg-red-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-400 dark:hover:border-red-600 dark:hover:bg-red-600 dark:hover:text-white"
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('pages.deletePost.buttonShort')}</span>
            </button>
          )}
          <Button
            asChild
            variant="outline"
            className="min-h-[40px] rounded-full px-4"
          >
            <Link to="/blogs/$blogId" params={{ blogId: backToPostRef }}>
              {t('common.cancel')}
            </Link>
          </Button>
          <button
            type="button"
            className="publish-btn publish-btn--standalone"
            disabled={isSubmitting || isDeleting}
            onClick={onSaveEdit}
          >
            <Save className="publish-btn-icon" aria-hidden="true" />
            <span>
              {isSubmitting
                ? t('pages.editPost.savingChanges')
                : t('pages.editPost.saveChanges')}
            </span>
          </button>
        </div>
      </div>

      {formError && (
        <div
          ref={errorBannerRef}
          role="alert"
          className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          {formError}
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          <Globe
            className="h-4 w-4 shrink-0 text-[var(--color-02)]"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-05)]">
            {t('pages.newPost.sharedSettingsHeading')}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-7">
            <label
              htmlFor="edit-post-category"
              className="block text-sm font-semibold text-[var(--color-01)]"
            >
              {t('pages.newPost.categories')}
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="edit-post-category"
                disabled={categoryDisable}
                value={category}
                placeholder={t('pages.newPost.categoryPlaceholder')}
                onChange={onCategoryChange}
                onKeyDown={onCategoryKeyDown}
                className="min-w-0 flex-1 bg-[var(--color-11)]"
              />
              <Button
                type="button"
                variant="outline"
                disabled={categoryDisable || !category.trim()}
                onClick={onAddCurrentCategory}
                className="min-h-[40px] shrink-0 px-4"
              >
                {t('pages.newPost.addCategory')}
              </Button>
            </div>

            {categoryMenu.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {categoryMenu.map((item, index) => (
                  <Button
                    key={`${item}-${index}`}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onAddItemCategoryMenu(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
            )}

            {sharedMeta.categoryList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {sharedMeta.categoryList.map((item, index) => (
                  <span
                    key={`${item}-${index}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 py-1 pl-3 pr-1.5 text-xs font-semibold text-[var(--color-02)]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      aria-label={t('common.delete')}
                      onClick={() => onDeleteCategory(index)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--color-01)]">
                {t('pages.newPost.coverImage')}
              </span>
              {sharedMeta.image.trim() && (
                <button
                  type="button"
                  onClick={() => onImageUrlChange('')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('pages.newPost.removeImage')}</span>
                </button>
              )}
            </div>

            <UploadImage
              classCustom="h-[150px] w-full rounded-xl sm:h-[170px]"
              value={sharedMeta.image}
              onChange={onUploadImage}
            />

            <div className="space-y-1">
              <label
                htmlFor="edit-post-cover-url"
                className="block text-xs font-medium text-[var(--color-05)]"
              >
                {t('pages.editPost.coverUrlLabel')}
              </label>
              <Input
                id="edit-post-cover-url"
                type="text"
                value={sharedMeta.image}
                placeholder={t('pages.editPost.coverUrlPlaceholder')}
                onChange={(e) => onImageUrlChange(e.target.value)}
                className="bg-[var(--color-11)] text-xs"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
