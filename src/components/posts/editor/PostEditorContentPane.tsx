import { Eye } from 'lucide-react';
import React, { Suspense } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { POST_LOCALE_META } from '@/utils/post-i18n';

import {
  PostEditorLivePreview,
  QuillLoadingFallback,
} from './PostEditorLivePreview';
import type { EditorMode, LocaleDraft, MobilePane } from './types';

import type { PostLocale } from '@/types/model/posts';

const ReactQuillLazy = React.lazy(() => import('react-quill-new'));

export interface PostEditorContentPaneProps {
  mobilePane: MobilePane;
  activeLang: PostLocale;
  defaultLocale: PostLocale;
  activeDraft: LocaleDraft;
  deferredActiveDraft: LocaleDraft;
  deferredActiveLang: PostLocale;
  editorMode: EditorMode;
  editorMountKey: string;
  quillRevision: number;
  mounted: boolean;
  quillModules: Record<string, unknown>;
  onDraftFieldChange: (
    loc: PostLocale,
    field: 'title' | 'description',
    value: string,
  ) => void;
  onRawHtmlChange: (value: string) => void;
  onActiveContentChange: (
    value: string,
    delta?: unknown,
    source?: string,
  ) => void;
}

export function PostEditorContentPane({
  mobilePane,
  activeLang,
  defaultLocale,
  activeDraft,
  deferredActiveDraft,
  deferredActiveLang,
  editorMode,
  editorMountKey,
  quillRevision,
  mounted,
  quillModules,
  onDraftFieldChange,
  onRawHtmlChange,
  onActiveContentChange,
}: PostEditorContentPaneProps) {
  const { t } = useTranslation();

  return (
    <div className={`edit-post edit-post--mobile-${mobilePane}`}>
      <div className="editor-pane">
        <div className="locale-meta-fields">
          <div className="locale-meta-field">
            <label
              htmlFor={`post-title-${activeLang}`}
              className="locale-meta-label"
            >
              <span>
                {t('pages.newPost.langTabTitleLabel', {
                  lang: POST_LOCALE_META[activeLang].shortLabel,
                })}
              </span>
              {activeLang === defaultLocale && (
                <span className="locale-required-mark" aria-hidden="true">
                  *
                </span>
              )}
            </label>
            <Input
              id={`post-title-${activeLang}`}
              value={activeDraft.title}
              placeholder={t('pages.newPost.postTitlePlaceholder')}
              onChange={(e) =>
                onDraftFieldChange(activeLang, 'title', e.target.value)
              }
              className="locale-title-input"
            />
          </div>
          <div className="locale-meta-field">
            <label
              htmlFor={`post-desc-${activeLang}`}
              className="locale-meta-label"
            >
              <span>
                {t('pages.newPost.langTabDescLabel', {
                  lang: POST_LOCALE_META[activeLang].shortLabel,
                })}
              </span>
              {activeLang === defaultLocale && (
                <span className="locale-required-mark" aria-hidden="true">
                  *
                </span>
              )}
            </label>
            <Textarea
              id={`post-desc-${activeLang}`}
              value={activeDraft.description}
              placeholder={t('pages.newPost.descriptionPlaceholder')}
              onChange={(e) =>
                onDraftFieldChange(activeLang, 'description', e.target.value)
              }
              rows={2}
              className="locale-desc-input"
            />
          </div>
        </div>

        {editorMode === 'html' ? (
          <div className="raw-html-editor-wrap">
            <textarea
              id="rawHtmlEditor"
              value={activeDraft.content}
              onChange={(e) => onRawHtmlChange(e.target.value)}
              placeholder={t('pages.newPost.htmlPlaceholder')}
              spellCheck={false}
              className="raw-html-editor"
              aria-label={t('pages.newPost.editorModeHtml')}
            />
          </div>
        ) : mounted ? (
          <Suspense fallback={<QuillLoadingFallback />}>
            <ReactQuillLazy
              key={`${editorMountKey}-${activeLang}-${quillRevision}`}
              id="quillId"
              value={activeDraft.content}
              onChange={onActiveContentChange}
              modules={quillModules}
              bounds="#quillId"
              placeholder={t('pages.newPost.storyPlaceholder')}
              theme="snow"
            />
          </Suspense>
        ) : (
          <QuillLoadingFallback />
        )}
      </div>

      <div className="ql-snow editor-content">
        <div className="mobile-preview-header">
          <div className="pane-heading">
            <Eye className="pane-icon" aria-hidden="true" />
            <span className="pane-title">{t('pages.newPost.livePreview')}</span>
          </div>
        </div>
        <PostEditorLivePreview
          draft={deferredActiveDraft}
          lang={deferredActiveLang}
        />
      </div>
    </div>
  );
}
