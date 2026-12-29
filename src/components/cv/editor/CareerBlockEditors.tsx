'use client';

import { Plus, Trash2 } from 'lucide-react';
import React, { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import {
  type BlockEditorSectionProps,
  ClientQuillEditor,
  CommaListInput,
  escapeHtmlAttr,
  InlineImageField,
} from './shared';

import {
  type IEducationData,
  type IEducationItem,
  type IExperienceData,
  type IExperienceItem,
  type IProjectItem,
  type IProjectsData,
  type IRichCanvasData,
  type ISkillGroup,
  type ISkillsData,
  uid,
} from '@/types/model/cv';

export function RichCanvasEditor({
  blockTitle,
  data,
  onChangeData,
}: BlockEditorSectionProps & { blockTitle?: string }) {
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

  const rich = data as Partial<IRichCanvasData>;
  const html = rich.html || '';

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--color-05)]">
        Tự do viết nội dung, trích dẫn, đoạn mã, danh sách hoặc gắn thêm ảnh vào
        trang CV của bạn.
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
          const altBase = blockTitle?.trim()
            ? `${blockTitle.trim()} illustration`
            : 'Portfolio illustration';
          const safeUrl = escapeHtmlAttr(url);
          const safeAlt = escapeHtmlAttr(altBase);
          onChangeData({
            ...data,
            html: `${html}<p><img src="${safeUrl}" alt="${safeAlt}" /></p>`,
          });
        }}
      />
    </div>
  );
}

export function ExperienceEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
          className="space-y-3 rounded-lg border border-foreground/20 p-3.5"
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
              placeholder="Thời gian (VD: 2023 - Hiện tại)"
              className="h-9 text-sm"
            />
            <Input
              value={item.location || ''}
              onChange={(e) => updateItem(idx, { location: e.target.value })}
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
            onChange={(e) => updateItem(idx, { description: e.target.value })}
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

export function ProjectsEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
          className="space-y-3 rounded-lg border border-foreground/20 p-3.5"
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
            onChange={(e) => updateItem(idx, { description: e.target.value })}
            placeholder="Mô tả bài toán, giải pháp và kết quả dự án"
            rows={2}
            className="text-sm"
          />
          <CommaListInput
            value={item.techStack || []}
            onChange={(nextStack) => updateItem(idx, { techStack: nextStack })}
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

export function SkillsEditor({ data, onChangeData }: BlockEditorSectionProps) {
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
                ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                : 'border-foreground/25 text-[var(--color-05)] hover:text-[var(--color-01)]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {groups.map((group, gIdx) => (
        <div
          key={group.id || gIdx}
          className="space-y-2.5 rounded-lg border border-foreground/20 p-3.5"
        >
          <div className="flex items-center gap-2">
            <Input
              value={group.category || ''}
              onChange={(e) => updateGroup(gIdx, { category: e.target.value })}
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
                className="flex flex-col gap-2 rounded-md border border-foreground/15 p-2 sm:flex-row sm:items-center sm:border-0 sm:p-0"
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

export function EducationEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
          className="space-y-2.5 rounded-lg border border-foreground/20 p-3.5"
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
              placeholder="Niên khoá (VD: 2018 - 2022)"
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
            onChange={(e) => updateItem(idx, { description: e.target.value })}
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
