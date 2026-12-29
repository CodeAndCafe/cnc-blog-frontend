'use client';

import {
  ChevronRight,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  SendHorizontal,
  Smile,
} from 'lucide-react';
import type React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatComposerQuotePreview } from '@/components/chat/ChatMessageQuote';

import type { IChatConversation, IChatReplyPreview } from '@/types/model/chat';

export interface ChatComposerBarProps {
  conversationId: string | null;
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null;
  compact: boolean;
  isDesktop: boolean;
  isKeyboardOverlay: boolean;
  isEmojiTrayOpen: boolean;
  isLeftActionsExpanded: boolean;
  isSending: boolean;
  canSend: boolean;
  draft: string;
  activeReply: IChatReplyPreview | null;
  composerInputMode: 'none' | undefined;
  composerRef: React.RefObject<HTMLTextAreaElement>;
  onOpenMediaPicker: () => void;
  onOpenFilePicker: () => void;
  onExpandLeftActions: () => void;
  onClearQuote: () => void;
  onDraftChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onTextareaDirectInteract: () => void;
  onTextareaDirectCancel: () => void;
  onTextareaFocus: () => void;
  onTextareaBlur: () => void;
  onSyncSelectionRange: () => void;
  onTextareaClick: () => void;
  onComposerPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  onComposerKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onToggleEmojiTray: () => void;
  onSend: () => void;
}

