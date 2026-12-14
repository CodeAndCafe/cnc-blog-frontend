'use client';

import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import {
  ArrowLeft,
  Eye,
  FileText,
  Lock,
  PenLine,
  RotateCcw,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Cookies, useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';

import { hasAuthSession } from '@/lib/auth-guard';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import BaseDialog from '@/components/base/BaseDialog';
import NewBaseDialog from '@/components/base/NewBaseDialog';
import MyPostsDrawer from '@/components/posts/MyPostsDrawer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import UploadImage from '@/components/uploadImage';

import { getCategoriesRequest } from '@/requests/common/categories';
import { uploadImageRequest } from '@/requests/common/uploadImg';
import {
  createPostRequest,
  getPostDetailRequest,
  updatePostRequest,
} from '@/requests/posts';
import { clearAuthCookies } from '@/utils/auth';
import { isApiError } from '@/utils/error';
import {
  canEditPost,
  getPostEditRef,
  POST_UPDATED_FLASH_KEY,
} from '@/utils/post-ownership';

import type { IPostItemDetail } from '@/types/model/posts';

const ReactQuillLazy = React.lazy(() => import('react-quill'));

export interface PostEditorProps {
  mode: 'create' | 'edit';
  blogId?: string;
}

type LoadErrorKind = 'none' | 'not_found' | 'forbidden' | 'error';

function QuillLoadingFallback() {
  const { t } = useTranslation();
  return (
    <div className="flex w-full items-center justify-center gap-2 p-20 text-sm text-[var(--color-05)]">
      <Spinner />
      <span>{t('common.loading')}</span>
    </div>
  );
}

function getApiErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const obj = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown; data?: { status?: unknown } };
  };
  const raw =
    obj.status ??
    obj.statusCode ??
    obj.response?.status ??
    obj.response?.data?.status;
  const num = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function isAuthError(error: unknown): boolean {
  const status = getApiErrorStatus(error);
  if (status === 401) return true;
  if (isApiError(error) && error.message) {
    const lower = error.message.toLowerCase();
    return (
      lower.includes('token is missing') ||
      lower.includes('token is expired') ||
      lower.includes('not authorized')
    );
  }
  return false;
}

function normalizeCategories(items: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned;
}

