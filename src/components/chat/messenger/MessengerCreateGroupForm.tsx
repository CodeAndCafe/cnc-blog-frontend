'use client';

import { Check, Loader2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import { resolveUserPresence } from '@/components/chat/chatHelpers';

import { searchChatUsersRequest } from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type {
  IChatConversation,
  IChatPresenceStatus,
  IChatUserDirectory,
} from '@/types/model/chat';

export interface MessengerCreateGroupFormProps {
  open: boolean;
  isAuthenticated: boolean;
  currentUserId: string;
  presenceByUserId: Record<string, IChatPresenceStatus>;
  createGroup: (
    title: string,
    memberIds: string[],
    opts?: { openInDock?: boolean; select?: boolean },
  ) => Promise<IChatConversation | null>;
  onClose: () => void;
  onGroupCreated: (conversationId: string) => void;
}

export default function MessengerCreateGroupForm({
  open,
  isAuthenticated,
  currentUserId,
  presenceByUserId,
  createGroup,
  onClose,
  onGroupCreated,
}: MessengerCreateGroupFormProps) {
  const { t } = useTranslation();

  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupUserQuery, setNewGroupUserQuery] = useState('');
  const [newGroupCandidates, setNewGroupCandidates] = useState<
    IChatUserDirectory[]
  >([]);
  const [newGroupSelectedIds, setNewGroupSelectedIds] = useState<string[]>([]);
  const [loadingNewGroupUsers, setLoadingNewGroupUsers] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [createGroupError, setCreateGroupError] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !open) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingNewGroupUsers(true);
      try {
        const res = await searchChatUsersRequest(newGroupUserQuery.trim(), 50);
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
  }, [isAuthenticated, open, newGroupUserQuery, currentUserId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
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
        setNewGroupTitle('');
        setNewGroupUserQuery('');
        setNewGroupSelectedIds([]);
        onGroupCreated(created.id);
      }
    } catch (error: unknown) {
      setCreateGroupError(
        isApiError(error) ? error.message : t('chat.createGroupError'),
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-h-[55%] shrink-0 space-y-2.5 overflow-y-auto border-b border-foreground/15 bg-primary/[0.05] px-4 py-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[var(--color-01)]">
          {t('chat.createNewGroupBtn')}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('chat.closeCreateGroupAria')}
          className="rounded-full p-1 text-[var(--color-05)] hover:text-[var(--color-01)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <input
        type="text"
        value={newGroupTitle}
        onChange={(e) => setNewGroupTitle(e.target.value)}
        placeholder={t('chat.groupNamePlaceholder')}
        maxLength={80}
        className="w-full rounded-xl border border-foreground/25 bg-[var(--color-11)] px-3 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
      />

      <input
        type="text"
        value={newGroupUserQuery}
        onChange={(e) => setNewGroupUserQuery(e.target.value)}
        placeholder={t('chat.searchMemberPlaceholder')}
        className="w-full rounded-xl border border-foreground/25 bg-[var(--color-11)] px-3 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
      />

      <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
        {loadingNewGroupUsers ? (
          <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            <span>{t('common.loading')}</span>
          </div>
        ) : newGroupCandidates.length === 0 ? (
          <p className="py-2 text-center text-xs text-[var(--color-05)]">
            {t('chat.noMembersFound')}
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

      {createGroupError && (
        <p className="text-xs text-rose-500">{createGroupError}</p>
      )}

      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] text-[var(--color-05)]">
          {t('chat.selectedMembers', {
            count: newGroupSelectedIds.length,
          })}
        </span>
        <button
          type="submit"
          disabled={
            creatingGroup ||
            !newGroupTitle.trim() ||
            newGroupSelectedIds.length === 0
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] disabled:opacity-50"
        >
          {creatingGroup && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{t('chat.createGroup')}</span>
        </button>
      </div>
    </form>
  );
}
