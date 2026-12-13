'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';

import {
  getPostAuthorId,
  getPostShareRef,
  mergeMessagesDeduped,
  sortConversations,
  upsertConversations,
} from '@/components/chat/chatHelpers';

import {
  addChatGroupMembersRequest,
  createChatGroupRequest,
  createDirectChatRequest,
  forwardPostToChatRequest,
  getChatConversationsRequest,
  getChatMessagesRequest,
  getChatStreamUrl,
  markChatConversationReadRequest,
  sendChatMessageRequest,
} from '@/requests/chat';
import { isValidUuid } from '@/utils/auth';
import { isApiError } from '@/utils/error';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IChatStreamConnectedEvent,
  IChatStreamEvent,
  IForwardModalOptions,
  IForwardPostPayload,
  IForwardPostResponse,
  ISendChatMessageResponse,
} from '@/types/model/chat';

export type ChatDockView = 'list' | 'thread';

export type LoadMessagesStatus = 'ok' | 'not_found' | 'forbidden' | 'error';

export interface ILoadMessagesResult {
  conversation: IChatConversation | null;
  status: LoadMessagesStatus;
}

function classifyLoadMessagesError(error: unknown): LoadMessagesStatus {
  if (!error || typeof error !== 'object') {
    return 'error';
  }
  const errObj = error as {
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
    response?: {
      status?: unknown;
      data?: { status?: unknown; message?: unknown };
    };
  };
  const rawStatus =
    errObj.status ??
    errObj.statusCode ??
    errObj.response?.status ??
    errObj.response?.data?.status;
  const statusNum =
    typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);

  if (statusNum === 403) return 'forbidden';
  if (statusNum === 404 || statusNum === 400) return 'not_found';

  const rawMsg =
    typeof errObj.message === 'string'
      ? errObj.message
      : typeof errObj.response?.data?.message === 'string'
        ? errObj.response.data.message
        : '';
  const lower = rawMsg.toLowerCase();
  if (
    lower.includes('forbidden') ||
    lower.includes('not a member') ||
    lower.includes('không có quyền')
  ) {
    return 'forbidden';
  }
  if (
    lower.includes('not found') ||
    lower.includes('invalid conversation') ||
    lower.includes('invalid uuid') ||
    lower.includes('không tìm thấy')
  ) {
    return 'not_found';
  }
  return 'error';
}

interface IChatContextValue {
  mounted: boolean;
  isAuthenticated: boolean;
  currentUserId: string;
  currentUsername: string;
  conversations: IChatConversation[];
  conversationsLoading: boolean;
  hasLoadedConversations: boolean;
  sessionVersion: number;
  totalUnread: number;
  isConnected: boolean;
  messagesByConversation: Record<string, IChatMessage[]>;
  loadingMessagesByConversation: Record<string, boolean>;
  activeConversationId: string | null;
  activeConversation: IChatConversation | null;
  dockOpen: boolean;
  dockView: ChatDockView;
  forwardModalPost: IChatPostShareTarget | null;
  forwardModalHint: string | null;
  forwardModalIsOwnPost: boolean;
  dmLoadingPostRef: string | null;
  chatNotice: string | null;
  setActiveConversationId: (conversationId: string | null) => void;
  setDockView: (view: ChatDockView) => void;
  clearChatNotice: () => void;
  refreshConversations: () => Promise<void>;
  loadMessages: (
    conversationId: string,
    opts?: { force?: boolean },
  ) => Promise<ILoadMessagesResult>;
  sendMessage: (
    conversationId: string,
    content: string,
    sharedPostRef?: string,
  ) => Promise<ISendChatMessageResponse | null>;
  markRead: (conversationId: string) => Promise<void>;
  openDirectChat: (
    recipientUserId: string,
    opts?: { openInDock?: boolean },
  ) => Promise<IChatConversation | null>;
  createGroup: (
    title: string,
    memberIds: string[],
    opts?: { openInDock?: boolean; select?: boolean },
  ) => Promise<IChatConversation | null>;
  addGroupMembers: (
    conversationId: string,
    memberIds: string[],
  ) => Promise<IChatConversation | null>;
  openDock: (conversationId?: string) => void;
  closeDock: () => void;
  openForwardModal: (
    post: IChatPostShareTarget,
    opts?: IForwardModalOptions,
  ) => void;
  closeForwardModal: () => void;
  forwardPost: (
    payload: IForwardPostPayload,
  ) => Promise<IForwardPostResponse | null>;
  dmPostAuthor: (
    post: IChatPostShareTarget,
  ) => Promise<IForwardPostResponse | null>;
}