export default function PostEditor({ mode, blogId = '' }: PostEditorProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
  const viewer = useAuthViewer();
  const [cookies] = useCookies(['accessToken', 'ssoToken', 'refreshToken']);

  const [mounted, setMounted] = useState(false);
  const [sessionReady, setSessionReady] = useState(mode === 'create');
  const [loadedPost, setLoadedPost] = useState<IPostItemDetail | null>(null);
  const [isLoadingPost, setIsLoadingPost] = useState(mode === 'edit');
  const [loadErrorKind, setLoadErrorKind] = useState<LoadErrorKind>('none');
  const [loadErrorMessage, setLoadErrorMessage] = useState('');

  const [itemModal, setItemModal] = useState<{
    title: string;
    description: string;
    image: string;
    categoryList: string[];
  }>({
    title: '',
    description: '',
    image: '',
    categoryList: [],
  });
  const [category, setCategory] = useState<string>('');
  const [categoryMenu, setCategorymenu] = useState<string[]>([]);
  const [categoryDisable, setCategoryDisable] = useState(false);
  const [content, setContent] = useState('');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [disabledPublish, setDisabledPublish] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [myPostsOpen, setMyPostsOpen] = useState(false);

  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'OK',
    cancelBtn: 'Cancel',
    onSubmit: () => {},
    onCancel: () => {},
  });
  const [modalList, setModalList] = useState({
    visible: false,
    title: '',
    submitBtn: 'Create',
    cancelBtn: 'Cancel',
  });

  const errorBannerRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const viewerRef = useRef(viewer);
  const tRef = useRef(t);

  useEffect(() => {
    viewerRef.current = viewer;
  }, [viewer]);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    setMounted(true);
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
      setItemModal({
        title: fetched.title || '',
        description: fetched.description || '',
        image: fetched.image || '',
        categoryList: Array.isArray(fetched.categories)
          ? normalizeCategories(fetched.categories)
          : [],
      });
      setContent(fetched.content || '');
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
  }, [mode, sessionReady, blogId, redirectToLogin]);

  useEffect(() => {
    if (mode === 'edit' && mounted && sessionReady && blogId.trim()) {
      void loadExistingPost();
    }
  }, [mode, mounted, sessionReady, blogId, loadExistingPost]);

  const handleContentChange = useCallback(
    (value: string, _delta?: unknown, source?: string) => {
      if (value === '<p><br></p>' || value === '') {
        // Avoid wiping pre-filled content during silent/API Quill initialization
        if (source === 'user' || mode === 'create') {
          setContent('');
        }
      } else {
        setContent(value);
      }
    },
    [mode],
  );

  const getImage = useCallback(() => {
    const input: HTMLInputElement = document.createElement('input');
    input.setAttribute('type', 'file');
    input.setAttribute('accept', 'image/*');
    input.click();

    input.onchange = async () => {
      if (!input.files || input.files.length === 0) return;
      const file: File | undefined = input.files[0];
      if (file) {
        try {
          const dataBody = new FormData();
          dataBody.append('file', file);
          dataBody.append('FileName', file.name);
          const response = await uploadImageRequest(dataBody);
          const filePath = response?.data?.filePath;
          if (!filePath) return;
          const editor = document.querySelector(
            '#quillId .ql-container .ql-editor',
          );
          const imageElement = document.createElement('img');
          imageElement.src = filePath;
          editor?.appendChild(imageElement);
        } catch (error: unknown) {
          const message =
            isApiError(error) && error.message
              ? error.message
              : t('errors.genericTitle');
          setFormError(message);
        }
      }
    };
  }, [t]);

  const quillModules = useMemo(
    () => ({
      toolbar: {
        container: [
          ['bold', 'italic', 'underline', 'strike'],
          ['blockquote', 'code-block'],
          [{ header: [2, 3, 4, false] }],
          [{ list: 'ordered' }, { list: 'bullet' }, { list: 'check' }],
          ['link', 'image', 'video', 'formula'],
          [{ script: 'sub' }, { script: 'super' }],
          [{ indent: '-1' }, { indent: '+1' }],
          [{ direction: 'rtl' }],
          [{ size: ['small', false, 'large', 'huge'] }],
          [{ color: [] }, { background: [] }],
          [{ font: [] }],
          [{ align: [] }],
          ['clean'],
        ],
        handlers: {
          image: getImage,
        },
      },
      clipboard: {
        matchVisual: false,
      },
    }),
    [getImage],
  );

  const hasContent = useMemo(() => {
    const trimmed = content.trim();
    return trimmed.length > 0 && trimmed !== '<p><br></p>';
  }, [content]);

  const wordCount = useMemo(() => {
    if (!content) return 0;
    const plainText = content
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!plainText) return 0;
    return plainText.split(' ').filter(Boolean).length;
  }, [content]);

  const wordCountLabel = t('pages.newPost.words', { count: wordCount });

  useEffect(() => {
    setDisabledPublish(!hasContent);
  }, [hasContent]);

  useEffect(() => {
    setCategoryDisable(itemModal.categoryList.length >= 5);
  }, [itemModal.categoryList]);

  useEffect(() => {
    const trimmed = category.trim();
    if (!trimmed) {
      setCategorymenu([]);
      return;
    }

    let cancelled = false;
    getCategoriesRequest(trimmed)
      .then((response) => {
        if (cancelled) return;
        const list = Array.isArray(response) ? response : [];
        if (itemModal.categoryList.length > 0) {
          const existing = new Set(
            itemModal.categoryList.map((c) => c.toLowerCase()),
          );
          setCategorymenu(
            list.filter(
              (item: string) =>
                typeof item === 'string' && !existing.has(item.toLowerCase()),
            ),
          );
        } else {
          setCategorymenu(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCategorymenu([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [category, itemModal.categoryList]);

  const clearModalItem = () => {
    setItemModal({
      title: '',
      description: '',
      image: '',
      categoryList: [],
    });
    setCategory('');
    setFormError('');
  };

  const handleCancelDialog = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const submitHandler = () => {
    if (disabledPublish) return;
    setFormError('');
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

  const postNewBlog = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setFormError('');
    setModalList((prev) => ({
      ...prev,
      submitBtn: t('pages.newPost.publishing'),
    }));

    const browserCookies = new Cookies();
    const payload = {
      user_id: viewer.userId || browserCookies.get('userId'),
      title: itemModal.title.trim(),
      content,
      categories: normalizeCategories(itemModal.categoryList),
      description: itemModal.description.trim(),
      image: itemModal.image.trim(),
      status: 1,
    };

    try {
      const response = await createPostRequest(payload);
      setModalList((prev) => ({
        ...prev,
        visible: false,
        submitBtn: t('pages.newPost.publish'),
      }));
      clearModalItem();
      setContent('');
      await router.invalidate();
      const createdSlug = response?.post?.slug || response?.post?.id;
      setDialogList({
        title: t('pages.newPost.publishedTitle'),
        visible: true,
        message: response?.message || t('pages.newPost.publishedSuccess'),
        cancelBtn: createdSlug ? t('common.close') : '',
        submitBtn: createdSlug ? t('pages.newPost.viewPost') : 'OK',
        onSubmit: () => {
          handleCancelDialog();
          if (createdSlug) {
            void navigate({
              to: '/blogs/$blogId',
              params: { blogId: String(createdSlug) },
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

    const trimmedTitle = itemModal.title.trim();
    const trimmedDescription = itemModal.description.trim();

    if (!trimmedTitle) {
      setFormError(t('pages.editPost.titleRequired'));
      errorBannerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    if (!trimmedDescription) {
      setFormError(t('pages.editPost.descriptionRequired'));
      errorBannerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    if (!hasContent) {
      setFormError(t('pages.editPost.contentRequired'));
      errorBannerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    const targetRef = getPostEditRef(loadedPost) || blogId.trim();
    const cleanedCategories = normalizeCategories(itemModal.categoryList);

    try {
      const response = await updatePostRequest(targetRef, {
        title: trimmedTitle,
        description: trimmedDescription,
        content,
        categories: cleanedCategories,
        image: itemModal.image.trim(),
      });

      const canonicalSlug =
        response?.post?.slug?.trim() || loadedPost.slug?.trim() || targetRef;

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
      errorBannerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  function validateCreatePayload(payload: object) {
    for (const [key, value] of Object.entries(payload)) {
      if (
        value === undefined ||
        value === null ||
        value === '' ||
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0)
      ) {
        return `The value of [${key}] cannot be empty.`;
      }
    }
    return;
  }

  const handleSubmitModal = () => {
    const validationError = validateCreatePayload(itemModal);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    void postNewBlog();
  };

  const handleChangeTitle = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setItemModal((prev) => ({ ...prev, title: e.target.value }));
  };

  const handleDescription = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setItemModal((prev) => ({ ...prev, description: e.target.value }));
  };

  const handleCategory = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCategory(e.target.value);
  };

  const handleAddItemCategoryMenu = (item: string) => {
    if (categoryDisable) return;
    setItemModal((prev) => ({
      ...prev,
      categoryList: normalizeCategories([...prev.categoryList, item]),
    }));
    setCategory('');
  };

  const handleAddCurrentCategory = () => {
    const trimmed = category.trim();
    if (!trimmed || categoryDisable) return;
    const exists = itemModal.categoryList.some(
      (existing) => existing.toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      setCategory('');
      return;
    }
    setItemModal((prev) => ({
      ...prev,
      categoryList: [...prev.categoryList, trimmed],
    }));
    setCategory('');
  };

  const handleCategoryKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === 'Enter' && category.trim()) {
      event.preventDefault();
      handleAddCurrentCategory();
    }
  };

  const deleteCategory = (index: number) => {
    const updatedCategoryList = [...itemModal.categoryList];
    updatedCategoryList.splice(index, 1);
    setItemModal((prev) => ({ ...prev, categoryList: updatedCategoryList }));
  };

  const handleUploadImage = async (file: string) => {
    setItemModal((prev) => ({ ...prev, image: file }));
  };

  const backToPostRef =
    loadedPost?.slug?.trim() || loadedPost?.id?.trim() || blogId.trim();

  // Edit mode loading / error / forbidden states
  if (mode === 'edit') {
    if (!mounted || !sessionReady || isLoadingPost) {
      return (
        <div className="new-post">
          <main className="new-post-container gap-5">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-8 w-44 rounded-lg" />
              <Skeleton className="h-9 w-36 rounded-full" />
            </div>
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-[420px] w-full rounded-2xl" />
          </main>
        </div>
      );
    }

    if (loadErrorKind !== 'none' || !loadedPost) {
      const isForbidden = loadErrorKind === 'forbidden';
      const isNotFound = loadErrorKind === 'not_found';
      return (
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-4 py-14 text-center sm:px-6 sm:py-20">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-[var(--color-01)]">
            {isForbidden
              ? t('pages.editPost.forbiddenTitle')
              : isNotFound
                ? t('pages.editPost.notFoundTitle')
                : t('errors.genericTitle')}
          </h1>
          <p className="max-w-md break-words text-sm text-[var(--color-05)]">
            {loadErrorMessage ||
              (isForbidden
                ? t('pages.editPost.forbiddenDesc')
                : t('pages.editPost.loadError'))}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {loadErrorKind === 'error' && (
              <Button
                type="button"
                onClick={() => void loadExistingPost()}
                className="min-h-[44px] gap-2"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.retry')}</span>
              </Button>
            )}
            {backToPostRef && isForbidden && (
              <Button asChild variant="outline" className="min-h-[44px] gap-2">
                <Link to="/blogs/$blogId" params={{ blogId: backToPostRef }}>
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('pages.editPost.backToPost')}</span>
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" className="min-h-[44px] gap-2">
              <Link to="/">
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('pages.posts.back_to_all')}</span>
              </Link>
            </Button>
          </div>
        </main>
      );
    }
  }

  const editorMountKey =
    mode === 'edit' && loadedPost
      ? `edit-${loadedPost.id || loadedPost.slug || blogId}`
      : 'create-post';

  return (
    <div className={`new-post ${mode === 'edit' ? 'new-post--edit' : ''}`}>
      <main className="new-post-container">
        {mode === 'edit' && loadedPost && (
          <section className="edit-post-details">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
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
                <p className="text-xs text-[var(--color-05)] sm:text-sm">
                  {t('pages.editPost.slugPreservedHint')}{' '}
                  <code className="rounded bg-foreground/10 px-1.5 py-0.5 text-xs font-medium text-[var(--color-01)]">
                    /blogs/{loadedPost.slug || backToPostRef}
                  </code>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                  disabled={isSubmitting}
                  onClick={() => void handleSaveEdit()}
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

            <div className="grid grid-cols-1 gap-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-post-title"
                    className="block text-sm font-semibold text-[var(--color-01)]"
                  >
                    {t('pages.newPost.postTitle')}
                  </label>
                  <Input
                    id="edit-post-title"
                    value={itemModal.title}
                    placeholder={t('pages.newPost.postTitlePlaceholder')}
                    onChange={handleChangeTitle}
                    className="bg-[var(--color-11)] text-base font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-post-description"
                    className="block text-sm font-semibold text-[var(--color-01)]"
                  >
                    {t('pages.newPost.description')}
                  </label>
                  <Textarea
                    id="edit-post-description"
                    value={itemModal.description}
                    placeholder={t('pages.newPost.descriptionPlaceholder')}
                    onChange={handleDescription}
                    rows={3}
                    className="bg-[var(--color-11)] text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="edit-post-category"
                    className="block text-sm font-semibold text-[var(--color-01)]"
                  >
                    {t('pages.newPost.categories')}
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="edit-post-category"
                      ref={categoryRef}
                      disabled={categoryDisable}
                      value={category}
                      placeholder={t('pages.newPost.categoryPlaceholder')}
                      onChange={handleCategory}
                      onKeyDown={handleCategoryKeyDown}
                      className="min-w-0 flex-1 bg-[var(--color-11)]"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={categoryDisable || !category.trim()}
                      onClick={handleAddCurrentCategory}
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
                          onClick={() => handleAddItemCategoryMenu(item)}
                        >
                          {item}
                        </Button>
                      ))}
                    </div>
                  )}

                  {itemModal.categoryList.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {itemModal.categoryList.map((item, index) => (
                        <span
                          key={`${item}-${index}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 py-1 pl-3 pr-1.5 text-xs font-semibold text-[var(--color-02)]"
                        >
                          <span>{item}</span>
                          <button
                            type="button"
                            aria-label={t('common.delete')}
                            onClick={() => deleteCategory(index)}
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-3 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--color-01)]">
                    {t('pages.newPost.coverImage')}
                  </span>
                  {itemModal.image.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setItemModal((prev) => ({ ...prev, image: '' }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('pages.newPost.removeImage')}</span>
                    </button>
                  )}
                </div>

                <UploadImage
                  classCustom="h-[160px] w-full rounded-xl sm:h-[185px]"
                  value={itemModal.image}
                  onChange={handleUploadImage}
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
                    value={itemModal.image}
                    placeholder={t('pages.editPost.coverUrlPlaceholder')}
                    onChange={(e) =>
                      setItemModal((prev) => ({
                        ...prev,
                        image: e.target.value,
                      }))
                    }
                    className="bg-[var(--color-11)] text-xs"
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="editor-newsletter">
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
                    hasContent ? 'status-badge--ready' : 'status-badge--draft'
                  }`}
                >
                  <span className="status-dot" aria-hidden="true" />
                  {mode === 'edit'
                    ? hasContent
                      ? t('pages.editPost.readyToSave')
                      : t('pages.newPost.draft')
                    : hasContent
                      ? t('pages.newPost.readyToPublish')
                      : t('pages.newPost.draft')}
                </span>
              </div>
            </div>
            <div className="workspace-header-preview">
              <div className="pane-heading preview-heading-desktop">
                <Eye className="pane-icon" aria-hidden="true" />
                <span className="pane-title">
                  {t('pages.newPost.livePreview')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {mode === 'create' && (
                  <button
                    type="button"
                    onClick={() => setMyPostsOpen(true)}
                    className="inline-flex h-9 min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border border-foreground/25 bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-primary hover:bg-primary/10 hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <FileText
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{t('pages.newPost.myPostsBtn')}</span>
                  </button>
                )}
                {mode === 'edit' ? (
                  <button
                    type="button"
                    className="publish-btn"
                    disabled={isSubmitting}
                    onClick={() => void handleSaveEdit()}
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
                    onClick={submitHandler}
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
          <div
            className="mobile-pane-switcher"
            role="group"
            aria-label={t('pages.newPost.editor')}
          >
            <button
              type="button"
              aria-pressed={mobilePane === 'editor'}
              onClick={() => setMobilePane('editor')}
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
              onClick={() => setMobilePane('preview')}
              className={`mobile-pane-tab ${
                mobilePane === 'preview' ? 'mobile-pane-tab--active' : ''
              }`}
            >
              <Eye className="pane-icon" aria-hidden="true" />
              <span>{t('pages.newPost.livePreview')}</span>
            </button>
          </div>
          <div className={`edit-post edit-post--mobile-${mobilePane}`}>
            <div className="editor-pane">
              {mounted ? (
                <Suspense fallback={<QuillLoadingFallback />}>
                  <ReactQuillLazy
                    key={editorMountKey}
                    id="quillId"
                    value={content}
                    onChange={handleContentChange}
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
                  <span className="pane-title">
                    {t('pages.newPost.livePreview')}
                  </span>
                </div>
              </div>
              {hasContent ? (
                <div
                  className="ql-editor preview-body w-full"
                  dangerouslySetInnerHTML={{ __html: content }}
                />
              ) : (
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
              )}
            </div>
          </div>
        </div>
      </main>

      {mode === 'create' && (
        <>
          <BaseDialog
            dialogList={modalList}
            onSubmit={handleSubmitModal}
            onCancel={handleCancelModal}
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
                <div className="title">{t('pages.newPost.postTitle')}</div>
                <Textarea
                  ref={textAreaRef}
                  value={itemModal.title}
                  placeholder={t('pages.newPost.postTitlePlaceholder')}
                  onChange={handleChangeTitle}
                  className="title-input"
                />
              </div>
              <div className="content">
                <div className="title">{t('pages.newPost.description')}</div>
                <Textarea
                  value={itemModal.description}
                  placeholder={t('pages.newPost.descriptionPlaceholder')}
                  onChange={handleDescription}
                  className="title-input text-area"
                />
              </div>
              <div className="content">
                <div className="title">{t('pages.newPost.categories')}</div>
                <div className="flex items-center gap-2">
                  <Input
                    ref={categoryRef}
                    disabled={categoryDisable}
                    value={category}
                    placeholder={t('pages.newPost.categoryPlaceholder')}
                    onChange={handleCategory}
                    onKeyDown={handleCategoryKeyDown}
                    className="title-input text-area min-w-0 flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={categoryDisable || !category.trim()}
                    onClick={handleAddCurrentCategory}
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
                          onClick={() => handleAddItemCategoryMenu(item)}
                        >
                          {item}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                {itemModal.categoryList.length > 0 && (
                  <div className="category-list">
                    {itemModal.categoryList.map((item, index) => (
                      <div className="category-item" key={index}>
                        <span>{item}</span>
                        <button
                          type="button"
                          aria-label={t('common.delete')}
                          onClick={() => deleteCategory(index)}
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
                  value={itemModal.image}
                  onChange={handleUploadImage}
                />
              </div>
            </div>
          </BaseDialog>
          <NewBaseDialog dialogList={dialogList} />
          <MyPostsDrawer open={myPostsOpen} onOpenChange={setMyPostsOpen} />
        </>
      )}
    </div>
  );
}
