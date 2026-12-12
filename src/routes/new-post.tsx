import { createFileRoute } from '@tanstack/react-router';
import { Eye, PenLine, Send, X } from 'lucide-react';
import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Cookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import quillSnowCss from 'react-quill/dist/quill.snow.css?url';

import { requireAuthGuard } from '@/lib/auth-guard';

import BaseDialog from '@/components/base/BaseDialog';
import NewBaseDialog from '@/components/base/NewBaseDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import UploadImage from '@/components/uploadImage';

import { getCategoriesRequest } from '@/requests/common/categories';
import { uploadImageRequest } from '@/requests/common/uploadImg';
import { createPostRequest } from '@/requests/posts';
import newPostCss from '@/styles/new-post.scss?url';
import { isApiError } from '@/utils/error';

const ReactQuillLazy = React.lazy(() => import('react-quill'));

export const Route = createFileRoute('/new-post')({
  beforeLoad: () => requireAuthGuard('/new-post'),
  head: () => ({
    meta: [
      { title: 'New Post | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
    links: [
      { rel: 'stylesheet', href: quillSnowCss },
      { rel: 'stylesheet', href: newPostCss },
    ],
  }),
  component: NewPostPage,
});

function QuillLoadingFallback() {
  return (
    <div className="flex w-full items-center justify-center p-20">
      <Spinner />
      Loading
    </div>
  );
}

function NewPostPage() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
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

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleContentChange = async (value: string) => {
    if (value === '<p><br></p>' || value === '') {
      setContent('');
    } else {
      setContent(value);
    }
  };

  const getImage = useCallback(() => {
    const input: HTMLInputElement = document.createElement('input');
    input.setAttribute('type', 'file');
    input.setAttribute('accept', 'image/*');
    input.click();

    input.onchange = async () => {
      if (!input.files || input.files.length === 0) return;
      const file: File | undefined = input?.files[0];
      if (file) {
        const dataBody = new FormData();
        dataBody.append('file', file);
        dataBody.append('FileName', file.name);
        const response = await uploadImageRequest(dataBody);
        const editor = document.querySelector(
          '#quillId .ql-container .ql-editor',
        );
        const imageElement = document.createElement('img');
        imageElement.src = response?.data?.filePath;
        editor?.appendChild(imageElement);
      }
    };
  }, []);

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

  const inputRef = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);

  const submitHandler = async () => {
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

    const cookies = new Cookies();
    const payload = {
      user_id: cookies.get('userId'),
      title: itemModal.title.trim(),
      content: content,
      categories: itemModal.categoryList,
      description: itemModal.description.trim(),
      image: itemModal.image,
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
      setDialogList((prev) => ({
        ...prev,
        title: t('pages.newPost.publishedTitle'),
        visible: true,
        message: response.message || t('pages.newPost.publishedSuccess'),
        cancelBtn: '',
        submitBtn: 'OK',
        onSubmit: handleCancelDialog,
        onCancel: handleCancelDialog,
      }));
    } catch (error: unknown) {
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

  const clearModalItem = () => {
    setItemModal((prev) => ({
      ...prev,
      title: '',
      description: '',
      image: '',
      categoryList: [],
    }));
    setCategory('');
    setFormError('');
  };

  const handleCancelDialog = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  function validatePayload(payload: object) {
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
    const validationError = validatePayload(itemModal);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    void postNewBlog();
  };

  const handleChangeTitle = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setItemModal((prev) => ({ ...prev, title: e.target.value }));
  };

  const handleDescription = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setItemModal((prev) => ({ ...prev, description: e.target.value }));
  };

  const handleCategory = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCategory(e.target.value);
  };

  const handleAddItemCategoryMenu = (item: string) => {
    const addCategoryList = [...itemModal.categoryList, item];
    setItemModal((prev) => ({ ...prev, categoryList: addCategoryList }));
    setCategory('');
  };

  const handleAddCurrentCategory = () => {
    const trimmed = category.trim();
    if (!trimmed || categoryDisable) return;
    if (itemModal.categoryList.includes(trimmed)) {
      setCategory('');
      return;
    }
    const addCategoryList = [...itemModal.categoryList, trimmed];
    setItemModal((prev) => ({ ...prev, categoryList: addCategoryList }));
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

  useEffect(() => {
    inputRef?.current?.focus();
    textAreaRef?.current?.focus();
  }, []);

  useEffect(() => {
    setDisabledPublish(content.length > 0 ? false : true);
  }, [content]);

  useEffect(() => {
    setCategoryDisable(itemModal.categoryList?.length >= 5 ? true : false);
  }, [itemModal.categoryList]);

  useEffect(() => {
    if (!category) {
      setCategorymenu([]);
    } else {
      try {
        getCategoriesRequest(category).then((response) => {
          setCategorymenu(response);
          if (itemModal.categoryList.length > 0) {
            const filterCategory = response?.filter(
              (item: string) => !itemModal.categoryList.includes(item),
            );
            setCategorymenu(filterCategory);
          }
        });
      } catch (error) {
        console.log(error);
      }
    }
  }, [category, itemModal.categoryList]);

  const hasContent = content.trim().length > 0;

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

  return (
    <div className="new-post">
      <main className="new-post-container">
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
                  {hasContent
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
              className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-600 dark:text-red-300"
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
                {categoryMenu?.map((item, index) => (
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
                {itemModal.categoryList?.map((item, index) => (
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
              onChange={handleUploadImage}
            />
          </div>
        </div>
      </BaseDialog>
      <NewBaseDialog dialogList={dialogList} />
    </div>
  );
}
