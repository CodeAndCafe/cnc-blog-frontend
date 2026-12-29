import type React from 'react';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { TFunction } from '@/lib/i18n/engine';

import { uploadImageRequest } from '@/requests/common/uploadImg';
import { isApiError } from '@/utils/error';
import {
  hasMeaningfulHtmlContent,
  POST_LOCALE_META,
  POST_LOCALES,
} from '@/utils/post-i18n';

import {
  countDraftWords,
  createEmptyDrafts,
  formatLocaleDisplay,
  getDraftStatus,
  hydrateDraftsFromPost,
  normalizeCategories,
  parseImportedPostJson,
} from './helpers';
import { escapeHtmlAttr, hasComplexRichHtml } from './previewSanitizer';
import {
  type DraftCompletionStatus,
  type EditorMode,
  type LocaleDraftsMap,
  type SharedPostMeta,
  type ValidatedPostPayload,
  MAX_JSON_IMPORT_BYTES,
} from './types';

import type {
  IPostItemDetail,
  IPostTranslations,
  PostLocale,
} from '@/types/model/posts';

interface UsePostDraftsParams {
  mode: 'create' | 'edit';
  initialCreateLocale: PostLocale;
  currentLocaleRef: React.MutableRefObject<PostLocale>;
  t: TFunction;
  tRef: React.MutableRefObject<TFunction>;
  setSharedMeta: React.Dispatch<React.SetStateAction<SharedPostMeta>>;
  setFormError: (msg: string) => void;
  showToast: (kind: 'error' | 'info', message: string) => void;
  resetCategoryInput: () => void;
}

