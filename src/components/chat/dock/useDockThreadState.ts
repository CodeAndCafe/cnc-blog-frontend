'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useChatKeyboardScroll } from '@/hooks/useChatKeyboardScroll';

import type { ChatComposerHandle } from '@/components/chat/ChatComposer';
import {
  type ChatTranslateFn,
  formatDirectPresenceLabel,
  getGroupPresenceSubtitle,
  resolveUserPresence,
} from '@/components/chat/chatCoreHelpers';
import { useQuoteJumpHighlight } from '@/components/chat/ChatMessageQuote';
import { useMessageReactionLongPress } from '@/components/chat/ChatMessageReactions';
import { buildChatReplyPreview } from '@/components/chat/chatQuoteHelpers';
import { isOptimisticChatMessageId } from '@/components/chat/shared/stickerLite';
import { useChatFileDrop } from '@/components/chat/shared/useChatFileDrop';
import { useTemporaryNotice } from '@/components/chat/shared/useTemporaryNotice';

import type {
  ChatDockView,
  IChatActionsContextValue,
  IChatMessagePagination,
} from '@/providers/ChatProvider';

import type {
  IChatConversation,
  IChatMessage,
  IChatPresenceStatus,
} from '@/types/model/chat';

interface UseDockThreadStateParams {
  dockOpen: boolean;
  dockView: ChatDockView;
  currentUserId: string;
  activeConversationId: string | null;
  activeConversation: IChatConversation | null;
  messagesByConversation: Record<string, IChatMessage[]>;
  loadingMessagesByConversation: Record<string, boolean>;
  messagePaginationByConversation: Record<string, IChatMessagePagination>;
  presenceByUserId: Record<string, IChatPresenceStatus>;
  nowMs: number;
  loadMessages: IChatActionsContextValue['loadMessages'];
  loadOlderMessages: IChatActionsContextValue['loadOlderMessages'];
  loadMessagesAround: IChatActionsContextValue['loadMessagesAround'];
  markRead: IChatActionsContextValue['markRead'];
  showChatNotice: IChatActionsContextValue['showChatNotice'];
  t: ChatTranslateFn;
}

