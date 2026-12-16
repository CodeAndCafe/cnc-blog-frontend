'use client';

import { Plus } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QUICK_REACTION_EMOJIS } from '@/lib/chat/emojiCatalog';

import ChatEmojiPickerPopover from '@/components/chat/ChatEmojiPickerPopover';

import type {
  IChatParticipant,
  IChatReactionSummary,
  IChatUserDirectory,
} from '@/types/model/chat';

export interface ChatMessageReactionBarProps {
  isOwnMessage: boolean;
  compact?: boolean;
  isFirstMessage?: boolean;
  forceOpen?: boolean;
  onSelectEmoji: (emoji: string) => void;
  onCloseForceOpen?: () => void;
}

export function ChatMessageReactionBar({
  isOwnMessage,
  compact = false,
  isFirstMessage = false,
  forceOpen = false,
  onSelectEmoji,
  onCloseForceOpen,
}: ChatMessageReactionBarProps) {
  const { t } = useTranslation();
  const [pickerOpen, setPickerOpen] = useState(false);

  const visible = forceOpen || pickerOpen;

  const handlePick = (emoji: string) => {
    onSelectEmoji(emoji);
    setPickerOpen(false);
    onCloseForceOpen?.();
  };

  const verticalPosition = isFirstMessage
    ? 'top-full mt-1'
    : compact
      ? '-top-8'
      : '-top-9';

  return (
    <div
      role="toolbar"
      aria-label={t('chat.quickReactionsAria')}
      onClick={(e) => e.stopPropagation()}
      className={`absolute z-20 flex items-center gap-0.5 rounded-full border border-foreground/20 bg-[var(--surface-card)] px-1 py-0.5 shadow-md transition-opacity duration-150 ${verticalPosition} ${
        isOwnMessage ? 'right-0' : 'left-0'
      } ${
        visible
          ? 'pointer-events-auto opacity-100'
          : 'pointer-events-none opacity-0 group-hover/msg:pointer-events-auto group-hover/msg:opacity-100 group-focus-within/msg:pointer-events-auto group-focus-within/msg:opacity-100'
      }`}
    >
      {QUICK_REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => handlePick(emoji)}
          title={t('chat.reactWithEmojiAria', { emoji })}
          aria-label={t('chat.reactWithEmojiAria', { emoji })}
          className={`flex items-center justify-center rounded-full leading-none transition-transform hover:scale-125 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
            compact ? 'h-6 w-6 text-sm' : 'h-7 w-7 text-base'
          }`}
        >
          {emoji}
        </button>
      ))}

      <ChatEmojiPickerPopover
        mode="reaction"
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        side="top"
        align={isOwnMessage ? 'end' : 'start'}
        onSelectEmoji={handlePick}
        trigger={
          <button
            type="button"
            title={t('chat.moreReactionsAria')}
            aria-label={t('chat.moreReactionsAria')}
            className={`flex items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
              compact ? 'h-6 w-6' : 'h-7 w-7'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        }
      />
    </div>
  );
}

export interface ChatMessageReactionPillsProps {
  reactions?: IChatReactionSummary[];
  isOwnMessage: boolean;
  currentUserId: string;
  members?: IChatParticipant[];
  peerUser?: IChatUserDirectory;
  compact?: boolean;
  overlap?: boolean;
  onToggleReaction: (emoji: string) => void;
}

export function ChatMessageReactionPills({
  reactions,
  isOwnMessage,
  currentUserId,
  members,
  peerUser,
  compact = false,
  overlap = true,
  onToggleReaction,
}: ChatMessageReactionPillsProps) {
  const { t } = useTranslation();

  if (!reactions || reactions.length === 0) return null;

  const resolveUserName = (userId: string): string => {
    if (currentUserId && userId === currentUserId) {
      return t('chat.reactionYou');
    }
    const foundMember = (members || []).find((m) => m.id === userId);
    if (foundMember) {
      return (
        (foundMember.nickname || '').trim() ||
        foundMember.fullName ||
        `@${foundMember.username}`
      );
    }
    if (peerUser && peerUser.id === userId) {
      return peerUser.fullName || `@${peerUser.username}`;
    }
    return t('chat.memberFallback');
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`relative z-10 flex flex-wrap items-center gap-1 ${
        overlap ? (compact ? '-mt-2.5' : '-mt-3') : ''
      } ${isOwnMessage ? 'justify-end pr-2' : 'justify-start pl-2'}`}
    >
      {reactions.map((reaction) => {
        const names = (reaction.userIds || []).map(resolveUserName);
        const maxDisplayed = 6;
        const displayedNames =
          names.length > maxDisplayed
            ? [
                ...names.slice(0, maxDisplayed),
                t('chat.reactionMoreUsers', {
                  count: names.length - maxDisplayed,
                }),
              ]
            : names;
        const tooltip =
          displayedNames.length > 0
            ? `${reaction.emoji} ${displayedNames.join(', ')}`
            : `${reaction.emoji} (${reaction.count})`;

        return (
          <button
            key={reaction.emoji}
            type="button"
            onClick={() => onToggleReaction(reaction.emoji)}
            title={tooltip}
            aria-label={tooltip}
            aria-pressed={reaction.reactedByMe}
            className={`inline-flex items-center gap-1 rounded-full border font-medium leading-none shadow-sm ring-2 ring-[var(--color-11)] transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
              compact
                ? 'px-1.5 py-0.5 text-[11px] leading-none'
                : 'px-1.5 py-0.5 text-[12px] leading-none'
            } ${
              reaction.reactedByMe
                ? 'border-[var(--color-02)] bg-[var(--surface-card)] bg-[linear-gradient(hsl(var(--primary)/0.16),hsl(var(--primary)/0.16))] text-[var(--color-02)]'
                : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)]/60'
            }`}
          >
            <span className="leading-none">{reaction.emoji}</span>
            <span className="tabular-nums leading-none">{reaction.count}</span>
          </button>
        );
      })}
    </div>
  );
}

export default ChatMessageReactionPills;
