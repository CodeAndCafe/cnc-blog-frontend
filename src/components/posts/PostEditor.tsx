'use client';

import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Eye,
  FileText,
  Globe,
  Lock,
  PenLine,
  RotateCcw,
  Save,
  Send,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, {
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Cookies, useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';

import { hasAuthSession } from '@/lib/auth-guard';
import { useAuthViewer } from '@/hooks/useAuthViewer';
import { useLocale } from '@/hooks/useLocale';

import BaseDialog from '@/components/base/BaseDialog';
import NewBaseDialog from '@/components/base/NewBaseDialog';
import DeletePostDialog from '@/components/posts/DeletePostDialog';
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
  deletePostRequest,
  getPostDetailRequest,
  updatePostRequest,
} from '@/requests/posts';
import { clearAuthCookies } from '@/utils/auth';
import { getDeletePostErrorMessage } from '@/utils/delete-post-error';
import { isApiError } from '@/utils/error';
import {
  hasMeaningfulHtmlContent,
  normalizePostLocale,
  POST_LOCALE_META,
  POST_LOCALES,
  resolveLocalizedPost,
} from '@/utils/post-i18n';
import {
  canEditPost,
  getPostEditRef,
  POST_DELETED_FLASH_KEY,
  POST_UPDATED_FLASH_KEY,
} from '@/utils/post-ownership';

import type {
  IPostItemDetail,
  IPostTranslations,
  PostLocale,
} from '@/types/model/posts';

const ReactQuillLazy = React.lazy(() => import('react-quill'));

const MAX_POST_CATEGORIES = 20;
const MAX_JSON_IMPORT_BYTES = 4 * 1024 * 1024;

export interface PostEditorProps {
  mode: 'create' | 'edit';
  blogId?: string;
}

type LoadErrorKind = 'none' | 'not_found' | 'forbidden' | 'error';
type DraftCompletionStatus = 'complete' | 'partial' | 'empty';

interface LocaleDraft {
  title: string;
  description: string;
  content: string;
}

const DANGEROUS_CONTAINER_TAG_NAMES = [
  'script',
  'iframe',
  'object',
  'style',
  'form',
  'math',
  'svg',
] as const;

const DANGEROUS_CONTAINER_TAGS = new Set<string>(DANGEROUS_CONTAINER_TAG_NAMES);

const DANGEROUS_PREVIEW_TAGS = new Set<string>([
  ...DANGEROUS_CONTAINER_TAG_NAMES,
  'embed',
  'meta',
  'link',
  'base',
]);

const URI_PREVIEW_ATTRIBUTES = new Set([
  'href',
  'src',
  'xlink:href',
  'action',
  'formaction',
  'poster',
  'background',
  'cite',
  'data',
  'codebase',
  'dynsrc',
  'lowsrc',
  'srcset',
]);

interface ParsedHtmlTagAttr {
  attrName: string;
  hasValue: boolean;
  quoteChar: string;
  attrValue: string;
}

interface ParsedHtmlTag {
  kind: 'comment' | 'decl' | 'close' | 'open' | 'unclosed';
  tagName: string;
  attrs: ParsedHtmlTagAttr[];
  selfClosing: boolean;
  end: number;
}

function hasComplexRichHtml(html: string): boolean {
  return /<\s*table\b/i.test(html);
}

function decodeHtmlEntitiesForSecurity(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#(\d+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&');
}

function stripControlAndWhitespace(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f && !/\s/.test(value[i])) {
      out += value[i];
    }
  }
  return out;
}

function isUnsafeUriValue(rawValue: string): boolean {
  const decoded = decodeHtmlEntitiesForSecurity(rawValue);
  const lower = stripControlAndWhitespace(decoded).toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg+xml')
  ) {
    return true;
  }
  if (
    lower.startsWith('data:') &&
    !/^data:image\/(png|jpe?g|gif|webp|avif|bmp|ico)[;,]/i.test(lower)
  ) {
    return true;
  }
  return false;
}

