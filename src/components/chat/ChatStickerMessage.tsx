'use client';

import { Sticker } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { getLocalizedStickerLabel } from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';

import type { IChatSticker } from '@/types/model/chat';

export interface ChatStickerMessageProps {
  sticker: IChatSticker;
  compact?: boolean;
  isOptimistic?: boolean;
}

export default function ChatStickerMessage({
  sticker,
  compact = false,
  isOptimistic = false,
}: ChatStickerMessageProps) {
  const { i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [sticker.url]);

  const label = getLocalizedStickerLabel(sticker, activeLang);
  const dimensionPx = compact ? 124 : 144;
  const sizeClass = compact
    ? 'h-[124px] w-[124px]'
    : 'h-[124px] w-[124px] sm:h-[144px] sm:w-[144px]';

  if (imgFailed || !sticker.url) {
    return (
      <div
        title={label}
        className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-foreground/20 bg-muted/40 px-3 text-center text-[var(--color-05)] ${sizeClass}`}
      >
        <Sticker className="h-7 w-7 opacity-70" />
        <span className="line-clamp-2 text-[11px] font-medium">{label}</span>
      </div>
    );
  }

  return (
    <div
      className={`relative select-none transition-opacity duration-150 ${sizeClass} ${
        isOptimistic ? 'opacity-80' : 'opacity-100'
      }`}
    >
      <img
        src={sticker.url}
        alt={label}
        title={label}
        width={dimensionPx}
        height={dimensionPx}
        loading={isOptimistic ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onError={() => setImgFailed(true)}
        className="h-full w-full bg-transparent object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.16)] transition-transform duration-150 hover:scale-[1.04] dark:drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
      />
    </div>
  );
}
