'use client';

import {
  Award,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Globe,
  Layers,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';

import { uploadImageRequest } from '@/requests/common/uploadImg';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import {
  type AppleBentoIcon,
  type AppleBentoSize,
  type AppleBentoTone,
  type CredentialKind,
  type IAppleBentoData,
  type IAppleBentoItem,
  type ICalloutData,
  type ICredentialItem,
  type ICredentialsBarData,
  type ICustomCardItem,
  type ICustomCardsData,
  type ICvBlock,
  type IEducationData,
  type IEducationItem,
  type IExperienceData,
  type IExperienceItem,
  type IGalleryData,
  type IGalleryItem,
  type IImpactMetric,
  type IImpactSpotlightData,
  type IImpactSpotlightItem,
  type ILinkCardItem,
  type ILinksData,
  type IMetricItem,
  type IMetricsData,
  type IProjectItem,
  type IProjectsData,
  type IQuoteManifestoData,
  type IRichCanvasData,
  type ISkillGroup,
  type ISkillsData,
  type ITechStackData,
  type ITechStackGroup,
  type ITechStackItem,
  type TechStackTier,
  uid,
} from '@/types/model/cv';

const APPLE_BENTO_ICON_OPTIONS: Array<{
  id: AppleBentoIcon;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'cpu', label: 'CPU', Icon: Cpu },
  { id: 'layers', label: 'Layers', Icon: Layers },
  { id: 'shield', label: 'Shield', Icon: Shield },
  { id: 'globe', label: 'Globe', Icon: Globe },
  { id: 'sparkles', label: 'Sparkles', Icon: Sparkles },
  { id: 'code', label: 'Code', Icon: Code2 },
  { id: 'cloud', label: 'Cloud', Icon: Cloud },
  { id: 'award', label: 'Award', Icon: Award },
  { id: 'zap', label: 'Zap', Icon: Zap },
  { id: 'compass', label: 'Compass', Icon: Compass },
];

const ReactQuillLazy = lazy(() => import('react-quill'));

