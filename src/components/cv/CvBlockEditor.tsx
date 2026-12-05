'use client';

import { Plus, Trash2, Upload } from 'lucide-react';
import dynamic from 'next/dynamic';
import React, { useMemo, useRef, useState } from 'react';

import 'react-quill/dist/quill.snow.css';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';

import { uploadImageRequest } from '@/requests/common/uploadImg';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import {
  type ICalloutData,
  type ICustomCardItem,
  type ICustomCardsData,
  type ICvBlock,
  type IEducationData,
  type IEducationItem,
  type IExperienceData,
  type IExperienceItem,
  type IGalleryData,
  type IGalleryItem,
  type ILinkCardItem,
  type ILinksData,
  type IMetricItem,
  type IMetricsData,
  type IProjectItem,
  type IProjectsData,
  type IRichCanvasData,
  type ISkillGroup,
  type ISkillsData,
  uid,
} from '@/types/model/cv';

const ReactQuill = dynamic(() => import('react-quill'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center gap-2 rounded-lg border border-[var(--border-color-01)]/20 p-6 text-sm text-[var(--color-05)]">
      <Spinner />
      <span>Đang tải trình soạn thảo...</span>
    </div>
  ),
});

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
  placeholder = 'https://... hoặc tải ảnh từ máy',
}: InlineImageFieldProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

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
      <div className="flex items-center gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-9 text-sm"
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
          className="h-9 shrink-0 gap-1.5"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{uploading ? 'Đang tải...' : 'Tải ảnh'}</span>
        </Button>
      </div>
      {previewUrl && (
        <div className="mt-1.5 flex items-center gap-2">
          <img
            src={previewUrl}
            alt="Preview"
            className="h-12 w-20 rounded-md border border-[var(--border-color-01)]/20 object-cover"
          />
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs text-[var(--color-05)] hover:text-red-500"
          >
            Xoá ảnh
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
            <ReactQuill
              theme="snow"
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
              onChangeData({
                ...data,
                html: `${html}<p><img src="${url}" alt="CV visual" /></p>`,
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
        const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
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
              className="space-y-3 rounded-lg border border-[var(--border-color-01)]/20 p-3.5"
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
        const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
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
              className="space-y-3 rounded-lg border border-[var(--border-color-01)]/20 p-3.5"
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
              <Input
                value={(item.techStack || []).join(', ')}
                onChange={(e) =>
                  updateItem(idx, {
                    techStack: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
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
                    ? 'border-[var(--color-02)] bg-[var(--color-02)]/15 text-[var(--color-02)]'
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
              className="space-y-2.5 rounded-lg border border-[var(--border-color-01)]/20 p-3.5"
            >
              <div className="flex items-center gap-2">
                <Input
                  value={group.category || ''}
                  onChange={(e) =>
                    updateGroup(gIdx, { category: e.target.value })
                  }
                  placeholder="Tên nhóm kỹ năng (VD: Backend, Design...)"
                  className="h-9 text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeGroup(gIdx)}
                  className="p-1.5 text-[var(--color-05)] hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                {(group.items || []).map((entry, sIdx) => (
                  <div key={sIdx} className="flex items-center gap-2">
                    <Input
                      value={entry.name}
                      onChange={(e) => {
                        const nextItems = group.items.map((s, i) =>
                          i === sIdx ? { ...s, name: e.target.value } : s,
                        );
                        updateGroup(gIdx, { items: nextItems });
                      }}
                      placeholder="Tên kỹ năng"
                      className="h-8 text-sm"
                    />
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
                      className="h-8 w-20 text-sm"
                      title="Mức độ (%)"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateGroup(gIdx, {
                          items: group.items.filter((_, i) => i !== sIdx),
                        });
                      }}
                      className="text-[var(--color-05)] hover:text-red-500"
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
              className="space-y-2.5 rounded-lg border border-[var(--border-color-01)]/20 p-3.5"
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
              className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--border-color-01)]/20 p-3 sm:grid-cols-12"
            >
              <Input
                value={item.value || ''}
                onChange={(e) => updateItem(idx, { value: e.target.value })}
                placeholder="5+"
                className="h-9 text-sm sm:col-span-3"
              />
              <Input
                value={item.label || ''}
                onChange={(e) => updateItem(idx, { label: e.target.value })}
                placeholder="Nhãn (VD: Năm kinh nghiệm)"
                className="h-9 text-sm sm:col-span-4"
              />
              <Input
                value={item.detail || ''}
                onChange={(e) => updateItem(idx, { detail: e.target.value })}
                placeholder="Chú thích nhỏ"
                className="h-9 text-sm sm:col-span-4"
              />
              <button
                type="button"
                onClick={() =>
                  onChangeData({
                    ...data,
                    items: items.filter((_, i) => i !== idx),
                  })
                }
                className="flex items-center justify-center text-[var(--color-05)] hover:text-red-500 sm:col-span-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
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
                    ? 'border-[var(--color-02)] bg-[var(--color-02)]/15 text-[var(--color-02)]'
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
              className="space-y-2.5 rounded-lg border border-[var(--border-color-01)]/20 p-3.5"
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
              onChange={(e) =>
                onChangeData({ ...data, emoji: e.target.value })
              }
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
              className="space-y-2 rounded-lg border border-[var(--border-color-01)]/20 p-3"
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
      const columns =
        custom.columns === 1 ? 1 : custom.columns === 2 ? 2 : 3;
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
                    ? 'border-[var(--color-02)] bg-[var(--color-02)]/15 text-[var(--color-02)]'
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
              className="space-y-2 rounded-lg border border-[var(--border-color-01)]/20 p-3.5"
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
