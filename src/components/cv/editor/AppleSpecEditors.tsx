'use client';

import { Plus, Trash2 } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import type { BlockEditorSectionProps } from './shared';

import {
  type CredentialKind,
  type ICredentialItem,
  type ICredentialsBarData,
  type IQuoteManifestoData,
  type ITechStackData,
  type ITechStackGroup,
  type ITechStackItem,
  type TechStackTier,
  uid,
} from '@/types/model/cv';

export function TechStackEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
                ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                : 'border-foreground/25 text-[var(--color-05)]'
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
            className="space-y-2.5 rounded-xl border border-foreground/20 p-3.5"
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
              onChange={(e) => updateGroup(gIdx, { summary: e.target.value })}
              placeholder="Mô tả 1 dòng về nhóm công nghệ (tuỳ chọn)"
              className="h-8 text-xs"
            />

            <div className="space-y-2">
              {entries.map((entry, sIdx) => (
                <div key={sIdx} className="flex flex-wrap items-center gap-1.5">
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
                            ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                            : 'border-foreground/25 text-[var(--color-05)]'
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

export function QuoteManifestoEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
                ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                : 'border-foreground/25 text-[var(--color-05)]'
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
          onChange={(e) => onChangeData({ ...data, author: e.target.value })}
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

export function CredentialsBarEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
            className="space-y-2.5 rounded-xl border border-foreground/20 p-3.5"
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
                      ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                      : 'border-foreground/25 text-[var(--color-05)]'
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
                onChange={(e) => updateItem(idx, { period: e.target.value })}
                placeholder="Thời gian / Điểm (VD: 2024)"
                className="h-9 text-sm"
              />
              <Input
                value={item.detail || ''}
                onChange={(e) => updateItem(idx, { detail: e.target.value })}
                placeholder="Mô tả chi tiết ngắn"
                className="h-9 text-sm sm:col-span-2"
              />
            </div>

            {/* 5-segment proficiency meter control */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
              <span className="text-[var(--color-05)]">
                Thước mức độ (tuỳ chọn - ngôn ngữ):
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
                        ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                        : 'border-foreground/25 text-[var(--color-05)]'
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
