import { X } from 'lucide-react';
import type React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import BaseDialog from '@/components/base/BaseDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import UploadImage from '@/components/uploadImage';

import { POST_LOCALE_META, POST_LOCALES } from '@/utils/post-i18n';

import type {
  DraftCompletionStatus,
  LocaleDraft,
  PublishModalState,
  SharedPostMeta,
} from './types';

import type { PostLocale } from '@/types/model/posts';

export interface PostPublishModalProps {
  modalList: PublishModalState;
  formError: string;
  defaultLocale: PostLocale;
  defaultDraft: LocaleDraft;
  draftStatuses: Record<PostLocale, DraftCompletionStatus>;
  sharedMeta: SharedPostMeta;
  category: string;
  categoryMenu: string[];
  categoryDisable: boolean;
  statusLabelFor: (status: DraftCompletionStatus) => string;
  onSubmit: () => void;
  onCancel: () => void;
  onDraftFieldChange: (
    loc: PostLocale,
    field: 'title' | 'description',
    value: string,
  ) => void;
  onCategoryChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCategoryKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onAddCurrentCategory: () => void;
  onAddItemCategoryMenu: (item: string) => void;
  onDeleteCategory: (index: number) => void;
  onUploadImage: (file: string) => Promise<void>;
}

export function PostPublishModal({
  modalList,
  formError,
  defaultLocale,
  defaultDraft,
  draftStatuses,
  sharedMeta,
  category,
  categoryMenu,
  categoryDisable,
  statusLabelFor,
  onSubmit,
  onCancel,
  onDraftFieldChange,
  onCategoryChange,
  onCategoryKeyDown,
  onAddCurrentCategory,
  onAddItemCategoryMenu,
  onDeleteCategory,
  onUploadImage,
}: PostPublishModalProps) {
  const { t } = useTranslation();

  return (
    <BaseDialog
      dialogList={modalList}
      onSubmit={onSubmit}
      onCancel={onCancel}
      customClass="w-[92vw] max-w-2xl max-h-[88dvh]"
    >
      <div className="new-post-modal">
        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive"
          >
            {formError}
          </div>
        )}

        <div className="content">
          <div className="title">{t('pages.newPost.languagesSummary')}</div>
          <div className="publish-lang-summary">
            {POST_LOCALES.map((loc) => {
              const status = draftStatuses[loc];
              const isDefault = loc === defaultLocale;
              return (
                <span
                  key={loc}
                  className={`publish-lang-pill publish-lang-pill--${status}`}
                >
                  <span
                    className={`lang-tab-dot lang-tab-dot--${status}`}
                    aria-hidden="true"
                  />
                  <span className="font-semibold">
                    {POST_LOCALE_META[loc].shortLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{statusLabelFor(status)}</span>
                  {isDefault && (
                    <span className="publish-lang-default">
                      ({t('pages.newPost.defaultBadge')})
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>

        <div className="content">
          <div className="title">
            {t('pages.newPost.langTabTitleLabel', {
              lang: POST_LOCALE_META[defaultLocale].shortLabel,
            })}
          </div>
          <Textarea
            value={defaultDraft.title}
            placeholder={t('pages.newPost.postTitlePlaceholder')}
            onChange={(e) =>
              onDraftFieldChange(defaultLocale, 'title', e.target.value)
            }
            className="title-input"
          />
        </div>

        <div className="content">
          <div className="title">
            {t('pages.newPost.langTabDescLabel', {
              lang: POST_LOCALE_META[defaultLocale].shortLabel,
            })}
          </div>
          <Textarea
            value={defaultDraft.description}
            placeholder={t('pages.newPost.descriptionPlaceholder')}
            onChange={(e) =>
              onDraftFieldChange(defaultLocale, 'description', e.target.value)
            }
            className="title-input text-area"
          />
        </div>

        <div className="content">
          <div className="title">{t('pages.newPost.categories')}</div>
          <div className="flex items-center gap-2">
            <Input
              disabled={categoryDisable}
              value={category}
              placeholder={t('pages.newPost.categoryPlaceholder')}
              onChange={onCategoryChange}
              onKeyDown={onCategoryKeyDown}
              className="title-input text-area min-w-0 flex-1"
            />
            <Button
              type="button"
              variant="outline"
              disabled={categoryDisable || !category.trim()}
              onClick={onAddCurrentCategory}
              className="min-h-[44px] shrink-0 px-4 sm:min-h-[40px]"
            >
              {t('pages.newPost.addCategory')}
            </Button>
          </div>
          {categoryMenu.length > 0 && (
            <div className="category-menu">
              {categoryMenu.map((item, index) => (
                <div className="category-menu-item" key={index}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onAddItemCategoryMenu(item)}
                  >
                    {item}
                  </Button>
                </div>
              ))}
            </div>
          )}
          {sharedMeta.categoryList.length > 0 && (
            <div className="category-list">
              {sharedMeta.categoryList.map((item, index) => (
                <div className="category-item" key={index}>
                  <span>{item}</span>
                  <button
                    type="button"
                    aria-label={t('common.delete')}
                    onClick={() => onDeleteCategory(index)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-13)] text-[var(--color-04)] transition-opacity hover:opacity-80"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="content">
          <div className="title">{t('pages.newPost.coverImage')}</div>
          <UploadImage
            classCustom="w-full max-w-[400px] h-[160px] sm:h-[220px]"
            value={sharedMeta.image}
            onChange={onUploadImage}
          />
        </div>
      </div>
    </BaseDialog>
  );
}
