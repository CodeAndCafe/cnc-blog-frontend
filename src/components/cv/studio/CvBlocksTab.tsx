import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import CvBlockEditor from '@/components/cv/CvBlockEditor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import {
  CV_BLOCK_CATALOG,
  type CvBlockSpan,
  type CvBlockStyleVariant,
  type CvBlockType,
  type ICvBlock,
} from '@/types/model/cv';

export interface CvBlocksTabProps {
  blocks: ICvBlock[];
  expandedBlockId: string | null;
  showAddPalette: boolean;
  onToggleAddPalette: () => void;
  onToggleExpand: (blockId: string | null) => void;
  onAddBlock: (type: CvBlockType) => void;
  onUpdateBlock: (blockId: string, patch: Partial<ICvBlock>) => void;
  onMoveBlock: (index: number, direction: -1 | 1) => void;
  onDuplicateBlock: (index: number) => void;
  onDeleteBlock: (blockId: string) => void;
}

export function CvBlocksTab({
  blocks,
  expandedBlockId,
  showAddPalette,
  onToggleAddPalette,
  onToggleExpand,
  onAddBlock,
  onUpdateBlock,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
}: CvBlocksTabProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--color-01)]">
              {t('pages.cv.blocksHeading')}
            </h2>
            <p className="text-xs text-[var(--color-05)]">
              {t('pages.cv.blocksDesc')}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onToggleAddPalette}
            className="gap-1.5 bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>{t('pages.cv.addBlockBtn')}</span>
          </Button>
        </div>

        {showAddPalette && (
          <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
            {CV_BLOCK_CATALOG.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => onAddBlock(item.type)}
                className="rounded-xl border border-[var(--border-subtle)] p-3 text-left transition-colors hover:border-[var(--color-02)] hover:bg-[var(--surface-accent-soft)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--color-01)]">
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="shrink-0 rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
                      {item.badge}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-xs text-[var(--color-05)]">
                  {item.shortDesc}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Block Accordion Stack */}
      <div className="space-y-3">
        {blocks.map((block, idx) => {
          const isExpanded = expandedBlockId === block.id;
          const catalogEntry = CV_BLOCK_CATALOG.find(
            (c) => c.type === block.type,
          );

          return (
            <div
              key={block.id}
              className={`rounded-2xl border transition-colors ${
                isExpanded
                  ? 'border-[var(--color-02)] bg-[var(--surface-card)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'
              }`}
            >
              <div className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                <button
                  type="button"
                  onClick={() => onToggleExpand(isExpanded ? null : block.id)}
                  className="flex min-h-[40px] w-full min-w-0 flex-1 items-center gap-2.5 text-left sm:min-h-0 sm:w-auto"
                >
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[var(--brand-accent-ink)]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-05)]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--color-01)]">
                        {block.title || catalogEntry?.label || block.type}
                      </span>
                      <span className="shrink-0 rounded bg-[var(--surface-media-placeholder)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--color-05)]">
                        {block.span === 'half' ? '1/2' : 'Full'}
                      </span>
                    </div>
                    <div className="truncate text-xs text-[var(--color-05)]">
                      {catalogEntry?.label || block.type}
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center justify-end gap-1 border-t border-[var(--border-subtle)] pt-2 sm:border-t-0 sm:pt-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveBlock(idx, -1)}
                    aria-label={t('pages.cv.moveUpAria')}
                    title={t('pages.cv.moveUpAria')}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] disabled:opacity-30 sm:min-h-[32px] sm:min-w-[32px]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === blocks.length - 1}
                    onClick={() => onMoveBlock(idx, 1)}
                    aria-label={t('pages.cv.moveDownAria')}
                    title={t('pages.cv.moveDownAria')}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] disabled:opacity-30 sm:min-h-[32px] sm:min-w-[32px]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBlock(block.id, {
                        visible: !block.visible,
                      })
                    }
                    aria-label={
                      block.visible
                        ? t('pages.cv.hideBlockAria')
                        : t('pages.cv.showBlockAria')
                    }
                    title={
                      block.visible
                        ? t('pages.cv.hideBlockAria')
                        : t('pages.cv.showBlockAria')
                    }
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] sm:min-h-[32px] sm:min-w-[32px]"
                  >
                    {block.visible ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-[var(--color-07)]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateBlock(idx)}
                    aria-label={t('pages.cv.duplicateBlockAria')}
                    title={t('pages.cv.duplicateBlockAria')}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] sm:min-h-[32px] sm:min-w-[32px]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBlock(block.id)}
                    aria-label={t('pages.cv.deleteBlockAria')}
                    title={t('pages.cv.deleteBlockAria')}
                    className="ml-2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-red-500/10 hover:text-[var(--color-09)] sm:min-h-[32px] sm:min-w-[32px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="space-y-4 border-t border-[var(--border-subtle)] p-3.5 sm:p-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--color-05)]">
                        {t('pages.cv.blockTitleLabel')}
                      </label>
                      <Input
                        value={block.title}
                        onChange={(e) =>
                          onUpdateBlock(block.id, {
                            title: e.target.value,
                          })
                        }
                        placeholder={t('pages.cv.blockTitlePlaceholder')}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--color-05)]">
                        {t('pages.cv.blockSubtitleLabel')}
                      </label>
                      <Input
                        value={block.subtitle}
                        onChange={(e) =>
                          onUpdateBlock(block.id, {
                            subtitle: e.target.value,
                          })
                        }
                        placeholder={t('pages.cv.blockSubtitlePlaceholder')}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>

                  {/* Span & Style controls */}
                  <div className="flex flex-wrap items-center gap-4 rounded-lg bg-[var(--surface-media-placeholder)] px-3 py-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-[var(--color-05)]">
                        {t('pages.cv.widthLabel')}
                      </span>
                      {(
                        [
                          {
                            id: 'full',
                            label: t('pages.cv.widthFull'),
                          },
                          {
                            id: 'half',
                            label: t('pages.cv.widthHalf'),
                          },
                        ] as Array<{
                          id: CvBlockSpan;
                          label: string;
                        }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateBlock(block.id, {
                              span: opt.id,
                            })
                          }
                          className={`inline-flex min-h-[36px] items-center rounded px-2.5 py-1.5 font-medium sm:min-h-0 sm:px-2 sm:py-0.5 ${
                            block.span === opt.id
                              ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                              : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-[var(--color-05)]">
                        {t('pages.cv.styleLabel')}
                      </span>
                      {(
                        [
                          {
                            id: 'card',
                            label: t('pages.cv.styleCard'),
                          },
                          {
                            id: 'bordered',
                            label: t('pages.cv.styleBordered'),
                          },
                          {
                            id: 'accent',
                            label: t('pages.cv.styleAccent'),
                          },
                          {
                            id: 'default',
                            label: t('pages.cv.styleDefault'),
                          },
                          {
                            id: 'minimal',
                            label: t('pages.cv.styleMinimal'),
                          },
                        ] as Array<{
                          id: CvBlockStyleVariant;
                          label: string;
                        }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateBlock(block.id, {
                              styleVariant: opt.id,
                            })
                          }
                          className={`inline-flex min-h-[36px] items-center rounded px-2.5 py-1.5 font-medium sm:min-h-0 sm:px-2 sm:py-0.5 ${
                            block.styleVariant === opt.id
                              ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                              : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <CvBlockEditor
                    block={block}
                    onChangeData={(nextData) =>
                      onUpdateBlock(block.id, { data: nextData })
                    }
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
