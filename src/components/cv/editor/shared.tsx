'use client';

import { Upload } from 'lucide-react';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';

import { uploadImageRequest } from '@/requests/common/uploadImg';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

const ReactQuillLazy = lazy(() => import('react-quill-new'));

export interface BlockEditorSectionProps {
  data: Record<string, unknown>;
  onChangeData: (nextData: Record<string, unknown>) => void;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function ClientQuillEditor({
  value,
  onChange,
  modules,
}: {
  value: string;
  onChange: (val: string) => void;
  modules: Record<string, unknown>;
}) {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fallback = (
    <div className="flex items-center justify-center gap-2 rounded-lg border border-foreground/20 p-6 text-sm text-[var(--color-05)]">
      <Spinner />
      <span>{t('pages.cv.loadingEditor')}</span>
    </div>
  );

  if (!mounted) {
    return fallback;
  }

  return (
    <Suspense fallback={fallback}>
      <ReactQuillLazy
        theme="snow"
        value={value}
        onChange={onChange}
        modules={modules}
      />
    </Suspense>
  );
}

interface CommaListInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  className?: string;
}

function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function CommaListInput({
  value,
  onChange,
  placeholder,
  className,
}: CommaListInputProps) {
  const normalizedExternal = (value || []).join(', ');
  const [draft, setDraft] = useState(normalizedExternal);

  useEffect(() => {
    const parsedDraft = parseCommaList(draft).join('\u0000');
    const parsedExternal = (value || [])
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\u0000');
    if (parsedDraft !== parsedExternal) {
      setDraft(normalizedExternal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedExternal]);

  return (
    <Input
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        onChange(parseCommaList(raw));
      }}
      onBlur={() => {
        setDraft(parseCommaList(draft).join(', '));
      }}
      placeholder={placeholder}
      className={className}
    />
  );
}

interface InlineImageFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  placeholder?: string;
}

export function InlineImageField({
  label,
  value,
  onChange,
  placeholder,
}: InlineImageFieldProps) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const effectivePlaceholder =
    placeholder ?? t('pages.cv.uploadImagePlaceholder');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('FileName', file.name);
      const res = await uploadImageRequest(formData);
      const filePath = res?.data?.filePath;
      if (typeof filePath === 'string' && filePath.trim()) {
        onChange(filePath);
      }
    } catch (err) {
      console.log('Upload image failed:', err);
    } finally {
      setUploading(false);
      if (fileRef.current) {
        fileRef.current.value = '';
      }
    }
  };

  const previewUrl = resolveMediaUrl(value);

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-[var(--color-05)]">
        {label}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={effectivePlaceholder}
          className="h-9 min-w-0 flex-1 text-sm"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="min-h-[40px] shrink-0 gap-1.5 sm:h-9 sm:min-h-0"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>
            {uploading
              ? t('pages.cv.uploadingImage')
              : t('pages.cv.uploadImageBtn')}
          </span>
        </Button>
      </div>
      {previewUrl && (
        <div className="mt-1.5 flex items-center gap-2">
          <img
            src={previewUrl}
            alt={`${label} preview`}
            loading="lazy"
            decoding="async"
            className="h-12 w-20 rounded-md border border-foreground/20 object-cover"
          />
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs text-[var(--color-05)] hover:text-red-500"
          >
            {t('pages.cv.removeImage')}
          </button>
        </div>
      )}
    </div>
  );
}
