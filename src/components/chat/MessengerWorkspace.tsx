'use client';

import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  Loader2,
  LogIn,
  MessageCircle,
  PanelRight,
  Paperclip,
  Plus,
  Search,
  SendHorizontal,
  Smile,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';
import {
  formatUnreadBadge,
  getConversationDisplayTitle,
  getConversationSubtitle,
} from '@/components/chat/chatHelpers';
import SharedPostCard from '@/components/chat/SharedPostCard';
import { Skeleton } from '@/components/ui/skeleton';

import { useChat } from '@/providers/ChatProvider';
import { searchChatUsersRequest } from '@/requests/chat';
import { isApiError } from '@/utils/error';
import { formatFullTimestampVi, formatRelativeTimeVi } from '@/utils/realtimeUi';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type { IChatUserDirectory, ISharedPostPreview } from '@/types/model/chat';

type MessengerFilter = 'all' | 'unread' | 'group';

export default function MessengerWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryConversationId = searchParams?.get('c') || '';

  const {
    mounted,
    isAuthenticated,
    currentUserId,
    conversations,
    conversationsLoading,
    totalUnread,
    isConnected,
    messagesByConversation,
    loadingMessagesByConversation,
    activeConversationId,
    activeConversation,
    setActiveConversationId,
    loadMessages,
    sendMessage,
    markRead,
    openDirectChat,
    createGroup,
    addGroupMembers,
  } = useChat();

  const [filter, setFilter] = useState<MessengerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState<IChatUserDirectory[]>(
    [],
  );
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [showInfoPane, setShowInfoPane] = useState(true);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  // "+ Tạo nhóm" modal/panel state
  const [showCreateGroupPanel, setShowCreateGroupPanel] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupUserQuery, setNewGroupUserQuery] = useState('');
  const [newGroupCandidates, setNewGroupCandidates] = useState<
    IChatUserDirectory[]
  >([]);
  const [newGroupSelectedIds, setNewGroupSelectedIds] = useState<string[]>([]);
  const [loadingNewGroupUsers, setLoadingNewGroupUsers] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [createGroupError, setCreateGroupError] = useState('');

  // "+ Thêm thành viên" group picker state
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [addMemberQuery, setAddMemberQuery] = useState('');
  const [addMemberCandidates, setAddMemberCandidates] = useState<
    IChatUserDirectory[]
  >([]);
  const [addMemberSelectedIds, setAddMemberSelectedIds] = useState<string[]>(
    [],
  );
  const [loadingAddMembers, setLoadingAddMembers] = useState(false);
  const [addingMembers, setAddingMembers] = useState(false);
  const [addMembersError, setAddMembersError] = useState('');

  // Composer state
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Sync ?c=<conversationId> into activeConversationId
  useEffect(() => {
    if (!isAuthenticated || !queryConversationId) return;
    setActiveConversationId(queryConversationId);
    setMobileShowThread(true);
    void loadMessages(queryConversationId);
  }, [
    isAuthenticated,
    queryConversationId,
    setActiveConversationId,
    loadMessages,
  ]);

  // If authenticated and no active conversation yet, select first conversation on desktop
  useEffect(() => {
    if (
      !isAuthenticated ||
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
    isAuthenticated,
    queryConversationId,
    activeConversationId,
    conversations,
    setActiveConversationId,
    loadMessages,
  ]);

  // Reset add-members picker when switching conversations
  useEffect(() => {
    setShowAddMembers(false);
    setAddMemberQuery('');
    setAddMemberSelectedIds([]);
    setAddMembersError('');
    setSendError('');
  }, [activeConversationId]);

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

  // Auto-mark-read active conversation
  useEffect(() => {
    if (
      isAuthenticated &&
      activeConversationId &&
      activeConversation &&
      activeConversation.unreadCount > 0
    ) {
      void markRead(activeConversationId);
    }
  }, [
    isAuthenticated,
    activeConversationId,
    activeConversation,
    activeMessages.length,
    markRead,
  ]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (activeConversationId) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConversationId, activeMessages.length]);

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

  // Search users for "+ Tạo nhóm"
  useEffect(() => {
    if (!isAuthenticated || !showCreateGroupPanel) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingNewGroupUsers(true);
      try {
        const res = await searchChatUsersRequest(newGroupUserQuery.trim(), 20);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setNewGroupCandidates(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setNewGroupCandidates([]);
      } finally {
        if (!cancelled) setLoadingNewGroupUsers(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isAuthenticated, showCreateGroupPanel, newGroupUserQuery, currentUserId]);

  // Search users for "+ Thêm thành viên"
  const existingMemberIds = useMemo(() => {
    const ids = new Set<string>();
    if (currentUserId) ids.add(currentUserId);
    for (const member of activeConversation?.members || []) {
      if (member.id) ids.add(member.id);
    }
    return ids;
  }, [activeConversation?.members, currentUserId]);

  useEffect(() => {
    if (!isAuthenticated || !showAddMembers || !activeConversation) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingAddMembers(true);
      try {
        const res = await searchChatUsersRequest(addMemberQuery.trim(), 20);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setAddMemberCandidates(
            users.filter((u) => !existingMemberIds.has(u.id)),
          );
        }
      } catch {
        if (!cancelled) setAddMemberCandidates([]);
      } finally {
        if (!cancelled) setLoadingAddMembers(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isAuthenticated,
    showAddMembers,
    activeConversation,
    addMemberQuery,
    existingMemberIds,
  ]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (filter === 'group' && conv.kind !== 'group') return false;
      if (filter === 'unread' && (conv.unreadCount || 0) <= 0) return false;
      if (!q) return true;
      const title = getConversationDisplayTitle(conv).toLowerCase();
      const username = (conv.peerUser?.username || '').toLowerCase();
      const preview = (conv.lastMessagePreview || '').toLowerCase();
      const memberMatch = (conv.members || []).some(
        (m) =>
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
  }, [conversations, filter, searchQuery]);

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

  const handleSelectConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setMobileShowThread(true);
    void loadMessages(conversationId);
    void markRead(conversationId);
    router.replace(`/messenger?c=${encodeURIComponent(conversationId)}`, {
      scroll: false,
    });
  };

  const handleStartDirect = async (userId: string) => {
    try {
      const conv = await openDirectChat(userId, { openInDock: false });
      if (conv?.id) {
        setSearchQuery('');
        setDirectoryUsers([]);
        setMobileShowThread(true);
        router.replace(`/messenger?c=${encodeURIComponent(conv.id)}`, {
          scroll: false,
        });
      }
    } catch {
      // Fail quietly
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newGroupTitle.trim() ||
      newGroupSelectedIds.length === 0 ||
      creatingGroup
    ) {
      return;
    }

    setCreatingGroup(true);
    setCreateGroupError('');
    try {
      const created = await createGroup(
        newGroupTitle.trim(),
        newGroupSelectedIds,
        { openInDock: false, select: true },
      );
      if (created?.id) {
        setShowCreateGroupPanel(false);
        setNewGroupTitle('');
        setNewGroupUserQuery('');
        setNewGroupSelectedIds([]);
        setMobileShowThread(true);
        router.replace(`/messenger?c=${encodeURIComponent(created.id)}`, {
          scroll: false,
        });
      }
    } catch (error: unknown) {
      setCreateGroupError(
        isApiError(error)
          ? error.message
          : 'Không thể tạo nhóm. Vui lòng thử lại.',
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleAddMembersSubmit = async () => {
    if (
      !activeConversationId ||
      addMemberSelectedIds.length === 0 ||
      addingMembers
    ) {
      return;
    }

    setAddingMembers(true);
    setAddMembersError('');
    try {
      await addGroupMembers(activeConversationId, addMemberSelectedIds);
      setAddMemberSelectedIds([]);
      setAddMemberQuery('');
      setShowAddMembers(false);
    } catch (error: unknown) {
      setAddMembersError(
        isApiError(error)
          ? error.message
          : 'Không thể thêm thành viên. Vui lòng thử lại.',
      );
    } finally {
      setAddingMembers(false);
    }
  };

  const handleSendMessage = async () => {
    if (!activeConversationId || sending) return;
    const content = draft.trim();
    if (!content) return;

    setSending(true);
    setSendError('');
    setDraft('');
    try {
      await sendMessage(activeConversationId, content);
    } catch (error: unknown) {
      setDraft(content);
      setSendError(
        isApiError(error) ? error.message : 'Gửi tin nhắn thất bại.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleComposerKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  if (!mounted) {
    return (
      <div className="flex h-[calc(100vh-73px)] items-center justify-center bg-[var(--color-11)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--color-02)]" />
      </div>
    );
  }

  // Clean auth gate when logged out
  if (!isAuthenticated) {
    return (
      <main className="flex h-[calc(100vh-73px)] items-center justify-center bg-[var(--color-11)] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-color-01)]/20 bg-[var(--color-11)] p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-02)]/15 text-[var(--color-02)]">
            <MessageCircle className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-[var(--color-01)]">
            Đăng nhập để mở Messenger
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-05)]">
            Nhắn tin 1-1 với tác giả bài viết, lập nhóm thảo luận và chia sẻ bài
            viết thời gian thực trên CNC Blog.
          </p>
          <button
            type="button"
            onClick={() => router.push('/login')}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-02)] px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <LogIn className="h-4 w-4" />
            <span>Đăng nhập ngay</span>
          </button>
        </div>
      </main>
    );
  }

  const peerUsername = activeConversation?.peerUser?.username || '';

  return (
    <main className="flex h-[calc(100vh-73px)] w-full overflow-hidden bg-[var(--color-11)] text-[var(--color-01)]">
      {/* LEFT PANE: Conversations & Search */}
      <aside
        className={`flex h-full w-full shrink-0 flex-col border-r border-[var(--border-color-01)]/15 bg-[var(--color-11)] md:w-[320px] lg:w-[350px] ${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Left Header */}
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--color-01)]">
              Messenger
            </h1>
            {isConnected && (
              <span
                title="Đang nhận tin nhắn trực tiếp"
                className="h-2.5 w-2.5 rounded-full bg-emerald-500"
              />
            )}
            {totalUnread > 0 && (
              <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold leading-none text-white">
                {formatUnreadBadge(totalUnread)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCreateGroupPanel((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              showCreateGroupPanel
                ? 'bg-[var(--color-02)] text-white'
                : 'border border-[var(--color-02)]/30 bg-[var(--color-02)]/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-white'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo nhóm</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="px-4 py-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-05)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm cuộc trò chuyện, người dùng..."
              className="w-full rounded-full border border-[var(--border-color-01)]/20 bg-[var(--border-color-01)]/[0.06] py-2 pl-9 pr-3 text-sm text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)]"
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 border-b border-[var(--border-color-01)]/15 px-4 pb-3">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'unread', label: 'Chưa đọc' },
              { id: 'group', label: 'Nhóm' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                filter === tab.id
                  ? 'bg-[var(--color-02)]/15 text-[var(--color-02)]'
                  : 'text-[var(--color-05)] hover:bg-[var(--border-color-01)]/10 hover:text-[var(--color-01)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Create Group Panel */}
        {showCreateGroupPanel && (
          <form
            onSubmit={handleCreateGroup}
            className="space-y-2.5 border-b border-[var(--border-color-01)]/15 bg-[var(--color-02)]/[0.05] px-4 py-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--color-01)]">
                Tạo nhóm chat mới
              </span>
              <button
                type="button"
                onClick={() => setShowCreateGroupPanel(false)}
                aria-label="Đóng biểu mẫu tạo nhóm"
                className="rounded-full p-1 text-[var(--color-05)] hover:text-[var(--color-01)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <input
              type="text"
              value={newGroupTitle}
              onChange={(e) => setNewGroupTitle(e.target.value)}
              placeholder="Tên nhóm chat..."
              maxLength={80}
              className="w-full rounded-xl border border-[var(--border-color-01)]/25 bg-[var(--color-11)] px-3 py-1.5 text-xs text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)]"
            />

            <input
              type="text"
              value={newGroupUserQuery}
              onChange={(e) => setNewGroupUserQuery(e.target.value)}
              placeholder="Tìm thành viên theo tên hoặc @username..."
              className="w-full rounded-xl border border-[var(--border-color-01)]/25 bg-[var(--color-11)] px-3 py-1.5 text-xs text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)]"
            />

            <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
              {loadingNewGroupUsers ? (
                <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  <span>Đang tải...</span>
                </div>
              ) : newGroupCandidates.length === 0 ? (
                <p className="py-2 text-center text-xs text-[var(--color-05)]">
                  Không tìm thấy thành viên phù hợp
                </p>
              ) : (
                newGroupCandidates.map((user) => {
                  const checked = newGroupSelectedIds.includes(user.id);
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() =>
                        setNewGroupSelectedIds((prev) =>
                          prev.includes(user.id)
                            ? prev.filter((id) => id !== user.id)
                            : [...prev, user.id],
                        )
                      }
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${
                        checked
                          ? 'bg-[var(--color-02)]/15'
                          : 'hover:bg-[var(--border-color-01)]/10'
                      }`}
                    >
                      <ChatUserAvatar user={user} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[var(--color-01)]">
                          {user.fullName || user.username}
                        </p>
                        <p className="truncate text-[10px] text-[var(--color-05)]">
                          @{user.username}
                        </p>
                      </div>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-[var(--color-02)] bg-[var(--color-02)] text-white'
                            : 'border-[var(--border-color-01)]/40'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {createGroupError && (
              <p className="text-xs text-rose-500">{createGroupError}</p>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[var(--color-05)]">
                Đã chọn {newGroupSelectedIds.length} thành viên
              </span>
              <button
                type="submit"
                disabled={
                  creatingGroup ||
                  !newGroupTitle.trim() ||
                  newGroupSelectedIds.length === 0
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {creatingGroup && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Tạo nhóm</span>
              </button>
            </div>
          </form>
        )}

        {/* Scrollable Conversation & User List */}
        <div className="flex-1 overflow-y-auto p-2">
          {searchQuery.trim().length > 0 && (
            <div className="mb-2.5 border-b border-[var(--border-color-01)]/15 pb-2.5">
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                Mọi người trên CNC Blog
              </p>
              {searchingUsers ? (
                <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  <span>Đang tìm kiếm...</span>
                </div>
              ) : directoryUsers.length === 0 ? (
                <p className="px-2 py-1.5 text-xs text-[var(--color-05)]">
                  Không tìm thấy thành viên phù hợp
                </p>
              ) : (
                <div className="space-y-0.5">
                  {directoryUsers.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => handleStartDirect(user.id)}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--border-color-01)]/10"
                    >
                      <ChatUserAvatar user={user} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--color-01)]">
                          {user.fullName || user.username}
                        </p>
                        <p className="truncate text-xs text-[var(--color-05)]">
                          @{user.username}
                        </p>
                      </div>
                      <span className="rounded-full bg-[var(--color-02)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-02)]">
                        Nhắn tin
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {conversationsLoading && conversations.length === 0 ? (
            <div className="space-y-3 p-2">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/5" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <MessageCircle className="mx-auto mb-2.5 h-9 w-9 text-[var(--color-05)]/40" />
              <p className="text-sm font-semibold text-[var(--color-01)]">
                {filter === 'unread'
                  ? 'Không có cuộc trò chuyện chưa đọc'
                  : filter === 'group'
                    ? 'Chưa có nhóm chat nào'
                    : 'Chưa có cuộc trò chuyện nào'}
              </p>
              <p className="mt-1 text-xs text-[var(--color-05)]">
                Tìm kiếm thành viên hoặc tạo nhóm chat mới để bắt đầu.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredConversations.map((conv) => {
                const isSelected = conv.id === activeConversationId;
                const hasUnread = (conv.unreadCount || 0) > 0;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--color-02)]/15 ring-1 ring-[var(--color-02)]/30'
                        : hasUnread
                          ? 'bg-[var(--color-02)]/[0.06] hover:bg-[var(--border-color-01)]/[0.08]'
                          : 'hover:bg-[var(--border-color-01)]/[0.08]'
                    }`}
                  >
                    <ChatConversationAvatar conversation={conv} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${
                            hasUnread
                              ? 'font-bold text-[var(--color-01)]'
                              : 'font-semibold text-[var(--color-01)]'
                          }`}
                        >
                          {getConversationDisplayTitle(conv)}
                        </p>
                        {conv.lastMessageAt && (
                          <time
                            dateTime={conv.lastMessageAt}
                            title={formatFullTimestampVi(conv.lastMessageAt)}
                            className={`shrink-0 text-[11px] ${
                              hasUnread
                                ? 'font-semibold text-[var(--color-02)]'
                                : 'text-[var(--color-05)]'
                            }`}
                          >
                            {formatRelativeTimeVi(conv.lastMessageAt, nowMs)}
                          </time>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            hasUnread
                              ? 'font-medium text-[var(--color-01)]'
                              : 'text-[var(--color-05)]'
                          }`}
                        >
                          {conv.lastMessagePreview || 'Bắt đầu cuộc trò chuyện'}
                        </p>
                        {hasUnread && (
                          <span className="inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] px-1.5 text-[10px] font-bold leading-none text-white">
                            {formatUnreadBadge(conv.unreadCount)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* CENTER PANE: Active Thread */}
      <section
        className={`flex min-w-0 flex-1 flex-col bg-[var(--color-11)] ${
          mobileShowThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConversation ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-02)]/15 text-[var(--color-02)]">
              <MessageCircle className="h-8 w-8" />
            </div>
            <h2 className="text-lg font-bold text-[var(--color-01)]">
              Chào mừng đến với CNC Messenger
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-[var(--color-05)]">
              Chọn một cuộc trò chuyện ở cột bên trái, tìm kiếm thành viên hoặc
              tạo nhóm mới để thảo luận bài viết.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <header className="flex items-center justify-between gap-3 border-b border-[var(--border-color-01)]/15 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  aria-label="Quay lại danh sách"
                  className="rounded-full p-1.5 text-[var(--color-05)] hover:bg-[var(--border-color-01)]/10 md:hidden"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <ChatConversationAvatar
                  conversation={activeConversation}
                  size="md"
                  showOnlineDot={
                    activeConversation.kind === 'direct' && isConnected
                  }
                />

                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold leading-tight text-[var(--color-01)]">
                    {getConversationDisplayTitle(activeConversation)}
                  </h2>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-05)]">
                    {activeConversation.kind === 'direct' && peerUsername ? (
                      <Link
                        href={`/${encodeURIComponent(peerUsername)}`}
                        className="inline-flex items-center gap-1 font-medium text-[var(--color-02)] hover:underline"
                      >
                        <span>@{peerUsername}</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : (
                      <span>{getConversationSubtitle(activeConversation)}</span>
                    )}

                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-color-01)]/20 px-2 py-0.5 text-[10px] font-semibold">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isConnected ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      <span
                        className={
                          isConnected
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[var(--color-05)]'
                        }
                      >
                        {isConnected ? 'Trực tiếp' : 'Đang kết nối'}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowInfoPane((prev) => !prev)}
                title={
                  showInfoPane ? 'Ẩn thông tin hội thoại' : 'Hiện thông tin hội thoại'
                }
                aria-label="Chuyển đổi bảng thông tin"
                className={`hidden h-9 w-9 items-center justify-center rounded-full border transition-colors lg:inline-flex ${
                  showInfoPane
                    ? 'border-[var(--color-02)] bg-[var(--color-02)]/15 text-[var(--color-02)]'
                    : 'border-[var(--border-color-01)]/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                }`}
              >
                <PanelRight className="h-4 w-4" />
              </button>
            </header>

            {/* Messages Scroll Area */}
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {isLoadingActiveMessages ? (
                <div className="space-y-4 py-6">
                  <Skeleton className="h-12 w-3/5 rounded-2xl" />
                  <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
                  <Skeleton className="h-16 w-2/3 rounded-2xl" />
                </div>
              ) : activeMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ChatConversationAvatar
                    conversation={activeConversation}
                    size="lg"
                  />
                  <p className="mt-3 text-base font-bold text-[var(--color-01)]">
                    {getConversationDisplayTitle(activeConversation)}
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[var(--color-05)]">
                    Bắt đầu cuộc trò chuyện bằng một tin nhắn hoặc chia sẻ bài
                    viết từ trang blog.
                  </p>
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isOwn =
                    Boolean(currentUserId) && msg.sender?.id === currentUserId;
                  const senderName =
                    msg.sender?.fullName ||
                    msg.sender?.username ||
                    'Thành viên';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col gap-1 ${
                        isOwn ? 'items-end' : 'items-start'
                      }`}
                    >
                      {!isOwn && activeConversation.kind === 'group' && (
                        <span className="pl-[46px] text-[11px] font-medium text-[var(--color-05)]">
                          {senderName}
                        </span>
                      )}

                      <div
                        className={`flex w-full items-start gap-2.5 ${
                          isOwn ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {!isOwn && (
                          <ChatUserAvatar
                            user={msg.sender}
                            size="sm"
                            className="mt-1"
                          />
                        )}

                        <div
                          className={`flex max-w-[75%] flex-col gap-1 ${
                            isOwn ? 'items-end' : 'items-start'
                          }`}
                        >
                          {msg.content && (
                            <div
                              className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                                isOwn
                                  ? 'rounded-tr-md bg-[var(--color-02)] text-white'
                                  : 'rounded-tl-md bg-[var(--border-color-01)]/12 text-[var(--color-01)]'
                              }`}
                            >
                              {msg.content}
                            </div>
                          )}

                          {msg.sharedPost && (
                            <SharedPostCard
                              post={msg.sharedPost}
                              isOwnMessage={isOwn}
                            />
                          )}

                          <time
                            dateTime={msg.createdAt}
                            title={formatFullTimestampVi(msg.createdAt)}
                            className="px-1 text-[11px] text-[var(--color-05)]"
                          >
                            {formatRelativeTimeVi(msg.createdAt, nowMs)}
                          </time>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {sendError && (
              <div className="px-5 pb-1 text-xs text-rose-500">{sendError}</div>
            )}

            {/* Composer */}
            <div className="flex items-end gap-2 border-t border-[var(--border-color-01)]/15 bg-[var(--color-11)] px-4 py-3">
              <button
                type="button"
                disabled
                title="Emoji và gửi tệp sẽ triển khai sau"
                aria-label="Gửi tệp (sẽ triển khai sau)"
                className="inline-flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-full text-[var(--color-05)]/50 opacity-60"
              >
                <Paperclip className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                disabled
                title="Emoji và gửi tệp sẽ triển khai sau"
                aria-label="Emoji (sẽ triển khai sau)"
                className="inline-flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-full text-[var(--color-05)]/50 opacity-60"
              >
                <Smile className="h-[18px] w-[18px]" />
              </button>

              <textarea
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter để xuống dòng)"
                className="max-h-32 min-h-[40px] flex-1 resize-none rounded-2xl border border-[var(--border-color-01)]/20 bg-[var(--border-color-01)]/[0.06] px-4 py-2.5 text-sm text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)]"
              />

              <button
                type="button"
                disabled={sending || !draft.trim()}
                onClick={() => void handleSendMessage()}
                aria-label="Gửi tin nhắn"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <SendHorizontal className="h-4 w-4" />
                )}
              </button>
            </div>
          </>
        )}
      </section>

      {/* RIGHT PANE: Conversation Info, Group Members, Shared Posts */}
      {showInfoPane && activeConversation && (
        <aside className="hidden h-full w-[300px] shrink-0 flex-col overflow-y-auto border-l border-[var(--border-color-01)]/15 bg-[var(--color-11)] p-4 lg:flex xl:w-[320px]">
          {/* Profile / Group Summary */}
          <div className="flex flex-col items-center border-b border-[var(--border-color-01)]/15 pb-5 text-center">
            <ChatConversationAvatar
              conversation={activeConversation}
              size="lg"
              showOnlineDot={activeConversation.kind === 'direct' && isConnected}
            />
            <h3 className="mt-3 text-base font-bold text-[var(--color-01)]">
              {getConversationDisplayTitle(activeConversation)}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--color-05)]">
              {getConversationSubtitle(activeConversation)}
            </p>

            {activeConversation.kind === 'direct' && peerUsername && (
              <Link
                href={`/${encodeURIComponent(peerUsername)}`}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-02)]/40 bg-[var(--color-02)]/10 px-4 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-white"
              >
                <span>Xem CV (@{peerUsername})</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {/* Group Members & "+ Thêm thành viên" */}
          {activeConversation.kind === 'group' && (
            <div className="border-b border-[var(--border-color-01)]/15 py-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
                  <Users className="h-3.5 w-3.5" />
                  <span>
                    Thành viên (
                    {activeConversation.memberCount ||
                      activeConversation.members?.length ||
                      0}
                    )
                  </span>
                </h4>

                <button
                  type="button"
                  onClick={() => setShowAddMembers((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--color-02)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-white"
                >
                  <UserPlus className="h-3 w-3" />
                  <span>+ Thêm thành viên</span>
                </button>
              </div>

              {/* Add member picker */}
              {showAddMembers && (
                <div className="mb-3 space-y-2 rounded-xl border border-[var(--color-02)]/25 bg-[var(--color-02)]/[0.04] p-2.5">
                  <input
                    type="text"
                    value={addMemberQuery}
                    onChange={(e) => setAddMemberQuery(e.target.value)}
                    placeholder="Tìm thành viên để thêm..."
                    className="w-full rounded-lg border border-[var(--border-color-01)]/25 bg-[var(--color-11)] px-2.5 py-1.5 text-xs text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)]"
                  />

                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {loadingAddMembers ? (
                      <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                        <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                        <span>Đang tải...</span>
                      </div>
                    ) : addMemberCandidates.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-[var(--color-05)]">
                        Không còn thành viên mới phù hợp
                      </p>
                    ) : (
                      addMemberCandidates.map((user) => {
                        const checked = addMemberSelectedIds.includes(user.id);
                        return (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() =>
                              setAddMemberSelectedIds((prev) =>
                                prev.includes(user.id)
                                  ? prev.filter((id) => id !== user.id)
                                  : [...prev, user.id],
                              )
                            }
                            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs ${
                              checked
                                ? 'bg-[var(--color-02)]/15'
                                : 'hover:bg-[var(--border-color-01)]/10'
                            }`}
                          >
                            <ChatUserAvatar user={user} size="xs" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-[var(--color-01)]">
                                {user.fullName || user.username}
                              </p>
                              <p className="truncate text-[10px] text-[var(--color-05)]">
                                @{user.username}
                              </p>
                            </div>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? 'border-[var(--color-02)] bg-[var(--color-02)] text-white'
                                  : 'border-[var(--border-color-01)]/40'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {addMembersError && (
                    <p className="text-[11px] text-rose-500">
                      {addMembersError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAddMembers(false)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--color-05)] hover:text-[var(--color-01)]"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={
                        addingMembers || addMemberSelectedIds.length === 0
                      }
                      onClick={() => void handleAddMembersSubmit()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-02)] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                    >
                      {addingMembers && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      <span>Thêm ({addMemberSelectedIds.length})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Members list */}
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {(activeConversation.members || []).map((member) => (
                  <Link
                    key={member.id}
                    href={`/${encodeURIComponent(member.username)}`}
                    className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-[var(--border-color-01)]/[0.08]"
                  >
                    <ChatUserAvatar user={member} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[var(--color-01)]">
                        {member.fullName || member.username}
                      </p>
                      <p className="truncate text-[11px] text-[var(--color-05)]">
                        @{member.username}
                      </p>
                    </div>
                    {member.role && member.role !== 'member' && (
                      <span className="rounded-full bg-[var(--color-02)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-02)]">
                        {member.role === 'owner' ? 'Trưởng nhóm' : member.role}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Shared Posts Section */}
          <div className="py-4">
            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
              <FileText className="h-3.5 w-3.5" />
              <span>Bài viết đã chia sẻ ({sharedPostsInThread.length})</span>
            </h4>

            {sharedPostsInThread.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-color-01)]/20 px-3 py-4 text-center text-xs text-[var(--color-05)]">
                Chưa có bài viết nào được chia sẻ trong cuộc trò chuyện này.
              </p>
            ) : (
              <div className="space-y-2">
                {sharedPostsInThread.map((post) => {
                  const thumb = resolveMediaUrl(post.image);
                  const href = `/blogs/${encodeURIComponent(post.slug || post.id)}`;
                  return (
                    <Link
                      key={post.id || post.slug}
                      href={href}
                      className="group flex items-start gap-2.5 rounded-xl border border-[var(--border-color-01)]/15 p-2 transition-colors hover:border-[var(--color-02)]"
                    >
                      {thumb && (
                        <img
                          src={thumb}
                          alt={post.title}
                          className="h-12 w-16 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-xs font-semibold text-[var(--color-01)] group-hover:text-[var(--color-02)]">
                          {post.title}
                        </p>
                        {post.authorUsername && (
                          <p className="mt-0.5 truncate text-[10px] text-[var(--color-05)]">
                            @{post.authorUsername}
                          </p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      )}
    </main>
  );
}
