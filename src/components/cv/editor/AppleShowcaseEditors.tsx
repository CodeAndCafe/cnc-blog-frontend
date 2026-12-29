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
  Zap,
} from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { type BlockEditorSectionProps, CommaListInput } from './shared';

import {
  type AppleBentoIcon,
  type AppleBentoSize,
  type AppleBentoTone,
  type IAppleBentoData,
  type IAppleBentoItem,
  type IImpactMetric,
  type IImpactSpotlightData,
  type IImpactSpotlightItem,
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

export function AppleBentoEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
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
          className="space-y-3 rounded-xl border border-foreground/20 p-3.5"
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
                      ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                      : 'border-foreground/25 text-[var(--color-05)]'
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
                      ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                      : 'border-foreground/25 text-[var(--color-05)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Icon selector */}
          <div className="space-y-1">
            <span className="text-xs text-[var(--color-05)]">Biểu tượng:</span>
            <div className="flex flex-wrap gap-1.5">
              {APPLE_BENTO_ICON_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  title={label}
                  onClick={() => updateItem(idx, { icon: id })}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                    item.icon === id
                      ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                      : 'border-foreground/25 text-[var(--color-05)] hover:text-[var(--color-01)]'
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
            onChange={(e) => updateItem(idx, { description: e.target.value })}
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

export function ImpactSpotlightEditor({
  data,
  onChangeData,
}: BlockEditorSectionProps) {
  const spotlight = data as Partial<IImpactSpotlightData>;
  const items = Array.isArray(spotlight.items) ? spotlight.items : [];

  const updateItem = (idx: number, patch: Partial<IImpactSpotlightItem>) => {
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
            className="space-y-3 rounded-xl border border-foreground/20 p-3.5"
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
                onChange={(e) => updateItem(idx, { eyebrow: e.target.value })}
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
                onChange={(e) => updateItem(idx, { period: e.target.value })}
                placeholder="Thời gian (VD: 2024 - Present)"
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
              onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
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
                  onChange={(e) => updateItem(idx, { outcome: e.target.value })}
                  placeholder="Kết quả đo lường được..."
                  rows={3}
                  className="text-sm"
                />
              </div>
            </div>

            {/* KPI Metrics */}
            <div className="space-y-2 rounded-lg bg-foreground/[0.02] p-2.5">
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
                  className="flex flex-col gap-2 rounded-md border border-foreground/15 p-2 sm:flex-row sm:items-center sm:border-0 sm:p-0"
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