function parseHtmlTagAt(html: string, pos: number): ParsedHtmlTag | null {
  const len = html.length;
  if (pos >= len || html[pos] !== '<') return null;

  if (html.startsWith('<!--', pos)) {
    const closeIdx = html.indexOf('-->', pos + 4);
    return {
      kind: 'comment',
      tagName: '',
      attrs: [],
      selfClosing: false,
      end: closeIdx === -1 ? len : closeIdx + 3,
    };
  }

  if (pos + 1 < len && (html[pos + 1] === '!' || html[pos + 1] === '?')) {
    const closeIdx = html.indexOf('>', pos + 2);
    return {
      kind: 'decl',
      tagName: '',
      attrs: [],
      selfClosing: false,
      end: closeIdx === -1 ? len : closeIdx + 1,
    };
  }

  if (pos + 1 < len && html[pos + 1] === '/') {
    if (pos + 2 >= len || !/[a-zA-Z]/.test(html[pos + 2])) {
      return null;
    }
    let i = pos + 2;
    while (
      i < len &&
      !/\s/.test(html[i]) &&
      html[i] !== '>' &&
      html[i] !== '/'
    ) {
      i += 1;
    }
    const tagName = html.slice(pos + 2, i);
    const closeIdx = html.indexOf('>', i);
    return {
      kind: 'close',
      tagName,
      attrs: [],
      selfClosing: false,
      end: closeIdx === -1 ? len : closeIdx + 1,
    };
  }

  if (pos + 1 >= len || !/[a-zA-Z]/.test(html[pos + 1])) {
    return null;
  }

  let i = pos + 1;
  while (i < len && !/\s/.test(html[i]) && html[i] !== '>' && html[i] !== '/') {
    i += 1;
  }
  const tagName = html.slice(pos + 1, i);
  const attrs: ParsedHtmlTagAttr[] = [];
  let selfClosing = false;

  while (i < len) {
    while (i < len && (/\s/.test(html[i]) || html[i] === '/')) {
      if (html[i] === '/') {
        selfClosing = true;
      }
      i += 1;
    }
    if (i >= len) {
      return { kind: 'unclosed', tagName, attrs, selfClosing, end: len };
    }
    if (html[i] === '>') {
      return { kind: 'open', tagName, attrs, selfClosing, end: i + 1 };
    }
    selfClosing = false;

    const nameStart = i;
    while (
      i < len &&
      !/\s/.test(html[i]) &&
      html[i] !== '=' &&
      html[i] !== '>' &&
      html[i] !== '/'
    ) {
      i += 1;
    }
    const attrName = html.slice(nameStart, i);

    while (i < len && /\s/.test(html[i])) {
      i += 1;
    }

    let hasValue = false;
    let quoteChar = '';
    let attrValue = '';

    if (i < len && html[i] === '=') {
      hasValue = true;
      i += 1;
      while (i < len && /\s/.test(html[i])) {
        i += 1;
      }
      if (i < len && (html[i] === '"' || html[i] === "'")) {
        quoteChar = html[i];
        i += 1;
        const valStart = i;
        while (i < len && html[i] !== quoteChar) {
          i += 1;
        }
        attrValue = html.slice(valStart, i);
        if (i < len && html[i] === quoteChar) {
          i += 1;
        } else {
          return { kind: 'unclosed', tagName, attrs, selfClosing, end: len };
        }
      } else {
        const valStart = i;
        while (i < len && !/\s/.test(html[i]) && html[i] !== '>') {
          i += 1;
        }
        attrValue = html.slice(valStart, i);
      }
    }

    attrs.push({ attrName, hasValue, quoteChar, attrValue });
  }

  return { kind: 'unclosed', tagName, attrs, selfClosing, end: len };
}