export function ChatComposerBar({
  conversationId,
  conversation,
  compact,
  isDesktop,
  isKeyboardOverlay,
  isEmojiTrayOpen,
  isLeftActionsExpanded,
  isSending,
  canSend,
  draft,
  activeReply,
  composerInputMode,
  composerRef,
  onOpenMediaPicker,
  onOpenFilePicker,
  onExpandLeftActions,
  onClearQuote,
  onDraftChange,
  onTextareaDirectInteract,
  onTextareaDirectCancel,
  onTextareaFocus,
  onTextareaBlur,
  onSyncSelectionRange,
  onTextareaClick,
  onComposerPaste,
  onComposerKeyDown,
  onToggleEmojiTray,
  onSend,
}: ChatComposerBarProps) {
  const { t } = useTranslation();
  const actionButtonSizeClass = compact ? 'h-8 w-8' : 'h-9 w-9';
  const actionIconSizeClass = compact ? 'h-4 w-4' : 'h-[18px] w-[18px]';

  return (
    <div
      data-chat-composer-bar={compact ? 'dock' : 'messenger'}
      className={`flex shrink-0 items-end border-t border-foreground/15 bg-[var(--color-11)] ${
        compact
          ? 'gap-1.5 px-2.5 pt-2'
          : 'gap-1.5 px-3 pt-2.5 sm:gap-2 sm:px-4 sm:pt-3'
      } ${
        isKeyboardOverlay || isEmojiTrayOpen
          ? compact
            ? 'pb-2'
            : 'pb-2.5'
          : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'
      }`}
    >
      {/* Left collapsible action cluster: Photo/Video + Attach File <-> Compact `>` arrow */}
      <div
        data-chat-composer-actions={
          isLeftActionsExpanded ? 'expanded' : 'collapsed'
        }
        className="flex shrink-0 items-center gap-1 self-end pb-0.5 transition-all duration-200"
      >
        {isLeftActionsExpanded ? (
          <div className="flex items-center gap-1 duration-150 animate-in fade-in-0 zoom-in-95">
            <button
              type="button"
              data-chat-attach-media-btn="true"
              disabled={!conversationId || isSending}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onOpenMediaPicker}
              title={t('chat.attachMediaTitle')}
              aria-label={t('chat.attachMediaAria')}
              className={`inline-flex shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40 ${actionButtonSizeClass}`}
            >
              <ImageIcon className={actionIconSizeClass} />
            </button>
            <button
              type="button"
              data-chat-attach-file-btn="true"
              disabled={!conversationId || isSending}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onOpenFilePicker}
              title={t('chat.attachFileTitle')}
              aria-label={t('chat.attachFileAria')}
              className={`inline-flex shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40 ${actionButtonSizeClass}`}
            >
              <Paperclip className={actionIconSizeClass} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            data-chat-expand-actions-btn="true"
            disabled={!conversationId || isSending}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onExpandLeftActions}
            aria-expanded={false}
            title={t('chat.expandComposerActionsTitle')}
            aria-label={t('chat.expandComposerActionsAria')}
            className={`inline-flex shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-[var(--color-02)] transition-colors duration-150 animate-in fade-in-0 zoom-in-95 hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-40 ${actionButtonSizeClass}`}
          >
            <ChevronRight className={actionIconSizeClass} />
          </button>
        )}
      </div>

      {/* Center unified rounded composer card: docked quote preview + textarea + inner emoji toggle */}
      <div
        data-chat-composer-card="true"
        className="focus-within:ring-[var(--color-02)]/25 min-w-0 flex-1 overflow-hidden rounded-2xl border border-border bg-muted/60 transition-[border-color,background-color,box-shadow] duration-150 focus-within:border-[var(--color-02)] focus-within:bg-[var(--color-11)] focus-within:ring-1"
      >
        {activeReply && (
          <ChatComposerQuotePreview
            replyTo={activeReply}
            conversation={conversation}
            compact={compact}
            onCancel={onClearQuote}
          />
        )}

        <div className="flex items-end gap-1">
          <textarea
            ref={composerRef}
            rows={1}
            value={draft}
            inputMode={composerInputMode}
            data-chat-composer-input="true"
            onChange={onDraftChange}
            onPointerDown={onTextareaDirectInteract}
            onPointerCancel={onTextareaDirectCancel}
            onTouchStart={onTextareaDirectInteract}
            onTouchCancel={onTextareaDirectCancel}
            onFocus={onTextareaFocus}
            onBlur={onTextareaBlur}
            onSelect={onSyncSelectionRange}
            onKeyUp={onSyncSelectionRange}
            onClick={onTextareaClick}
            onPaste={onComposerPaste}
            onKeyDown={onComposerKeyDown}
            placeholder={
              !compact && isDesktop
                ? t('chat.messagePlaceholder')
                : t('chat.dockMessagePlaceholder')
            }
            className={`min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent text-base text-[var(--color-01)] outline-none placeholder:truncate placeholder:text-[var(--color-05)] ${
              !draft ? 'overflow-x-hidden whitespace-nowrap' : ''
            } ${
              compact
                ? 'max-h-24 min-h-[36px] py-1.5 pl-3 pr-1 sm:min-h-[34px] sm:text-xs'
                : 'max-h-32 min-h-[40px] py-2 pl-3.5 pr-1 sm:py-2.5 sm:pl-4 sm:text-sm'
            }`}
          />

          <button
            type="button"
            data-chat-emoji-toggle-btn="true"
            disabled={!conversationId || isSending}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleEmojiTray}
            aria-expanded={isEmojiTrayOpen}
            aria-pressed={isEmojiTrayOpen}
            title={t('chat.emojiPickerTitle')}
            aria-label={t('chat.emojiPickerAria')}
            className={`inline-flex shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              compact ? 'mb-1 mr-1 h-7 w-7' : 'mb-1 mr-1.5 h-8 w-8'
            } ${
              isEmojiTrayOpen
                ? 'bg-primary/15 text-[var(--color-02)]'
                : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-02)]'
            }`}
          >
            <Smile className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
          </button>
        </div>
      </div>

      {/* Right circular Send button */}
      <button
        type="button"
        data-chat-send-btn="true"
        disabled={!canSend}
        onClick={onSend}
        aria-label={t('chat.sendMessageAria')}
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${
          compact ? 'h-9 w-9 sm:h-8 sm:w-8' : 'h-10 w-10'
        }`}
      >
        {isSending ? (
          <Loader2
            className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} animate-spin`}
          />
        ) : (
          <SendHorizontal className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        )}
      </button>
    </div>
  );
}
