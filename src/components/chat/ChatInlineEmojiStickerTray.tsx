'use client';

import React, { useEffect } from 'react';

import { STICKER_COOLDOWN_MS } from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';

import { ChatEmojiStickerPanel } from '@/components/chat/ChatEmojiPickerPopover';

import type { IChatSticker } from '@/types/model/chat';

export interface ChatInlineEmojiStickerTrayProps {
  open: boolean;
  height: number;
  compact?: boolean;
  isKeyboardOverlay?: boolean;
  onClose: () => void;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker: (sticker: IChatSticker) => void;
  stickerCooldownRemainingMs?: number;
  stickerCooldownTotalMs?: number;
  isSendingSticker?: boolean;
  onSearchFocusChange?: (focused: boolean) => void;
}

const ChatInlineEmojiStickerTray = React.memo(
  function ChatInlineEmojiStickerTray({
    open,
    height,
    compact = false,
    isKeyboardOverlay = false,
    onClose,
    onSelectEmoji,
    onSelectSticker,
    stickerCooldownRemainingMs = 0,
    stickerCooldownTotalMs = STICKER_COOLDOWN_MS,
    isSendingSticker = false,
    onSearchFocusChange,
  }: ChatInlineEmojiStickerTrayProps) {
    const { t } = useTranslation();

    useEffect(() => {
      if (!open) return;
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          onClose();
        }
      };
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }, [open, onClose]);

    if (!open) {
      return null;
    }

    return (
      <div
        role="region"
        aria-label={t('chat.emojiTrayRegionAria')}
        data-chat-emoji-tray="inline"
        data-tray-height={height}
        style={{ height: `${height}px` }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
          }
        }}
        className={`flex w-full shrink-0 flex-col overflow-hidden border-t border-foreground/15 bg-[var(--color-11)] text-[var(--color-01)] duration-150 animate-in fade-in-0 ${
          compact ? 'max-h-[58%]' : 'max-h-[52%]'
        } ${isKeyboardOverlay ? '' : 'pb-[env(safe-area-inset-bottom)]'}`}
      >
        <ChatEmojiStickerPanel
          mode="composer"
          layout="inline"
          active={open}
          compact={compact}
          onSelectEmoji={onSelectEmoji}
          onSelectSticker={onSelectSticker}
          stickerCooldownRemainingMs={stickerCooldownRemainingMs}
          stickerCooldownTotalMs={stickerCooldownTotalMs}
          isSendingSticker={isSendingSticker}
          closeOnEmojiSelect={false}
          closeOnStickerSelect={true}
          onClose={onClose}
          onSearchFocusChange={onSearchFocusChange}
        />
      </div>
    );
  },
);

export default ChatInlineEmojiStickerTray;
