'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import React, { useState } from 'react';

import {
  ChatEmojiStickerPanel,
  type ChatEmojiStickerPanelProps,
  type ChatPickerTab,
} from '@/components/chat/picker/ChatEmojiStickerPanel';
import { STICKER_COOLDOWN_MS } from '@/components/chat/shared/stickerLite';

import type { IChatSticker } from '@/types/model/chat';

export { ChatEmojiStickerPanel };
export type { ChatEmojiStickerPanelProps, ChatPickerTab };

export interface ChatEmojiPickerPopoverProps {
  mode?: 'composer' | 'reaction';
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: IChatSticker) => void;
  onBackspace?: () => void;
  onActiveTabChange?: (tab: ChatPickerTab) => void;
  stickerCooldownRemainingMs?: number;
  stickerCooldownTotalMs?: number;
  isSendingSticker?: boolean;
  closeOnStickerSelect?: boolean;
  trigger: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  disabled?: boolean;
}

export default function ChatEmojiPickerPopover({
  mode = 'composer',
  onSelectEmoji,
  onSelectSticker,
  onBackspace,
  onActiveTabChange,
  stickerCooldownRemainingMs = 0,
  stickerCooldownTotalMs = STICKER_COOLDOWN_MS,
  isSendingSticker = false,
  closeOnStickerSelect = true,
  trigger,
  open: controlledOpen,
  onOpenChange,
  side = 'top',
  align = 'start',
  sideOffset = 8,
  disabled = false,
}: ChatEmojiPickerPopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  if (disabled) {
    return <>{trigger}</>;
  }

  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          onCloseAutoFocus={(e) => {
            if (mode === 'composer') {
              // Composer restores focus & caret explicitly via requestAnimationFrame
              e.preventDefault();
            }
          }}
          className={`${
            mode === 'reaction' ? 'z-[85]' : 'z-50'
          } w-[min(340px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-foreground/20 bg-[var(--color-11)] text-[var(--color-01)] shadow-[var(--shadow-popover)] outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95`}
        >
          <ChatEmojiStickerPanel
            mode={mode}
            layout="popover"
            active={isOpen}
            onSelectEmoji={onSelectEmoji}
            onSelectSticker={onSelectSticker}
            onBackspace={onBackspace}
            onActiveTabChange={onActiveTabChange}
            stickerCooldownRemainingMs={stickerCooldownRemainingMs}
            stickerCooldownTotalMs={stickerCooldownTotalMs}
            isSendingSticker={isSendingSticker}
            closeOnEmojiSelect={true}
            closeOnStickerSelect={closeOnStickerSelect}
            onClose={() => setOpen(false)}
          />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
