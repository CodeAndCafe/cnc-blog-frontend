'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  useChatKeyboardScroll,
  useMobileVisualViewport,
} from '@/hooks/useChatKeyboardScroll';

import { type ChatComposerHandle } from '@/components/chat/ChatComposer';
import { useQuoteJumpHighlight } from '@/components/chat/ChatMessageQuote';
import { useMessageReactionLongPress } from '@/components/chat/ChatMessageReactions';
import { buildChatReplyPreview } from '@/components/chat/chatQuoteHelpers';
import { type MessengerFilter } from '@/components/chat/messenger/MessengerSidebar';
import {
  CHAT_DESKTOP_MEDIA_QUERY,
  CHAT_WIDE_BREAKPOINT_PX,
  useMediaQueryMatch,
} from '@/components/chat/shared/chatBreakpoints';
import { isOptimisticChatMessageId } from '@/components/chat/shared/stickerLite';
import { useChatFileDrop } from '@/components/chat/shared/useChatFileDrop';
import {
  filterChatConversations,
  useDebouncedChatUserSearch,
} from '@/components/chat/shared/useDebouncedChatUserSearch';
import { useSharedMinuteClock } from '@/components/chat/shared/useSharedClock';
import { useTemporaryNotice } from '@/components/chat/shared/useTemporaryNotice';

import { useCallActions, useCallDirectory } from '@/providers/CallProvider';
import {
  useChatActions,
  useChatConversations,
  useChatMessagesState,
} from '@/providers/ChatProvider';
import { isChatMediaAttachment } from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type {
  IChatAttachment,
  IChatMessage,
  ISharedPostPreview,
} from '@/types/model/chat';

