'use client';

import { useNavigate } from '@tanstack/react-router';
import { AlertCircle, Check, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { hasAuthSession } from '@/lib/auth-guard';
import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';
import { useAuthViewer } from '@/hooks/useAuthViewer';
import { useLocale } from '@/hooks/useLocale';

import NewBaseDialog from '@/components/base/NewBaseDialog';
import DeletePostDialog from '@/components/posts/DeletePostDialog';
import MyPostsDrawer from '@/components/posts/MyPostsDrawer';

import { getPostDetailRequest } from '@/requests/posts';
import { clearAuthCookies } from '@/utils/auth';
import { isApiError } from '@/utils/error';
import { normalizePostLocale, resolveLocalizedPost } from '@/utils/post-i18n';
import { canEditPost } from '@/utils/post-ownership';

import { getApiErrorStatus, isAuthError } from './editor/helpers';
import { PostEditMetaSection } from './editor/PostEditMetaSection';
import { PostEditorContentPane } from './editor/PostEditorContentPane';
import { PostEditorToolbar } from './editor/PostEditorToolbar';
import {
  PostEditErrorView,
  PostEditLoadingSkeleton,
} from './editor/PostEditStateViews';
import { PostPublishModal } from './editor/PostPublishModal';
import type {
  DraftCompletionStatus,
  EditorToastState,
  LoadErrorKind,
  MobilePane,
  SharedPostMeta,
} from './editor/types';
import { usePostCategoryPicker } from './editor/usePostCategoryPicker';
import { usePostDrafts } from './editor/usePostDrafts';
import { usePostSubmission } from './editor/usePostSubmission';

import type { IPostItemDetail, PostLocale } from '@/types/model/posts';

export interface PostEditorProps {
  mode: 'create' | 'edit';
  blogId?: string;
}

export default function PostEditor({ mode, blogId = '' }: PostEditorProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const viewer = useAuthViewer();
  const { currentLocale } = useLocale();
  const [cookies] = useCookies(['accessToken', 'ssoToken', 'refreshToken']);

  const initialCreateLocale = normalizePostLocale(currentLocale);

  const [mounted, setMounted] = useState(false);
  const [sessionReady, setSessionReady] = useState(mode === 'create');
  const [loadedPost, setLoadedPost] = useState<IPostItemDetail | null>(null);
  const [isLoadingPost, setIsLoadingPost] = useState(mode === 'edit');
  const [loadErrorKind, setLoadErrorKind] = useState<LoadErrorKind>('none');
  const [loadErrorMessage, setLoadErrorMessage] = useState('');

  const [sharedMeta, setSharedMeta] = useState<SharedPostMeta>({
    image: '',
    categoryList: [],
  });
  const [mobilePane, setMobilePane] = useState<MobilePane>('editor');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState<EditorToastState | null>(null);
  const [myPostsOpen, setMyPostsOpen] = useState(false);

  const errorBannerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef(viewer);
  const tRef = useRef(t);
  const currentLocaleRef = useRef<PostLocale>(initialCreateLocale);

  useEffect(() => {
    viewerRef.current = viewer;
  }, [viewer]);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    currentLocaleRef.current = normalizePostLocale(currentLocale);
  }, [currentLocale]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((kind: 'error' | 'info', message: string) => {
    setToast({ kind, message });
  }, []);

  const hasClientToken = Boolean(
    cookies.accessToken || cookies.ssoToken || cookies.refreshToken,
  );

  const redirectToLogin = useCallback(() => {
    clearAuthCookies();
    const target =
      mode === 'edit' && blogId
        ? `/blogs/${encodeURIComponent(blogId)}/edit`
        : '/new-post';
    void navigate({
      to: '/login',
      search: { redirect: target },
      replace: true,
    });
  }, [mode, blogId, navigate]);

  const categoryPicker = usePostCategoryPicker(sharedMeta, setSharedMeta);

  const draftsApi = usePostDrafts({
    mode,
    initialCreateLocale,
    currentLocaleRef,
    t,
    tRef,
    setSharedMeta,
    setFormError,
    showToast,
    resetCategoryInput: categoryPicker.resetCategoryInput,
  });

  useEffect(() => {
    if (mode !== 'edit' || !mounted) return;
    if (hasClientToken) {
      setSessionReady(true);
      return;
    }

    let cancelled = false;
    void hasAuthSession()
      .then((authenticated) => {
        if (cancelled) return;
        if (authenticated) {
          setSessionReady(true);
        } else {
          redirectToLogin();
        }
      })
      .catch(() => {
        if (!cancelled) {
          redirectToLogin();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode, mounted, hasClientToken, redirectToLogin]);

  const { applyHydratedPost } = draftsApi;

  const loadExistingPost = useCallback(async () => {
    if (mode !== 'edit' || !sessionReady || !blogId.trim()) return;

    setIsLoadingPost(true);
    setLoadErrorKind('none');
    setLoadErrorMessage('');
    setFormError('');

    try {
      const fetched = await getPostDetailRequest(blogId.trim());
      if (!fetched || typeof fetched.title !== 'string') {
        setLoadedPost(null);
        setLoadErrorKind('not_found');
        setLoadErrorMessage(tRef.current('pages.editPost.notFoundDesc'));
        return;
      }

      const currentViewer = viewerRef.current;
      const hasBearerToken = Boolean(currentViewer.token);
      const viewerCanEdit =
        hasBearerToken && typeof fetched.canEdit === 'boolean'
          ? fetched.canEdit
          : canEditPost(fetched, {
              isAuthenticated: true,
              userId: currentViewer.userId,
              username: currentViewer.username,
            });

      if (!viewerCanEdit) {
        setLoadedPost(fetched);
        setLoadErrorKind('forbidden');
        setLoadErrorMessage(tRef.current('pages.editPost.forbiddenDesc'));
        return;
      }

      setLoadedPost(fetched);
      applyHydratedPost(fetched);

      const canonicalSlug = fetched.slug?.trim();
      let decodedBlogId = blogId.trim();
      try {
        decodedBlogId = decodeURIComponent(decodedBlogId).trim();
      } catch {
        // Keep raw blogId if percent-encoding is malformed
      }
      if (
        typeof window !== 'undefined' &&
        canonicalSlug &&
        decodedBlogId &&
        canonicalSlug !== decodedBlogId
      ) {
        try {
          window.history.replaceState(
            window.history.state,
            '',
            `/blogs/${encodeURIComponent(canonicalSlug)}/edit`,
          );
        } catch {
          // Ignore History API restrictions
        }
      }
    } catch (error: unknown) {
      if (isAuthError(error)) {
        redirectToLogin();
        return;
      }
      const status = getApiErrorStatus(error);
      const apiMsg = isApiError(error) && error.message ? error.message : '';
      if (status === 404) {
        setLoadErrorKind('not_found');
        setLoadErrorMessage(
          apiMsg || tRef.current('pages.editPost.notFoundDesc'),
        );
      } else if (status === 403) {
        setLoadErrorKind('forbidden');
        setLoadErrorMessage(
          apiMsg || tRef.current('pages.editPost.forbiddenDesc'),
        );
      } else {
        setLoadErrorKind('error');
        setLoadErrorMessage(apiMsg || tRef.current('pages.editPost.loadError'));
      }
      setLoadedPost(null);
    } finally {
      setIsLoadingPost(false);
    }
  }, [mode, sessionReady, blogId, redirectToLogin, applyHydratedPost]);

  useEffect(() => {
    if (mode === 'edit' && mounted && sessionReady && blogId.trim()) {
      void loadExistingPost();
    }
  }, [mode, mounted, sessionReady, blogId, loadExistingPost]);

  const canDeleteLoadedPost = useMemo(
    () =>
      mode === 'edit' &&
      Boolean(loadedPost) &&
      canEditPost(loadedPost, {
        isAuthenticated: viewer.isAuthenticated || sessionReady,
        userId: viewer.userId,
        username: viewer.username,
      }),
    [
      mode,
      loadedPost,
      viewer.isAuthenticated,
      viewer.userId,
      viewer.username,
      sessionReady,
    ],
  );

  const deletePostTitle = useMemo(() => {
    if (!loadedPost) return '';
    const resolved = resolveLocalizedPost(loadedPost, currentLocale);
    return (
      resolved.title.trim() ||
      draftsApi.drafts[draftsApi.defaultLocale].title.trim() ||
      loadedPost.title?.trim() ||
      ''
    );
  }, [loadedPost, currentLocale, draftsApi.drafts, draftsApi.defaultLocale]);

  const submission = usePostSubmission({
    blogId,
    loadedPost,
    viewerUserId: viewer.userId,
    defaultLocale: draftsApi.defaultLocale,
    defaultHasBody: draftsApi.defaultHasBody,
    disabledPublish: draftsApi.disabledPublish,
    sharedMeta,
    deletePostTitle,
    errorBannerRef,
    setActiveLang: draftsApi.setActiveLang,
    setFormError,
    showToast,
    redirectToLogin,
    findPartialSecondaryLocale: draftsApi.findPartialSecondaryLocale,
    validateAndBuildTranslations: draftsApi.validateAndBuildTranslations,
    resetCreateForm: draftsApi.resetCreateForm,
  });

  const handleUploadImage = async (file: string) => {
    setSharedMeta((prev) => ({ ...prev, image: file }));
  };

  const statusLabelFor = (status: DraftCompletionStatus): string => {
    if (status === 'complete') return t('pages.newPost.langStatusComplete');
    if (status === 'partial') return t('pages.newPost.langStatusPartial');
    return t('pages.newPost.langStatusEmpty');
  };

  const backToPostRef =
    loadedPost?.slug?.trim() || loadedPost?.id?.trim() || blogId.trim();

  if (mode === 'edit') {
    if (!mounted || !sessionReady || isLoadingPost) {
      return <PostEditLoadingSkeleton />;
    }

    if (loadErrorKind !== 'none' || !loadedPost) {
      return (
        <PostEditErrorView
          loadErrorKind={loadErrorKind}
          loadErrorMessage={loadErrorMessage}
          backToPostRef={backToPostRef}
          onRetry={() => void loadExistingPost()}
        />
      );
    }
  }

  const editorMountKey =
    mode === 'edit' && loadedPost
      ? `edit-${loadedPost.id || loadedPost.slug || blogId}`
      : 'create-post';

  const wordCountLabel = t('pages.newPost.words', {
    count: draftsApi.wordCount,
  });

  const showCopyLayoutBtn =
    draftsApi.activeLang !== draftsApi.defaultLocale &&
    !draftsApi.activeHasBody &&
    draftsApi.defaultHasBody;
  const showSetDefaultBtn =
    draftsApi.activeLang !== draftsApi.defaultLocale &&
    draftsApi.activeDraftStatus !== 'empty';
  const showClearDraftBtn =
    draftsApi.activeLang !== draftsApi.defaultLocale &&
    draftsApi.activeDraftStatus === 'partial';

  return (
    <div className={`new-post ${mode === 'edit' ? 'new-post--edit' : ''}`}>
      {toast && (
        <div
          role={toast.kind === 'error' ? 'alert' : 'status'}
          className={`fixed inset-x-4 bottom-24 z-50 flex items-center gap-2.5 rounded-xl border bg-[var(--surface-card)] px-4 py-3 text-sm font-medium text-[var(--color-01)] shadow-xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:max-w-md ${
            toast.kind === 'error'
              ? 'border-destructive/45'
              : 'border-[var(--border-subtle)]'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertCircle
              className="h-4 w-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
          ) : (
            <Check
              className="h-4 w-4 shrink-0 text-[var(--color-08)]"
              aria-hidden="true"
            />
          )}
          <span className="min-w-0 flex-1 break-words">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label={t('common.close')}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--color-01)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <main className="new-post-container">
        {mode === 'edit' && loadedPost && (
          <PostEditMetaSection
            loadedPost={loadedPost}
            backToPostRef={backToPostRef}
            drafts={draftsApi.drafts}
            defaultLocale={draftsApi.defaultLocale}
            canDeleteLoadedPost={canDeleteLoadedPost}
            isSubmitting={submission.isSubmitting}
            isDeleting={submission.isDeleting}
            formError={formError}
            errorBannerRef={errorBannerRef}
            sharedMeta={sharedMeta}
            category={categoryPicker.category}
            categoryMenu={categoryPicker.categoryMenu}
            categoryDisable={categoryPicker.categoryDisable}
            onRequestDelete={() => {
              submission.setDeleteError('');
              submission.setDeleteDialogOpen(true);
            }}
            onSaveEdit={() => void submission.handleSaveEdit()}
            onCategoryChange={categoryPicker.handleCategory}
            onCategoryKeyDown={categoryPicker.handleCategoryKeyDown}
            onAddCurrentCategory={categoryPicker.handleAddCurrentCategory}
            onAddItemCategoryMenu={categoryPicker.handleAddItemCategoryMenu}
            onDeleteCategory={categoryPicker.deleteCategory}
            onUploadImage={handleUploadImage}
            onImageUrlChange={(url) =>
              setSharedMeta((prev) => ({ ...prev, image: url }))
            }
          />
        )}

        <div className="editor-newsletter">
          <PostEditorToolbar
            mode={mode}
            wordCountLabel={wordCountLabel}
            isReadyStatus={draftsApi.isReadyStatus}
            isSubmitting={submission.isSubmitting}
            disabledPublish={draftsApi.disabledPublish}
            activeLang={draftsApi.activeLang}
            defaultLocale={draftsApi.defaultLocale}
            draftStatuses={draftsApi.draftStatuses}
            editorMode={draftsApi.editorMode}
            mobilePane={mobilePane}
            showCopyLayoutBtn={showCopyLayoutBtn}
            showSetDefaultBtn={showSetDefaultBtn}
            showClearDraftBtn={showClearDraftBtn}
            statusLabelFor={statusLabelFor}
            onOpenMyPosts={() => setMyPostsOpen(true)}
            onSaveEdit={() => void submission.handleSaveEdit()}
            onSubmitPublish={submission.submitHandler}
            onSelectLang={(loc) => {
              draftsApi.setActiveLang(loc);
              setFormError('');
            }}
            onSwitchEditorMode={draftsApi.handleSwitchEditorMode}
            onImportJsonFile={(e) => void draftsApi.handleImportJsonFile(e)}
            onCopyLayoutFromDefault={draftsApi.handleCopyLayoutFromDefault}
            onSetAsDefault={draftsApi.handleSetAsDefault}
            onClearActiveDraft={draftsApi.handleClearActiveDraft}
            onChangeMobilePane={setMobilePane}
          />

          <PostEditorContentPane
            mobilePane={mobilePane}
            activeLang={draftsApi.activeLang}
            defaultLocale={draftsApi.defaultLocale}
            activeDraft={draftsApi.activeDraft}
            deferredActiveDraft={draftsApi.deferredActiveDraft}
            deferredActiveLang={draftsApi.deferredActiveLang}
            editorMode={draftsApi.editorMode}
            editorMountKey={editorMountKey}
            quillRevision={draftsApi.quillRevision}
            mounted={mounted}
            quillModules={draftsApi.quillModules}
            onDraftFieldChange={draftsApi.handleDraftFieldChange}
            onRawHtmlChange={draftsApi.handleRawHtmlChange}
            onActiveContentChange={draftsApi.handleActiveContentChange}
          />
        </div>
      </main>

      {mode === 'create' && (
        <>
          <PostPublishModal
            modalList={submission.modalList}
            formError={formError}
            defaultLocale={draftsApi.defaultLocale}
            defaultDraft={draftsApi.defaultDraft}
            draftStatuses={draftsApi.draftStatuses}
            sharedMeta={sharedMeta}
            category={categoryPicker.category}
            categoryMenu={categoryPicker.categoryMenu}
            categoryDisable={categoryPicker.categoryDisable}
            statusLabelFor={statusLabelFor}
            onSubmit={submission.handleSubmitModal}
            onCancel={submission.handleCancelModal}
            onDraftFieldChange={draftsApi.handleDraftFieldChange}
            onCategoryChange={categoryPicker.handleCategory}
            onCategoryKeyDown={categoryPicker.handleCategoryKeyDown}
            onAddCurrentCategory={categoryPicker.handleAddCurrentCategory}
            onAddItemCategoryMenu={categoryPicker.handleAddItemCategoryMenu}
            onDeleteCategory={categoryPicker.deleteCategory}
            onUploadImage={handleUploadImage}
          />
          <NewBaseDialog dialogList={submission.dialogList} />
          <MyPostsDrawer open={myPostsOpen} onOpenChange={setMyPostsOpen} />
        </>
      )}

      {mode === 'edit' && loadedPost && canDeleteLoadedPost && (
        <DeletePostDialog
          open={submission.deleteDialogOpen}
          postTitle={deletePostTitle}
          deleting={submission.isDeleting}
          errorMessage={submission.deleteError}
          onCancel={() => {
            if (!submission.isDeleting) {
              submission.setDeleteDialogOpen(false);
              submission.setDeleteError('');
            }
          }}
          onConfirm={() => void submission.handleConfirmDelete()}
        />
      )}
    </div>
  );
}
