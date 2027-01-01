'use client';

import { Loader2, UserPlus } from 'lucide-react';
import React, { useCallback, useMemo, useRef } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';
import {
  buildMemberByIdMap,
  getConversationDisplayTitle,
  resolveUserPresence,
} from '@/components/chat/chatCoreHelpers';
import {
  ChatMessageReactionBar,
  ChatMessageReactionScrim,
  type UseMessageReactionLongPressResult,
} from '@/components/chat/ChatMessageReactions';
import {
  getMessageVirtualKey,
  useMessageWindowing,
} from '@/components/chat/messenger/useMessageWindowing';
import ChatJumpToLatestPill from '@/components/chat/shared/ChatJumpToLatestPill';
import ChatMessageItem from '@/components/chat/shared/ChatMessageItem';
import { isOptimisticChatMessageId } from '@/components/chat/shared/stickerLite';
import { Skeleton } from '@/components/ui/skeleton';

import {
  type IChatMessagePagination,
  useChatPresence,
} from '@/providers/ChatProvider';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

export interface MessengerMessageListProps {
  messagesContainerRef: React.Ref<HTMLDivElement>;
  activeConversation: IChatConversation;
  activeMessages: IChatMessage[];
  activePagination?: IChatMessagePagination;
  isLoadingActiveMessages: boolean;
  isDesktop: boolean;
  currentUserId: string;
  activeLang: string;
  nowMs: number;
  activeReactionMsgId: string | null;
  highlightedMessageId: string | null;
  isScrolledUp: boolean;
  unreadNewCount: number;
  onScrollMessages: () => void;
  onLoadOlder: () => void;
  onJumpToLatest: () => void;
  onCancelLongPress: () => void;
  onOpenAddMembers: () => void;
  onQuoteMessage: (msg: IChatMessage) => void;
  onJumpToQuotedMessage: (messageId: string) => void;
  onOpenReactionForMessage: (messageId: string) => void;
  onCloseReactionBar: () => void;
  onRetryFailedMessage: (
    conversationId: string,
    optimisticId: string,
  ) => void | Promise<unknown>;
  onDismissFailedMessage: (
    conversationId: string,
    optimisticId: string,
  ) => void;
  registerBubbleRef: UseMessageReactionLongPressResult['registerBubbleRef'];
  getAnchorEl: UseMessageReactionLongPressResult['getAnchorEl'];
  getMessageGestureProps: UseMessageReactionLongPressResult['getMessageGestureProps'];
  onToggleMessageReaction: (
    conversationId: string,
    messageId: string,
    emoji: string,
  ) => void | Promise<unknown>;
}

const MessengerEmptyThreadBody = React.memo(function MessengerEmptyThreadBody({
  activeConversation,
  onOpenAddMembers,
}: {
  activeConversation: IChatConversation;
  onOpenAddMembers: () => void;
}) {
  const { t } = useTranslation();
  const presenceByUserId = useChatPresence();
  const activePeerIsOnline =
    activeConversation.kind === 'direct' &&
    Boolean(
      resolveUserPresence(activeConversation.peerUser, presenceByUserId)
        ?.isOnline,
    );

  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <ChatConversationAvatar
        conversation={activeConversation}
        size="lg"
        showOnlineDot={activePeerIsOnline}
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
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-4 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>{t('chat.addMembersToGroupAria')}</span>
        </button>
      )}
    </div>
  );
});

