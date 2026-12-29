'use client';

import { UserPlus } from 'lucide-react';
import React from 'react';

import { isOptimisticChatMessageId } from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';

import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';
import {
  getConversationDisplayTitle,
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
  ChatMessageReactionBar,
  ChatMessageReactionPills,
  ChatMessageReactionScrim,
  ChatMessageReactionTriggerButton,
} from '@/components/chat/ChatMessageReactions';
import ChatStickerMessage from '@/components/chat/ChatStickerMessage';
import SharedPostCard from '@/components/chat/SharedPostCard';
import { Skeleton } from '@/components/ui/skeleton';

import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

export interface MessengerMessageListProps {
  messagesContainerRef: React.Ref<HTMLDivElement>;
  activeConversation: IChatConversation;
  activeMessages: IChatMessage[];
  isLoadingActiveMessages: boolean;
  isDesktop: boolean;
  currentUserId: string;
  activeLang: string;
  nowMs: number;
  activePeerIsOnline: boolean;
  activeReactionMsgId: string | null;
  highlightedMessageId: string | null;
  onScrollMessages: () => void;
  onCancelLongPress: () => void;
  onOpenAddMembers: () => void;
  onQuoteMessage: (msg: IChatMessage) => void;
  onJumpToQuotedMessage: (messageId: string) => void;
  onOpenReactionForMessage: (messageId: string) => void;
  onCloseReactionBar: () => void;
  registerBubbleRef: UseMessageReactionLongPressResult['registerBubbleRef'];
  getAnchorEl: UseMessageReactionLongPressResult['getAnchorEl'];
  getMessageGestureProps: UseMessageReactionLongPressResult['getMessageGestureProps'];
  onToggleMessageReaction: (
    conversationId: string,
    messageId: string,
    emoji: string,
  ) => void;
}

