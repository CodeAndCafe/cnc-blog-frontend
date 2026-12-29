'use client';

import { Sticker } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { getLocalizedStickerLabelLite } from '@/components/chat/shared/stickerLite';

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
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setImgLoaded(true);
    } else {
      setImgLoaded(false);
    }
  }, [sticker.url]);

  const label = getLocalizedStickerLabelLite(sticker, activeLang);
  const dimensionPx = compact ? 124 : 144;
  const sizeClass = compact
    ? 'h-[124px] w-[124px]'
    : 'h-[124px] w-[124px] sm:h-[144px] sm:w-[144px]';

  if (imgFailed || !sticker.url) {
    return (
      <div
        role="img"
        aria-label={`${label} (${t('chat.stickerLoadError', { defaultValue: 'Sticker unavailable' })})`}
        title={label}
        className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-foreground/20 bg-muted/40 px-3 text-center text-[var(--color-05)] ${sizeClass}`}
      >
        <Sticker className="h-7 w-7 opacity-70" aria-hidden="true" />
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
      {!imgLoaded && (
        <span
          aria-hidden="true"
          data-sticker-message-shimmer="true"
          className="absolute inset-2 animate-pulse rounded-2xl bg-foreground/[0.08]"
        />
      )}
      <img
        ref={imgRef}
        src={sticker.url}
        alt={label}
        title={label}
        width={dimensionPx}
        height={dimensionPx}
        loading={isOptimistic ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setImgLoaded(true)}
        onError={() => {
          setImgLoaded(false);
          setImgFailed(true);
        }}
        className={`h-full w-full bg-transparent object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.16)] transition-[transform,opacity] duration-150 hover:scale-[1.04] dark:drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)] ${
          imgLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
