import { useNavigate, useRouter } from '@tanstack/react-router';
import type React from 'react';
import { useState } from 'react';

import { Cookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';
import { invalidatePostsClientCache } from '@/lib/posts-client-cache';

import {
  createPostRequest,
  deletePostRequest,
  updatePostRequest,
} from '@/requests/posts';
import { invalidatePostCachesFn } from '@/server/loaders';
import { getDeletePostErrorMessage } from '@/utils/delete-post-error';
import { isApiError } from '@/utils/error';
import {
  getPostEditRef,
  POST_DELETED_FLASH_KEY,
  POST_UPDATED_FLASH_KEY,
} from '@/utils/post-ownership';

import {
  formatLocaleDisplay,
  isAuthError,
  normalizeCategories,
} from './helpers';
import type {
  PostDialogState,
  PublishModalState,
  SharedPostMeta,
  ValidatedPostPayload,
} from './types';

import type { IPostItemDetail, PostLocale } from '@/types/model/posts';

interface UsePostSubmissionParams {
  blogId: string;
  loadedPost: IPostItemDetail | null;
  viewerUserId: string | null | undefined;
  defaultLocale: PostLocale;
  defaultHasBody: boolean;
  disabledPublish: boolean;
  sharedMeta: SharedPostMeta;
  deletePostTitle: string;
  errorBannerRef: React.RefObject<HTMLDivElement | null>;
  setActiveLang: (loc: PostLocale) => void;
  setFormError: (msg: string) => void;
  showToast: (kind: 'error' | 'info', message: string) => void;
  redirectToLogin: () => void;
  findPartialSecondaryLocale: () => PostLocale | null;
  validateAndBuildTranslations: () =>
    | ({ ok: true } & ValidatedPostPayload)
    | { ok: false; message: string; focusLocale: PostLocale };
  resetCreateForm: () => void;
}

export function usePostSubmission({
  blogId,
  loadedPost,
  viewerUserId,
  defaultLocale,
  defaultHasBody,
  disabledPublish,
  sharedMeta,
  deletePostTitle,
  errorBannerRef,
  setActiveLang,
  setFormError,
  showToast,
  redirectToLogin,
  findPartialSecondaryLocale,
  validateAndBuildTranslations,
  resetCreateForm,
}: UsePostSubmissionParams) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [dialogList, setDialogList] = useState<PostDialogState>({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'OK',
    cancelBtn: 'Cancel',
    onSubmit: () => {},
    onCancel: () => {},
  });
  const [modalList, setModalList] = useState<PublishModalState>({
    visible: false,
    title: '',
    submitBtn: 'Create',
    cancelBtn: 'Cancel',
  });

  const handleCancelDialog = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const submitHandler = () => {
    if (disabledPublish) return;
    setFormError('');

    const partialLocale = findPartialSecondaryLocale();
    if (partialLocale) {
      const msg = t('pages.newPost.partialTranslationError', {
        lang: formatLocaleDisplay(partialLocale),
      });
      setActiveLang(partialLocale);
      setFormError(msg);
      showToast('error', msg);
      return;
    }

    if (!defaultHasBody) {
      const msg = t('pages.newPost.defaultLangRequired', {
        lang: formatLocaleDisplay(defaultLocale),
      });
      setActiveLang(defaultLocale);
      setFormError(msg);
      showToast('error', msg);
      return;
    }

    setModalList((prev) => ({
      ...prev,
      visible: true,
      title: t('pages.newPost.modalTitle'),
      submitBtn: t('pages.newPost.publish'),
      cancelBtn: t('common.cancel'),
    }));
  };

  const handleCancelModal = () => {
    if (isSubmitting) return;
    setFormError('');
    setModalList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const postNewBlog = async (validated: ValidatedPostPayload) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setFormError('');
    setModalList((prev) => ({
      ...prev,
      submitBtn: t('pages.newPost.publishing'),
    }));

    const browserCookies = new Cookies();
    const payload = {
      user_id: viewerUserId || browserCookies.get('userId') || undefined,
      defaultLocale: validated.defaultLocale,
      title: validated.title,
      description: validated.description,
      content: validated.content,
      translations: validated.translations,
      categories: normalizeCategories(sharedMeta.categoryList),
      image: sharedMeta.image.trim(),
      status: 1,
    };

    try {
      const response = await createPostRequest(payload);
      const createdSlug = response?.post?.slug
        ? String(response.post.slug).trim()
        : '';
      const createdId = response?.post?.id
        ? String(response.post.id).trim()
        : '';
      const createdRef = createdSlug || createdId;
      const affectedRefs = [createdSlug, createdId].filter(Boolean);

      invalidatePostsClientCache(affectedRefs);
      try {
        await invalidatePostCachesFn({
          data: {
            newSlug: createdSlug || undefined,
            postId: createdId || undefined,
            slugs: affectedRefs,
          },
        });
      } catch {
        // Never block publishing UX on best-effort server cache purge
      }

      setModalList((prev) => ({
        ...prev,
        visible: false,
        submitBtn: t('pages.newPost.publish'),
      }));
      resetCreateForm();
      await router.invalidate();
      setDialogList({
        title: t('pages.newPost.publishedTitle'),
        visible: true,
        message: response?.message || t('pages.newPost.publishedSuccess'),
        cancelBtn: createdRef ? t('common.close') : '',
        submitBtn: createdRef ? t('pages.newPost.viewPost') : 'OK',
        onSubmit: () => {
          handleCancelDialog();
          if (createdRef) {
            void navigate({
              to: '/blogs/$blogId',
              params: { blogId: createdRef },
            });
          }
        },
        onCancel: handleCancelDialog,
      });
    } catch (error: unknown) {
      if (isAuthError(error)) {
        redirectToLogin();
        return;
      }
      let message = t('pages.newPost.publishError');
      if (isApiError(error) && error.message) {
        message = error.message;
      }
      setFormError(message);
      showToast('error', message);
      setModalList((prev) => ({
        ...prev,
        submitBtn: t('pages.newPost.publish'),
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (isSubmitting || !loadedPost) return;

    const validated = validateAndBuildTranslations();
    if (!validated.ok) {
      setActiveLang(validated.focusLocale);
      setFormError(validated.message);
      showToast('error', validated.message);
      errorBannerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    const targetRef = getPostEditRef(loadedPost) || blogId.trim();
    const oldSlug = loadedPost.slug?.trim() || '';
    const postId = String(
      loadedPost.id || loadedPost._id || loadedPost.post_id || '',
    ).trim();
    const cleanedCategories = normalizeCategories(sharedMeta.categoryList);

    try {
      const response = await updatePostRequest(targetRef, {
        defaultLocale: validated.defaultLocale,
        title: validated.title,
        description: validated.description,
        content: validated.content,
        translations: validated.translations,
        categories: cleanedCategories,
        image: sharedMeta.image.trim(),
      });

      const canonicalSlug =
        response?.post?.slug?.trim() || loadedPost.slug?.trim() || targetRef;
      const updatedId = String(
        response?.post?.id || response?.post?._id || postId,
      ).trim();
      const affectedRefs = [
        oldSlug,
        canonicalSlug,
        updatedId,
        postId,
        blogId.trim(),
        targetRef,
      ].filter(Boolean);

      invalidatePostsClientCache(affectedRefs);
      try {
        await invalidatePostCachesFn({
          data: {
            oldSlug: oldSlug || undefined,
            newSlug: canonicalSlug || undefined,
            postId: updatedId || undefined,
            slugs: affectedRefs,
          },
        });
      } catch {
        // Never block edit completion navigation on best-effort server cache purge
      }

      try {
        window.sessionStorage.setItem(POST_UPDATED_FLASH_KEY, canonicalSlug);
      } catch {
        // Ignore storage errors in restricted environments
      }

      await router.invalidate();
      void navigate({
        to: '/blogs/$blogId',
        params: { blogId: canonicalSlug },
        replace: true,
      });
    } catch (error: unknown) {
      if (isAuthError(error)) {
        redirectToLogin();
        return;
      }
      const message =
        isApiError(error) && error.message
          ? error.message
          : t('pages.editPost.updateError');
      setFormError(message);
      showToast('error', message);
      errorBannerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitModal = () => {
    const validated = validateAndBuildTranslations();
    if (!validated.ok) {
      if (validated.focusLocale !== defaultLocale) {
        setModalList((prev) => ({ ...prev, visible: false }));
        setActiveLang(validated.focusLocale);
      }
      setFormError(validated.message);
      showToast('error', validated.message);
      return;
    }

    if (normalizeCategories(sharedMeta.categoryList).length === 0) {
      const msg = t('pages.newPost.categoriesRequired');
      setFormError(msg);
      showToast('error', msg);
      return;
    }

    if (!sharedMeta.image.trim()) {
      const msg = t('pages.newPost.coverImageRequired');
      setFormError(msg);
      showToast('error', msg);
      return;
    }

    void postNewBlog(validated);
  };

  const handleConfirmDelete = async () => {
    if (isDeleting || isSubmitting || !loadedPost) return;
    const targetRef = getPostEditRef(loadedPost) || blogId.trim();
    if (!targetRef) return;

    const oldSlug = loadedPost.slug?.trim() || '';
    const postId = String(
      loadedPost.id || loadedPost._id || loadedPost.post_id || '',
    ).trim();

    setIsDeleting(true);
    setDeleteError('');

    try {
      const res = await deletePostRequest(targetRef);
      const affectedRefs = [
        oldSlug,
        res?.slug,
        postId,
        res?.postId,
        blogId.trim(),
        targetRef,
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
        // Never block delete completion navigation on best-effort server cache purge
      }

      const localizedTitle =
        deletePostTitle.trim() || loadedPost.title?.trim() || '';
      try {
        window.sessionStorage.setItem(POST_DELETED_FLASH_KEY, localizedTitle);
      } catch {
        // Ignore storage errors in restricted environments
      }
      setDeleteDialogOpen(false);
      await router.invalidate();
      await navigate({ to: '/', replace: true });
    } catch (error: unknown) {
      if (isAuthError(error)) {
        setDeleteDialogOpen(false);
        redirectToLogin();
        return;
      }
      setDeleteError(getDeletePostErrorMessage(error, t));
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    isSubmitting,
    dialogList,
    modalList,
    deleteDialogOpen,
    isDeleting,
    deleteError,
    setDeleteDialogOpen,
    setDeleteError,
    submitHandler,
    handleCancelModal,
    handleSubmitModal,
    handleSaveEdit,
    handleConfirmDelete,
  };
}
