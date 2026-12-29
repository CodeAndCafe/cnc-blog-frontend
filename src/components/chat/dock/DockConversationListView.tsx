'use client';

import {
  AlertCircle,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import type React from 'react';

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
import { Skeleton } from '@/components/ui/skeleton';

import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import DockCreateGroupForm from './DockCreateGroupForm';
import type { DockFilter } from './useDockListAndGroupState';

import type {
  IChatConversation,
  IChatPresenceStatus,
  IChatUserDirectory,
} from '@/types/model/chat';

interface DockConversationListViewProps {
  filter: DockFilter;
  onFilterChange: (filter: DockFilter) => void;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  showCreateGroup: boolean;
  onToggleCreateGroup: () => void;
  onCloseCreateGroup: () => void;
  groupTitle: string;
  onGroupTitleChange: (value: string) => void;
  groupUserQuery: string;
  onGroupUserQueryChange: (value: string) => void;
  loadingGroupUsers: boolean;
  groupCandidateUsers: IChatUserDirectory[];
  groupSelectedIds: string[];
  groupError: string;
  creatingGroup: boolean;
  onToggleGroupUser: (userId: string) => void;
  onCreateGroupSubmit: (e: React.FormEvent) => void;
  directStartError: string;
  onClearDirectStartError: () => void;
  conversations: IChatConversation[];
  filteredConversations: IChatConversation[];
  conversationsLoading: boolean;
  conversationsError: string | null;
  onRefreshConversations: () => void;
  searchingUsers: boolean;
  userSearchResults: IChatUserDirectory[];
  onStartDirectFromSearch: (userId: string) => void;
  presenceByUserId: Record<string, IChatPresenceStatus>;
  activeLang: string;
  nowMs: number;
  onOpenConversation: (conversationId: string) => void;
}

export default function DockConversationListView({
  filter,
  onFilterChange,
  searchQuery,
  onSearchQueryChange,
  showCreateGroup,
  onToggleCreateGroup,
  onCloseCreateGroup,
  groupTitle,
  onGroupTitleChange,
  groupUserQuery,
  onGroupUserQueryChange,
  loadingGroupUsers,
  groupCandidateUsers,
  groupSelectedIds,
  groupError,
  creatingGroup,
  onToggleGroupUser,
  onCreateGroupSubmit,
  directStartError,
  onClearDirectStartError,
  conversations,
  filteredConversations,
  conversationsLoading,
  conversationsError,
  onRefreshConversations,
  searchingUsers,
  userSearchResults,
  onStartDirectFromSearch,
  presenceByUserId,
  activeLang,
  nowMs,
  onOpenConversation,
}: DockConversationListViewProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Search + Filters */}
      <div className="space-y-2 border-b border-foreground/15 px-3 py-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-05)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={t('chat.searchDirectPlaceholder')}
            className="w-full rounded-full border border-foreground/20 bg-foreground/[0.05] py-1.5 pl-8 pr-3 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] sm:text-xs"
          />
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'all', label: t('chat.all') },
                { id: 'group', label: t('chat.groups') },
                { id: 'unread', label: t('chat.unread') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-primary/15 text-[var(--color-02)]'
                    : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleCreateGroup}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              showCreateGroup
                ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                : 'border border-primary/30 text-[var(--color-02)] hover:bg-primary/10'
            }`}
          >
            <Plus className="h-3 w-3" />
            <span>{t('chat.createGroup')}</span>
          </button>
        </div>
      </div>

      {/* Inline create-group form */}
      {showCreateGroup && (
        <DockCreateGroupForm
          groupTitle={groupTitle}
          onGroupTitleChange={onGroupTitleChange}
          groupUserQuery={groupUserQuery}
          onGroupUserQueryChange={onGroupUserQueryChange}
          loadingGroupUsers={loadingGroupUsers}
          groupCandidateUsers={groupCandidateUsers}
          groupSelectedIds={groupSelectedIds}
          presenceByUserId={presenceByUserId}
          groupError={groupError}
          creatingGroup={creatingGroup}
          onToggleGroupUser={onToggleGroupUser}
          onSubmit={onCreateGroupSubmit}
          onClose={onCloseCreateGroup}
        />
      )}

      {/* Scrollable results & conversations */}
      <div className="flex-1 overflow-y-auto p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {directStartError && (
          <div
            role="alert"
            className="mb-2 flex items-start justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-600 dark:text-rose-300"
          >
            <span className="min-w-0 flex-1 break-words">
              {directStartError}
            </span>
            <button
              type="button"
              onClick={onClearDirectStartError}
              aria-label={t('chat.dismissNoticeAria')}
              className="shrink-0 rounded-full p-0.5 hover:bg-rose-500/15"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {conversationsError && conversations.length > 0 && (
          <div
            role="alert"
            className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-600 dark:text-rose-300"
          >
            <span className="min-w-0 flex-1 break-words">
              {conversationsError}
            </span>
            <button
              type="button"
              disabled={conversationsLoading}
              onClick={onRefreshConversations}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t('common.retry')}</span>
            </button>
          </div>
        )}

        {/* User directory matches for starting new 1-on-1 DMs */}
        {searchQuery.trim().length > 0 && (
          <div className="mb-2 border-b border-foreground/15 pb-2">
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
              {t('chat.peopleDmHeading')}
            </p>
            {searchingUsers ? (
              <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                <span>{t('chat.searching')}</span>
              </div>
            ) : userSearchResults.length === 0 ? (
              <p className="px-2 py-1.5 text-xs text-[var(--color-05)]">
                {t('chat.noUsersFound')}
              </p>
            ) : (
              <div className="space-y-0.5">
                {userSearchResults.map((user) => {
                  const isUserOnline = Boolean(
                    resolveUserPresence(user, presenceByUserId)?.isOnline,
                  );
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => onStartDirectFromSearch(user.id)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-foreground/10"
                    >
                      <ChatUserAvatar
                        user={user}
                        size="sm"
                        showOnlineDot={isUserOnline}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--color-01)]">
                          {user.fullName || user.username}
                        </p>
                        <p className="truncate text-[11px] text-[var(--color-05)]">
                          <span>@{user.username}</span>
                          {isUserOnline && (
                            <span className="ml-1 font-medium text-emerald-600 dark:text-emerald-400">
                              · {t('chat.presenceOnline')}
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-02)]">
                        {t('chat.dmShortBtn')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {conversationsLoading && conversations.length === 0 ? (
          <div className="space-y-2.5 p-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-2.5">
                <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-3/5" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : conversationsError && conversations.length === 0 ? (
          <div role="alert" className="px-4 py-8 text-center">
            <AlertCircle className="mx-auto mb-2 h-8 w-8 text-rose-500/80" />
            <p className="text-xs font-semibold text-[var(--color-01)]">
              {conversationsError}
            </p>
            <button
              type="button"
              disabled={conversationsLoading}
              onClick={onRefreshConversations}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('common.retry')}</span>
            </button>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
            <p className="text-xs font-semibold text-[var(--color-01)]">
              {filter === 'unread'
                ? t('chat.emptyUnread')
                : filter === 'group'
                  ? t('chat.emptyGroups')
                  : t('chat.emptyConversations')}
            </p>
            <p className="mt-1 text-[11px] text-[var(--color-05)]">
              {t('chat.emptyDockHint')}
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredConversations.map((conv) => {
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
                  onClick={() => onOpenConversation(conv.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-foreground/[0.08] ${
                    hasUnread ? 'bg-primary/[0.06]' : ''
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
                        className={`truncate text-[13px] ${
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
                          className={`shrink-0 text-[10px] ${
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
                        <span className="inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] px-1 text-[10px] font-bold leading-none text-[hsl(var(--primary-foreground))]">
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
    </div>
  );
}