function serializeSanitizedTagAttrs(
  attrs: ParsedHtmlTagAttr[],
  selfClosing: boolean,
): string {
  const kept: string[] = [];

  for (const { attrName, hasValue, quoteChar, attrValue } of attrs) {
    if (!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(attrName)) {
      continue;
    }

    const nameLower = attrName.toLowerCase();
    if (
      nameLower.startsWith('on') ||
      nameLower === 'srcdoc' ||
      nameLower === 'formaction'
    ) {
      continue;
    }

    if (hasValue && nameLower === 'srcset') {
      const candidates = attrValue.split(',');
      const hasUnsafeCandidate = candidates.some((part) => {
        const urlPart = part.trim().split(/\s+/)[0] || '';
        return urlPart.length > 0 && isUnsafeUriValue(urlPart);
      });
      if (hasUnsafeCandidate) {
        continue;
      }
    } else if (hasValue && URI_PREVIEW_ATTRIBUTES.has(nameLower)) {
      if (isUnsafeUriValue(attrValue)) {
        continue;
      }
    } else if (hasValue && nameLower === 'style') {
      const decodedStyle = stripControlAndWhitespace(
        decodeHtmlEntitiesForSecurity(attrValue).replace(
          /\/\*[\s\S]*?\*\//g,
          '',
        ),
      ).toLowerCase();
      if (
        decodedStyle.includes('javascript:') ||
        decodedStyle.includes('vbscript:') ||
        decodedStyle.includes('expression(') ||
        decodedStyle.includes('behavior:') ||
        decodedStyle.includes('-moz-binding') ||
        decodedStyle.includes('data:text/html') ||
        decodedStyle.includes('data:image/svg+xml')
      ) {
        continue;
      }
    }

    if (!hasValue) {
      kept.push(attrName);
    } else if (quoteChar) {
      kept.push(`${attrName}=${quoteChar}${attrValue}${quoteChar}`);
    } else if (/["'<>`]/.test(attrValue)) {
      kept.push(`${attrName}="${escapeHtmlAttr(attrValue)}"`);
    } else {
      kept.push(`${attrName}=${attrValue}`);
    }
  }

  const attrsOut = kept.length > 0 ? ` ${kept.join(' ')}` : '';
  return selfClosing ? `${attrsOut} /` : attrsOut;
}

function stripDangerousContainerBlocks(html: string): string {
  let current = html;

  for (let pass = 0; pass < 8; pass += 1) {
    let out = '';
    let i = 0;
    let changed = false;

    while (i < current.length) {
      const ltIdx = current.indexOf('<', i);
      if (ltIdx === -1) {
        out += current.slice(i);
        break;
      }
      if (ltIdx > i) {
        out += current.slice(i, ltIdx);
      }

      const tag = parseHtmlTagAt(current, ltIdx);
      if (!tag) {
        out += '<';
        i = ltIdx + 1;
        continue;
      }

      if (tag.kind === 'comment' || tag.kind === 'decl') {
        changed = true;
        i = tag.end;
        continue;
      }

      if (tag.tagName.includes('<')) {
        out += '<';
        i = ltIdx + 1;
        continue;
      }

      const lowerTag = tag.tagName.toLowerCase();
      if (tag.kind === 'open' && DANGEROUS_CONTAINER_TAGS.has(lowerTag)) {
        let searchPos = tag.end;
        let closeEnd = -1;
        while (searchPos < current.length) {
          const closeIdx = current.indexOf('</', searchPos);
          if (closeIdx === -1) break;
          const closeTag = parseHtmlTagAt(current, closeIdx);
          if (
            closeTag &&
            closeTag.kind === 'close' &&
            closeTag.tagName.toLowerCase() === lowerTag
          ) {
            closeEnd = closeTag.end;
            break;
          }
          searchPos = closeIdx + 2;
        }
        if (closeEnd !== -1) {
          changed = true;
          i = closeEnd;
          continue;
        }
      }

      out += current.slice(ltIdx, tag.end);
      i = tag.end;
    }

    current = out;
    if (!changed) {
      break;
    }
  }

  return current;
}

function sanitizePreviewHtml(html: string): string {
  if (!html) return '';

  let cleaned = html;
  for (let pass = 0; pass < 8; pass += 1) {
    const prev = cleaned;
    const afterBlocks = stripDangerousContainerBlocks(cleaned);

    let out = '';
    let i = 0;
    while (i < afterBlocks.length) {
      const ltIdx = afterBlocks.indexOf('<', i);
      if (ltIdx === -1) {
        out += afterBlocks.slice(i);
        break;
      }
      if (ltIdx > i) {
        out += afterBlocks.slice(i, ltIdx);
      }

      const tag = parseHtmlTagAt(afterBlocks, ltIdx);
      if (!tag) {
        out += '<';
        i = ltIdx + 1;
        continue;
      }

      if (tag.kind === 'comment' || tag.kind === 'decl') {
        i = tag.end;
        continue;
      }

      const lowerTag = tag.tagName.toLowerCase();
      if (
        DANGEROUS_PREVIEW_TAGS.has(lowerTag) ||
        !/^[a-zA-Z][a-zA-Z0-9:-]*$/.test(tag.tagName)
      ) {
        i = tag.end;
        continue;
      }

      if (tag.kind === 'close') {
        out += `</${tag.tagName}>`;
        i = tag.end;
        continue;
      }

      const safeAttrs = serializeSanitizedTagAttrs(tag.attrs, tag.selfClosing);
      if (tag.kind === 'unclosed') {
        out += `<${tag.tagName}${safeAttrs}`;
      } else {
        out += `<${tag.tagName}${safeAttrs}>`;
      }
      i = tag.end;
    }

    cleaned = out;
    if (cleaned === prev) {
      break;
    }
  }

  return cleaned;
}

const PostEditorLivePreview = React.memo(function PostEditorLivePreview({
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

type LocaleDraftsMap = Record<PostLocale, LocaleDraft>;

interface EditorToastState {
  kind: 'error' | 'info';
  message: string;
}

function createEmptyDrafts(): LocaleDraftsMap {
  return {
    vi: { title: '', description: '', content: '' },
    en: { title: '', description: '', content: '' },
    ja: { title: '', description: '', content: '' },
  };
}

function getDraftStatus(draft: LocaleDraft): DraftCompletionStatus {
  const hasTitle = draft.title.trim().length > 0;
  const hasDescription = draft.description.trim().length > 0;
  const hasBody = hasMeaningfulHtmlContent(draft.content);
  if (hasTitle && hasDescription && hasBody) {
    return 'complete';
  }
  if (!hasTitle && !hasDescription && !hasBody) {
    return 'empty';
  }
  return 'partial';
}

function formatLocaleDisplay(loc: PostLocale): string {
  const meta = POST_LOCALE_META[loc];
  return `${meta.nativeLabel} (${meta.shortLabel})`;
}

function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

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
  return cleaned.slice(0, MAX_POST_CATEGORIES);
}

type ImportedPostParseResult =
  | {
      ok: true;
      defaultLocale: PostLocale;
      drafts: LocaleDraftsMap;
      image: string | undefined;
      categories: string[] | undefined;
      localeCount: number;
    }
  | {
      ok: false;
      error: string;
    };

function parseImportedPostJson(rawText: string): ImportedPostParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON root must be an object' };
  }

  const obj = parsed as Record<string, unknown>;
  const defaultLocale = normalizePostLocale(
    typeof obj.defaultLocale === 'string' ? obj.defaultLocale : undefined,
  );

  const topTitle = typeof obj.title === 'string' ? obj.title : '';
  const topDescription =
    typeof obj.description === 'string' ? obj.description : '';
  const topContent = typeof obj.content === 'string' ? obj.content : '';

  const rawTranslations =
    obj.translations &&
    typeof obj.translations === 'object' &&
    !Array.isArray(obj.translations)
      ? (obj.translations as Record<string, unknown>)
      : undefined;

  const drafts = createEmptyDrafts();
  let localeCount = 0;

  for (const loc of POST_LOCALES) {
    const rawEntry = rawTranslations?.[loc];
    const entry =
      rawEntry && typeof rawEntry === 'object' && !Array.isArray(rawEntry)
        ? (rawEntry as Record<string, unknown>)
        : undefined;
    const isDefault = loc === defaultLocale;

    const entryTitle = typeof entry?.title === 'string' ? entry.title : '';
    const entryDescription =
      typeof entry?.description === 'string' ? entry.description : '';
    const entryContent =
      typeof entry?.content === 'string' ? entry.content : '';

    const candidate: LocaleDraft = {
      title: entryTitle.length > 0 ? entryTitle : isDefault ? topTitle : '',
      description:
        entryDescription.length > 0
          ? entryDescription
          : isDefault
            ? topDescription
            : '',
      content:
        entryContent.length > 0 ? entryContent : isDefault ? topContent : '',
    };

    if (
      getDraftStatus(candidate) !== 'empty' ||
      hasComplexRichHtml(candidate.content)
    ) {
      drafts[loc] = candidate;
      localeCount += 1;
    }
  }

  if (localeCount === 0) {
    return { ok: false, error: 'No valid locale entry found' };
  }

  const image = typeof obj.image === 'string' ? obj.image.trim() : undefined;

  let categories: string[] | undefined;
  if (Array.isArray(obj.categories)) {
    categories = normalizeCategories(
      obj.categories.filter((item): item is string => typeof item === 'string'),
    );
  } else if (typeof obj.categories === 'string') {
    categories = normalizeCategories(obj.categories.split(','));
  }

  return {
    ok: true,
    defaultLocale,
    drafts,
    image,
    categories,
    localeCount,
  };
}

export default function PostEditor({ mode, blogId = '' }: PostEditorProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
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
  const [editorMode, setEditorMode] = useState<'visual' | 'html'>('visual');

  const [sharedMeta, setSharedMeta] = useState<{
    image: string;
    categoryList: string[];
  }>({
    image: '',
    categoryList: [],
  });
  const [category, setCategory] = useState<string>('');
  const [categoryMenu, setCategorymenu] = useState<string[]>([]);
  const [categoryDisable, setCategoryDisable] = useState(false);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState<EditorToastState | null>(null);
  const [myPostsOpen, setMyPostsOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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
  const jsonImportInputRef = useRef<HTMLInputElement>(null);
  const viewerRef = useRef(viewer);
  const tRef = useRef(t);
  const activeLangRef = useRef<PostLocale>(activeLang);
  const currentLocaleRef = useRef<PostLocale>(initialCreateLocale);

  useEffect(() => {
    viewerRef.current = viewer;
  }, [viewer]);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    activeLangRef.current = activeLang;
  }, [activeLang]);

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

      const fetchedDefault = normalizePostLocale(fetched.defaultLocale);
      const hydratedDrafts = createEmptyDrafts();

      for (const loc of POST_LOCALES) {
        const entry = fetched.translations?.[loc];
        const isDefault = loc === fetchedDefault;
        hydratedDrafts[loc] = {
          title:
            entry?.title && entry.title.length > 0
              ? entry.title
              : isDefault
                ? fetched.title || ''
                : '',
          description:
            entry?.description && entry.description.length > 0
              ? entry.description
              : isDefault
                ? fetched.description || ''
                : '',
          content:
            entry?.content && entry.content.length > 0
              ? entry.content
              : isDefault
                ? fetched.content || ''
                : '',
        };
      }

      const uiLocale = currentLocaleRef.current;
      const initialActive =
        getDraftStatus(hydratedDrafts[uiLocale]) !== 'empty'
          ? uiLocale
          : fetchedDefault;

      setLoadedPost(fetched);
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
  }, [showToast]);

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

  const wordCount = useMemo(() => {
    if (!activeDraft.content) return 0;
    const plainText = activeDraft.content
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!plainText) return 0;
    return plainText.split(' ').filter(Boolean).length;
  }, [activeDraft.content]);

  const wordCountLabel = t('pages.newPost.words', { count: wordCount });

  useEffect(() => {
    setCategoryDisable(sharedMeta.categoryList.length >= MAX_POST_CATEGORIES);
  }, [sharedMeta.categoryList]);

  useEffect(() => {
    const trimmed = category.trim();
    if (!trimmed) {
      setCategorymenu([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      getCategoriesRequest(trimmed)
        .then((response) => {
          if (cancelled) return;
          const list = Array.isArray(response) ? response : [];
          if (sharedMeta.categoryList.length > 0) {
            const existing = new Set(
              sharedMeta.categoryList.map((c) => c.toLowerCase()),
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
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [category, sharedMeta.categoryList]);

  const resetCreateForm = useCallback(() => {
    const baseLocale = currentLocaleRef.current;
    setDrafts(createEmptyDrafts());
    setDefaultLocale(baseLocale);
    setActiveLang(baseLocale);
    setSharedMeta({
      image: '',
      categoryList: [],
    });
    setCategory('');
    setFormError('');
    setEditorMode('visual');
    setQuillRevision((prev) => prev + 1);
  }, []);

  const handleSwitchEditorMode = useCallback(
    (nextMode: 'visual' | 'html') => {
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
  }, [activeLang, defaultLocale, activeDraftStatus]);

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
  }, [activeLang, defaultLocale]);

  const findPartialSecondaryLocale = useCallback((): PostLocale | null => {
    for (const loc of POST_LOCALES) {
      if (loc !== defaultLocale && draftStatuses[loc] === 'partial') {
        return loc;
      }
    }
    return null;
  }, [defaultLocale, draftStatuses]);

  const validateAndBuildTranslations = useCallback(():
    | {
        ok: true;
        defaultLocale: PostLocale;
        title: string;
        description: string;
        content: string;
        translations: IPostTranslations;
      }
    | {
        ok: false;
        message: string;
        focusLocale: PostLocale;
      } => {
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

  const postNewBlog = async (validated: {
    defaultLocale: PostLocale;
    title: string;
    description: string;
    content: string;
    translations: IPostTranslations;
  }) => {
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
      setModalList((prev) => ({
        ...prev,
        visible: false,
        submitBtn: t('pages.newPost.publish'),
      }));
      resetCreateForm();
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

  const handleCategory = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCategory(e.target.value);
  };

  const handleAddItemCategoryMenu = (item: string) => {
    if (categoryDisable) return;
    setSharedMeta((prev) => ({
      ...prev,
      categoryList: normalizeCategories([...prev.categoryList, item]),
    }));
    setCategory('');
  };

  const handleAddCurrentCategory = () => {
    const trimmed = category.trim();
    if (!trimmed || categoryDisable) return;
    const exists = sharedMeta.categoryList.some(
      (existing) => existing.toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      setCategory('');
      return;
    }
    setSharedMeta((prev) => ({
      ...prev,
      categoryList: normalizeCategories([...prev.categoryList, trimmed]),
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
    const updatedCategoryList = [...sharedMeta.categoryList];
    updatedCategoryList.splice(index, 1);
    setSharedMeta((prev) => ({ ...prev, categoryList: updatedCategoryList }));
  };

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
      drafts[defaultLocale].title.trim() ||
      loadedPost.title?.trim() ||
      ''
    );
  }, [loadedPost, currentLocale, drafts, defaultLocale]);

  const handleConfirmDelete = async () => {
    if (isDeleting || isSubmitting || !loadedPost) return;
    const targetRef = getPostEditRef(loadedPost) || blogId.trim();
    if (!targetRef) return;

    setIsDeleting(true);
    setDeleteError('');

    try {
      await deletePostRequest(targetRef);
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

  const showCopyLayoutBtn =
    activeLang !== defaultLocale && !activeHasBody && defaultHasBody;
  const showSetDefaultBtn =
    activeLang !== defaultLocale && activeDraftStatus !== 'empty';
  const showClearDraftBtn =
    activeLang !== defaultLocale && activeDraftStatus === 'partial';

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
                {canDeleteLoadedPost && (
                  <button
                    type="button"
                    disabled={isSubmitting || isDeleting}
                    onClick={() => {
                      setDeleteError('');
                      setDeleteDialogOpen(true);
                    }}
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

                <div className="flex flex-col gap-3 lg:col-span-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--color-01)]">
                      {t('pages.newPost.coverImage')}
                    </span>
                    {sharedMeta.image.trim() && (
                      <button
                        type="button"
                        onClick={() =>
                          setSharedMeta((prev) => ({ ...prev, image: '' }))
                        }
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
                      value={sharedMeta.image}
                      placeholder={t('pages.editPost.coverUrlPlaceholder')}
                      onChange={(e) =>
                        setSharedMeta((prev) => ({
                          ...prev,
                          image: e.target.value,
                        }))
                      }
                      className="bg-[var(--color-11)] text-xs"
                    />
                  </div>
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
                    isReadyStatus
                      ? 'status-badge--ready'
                      : 'status-badge--draft'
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
                    onClick={() => {
                      setActiveLang(loc);
                      setFormError('');
                    }}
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
                  onClick={() => handleSwitchEditorMode('visual')}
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
                  onClick={() => handleSwitchEditorMode('html')}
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
                onChange={(e) => void handleImportJsonFile(e)}
                className="sr-only"
                aria-label={t('pages.newPost.importJson')}
              />

              {showCopyLayoutBtn && (
                <button
                  type="button"
                  onClick={handleCopyLayoutFromDefault}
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
                  onClick={handleSetAsDefault}
                  className="lang-action-btn"
                >
                  <Star className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('pages.newPost.setAsDefault')}</span>
                </button>
              )}

              {showClearDraftBtn && (
                <button
                  type="button"
                  onClick={handleClearActiveDraft}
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
                      handleDraftFieldChange(
                        activeLang,
                        'title',
                        e.target.value,
                      )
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
                      handleDraftFieldChange(
                        activeLang,
                        'description',
                        e.target.value,
                      )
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
                    onChange={(e) => handleRawHtmlChange(e.target.value)}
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
                    onChange={handleActiveContentChange}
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
              <PostEditorLivePreview
                draft={deferredActiveDraft}
                lang={deferredActiveLang}
              />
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
                <div className="title">
                  {t('pages.newPost.languagesSummary')}
                </div>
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
                  ref={textAreaRef}
                  value={defaultDraft.title}
                  placeholder={t('pages.newPost.postTitlePlaceholder')}
                  onChange={(e) =>
                    handleDraftFieldChange(
                      defaultLocale,
                      'title',
                      e.target.value,
                    )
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
                    handleDraftFieldChange(
                      defaultLocale,
                      'description',
                      e.target.value,
                    )
                  }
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
                {sharedMeta.categoryList.length > 0 && (
                  <div className="category-list">
                    {sharedMeta.categoryList.map((item, index) => (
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
                  value={sharedMeta.image}
                  onChange={handleUploadImage}
                />
              </div>
            </div>
          </BaseDialog>
          <NewBaseDialog dialogList={dialogList} />
          <MyPostsDrawer open={myPostsOpen} onOpenChange={setMyPostsOpen} />
        </>
      )}

      {mode === 'edit' && loadedPost && canDeleteLoadedPost && (
        <DeletePostDialog
          open={deleteDialogOpen}
          postTitle={deletePostTitle}
          deleting={isDeleting}
          errorMessage={deleteError}
          onCancel={() => {
            if (!isDeleting) {
              setDeleteDialogOpen(false);
              setDeleteError('');
            }
          }}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}
