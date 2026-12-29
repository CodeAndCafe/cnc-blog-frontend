'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import React, {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { isOptimisticChatMessageId } from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';
import {
  useChatKeyboardScroll,
  useMobileVisualViewport,
} from '@/hooks/useChatKeyboardScroll';

import { type ChatComposerHandle } from '@/components/chat/ChatComposer';
import {
  formatDirectPresenceLabel,
  getConversationDisplayTitle,
  getGroupPresenceSubtitle,
  resolveUserPresence,
} from '@/components/chat/chatHelpers';
import { useQuoteJumpHighlight } from '@/components/chat/ChatMessageQuote';
import { useMessageReactionLongPress } from '@/components/chat/ChatMessageReactions';
import { buildChatReplyPreview } from '@/components/chat/chatQuoteHelpers';
import { type MessengerFilter } from '@/components/chat/messenger/MessengerSidebar';

import { useCallActions, useCallDirectory } from '@/providers/CallProvider';
import { useChat } from '@/providers/ChatProvider';
import { isChatMediaAttachment, searchChatUsersRequest } from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type {
  IChatAttachment,
  IChatMessage,
  IChatUserDirectory,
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
    presenceByUserId,
    messagesByConversation,
    loadingMessagesByConversation,
    activeConversationId,
    activeConversation,
    chatNotice,
    showChatNotice,
    clearChatNotice,
    setActiveConversationId,
    refreshConversations,
    loadMessages,
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    markRead,
    openDirectChat,
    createGroup,
  } = useChat();

  const [filter, setFilter] = useState<MessengerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState<IChatUserDirectory[]>(
    [],
  );
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [showInfoPane, setShowInfoPane] = useState(true);
  const [mobileShowInfo, setMobileShowInfo] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(() =>
    Boolean(queryConversationId),
  );
  const [resolvingQueryId, setResolvingQueryId] = useState<string | null>(null);
  const [queryNotice, setQueryNotice] = useState<string | null>(null);

  const [showCreateGroupPanel, setShowCreateGroupPanel] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [memberFeedback, setMemberFeedback] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [infoLightboxIndex, setInfoLightboxIndex] = useState<number | null>(
    null,
  );

  const {
    activeReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
  } = useMessageReactionLongPress(activeConversationId);

  const [nowMs, setNowMs] = useState(() => Date.now());

  const composerHandleRef = useRef<ChatComposerHandle | null>(null);
  const { highlightedMessageId, jumpToQuotedMessage } = useQuoteJumpHighlight({
    scrollContainerSelector: '[data-chat-messages-scroll="messenger"]',
    resetKey: activeConversationId,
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

  const dragDepthRef = useRef<number>(0);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDesktopRef = useRef(false);
  const conversationsRef = useRef(conversations);
  const activeConversationIdRef = useRef(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const dismissingQueryRef = useRef<string | null>(null);
  const autoRetriedErrorRef = useRef(false);
  const mobileViewport = useMobileVisualViewport(!isDesktop);
  const isKeyboardOverlay = Boolean(mobileViewport?.isKeyboardOverlay);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const syncDesktop = () => {
      isDesktopRef.current = mq.matches;
      startTransition(() => {
        setIsDesktop(mq.matches);
      });
    };
    syncDesktop();
    window.addEventListener('resize', syncDesktop);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncDesktop);
      return () => {
        window.removeEventListener('resize', syncDesktop);
        mq.removeEventListener('change', syncDesktop);
      };
    }
    mq.addListener(syncDesktop);
    return () => {
      window.removeEventListener('resize', syncDesktop);
      mq.removeListener(syncDesktop);
    };
  }, []);

  // Only tick 60s relative-time clock while the Messenger tab is visible
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNowMs(Date.now());
    }, 60_000);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        setNowMs(Date.now());
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, []);

  // Return to conversation list on mobile when navigating back to /messenger (no ?c=)
  useEffect(() => {
    if (!queryConversationId && !isDesktop) {
      setMobileShowThread(false);
    }
  }, [queryConversationId, isDesktop]);

  // Sync ?c=<conversationId> into activeConversationId and resolve gracefully.
  // Intentionally omits activeConversationId from deps so clicking another conversation
  // never snaps back to the old ?c= value while async navigate() settles.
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

  // Reset add-members picker & mobile info drawer when switching conversations
  useEffect(() => {
    setShowAddMembers(false);
    setMobileShowInfo(false);
    setMemberFeedback('');
    setInfoLightboxIndex(null);
    setIsDraggingFiles(false);
    dragDepthRef.current = 0;
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, [activeConversationId]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showTempMemberFeedback = useCallback((message: string) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setMemberFeedback(message);
    feedbackTimerRef.current = setTimeout(() => {
      setMemberFeedback('');
      feedbackTimerRef.current = null;
    }, 3500);
  }, []);

  const activeMessages = useMemo(() => {
    if (!activeConversationId) return [];
    return messagesByConversation[activeConversationId] || [];
  }, [messagesByConversation, activeConversationId]);

  const isLoadingActiveMessages = Boolean(
    activeConversationId &&
      loadingMessagesByConversation[activeConversationId] &&
      activeMessages.length === 0,
  );

  // Load messages when activeConversationId changes
  useEffect(() => {
    if (isAuthenticated && activeConversationId) {
      void loadMessages(activeConversationId);
    }
  }, [isAuthenticated, activeConversationId, loadMessages]);

  // Auto-mark-read active conversation ONLY when thread pane is visible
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
    isVisible: Boolean(activeConversation) && (isDesktop || mobileShowThread),
    messageCount: activeMessages.length,
    lastMessageId:
      lastActiveMessage?.clientKey || lastActiveMessage?.id || null,
    isLastMessageOwn,
  });

  // Search directory users for starting new 1-on-1 DMs
  useEffect(() => {
    if (!isAuthenticated) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setDirectoryUsers([]);
      setSearchingUsers(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const res = await searchChatUsersRequest(trimmed, 20);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setDirectoryUsers(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setDirectoryUsers([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isAuthenticated, searchQuery, currentUserId]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (filter === 'group' && conv.kind !== 'group') return false;
      if (filter === 'unread' && (conv.unreadCount || 0) <= 0) return false;
      if (!q) return true;
      const title = getConversationDisplayTitle(conv, t).toLowerCase();
      const username = (conv.peerUser?.username || '').toLowerCase();
      const preview = (conv.lastMessagePreview || '').toLowerCase();
      const memberMatch = (conv.members || []).some(
        (m) =>
          (m.nickname || '').toLowerCase().includes(q) ||
          (m.fullName || '').toLowerCase().includes(q) ||
          (m.username || '').toLowerCase().includes(q),
      );
      return (
        title.includes(q) ||
        username.includes(q) ||
        preview.includes(q) ||
        memberMatch
      );
    });
  }, [conversations, filter, searchQuery, t]);

  // Shared media & files extracted from active thread messages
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

  // Shared posts extracted from active thread messages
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
        setDirectoryUsers([]);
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

  useEffect(() => {
    if (!mobileShowInfo || infoLightboxIndex !== null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setMobileShowInfo(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileShowInfo, infoLightboxIndex]);

  const handleThreadDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleThreadDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleThreadDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleThreadDrop = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) {
      composerHandleRef.current?.addFiles(files);
    }
  };

  const handleOpenAddMembers = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileShowInfo(true);
    } else {
      setShowInfoPane(true);
    }
    setShowAddMembers(true);
  };

  const handleLoginRedirect = (redirectTarget: string) => {
    void navigate({
      to: '/login',
      search: { redirect: redirectTarget },
    });
  };

  const peerUsername = activeConversation?.peerUser?.username || '';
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
    presenceByUserId,
    activeConversationId,
    activeConversation,
    chatNotice,
    clearChatNotice,
    refreshConversations,
    loadMessages,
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
    isLoadingActiveMessages,
    messagesContainerRef,
    handleMessagesScroll,
    handleComposerFocus,
    pinToBottomOnSend,
    pinToBottomOnTrayOpen,
    filteredConversations,
    sharedMediaInThread,
    sharedFilesInThread,
    sharedPostsInThread,
    handleBackToList,
    handleSelectConversation,
    handleStartDirect,
    handleGroupCreated,
    handleThreadDragEnter,
    handleThreadDragOver,
    handleThreadDragLeave,
    handleThreadDrop,
    handleOpenAddMembers,
    handleLoginRedirect,
    peerUsername,
    activePeerIsOnline,
    activeDirectPresenceLabel,
    activeGroupPresence,
    isThreadLoading,
  };
}
