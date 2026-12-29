'use client';

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isOptimisticChatMessageId } from '@/lib/chat-stickers';
import { useChatKeyboardScroll } from '@/hooks/useChatKeyboardScroll';

import type { ChatComposerHandle } from '@/components/chat/ChatComposer';
import {
  type ChatTranslateFn,
  formatDirectPresenceLabel,
  getGroupPresenceSubtitle,
  resolveUserPresence,
} from '@/components/chat/chatHelpers';
import { useQuoteJumpHighlight } from '@/components/chat/ChatMessageQuote';
import { useMessageReactionLongPress } from '@/components/chat/ChatMessageReactions';
import { buildChatReplyPreview } from '@/components/chat/chatQuoteHelpers';

import type {
  ChatDockView,
  IChatActionsContextValue,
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
  presenceByUserId: Record<string, IChatPresenceStatus>;
  nowMs: number;
  loadMessages: IChatActionsContextValue['loadMessages'];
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
  presenceByUserId,
  nowMs,
  loadMessages,
  markRead,
  showChatNotice,
  t,
}: UseDockThreadStateParams) {
  // Group info (avatar + member nicknames + add members) panel inside active group thread
  const [showGroupMembers, setShowGroupMembers] = useState(false);
  const [showDockAddMembers, setShowDockAddMembers] = useState(false);
  const [memberFeedback, setMemberFeedback] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const dockComposerRef = useRef<ChatComposerHandle | null>(null);
  const dragDepthRef = useRef<number>(0);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    activeReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
  } = useMessageReactionLongPress(`${activeConversationId ?? ''}:${dockView}`);

  const { highlightedMessageId, jumpToQuotedMessage } = useQuoteJumpHighlight({
    scrollContainerSelector: '[data-chat-messages-scroll="dock"]',
    resetKey: `${activeConversationId ?? ''}:${dockView}`,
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

  const isLoadingActiveMessages = Boolean(
    activeConversationId &&
      loadingMessagesByConversation[activeConversationId] &&
      activeMessages.length === 0,
  );

  // Reset group members panel & feedback when switching thread or leaving thread view
  useEffect(() => {
    setShowGroupMembers(false);
    setShowDockAddMembers(false);
    setMemberFeedback('');
    setIsDraggingFiles(false);
    dragDepthRef.current = 0;
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, [activeConversationId, dockView]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showTempMemberFeedback = (message: string) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setMemberFeedback(message);
    feedbackTimerRef.current = setTimeout(() => {
      setMemberFeedback('');
      feedbackTimerRef.current = null;
    }, 3500);
  };

  // Load messages when entering thread view
  useEffect(() => {
    if (dockOpen && dockView === 'thread' && activeConversationId) {
      void loadMessages(activeConversationId);
    }
  }, [dockOpen, dockView, activeConversationId, loadMessages]);

  // Auto-mark-read when thread is actively visible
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

  const lastActiveMessage =
    activeMessages.length > 0
      ? activeMessages[activeMessages.length - 1]
      : null;
  const isLastMessageOwn = Boolean(
    (currentUserId && lastActiveMessage?.sender?.id === currentUserId) ||
      isOptimisticChatMessageId(lastActiveMessage?.id),
  );

  const {
    containerRef: messagesContainerRef,
    handleScroll: handleMessagesScroll,
    handleComposerFocus,
    pinToBottomOnSend,
    pinToBottomOnTrayOpen,
  } = useChatKeyboardScroll({
    conversationId: activeConversationId,
    isVisible: dockOpen && dockView === 'thread' && Boolean(activeConversation),
    messageCount: activeMessages.length,
    lastMessageId:
      lastActiveMessage?.clientKey || lastActiveMessage?.id || null,
    isLastMessageOwn,
  });

  const handleDockDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDockDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDockDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDockDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) {
      dockComposerRef.current?.addFiles(files);
    }
  };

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
    isLoadingActiveMessages,
    messagesContainerRef,
    handleMessagesScroll,
    handleComposerFocus,
    pinToBottomOnSend,
    pinToBottomOnTrayOpen,
    handleDockDragEnter,
    handleDockDragOver,
    handleDockDragLeave,
    handleDockDrop,
    activePeerIsOnline,
    activeDirectPresenceLabel,
    activeGroupPresence,
  };
}