const MessengerMessageList = React.memo(function MessengerMessageList({
  messagesContainerRef,
  activeConversation,
  activeMessages,
  activePagination,
  isLoadingActiveMessages,
  isDesktop,
  currentUserId,
  activeLang,
  nowMs,
  activeReactionMsgId,
  highlightedMessageId,
  isScrolledUp,
  unreadNewCount,
  onScrollMessages,
  onLoadOlder,
  onJumpToLatest,
  onCancelLongPress,
  onOpenAddMembers,
  onQuoteMessage,
  onJumpToQuotedMessage,
  onOpenReactionForMessage,
  onCloseReactionBar,
  onRetryFailedMessage,
  onDismissFailedMessage,
  registerBubbleRef,
  getAnchorEl,
  getMessageGestureProps,
  onToggleMessageReaction,
}: MessengerMessageListProps) {
  const { t } = useTranslation();
  const localContainerRef = useRef<HTMLDivElement | null>(null);

  const setMergedContainerRef = useCallback(
    (node: HTMLDivElement | null) => {
      localContainerRef.current = node;
      if (typeof messagesContainerRef === 'function') {
        messagesContainerRef(node);
      } else if (messagesContainerRef && 'current' in messagesContainerRef) {
        (
          messagesContainerRef as React.MutableRefObject<HTMLDivElement | null>
        ).current = node;
      }
    },
    [messagesContainerRef],
  );

  const memberById = useMemo(
    () => buildMemberByIdMap(activeConversation.members),
    [activeConversation.members],
  );

  const {
    windowRange,
    handleWindowScroll,
    measureItemRef,
    revealMessageById,
  } = useMessageWindowing({
    conversationId: activeConversation.id,
    messages: activeMessages,
    activeReactionMsgId,
    highlightedMessageId,
    containerElRef: localContainerRef,
  });

  const handleJumpToQuotedMessage = useCallback(
    (targetMessageId: string) => {
      const revealedInWindow = revealMessageById(targetMessageId);
      if (revealedInWindow && windowRange.enabled && typeof window !== 'undefined') {
        // Wait 1 frame so the newly revealed virtualized bubble commits to DOM before scrolling/pulsing
        window.requestAnimationFrame(() => {
          onJumpToQuotedMessage(targetMessageId);
        });
        return;
      }
      onJumpToQuotedMessage(targetMessageId);
    },
    [onJumpToQuotedMessage, revealMessageById, windowRange.enabled],
  );

  const handleScroll = useCallback(() => {
    onCancelLongPress();
    onScrollMessages();
    handleWindowScroll();
  }, [onCancelLongPress, onScrollMessages, handleWindowScroll]);

  const activeReactionMsg = useMemo(
    () =>
      activeReactionMsgId
        ? activeMessages.find((m) => m.id === activeReactionMsgId) || null
        : null,
    [activeReactionMsgId, activeMessages],
  );
  const activeReactionMsgIsOwn = Boolean(
    activeReactionMsg &&
      ((Boolean(currentUserId) &&
        activeReactionMsg.sender?.id === currentUserId) ||
        isOptimisticChatMessageId(activeReactionMsg.id)),
  );

  const visibleMessages = useMemo(() => {
    if (!windowRange.enabled) return activeMessages;
    return activeMessages.slice(
      windowRange.startIndex,
      windowRange.endIndex + 1,
    );
  }, [
    activeMessages,
    windowRange.enabled,
    windowRange.startIndex,
    windowRange.endIndex,
  ]);

  return (
    <>
      <div className="relative flex min-h-0 flex-1 flex-col [contain:layout_style]">
        {/* Messages Scroll Area */}
        <div
          ref={setMergedContainerRef}
          onScroll={handleScroll}
          data-chat-messages-scroll="messenger"
          data-chat-windowed={windowRange.enabled ? 'true' : 'false'}
          className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-5 sm:px-5 ${
            windowRange.enabled ? '' : 'space-y-3'
          }`}
        >
          {isLoadingActiveMessages ? (
            <div className="space-y-4 py-6">
              <Skeleton className="h-12 w-3/5 rounded-2xl" />
              <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
              <Skeleton className="h-16 w-2/3 rounded-2xl" />
            </div>
          ) : activeMessages.length === 0 ? (
            <MessengerEmptyThreadBody
              activeConversation={activeConversation}
              onOpenAddMembers={onOpenAddMembers}
            />
          ) : (
            <>
              {activePagination?.hasMore && (
                <div className="flex justify-center pb-3">
                  <button
                    type="button"
                    disabled={activePagination.loadingOlder}
                    onClick={onLoadOlder}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-foreground/15 bg-muted/60 px-4 text-xs font-medium text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] disabled:opacity-60"
                  >
                    {activePagination.loadingOlder && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>
                      {activePagination.loadingOlder
                        ? t('chat.loadingOlderMessages', {
                            defaultValue: 'Loading older messages...',
                          })
                        : t('chat.loadOlderMessages', {
                            defaultValue: 'Load older messages',
                          })}
                    </span>
                  </button>
                </div>
              )}

              {windowRange.enabled && windowRange.topSpacerPx > 0 && (
                <div
                  aria-hidden="true"
                  data-chat-virtual-top-spacer="true"
                  style={{ height: `${windowRange.topSpacerPx}px` }}
                />
              )}

              {visibleMessages.map((msg) => {
                const msgKey = getMessageVirtualKey(msg);
                const itemNode = (
                  <ChatMessageItem
                    key={msgKey}
                    msg={msg}
                    activeConversation={activeConversation}
                    memberById={memberById}
                    currentUserId={currentUserId}
                    compact={false}
                    enableSwipeToQuote={!isDesktop}
                    activeLang={activeLang}
                    nowMs={nowMs}
                    isReactionSelected={activeReactionMsgId === msg.id}
                    isQuoteHighlighted={highlightedMessageId === msg.id}
                    t={t}
                    onQuoteMessage={onQuoteMessage}
                    onCancelLongPress={onCancelLongPress}
                    onOpenReaction={onOpenReactionForMessage}
                    onJumpToQuotedMessage={handleJumpToQuotedMessage}
                    onToggleMessageReaction={onToggleMessageReaction}
                    onRetryFailedMessage={onRetryFailedMessage}
                    onDismissFailedMessage={onDismissFailedMessage}
                    registerBubbleRef={registerBubbleRef}
                    getMessageGestureProps={getMessageGestureProps}
                  />
                );

                if (!windowRange.enabled) {
                  return itemNode;
                }

                return (
                  <div
                    key={msgKey}
                    ref={(el) => measureItemRef(msgKey, el)}
                    className="pb-3 [contain:layout_style]"
                  >
                    {itemNode}
                  </div>
                );
              })}

              {windowRange.enabled && windowRange.bottomSpacerPx > 0 && (
                <div
                  aria-hidden="true"
                  data-chat-virtual-bottom-spacer="true"
                  style={{ height: `${windowRange.bottomSpacerPx}px` }}
                />
              )}
            </>
          )}
        </div>

        <ChatJumpToLatestPill
          visible={isScrolledUp}
          unreadNewCount={unreadNewCount}
          compact={false}
          onJumpToLatest={onJumpToLatest}
        />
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
          void onToggleMessageReaction(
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
});

export default MessengerMessageList;
