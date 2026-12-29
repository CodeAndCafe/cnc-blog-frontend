'use client';

import { ArrowDown } from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

export interface ChatJumpToLatestPillProps {
  visible: boolean;
  unreadNewCount: number;
  compact?: boolean;
  onJumpToLatest: () => void;
}

export default function ChatJumpToLatestPill({
  visible,
  unreadNewCount,
  compact = false,
  onJumpToLatest,
}: ChatJumpToLatestPillProps) {
  const { t } = useTranslation();

  if (!visible) return null;

  const label =
    unreadNewCount > 0
      ? t('chat.newMessagesCount', {
          count: unreadNewCount,
          defaultValue: `${unreadNewCount} new`,
        })
      : t('chat.jumpToLatest', {
          defaultValue: 'Jump to latest',
        });

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center ${
        compact ? 'bottom-2' : 'bottom-3'
      }`}
    >
      <button
        type="button"
        data-chat-jump-to-latest="true"
        onClick={onJumpToLatest}
        aria-label={label}
        className="pointer-events-auto inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-full border border-foreground/20 bg-[var(--surface-card)] px-4 py-2 text-xs font-semibold text-[var(--color-01)] shadow-lg ring-1 ring-black/5 transition-transform duration-150 hover:scale-[1.03] hover:border-[var(--color-02)] hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] dark:ring-white/10"
      >
        <ArrowDown className="h-4 w-4 shrink-0 text-[var(--color-02)]" />
        <span>{label}</span>
      </button>
    </div>
  );
}
