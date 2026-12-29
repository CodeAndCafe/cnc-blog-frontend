import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { useCallback } from 'react';

import {
  getPostAuthorId,
  getPostShareRef,
  mergeMessagesDeduped,
  upsertConversations,
} from '@/components/chat/chatCoreHelpers';

import {
  addChatGroupMembersRequest,
  createChatGroupRequest,
  createDirectChatRequest,
  forwardPostToChatRequest,
  GROUP_NICKNAME_MAX_LENGTH,
  removeGroupAvatarRequest,
  updateGroupMemberNicknameRequest,
  uploadGroupAvatarRequest,
} from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type {
  ChatDockView,
  ChatTranslateFn,
  ILoadMessagesResult,
} from './types';

import type {
  IChatConversation,
  IChatMessage,
  IChatPostShareTarget,
  IForwardModalOptions,
  IForwardPostPayload,
  IForwardPostResponse,
} from '@/types/model/chat';

interface UseChatConversationActionsParams {
  tRef: MutableRefObject<ChatTranslateFn>;
  tokenRef: MutableRefObject<string>;
  sessionEpochRef: MutableRefObject<number>;
  currentUserIdRef: MutableRefObject<string>;
  conversationsRef: MutableRefObject<IChatConversation[]>;
  conversationsErrorRef: MutableRefObject<string | null>;
  setMessagesByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessage[]>>
  >;
  setDockOpen: Dispatch<SetStateAction<boolean>>;
  setDockView: Dispatch<SetStateAction<ChatDockView>>;
  setForwardModalPost: Dispatch<SetStateAction<IChatPostShareTarget | null>>;
  setForwardModalHint: Dispatch<SetStateAction<string | null>>;
  setDmLoadingPostRef: Dispatch<SetStateAction<string | null>>;
  setActiveConversationId: (conversationId: string | null) => void;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
  seedPresenceFromConversations: (list: IChatConversation[]) => void;
  syncLoadedMessagesNicknames: (
    updatedConversations: IChatConversation[],
  ) => void;
  refreshConversations: () => Promise<void>;
  loadMessages: (
    conversationId: string,
    opts?: { force?: boolean },
  ) => Promise<ILoadMessagesResult>;
  markRead: (conversationId: string) => Promise<void>;
  isOnMessengerPage: () => boolean;
  redirectToLogin: () => void;
  showNotice: (message: string) => void;
}

