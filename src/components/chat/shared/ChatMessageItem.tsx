'use client';

import { AlertCircle, Clock, RotateCcw, X } from 'lucide-react';
import React from 'react';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import {
  type ChatTranslateFn,
  resolveMessageSenderDisplayName,
  resolveMessageSenderOriginalIdentity,
} from '@/components/chat/chatCoreHelpers';
import ChatMessageAttachments from '@/components/chat/ChatMessageAttachments';
import {
  ChatMessageQuoteTriggerButton,
  ChatMessageSwipeRow,
  ChatQuotedMessageBlock,
} from '@/components/chat/ChatMessageQuote';
import {
  type UseMessageReactionLongPressResult,
  ChatMessageReactionPills,
  ChatMessageReactionTriggerButton,
} from '@/components/chat/ChatMessageReactions';
import ChatStickerMessage from '@/components/chat/ChatStickerMessage';
import { isOptimisticChatMessageId } from '@/components/chat/shared/stickerLite';
import SharedPostCard from '@/components/chat/SharedPostCard';

import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import type {
  IChatConversation,
  IChatMessage,
  IChatParticipant,
} from '@/types/model/chat';

export interface ChatMessageItemProps {
  msg: IChatMessage;
  activeConversation: IChatConversation;
  memberById?: ReadonlyMap<string, IChatParticipant>;
  currentUserId: string;
  compact?: boolean;
  enableSwipeToQuote: boolean;
  activeLang: string;
  nowMs: number;
  isReactionSelected?: boolean;
  isQuoteHighlighted?: boolean;
  /** @deprecated Prefer boolean `isReactionSelected` for O(1) memo stability */
  activeReactionMsgId?: string | null;
  /** @deprecated Prefer boolean `isQuoteHighlighted` for O(1) memo stability */
  highlightedMessageId?: string | null;
  t: ChatTranslateFn;
  onQuoteMessage: (msg: IChatMessage) => void;
  onCancelLongPress: () => void;
  onOpenReaction: (messageId: string) => void;
  onJumpToQuotedMessage: (messageId: string) => void;
  onToggleMessageReaction: (
    conversationId: string,
    messageId: string,
    emoji: string,
  ) => void | Promise<unknown>;
  onRetryFailedMessage?: (
    conversationId: string,
    optimisticId: string,
  ) => void | Promise<unknown>;
  onDismissFailedMessage?: (
    conversationId: string,
    optimisticId: string,
  ) => void;
  registerBubbleRef: UseMessageReactionLongPressResult['registerBubbleRef'];
  getMessageGestureProps: UseMessageReactionLongPressResult['getMessageGestureProps'];
}

