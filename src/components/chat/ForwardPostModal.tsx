'use client';

import {
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';
import {
  getConversationDisplayTitle,
  getConversationSubtitle,
  getPostAuthorDisplay,
  getPostShareRef,
  resolveUserPresence,
} from '@/components/chat/chatHelpers';

import { useChat } from '@/providers/ChatProvider';
import { searchChatUsersRequest } from '@/requests/chat';
import { isApiError } from '@/utils/error';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type { IChatUserDirectory } from '@/types/model/chat';

type ForwardTab = 'groups' | 'direct';

export default function ForwardPostModal() {
  const { t } = useTranslation();
  const {
    mounted,
    currentUserId,
    conversations,
    presenceByUserId,
    forwardModalPost,
    forwardModalHint,
    closeForwardModal,
    createGroup,
    forwardPost,
  } = useChat();

  const [activeTab, setActiveTab] = useState<ForwardTab>('groups');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConversationIds, setSelectedConversationIds] = useState<
    string[]
  >([]);
  const [selectedRecipientUserIds, setSelectedRecipientUserIds] = useState<
    string[]
  >([]);
  const [caption, setCaption] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Inline "+ Tạo nhóm mới" accordion state
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupUserQuery, setNewGroupUserQuery] = useState('');
  const [newGroupUsers, setNewGroupUsers] = useState<IChatUserDirectory[]>([]);
  const [newGroupMemberIds, setNewGroupMemberIds] = useState<string[]>([]);
  const [loadingGroupUsers, setLoadingGroupUsers] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Direct tab user directory search
  const [directUsers, setDirectUsers] = useState<IChatUserDirectory[]>([]);
  const [loadingDirectUsers, setLoadingDirectUsers] = useState(false);
  const [previewImgFailed, setPreviewImgFailed] = useState(false);

  const isOpen = Boolean(mounted && forwardModalPost);

  // Reset form state whenever modal opens for a new post
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('groups');
    setSearchQuery('');
    setSelectedConversationIds([]);
    setSelectedRecipientUserIds([]);
    setCaption('');
    setSubmitting(false);
    setErrorMessage('');
    setShowCreateGroup(false);
    setNewGroupTitle('');
    setNewGroupUserQuery('');
    setNewGroupMemberIds([]);
    setPreviewImgFailed(false);
  }, [isOpen, forwardModalPost]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        closeForwardModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, closeForwardModal]);

  // Load directory users when "+ Tạo nhóm mới" accordion is open
  useEffect(() => {
    if (!isOpen || !showCreateGroup) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingGroupUsers(true);
      try {
        const res = await searchChatUsersRequest(newGroupUserQuery.trim(), 20);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setNewGroupUsers(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setNewGroupUsers([]);
      } finally {
        if (!cancelled) setLoadingGroupUsers(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, showCreateGroup, newGroupUserQuery, currentUserId]);

  // Load directory users when "Tin nhắn riêng" tab is active
  useEffect(() => {
    if (!isOpen || activeTab !== 'direct') return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingDirectUsers(true);
      try {
        const res = await searchChatUsersRequest(searchQuery.trim(), 20);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setDirectUsers(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setDirectUsers([]);
      } finally {
        if (!cancelled) setLoadingDirectUsers(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, activeTab, searchQuery, currentUserId]);

  const groupConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (conv.kind !== 'group') return false;
      if (!q) return true;
      const title = getConversationDisplayTitle(conv, t).toLowerCase();
      return title.includes(q);
    });
  }, [conversations, searchQuery, t]);

  const directConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (conv.kind !== 'direct') return false;
      if (!q) return true;
      const title = getConversationDisplayTitle(conv, t).toLowerCase();
      const username = (conv.peerUser?.username || '').toLowerCase();
      return title.includes(q) || username.includes(q);
    });
  }, [conversations, searchQuery, t]);

  const directPeerUserIds = useMemo(() => {
    const ids = new Set<string>();
    for (const conv of conversations) {
      if (conv.kind === 'direct' && conv.peerUser?.id) {
        ids.add(conv.peerUser.id);
      }
    }
    return ids;
  }, [conversations]);

  const extraDirectoryUsers = useMemo(() => {
    return directUsers.filter((user) => !directPeerUserIds.has(user.id));
  }, [directUsers, directPeerUserIds]);

  const toggleConversation = (convId: string) => {
    setSelectedConversationIds((prev) =>
      prev.includes(convId)
        ? prev.filter((id) => id !== convId)
        : [...prev, convId],
    );
  };

  const toggleRecipientUser = (userId: string) => {
    setSelectedRecipientUserIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  };

  const toggleNewGroupMember = (userId: string) => {
    setNewGroupMemberIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  };

  const handleCreateGroupInline = async () => {
    const trimmedTitle = newGroupTitle.trim();
    if (!trimmedTitle || newGroupMemberIds.length === 0 || creatingGroup) {
      return;
    }

    setCreatingGroup(true);
    setErrorMessage('');
    try {
      const created = await createGroup(trimmedTitle, newGroupMemberIds, {
        openInDock: false,
        select: false,
      });
      if (created?.id) {
        setSelectedConversationIds((prev) =>
          prev.includes(created.id) ? prev : [...prev, created.id],
        );
        setNewGroupTitle('');
        setNewGroupUserQuery('');
        setNewGroupMemberIds([]);
        setShowCreateGroup(false);
      }
    } catch (error: unknown) {
      setErrorMessage(
        isApiError(error) ? error.message : t('chat.createGroupError'),
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  const totalSelected =
    selectedConversationIds.length + selectedRecipientUserIds.length;

  const handleSubmitForward = async () => {
    if (!forwardModalPost || totalSelected === 0 || submitting) return;
    const postRef = getPostShareRef(forwardModalPost);
    if (!postRef) {
      setErrorMessage(t('chat.postRefInvalid'));
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    try {
      await forwardPost({
        postRef,
        ...(selectedConversationIds.length
          ? { conversationIds: selectedConversationIds }
          : {}),
        ...(selectedRecipientUserIds.length
          ? { recipientUserIds: selectedRecipientUserIds }
          : {}),
        ...(caption.trim() ? { content: caption.trim() } : {}),
      });
      closeForwardModal();
    } catch (error: unknown) {
      setErrorMessage(
        isApiError(error) ? error.message : t('chat.forwardError'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !forwardModalPost || typeof document === 'undefined') {
    return null;
  }

  const previewImage = resolveMediaUrl(forwardModalPost.image);
  const previewAuthor = getPostAuthorDisplay(forwardModalPost);
  const previewCategories = Array.isArray(forwardModalPost.categories)
    ? forwardModalPost.categories.filter(Boolean).slice(0, 3)
    : [];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('chat.forwardTitle')}
      onClick={() => {
        if (!submitting) closeForwardModal();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl border border-foreground/25 bg-[var(--color-11)] text-[var(--color-01)] shadow-2xl supports-[height:100dvh]:max-h-[90dvh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-foreground/15 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-[var(--color-02)]">
              <Send className="h-4 w-4" />
            </span>
            <h2 className="text-base font-bold text-[var(--color-01)]">
              {t('chat.forwardTitle')}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={closeForwardModal}
            aria-label={t('chat.closeForwardAria')}
            className="rounded-full p-1.5 text-[var(--color-05)] transition-colors hover:bg-foreground/15 hover:text-[var(--color-01)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
          {/* Hint banner (e.g. own post fallback) */}
          {forwardModalHint && (
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-01)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-02)]" />
              <span>{forwardModalHint}</span>
            </div>
          )}

          {/* Post Preview */}
          <div className="flex items-start gap-3 rounded-xl border border-foreground/20 bg-foreground/[0.04] p-3">
            {previewImage && !previewImgFailed && (
              <img
                src={previewImage}
                alt={forwardModalPost.title || t('chat.articleFallback')}
                width={96}
                height={64}
                loading="lazy"
                decoding="async"
                onError={() => setPreviewImgFailed(true)}
                className="h-16 w-24 shrink-0 rounded-lg object-cover"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="line-clamp-2 break-words text-sm font-semibold text-[var(--color-01)]">
                {forwardModalPost.title || t('chat.articleFallback')}
              </p>
              {forwardModalPost.description && (
                <p className="line-clamp-1 text-xs text-[var(--color-05)]">
                  {forwardModalPost.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {previewAuthor && (
                  <span className="text-[11px] font-medium text-[var(--color-05)]">
                    {previewAuthor}
                  </span>
                )}
                {previewCategories.map((cat, idx) => (
                  <span
                    key={`${cat}-${idx}`}
                    className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-[var(--color-02)]"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-2 border-b border-foreground/15 pb-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('groups')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'groups'
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'bg-foreground/10 text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>{t('chat.groupChatsTab')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('direct')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'direct'
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'bg-foreground/10 text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{t('chat.directChatsTab')}</span>
            </button>
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-05)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'groups'
                  ? t('chat.searchGroupsPlaceholder')
                  : t('chat.searchDirectPlaceholder')
              }
              className="w-full rounded-xl border border-foreground/25 bg-[var(--color-11)] py-2 pl-9 pr-3 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-sm"
            />
          </div>

          {/* GROUPS TAB */}
          {activeTab === 'groups' && (
            <div className="space-y-3">
              {/* Inline "+ Tạo nhóm mới" accordion */}
              <div className="overflow-hidden rounded-xl border border-foreground/20">
                <button
                  type="button"
                  onClick={() => setShowCreateGroup((prev) => !prev)}
                  className="flex w-full items-center justify-between bg-primary/[0.06] px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-primary/10"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Plus className="h-4 w-4" />
                    <span>{t('chat.createNewGroupBtn')}</span>
                  </span>
                  {showCreateGroup ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {showCreateGroup && (
                  <div className="space-y-2.5 border-t border-foreground/15 bg-[var(--color-11)] p-3">
                    <input
                      type="text"
                      value={newGroupTitle}
                      onChange={(e) => setNewGroupTitle(e.target.value)}
                      placeholder={t('chat.newGroupNamePlaceholder')}
                      maxLength={80}
                      className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] px-3 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
                    />
                    <input
                      type="text"
                      value={newGroupUserQuery}
                      onChange={(e) => setNewGroupUserQuery(e.target.value)}
                      placeholder={t('chat.searchMemberPlaceholder')}
                      className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] px-3 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
                    />

                    <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                      {loadingGroupUsers ? (
                        <div className="flex items-center justify-center py-4 text-xs text-[var(--color-05)]">
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          <span>{t('chat.searchingMembers')}</span>
                        </div>
                      ) : newGroupUsers.length === 0 ? (
                        <p className="py-3 text-center text-xs text-[var(--color-05)]">
                          {t('chat.noMembersFound')}
                        </p>
                      ) : (
                        newGroupUsers.map((user) => {
                          const checked = newGroupMemberIds.includes(user.id);
                          return (
                            <button
                              key={user.id}
                              type="button"
                              onClick={() => toggleNewGroupMember(user.id)}
                              className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors ${
                                checked
                                  ? 'bg-primary/10'
                                  : 'hover:bg-foreground/10'
                              }`}
                            >
                              <ChatUserAvatar
                                user={user}
                                size="xs"
                                showOnlineDot={Boolean(
                                  resolveUserPresence(user, presenceByUserId)
                                    ?.isOnline,
                                )}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-[var(--color-01)]">
                                  {user.fullName || user.username}
                                </p>
                                <p className="truncate text-[11px] text-[var(--color-05)]">
                                  @{user.username}
                                </p>
                              </div>
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  checked
                                    ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                                    : 'border-foreground/40'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-[var(--color-05)]">
                        {t('chat.selectedMembers', {
                          count: newGroupMemberIds.length,
                        })}
                      </span>
                      <button
                        type="button"
                        disabled={
                          creatingGroup ||
                          !newGroupTitle.trim() ||
                          newGroupMemberIds.length === 0
                        }
                        onClick={handleCreateGroupInline}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-02)] px-3 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {creatingGroup && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>{t('chat.createAndSelectGroup')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Existing groups list */}
              <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                {groupConversations.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-foreground/25 px-4 py-6 text-center">
                    <Users className="mx-auto mb-1.5 h-6 w-6 text-muted-foreground/60" />
                    <p className="text-xs font-medium text-[var(--color-01)]">
                      {t('chat.noMatchingGroups')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-05)]">
                      {t('chat.noMatchingGroupsHint')}
                    </p>
                  </div>
                ) : (
                  groupConversations.map((conv) => {
                    const checked = selectedConversationIds.includes(conv.id);
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => toggleConversation(conv.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                          checked
                            ? 'border-[var(--color-02)] bg-primary/10'
                            : 'border-foreground/15 hover:bg-foreground/[0.06]'
                        }`}
                      >
                        <ChatConversationAvatar
                          conversation={conv}
                          size="sm"
                          showOnlineDot={Boolean(
                            resolveUserPresence(conv.peerUser, presenceByUserId)
                              ?.isOnline,
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--color-01)]">
                            {getConversationDisplayTitle(conv, t)}
                          </p>
                          <p className="truncate text-xs text-[var(--color-05)]">
                            {getConversationSubtitle(conv, t)}
                          </p>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                              : 'border-foreground/40'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* DIRECT TAB */}
          {activeTab === 'direct' && (
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {directConversations.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                    {t('chat.recentChats')}
                  </p>
                  {directConversations.map((conv) => {
                    const checked = selectedConversationIds.includes(conv.id);
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => toggleConversation(conv.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                          checked
                            ? 'border-[var(--color-02)] bg-primary/10'
                            : 'border-foreground/15 hover:bg-foreground/[0.06]'
                        }`}
                      >
                        <ChatConversationAvatar
                          conversation={conv}
                          size="sm"
                          showOnlineDot={Boolean(
                            resolveUserPresence(conv.peerUser, presenceByUserId)
                              ?.isOnline,
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--color-01)]">
                            {getConversationDisplayTitle(conv, t)}
                          </p>
                          <p className="truncate text-xs text-[var(--color-05)]">
                            {getConversationSubtitle(conv, t)}
                          </p>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                              : 'border-foreground/40'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                  {t('chat.siteMembers')}
                </p>
                {loadingDirectUsers ? (
                  <div className="flex items-center justify-center py-4 text-xs text-[var(--color-05)]">
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    <span>{t('chat.loadingMembers')}</span>
                  </div>
                ) : extraDirectoryUsers.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[var(--color-05)]">
                    {directConversations.length > 0
                      ? t('chat.noMoreMembers')
                      : t('chat.noUsersFound')}
                  </p>
                ) : (
                  extraDirectoryUsers.map((user) => {
                    const checked = selectedRecipientUserIds.includes(user.id);
                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => toggleRecipientUser(user.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                          checked
                            ? 'border-[var(--color-02)] bg-primary/10'
                            : 'border-foreground/15 hover:bg-foreground/[0.06]'
                        }`}
                      >
                        <ChatUserAvatar
                          user={user}
                          size="sm"
                          showOnlineDot={Boolean(
                            resolveUserPresence(user, presenceByUserId)
                              ?.isOnline,
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--color-01)]">
                            {user.fullName || user.username}
                          </p>
                          <p className="truncate text-xs text-[var(--color-05)]">
                            @{user.username}
                          </p>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                              : 'border-foreground/40'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Optional message caption */}
          <div>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={1000}
              placeholder={t('chat.forwardNotePlaceholder')}
              className="w-full resize-none rounded-xl border border-foreground/25 bg-[var(--color-11)] px-3.5 py-2.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-sm"
            />
          </div>

          {errorMessage && (
            <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500">
              {errorMessage}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-2.5 border-t border-foreground/15 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-3.5">
          <span className="text-xs text-[var(--color-05)]">
            {totalSelected > 0
              ? t('chat.selectedConversations', { count: totalSelected })
              : t('chat.selectAtLeastOne')}
          </span>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={closeForwardModal}
              className="shrink-0 whitespace-nowrap rounded-xl border border-foreground/25 px-3.5 py-2 text-xs font-semibold text-[var(--color-01)] transition-colors hover:bg-foreground/10 disabled:opacity-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={submitting || totalSelected === 0}
              onClick={handleSubmitForward}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--color-02)] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                {submitting ? t('chat.forwarding') : t('chat.forwardSend')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
