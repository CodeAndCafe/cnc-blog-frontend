'use client';

import { Plus, Trash2 } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { type BlockEditorSectionProps, InlineImageField } from './shared';

import {
  type ICalloutData,
  type ICustomCardItem,
  type ICustomCardsData,
  type IGalleryData,
  type IGalleryItem,
  type ILinkCardItem,
  type ILinksData,
  type IMetricItem,
  type IMetricsData,
  uid,
} from '@/types/model/cv';

export function MetricsEditor({ data, onChangeData }: BlockEditorSectionProps) {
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
          className="flex flex-col gap-2 rounded-lg border border-foreground/20 p-3 sm:grid sm:grid-cols-12 sm:items-center"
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

export function GalleryEditor({ data, onChangeData }: BlockEditorSectionProps) {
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
                ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                : 'border-foreground/25 text-[var(--color-05)]'
            }`}
          >
            {col} cột
          </button>
        ))}
      </div>
      {items.map((item, idx) => (
        <div
          key={item.id || idx}
          className="space-y-2.5 rounded-lg border border-foreground/20 p-3.5"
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

export function CalloutEditor({ data, onChangeData }: BlockEditorSectionProps) {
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
          onChange={(e) => onChangeData({ ...data, heading: e.target.value })}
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
          onChange={(e) => onChangeData({ ...data, buttonUrl: e.target.value })}
          placeholder="Đường dẫn (mailto:... hoặc https://...)"
          className="h-9 text-sm"
        />
      </div>
    </div>
  );
}

export function LinksEditor({ data, onChangeData }: BlockEditorSectionProps) {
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
          className="space-y-2 rounded-lg border border-foreground/20 p-3"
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

export function CustomCardsEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
                ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                : 'border-foreground/25 text-[var(--color-05)]'
            }`}
          >
            {col} cột
          </button>
        ))}
      </div>
      {items.map((item, idx) => (
        <div
          key={item.id || idx}
          className="space-y-2 rounded-lg border border-foreground/20 p-3.5"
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
              onChange={(e) => updateItem(idx, { linkText: e.target.value })}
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
