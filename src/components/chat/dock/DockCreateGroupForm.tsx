'use client';

import { Check, Loader2, X } from 'lucide-react';
import type React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import { resolveUserPresence } from '@/components/chat/chatHelpers';

import type {
  IChatPresenceStatus,
  IChatUserDirectory,
} from '@/types/model/chat';

interface DockCreateGroupFormProps {
  groupTitle: string;
  onGroupTitleChange: (value: string) => void;
  groupUserQuery: string;
  onGroupUserQueryChange: (value: string) => void;
  loadingGroupUsers: boolean;
  groupCandidateUsers: IChatUserDirectory[];
  groupSelectedIds: string[];
  presenceByUserId: Record<string, IChatPresenceStatus>;
  groupError: string;
  creatingGroup: boolean;
  onToggleGroupUser: (userId: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export default function DockCreateGroupForm({
  groupTitle,
  onGroupTitleChange,
  groupUserQuery,
  onGroupUserQueryChange,
  loadingGroupUsers,
  groupCandidateUsers,
  groupSelectedIds,
  presenceByUserId,
  groupError,
  creatingGroup,
  onToggleGroupUser,
  onSubmit,
  onClose,
}: DockCreateGroupFormProps) {
  const { t } = useTranslation();

  return (
    <form
      onSubmit={onSubmit}
      className="max-h-[55%] shrink-0 space-y-2 overflow-y-auto border-b border-foreground/15 bg-primary/[0.04] px-3 py-2.5"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[var(--color-01)]">
          {t('chat.createNewGroupBtn')}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[var(--color-05)] hover:text-[var(--color-01)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <input
        type="text"
        value={groupTitle}
        onChange={(e) => onGroupTitleChange(e.target.value)}
        placeholder={t('chat.groupNamePlaceholder')}
        maxLength={80}
        className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] px-2.5 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
      />

      <input
        type="text"
        value={groupUserQuery}
        onChange={(e) => onGroupUserQueryChange(e.target.value)}
        placeholder={t('chat.searchUsersPlaceholder')}
        className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] px-2.5 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
      />

      <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
        {loadingGroupUsers ? (
          <div className="flex items-center justify-center py-3 text-[11px] text-[var(--color-05)]">
            <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
            <span>{t('common.loading')}</span>
          </div>
        ) : groupCandidateUsers.length === 0 ? (
          <p className="py-2 text-center text-[11px] text-[var(--color-05)]">
            {t('chat.noMembersFound')}
          </p>
        ) : (
          groupCandidateUsers.map((user) => {
            const checked = groupSelectedIds.includes(user.id);
            return (
              <button
                key={user.id}
                type="button"
                onClick={() => onToggleGroupUser(user.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs ${
                  checked ? 'bg-primary/15' : 'hover:bg-foreground/10'
                }`}
              >
                <ChatUserAvatar
                  user={user}
                  size="xs"
                  showOnlineDot={Boolean(
                    resolveUserPresence(user, presenceByUserId)?.isOnline,
                  )}
                />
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

      {groupError && <p className="text-[11px] text-rose-500">{groupError}</p>}

      <div className="flex items-center justify-between pt-0.5">
        <span className="text-[11px] text-[var(--color-05)]">
          {t('chat.selectedPeople', {
            count: groupSelectedIds.length,
          })}
        </span>
        <button
          type="submit"
          disabled={
            creatingGroup || !groupTitle.trim() || groupSelectedIds.length === 0
          }
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-02)] px-3 py-1 text-xs font-semibold text-[hsl(var(--primary-foreground))] disabled:opacity-50"
        >
          {creatingGroup && <Loader2 className="h-3 w-3 animate-spin" />}
          <span>{t('chat.createGroup')}</span>
        </button>
      </div>
    </form>
  );
}