export function useDockThreadState({
  dockOpen,
  dockView,
  currentUserId,
  activeConversationId,
  activeConversation,
  messagesByConversation,
  loadingMessagesByConversation,
  messagePaginationByConversation,
  presenceByUserId,
  nowMs,
  loadMessages,
  loadOlderMessages,
  loadMessagesAround,
  markRead,
  showChatNotice,
  t,
}: UseDockThreadStateParams) {
  const [showGroupMembers, setShowGroupMembers] = useState(false);
  const [showDockAddMembers, setShowDockAddMembers] = useState(false);

  const dockComposerRef = useRef<ChatComposerHandle | null>(null);
  const resetKey = `${activeConversationId ?? ''}:${dockView}`;

  const {
    notice: memberFeedback,
    setNotice: setMemberFeedback,
    showNotice: showTempMemberFeedback,
  } = useTemporaryNotice(resetKey);

  const { isDraggingFiles, dragHandlers } = useChatFileDrop({
    enabled: Boolean(activeConversation),
    resetKey,
    onDropFiles: (files) => dockComposerRef.current?.addFiles(files),
  });

  const {
    activeReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
  } = useMessageReactionLongPress(resetKey);

  const handleLoadAroundQuoted = useCallback(
    async (messageId: string) => {
      if (!activeConversationId) return false;
      return loadMessagesAround(activeConversationId, messageId);
    },
    [activeConversationId, loadMessagesAround],
  );

  const { highlightedMessageId, jumpToQuotedMessage } = useQuoteJumpHighlight({
    scrollContainerSelector: '[data-chat-messages-scroll="dock"]',
    resetKey,
    loadAroundMessage: handleLoadAroundQuoted,
    onNotFound: () => showChatNotice(t('chat.quotedMessageNotInView')),
  });

  const handleQuoteMessage = useCallback(
    (msg: IChatMessage) => {
      if (!activeConversation || isOptimisticChatMessageId(msg.id)) return;
      dockComposerRef.current?.setQuote(
        buildChatReplyPreview(msg, activeConversation),
      );
    },
    [activeConversation],
  );

  const activeMessages = useMemo(() => {
    if (!activeConversationId) return [];
    return messagesByConversation[activeConversationId] || [];
  }, [messagesByConversation, activeConversationId]);

  const activePagination = activeConversationId
    ? messagePaginationByConversation[activeConversationId]
    : undefined;

  const isLoadingActiveMessages = Boolean(
    activeConversationId &&
      loadingMessagesByConversation[activeConversationId] &&
      activeMessages.length === 0,
  );

  useEffect(() => {
    setShowGroupMembers(false);
    setShowDockAddMembers(false);
  }, [activeConversationId, dockView]);

  useEffect(() => {
    if (dockOpen && dockView === 'thread' && activeConversationId) {
      void loadMessages(activeConversationId);
    }
  }, [dockOpen, dockView, activeConversationId, loadMessages]);

  useEffect(() => {
    if (
      dockOpen &&
      dockView === 'thread' &&
      activeConversationId &&
      activeConversation &&
      activeConversation.unreadCount > 0
    ) {
      void markRead(activeConversationId);
    }
  }, [
    dockOpen,
    dockView,
    activeConversationId,
    activeConversation,
    activeMessages.length,
    markRead,
  ]);

  const firstActiveMessage =
    activeMessages.length > 0 ? activeMessages[0] : null;
  const lastActiveMessage =
    activeMessages.length > 0
      ? activeMessages[activeMessages.length - 1]
      : null;
  const isLastMessageOwn = Boolean(
    (currentUserId && lastActiveMessage?.sender?.id === currentUserId) ||
      isOptimisticChatMessageId(lastActiveMessage?.id),
  );

  const handleLoadOlder = useCallback(() => {
    if (!activeConversationId) return;
    if (!activePagination?.hasMore || activePagination.loadingOlder) return;
    void loadOlderMessages(activeConversationId);
  }, [activeConversationId, activePagination, loadOlderMessages]);

  const {
    containerRef: messagesContainerRef,
    handleScroll: handleMessagesScroll,
    handleComposerFocus,
    pinToBottomOnSend,
    pinToBottomOnTrayOpen,
    jumpToLatest,
    isScrolledUp,
    unreadNewCount,
  } = useChatKeyboardScroll({
    conversationId: activeConversationId,
    isVisible: dockOpen && dockView === 'thread' && Boolean(activeConversation),
    messageCount: activeMessages.length,
    firstMessageId:
      firstActiveMessage?.clientKey || firstActiveMessage?.id || null,
    lastMessageId:
      lastActiveMessage?.clientKey || lastActiveMessage?.id || null,
    isLastMessageOwn,
    onReachTop: handleLoadOlder,
  });

  const activePeerPresence =
    activeConversation?.kind === 'direct'
      ? resolveUserPresence(activeConversation.peerUser, presenceByUserId)
      : null;
  const activePeerIsOnline = Boolean(activePeerPresence?.isOnline);
  const activeDirectPresenceLabel = formatDirectPresenceLabel(
    activePeerPresence,
    t,
    nowMs,
  );
  const activeGroupPresence =
    activeConversation?.kind === 'group'
      ? getGroupPresenceSubtitle(activeConversation, presenceByUserId, t)
      : null;
  const activeReactionMsg = activeReactionMsgId
    ? activeMessages.find((m) => m.id === activeReactionMsgId) || null
    : null;
  const activeReactionMsgIsOwn = Boolean(
    activeReactionMsg &&
      ((Boolean(currentUserId) &&
        activeReactionMsg.sender?.id === currentUserId) ||
        isOptimisticChatMessageId(activeReactionMsg.id)),
  );

  return {
    showGroupMembers,
    setShowGroupMembers,
    showDockAddMembers,
    setShowDockAddMembers,
    memberFeedback,
    setMemberFeedback,
    showTempMemberFeedback,
    isDraggingFiles,
    dockComposerRef,
    activeReactionMsgId,
    activeReactionMsg,
    activeReactionMsgIsOwn,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
    highlightedMessageId,
    jumpToQuotedMessage,
    handleQuoteMessage,
    activeMessages,
    activePagination,
    isLoadingActiveMessages,
    messagesContainerRef,
    handleMessagesScroll,
    handleComposerFocus,
    pinToBottomOnSend,
    pinToBottomOnTrayOpen,
    jumpToLatest,
    isScrolledUp,
    unreadNewCount,
    handleLoadOlder,
    handleDockDragEnter: dragHandlers.onDragEnter,
    handleDockDragOver: dragHandlers.onDragOver,
    handleDockDragLeave: dragHandlers.onDragLeave,
    handleDockDrop: dragHandlers.onDrop,
    activePeerIsOnline,
    activeDirectPresenceLabel,
    activeGroupPresence,
  };
}
