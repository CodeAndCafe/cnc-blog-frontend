'use client';

import { isOptimisticChatMessageId } from '@/lib/chat-stickers';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import {
  type ChatTranslateFn,
  resolveMessageSenderDisplayName,
  resolveMessageSenderOriginalIdentity,
} from '@/components/chat/chatHelpers';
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
import SharedPostCard from '@/components/chat/SharedPostCard';

import type { IChatActionsContextValue } from '@/providers/ChatProvider';
import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

interface DockMessageItemProps {
  msg: IChatMessage;
  activeConversation: IChatConversation;
  currentUserId: string;
  isMobileDock: boolean;
  activeLang: string;
  nowMs: number;
  activeReactionMsgId: string | null;
  highlightedMessageId: string | null;
  t: ChatTranslateFn;
  onQuoteMessage: (msg: IChatMessage) => void;
  onCancelLongPress: () => void;
  onOpenReaction: (messageId: string) => void;
  onJumpToQuotedMessage: (messageId: string) => void;
  onToggleMessageReaction: IChatActionsContextValue['toggleMessageReaction'];
  registerBubbleRef: UseMessageReactionLongPressResult['registerBubbleRef'];
  getMessageGestureProps: UseMessageReactionLongPressResult['getMessageGestureProps'];
}

export default function DockMessageItem({
  msg,
  activeConversation,
  currentUserId,
  isMobileDock,
  activeLang,
  nowMs,
  activeReactionMsgId,
  highlightedMessageId,
  t,
  onQuoteMessage,
  onCancelLongPress,
  onOpenReaction,
  onJumpToQuotedMessage,
  onToggleMessageReaction,
  registerBubbleRef,
  getMessageGestureProps,
}: DockMessageItemProps) {
  const isOptimistic = isOptimisticChatMessageId(msg.id);
  const isOwn =
    (Boolean(currentUserId) && msg.sender?.id === currentUserId) ||
    isOptimistic;
  const isReactionSelected = !isOptimistic && activeReactionMsgId === msg.id;
  const isQuoteHighlighted =
    !isReactionSelected && highlightedMessageId === msg.id;
  const senderName = resolveMessageSenderDisplayName(
    msg,
    activeConversation,
    t('chat.memberFallback'),
  );
  const senderOriginal = resolveMessageSenderOriginalIdentity(
    msg,
    activeConversation,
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
  const liveSenderMember = activeConversation.members.find(
    (m) => m.id === msg.sender.id,
  );
  const hasText = Boolean(msg.content?.trim());
  const hasSticker = Boolean(msg.sticker?.url);
  const hasAttachments =
    Array.isArray(msg.attachments) && msg.attachments.length > 0;
  const hasReactions = Array.isArray(msg.reactions) && msg.reactions.length > 0;
  const hasReplyTo = Boolean(msg.replyTo);

  return (
    <ChatMessageSwipeRow
      enabled={isMobileDock}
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
          className="pl-9 text-[10px] font-medium text-[var(--color-05)]"
        >
          {senderName}
        </span>
      )}

      <div
        className={`flex w-full items-start gap-2 ${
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
              size="xs"
              className="mt-1.5"
            />
          </span>
        )}
        <div
          className={`group/msg relative flex min-w-0 flex-col ${
            isOwn
              ? 'max-w-[92%] items-end'
              : 'max-w-[calc(100%-2rem)] items-start'
          }`}
        >
          <div
            className={`flex min-w-0 max-w-full items-center gap-1 ${
              isOwn ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div
              ref={(el) => registerBubbleRef(msg.id, el)}
              data-message-id={msg.id}
              data-message-selected={isReactionSelected ? 'true' : undefined}
              data-message-highlighted={isQuoteHighlighted ? 'true' : undefined}
              {...getMessageGestureProps(msg.id, isOptimistic)}
              className={`flex min-w-0 max-w-full flex-col gap-1 transition-[transform,box-shadow,background-color,border-color] duration-150 [-webkit-touch-callout:none] [touch-action:pan-y] ${
                isOwn ? 'items-end' : 'items-start'
              } ${
                isReactionSelected
                  ? 'ring-[var(--color-02)]/75 scale-[1.015] rounded-2xl shadow-[0_12px_28px_-6px_hsl(var(--primary)/0.4)] ring-2'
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
                  compact
                  onJumpToMessage={onJumpToQuotedMessage}
                />
              )}

              {hasSticker && msg.sticker && (
                <ChatStickerMessage
                  sticker={msg.sticker}
                  compact
                  isOptimistic={isOptimistic}
                />
              )}

              {hasText && (
                <div
                  className={`max-w-full whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[13px] leading-relaxed [overflow-wrap:anywhere] ${
                    isOwn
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
                      compact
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
                  compact
                />
              )}

              {msg.sharedPost && (
                <SharedPostCard
                  post={msg.sharedPost}
                  isOwnMessage={isOwn}
                  compact
                />
              )}
            </div>

            {!isOptimistic && !isReactionSelected && (
              <div className="hidden shrink-0 items-center gap-0.5 [@media(hover:hover)_and_(pointer:fine)]:flex">
                <ChatMessageQuoteTriggerButton
                  compact
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuoteMessage(msg);
                  }}
                />
                <ChatMessageReactionTriggerButton
                  compact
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
              peerUser={activeConversation.peerUser}
              compact
              onToggleReaction={(emoji) =>
                void onToggleMessageReaction(
                  activeConversation.id,
                  msg.id,
                  emoji,
                )
              }
            />
          )}

          <time
            dateTime={msg.createdAt}
            title={formatFullTimestamp(msg.createdAt, activeLang)}
            className="mt-1 px-1 text-[10px] text-[var(--color-05)]"
          >
            {formatRelativeTime(msg.createdAt, activeLang, nowMs)}
          </time>
        </div>
      </div>
    </ChatMessageSwipeRow>
  );
}
