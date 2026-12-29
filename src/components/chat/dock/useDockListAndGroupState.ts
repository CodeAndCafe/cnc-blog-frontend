'use client';

import type React from 'react';
import { useMemo, useState } from 'react';

import type { ChatTranslateFn } from '@/components/chat/chatHelpers';
import {
  type ChatConversationFilter,
  filterChatConversations,
  useDebouncedChatUserSearch,
} from '@/components/chat/shared/useDebouncedChatUserSearch';

import type {
  ChatDockView,
  IChatActionsContextValue,
} from '@/providers/ChatProvider';
import { isApiError } from '@/utils/error';

import type { IChatConversation } from '@/types/model/chat';

export type DockFilter = ChatConversationFilter;

interface UseDockListAndGroupStateParams {
  dockOpen: boolean;
  dockView: ChatDockView;
  isAuthenticated: boolean;
  currentUserId: string;
  conversations: IChatConversation[];
  setActiveConversationId: IChatActionsContextValue['setActiveConversationId'];
  setDockView: IChatActionsContextValue['setDockView'];
  loadMessages: IChatActionsContextValue['loadMessages'];
  markRead: IChatActionsContextValue['markRead'];
  openDirectChat: IChatActionsContextValue['openDirectChat'];
  createGroup: IChatActionsContextValue['createGroup'];
  t: ChatTranslateFn;
}

export function useDockListAndGroupState({
  dockOpen,
  dockView,
  isAuthenticated,
  currentUserId,
  conversations,
  setActiveConversationId,
  setDockView,
  loadMessages,
  markRead,
  openDirectChat,
  createGroup,
  t,
}: UseDockListAndGroupStateParams) {
  const [filter, setFilter] = useState<DockFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [directStartError, setDirectStartError] = useState('');

  // Inline "+ Create Group" form
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupUserQuery, setGroupUserQuery] = useState('');
  const [groupSelectedIds, setGroupSelectedIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupError, setGroupError] = useState('');

  const {
    users: userSearchResults,
    loading: searchingUsers,
    clearUsers: clearUserSearchResults,
  } = useDebouncedChatUserSearch({
    enabled: dockOpen && dockView === 'list' && isAuthenticated,
    query: searchQuery,
    limit: 15,
    debounceMs: 240,
    allowEmptyQuery: false,
    excludeUserIds: currentUserId,
  });

  const {
    users: groupCandidateUsers,
    loading: loadingGroupUsers,
  } = useDebouncedChatUserSearch({
    enabled: dockOpen && showCreateGroup && isAuthenticated,
    query: groupUserQuery,
    limit: 50,
    debounceMs: 200,
    allowEmptyQuery: true,
    excludeUserIds: currentUserId,
  });

  const filteredConversations = useMemo(
    () => filterChatConversations(conversations, filter, searchQuery, t),
    [conversations, filter, searchQuery, t],
  );

  const handleOpenConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setDockView('thread');
    setDirectStartError('');
    void loadMessages(conversationId);
    void markRead(conversationId);
  };

  const handleStartDirectFromSearch = async (userId: string) => {
    setDirectStartError('');
    try {
      const conv = await openDirectChat(userId, { openInDock: true });
      if (conv?.id) {
        setSearchQuery('');
        clearUserSearchResults();
      }
    } catch (error: unknown) {
      setDirectStartError(
        isApiError(error) && error.message.trim()
          ? error.message
          : t('chat.loadConvError'),
      );
    }
  };

  const toggleGroupUser = (userId: string) => {
    setGroupSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim() || groupSelectedIds.length === 0 || creatingGroup) {
      return;
    }

    setCreatingGroup(true);
    setGroupError('');
    try {
      const created = await createGroup(groupTitle.trim(), groupSelectedIds, {
        openInDock: true,
        select: true,
      });
      if (created?.id) {
        setGroupTitle('');
        setGroupUserQuery('');
        setGroupSelectedIds([]);
        setShowCreateGroup(false);
      }
    } catch (error: unknown) {
      setGroupError(
        isApiError(error) ? error.message : t('chat.createGroupError'),
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  return {
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    userSearchResults,
    searchingUsers,
    directStartError,
    setDirectStartError,
    showCreateGroup,
    setShowCreateGroup,
    groupTitle,
    setGroupTitle,
    groupUserQuery,
    setGroupUserQuery,
    groupCandidateUsers,
    groupSelectedIds,
    loadingGroupUsers,
    creatingGroup,
    groupError,
    filteredConversations,
    handleOpenConversation,
    handleStartDirectFromSearch,
    toggleGroupUser,
    handleCreateGroupSubmit,
  };
}