export function usePostDrafts({
  mode,
  initialCreateLocale,
  currentLocaleRef,
  t,
  tRef,
  setSharedMeta,
  setFormError,
  showToast,
  resetCategoryInput,
}: UsePostDraftsParams) {
  const [drafts, setDrafts] = useState<LocaleDraftsMap>(() =>
    createEmptyDrafts(),
  );
  const [activeLang, setActiveLang] = useState<PostLocale>(() =>
    mode === 'create' ? initialCreateLocale : 'vi',
  );
  const [defaultLocale, setDefaultLocale] = useState<PostLocale>(() =>
    mode === 'create' ? initialCreateLocale : 'vi',
  );
  const [quillRevision, setQuillRevision] = useState(0);
  const [editorMode, setEditorMode] = useState<EditorMode>('visual');

  const activeLangRef = useRef<PostLocale>(activeLang);
  useEffect(() => {
    activeLangRef.current = activeLang;
  }, [activeLang]);

  const handleDraftFieldChange = useCallback(
    (loc: PostLocale, field: 'title' | 'description', value: string) => {
      setDrafts((prev) => ({
        ...prev,
        [loc]: {
          ...prev[loc],
          [field]: value,
        },
      }));
    },
    [],
  );

  const handleLocaleContentChange = useCallback(
    (loc: PostLocale, value: string, source?: string) => {
      const isBlank = value === '<p><br></p>' || value === '';
      if (isBlank) {
        if (source === 'user') {
          setDrafts((prev) =>
            prev[loc].content === ''
              ? prev
              : {
                  ...prev,
                  [loc]: { ...prev[loc], content: '' },
                },
          );
        }
        return;
      }
      setDrafts((prev) =>
        prev[loc].content === value
          ? prev
          : {
              ...prev,
              [loc]: { ...prev[loc], content: value },
            },
      );
    },
    [],
  );

  const handleActiveContentChange = useCallback(
    (value: string, _delta?: unknown, source?: string) => {
      handleLocaleContentChange(activeLang, value, source);
    },
    [activeLang, handleLocaleContentChange],
  );

  const handleRawHtmlChange = useCallback(
    (value: string) => {
      setDrafts((prev) =>
        prev[activeLang].content === value
          ? prev
          : {
              ...prev,
              [activeLang]: {
                ...prev[activeLang],
                content: value,
              },
            },
      );
    },
    [activeLang],
  );

  const getImage = useCallback(() => {
    const targetLang = activeLangRef.current;
    const input: HTMLInputElement = document.createElement('input');
    input.setAttribute('type', 'file');
    input.setAttribute('accept', 'image/*');
    input.click();

    input.onchange = async () => {
      if (!input.files || input.files.length === 0) return;
      const file: File | undefined = input.files[0];
      if (!file) return;

      try {
        const dataBody = new FormData();
        dataBody.append('file', file);
        dataBody.append('FileName', file.name);
        const response = await uploadImageRequest(dataBody);
        const filePath = response?.data?.filePath;
        if (!filePath) return;

        if (activeLangRef.current === targetLang) {
          const editor = document.querySelector(
            '#quillId .ql-container .ql-editor',
          );
          if (editor) {
            const imageElement = document.createElement('img');
            imageElement.src = filePath;
            editor.appendChild(imageElement);
            return;
          }
        }

        const imgTag = `<p><img src="${escapeHtmlAttr(filePath)}" alt="" /></p>`;
        setDrafts((prev) => ({
          ...prev,
          [targetLang]: {
            ...prev[targetLang],
            content: `${prev[targetLang].content}${imgTag}`,
          },
        }));
        setQuillRevision((prev) => prev + 1);
      } catch (error: unknown) {
        const message =
          isApiError(error) && error.message
            ? error.message
            : tRef.current('errors.genericTitle');
        setFormError(message);
        showToast('error', message);
      }
    };
  }, [setFormError, showToast, tRef]);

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

  const draftStatuses = useMemo<Record<PostLocale, DraftCompletionStatus>>(
    () => ({
      vi: getDraftStatus(drafts.vi),
      en: getDraftStatus(drafts.en),
      ja: getDraftStatus(drafts.ja),
    }),
    [drafts],
  );

  const activeDraft = drafts[activeLang];
  const deferredActiveDraft = useDeferredValue(activeDraft);
  const deferredActiveLang = useDeferredValue(activeLang);
  const activeDraftStatus = draftStatuses[activeLang];
  const defaultDraft = drafts[defaultLocale];

  const activeHasBody = useMemo(
    () => hasMeaningfulHtmlContent(activeDraft.content),
    [activeDraft.content],
  );

  const defaultHasBody = useMemo(
    () => hasMeaningfulHtmlContent(defaultDraft.content),
    [defaultDraft.content],
  );

  const hasAnyContent = useMemo(
    () => POST_LOCALES.some((loc) => draftStatuses[loc] !== 'empty'),
    [draftStatuses],
  );

  const hasPartialSecondary = useMemo(
    () =>
      POST_LOCALES.some(
        (loc) => loc !== defaultLocale && draftStatuses[loc] === 'partial',
      ),
    [defaultLocale, draftStatuses],
  );

  const isReadyStatus =
    mode === 'edit'
      ? draftStatuses[defaultLocale] === 'complete' && !hasPartialSecondary
      : defaultHasBody && !hasPartialSecondary;

  const disabledPublish = !hasAnyContent;

  const wordCount = useMemo(
    () => countDraftWords(activeDraft.content),
    [activeDraft.content],
  );

  const applyHydratedPost = useCallback(
    (fetched: IPostItemDetail) => {
      const { defaultLocale: fetchedDefault, drafts: hydratedDrafts } =
        hydrateDraftsFromPost(fetched);
      const uiLocale = currentLocaleRef.current;
      const initialActive =
        getDraftStatus(hydratedDrafts[uiLocale]) !== 'empty'
          ? uiLocale
          : fetchedDefault;

      setDrafts(hydratedDrafts);
      setDefaultLocale(fetchedDefault);
      setActiveLang(initialActive);
      setSharedMeta({
        image: fetched.image || '',
        categoryList: Array.isArray(fetched.categories)
          ? normalizeCategories(fetched.categories)
          : [],
      });
      if (
        POST_LOCALES.some((loc) =>
          hasComplexRichHtml(hydratedDrafts[loc].content),
        )
      ) {
        setEditorMode('html');
      } else {
        setEditorMode('visual');
      }
      setQuillRevision((prev) => prev + 1);
    },
    [currentLocaleRef, setSharedMeta],
  );

  const resetCreateForm = useCallback(() => {
    const baseLocale = currentLocaleRef.current;
    setDrafts(createEmptyDrafts());
    setDefaultLocale(baseLocale);
    setActiveLang(baseLocale);
    setSharedMeta({
      image: '',
      categoryList: [],
    });
    resetCategoryInput();
    setFormError('');
    setEditorMode('visual');
    setQuillRevision((prev) => prev + 1);
  }, [currentLocaleRef, resetCategoryInput, setFormError, setSharedMeta]);

  const handleSwitchEditorMode = useCallback(
    (nextMode: EditorMode) => {
      if (nextMode === editorMode) return;
      if (nextMode === 'visual') {
        if (hasComplexRichHtml(activeDraft.content)) {
          showToast('info', t('pages.newPost.visualModeTableWarning'));
        }
        setQuillRevision((prev) => prev + 1);
      }
      setEditorMode(nextMode);
    },
    [activeDraft.content, editorMode, showToast, t],
  );

  const handleImportJsonFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    try {
      if (file.size > MAX_JSON_IMPORT_BYTES) {
        const msg = t('pages.newPost.importJsonTooLarge');
        setFormError(msg);
        showToast('error', msg);
        return;
      }

      const rawText = await file.text();
      const imported = parseImportedPostJson(rawText);
      if (!imported.ok) {
        const msg = t('pages.newPost.importJsonError');
        setFormError(msg);
        showToast('error', msg);
        return;
      }

      setDrafts(imported.drafts);
      setDefaultLocale(imported.defaultLocale);
      setActiveLang(imported.defaultLocale);
      setSharedMeta((prev) => ({
        image: imported.image !== undefined ? imported.image : prev.image,
        categoryList:
          imported.categories !== undefined
            ? imported.categories
            : prev.categoryList,
      }));
      setFormError('');

      if (
        POST_LOCALES.some((loc) =>
          hasComplexRichHtml(imported.drafts[loc].content),
        )
      ) {
        setEditorMode('html');
      } else {
        setQuillRevision((prev) => prev + 1);
      }

      showToast(
        'info',
        t('pages.newPost.importJsonSuccess', { count: imported.localeCount }),
      );
    } catch {
      const msg = t('pages.newPost.importJsonError');
      setFormError(msg);
      showToast('error', msg);
    } finally {
      input.value = '';
    }
  };

  const handleSetAsDefault = useCallback(() => {
    if (activeLang === defaultLocale || activeDraftStatus === 'empty') return;
    setDefaultLocale(activeLang);
    setFormError('');
  }, [activeLang, defaultLocale, activeDraftStatus, setFormError]);

  const handleCopyLayoutFromDefault = useCallback(() => {
    if (activeLang === defaultLocale || !defaultHasBody) return;
    const sourceContent = drafts[defaultLocale].content;
    setDrafts((prev) => ({
      ...prev,
      [activeLang]: {
        ...prev[activeLang],
        content: sourceContent,
      },
    }));
    setQuillRevision((prev) => prev + 1);
    showToast(
      'info',
      t('pages.newPost.copyLayoutSuccess', {
        lang: POST_LOCALE_META[defaultLocale].shortLabel,
        target: POST_LOCALE_META[activeLang].shortLabel,
      }),
    );
  }, [activeLang, defaultLocale, defaultHasBody, drafts, showToast, t]);

  const handleClearActiveDraft = useCallback(() => {
    if (activeLang === defaultLocale) return;
    setDrafts((prev) => ({
      ...prev,
      [activeLang]: { title: '', description: '', content: '' },
    }));
    setQuillRevision((prev) => prev + 1);
    setFormError('');
  }, [activeLang, defaultLocale, setFormError]);

  const findPartialSecondaryLocale = useCallback((): PostLocale | null => {
    for (const loc of POST_LOCALES) {
      if (loc !== defaultLocale && draftStatuses[loc] === 'partial') {
        return loc;
      }
    }
    return null;
  }, [defaultLocale, draftStatuses]);

  const validateAndBuildTranslations = useCallback(():
    | ({ ok: true } & ValidatedPostPayload)
    | { ok: false; message: string; focusLocale: PostLocale } => {
    const partialLocale = findPartialSecondaryLocale();
    if (partialLocale) {
      return {
        ok: false,
        message: t('pages.newPost.partialTranslationError', {
          lang: formatLocaleDisplay(partialLocale),
        }),
        focusLocale: partialLocale,
      };
    }

    const defDraft = drafts[defaultLocale];
    const trimmedTitle = defDraft.title.trim();
    const trimmedDescription = defDraft.description.trim();
    const hasDefBody = hasMeaningfulHtmlContent(defDraft.content);

    if (!trimmedTitle) {
      return {
        ok: false,
        message: t('pages.editPost.titleRequired'),
        focusLocale: defaultLocale,
      };
    }

    if (!trimmedDescription) {
      return {
        ok: false,
        message: t('pages.editPost.descriptionRequired'),
        focusLocale: defaultLocale,
      };
    }

    if (!hasDefBody) {
      return {
        ok: false,
        message: t('pages.editPost.contentRequired'),
        focusLocale: defaultLocale,
      };
    }

    const translations: IPostTranslations = {};
    for (const loc of POST_LOCALES) {
      if (draftStatuses[loc] === 'complete') {
        translations[loc] = {
          title: drafts[loc].title.trim(),
          description: drafts[loc].description.trim(),
          content: drafts[loc].content,
        };
      }
    }

    return {
      ok: true,
      defaultLocale,
      title: trimmedTitle,
      description: trimmedDescription,
      content: defDraft.content,
      translations,
    };
  }, [defaultLocale, drafts, draftStatuses, findPartialSecondaryLocale, t]);

  return {
    drafts,
    activeLang,
    defaultLocale,
    quillRevision,
    editorMode,
    draftStatuses,
    activeDraft,
    deferredActiveDraft,
    deferredActiveLang,
    activeDraftStatus,
    defaultDraft,
    activeHasBody,
    defaultHasBody,
    isReadyStatus,
    disabledPublish,
    wordCount,
    setActiveLang,
    handleDraftFieldChange,
    handleActiveContentChange,
    handleRawHtmlChange,
    quillModules,
    handleSwitchEditorMode,
    handleImportJsonFile,
    handleSetAsDefault,
    handleCopyLayoutFromDefault,
    handleClearActiveDraft,
    findPartialSecondaryLocale,
    validateAndBuildTranslations,
    applyHydratedPost,
    resetCreateForm,
  };
}