const ChatMessageItem = React.memo(function ChatMessageItem({
  msg,
  activeConversation,
  memberById,
  currentUserId,
  compact = false,
  enableSwipeToQuote,
  activeLang,
  nowMs,
  isReactionSelected: isReactionSelectedProp,
  isQuoteHighlighted: isQuoteHighlightedProp,
  activeReactionMsgId = null,
  highlightedMessageId = null,
  t,
  onQuoteMessage,
  onCancelLongPress,
  onOpenReaction,
  onJumpToQuotedMessage,
  onToggleMessageReaction,
  onRetryFailedMessage,
  onDismissFailedMessage,
  registerBubbleRef,
  getMessageGestureProps,
}: ChatMessageItemProps) {
  const isOptimistic = isOptimisticChatMessageId(msg.id);
  const isPending = msg.sendStatus === 'pending';
  const isFailed = msg.sendStatus === 'failed';
  const isOwn =
    (Boolean(currentUserId) && msg.sender?.id === currentUserId) ||
    isOptimistic;
  const isReactionSelected =
    isReactionSelectedProp !== undefined
      ? !isOptimistic && isReactionSelectedProp
      : !isOptimistic && activeReactionMsgId === msg.id;
  const isQuoteHighlighted =
    isQuoteHighlightedProp !== undefined
      ? !isReactionSelected && isQuoteHighlightedProp
      : !isReactionSelected && highlightedMessageId === msg.id;

  const senderName = resolveMessageSenderDisplayName(
    msg,
    activeConversation,
    t('chat.memberFallback'),
    memberById,
  );
  const senderOriginal = resolveMessageSenderOriginalIdentity(
    msg,
    activeConversation,
    memberById,
  );
  const senderTooltip =
    activeConversation.kind === 'group' &&
    senderOriginal &&
    senderOriginal !== senderName
      ? t('chat.nicknameOriginalTooltip', {
          nickname: senderName,
          realName: senderOriginal,
        })
      : undefined;
  const liveSenderMember = msg.sender?.id
    ? memberById
      ? memberById.get(msg.sender.id)
      : activeConversation.members.find((m) => m.id === msg.sender.id)
    : undefined;
  const hasText = Boolean(msg.content?.trim());
  const hasSticker = Boolean(msg.sticker?.url);
  const hasAttachments =
    Array.isArray(msg.attachments) && msg.attachments.length > 0;
  const hasReactions = Array.isArray(msg.reactions) && msg.reactions.length > 0;
  const hasReplyTo = Boolean(msg.replyTo);

  return (
    <ChatMessageSwipeRow
      enabled={enableSwipeToQuote}
      disabled={isOptimistic}
      onQuote={() => onQuoteMessage(msg)}
      onSwipeEngage={onCancelLongPress}
      className={`${hasReactions ? 'mb-1.5' : ''} ${
        isReactionSelected ? 'relative z-[60]' : ''
      }`}
      contentClassName={`flex flex-col gap-1 ${
        isOwn ? 'items-end' : 'items-start'
      }`}
    >
      {!isOwn && activeConversation.kind === 'group' && (
        <span
          title={senderTooltip}
          className={
            compact
              ? 'pl-9 text-[10px] font-medium text-[var(--color-05)]'
              : 'pl-[46px] text-[11px] font-medium text-[var(--color-05)]'
          }
        >
          {senderName}
        </span>
      )}

      <div
        className={`flex w-full items-start ${compact ? 'gap-2' : 'gap-2.5'} ${
          isOwn ? 'justify-end' : 'justify-start'
        }`}
      >
        {!isOwn && (
          <span title={senderTooltip} className="inline-flex shrink-0">
            <ChatUserAvatar
              user={{
                ...msg.sender,
                fullName: liveSenderMember?.fullName || msg.sender.fullName,
                avatarUrl: liveSenderMember?.avatarUrl || msg.sender.avatarUrl,
                nickname: senderName,
              }}
              fallbackName={senderName}
              size={compact ? 'xs' : 'sm'}
              className={compact ? 'mt-1.5' : 'mt-1'}
            />
          </span>
        )}

        <div
          className={`group/msg relative flex min-w-0 flex-col ${
            compact
              ? isOwn
                ? 'max-w-[92%] items-end'
                : 'max-w-[calc(100%-2rem)] items-start'
              : isOwn
                ? 'max-w-[88%] items-end sm:max-w-[78%]'
                : 'max-w-[calc(100%-2.75rem)] items-start sm:max-w-[78%]'
          }`}
        >
          <div
            className={`flex min-w-0 max-w-full items-center ${
              compact ? 'gap-1' : 'gap-1.5'
            } ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <div
              ref={(el) => registerBubbleRef(msg.id, el)}
              data-message-id={msg.id}
              data-message-send-status={msg.sendStatus}
              data-message-selected={isReactionSelected ? 'true' : undefined}
              data-message-highlighted={isQuoteHighlighted ? 'true' : undefined}
              {...getMessageGestureProps(msg.id, isOptimistic)}
              className={`flex min-w-0 max-w-full flex-col gap-1 transition-[transform,box-shadow,background-color,border-color,opacity] duration-150 [-webkit-touch-callout:none] [touch-action:pan-y] ${
                isOwn ? 'items-end' : 'items-start'
              } ${isPending ? 'opacity-80' : ''} ${
                isReactionSelected
                  ? 'ring-[var(--color-02)]/75 scale-[1.015] rounded-2xl shadow-[0_12px_30px_-6px_hsl(var(--primary)/0.4)] ring-2'
                  : isQuoteHighlighted
                    ? 'animate-chat-quote-pulse rounded-2xl ring-2 ring-[var(--color-02)]'
                    : ''
              }`}
            >
              {hasReplyTo && !hasText && msg.replyTo && (
                <ChatQuotedMessageBlock
                  replyTo={msg.replyTo}
                  conversation={activeConversation}
                  isOwnMessage={isOwn}
                  variant="standalone"
                  compact={compact}
                  onJumpToMessage={onJumpToQuotedMessage}
                />
              )}

              {hasSticker && msg.sticker && (
                <ChatStickerMessage
                  sticker={msg.sticker}
                  compact={compact}
                  isOptimistic={isOptimistic}
                />
              )}

              {hasText && (
                <div
                  className={`max-w-full whitespace-pre-wrap break-words rounded-2xl leading-relaxed [overflow-wrap:anywhere] ${
                    compact
                      ? 'px-3 py-2 text-[13px]'
                      : 'px-3.5 py-2.5 text-sm sm:px-4'
                  } ${
                    isFailed
                      ? 'rounded-tr-md border border-rose-500/60 bg-rose-600 text-white'
                      : isOwn
                        ? 'rounded-tr-md bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                        : 'rounded-tl-md bg-muted text-[var(--color-01)]'
                  }`}
                >
                  {hasReplyTo && msg.replyTo && (
                    <ChatQuotedMessageBlock
                      replyTo={msg.replyTo}
                      conversation={activeConversation}
                      isOwnMessage={isOwn}
                      variant="embedded"
                      compact={compact}
                      onJumpToMessage={onJumpToQuotedMessage}
                    />
                  )}
                  {msg.content}
                </div>
              )}

              {hasAttachments && msg.attachments && (
                <ChatMessageAttachments
                  attachments={msg.attachments}
                  isOwnMessage={isOwn}
                  compact={compact}
                />
              )}

              {msg.sharedPost && (
                <SharedPostCard
                  post={msg.sharedPost}
                  isOwnMessage={isOwn}
                  compact={compact}
                />
              )}
            </div>

            {!isOptimistic && !isReactionSelected && (
              <div
                className={`hidden shrink-0 items-center [@media(hover:hover)_and_(pointer:fine)]:flex ${
                  compact ? 'gap-0.5' : 'gap-1'
                }`}
              >
                <ChatMessageQuoteTriggerButton
                  compact={compact}
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuoteMessage(msg);
                  }}
                />
                <ChatMessageReactionTriggerButton
                  compact={compact}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenReaction(msg.id);
                  }}
                />
              </div>
            )}
          </div>

          {hasReactions && (
            <ChatMessageReactionPills
              reactions={msg.reactions}
              isOwnMessage={isOwn}
              currentUserId={currentUserId}
              members={activeConversation.members}
              memberById={memberById}
              peerUser={activeConversation.peerUser}
              compact={compact}
              onToggleReaction={(emoji) =>
                void onToggleMessageReaction(activeConversation.id, msg.id, emoji)
              }
            />
          )}

          {isFailed ? (
            <div
              role="alert"
              className="mt-1 flex flex-wrap items-center justify-end gap-1 text-rose-600 dark:text-rose-400"
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {msg.sendError ||
                    t('chat.messageSendFailed', {
                      defaultValue: 'Not sent',
                    })}
                </span>
              </span>
              {onRetryFailedMessage && (
                <button
                  type="button"
                  data-chat-retry-message-btn={msg.id}
                  onClick={() =>
                    void onRetryFailedMessage(activeConversation.id, msg.id)
                  }
                  aria-label={t('chat.retrySendAria', {
                    defaultValue: 'Retry sending message',
                  })}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/15 dark:text-rose-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t('common.retry')}</span>
                </button>
              )}
              {onDismissFailedMessage && (
                <button
                  type="button"
                  onClick={() =>
                    onDismissFailedMessage(activeConversation.id, msg.id)
                  }
                  aria-label={t('chat.dismissNoticeAria')}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-1 px-1 text-[var(--color-05)]">
              {isPending && (
                <span
                  aria-label={t('chat.messageSending', {
                    defaultValue: 'Sending',
                  })}
                  className="inline-flex items-center gap-1 text-[10px]"
                >
                  <Clock className="h-3 w-3 animate-pulse" />
                  <span>
                    {t('chat.messageSending', { defaultValue: 'Sending' })}
                  </span>
                </span>
              )}
              {!isPending && (
                <time
                  dateTime={msg.createdAt}
                  title={formatFullTimestamp(msg.createdAt, activeLang)}
                  className={compact ? 'text-[10px]' : 'text-[11px]'}
                >
                  {formatRelativeTime(msg.createdAt, activeLang, nowMs)}
                </time>
              )}
            </div>
          )}
        </div>
      </div>
    </ChatMessageSwipeRow>
  );
});

export default ChatMessageItem;
