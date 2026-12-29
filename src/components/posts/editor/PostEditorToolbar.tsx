import {
  Code2,
  Copy,
  Eye,
  FileText,
  PenLine,
  Save,
  Send,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type React from 'react';
import { useRef } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { POST_LOCALE_META, POST_LOCALES } from '@/utils/post-i18n';

import type { DraftCompletionStatus, EditorMode, MobilePane } from './types';

import type { PostLocale } from '@/types/model/posts';

export interface PostEditorToolbarProps {
  mode: 'create' | 'edit';
  wordCountLabel: string;
  isReadyStatus: boolean;
  isSubmitting: boolean;
  disabledPublish: boolean;
  activeLang: PostLocale;
  defaultLocale: PostLocale;
  draftStatuses: Record<PostLocale, DraftCompletionStatus>;
  editorMode: EditorMode;
  mobilePane: MobilePane;
  showCopyLayoutBtn: boolean;
  showSetDefaultBtn: boolean;
  showClearDraftBtn: boolean;
  statusLabelFor: (status: DraftCompletionStatus) => string;
  onOpenMyPosts: () => void;
  onSaveEdit: () => void;
  onSubmitPublish: () => void;
  onSelectLang: (loc: PostLocale) => void;
  onSwitchEditorMode: (mode: EditorMode) => void;
  onImportJsonFile: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onCopyLayoutFromDefault: () => void;
  onSetAsDefault: () => void;
  onClearActiveDraft: () => void;
  onChangeMobilePane: (pane: MobilePane) => void;
}

export function PostEditorToolbar({
  mode,
  wordCountLabel,
  isReadyStatus,
  isSubmitting,
  disabledPublish,
  activeLang,
  defaultLocale,
  draftStatuses,
  editorMode,
  mobilePane,
  showCopyLayoutBtn,
  showSetDefaultBtn,
  showClearDraftBtn,
  statusLabelFor,
  onOpenMyPosts,
  onSaveEdit,
  onSubmitPublish,
  onSelectLang,
  onSwitchEditorMode,
  onImportJsonFile,
  onCopyLayoutFromDefault,
  onSetAsDefault,
  onClearActiveDraft,
  onChangeMobilePane,
}: PostEditorToolbarProps) {
  const { t } = useTranslation();
  const jsonImportInputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <div className="workspace-header">
        <div className="workspace-header-editor">
          <div className="pane-heading">
            <PenLine className="pane-icon" aria-hidden="true" />
            <span className="pane-title">{t('pages.newPost.editor')}</span>
          </div>
          <div className="editor-meta" aria-live="polite">
            <span className="word-count">{wordCountLabel}</span>
            <span
              className={`status-badge ${
                isReadyStatus ? 'status-badge--ready' : 'status-badge--draft'
              }`}
            >
              <span className="status-dot" aria-hidden="true" />
              {mode === 'edit'
                ? isReadyStatus
                  ? t('pages.editPost.readyToSave')
                  : t('pages.newPost.draft')
                : isReadyStatus
                  ? t('pages.newPost.readyToPublish')
                  : t('pages.newPost.draft')}
            </span>
          </div>
        </div>
        <div className="workspace-header-preview">
          <div className="pane-heading preview-heading-desktop">
            <Eye className="pane-icon" aria-hidden="true" />
            <span className="pane-title">{t('pages.newPost.livePreview')}</span>
          </div>
          <div className="flex items-center gap-2">
            {mode === 'create' && (
              <button
                type="button"
                onClick={onOpenMyPosts}
                className="inline-flex h-9 min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border border-foreground/25 bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-primary hover:bg-primary/10 hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('pages.newPost.myPostsBtn')}</span>
              </button>
            )}
            {mode === 'edit' ? (
              <button
                type="button"
                className="publish-btn"
                disabled={isSubmitting}
                onClick={onSaveEdit}
              >
                <Save className="publish-btn-icon" aria-hidden="true" />
                <span>
                  {isSubmitting
                    ? t('pages.editPost.savingChanges')
                    : t('pages.editPost.saveChanges')}
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="publish-btn"
                disabled={disabledPublish}
                onClick={onSubmitPublish}
                title={
                  disabledPublish
                    ? t('pages.newPost.writeContentFirst')
                    : t('pages.newPost.publish')
                }
              >
                <Send className="publish-btn-icon" aria-hidden="true" />
                <span>{t('pages.newPost.publish')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="lang-tabs-bar">
        <div
          className="lang-tabs-list"
          role="tablist"
          aria-label={t('pages.newPost.languagesLabel')}
        >
          {POST_LOCALES.map((loc) => {
            const meta = POST_LOCALE_META[loc];
            const isActive = activeLang === loc;
            const isDefault = defaultLocale === loc;
            const status = draftStatuses[loc];

            return (
              <button
                key={loc}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectLang(loc)}
                className={`lang-tab ${isActive ? 'lang-tab--active' : ''} lang-tab--${status}`}
              >
                <span
                  className={`lang-tab-dot lang-tab-dot--${status}`}
                  title={statusLabelFor(status)}
                  aria-hidden="true"
                />
                <span className="lang-tab-code">{meta.shortLabel}</span>
                <span className="lang-tab-native">{meta.nativeLabel}</span>
                {isDefault && (
                  <span className="lang-tab-default-pill">
                    {t('pages.newPost.defaultBadge')}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="lang-tabs-actions">
          <div
            className="editor-mode-switch"
            role="group"
            aria-label={t('pages.newPost.editor')}
          >
            <button
              id="editor-mode-visual"
              type="button"
              aria-pressed={editorMode === 'visual'}
              onClick={() => onSwitchEditorMode('visual')}
              className={`editor-mode-btn ${
                editorMode === 'visual' ? 'editor-mode-btn--active' : ''
              }`}
            >
              {t('pages.newPost.editorModeVisual')}
            </button>
            <button
              id="editor-mode-html"
              type="button"
              aria-pressed={editorMode === 'html'}
              onClick={() => onSwitchEditorMode('html')}
              className={`editor-mode-btn ${
                editorMode === 'html' ? 'editor-mode-btn--active' : ''
              }`}
            >
              <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('pages.newPost.editorModeHtml')}</span>
            </button>
          </div>

          <button
            id="post-json-import-btn"
            type="button"
            onClick={() => jsonImportInputRef.current?.click()}
            className="lang-action-btn"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('pages.newPost.importJson')}</span>
          </button>
          <input
            ref={jsonImportInputRef}
            id="post-json-import-input"
            type="file"
            accept=".json,application/json"
            onChange={onImportJsonFile}
            className="sr-only"
            aria-label={t('pages.newPost.importJson')}
          />

          {showCopyLayoutBtn && (
            <button
              type="button"
              onClick={onCopyLayoutFromDefault}
              className="lang-action-btn"
            >
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {t('pages.newPost.copyLayoutFrom', {
                  lang: POST_LOCALE_META[defaultLocale].shortLabel,
                })}
              </span>
            </button>
          )}

          {showSetDefaultBtn && (
            <button
              type="button"
              onClick={onSetAsDefault}
              className="lang-action-btn"
            >
              <Star className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('pages.newPost.setAsDefault')}</span>
            </button>
          )}

          {showClearDraftBtn && (
            <button
              type="button"
              onClick={onClearActiveDraft}
              className="lang-action-btn lang-action-btn--danger"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {t('pages.newPost.clearLangDraft', {
                  lang: POST_LOCALE_META[activeLang].shortLabel,
                })}
              </span>
            </button>
          )}
        </div>
      </div>

      <div
        className="mobile-pane-switcher"
        role="group"
        aria-label={t('pages.newPost.editor')}
      >
        <button
          type="button"
          aria-pressed={mobilePane === 'editor'}
          onClick={() => onChangeMobilePane('editor')}
          className={`mobile-pane-tab ${
            mobilePane === 'editor' ? 'mobile-pane-tab--active' : ''
          }`}
        >
          <PenLine className="pane-icon" aria-hidden="true" />
          <span>{t('pages.newPost.editor')}</span>
        </button>
        <button
          type="button"
          aria-pressed={mobilePane === 'preview'}
          onClick={() => onChangeMobilePane('preview')}
          className={`mobile-pane-tab ${
            mobilePane === 'preview' ? 'mobile-pane-tab--active' : ''
          }`}
        >
          <Eye className="pane-icon" aria-hidden="true" />
          <span>{t('pages.newPost.livePreview')}</span>
        </button>
      </div>
    </>
  );
}