function ClientQuillEditor({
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
    <div className="border-[var(--border-color-01)]/20 flex items-center justify-center gap-2 rounded-lg border p-6 text-sm text-[var(--color-05)]">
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

function CommaListInput({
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
            className="border-[var(--border-color-01)]/20 h-12 w-20 rounded-md border object-cover"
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

interface CvBlockEditorProps {
  block: ICvBlock;
  onChangeData: (nextData: Record<string, unknown>) => void;
}

export default function CvBlockEditor({
  block,
  onChangeData,
}: CvBlockEditorProps) {
  const quillModules = useMemo(
    () => ({
      toolbar: [
        ['bold', 'italic', 'underline', 'strike'],
        [{ header: [1, 2, 3, false] }],
        ['blockquote', 'code-block'],
        [{ list: 'ordered' }, { list: 'bullet' }],
        [{ color: [] }, { background: [] }],
        [{ align: [] }],
        ['link', 'clean'],
      ],
    }),
    [],
  );

  const data = (block.data || {}) as Record<string, unknown>;

  switch (block.type) {
    case 'apple_bento': {
      const bento = data as Partial<IAppleBentoData>;
      const items = Array.isArray(bento.items) ? bento.items : [];

      const updateItem = (idx: number, patch: Partial<IAppleBentoItem>) => {
        onChangeData({
          ...data,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      const addItem = () => {
        onChangeData({
          ...data,
          items: [
            ...items,
            {
              id: uid('bt'),
              eyebrow: 'Highlight',
              title: '',
              metric: '',
              description: '',
              size: 'third' as AppleBentoSize,
              tone: 'surface' as AppleBentoTone,
              icon: 'sparkles' as AppleBentoIcon,
              badge: '',
            },
          ],
        });
      };

      return (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 space-y-3 rounded-xl border p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-05)]">
                  Ô Bento #{idx + 1}
                </span>
                <button
                  type="button"
                  aria-label="Xoá ô Bento"
                  onClick={() =>
                    onChangeData({
                      ...data,
                      items: items.filter((_, i) => i !== idx),
                    })
                  }
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-xs text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500 sm:min-h-[32px] sm:min-w-[32px]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Size & Tone controls */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[var(--color-05)]">Kích thước:</span>
                  {(
                    [
                      { id: 'wide', label: 'Wide (7/12)' },
                      { id: 'square', label: 'Square (5/12)' },
                      { id: 'third', label: 'Third (4/12)' },
                    ] as Array<{ id: AppleBentoSize; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateItem(idx, { size: opt.id })}
                      className={`rounded-md border px-2 py-0.5 font-medium transition-colors ${
                        item.size === opt.id
                          ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                          : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[var(--color-05)]">Bề mặt:</span>
                  {(
                    [
                      { id: 'surface', label: 'Surface' },
                      { id: 'elevated', label: 'Elevated' },
                      { id: 'accent', label: 'Accent Glow' },
                    ] as Array<{ id: AppleBentoTone; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateItem(idx, { tone: opt.id })}
                      className={`rounded-md border px-2 py-0.5 font-medium transition-colors ${
                        item.tone === opt.id
                          ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                          : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Icon selector */}
              <div className="space-y-1">
                <span className="text-xs text-[var(--color-05)]">
                  Biểu tượng:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {APPLE_BENTO_ICON_OPTIONS.map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      title={label}
                      onClick={() => updateItem(idx, { icon: id })}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        item.icon === id
                          ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                          : 'border-[var(--border-color-01)]/25 text-[var(--color-05)] hover:text-[var(--color-01)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input
                  value={item.eyebrow || ''}
                  onChange={(e) => updateItem(idx, { eyebrow: e.target.value })}
                  placeholder="Eyebrow (VD: Architecture)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.metric || ''}
                  onChange={(e) => updateItem(idx, { metric: e.target.value })}
                  placeholder="Chỉ số lớn (VD: 99.98%)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.badge || ''}
                  onChange={(e) => updateItem(idx, { badge: e.target.value })}
                  placeholder="Badge nhỏ (VD: Flagship)"
                  className="h-9 text-sm"
                />
              </div>

              <Input
                value={item.title || ''}
                onChange={(e) => updateItem(idx, { title: e.target.value })}
                placeholder="Tiêu đề thẻ Bento"
                className="h-9 text-sm"
              />
              <Textarea
                value={item.description || ''}
                onChange={(e) =>
                  updateItem(idx, { description: e.target.value })
                }
                placeholder="Mô tả ngắn gọn giá trị kỹ thuật / sản phẩm..."
                rows={2}
                className="text-sm"
              />
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm ô Apple Bento</span>
          </Button>
        </div>
      );
    }

    case 'impact_spotlight': {
      const spotlight = data as Partial<IImpactSpotlightData>;
      const items = Array.isArray(spotlight.items) ? spotlight.items : [];

      const updateItem = (
        idx: number,
        patch: Partial<IImpactSpotlightItem>,
      ) => {
        onChangeData({
          ...data,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      const addItem = () => {
        onChangeData({
          ...data,
          items: [
            ...items,
            {
              id: uid('sp'),
              eyebrow: 'Case Study',
              title: '',
              subtitle: '',
              role: '',
              period: '',
              challenge: '',
              architecture: '',
              outcome: '',
              metrics: [{ value: '', label: '' }],
              techStack: [],
              liveUrl: '',
              repoUrl: '',
            },
          ],
        });
      };

      return (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const metrics: IImpactMetric[] = Array.isArray(item.metrics)
              ? item.metrics
              : [];

            return (
              <div
                key={item.id || idx}
                className="border-[var(--border-color-01)]/20 space-y-3 rounded-xl border p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--color-05)]">
                    Case Study #{idx + 1}
                  </span>
                  <button
                    type="button"
                    aria-label="Xoá Case Study"
                    onClick={() =>
                      onChangeData({
                        ...data,
                        items: items.filter((_, i) => i !== idx),
                      })
                    }
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-xs text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500 sm:min-h-[32px] sm:min-w-[32px]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input
                    value={item.eyebrow || ''}
                    onChange={(e) =>
                      updateItem(idx, { eyebrow: e.target.value })
                    }
                    placeholder="Eyebrow (VD: Flagship)"
                    className="h-9 text-sm"
                  />
                  <Input
                    value={item.role || ''}
                    onChange={(e) => updateItem(idx, { role: e.target.value })}
                    placeholder="Vai trò (VD: Staff Engineer)"
                    className="h-9 text-sm"
                  />
                  <Input
                    value={item.period || ''}
                    onChange={(e) =>
                      updateItem(idx, { period: e.target.value })
                    }
                    placeholder="Thời gian (VD: 2024 — Present)"
                    className="h-9 text-sm"
                  />
                </div>

                <Input
                  value={item.title || ''}
                  onChange={(e) => updateItem(idx, { title: e.target.value })}
                  placeholder="Tên dự án Case Study"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.subtitle || ''}
                  onChange={(e) =>
                    updateItem(idx, { subtitle: e.target.value })
                  }
                  placeholder="Tóm tắt 1 dòng về sản phẩm / hệ thống"
                  className="h-9 text-sm"
                />

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--color-05)]">
                      01 · Challenge
                    </label>
                    <Textarea
                      value={item.challenge || ''}
                      onChange={(e) =>
                        updateItem(idx, { challenge: e.target.value })
                      }
                      placeholder="Bài toán cần giải quyết..."
                      rows={3}
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--color-05)]">
                      02 · Architecture
                    </label>
                    <Textarea
                      value={item.architecture || ''}
                      onChange={(e) =>
                        updateItem(idx, { architecture: e.target.value })
                      }
                      placeholder="Giải pháp & kiến trúc kỹ thuật..."
                      rows={3}
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--color-05)]">
                      03 · Outcome / Impact
                    </label>
                    <Textarea
                      value={item.outcome || ''}
                      onChange={(e) =>
                        updateItem(idx, { outcome: e.target.value })
                      }
                      placeholder="Kết quả đo lường được..."
                      rows={3}
                      className="text-sm"
                    />
                  </div>
                </div>

                {/* KPI Metrics */}
                <div className="bg-[var(--color-01)]/[0.02] space-y-2 rounded-lg p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--color-05)]">
                      Chỉ số KPI nổi bật
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateItem(idx, {
                          metrics: [...metrics, { value: '', label: '' }],
                        })
                      }
                      className="h-7 gap-1 text-xs"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Thêm KPI</span>
                    </Button>
                  </div>
                  {metrics.map((metric, mIdx) => (
                    <div
                      key={mIdx}
                      className="border-[var(--border-color-01)]/15 flex flex-col gap-2 rounded-md border p-2 sm:flex-row sm:items-center sm:border-0 sm:p-0"
                    >
                      <Input
                        value={metric.value || ''}
                        onChange={(e) => {
                          const next = metrics.map((m, i) =>
                            i === mIdx ? { ...m, value: e.target.value } : m,
                          );
                          updateItem(idx, { metrics: next });
                        }}
                        placeholder="-72%"
                        className="h-9 w-full text-sm sm:h-8 sm:w-28 sm:shrink-0"
                      />
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Input
                          value={metric.label || ''}
                          onChange={(e) => {
                            const next = metrics.map((m, i) =>
                              i === mIdx ? { ...m, label: e.target.value } : m,
                            );
                            updateItem(idx, { metrics: next });
                          }}
                          placeholder="p95 API Latency"
                          className="h-9 min-w-0 flex-1 text-sm sm:h-8"
                        />
                        <button
                          type="button"
                          aria-label="Xoá chỉ số KPI"
                          onClick={() =>
                            updateItem(idx, {
                              metrics: metrics.filter((_, i) => i !== mIdx),
                            })
                          }
                          className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <CommaListInput
                  value={item.techStack || []}
                  onChange={(nextStack) =>
                    updateItem(idx, { techStack: nextStack })
                  }
                  placeholder="Tech stack (phân cách dấu phẩy: Rust, Axum, Next.js, Redis)"
                  className="h-9 text-sm"
                />

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    value={item.liveUrl || ''}
                    onChange={(e) =>
                      updateItem(idx, { liveUrl: e.target.value })
                    }
                    placeholder="Link Live Demo (https://...)"
                    className="h-9 text-sm"
                  />
                  <Input
                    value={item.repoUrl || ''}
                    onChange={(e) =>
                      updateItem(idx, { repoUrl: e.target.value })
                    }
                    placeholder="Link Source Code / GitHub"
                    className="h-9 text-sm"
                  />
                </div>
              </div>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm Impact Case Study</span>
          </Button>
        </div>
      );
    }

    case 'tech_stack': {
      const stack = data as Partial<ITechStackData>;
      const columns: 2 | 3 = stack.columns === 2 ? 2 : 3;
      const groups = Array.isArray(stack.groups) ? stack.groups : [];

      const updateGroup = (idx: number, patch: Partial<ITechStackGroup>) => {
        onChangeData({
          ...data,
          columns,
          groups: groups.map((g, i) => (i === idx ? { ...g, ...patch } : g)),
        });
      };

      const addGroup = () => {
        onChangeData({
          ...data,
          columns,
          groups: [
            ...groups,
            {
              id: uid('ts'),
              category: 'New Category',
              summary: '',
              items: [{ name: 'Technology', tier: 'core' as TechStackTier }],
            },
          ],
        });
      };

      return (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--color-05)]">
              Số cột Spec Sheet:
            </span>
            {([2, 3] as const).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => onChangeData({ ...data, columns: col, groups })}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  columns === col
                    ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                    : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                }`}
              >
                {col} cột
              </button>
            ))}
          </div>

          {groups.map((group, gIdx) => {
            const entries: ITechStackItem[] = Array.isArray(group.items)
              ? group.items
              : [];

            return (
              <div
                key={group.id || gIdx}
                className="border-[var(--border-color-01)]/20 space-y-2.5 rounded-xl border p-3.5"
              >
                <div className="flex items-center gap-2">
                  <Input
                    value={group.category || ''}
                    onChange={(e) =>
                      updateGroup(gIdx, { category: e.target.value })
                    }
                    placeholder="Tên nhóm (VD: Languages & Runtime)"
                    className="h-9 min-w-0 flex-1 text-sm"
                  />
                  <button
                    type="button"
                    aria-label="Xoá nhóm Tech Specs"
                    onClick={() =>
                      onChangeData({
                        ...data,
                        columns,
                        groups: groups.filter((_, i) => i !== gIdx),
                      })
                    }
                    className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <Input
                  value={group.summary || ''}
                  onChange={(e) =>
                    updateGroup(gIdx, { summary: e.target.value })
                  }
                  placeholder="Mô tả 1 dòng về nhóm công nghệ (tuỳ chọn)"
                  className="h-8 text-xs"
                />

                <div className="space-y-2">
                  {entries.map((entry, sIdx) => (
                    <div
                      key={sIdx}
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <Input
                        value={entry.name || ''}
                        onChange={(e) => {
                          const nextItems = entries.map((s, i) =>
                            i === sIdx ? { ...s, name: e.target.value } : s,
                          );
                          updateGroup(gIdx, { items: nextItems });
                        }}
                        placeholder="Tên công nghệ"
                        className="h-8 min-w-[120px] flex-1 text-sm"
                      />
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'core', label: 'Core' },
                            { id: 'proficient', label: 'Prof' },
                            { id: 'familiar', label: 'Fam' },
                          ] as Array<{ id: TechStackTier; label: string }>
                        ).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              const nextItems = entries.map((s, i) =>
                                i === sIdx ? { ...s, tier: t.id } : s,
                              );
                              updateGroup(gIdx, { items: nextItems });
                            }}
                            className={`rounded border px-2 py-1 text-[11px] font-medium ${
                              entry.tier === t.id
                                ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                                : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <Input
                        value={entry.note || ''}
                        onChange={(e) => {
                          const nextItems = entries.map((s, i) =>
                            i === sIdx ? { ...s, note: e.target.value } : s,
                          );
                          updateGroup(gIdx, { items: nextItems });
                        }}
                        placeholder="Ghi chú (tuỳ chọn)"
                        className="h-8 w-28 text-xs"
                      />
                      <button
                        type="button"
                        aria-label="Xoá công nghệ"
                        onClick={() =>
                          updateGroup(gIdx, {
                            items: entries.filter((_, i) => i !== sIdx),
                          })
                        }
                        className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500 sm:min-h-[32px] sm:min-w-[32px]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateGroup(gIdx, {
                        items: [
                          ...entries,
                          { name: '', tier: 'proficient', note: '' },
                        ],
                      })
                    }
                    className="h-7 gap-1 text-xs"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Thêm công nghệ</span>
                  </Button>
                </div>
              </div>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addGroup}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm nhóm Tech Specs</span>
          </Button>
        </div>
      );
    }

    case 'quote_manifesto': {
      const manifesto = data as Partial<IQuoteManifestoData>;
      const align = manifesto.align === 'left' ? 'left' : 'center';

      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--color-05)]">
              Căn lề:
            </span>
            {(
              [
                { id: 'center', label: 'Căn giữa (Keynote)' },
                { id: 'left', label: 'Căn trái (Editorial)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeData({ ...data, align: opt.id })}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  align === opt.id
                    ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                    : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Input
            value={manifesto.eyebrow || ''}
            onChange={(e) => onChangeData({ ...data, eyebrow: e.target.value })}
            placeholder="Eyebrow (VD: Engineering Philosophy)"
            className="h-9 text-sm"
          />
          <Textarea
            value={manifesto.quote || ''}
            onChange={(e) => onChangeData({ ...data, quote: e.target.value })}
            placeholder="Trích dẫn tuyên ngôn hoặc triết lý làm việc của bạn..."
            rows={3}
            className="text-sm"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              value={manifesto.author || ''}
              onChange={(e) =>
                onChangeData({ ...data, author: e.target.value })
              }
              placeholder="Tên tác giả / tên bạn"
              className="h-9 text-sm"
            />
            <Input
              value={manifesto.role || ''}
              onChange={(e) => onChangeData({ ...data, role: e.target.value })}
              placeholder="Vai trò / chức danh"
              className="h-9 text-sm"
            />
          </div>
        </div>
      );
    }

    case 'credentials_bar': {
      const creds = data as Partial<ICredentialsBarData>;
      const items = Array.isArray(creds.items) ? creds.items : [];

      const updateItem = (idx: number, patch: Partial<ICredentialItem>) => {
        onChangeData({
          ...data,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      const addItem = () => {
        onChangeData({
          ...data,
          items: [
            ...items,
            {
              id: uid('cr'),
              kind: 'education' as CredentialKind,
              title: '',
              organization: '',
              period: '',
              detail: '',
            },
          ],
        });
      };

      return (
        <div className="space-y-3.5">
          {items.map((item, idx) => {
            const currentProf =
              typeof item.proficiency === 'number'
                ? item.proficiency
                : Number(item.proficiency) || 0;

            return (
              <div
                key={item.id || idx}
                className="border-[var(--border-color-01)]/20 space-y-2.5 rounded-xl border p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--color-05)]">
                    Mục Credentials #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeData({
                        ...data,
                        items: items.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-[var(--color-05)] hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'education', label: 'Học vấn' },
                      { id: 'language', label: 'Ngôn ngữ' },
                      { id: 'certification', label: 'Chứng chỉ' },
                      { id: 'award', label: 'Giải thưởng' },
                    ] as Array<{ id: CredentialKind; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateItem(idx, { kind: opt.id })}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        item.kind === opt.id
                          ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                          : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    value={item.title || ''}
                    onChange={(e) => updateItem(idx, { title: e.target.value })}
                    placeholder="Tiêu đề (VD: B.S. Computer Science / English)"
                    className="h-9 text-sm"
                  />
                  <Input
                    value={item.organization || ''}
                    onChange={(e) =>
                      updateItem(idx, { organization: e.target.value })
                    }
                    placeholder="Trường / Tổ chức / Trình độ"
                    className="h-9 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input
                    value={item.period || ''}
                    onChange={(e) =>
                      updateItem(idx, { period: e.target.value })
                    }
                    placeholder="Thời gian / Điểm (VD: 2024)"
                    className="h-9 text-sm"
                  />
                  <Input
                    value={item.detail || ''}
                    onChange={(e) =>
                      updateItem(idx, { detail: e.target.value })
                    }
                    placeholder="Mô tả chi tiết ngắn"
                    className="h-9 text-sm sm:col-span-2"
                  />
                </div>

                {/* 5-segment proficiency meter control */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                  <span className="text-[var(--color-05)]">
                    Thước mức độ (tuỳ chọn — ngôn ngữ):
                  </span>
                  <div className="flex items-center gap-1">
                    {([0, 1, 2, 3, 4, 5] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() =>
                          updateItem(idx, {
                            proficiency: lvl === 0 ? undefined : lvl,
                          })
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                          currentProf === lvl
                            ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                            : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                        }`}
                      >
                        {lvl === 0 ? 'Ẩn' : `${lvl}/5`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm mục Credentials</span>
          </Button>
        </div>
      );
    }

    case 'rich_canvas': {
      const rich = data as Partial<IRichCanvasData>;
      const html = rich.html || '';
      return (
        <div className="space-y-3">
          <p className="text-xs text-[var(--color-05)]">
            Tự do viết nội dung, trích dẫn, đoạn mã, danh sách hoặc gắn thêm ảnh
            vào trang CV của bạn.
          </p>
          <div className="cv-studio-quill">
            <ClientQuillEditor
              value={html}
              onChange={(val) =>
                onChangeData({
                  ...data,
                  html: val === '<p><br></p>' ? '' : val,
                })
              }
              modules={quillModules}
            />
          </div>
          <InlineImageField
            label="Chèn nhanh một hình ảnh vào cuối khối này"
            value=""
            placeholder="Dán URL hoặc tải ảnh để chèn vào nội dung"
            onChange={(url) => {
              if (!url) return;
              const altBase = block.title?.trim()
                ? `${block.title.trim()} illustration`
                : 'Portfolio illustration';
              const safeAlt = altBase
                .replace(/&/g, '&amp;')
                .replace(/"/g, '&quot;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
              onChangeData({
                ...data,
                html: `${html}<p><img src="${url}" alt="${safeAlt}" /></p>`,
              });
            }}
          />
        </div>
      );
    }

    case 'experience': {
      const exp = data as Partial<IExperienceData>;
      const items = Array.isArray(exp.items) ? exp.items : [];

      const updateItem = (idx: number, patch: Partial<IExperienceItem>) => {
        const next = items.map((it, i) =>
          i === idx ? { ...it, ...patch } : it,
        );
        onChangeData({ ...data, items: next });
      };

      const addItem = () => {
        onChangeData({
          ...data,
          items: [
            ...items,
            {
              id: uid('exp'),
              role: '',
              company: '',
              period: '',
              location: '',
              description: '',
              highlights: [],
              link: '',
            },
          ],
        });
      };

      const removeItem = (idx: number) => {
        onChangeData({ ...data, items: items.filter((_, i) => i !== idx) });
      };

      return (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 space-y-3 rounded-lg border p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-05)]">
                  Mốc kinh nghiệm #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="text-xs text-[var(--color-05)] hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Input
                  value={item.role || ''}
                  onChange={(e) => updateItem(idx, { role: e.target.value })}
                  placeholder="Vị trí (VD: Senior Rust Engineer)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.company || ''}
                  onChange={(e) => updateItem(idx, { company: e.target.value })}
                  placeholder="Công ty / Tổ chức"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.period || ''}
                  onChange={(e) => updateItem(idx, { period: e.target.value })}
                  placeholder="Thời gian (VD: 2023 — Hiện tại)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.location || ''}
                  onChange={(e) =>
                    updateItem(idx, { location: e.target.value })
                  }
                  placeholder="Địa điểm (VD: Hà Nội / Remote)"
                  className="h-9 text-sm"
                />
              </div>
              <Input
                value={item.link || ''}
                onChange={(e) => updateItem(idx, { link: e.target.value })}
                placeholder="Website công ty (tuỳ chọn)"
                className="h-9 text-sm"
              />
              <Textarea
                value={item.description || ''}
                onChange={(e) =>
                  updateItem(idx, { description: e.target.value })
                }
                placeholder="Mô tả ngắn vai trò của bạn"
                rows={2}
                className="text-sm"
              />
              <div className="space-y-1">
                <label className="text-xs text-[var(--color-05)]">
                  Điểm nổi bật (mỗi dòng là 1 gạch đầu dòng)
                </label>
                <Textarea
                  value={(item.highlights || []).join('\n')}
                  onChange={(e) =>
                    updateItem(idx, {
                      highlights: e.target.value.split('\n'),
                    })
                  }
                  placeholder="Giảm 70% độ trễ API&#10;Dẫn dắt nhóm 5 kỹ sư..."
                  rows={3}
                  className="text-sm"
                />
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm mốc kinh nghiệm</span>
          </Button>
        </div>
      );
    }

    case 'projects': {
      const proj = data as Partial<IProjectsData>;
      const items = Array.isArray(proj.items) ? proj.items : [];

      const updateItem = (idx: number, patch: Partial<IProjectItem>) => {
        const next = items.map((it, i) =>
          i === idx ? { ...it, ...patch } : it,
        );
        onChangeData({ ...data, items: next });
      };

      const addItem = () => {
        onChangeData({
          ...data,
          items: [
            ...items,
            {
              id: uid('proj'),
              name: '',
              role: '',
              period: '',
              description: '',
              imageUrl: '',
              techStack: [],
              liveUrl: '',
              repoUrl: '',
              featured: false,
            },
          ],
        });
      };

      const removeItem = (idx: number) => {
        onChangeData({ ...data, items: items.filter((_, i) => i !== idx) });
      };

      return (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 space-y-3 rounded-lg border p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-05)]">
                  Dự án #{idx + 1}
                </span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--color-05)]">
                    <input
                      type="checkbox"
                      checked={Boolean(item.featured)}
                      onChange={(e) =>
                        updateItem(idx, { featured: e.target.checked })
                      }
                    />
                    <span>Nổi bật</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="text-xs text-[var(--color-05)] hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <Input
                  value={item.name || ''}
                  onChange={(e) => updateItem(idx, { name: e.target.value })}
                  placeholder="Tên dự án"
                  className="h-9 text-sm sm:col-span-2"
                />
                <Input
                  value={item.period || ''}
                  onChange={(e) => updateItem(idx, { period: e.target.value })}
                  placeholder="Năm (VD: 2026)"
                  className="h-9 text-sm"
                />
              </div>
              <Input
                value={item.role || ''}
                onChange={(e) => updateItem(idx, { role: e.target.value })}
                placeholder="Vai trò (VD: Creator & Lead Engineer)"
                className="h-9 text-sm"
              />
              <Textarea
                value={item.description || ''}
                onChange={(e) =>
                  updateItem(idx, { description: e.target.value })
                }
                placeholder="Mô tả bài toán, giải pháp và kết quả dự án"
                rows={2}
                className="text-sm"
              />
              <CommaListInput
                value={item.techStack || []}
                onChange={(nextStack) =>
                  updateItem(idx, { techStack: nextStack })
                }
                placeholder="Tech stack (phân cách bởi dấu phẩy: Rust, Next.js, MongoDB)"
                className="h-9 text-sm"
              />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Input
                  value={item.liveUrl || ''}
                  onChange={(e) => updateItem(idx, { liveUrl: e.target.value })}
                  placeholder="Link Live Demo (https://...)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.repoUrl || ''}
                  onChange={(e) => updateItem(idx, { repoUrl: e.target.value })}
                  placeholder="Link Source Code / GitHub"
                  className="h-9 text-sm"
                />
              </div>
              <InlineImageField
                label="Ảnh cover dự án (tuỳ chọn)"
                value={item.imageUrl || ''}
                onChange={(url) => updateItem(idx, { imageUrl: url })}
              />
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm dự án</span>
          </Button>
        </div>
      );
    }

    case 'skills': {
      const skills = data as Partial<ISkillsData>;
      const displayMode = skills.displayMode || 'tags';
      const groups = Array.isArray(skills.groups) ? skills.groups : [];

      const updateGroup = (idx: number, patch: Partial<ISkillGroup>) => {
        const next = groups.map((g, i) => (i === idx ? { ...g, ...patch } : g));
        onChangeData({ ...data, displayMode, groups: next });
      };

      const addGroup = () => {
        onChangeData({
          ...data,
          displayMode,
          groups: [
            ...groups,
            {
              id: uid('sg'),
              category: 'New Group',
              items: [{ name: 'Skill Name', level: 85 }],
            },
          ],
        });
      };

      const removeGroup = (idx: number) => {
        onChangeData({
          ...data,
          displayMode,
          groups: groups.filter((_, i) => i !== idx),
        });
      };

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--color-05)]">
              Kiểu hiển thị:
            </span>
            {(
              [
                { id: 'tags', label: 'Thẻ Tag' },
                { id: 'bars', label: 'Thanh mức độ' },
                { id: 'groups', label: 'Thẻ kèm %' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onChangeData({ ...data, displayMode: opt.id, groups })
                }
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  displayMode === opt.id
                    ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                    : 'border-[var(--border-color-01)]/25 text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {groups.map((group, gIdx) => (
            <div
              key={group.id || gIdx}
              className="border-[var(--border-color-01)]/20 space-y-2.5 rounded-lg border p-3.5"
            >
              <div className="flex items-center gap-2">
                <Input
                  value={group.category || ''}
                  onChange={(e) =>
                    updateGroup(gIdx, { category: e.target.value })
                  }
                  placeholder="Tên nhóm kỹ năng (VD: Backend, Design...)"
                  className="h-9 min-w-0 flex-1 text-sm"
                />
                <button
                  type="button"
                  aria-label="Xoá nhóm kỹ năng"
                  onClick={() => removeGroup(gIdx)}
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                {(group.items || []).map((entry, sIdx) => (
                  <div
                    key={sIdx}
                    className="border-[var(--border-color-01)]/15 flex flex-col gap-2 rounded-md border p-2 sm:flex-row sm:items-center sm:border-0 sm:p-0"
                  >
                    <Input
                      value={entry.name}
                      onChange={(e) => {
                        const nextItems = group.items.map((s, i) =>
                          i === sIdx ? { ...s, name: e.target.value } : s,
                        );
                        updateGroup(gIdx, { items: nextItems });
                      }}
                      placeholder="Tên kỹ năng"
                      className="h-9 min-w-0 flex-1 text-sm sm:h-8"
                    />
                    <div className="flex items-center gap-2 sm:shrink-0">
                      <Input
                        type="number"
                        min={10}
                        max={100}
                        value={entry.level ?? 80}
                        onChange={(e) => {
                          const nextItems = group.items.map((s, i) =>
                            i === sIdx
                              ? {
                                  ...s,
                                  level: Math.max(
                                    10,
                                    Math.min(100, Number(e.target.value) || 80),
                                  ),
                                }
                              : s,
                          );
                          updateGroup(gIdx, { items: nextItems });
                        }}
                        className="h-9 min-w-0 flex-1 text-sm sm:h-8 sm:w-20 sm:flex-none"
                        title="Mức độ (%)"
                      />
                      <button
                        type="button"
                        aria-label="Xoá kỹ năng"
                        onClick={() => {
                          updateGroup(gIdx, {
                            items: group.items.filter((_, i) => i !== sIdx),
                          });
                        }}
                        className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateGroup(gIdx, {
                      items: [...(group.items || []), { name: '', level: 85 }],
                    })
                  }
                  className="h-7 gap-1 text-xs"
                >
                  <Plus className="h-3 w-3" />
                  <span>Thêm kỹ năng</span>
                </Button>
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addGroup}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm nhóm kỹ năng</span>
          </Button>
        </div>
      );
    }

    case 'education': {
      const edu = data as Partial<IEducationData>;
      const items = Array.isArray(edu.items) ? edu.items : [];

      const updateItem = (idx: number, patch: Partial<IEducationItem>) => {
        onChangeData({
          ...data,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      return (
        <div className="space-y-3.5">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 space-y-2.5 rounded-lg border p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-05)]">
                  Học vấn / Chứng chỉ #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeData({
                      ...data,
                      items: items.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-[var(--color-05)] hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  value={item.school || ''}
                  onChange={(e) => updateItem(idx, { school: e.target.value })}
                  placeholder="Trường / Tổ chức cấp"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.degree || ''}
                  onChange={(e) => updateItem(idx, { degree: e.target.value })}
                  placeholder="Bằng cấp / Chứng chỉ"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.period || ''}
                  onChange={(e) => updateItem(idx, { period: e.target.value })}
                  placeholder="Niên khoá (VD: 2018 — 2022)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.gpa || ''}
                  onChange={(e) => updateItem(idx, { gpa: e.target.value })}
                  placeholder="GPA / Xếp loại (tuỳ chọn)"
                  className="h-9 text-sm"
                />
              </div>
              <Textarea
                value={item.description || ''}
                onChange={(e) =>
                  updateItem(idx, { description: e.target.value })
                }
                placeholder="Mô tả chuyên ngành hoặc thành tích nổi bật"
                rows={2}
                className="text-sm"
              />
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onChangeData({
                ...data,
                items: [
                  ...items,
                  {
                    id: uid('edu'),
                    school: '',
                    degree: '',
                    period: '',
                    description: '',
                    gpa: '',
                  },
                ],
              })
            }
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm học vấn / chứng chỉ</span>
          </Button>
        </div>
      );
    }

    case 'metrics': {
      const metrics = data as Partial<IMetricsData>;
      const items = Array.isArray(metrics.items) ? metrics.items : [];

      const updateItem = (idx: number, patch: Partial<IMetricItem>) => {
        onChangeData({
          ...data,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      return (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 flex flex-col gap-2 rounded-lg border p-3 sm:grid sm:grid-cols-12 sm:items-center"
            >
              <Input
                value={item.value || ''}
                onChange={(e) => updateItem(idx, { value: e.target.value })}
                placeholder="5+"
                className="h-9 min-w-0 text-sm sm:col-span-3"
              />
              <Input
                value={item.label || ''}
                onChange={(e) => updateItem(idx, { label: e.target.value })}
                placeholder="Nhãn (VD: Năm kinh nghiệm)"
                className="h-9 min-w-0 text-sm sm:col-span-4"
              />
              <div className="flex min-w-0 items-center gap-2 sm:col-span-5">
                <Input
                  value={item.detail || ''}
                  onChange={(e) => updateItem(idx, { detail: e.target.value })}
                  placeholder="Chú thích nhỏ"
                  className="h-9 min-w-0 flex-1 text-sm"
                />
                <button
                  type="button"
                  aria-label="Xoá chỉ số"
                  onClick={() =>
                    onChangeData({
                      ...data,
                      items: items.filter((_, i) => i !== idx),
                    })
                  }
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onChangeData({
                ...data,
                items: [
                  ...items,
                  { id: uid('metric'), value: '10+', label: '', detail: '' },
                ],
              })
            }
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm chỉ số</span>
          </Button>
        </div>
      );
    }

    case 'gallery': {
      const gallery = data as Partial<IGalleryData>;
      const columns = gallery.columns === 3 ? 3 : 2;
      const items = Array.isArray(gallery.items) ? gallery.items : [];

      const updateItem = (idx: number, patch: Partial<IGalleryItem>) => {
        onChangeData({
          ...data,
          columns,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      return (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--color-05)]">Số cột ảnh:</span>
            {([2, 3] as const).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => onChangeData({ ...data, columns: col, items })}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  columns === col
                    ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                    : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                }`}
              >
                {col} cột
              </button>
            ))}
          </div>
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 space-y-2.5 rounded-lg border p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-05)]">
                  Ảnh #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeData({
                      ...data,
                      columns,
                      items: items.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-[var(--color-05)] hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <InlineImageField
                label="Hình ảnh"
                value={item.imageUrl || ''}
                onChange={(url) => updateItem(idx, { imageUrl: url })}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  value={item.caption || ''}
                  onChange={(e) => updateItem(idx, { caption: e.target.value })}
                  placeholder="Chú thích ảnh"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.linkUrl || ''}
                  onChange={(e) => updateItem(idx, { linkUrl: e.target.value })}
                  placeholder="Liên kết khi bấm vào ảnh (tuỳ chọn)"
                  className="h-9 text-sm"
                />
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onChangeData({
                ...data,
                columns,
                items: [
                  ...items,
                  { id: uid('gal'), imageUrl: '', caption: '', linkUrl: '' },
                ],
              })
            }
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm ảnh mới</span>
          </Button>
        </div>
      );
    }

    case 'callout': {
      const callout = data as Partial<ICalloutData>;
      return (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
            <Input
              value={callout.emoji || ''}
              onChange={(e) => onChangeData({ ...data, emoji: e.target.value })}
              placeholder="✨"
              className="h-9 text-sm sm:col-span-1"
            />
            <Input
              value={callout.heading || ''}
              onChange={(e) =>
                onChangeData({ ...data, heading: e.target.value })
              }
              placeholder="Tiêu đề nổi bật"
              className="h-9 text-sm sm:col-span-5"
            />
          </div>
          <Textarea
            value={callout.text || ''}
            onChange={(e) => onChangeData({ ...data, text: e.target.value })}
            placeholder="Nội dung kêu gọi hợp tác hoặc trích dẫn tâm đắc..."
            rows={3}
            className="text-sm"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              value={callout.buttonLabel || ''}
              onChange={(e) =>
                onChangeData({ ...data, buttonLabel: e.target.value })
              }
              placeholder="Nhãn nút bấm (VD: Liên hệ ngay)"
              className="h-9 text-sm"
            />
            <Input
              value={callout.buttonUrl || ''}
              onChange={(e) =>
                onChangeData({ ...data, buttonUrl: e.target.value })
              }
              placeholder="Đường dẫn (mailto:... hoặc https://...)"
              className="h-9 text-sm"
            />
          </div>
        </div>
      );
    }

    case 'links': {
      const links = data as Partial<ILinksData>;
      const items = Array.isArray(links.items) ? links.items : [];

      const updateItem = (idx: number, patch: Partial<ILinkCardItem>) => {
        onChangeData({
          ...data,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      return (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 space-y-2 rounded-lg border p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-05)]">
                  Liên kết #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeData({
                      ...data,
                      items: items.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-[var(--color-05)] hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input
                  value={item.title || ''}
                  onChange={(e) => updateItem(idx, { title: e.target.value })}
                  placeholder="Tiêu đề liên kết"
                  className="h-9 text-sm sm:col-span-2"
                />
                <Input
                  value={item.badge || ''}
                  onChange={(e) => updateItem(idx, { badge: e.target.value })}
                  placeholder="Nhãn nhỏ (VD: Code)"
                  className="h-9 text-sm"
                />
              </div>
              <Input
                value={item.subtitle || ''}
                onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                placeholder="Mô tả ngắn"
                className="h-9 text-sm"
              />
              <Input
                value={item.url || ''}
                onChange={(e) => updateItem(idx, { url: e.target.value })}
                placeholder="https://..."
                className="h-9 text-sm"
              />
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onChangeData({
                ...data,
                items: [
                  ...items,
                  {
                    id: uid('lnk'),
                    title: '',
                    subtitle: '',
                    url: '',
                    badge: '',
                  },
                ],
              })
            }
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm liên kết</span>
          </Button>
        </div>
      );
    }

    case 'custom_cards': {
      const custom = data as Partial<ICustomCardsData>;
      const columns = custom.columns === 1 ? 1 : custom.columns === 2 ? 2 : 3;
      const items = Array.isArray(custom.items) ? custom.items : [];

      const updateItem = (idx: number, patch: Partial<ICustomCardItem>) => {
        onChangeData({
          ...data,
          columns,
          items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
      };

      return (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--color-05)]">Bố cục thẻ:</span>
            {([1, 2, 3] as const).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => onChangeData({ ...data, columns: col, items })}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  columns === col
                    ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                    : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                }`}
              >
                {col} cột
              </button>
            ))}
          </div>
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="border-[var(--border-color-01)]/20 space-y-2 rounded-lg border p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-05)]">
                  Thẻ tự chế #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeData({
                      ...data,
                      columns,
                      items: items.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-[var(--color-05)] hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input
                  value={item.badge || ''}
                  onChange={(e) => updateItem(idx, { badge: e.target.value })}
                  placeholder="Badge (VD: Award)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.title || ''}
                  onChange={(e) => updateItem(idx, { title: e.target.value })}
                  placeholder="Tiêu đề thẻ"
                  className="h-9 text-sm sm:col-span-2"
                />
              </div>
              <Input
                value={item.subtitle || ''}
                onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                placeholder="Phụ đề ngắn"
                className="h-9 text-sm"
              />
              <Textarea
                value={item.body || ''}
                onChange={(e) => updateItem(idx, { body: e.target.value })}
                placeholder="Nội dung chi tiết của thẻ..."
                rows={2}
                className="text-sm"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  value={item.linkText || ''}
                  onChange={(e) =>
                    updateItem(idx, { linkText: e.target.value })
                  }
                  placeholder="Nhãn link (tuỳ chọn)"
                  className="h-9 text-sm"
                />
                <Input
                  value={item.linkUrl || ''}
                  onChange={(e) => updateItem(idx, { linkUrl: e.target.value })}
                  placeholder="URL liên kết (tuỳ chọn)"
                  className="h-9 text-sm"
                />
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onChangeData({
                ...data,
                columns,
                items: [
                  ...items,
                  {
                    id: uid('cc'),
                    badge: '',
                    title: '',
                    subtitle: '',
                    body: '',
                    linkText: '',
                    linkUrl: '',
                  },
                ],
              })
            }
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm thẻ tự chế</span>
          </Button>
        </div>
      );
    }

    default:
      return null;
  }
}
