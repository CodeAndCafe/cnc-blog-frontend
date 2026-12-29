'use client';

import React from 'react';

import type { ChatTranslateFn } from '@/components/chat/chatCoreHelpers';
import type { UseMessageReactionLongPressResult } from '@/components/chat/ChatMessageReactions';
import ChatMessageItem from '@/components/chat/shared/ChatMessageItem';

import type { IChatActionsContextValue } from '@/providers/ChatProvider';

import type {
  IChatConversation,
  IChatMessage,
  IChatParticipant,
} from '@/types/model/chat';

interface DockMessageItemProps {
  msg: IChatMessage;
  activeConversation: IChatConversation;
  memberById: ReadonlyMap<string, IChatParticipant>;
  currentUserId: string;
  isMobileDock: boolean;
  activeLang: string;
  nowMs: number;
  isReactionSelected: boolean;
  isQuoteHighlighted: boolean;
  t: ChatTranslateFn;
  onQuoteMessage: (msg: IChatMessage) => void;
  onCancelLongPress: () => void;
  onOpenReaction: (messageId: string) => void;
  onJumpToQuotedMessage: (messageId: string) => void;
  onToggleMessageReaction: IChatActionsContextValue['toggleMessageReaction'];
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

const DockMessageItem = React.memo(function DockMessageItem({
  msg,
  activeConversation,
  memberById,
  currentUserId,
  isMobileDock,
  activeLang,
  nowMs,
  isReactionSelected,
  isQuoteHighlighted,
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
}: DockMessageItemProps) {
  return (
    <ChatMessageItem
      msg={msg}
      activeConversation={activeConversation}
      memberById={memberById}
      currentUserId={currentUserId}
      compact
      enableSwipeToQuote={isMobileDock}
      activeLang={activeLang}
      nowMs={nowMs}
      isReactionSelected={isReactionSelected}
      isQuoteHighlighted={isQuoteHighlighted}
      t={t}
      onQuoteMessage={onQuoteMessage}
      onCancelLongPress={onCancelLongPress}
      onOpenReaction={onOpenReaction}
      onJumpToQuotedMessage={onJumpToQuotedMessage}
      onToggleMessageReaction={onToggleMessageReaction}
      onRetryFailedMessage={onRetryFailedMessage}
      onDismissFailedMessage={onDismissFailedMessage}
      registerBubbleRef={registerBubbleRef}
      getMessageGestureProps={getMessageGestureProps}
    />
  );
});

export default DockMessageItem;
