'use client';

import React, { useCallback, useEffect, useState } from 'react';

import { resolveInlineTrayHeightPx } from '@/lib/chat/pickerGridNav';
import { useTranslation } from '@/lib/i18n/engine';

import {
  type ChatPickerTab,
  ChatEmojiStickerPanel,
} from '@/components/chat/picker/ChatEmojiStickerPanel';
import { STICKER_COOLDOWN_MS } from '@/components/chat/shared/stickerLite';

import type { IChatSticker } from '@/types/model/chat';

export interface ChatInlineEmojiStickerTrayProps {
  open: boolean;
  height: number;
  compact?: boolean;
  isKeyboardOverlay?: boolean;
  onClose: () => void;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker: (sticker: IChatSticker) => void;
  onBackspace?: () => void;
  onActiveTabChange?: (tab: ChatPickerTab) => void;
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
    onBackspace,
    onActiveTabChange,
    stickerCooldownRemainingMs = 0,
    stickerCooldownTotalMs = STICKER_COOLDOWN_MS,
    isSendingSticker = false,
    onSearchFocusChange,
  }: ChatInlineEmojiStickerTrayProps) {
    const { t } = useTranslation();
    const [isSearchActive, setIsSearchActive] = useState(false);

    useEffect(() => {
      if (!open) {
        setIsSearchActive(false);
        return;
      }
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          onClose();
        }
      };
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }, [open, onClose]);

    const handleSearchFocusChange = useCallback(
      (focused: boolean) => {
        onSearchFocusChange?.(focused);
      },
      [onSearchFocusChange],
    );

    if (!open) {
      return null;
    }

    const effectiveHeight = resolveInlineTrayHeightPx(height, isSearchActive);

    return (
      <div
        role="region"
        aria-label={t('chat.emojiTrayRegionAria')}
        data-chat-emoji-tray="inline"
        data-tray-height={effectiveHeight}
        data-tray-search-active={isSearchActive ? 'true' : 'false'}
        style={{ height: `${effectiveHeight}px` }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
          }
        }}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
          }
        }}
        className={`relative z-10 flex w-full shrink-0 flex-col overflow-hidden border-t border-foreground/15 bg-[var(--color-11)] text-[var(--color-01)] duration-150 animate-in fade-in-0 ${
          isSearchActive
            ? 'max-h-[82%]'
            : compact
              ? 'max-h-[60%]'
              : 'max-h-[56%]'
        } ${isKeyboardOverlay ? '' : 'pb-[env(safe-area-inset-bottom)]'}`}
      >
        <ChatEmojiStickerPanel
          mode="composer"
          layout="inline"
          active={open}
          compact={compact}
          onSelectEmoji={onSelectEmoji}
          onSelectSticker={onSelectSticker}
          onBackspace={onBackspace}
          onActiveTabChange={onActiveTabChange}
          stickerCooldownRemainingMs={stickerCooldownRemainingMs}
          stickerCooldownTotalMs={stickerCooldownTotalMs}
          isSendingSticker={isSendingSticker}
          closeOnEmojiSelect={false}
          closeOnStickerSelect={true}
          onClose={onClose}
          onSearchFocusChange={handleSearchFocusChange}
          onSearchActiveChange={setIsSearchActive}
        />
      </div>
    );
  },
);

export default ChatInlineEmojiStickerTray;
