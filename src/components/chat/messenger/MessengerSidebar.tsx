'use client';

import {
  AlertCircle,
  Loader2,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';
import {
  formatConversationLastMessagePreview,
  formatUnreadBadge,
  getConversationDisplayTitle,
  resolveUserPresence,
} from '@/components/chat/chatHelpers';
import MessengerCreateGroupForm, {
  type MessengerCreateGroupFormProps,
} from '@/components/chat/messenger/MessengerCreateGroupForm';
import BrowserNotificationSetting from '@/components/notifications/BrowserNotificationSetting';
import { Skeleton } from '@/components/ui/skeleton';

import { useChatPresence } from '@/providers/ChatProvider';
import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import type {
  IChatConversation,
  IChatPresenceStatus,
  IChatUserDirectory,
} from '@/types/model/chat';

export type MessengerFilter = 'all' | 'unread' | 'group';

export interface MessengerSidebarProps {
  mobileShowThread: boolean;
  isConnected: boolean;
  totalUnread: number;
  showCreateGroupPanel: boolean;
  onToggleCreateGroupPanel: () => void;
  onCloseCreateGroupPanel: () => void;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  filter: MessengerFilter;
  onFilterChange: (filter: MessengerFilter) => void;
  conversations: IChatConversation[];
  filteredConversations: IChatConversation[];
  hasLoadedConversations: boolean;
  conversationsLoading: boolean;
  conversationsError: string | null;
  onRefreshConversations: () => void;
  queryNotice: string | null;
  onDismissQueryNotice: () => void;
  isAuthenticated: boolean;
  currentUserId: string;
  presenceByUserId?: Record<string, IChatPresenceStatus>;
  directoryUsers: IChatUserDirectory[];
  searchingUsers: boolean;
  activeConversationId: string | null;
  activeLang: string;
  nowMs: number;
  createGroup: MessengerCreateGroupFormProps['createGroup'];
  onGroupCreated: (conversationId: string) => void;
  onStartDirect: (userId: string) => void;
  onSelectConversation: (conversationId: string) => void;
}

const MessengerSidebar = React.memo(function MessengerSidebar({
  mobileShowThread,
  isConnected,
  totalUnread,
  showCreateGroupPanel,
  onToggleCreateGroupPanel,
  onCloseCreateGroupPanel,
  searchQuery,
  onSearchQueryChange,
  filter,
  onFilterChange,
  conversations,
  filteredConversations,
  hasLoadedConversations,
  conversationsLoading,
  conversationsError,
  onRefreshConversations,
  queryNotice,
  onDismissQueryNotice,
  isAuthenticated,
  currentUserId,
  presenceByUserId: presenceProp,
  directoryUsers,
  searchingUsers,
  activeConversationId,
  activeLang,
  nowMs,
  createGroup,
  onGroupCreated,
  onStartDirect,
  onSelectConversation,
}: MessengerSidebarProps) {
  const { t } = useTranslation();
  const livePresence = useChatPresence();
  const presenceByUserId = presenceProp ?? livePresence;

  return (
    <aside
      className={`flex h-full w-full shrink-0 flex-col border-r border-foreground/15 bg-[var(--color-11)] min-[768px]:w-[290px] lg:w-[340px] ${
        mobileShowThread ? 'hidden min-[768px]:flex' : 'flex'
      }`}
    >
      {/* Left Header */}
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-xl font-bold tracking-tight text-[var(--color-01)]">
            {t('chat.title')}
          </h1>
          {isConnected && (
            <span
              title={t('chat.liveMessagesTitle')}
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500"
            />
          )}
          {totalUnread > 0 && (
            <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold leading-none text-white">
              {formatUnreadBadge(totalUnread)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCreateGroupPanel}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            showCreateGroupPanel
              ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
              : 'border border-primary/30 bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('chat.createGroup')}</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="px-4 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-05)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={t('chat.searchPlaceholder')}
            className="w-full rounded-full border border-foreground/20 bg-foreground/[0.06] py-2 pl-9 pr-3 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] sm:text-sm"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 border-b border-foreground/15 px-4 pb-3">
        {(
          [
            { id: 'all', label: t('chat.all') },
            { id: 'unread', label: t('chat.unread') },
            { id: 'group', label: t('chat.groups') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onFilterChange(tab.id)}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              filter === tab.id
                ? 'bg-primary/15 text-[var(--color-02)]'
                : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <BrowserNotificationSetting onlyWhenUndecided />

      {conversationsError && conversations.length > 0 && (
        <div
          role="alert"
          className="mx-3 mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
        >
          <span className="min-w-0 flex-1 break-words">
            {conversationsError}
          </span>
          <button
            type="button"
            disabled={conversationsLoading}
            onClick={onRefreshConversations}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t('common.retry')}</span>
          </button>
        </div>
      )}

      {queryNotice && (
        <div
          role="status"
          className="mx-3 mt-2.5 flex items-start justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
        >
          <span className="min-w-0 flex-1 break-words">{queryNotice}</span>
          <button
            type="button"
            onClick={onDismissQueryNotice}
            aria-label={t('chat.dismissNoticeAria')}
            className="shrink-0 rounded-full p-0.5 transition-colors hover:bg-amber-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Create Group Panel */}
      <MessengerCreateGroupForm
        open={showCreateGroupPanel}
        isAuthenticated={isAuthenticated}
        currentUserId={currentUserId}
        presenceByUserId={presenceByUserId}
        createGroup={createGroup}
        onClose={onCloseCreateGroupPanel}
        onGroupCreated={onGroupCreated}
      />

      {/* Scrollable Conversation & User List */}
      <div className="flex-1 overflow-y-auto p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {searchQuery.trim().length > 0 && (
          <div className="mb-2.5 border-b border-foreground/15 pb-2.5">
            <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
              {t('chat.peopleOnSite')}
            </p>
            {searchingUsers ? (
              <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                <span>{t('chat.searching')}</span>
              </div>
            ) : directoryUsers.length === 0 ? (
              <p className="px-2 py-1.5 text-xs text-[var(--color-05)]">
                {t('chat.noMembersFound')}
              </p>
            ) : (
              <div className="space-y-0.5">
                {directoryUsers.map((user) => {
                  const isUserOnline = Boolean(
                    resolveUserPresence(user, presenceByUserId)?.isOnline,
                  );
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => onStartDirect(user.id)}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-foreground/10"
                    >
                      <ChatUserAvatar
                        user={user}
                        size="sm"
                        showOnlineDot={isUserOnline}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--color-01)]">
                          {user.fullName || user.username}
                        </p>
                        <p className="truncate text-xs text-[var(--color-05)]">
                          <span>@{user.username}</span>
                          {isUserOnline && (
                            <span className="ml-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                              · {t('chat.presenceOnline')}
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-02)]">
                        {t('chat.messageBtn')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {(!hasLoadedConversations || conversationsLoading) &&
        conversations.length === 0 ? (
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
        ) : conversationsError && conversations.length === 0 ? (
          <div role="alert" className="px-4 py-10 text-center">
            <AlertCircle className="mx-auto mb-2.5 h-9 w-9 text-rose-500/80" />
            <p className="text-sm font-semibold text-[var(--color-01)]">
              {conversationsError}
            </p>
            <button
              type="button"
              disabled={conversationsLoading}
              onClick={onRefreshConversations}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('common.retry')}</span>
            </button>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <MessageCircle className="mx-auto mb-2.5 h-9 w-9 text-muted-foreground/40" />
            <p className="text-sm font-semibold text-[var(--color-01)]">
              {filter === 'unread'
                ? t('chat.emptyUnread')
                : filter === 'group'
                  ? t('chat.emptyGroups')
                  : t('chat.emptyConversations')}
            </p>
            <p className="mt-1 text-xs text-[var(--color-05)]">
              {t('chat.emptyConversationsHint')}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConversationId;
              const hasUnread = (conv.unreadCount || 0) > 0;
              const peerIsOnline =
                conv.kind === 'direct' &&
                Boolean(
                  resolveUserPresence(conv.peerUser, presenceByUserId)
                    ?.isOnline,
                );
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isSelected
                      ? 'bg-primary/15 ring-1 ring-primary/35'
                      : hasUnread
                        ? 'bg-primary/[0.06] hover:bg-foreground/[0.08]'
                        : 'hover:bg-foreground/[0.08]'
                  }`}
                >
                  <ChatConversationAvatar
                    conversation={conv}
                    size="md"
                    showOnlineDot={peerIsOnline}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`truncate text-sm ${
                          hasUnread
                            ? 'font-bold text-[var(--color-01)]'
                            : 'font-semibold text-[var(--color-01)]'
                        }`}
                      >
                        {getConversationDisplayTitle(conv, t)}
                      </p>
                      {conv.lastMessageAt && (
                        <time
                          dateTime={conv.lastMessageAt}
                          title={formatFullTimestamp(
                            conv.lastMessageAt,
                            activeLang,
                          )}
                          className={`shrink-0 text-[11px] ${
                            hasUnread
                              ? 'font-semibold text-[var(--color-02)]'
                              : 'text-[var(--color-05)]'
                          }`}
                        >
                          {formatRelativeTime(
                            conv.lastMessageAt,
                            activeLang,
                            nowMs,
                          )}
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
                        {formatConversationLastMessagePreview(
                          conv.lastMessagePreview,
                          t,
                          activeLang,
                        )}
                      </p>
                      {hasUnread && (
                        <span className="inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] px-1.5 text-[10px] font-bold leading-none text-[hsl(var(--primary-foreground))]">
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
  );
});

export default MessengerSidebar;
