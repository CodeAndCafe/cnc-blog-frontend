'use client';

import {
  ChevronLeft,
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
  isCoarsePointer: boolean;
  isKeyboardOverlay: boolean;
  isEmojiTrayOpen: boolean;
  isLeftActionsExpanded: boolean;
  isUploading: boolean;
  canSend: boolean;
  draft: string;
  activeReply: IChatReplyPreview | null;
  composerInputMode: 'none' | undefined;
  composerRef: React.RefObject<HTMLTextAreaElement | null>;
  onOpenMediaPicker: () => void;
  onOpenFilePicker: () => void;
  onToggleLeftActions: (expanded: boolean) => void;
  onClearQuote: () => void;
  onDraftChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onCompositionStart: () => void;
  onCompositionEnd: () => void;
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

function preventFocusSteal(
  e: React.MouseEvent<HTMLButtonElement> | React.PointerEvent<HTMLButtonElement>,
): void {
  e.preventDefault();
}

export function ChatComposerBar({
  conversationId,
  conversation,
  compact,
  isDesktop,
  isCoarsePointer,
  isKeyboardOverlay,
  isEmojiTrayOpen,
  isLeftActionsExpanded,
  isUploading,
  canSend,
  draft,
  activeReply,
  composerInputMode,
  composerRef,
  onOpenMediaPicker,
  onOpenFilePicker,
  onToggleLeftActions,
  onClearQuote,
  onDraftChange,
  onCompositionStart,
  onCompositionEnd,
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
  const actionIconSizeClass = compact ? 'h-4 w-4' : 'h-[18px] w-[18px]';
  const enterKeyHint = isDesktop && !isCoarsePointer ? 'send' : 'enter';

  return (
    <div
      data-chat-composer-bar={compact ? 'dock' : 'messenger'}
      className={`flex shrink-0 items-end border-t border-foreground/15 bg-[var(--color-11)] ${
        compact
          ? 'gap-1 px-2 pt-1.5'
          : 'gap-1.5 px-2.5 pt-2 sm:gap-2 sm:px-4 sm:pt-2.5'
      } ${
        isKeyboardOverlay || isEmojiTrayOpen
          ? compact
            ? 'pb-1.5'
            : 'pb-2'
          : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'
      }`}
    >
      {/* Left collapsible action cluster: Photo/Video + Attach File <-> Compact `>` arrow (>= 44x44px hit targets) */}
      <div
        data-chat-composer-actions={
          isLeftActionsExpanded ? 'expanded' : 'collapsed'
        }
        className="flex shrink-0 items-center self-end transition-all duration-200"
      >
        {isLeftActionsExpanded ? (
          <div className="flex items-center duration-150 animate-in fade-in-0 zoom-in-95">
            <button
              type="button"
              data-chat-attach-media-btn="true"
              disabled={!conversationId || isUploading}
              onMouseDown={preventFocusSteal}
              onPointerDown={preventFocusSteal}
              onClick={onOpenMediaPicker}
              title={t('chat.attachMediaTitle')}
              aria-label={t('chat.attachMediaAria')}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06]">
                <ImageIcon className={actionIconSizeClass} />
              </span>
            </button>
            <button
              type="button"
              data-chat-attach-file-btn="true"
              disabled={!conversationId || isUploading}
              onMouseDown={preventFocusSteal}
              onPointerDown={preventFocusSteal}
              onClick={onOpenFilePicker}
              title={t('chat.attachFileTitle')}
              aria-label={t('chat.attachFileAria')}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06]">
                <Paperclip className={actionIconSizeClass} />
              </span>
            </button>
            {draft.trim().length > 0 && (
              <button
                type="button"
                data-chat-collapse-actions-btn="true"
                disabled={!conversationId}
                onMouseDown={preventFocusSteal}
                onPointerDown={preventFocusSteal}
                onClick={() => onToggleLeftActions(false)}
                aria-expanded={true}
                title={t('chat.collapseComposerActionsTitle', {
                  defaultValue: 'Collapse attachment tools',
                })}
                aria-label={t('chat.collapseComposerActionsAria', {
                  defaultValue: 'Collapse attachment tools',
                })}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06]">
                  <ChevronLeft className={actionIconSizeClass} />
                </span>
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            data-chat-expand-actions-btn="true"
            disabled={!conversationId || isUploading}
            onMouseDown={preventFocusSteal}
            onPointerDown={preventFocusSteal}
            onClick={() => onToggleLeftActions(true)}
            aria-expanded={false}
            title={t('chat.expandComposerActionsTitle')}
            aria-label={t('chat.expandComposerActionsAria')}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-02)] transition-colors duration-150 animate-in fade-in-0 zoom-in-95 hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06]">
              <ChevronRight className={actionIconSizeClass} />
            </span>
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

        <div className="flex items-end gap-0.5">
          <textarea
            ref={composerRef}
            rows={1}
            value={draft}
            inputMode={composerInputMode}
            enterKeyHint={enterKeyHint}
            data-chat-composer-input="true"
            onChange={onDraftChange}
            onCompositionStart={onCompositionStart}
            onCompositionEnd={onCompositionEnd}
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
              compact
                ? 'max-h-24 min-h-[44px] py-2.5 pl-3 pr-1 sm:text-xs'
                : 'max-h-32 min-h-[44px] py-2.5 pl-3.5 pr-1 sm:pl-4 sm:text-sm'
            }`}
          />

          <button
            type="button"
            data-chat-emoji-toggle-btn="true"
            disabled={!conversationId}
            onMouseDown={preventFocusSteal}
            onPointerDown={preventFocusSteal}
            onClick={onToggleEmojiTray}
            aria-expanded={isEmojiTrayOpen}
            aria-pressed={isEmojiTrayOpen}
            title={t('chat.emojiPickerTitle')}
            aria-label={t('chat.emojiPickerAria')}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              isEmojiTrayOpen
                ? 'text-[var(--color-02)]'
                : 'text-[var(--color-05)] hover:text-[var(--color-02)]'
            }`}
          >
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                isEmojiTrayOpen ? 'bg-primary/15' : 'hover:bg-foreground/10'
              }`}
            >
              <Smile className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
            </span>
          </button>
        </div>
      </div>

      {/* Right circular Send button (>= 44x44px hit target + focus-preserving pointer/mouse guards) */}
      <button
        type="button"
        data-chat-send-btn="true"
        disabled={!canSend}
        onMouseDown={preventFocusSteal}
        onPointerDown={preventFocusSteal}
        onClick={onSend}
        aria-label={t('chat.sendMessageAria')}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isUploading ? (
          <Loader2
            className={`${compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} animate-spin`}
          />
        ) : (
          <SendHorizontal
            className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
          />
        )}
      </button>
    </div>
  );
}