const ChatContext = createContext<IChatContextValue | null>(null);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const [cookies] = useCookies([
    'accessToken',
    'ssoToken',
    'userId',
    'username',
    'isLoggedIn',
  ]);

  const [mounted, setMounted] = useState(false);
  const [conversations, setConversations] = useState<IChatConversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [hasLoadedConversations, setHasLoadedConversations] = useState(false);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [totalUnread, setTotalUnread] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [messagesByConversation, setMessagesByConversation] = useState<
    Record<string, IChatMessage[]>
  >({});
  const [loadingMessagesByConversation, setLoadingMessagesByConversation] =
    useState<Record<string, boolean>>({});
  const [activeConversationId, setActiveConversationIdState] = useState<
    string | null
  >(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockView, setDockView] = useState<ChatDockView>('list');
  const [forwardModalPost, setForwardModalPost] =
    useState<IChatPostShareTarget | null>(null);
  const [forwardModalHint, setForwardModalHint] = useState<string | null>(null);
  const [forwardModalIsOwnPost, setForwardModalIsOwnPost] = useState(false);
  const [dmLoadingPostRef, setDmLoadingPostRef] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);

  const loadedConversationsRef = useRef<Set<string>>(new Set());
  const inFlightMessagesRef = useRef<Map<string, Promise<ILoadMessagesResult>>>(
    new Map(),
  );
  const markingReadRef = useRef<Set<string>>(new Set());
  const conversationsRef = useRef<IChatConversation[]>([]);
  const activeConversationIdRef = useRef<string | null>(null);
  const prevTokenRef = useRef<string | null>(null);
  const prevUserIdRef = useRef<string>('');
  const sessionEpochRef = useRef<number>(0);
  const globalSseMessageSeqRef = useRef<number>(0);
  const convSseMessageSeqRef = useRef<Map<string, number>>(new Map());
  const currentUserIdRef = useRef<string>('');
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const setActiveConversationId = useCallback(
    (conversationId: string | null) => {
      activeConversationIdRef.current = conversationId;
      setActiveConversationIdState(conversationId);
    },
    [],
  );

  const updateConversations = useCallback(
    (updater: (prev: IChatConversation[]) => IChatConversation[]) => {
      const next = updater(conversationsRef.current);
      conversationsRef.current = next;
      setConversations(next);
      return next;
    },
    [],
  );

  const token = useMemo(() => {
    if (!mounted) return '';
    const raw = cookies.accessToken || cookies.ssoToken;
    return typeof raw === 'string' ? raw.trim() : '';
  }, [mounted, cookies.accessToken, cookies.ssoToken]);

  const currentUserId = useMemo(() => {
    if (!mounted) return '';
    return isValidUuid(cookies.userId) ? cookies.userId.trim() : '';
  }, [mounted, cookies.userId]);

  const currentUsername = useMemo(() => {
    if (!mounted) return '';
    return typeof cookies.username === 'string' ? cookies.username.trim() : '';
  }, [mounted, cookies.username]);

  const isAuthenticated = Boolean(token);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  const showNotice = useCallback((message: string) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setChatNotice(message);
    noticeTimerRef.current = setTimeout(() => {
      setChatNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  }, []);

  const clearChatNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setChatNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const isOnMessengerPage = useCallback(() => {
    return (
      pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/'))
    );
  }, [pathname]);

  const redirectToLogin = useCallback(() => {
    let target = pathname || '/';
    if (typeof window !== 'undefined') {
      const fullPath = `${window.location.pathname}${window.location.search}`;
      if (fullPath.startsWith('/') && !fullPath.startsWith('//')) {
        target = fullPath;
      }
    }
    if (target && target !== '/login') {
      void navigate({ to: '/login', search: { redirect: target } });
    } else {
      void navigate({ to: '/login' });
    }
  }, [pathname, navigate]);

  const refreshConversations = useCallback(async () => {
    if (!token) return;
    const epoch = sessionEpochRef.current;
    setConversationsLoading(true);
    try {
      const res = await getChatConversationsRequest(50);
      if (sessionEpochRef.current !== epoch) return;
      const fetched = Array.isArray(res?.conversations)
        ? sortConversations(res.conversations)
        : [];
      const merged = updateConversations((prev) => {
        const activeId = activeConversationIdRef.current;
        if (!activeId || fetched.some((item) => item.id === activeId)) {
          return fetched;
        }
        const existingActive = prev.find((item) => item.id === activeId);
        return existingActive
          ? upsertConversations(fetched, [existingActive])
          : fetched;
      });
      setTotalUnread(
        typeof res?.totalUnread === 'number'
          ? res.totalUnread
          : merged.reduce((sum, item) => sum + (item.unreadCount || 0), 0),
      );
    } catch {
      // Fail gracefully without interrupting page UX
    } finally {
      if (sessionEpochRef.current === epoch) {
        setConversationsLoading(false);
        setHasLoadedConversations(true);
      }
    }
  }, [token, updateConversations]);

  const loadMessages = useCallback(
    async (
      conversationId: string,
      opts?: { force?: boolean },
    ): Promise<ILoadMessagesResult> => {
      if (!token || !conversationId) {
        return { conversation: null, status: 'error' };
      }

      const existingConversation =
        conversationsRef.current.find((item) => item.id === conversationId) ||
        null;

      if (
        !opts?.force &&
        loadedConversationsRef.current.has(conversationId) &&
        existingConversation
      ) {
        return { conversation: existingConversation, status: 'ok' };
      }

      if (!opts?.force) {
        const existingPromise = inFlightMessagesRef.current.get(conversationId);
        if (existingPromise) {
          return existingPromise;
        }
      }

      const epoch = sessionEpochRef.current;
      let requestPromise: Promise<ILoadMessagesResult> | null = null;
      requestPromise = (async () => {
        setLoadingMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: true,
        }));
        try {
          const res = await getChatMessagesRequest(conversationId, 50);
          if (sessionEpochRef.current !== epoch) {
            return { conversation: null, status: 'error' };
          }
          loadedConversationsRef.current.add(conversationId);

          if (res?.conversation) {
            updateConversations((prev) =>
              upsertConversations(prev, [res.conversation]),
            );
          }
          const incomingMessages = Array.isArray(res?.messages)
            ? res.messages
            : [];
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: mergeMessagesDeduped(
              prev[conversationId] || [],
              incomingMessages,
            ),
          }));
          const resolvedConversation =
            res?.conversation ||
            conversationsRef.current.find(
              (item) => item.id === conversationId,
            ) ||
            null;
          return {
            conversation: resolvedConversation,
            status: resolvedConversation ? 'ok' : 'not_found',
          };
        } catch (error: unknown) {
          if (sessionEpochRef.current !== epoch) {
            return { conversation: null, status: 'error' };
          }
          return {
            conversation: null,
            status: classifyLoadMessagesError(error),
          };
        } finally {
          if (
            requestPromise &&
            inFlightMessagesRef.current.get(conversationId) === requestPromise
          ) {
            inFlightMessagesRef.current.delete(conversationId);
          }
          if (sessionEpochRef.current === epoch) {
            setLoadingMessagesByConversation((prev) => ({
              ...prev,
              [conversationId]: false,
            }));
          }
        }
      })();

      inFlightMessagesRef.current.set(conversationId, requestPromise);
      return requestPromise;
    },
    [token, updateConversations],
  );

  const markRead = useCallback(
    async (conversationId: string) => {
      if (!token || !conversationId) return;
      if (markingReadRef.current.has(conversationId)) return;

      const epoch = sessionEpochRef.current;
      const globalSeqBefore = globalSseMessageSeqRef.current;
      const convSeqBefore =
        convSseMessageSeqRef.current.get(conversationId) || 0;

      markingReadRef.current.add(conversationId);

      // Compute unread delta from conversationsRef outside any state updater
      const existingConv = conversationsRef.current.find(
        (c) => c.id === conversationId,
      );
      const delta = existingConv?.unreadCount || 0;
      if (delta > 0) {
        setTotalUnread((curr) => Math.max(0, curr - delta));
        updateConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId ? { ...c, unreadCount: 0 } : c,
          ),
        );
      }

      try {
        const res = await markChatConversationReadRequest(conversationId);
        if (sessionEpochRef.current !== epoch) return;

        // Guard against an older POST /read response clobbering newer SSE message_created unread counts
        if (
          typeof res?.totalUnread === 'number' &&
          globalSseMessageSeqRef.current === globalSeqBefore
        ) {
          setTotalUnread(res.totalUnread);
        }

        const convSeqAfter =
          convSseMessageSeqRef.current.get(conversationId) || 0;
        if (convSeqAfter === convSeqBefore) {
          const nextUnread =
            typeof res?.unreadCount === 'number' ? res.unreadCount : 0;
          updateConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId ? { ...c, unreadCount: nextUnread } : c,
            ),
          );
        }
      } catch {
        // Keep UI responsive if transient network error occurs
      } finally {
        if (sessionEpochRef.current === epoch) {
          markingReadRef.current.delete(conversationId);
        }
      }
    },
    [token, updateConversations],
  );

  // Manage session-scoped refs & state across hydration, logout, account switch, and JWT refresh.
  // Never clear activeConversationId or bump sessionEpochRef on initial hydration or same-user token refresh
  // (child effects like MessengerWorkspace ?c= sync run before parent effects in the same commit).
  useEffect(() => {
    if (!mounted) return;

    const prevToken = prevTokenRef.current;
    const prevUserId = prevUserIdRef.current;
    const nextUserId = currentUserId;

    const isInitialHydration = prevToken === null;
    const isLogout = Boolean(prevToken) && !token;
    const isAccountSwitch =
      Boolean(prevUserId) && Boolean(nextUserId) && prevUserId !== nextUserId;

    prevTokenRef.current = token;
    if (nextUserId) {
      prevUserIdRef.current = nextUserId;
    } else if (!token) {
      prevUserIdRef.current = '';
    }

    if (isLogout || isAccountSwitch) {
      sessionEpochRef.current += 1;
      setSessionVersion((v) => v + 1);
      loadedConversationsRef.current.clear();
      inFlightMessagesRef.current.clear();
      markingReadRef.current.clear();
      globalSseMessageSeqRef.current = 0;
      convSseMessageSeqRef.current.clear();
      updateConversations(() => []);
      setConversationsLoading(false);
      setHasLoadedConversations(false);
      setTotalUnread(0);
      setIsConnected(false);
      setMessagesByConversation({});
      setLoadingMessagesByConversation({});
      setActiveConversationId(null);
      setDockOpen(false);
      setDockView('list');
      setForwardModalPost(null);
      setForwardModalHint(null);
      setForwardModalIsOwnPost(false);
      setDmLoadingPostRef(null);
    }

    if (!token) {
      return;
    }

    if (
      isInitialHydration ||
      !prevToken ||
      isAccountSwitch ||
      prevToken !== token
    ) {
      void refreshConversations();
    }
  }, [
    mounted,
    token,
    currentUserId,
    refreshConversations,
    setActiveConversationId,
    updateConversations,
  ]);

  // Single app-wide SSE connection to /api/chat/stream?token=...
  useEffect(() => {
    if (
      !token ||
      typeof window === 'undefined' ||
      typeof EventSource === 'undefined'
    ) {
      return;
    }

    let hasConnectedOnce = false;
    const es = new EventSource(getChatStreamUrl(token));

    const handleConnected = (event: MessageEvent<string>) => {
      setIsConnected(true);
      try {
        const data = JSON.parse(event.data) as IChatStreamConnectedEvent;
        if (typeof data?.totalUnread === 'number') {
          setTotalUnread(data.totalUnread);
        }
      } catch {
        // Ignore malformed connected frame
      }

      if (hasConnectedOnce) {
        refreshConversations();
      }
      hasConnectedOnce = true;
    };

    const handleChatEvent = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as IChatStreamEvent;
        if (!payload || !payload.kind) return;

        if (typeof payload.totalUnread === 'number') {
          setTotalUnread(payload.totalUnread);
        }

        if (payload.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [
              payload.conversation as IChatConversation,
            ]),
          );
        }

        switch (payload.kind) {
          case 'message_created': {
            const incomingMsg = payload.message;
            if (incomingMsg?.id && incomingMsg.conversationId) {
              globalSseMessageSeqRef.current += 1;
              convSseMessageSeqRef.current.set(
                incomingMsg.conversationId,
                (convSseMessageSeqRef.current.get(incomingMsg.conversationId) ||
                  0) + 1,
              );

              setMessagesByConversation((prev) => ({
                ...prev,
                [incomingMsg.conversationId]: mergeMessagesDeduped(
                  prev[incomingMsg.conversationId] || [],
                  [incomingMsg],
                ),
              }));

              if (!payload.conversation) {
                const exists = conversationsRef.current.some(
                  (c) => c.id === incomingMsg.conversationId,
                );
                if (!exists) {
                  void refreshConversations();
                } else {
                  const isOwn =
                    Boolean(currentUserIdRef.current) &&
                    incomingMsg.sender?.id === currentUserIdRef.current;
                  const preview =
                    incomingMsg.content?.trim() ||
                    (incomingMsg.sharedPost
                      ? tRef.current('chat.sharedPostPreview', {
                          title: incomingMsg.sharedPost.title,
                        })
                      : '');
                  updateConversations((prev) =>
                    sortConversations(
                      prev.map((c) =>
                        c.id === incomingMsg.conversationId
                          ? {
                              ...c,
                              lastMessagePreview:
                                preview || c.lastMessagePreview,
                              lastMessageSenderId: incomingMsg.sender?.id,
                              lastMessageAt: incomingMsg.createdAt,
                              updatedAt: incomingMsg.createdAt,
                              unreadCount: isOwn
                                ? c.unreadCount
                                : (c.unreadCount || 0) + 1,
                            }
                          : c,
                      ),
                    ),
                  );
                }
              }
            }
            break;
          }
          case 'conversation_created':
          case 'conversation_updated': {
            if (!payload.conversation) {
              void refreshConversations();
            }
            break;
          }
          case 'conversation_read': {
            const convId = payload.conversationId;
            if (!convId) break;
            if (
              !payload.readerUserId ||
              (Boolean(currentUserIdRef.current) &&
                payload.readerUserId === currentUserIdRef.current)
            ) {
              updateConversations((prev) =>
                prev.map((c) =>
                  c.id === convId ? { ...c, unreadCount: 0 } : c,
                ),
              );
            } else if (!currentUserIdRef.current) {
              void refreshConversations();
            }
            break;
          }
          default:
            break;
        }
      } catch {
        // Ignore malformed SSE frames
      }
    };

    const handleError = () => {
      setIsConnected(false);
    };

    es.addEventListener('connected', handleConnected as EventListener);
    es.addEventListener('chat', handleChatEvent as EventListener);
    es.onerror = handleError;

    return () => {
      es.removeEventListener('connected', handleConnected as EventListener);
      es.removeEventListener('chat', handleChatEvent as EventListener);
      es.close();
      setIsConnected(false);
    };
  }, [token, refreshConversations, updateConversations]);

  const sendMessage = useCallback(
    async (
      conversationId: string,
      content: string,
      sharedPostRef?: string,
    ): Promise<ISendChatMessageResponse | null> => {
      if (!token || !conversationId) return null;
      const trimmed = content.trim();
      if (!trimmed && !sharedPostRef) return null;

      const res = await sendChatMessageRequest(conversationId, {
        ...(trimmed ? { content: trimmed } : {}),
        ...(sharedPostRef ? { sharedPostRef } : {}),
      });

      if (res?.conversation) {
        updateConversations((prev) =>
          upsertConversations(prev, [res.conversation]),
        );
      }
      if (res?.message) {
        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: mergeMessagesDeduped(prev[conversationId] || [], [
            res.message,
          ]),
        }));
      }

      return res;
    },
    [token, updateConversations],
  );

  const openDirectChat = useCallback(
    async (
      recipientUserId: string,
      opts?: { openInDock?: boolean },
    ): Promise<IChatConversation | null> => {
      if (!token) {
        redirectToLogin();
        return null;
      }
      if (!recipientUserId) return null;

      const res = await createDirectChatRequest({ recipientUserId });
      const conv = res?.conversation;
      if (!conv?.id) return null;

      updateConversations((prev) => upsertConversations(prev, [conv]));
      setActiveConversationId(conv.id);
      void loadMessages(conv.id);
      if (conv.unreadCount > 0) {
        void markRead(conv.id);
      }

      if (opts?.openInDock !== false && !isOnMessengerPage()) {
        setDockView('thread');
        setDockOpen(true);
      }

      return conv;
    },
    [
      token,
      redirectToLogin,
      updateConversations,
      setActiveConversationId,
      loadMessages,
      markRead,
      isOnMessengerPage,
    ],
  );

  const createGroup = useCallback(
    async (
      title: string,
      memberIds: string[],
      opts?: { openInDock?: boolean; select?: boolean },
    ): Promise<IChatConversation | null> => {
      if (!token) {
        redirectToLogin();
        return null;
      }
      const trimmedTitle = title.trim();
      if (!trimmedTitle) return null;

      const res = await createChatGroupRequest({
        title: trimmedTitle,
        memberIds,
      });
      const conv = res?.conversation;
      if (!conv?.id) return null;

      updateConversations((prev) => upsertConversations(prev, [conv]));

      if (opts?.select !== false) {
        setActiveConversationId(conv.id);
        void loadMessages(conv.id);
        if (opts?.openInDock !== false && !isOnMessengerPage()) {
          setDockView('thread');
          setDockOpen(true);
        }
      }

      return conv;
    },
    [
      token,
      redirectToLogin,
      updateConversations,
      setActiveConversationId,
      loadMessages,
      isOnMessengerPage,
    ],
  );

  const addGroupMembers = useCallback(
    async (
      conversationId: string,
      memberIds: string[],
    ): Promise<IChatConversation | null> => {
      if (!token || !conversationId || !memberIds.length) return null;

      const res = await addChatGroupMembersRequest(conversationId, memberIds);
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) => upsertConversations(prev, [conv]));
      }
      return conv || null;
    },
    [token, updateConversations],
  );

  const openDock = useCallback(
    (conversationId?: string) => {
      if (!token) {
        redirectToLogin();
        return;
      }
      if (isOnMessengerPage()) {
        if (conversationId) {
          setActiveConversationId(conversationId);
          void loadMessages(conversationId);
          void markRead(conversationId);
        }
        return;
      }

      setDockOpen(true);
      if (conversationId) {
        setActiveConversationId(conversationId);
        setDockView('thread');
        void loadMessages(conversationId);
        void markRead(conversationId);
      } else {
        setDockView('list');
        void refreshConversations();
      }
    },
    [
      token,
      redirectToLogin,
      isOnMessengerPage,
      setActiveConversationId,
      loadMessages,
      markRead,
      refreshConversations,
    ],
  );

  const closeDock = useCallback(() => {
    setDockOpen(false);
  }, []);

  const openForwardModal = useCallback(
    (post: IChatPostShareTarget, opts?: IForwardModalOptions) => {
      if (!token) {
        redirectToLogin();
        return;
      }
      setForwardModalPost(post);
      setForwardModalIsOwnPost(Boolean(opts?.isOwnPost));
      setForwardModalHint(
        opts?.hint ||
          (opts?.isOwnPost ? tRef.current('chat.ownPostHint') : null),
      );
      void refreshConversations();
    },
    [token, redirectToLogin, refreshConversations],
  );

  const closeForwardModal = useCallback(() => {
    setForwardModalPost(null);
    setForwardModalHint(null);
    setForwardModalIsOwnPost(false);
  }, []);

  const mergeForwardResult = useCallback(
    (res: IForwardPostResponse) => {
      const returnedConversations = Array.isArray(res?.conversations)
        ? res.conversations
        : [];
      const returnedMessages = Array.isArray(res?.messages) ? res.messages : [];

      if (returnedConversations.length) {
        updateConversations((prev) =>
          upsertConversations(prev, returnedConversations),
        );
      }

      if (returnedMessages.length) {
        setMessagesByConversation((prev) => {
          const next = { ...prev };
          for (const msg of returnedMessages) {
            if (!msg?.id || !msg.conversationId) continue;
            next[msg.conversationId] = mergeMessagesDeduped(
              next[msg.conversationId] || [],
              [msg],
            );
          }
          return next;
        });
      }

      const firstConv = returnedConversations[0];
      if (firstConv?.id) {
        setActiveConversationId(firstConv.id);
        void loadMessages(firstConv.id);
        if (firstConv.unreadCount > 0) {
          void markRead(firstConv.id);
        }
        if (!isOnMessengerPage()) {
          setDockView('thread');
          setDockOpen(true);
        }
      }
    },
    [
      updateConversations,
      setActiveConversationId,
      loadMessages,
      markRead,
      isOnMessengerPage,
    ],
  );

  const forwardPost = useCallback(
    async (
      payload: IForwardPostPayload,
    ): Promise<IForwardPostResponse | null> => {
      if (!token) {
        redirectToLogin();
        return null;
      }

      const res = await forwardPostToChatRequest(payload);
      mergeForwardResult(res);
      return res;
    },
    [token, redirectToLogin, mergeForwardResult],
  );

  const dmPostAuthor = useCallback(
    async (
      post: IChatPostShareTarget,
    ): Promise<IForwardPostResponse | null> => {
      if (!token) {
        redirectToLogin();
        return null;
      }

      const postRef = getPostShareRef(post);
      if (!postRef) {
        showNotice(tRef.current('chat.postRefMissing'));
        return null;
      }

      const authorId = getPostAuthorId(post);
      if (authorId && currentUserId && authorId === currentUserId) {
        openForwardModal(post, { isOwnPost: true });
        return null;
      }

      setDmLoadingPostRef(postRef);
      try {
        const res = await forwardPostToChatRequest({
          postRef,
          dmAuthor: true,
        });
        mergeForwardResult(res);
        return res;
      } catch (error: unknown) {
        const errMessage = isApiError(error) ? error.message : '';
        const lower = errMessage.toLowerCase();
        if (
          lower.includes('chính mình') ||
          lower.includes('yourself') ||
          lower.includes('own post') ||
          lower.includes('tác giả')
        ) {
          openForwardModal(post, { isOwnPost: true });
        } else {
          showNotice(errMessage || tRef.current('chat.dmAuthorFailed'));
        }
        return null;
      } finally {
        setDmLoadingPostRef((prev) => (prev === postRef ? null : prev));
      }
    },
    [
      token,
      redirectToLogin,
      currentUserId,
      openForwardModal,
      mergeForwardResult,
      showNotice,
    ],
  );

  const activeConversation = useMemo(() => {
    if (!activeConversationId) return null;
    return (
      conversations.find((item) => item.id === activeConversationId) || null
    );
  }, [conversations, activeConversationId]);

  const value = useMemo<IChatContextValue>(
    () => ({
      mounted,
      isAuthenticated,
      currentUserId,
      currentUsername,
      conversations,
      conversationsLoading,
      hasLoadedConversations,
      sessionVersion,
      totalUnread,
      isConnected,
      messagesByConversation,
      loadingMessagesByConversation,
      activeConversationId,
      activeConversation,
      dockOpen,
      dockView,
      forwardModalPost,
      forwardModalHint,
      forwardModalIsOwnPost,
      dmLoadingPostRef,
      chatNotice,
      setActiveConversationId,
      setDockView,
      clearChatNotice,
      refreshConversations,
      loadMessages,
      sendMessage,
      markRead,
      openDirectChat,
      createGroup,
      addGroupMembers,
      openDock,
      closeDock,
      openForwardModal,
      closeForwardModal,
      forwardPost,
      dmPostAuthor,
    }),
    [
      mounted,
      isAuthenticated,
      currentUserId,
      currentUsername,
      conversations,
      conversationsLoading,
      hasLoadedConversations,
      sessionVersion,
      totalUnread,
      isConnected,
      messagesByConversation,
      loadingMessagesByConversation,
      activeConversationId,
      activeConversation,
      dockOpen,
      dockView,
      forwardModalPost,
      forwardModalHint,
      forwardModalIsOwnPost,
      dmLoadingPostRef,
      chatNotice,
      setActiveConversationId,
      clearChatNotice,
      refreshConversations,
      loadMessages,
      sendMessage,
      markRead,
      openDirectChat,
      createGroup,
      addGroupMembers,
      openDock,
      closeDock,
      openForwardModal,
      closeForwardModal,
      forwardPost,
      dmPostAuthor,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): IChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return ctx;
}