export function useChatConversationActions({
  tRef,
  tokenRef,
  sessionEpochRef,
  currentUserIdRef,
  conversationsRef,
  conversationsErrorRef,
  setMessagesByConversation,
  setDockOpen,
  setDockView,
  setForwardModalPost,
  setForwardModalHint,
  setDmLoadingPostRef,
  setActiveConversationId,
  updateConversations,
  seedPresenceFromConversations,
  syncLoadedMessagesNicknames,
  refreshConversations,
  loadMessages,
  markRead,
  isOnMessengerPage,
  redirectToLogin,
  showNotice,
}: UseChatConversationActionsParams) {
  const openDirectChat = useCallback(
    async (
      recipientUserId: string,
      opts?: { openInDock?: boolean },
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current) {
        redirectToLogin();
        return null;
      }
      if (!recipientUserId) return null;

      const res = await createDirectChatRequest({ recipientUserId });
      const conv = res?.conversation;
      if (!conv?.id) return null;

      updateConversations((prev) => upsertConversations(prev, [conv]));
      seedPresenceFromConversations([conv]);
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
      isOnMessengerPage,
      loadMessages,
      markRead,
      redirectToLogin,
      seedPresenceFromConversations,
      setActiveConversationId,
      setDockOpen,
      setDockView,
      tokenRef,
      updateConversations,
    ],
  );

  const createGroup = useCallback(
    async (
      title: string,
      memberIds: string[],
      opts?: { openInDock?: boolean; select?: boolean },
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current) {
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
      seedPresenceFromConversations([conv]);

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
      isOnMessengerPage,
      loadMessages,
      redirectToLogin,
      seedPresenceFromConversations,
      setActiveConversationId,
      setDockOpen,
      setDockView,
      tokenRef,
      updateConversations,
    ],
  );

  const addGroupMembers = useCallback(
    async (
      conversationId: string,
      memberIds: string[],
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId || !memberIds.length) {
        return null;
      }

      const res = await addChatGroupMembersRequest(conversationId, memberIds);
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) => upsertConversations(prev, [conv]));
        syncLoadedMessagesNicknames([conv]);
        seedPresenceFromConversations([conv]);
      }
      return conv || null;
    },
    [
      seedPresenceFromConversations,
      syncLoadedMessagesNicknames,
      tokenRef,
      updateConversations,
    ],
  );

  const uploadGroupAvatar = useCallback(
    async (
      conversationId: string,
      file: File,
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId || !file) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      const res = await uploadGroupAvatarRequest(conversationId, file);
      if (sessionEpochRef.current !== epoch) {
        return null;
      }
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) => upsertConversations(prev, [conv]));
      }
      return conv || null;
    },
    [sessionEpochRef, tokenRef, updateConversations],
  );

  const removeGroupAvatar = useCallback(
    async (conversationId: string): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      const res = await removeGroupAvatarRequest(conversationId);
      if (sessionEpochRef.current !== epoch) {
        return null;
      }
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) =>
          upsertConversations(prev, [
            { ...conv, avatarUrl: conv.avatarUrl ?? null },
          ]),
        );
      }
      return conv || null;
    },
    [sessionEpochRef, tokenRef, updateConversations],
  );

  const updateMemberNickname = useCallback(
    async (
      conversationId: string,
      memberId: string,
      nickname: string | null,
    ): Promise<IChatConversation | null> => {
      if (!tokenRef.current || !conversationId || !memberId) {
        return null;
      }

      const trimmed = typeof nickname === 'string' ? nickname.trim() : '';
      const normalized =
        trimmed.length > 0 ? trimmed.slice(0, GROUP_NICKNAME_MAX_LENGTH) : null;

      const epoch = sessionEpochRef.current;
      const res = await updateGroupMemberNicknameRequest(
        conversationId,
        memberId,
        normalized,
      );
      if (sessionEpochRef.current !== epoch) {
        return null;
      }
      const conv = res?.conversation;
      if (conv?.id) {
        updateConversations((prev) => upsertConversations(prev, [conv]));
        syncLoadedMessagesNicknames([conv]);
        seedPresenceFromConversations([conv]);
      }
      return conv || null;
    },
    [
      seedPresenceFromConversations,
      sessionEpochRef,
      syncLoadedMessagesNicknames,
      tokenRef,
      updateConversations,
    ],
  );

  const openDock = useCallback(
    (conversationId?: string) => {
      if (!tokenRef.current) {
        redirectToLogin();
        return;
      }
      if (isOnMessengerPage()) {
        if (conversationsErrorRef.current) {
          void refreshConversations();
        }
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
        if (
          conversationsErrorRef.current ||
          conversationsRef.current.length === 0
        ) {
          void refreshConversations();
        }
        void loadMessages(conversationId);
        void markRead(conversationId);
      } else {
        setDockView('list');
        void refreshConversations();
      }
    },
    [
      conversationsErrorRef,
      conversationsRef,
      isOnMessengerPage,
      loadMessages,
      markRead,
      redirectToLogin,
      refreshConversations,
      setActiveConversationId,
      setDockOpen,
      setDockView,
      tokenRef,
    ],
  );

  const closeDock = useCallback(() => {
    setDockOpen(false);
  }, [setDockOpen]);

  const openForwardModal = useCallback(
    (post: IChatPostShareTarget, opts?: IForwardModalOptions) => {
      if (!tokenRef.current) {
        redirectToLogin();
        return;
      }
      setForwardModalPost(post);
      setForwardModalHint(
        opts?.hint ||
          (opts?.isOwnPost ? tRef.current('chat.ownPostHint') : null),
      );
      void refreshConversations();
    },
    [
      redirectToLogin,
      refreshConversations,
      setForwardModalHint,
      setForwardModalPost,
      tRef,
      tokenRef,
    ],
  );

  const closeForwardModal = useCallback(() => {
    setForwardModalPost(null);
    setForwardModalHint(null);
  }, [setForwardModalHint, setForwardModalPost]);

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
      isOnMessengerPage,
      loadMessages,
      markRead,
      setActiveConversationId,
      setDockOpen,
      setDockView,
      setMessagesByConversation,
      updateConversations,
    ],
  );

  const forwardPost = useCallback(
    async (
      payload: IForwardPostPayload,
    ): Promise<IForwardPostResponse | null> => {
      if (!tokenRef.current) {
        redirectToLogin();
        return null;
      }

      const res = await forwardPostToChatRequest(payload);
      mergeForwardResult(res);
      return res;
    },
    [mergeForwardResult, redirectToLogin, tokenRef],
  );

  const dmPostAuthor = useCallback(
    async (
      post: IChatPostShareTarget,
    ): Promise<IForwardPostResponse | null> => {
      if (!tokenRef.current) {
        redirectToLogin();
        return null;
      }

      const postRef = getPostShareRef(post);
      if (!postRef) {
        showNotice(tRef.current('chat.postRefMissing'));
        return null;
      }

      const authorId = getPostAuthorId(post);
      if (
        authorId &&
        currentUserIdRef.current &&
        authorId === currentUserIdRef.current
      ) {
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
      currentUserIdRef,
      mergeForwardResult,
      openForwardModal,
      redirectToLogin,
      setDmLoadingPostRef,
      showNotice,
      tRef,
      tokenRef,
    ],
  );

  return {
    openDirectChat,
    createGroup,
    addGroupMembers,
    uploadGroupAvatar,
    removeGroupAvatar,
    updateMemberNickname,
    openDock,
    closeDock,
    openForwardModal,
    closeForwardModal,
    forwardPost,
    dmPostAuthor,
  };
}
