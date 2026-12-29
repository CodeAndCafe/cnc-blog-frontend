'use client';

import type React from 'react';
import { useEffect, useMemo, useState } from 'react';

import {
  type ChatTranslateFn,
  getConversationDisplayTitle,
} from '@/components/chat/chatHelpers';

import type {
  ChatDockView,
  IChatActionsContextValue,
} from '@/providers/ChatProvider';
import { searchChatUsersRequest } from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type { IChatConversation, IChatUserDirectory } from '@/types/model/chat';

export type DockFilter = 'all' | 'group' | 'unread';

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
  const [userSearchResults, setUserSearchResults] = useState<
    IChatUserDirectory[]
  >([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [directStartError, setDirectStartError] = useState('');

  // Inline "+ Tao nhom" form
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupUserQuery, setGroupUserQuery] = useState('');
  const [groupCandidateUsers, setGroupCandidateUsers] = useState<
    IChatUserDirectory[]
  >([]);
  const [groupSelectedIds, setGroupSelectedIds] = useState<string[]>([]);
  const [loadingGroupUsers, setLoadingGroupUsers] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupError, setGroupError] = useState('');

  // Search directory users when searchQuery is non-empty in list view
  useEffect(() => {
    if (!dockOpen || dockView !== 'list' || !isAuthenticated) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setUserSearchResults([]);
      setSearchingUsers(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const res = await searchChatUsersRequest(trimmed, 15);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setUserSearchResults(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setUserSearchResults([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dockOpen, dockView, isAuthenticated, searchQuery, currentUserId]);

  // Search users for inline create-group form
  useEffect(() => {
    if (!dockOpen || !showCreateGroup || !isAuthenticated) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingGroupUsers(true);
      try {
        const res = await searchChatUsersRequest(groupUserQuery.trim(), 50);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setGroupCandidateUsers(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setGroupCandidateUsers([]);
      } finally {
        if (!cancelled) setLoadingGroupUsers(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    dockOpen,
    showCreateGroup,
    isAuthenticated,
    groupUserQuery,
    currentUserId,
  ]);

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
        setUserSearchResults([]);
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