export function useMessengerController() {
  const { t, i18n } = useTranslation();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const navigate = useNavigate();
  const searchStr = useLocation({ select: (location) => location.searchStr });
  const queryConversationId = useMemo(
    () => new URLSearchParams(searchStr).get('c') || '',
    [searchStr],
  );

  const { startCall } = useCallActions();
  const { isBusyStarting } = useCallDirectory();

  const {
    mounted,
    isAuthenticated,
    currentUserId,
    conversations,
    conversationsLoading,
    conversationsError,
    hasLoadedConversations,
    sessionVersion,
    totalUnread,
    isConnected,
    activeConversationId,
    activeConversation,
    chatNotice,
  } = useChatConversations();
  const {
    messagesByConversation,
    loadingMessagesByConversation,
    messagePaginationByConversation,
  } = useChatMessagesState();
  const {
    showChatNotice,
    clearChatNotice,
    setActiveConversationId,
    refreshConversations,
    loadMessages,
    loadOlderMessages,
    loadMessagesAround,
    retryFailedMessage,
    dismissFailedMessage,
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    markRead,
    openDirectChat,
    createGroup,
  } = useChatActions();

  const [filter, setFilter] = useState<MessengerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showInfoPane, setShowInfoPane] = useState(true);
  const [mobileShowInfo, setMobileShowInfo] = useState(false);
  const isDesktop = useMediaQueryMatch(CHAT_DESKTOP_MEDIA_QUERY, false);
  const [mobileShowThread, setMobileShowThread] = useState(() =>
    Boolean(queryConversationId),
  );
  const [resolvingQueryId, setResolvingQueryId] = useState<string | null>(null);
  const [queryNotice, setQueryNotice] = useState<string | null>(null);

  const [showCreateGroupPanel, setShowCreateGroupPanel] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [infoLightboxIndex, setInfoLightboxIndex] = useState<number | null>(
    null,
  );

  const nowMs = useSharedMinuteClock(true);

  const {
    notice: memberFeedback,
    setNotice: setMemberFeedback,
    showNotice: showTempMemberFeedback,
  } = useTemporaryNotice(activeConversationId);

  const composerHandleRef = useRef<ChatComposerHandle | null>(null);

  const { isDraggingFiles, dragHandlers } = useChatFileDrop({
    enabled: Boolean(activeConversation),
    resetKey: activeConversationId,
    onDropFiles: (files) => composerHandleRef.current?.addFiles(files),
  });

  const {
    activeReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
  } = useMessageReactionLongPress(activeConversationId);

  const handleLoadAroundQuoted = useCallback(
    async (messageId: string) => {
      if (!activeConversationId) return false;
      return loadMessagesAround(activeConversationId, messageId);
    },
    [activeConversationId, loadMessagesAround],
  );

  const { highlightedMessageId, jumpToQuotedMessage } = useQuoteJumpHighlight({
    scrollContainerSelector: '[data-chat-messages-scroll="messenger"]',
    resetKey: activeConversationId,
    loadAroundMessage: handleLoadAroundQuoted,
    onNotFound: () =>
      showChatNotice(tRef.current('chat.quotedMessageNotInView')),
  });

  const handleQuoteMessage = useCallback(
    (msg: IChatMessage) => {
      if (!activeConversation || isOptimisticChatMessageId(msg.id)) return;
      composerHandleRef.current?.setQuote(
        buildChatReplyPreview(msg, activeConversation),
      );
    },
    [activeConversation],
  );

  const isDesktopRef = useRef(isDesktop);
  isDesktopRef.current = isDesktop;
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const activeConversationIdRef = useRef(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const dismissingQueryRef = useRef<string | null>(null);
  const autoRetriedErrorRef = useRef(false);
  const mobileViewport = useMobileVisualViewport(!isDesktop);
  const isKeyboardOverlay = Boolean(mobileViewport?.isKeyboardOverlay);

  // Auto-retry loading conversations once when entering Messenger if a previous load failed
  useEffect(() => {
    if (!conversationsError) {
      autoRetriedErrorRef.current = false;
      return;
    }
    if (
      mounted &&
      isAuthenticated &&
      !conversationsLoading &&
      !autoRetriedErrorRef.current
    ) {
      autoRetriedErrorRef.current = true;
      void refreshConversations();
    }
  }, [
    mounted,
    isAuthenticated,
    conversationsError,
    conversationsLoading,
    refreshConversations,
  ]);

  // Return to conversation list on mobile when navigating back to /messenger (no ?c=)
  useEffect(() => {
    if (!queryConversationId && !isDesktop) {
      setMobileShowThread(false);
    }
  }, [queryConversationId, isDesktop]);

  // Sync ?c=<conversationId> into activeConversationId and resolve gracefully.
  useEffect(() => {
    if (!mounted || !isAuthenticated) return;

    if (!queryConversationId) {
      dismissingQueryRef.current = null;
      setResolvingQueryId(null);
      return;
    }

    if (dismissingQueryRef.current === queryConversationId) {
      return;
    }

    let cancelled = false;
    setQueryNotice(null);
    setMobileShowThread(true);

    if (activeConversationIdRef.current !== queryConversationId) {
      setActiveConversationId(queryConversationId);
    }

    const alreadyInList = conversationsRef.current.some(
      (conv) => conv.id === queryConversationId,
    );
    if (!alreadyInList) {
      setResolvingQueryId(queryConversationId);
    }

    void (async () => {
      const result = await loadMessages(queryConversationId);
      if (cancelled) return;

      setResolvingQueryId((curr) =>
        curr === queryConversationId ? null : curr,
      );

      if (result.status === 'ok' && result.conversation) {
        return;
      }

      const noticeMsg =
        result.status === 'forbidden'
          ? tRef.current('chat.forbiddenConv')
          : result.status === 'not_found'
            ? tRef.current('chat.notFoundConv')
            : tRef.current('chat.loadConvError');

      setQueryNotice(noticeMsg);
      dismissingQueryRef.current = queryConversationId;
      void navigate({
        to: '/messenger',
        search: {},
        replace: true,
        resetScroll: false,
      });

      if (!isDesktopRef.current) {
        setMobileShowThread(false);
        setActiveConversationId(null);
      } else {
        const fallbackId =
          conversationsRef.current.find((c) => c.id !== queryConversationId)
            ?.id || null;
        setActiveConversationId(fallbackId);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    mounted,
    isAuthenticated,
    queryConversationId,
    sessionVersion,
    loadMessages,
    setActiveConversationId,
    navigate,
  ]);

  // Auto-select first conversation ONLY on desktop after initial conversation list finishes loading
  useEffect(() => {
    if (
      !mounted ||
      !isAuthenticated ||
      !isDesktop ||
      !hasLoadedConversations ||
      queryConversationId ||
      activeConversationId ||
      conversations.length === 0
    ) {
      return;
    }
    const firstId = conversations[0].id;
    setActiveConversationId(firstId);
    void loadMessages(firstId);
  }, [
    mounted,
    isAuthenticated,
    isDesktop,
    hasLoadedConversations,
    queryConversationId,
    activeConversationId,
    conversations,
    setActiveConversationId,
    loadMessages,
  ]);

  useEffect(() => {
    setShowAddMembers(false);
    setMobileShowInfo(false);
    setInfoLightboxIndex(null);
  }, [activeConversationId]);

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
    if (isAuthenticated && activeConversationId) {
      void loadMessages(activeConversationId);
    }
  }, [isAuthenticated, activeConversationId, loadMessages]);

  useEffect(() => {
    if (
      isAuthenticated &&
      (isDesktop || mobileShowThread) &&
      activeConversationId &&
      activeConversation &&
      activeConversation.unreadCount > 0
    ) {
      void markRead(activeConversationId);
    }
  }, [
    isAuthenticated,
    isDesktop,
    mobileShowThread,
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
    isVisible: Boolean(activeConversation) && (isDesktop || mobileShowThread),
    messageCount: activeMessages.length,
    firstMessageId:
      firstActiveMessage?.clientKey || firstActiveMessage?.id || null,
    lastMessageId:
      lastActiveMessage?.clientKey || lastActiveMessage?.id || null,
    isLastMessageOwn,
    onReachTop: handleLoadOlder,
  });

  const {
    users: directoryUsers,
    loading: searchingUsers,
    clearUsers: clearDirectoryUsers,
  } = useDebouncedChatUserSearch({
    enabled: isAuthenticated,
    query: searchQuery,
    limit: 20,
    debounceMs: 240,
    allowEmptyQuery: false,
    excludeUserIds: currentUserId,
  });

  const filteredConversations = useMemo(
    () => filterChatConversations(conversations, filter, searchQuery, t),
    [conversations, filter, searchQuery, t],
  );

  const { sharedMediaInThread, sharedFilesInThread } = useMemo(() => {
    const seenIds = new Set<string>();
    const media: IChatAttachment[] = [];
    const files: IChatAttachment[] = [];
    for (let i = activeMessages.length - 1; i >= 0; i -= 1) {
      const attachments = activeMessages[i]?.attachments;
      if (!attachments || attachments.length === 0) continue;
      for (const att of attachments) {
        if (!att?.id || seenIds.has(att.id)) continue;
        seenIds.add(att.id);
        if (isChatMediaAttachment(att)) {
          media.push(att);
        } else {
          files.push(att);
        }
      }
    }
    return { sharedMediaInThread: media, sharedFilesInThread: files };
  }, [activeMessages]);

  const sharedPostsInThread = useMemo<ISharedPostPreview[]>(() => {
    const seen = new Set<string>();
    const list: ISharedPostPreview[] = [];
    for (let i = activeMessages.length - 1; i >= 0; i -= 1) {
      const post = activeMessages[i]?.sharedPost;
      if (!post) continue;
      const key = post.id || post.slug || post.title;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(post);
    }
    return list;
  }, [activeMessages]);

  const handleBackToList = () => {
    dismissingQueryRef.current = queryConversationId || null;
    setMobileShowThread(false);
    setActiveConversationId(null);
    setResolvingQueryId(null);
    setMobileShowInfo(false);
    void navigate({
      to: '/messenger',
      search: {},
      replace: true,
      resetScroll: false,
    });
  };

  const handleSelectConversation = (conversationId: string) => {
    dismissingQueryRef.current = null;
    setQueryNotice(null);
    setActiveConversationId(conversationId);
    setMobileShowThread(true);
    void loadMessages(conversationId);
    void markRead(conversationId);
    void navigate({
      to: '/messenger',
      search: { c: conversationId },
      replace: true,
      resetScroll: false,
    });
  };

  const handleStartDirect = async (userId: string) => {
    try {
      const conv = await openDirectChat(userId, { openInDock: false });
      if (conv?.id) {
        dismissingQueryRef.current = null;
        setQueryNotice(null);
        setSearchQuery('');
        clearDirectoryUsers();
        setMobileShowThread(true);
        void navigate({
          to: '/messenger',
          search: { c: conv.id },
          replace: true,
          resetScroll: false,
        });
      }
    } catch (error: unknown) {
      setQueryNotice(
        isApiError(error) && error.message.trim()
          ? error.message
          : t('chat.loadConvError'),
      );
    }
  };

  const handleGroupCreated = (conversationId: string) => {
    dismissingQueryRef.current = null;
    setQueryNotice(null);
    setShowCreateGroupPanel(false);
    setMobileShowThread(true);
    void navigate({
      to: '/messenger',
      search: { c: conversationId },
      replace: true,
      resetScroll: false,
    });
  };

  const handleOpenAddMembers = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      window.innerWidth < CHAT_WIDE_BREAKPOINT_PX
    ) {
      setMobileShowInfo(true);
    } else {
      setShowInfoPane(true);
    }
    setShowAddMembers(true);
  }, []);

  const handleLoginRedirect = useCallback(
    (redirectTarget: string) => {
      void navigate({
        to: '/login',
        search: { redirect: redirectTarget },
      });
    },
    [navigate],
  );

  const peerUsername = activeConversation?.peerUser?.username || '';

  const isThreadLoading =
    !mounted ||
    (!hasLoadedConversations && conversations.length === 0) ||
    Boolean(resolvingQueryId) ||
    (Boolean(queryConversationId) &&
      !activeConversation &&
      (conversationsLoading ||
        Boolean(loadingMessagesByConversation[queryConversationId]) ||
        (activeConversationId !== queryConversationId &&
          dismissingQueryRef.current !== queryConversationId)));

  return {
    t,
    activeLang,
    queryConversationId,
    startCall,
    isBusyStarting,
    mounted,
    isAuthenticated,
    currentUserId,
    conversations,
    conversationsLoading,
    conversationsError,
    hasLoadedConversations,
    totalUnread,
    isConnected,
    activeConversationId,
    activeConversation,
    chatNotice,
    clearChatNotice,
    refreshConversations,
    loadMessages,
    retryFailedMessage,
    dismissFailedMessage,
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    createGroup,
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    directoryUsers,
    searchingUsers,
    showInfoPane,
    setShowInfoPane,
    mobileShowInfo,
    setMobileShowInfo,
    isDesktop,
    mobileShowThread,
    setMobileShowThread,
    queryNotice,
    setQueryNotice,
    showCreateGroupPanel,
    setShowCreateGroupPanel,
    showAddMembers,
    setShowAddMembers,
    memberFeedback,
    setMemberFeedback,
    isDraggingFiles,
    infoLightboxIndex,
    setInfoLightboxIndex,
    activeReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
    nowMs,
    composerHandleRef,
    highlightedMessageId,
    jumpToQuotedMessage,
    handleQuoteMessage,
    mobileViewport,
    isKeyboardOverlay,
    showTempMemberFeedback,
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
    filteredConversations,
    sharedMediaInThread,
    sharedFilesInThread,
    sharedPostsInThread,
    handleBackToList,
    handleSelectConversation,
    handleStartDirect,
    handleGroupCreated,
    handleThreadDragEnter: dragHandlers.onDragEnter,
    handleThreadDragOver: dragHandlers.onDragOver,
    handleThreadDragLeave: dragHandlers.onDragLeave,
    handleThreadDrop: dragHandlers.onDrop,
    handleOpenAddMembers,
    handleLoginRedirect,
    peerUsername,
    isThreadLoading,
  };
}
