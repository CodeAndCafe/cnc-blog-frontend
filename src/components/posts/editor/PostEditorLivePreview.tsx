import { Eye } from 'lucide-react';
import React, { useMemo } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { Spinner } from '@/components/ui/spinner';

import { hasMeaningfulHtmlContent, POST_LOCALE_META } from '@/utils/post-i18n';

import { sanitizePreviewHtml } from './previewSanitizer';
import type { LocaleDraft } from './types';

import type { PostLocale } from '@/types/model/posts';

export const PostEditorLivePreview = React.memo(function PostEditorLivePreview({
  draft,
  lang,
}: {
  draft: LocaleDraft;
  lang: PostLocale;
}) {
  const { t } = useTranslation();

  const hasBody = useMemo(
    () => hasMeaningfulHtmlContent(draft.content),
    [draft.content],
  );
  const sanitizedContent = useMemo(
    () => (hasBody ? sanitizePreviewHtml(draft.content) : ''),
    [draft.content, hasBody],
  );
  const hasPreview =
    draft.title.trim().length > 0 ||
    draft.description.trim().length > 0 ||
    hasBody;

  if (!hasPreview) {
    return (
      <div className="ql-editor preview-body preview-empty w-full">
        <div className="preview-empty-card">
          <Eye className="preview-empty-icon" aria-hidden="true" />
          <p className="preview-empty-title">
            {t('pages.newPost.previewEmptyTitle')}
          </p>
          <p className="preview-empty-hint">
            {t('pages.newPost.previewEmptyHint')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="preview-article-wrap">
      {(draft.title.trim() || draft.description.trim()) && (
        <header className="preview-article-header">
          <span className="preview-locale-chip">
            {t('pages.newPost.previewMetaBadge', {
              lang: `${POST_LOCALE_META[lang].shortLabel} · ${POST_LOCALE_META[lang].nativeLabel}`,
            })}
          </span>
          {draft.title.trim() && (
            <h2 className="preview-article-title">{draft.title}</h2>
          )}
          {draft.description.trim() && (
            <p className="preview-article-desc">{draft.description}</p>
          )}
        </header>
      )}
      {hasBody ? (
        <div
          className="ql-editor preview-body w-full"
          dangerouslySetInnerHTML={{ __html: sanitizedContent }}
        />
      ) : (
        <div className="ql-editor preview-body preview-empty preview-empty--compact w-full">
          <p className="preview-empty-hint">
            {t('pages.newPost.previewEmptyHint')}
          </p>
        </div>
      )}
    </div>
  );
});

export function QuillLoadingFallback() {
  const { t } = useTranslation();
  return (
    <div className="flex w-full items-center justify-center gap-2 p-20 text-sm text-[var(--color-05)]">
      <Spinner />
      <span>{t('common.loading')}</span>
    </div>
  );
}