export default function MessengerMessageList({
  messagesContainerRef,
  activeConversation,
  activeMessages,
  isLoadingActiveMessages,
  isDesktop,
  currentUserId,
  activeLang,
  nowMs,
  activePeerIsOnline,
  activeReactionMsgId,
  highlightedMessageId,
  onScrollMessages,
  onCancelLongPress,
  onOpenAddMembers,
  onQuoteMessage,
  onJumpToQuotedMessage,
  onOpenReactionForMessage,
  onCloseReactionBar,
  registerBubbleRef,
  getAnchorEl,
  getMessageGestureProps,
  onToggleMessageReaction,
}: MessengerMessageListProps) {
  const { t } = useTranslation();

  const activeReactionMsg = activeReactionMsgId
    ? activeMessages.find((m) => m.id === activeReactionMsgId) || null
    : null;
  const activeReactionMsgIsOwn = Boolean(
    activeReactionMsg &&
      ((Boolean(currentUserId) &&
        activeReactionMsg.sender?.id === currentUserId) ||
        isOptimisticChatMessageId(activeReactionMsg.id)),
  );

  return (
    <>
      {/* Messages Scroll Area */}
      <div
        ref={messagesContainerRef}
        onScroll={() => {
          onCancelLongPress();
          onScrollMessages();
        }}
        data-chat-messages-scroll="messenger"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-5 sm:px-5"
      >
        {isLoadingActiveMessages ? (
          <div className="space-y-4 py-6">
            <Skeleton className="h-12 w-3/5 rounded-2xl" />
            <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
            <Skeleton className="h-16 w-2/3 rounded-2xl" />
          </div>
        ) : activeMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <ChatConversationAvatar
              conversation={activeConversation}
              size="lg"
              showOnlineDot={
                activeConversation.kind === 'direct' && activePeerIsOnline
              }
            />
            <p className="mt-3 text-base font-bold text-[var(--color-01)]">
              {getConversationDisplayTitle(activeConversation, t)}
            </p>
            <p className="mt-1 max-w-xs text-xs text-[var(--color-05)]">
              {t('chat.emptyThreadHint')}
            </p>
            {activeConversation.kind === 'group' && (
              <button
                type="button"
                onClick={onOpenAddMembers}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{t('chat.addMembersToGroupAria')}</span>
              </button>
            )}
          </div>
        ) : (
          activeMessages.map((msg) => {
            const isOptimistic = isOptimisticChatMessageId(msg.id);
            const isOwn =
              (Boolean(currentUserId) && msg.sender?.id === currentUserId) ||
              isOptimistic;
            const isReactionSelected =
              !isOptimistic && activeReactionMsgId === msg.id;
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
            const hasReactions =
              Array.isArray(msg.reactions) && msg.reactions.length > 0;
            const hasReplyTo = Boolean(msg.replyTo);

            return (
              <ChatMessageSwipeRow
                key={msg.clientKey || msg.id}
                enabled={!isDesktop}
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
                    className="pl-[46px] text-[11px] font-medium text-[var(--color-05)]"
                  >
                    {senderName}
                  </span>
                )}

                <div
                  className={`flex w-full items-start gap-2.5 ${
                    isOwn ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isOwn && (
                    <span
                      title={senderTooltip}
                      className="inline-flex shrink-0"
                    >
                      <ChatUserAvatar
                        user={{
                          ...msg.sender,
                          fullName:
                            liveSenderMember?.fullName || msg.sender.fullName,
                          avatarUrl:
                            liveSenderMember?.avatarUrl || msg.sender.avatarUrl,
                          nickname: senderName,
                        }}
                        fallbackName={senderName}
                        size="sm"
                        className="mt-1"
                      />
                    </span>
                  )}

                  <div
                    className={`group/msg relative flex min-w-0 flex-col ${
                      isOwn
                        ? 'max-w-[88%] items-end sm:max-w-[78%]'
                        : 'max-w-[calc(100%-2.75rem)] items-start sm:max-w-[78%]'
                    }`}
                  >
                    <div
                      className={`flex min-w-0 max-w-full items-center gap-1.5 ${
                        isOwn ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <div
                        ref={(el) => registerBubbleRef(msg.id, el)}
                        data-message-id={msg.id}
                        data-message-selected={
                          isReactionSelected ? 'true' : undefined
                        }
                        data-message-highlighted={
                          isQuoteHighlighted ? 'true' : undefined
                        }
                        {...getMessageGestureProps(msg.id, isOptimistic)}
                        className={`flex min-w-0 max-w-full flex-col gap-1 transition-[transform,box-shadow,background-color,border-color] duration-150 [-webkit-touch-callout:none] [touch-action:pan-y] ${
                          isOwn ? 'items-end' : 'items-start'
                        } ${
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
                            onJumpToMessage={onJumpToQuotedMessage}
                          />
                        )}

                        {hasSticker && msg.sticker && (
                          <ChatStickerMessage
                            sticker={msg.sticker}
                            isOptimistic={isOptimistic}
                          />
                        )}

                        {hasText && (
                          <div
                            className={`max-w-full whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] sm:px-4 ${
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
                          />
                        )}

                        {msg.sharedPost && (
                          <SharedPostCard
                            post={msg.sharedPost}
                            isOwnMessage={isOwn}
                          />
                        )}
                      </div>

                      {!isOptimistic && !isReactionSelected && (
                        <div className="hidden shrink-0 items-center gap-1 [@media(hover:hover)_and_(pointer:fine)]:flex">
                          <ChatMessageQuoteTriggerButton
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuoteMessage(msg);
                            }}
                          />
                          <ChatMessageReactionTriggerButton
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenReactionForMessage(msg.id);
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
                        onToggleReaction={(emoji) =>
                          onToggleMessageReaction(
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
                      className="mt-1 px-1 text-[11px] text-[var(--color-05)]"
                    >
                      {formatRelativeTime(msg.createdAt, activeLang, nowMs)}
                    </time>
                  </div>
                </div>
              </ChatMessageSwipeRow>
            );
          })
        )}
      </div>

      <ChatMessageReactionScrim
        open={Boolean(activeReactionMsg)}
        onDismiss={onCloseReactionBar}
      />
      <ChatMessageReactionBar
        open={Boolean(activeReactionMsg)}
        anchorEl={getAnchorEl(activeReactionMsgId)}
        isOwnMessage={activeReactionMsgIsOwn}
        reactions={activeReactionMsg?.reactions}
        onSelectEmoji={(emoji) => {
          if (!activeReactionMsg) return;
          onToggleMessageReaction(
            activeConversation.id,
            activeReactionMsg.id,
            emoji,
          );
        }}
        onQuote={
          activeReactionMsg
            ? () => onQuoteMessage(activeReactionMsg)
            : undefined
        }
        onDismiss={onCloseReactionBar}
      />
    </>
  );
}
