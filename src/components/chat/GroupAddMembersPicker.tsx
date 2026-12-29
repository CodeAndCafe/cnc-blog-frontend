'use client';

import { Check, Loader2, Search, UserPlus, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import { resolveUserPresence } from '@/components/chat/chatHelpers';

import { useChat } from '@/providers/ChatProvider';
import { searchChatUsersRequest } from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type { IChatConversation, IChatUserDirectory } from '@/types/model/chat';

const MAX_GROUP_MEMBERS = 50;

interface GroupAddMembersPickerProps {
  conversation: IChatConversation;
  currentUserId: string;
  compact?: boolean;
  autoFocus?: boolean;
  onAdded?: (updated: IChatConversation, addedCount: number) => void;
  onCancel?: () => void;
}

export default function GroupAddMembersPicker({
  conversation,
  currentUserId,
  compact = false,
  autoFocus = false,
  onAdded,
  onCancel,
}: GroupAddMembersPickerProps) {
  const { t } = useTranslation();
  const { addGroupMembers, presenceByUserId } = useChat();

  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<IChatUserDirectory[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<IChatUserDirectory[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);

  const existingMemberIds = useMemo(() => {
    const ids = new Set<string>();
    if (currentUserId) ids.add(currentUserId);
    for (const member of conversation.members || []) {
      if (member.id) ids.add(member.id);
    }
    return ids;
  }, [conversation.members, currentUserId]);

  const currentCount =
    conversation.memberCount || conversation.members?.length || 0;
  const remainingSlots = Math.max(0, MAX_GROUP_MEMBERS - currentCount);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus, conversation.id]);

  // Reset picker state when switching conversations
  useEffect(() => {
    setQuery('');
    setSelectedUsers([]);
    setError('');
  }, [conversation.id]);

  // Drop anyone who was concurrently added via SSE
  useEffect(() => {
    setSelectedUsers((prev) => {
      const filtered = prev.filter((u) => !existingMemberIds.has(u.id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [existingMemberIds]);

  useEffect(() => {
    if (remainingSlots <= 0) {
      setCandidates([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchChatUsersRequest(query.trim(), 50);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setCandidates(users.filter((u) => !existingMemberIds.has(u.id)));
        }
      } catch {
        if (!cancelled) {
          setCandidates([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [conversation.id, query, existingMemberIds, remainingSlots]);

  const selectedIdSet = useMemo(
    () => new Set(selectedUsers.map((u) => u.id)),
    [selectedUsers],
  );

  const toggleUser = (user: IChatUserDirectory) => {
    setError('');
    setSelectedUsers((prev) => {
      const exists = prev.some((item) => item.id === user.id);
      if (exists) {
        return prev.filter((item) => item.id !== user.id);
      }
      if (prev.length >= remainingSlots) {
        setError(
          t('chat.limitExceeded', {
            remaining: remainingSlots,
            max: MAX_GROUP_MEMBERS,
          }),
        );
        return prev;
      }
      return [...prev, user];
    });
  };

  const removeSelectedUser = (userId: string) => {
    setError('');
    setSelectedUsers((prev) => prev.filter((item) => item.id !== userId));
  };

  const handleSubmit = async () => {
    if (selectedUsers.length === 0 || submitting) return;
    const memberIds = selectedUsers.map((u) => u.id);

    setSubmitting(true);
    setError('');
    try {
      const updated = await addGroupMembers(conversation.id, memberIds);
      if (updated?.id) {
        setSelectedUsers([]);
        setQuery('');
        onAdded?.(updated, memberIds.length);
      }
    } catch (err: unknown) {
      setError(isApiError(err) ? err.message : t('chat.addMembersError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (remainingSlots <= 0) {
    return (
      <div className="rounded-xl border border-foreground/20 bg-foreground/[0.04] px-3 py-2.5 text-center text-[11px] text-[var(--color-05)]">
        {t('chat.groupFull', { max: MAX_GROUP_MEMBERS })}
      </div>
    );
  }

  return (
    <div
      className={`space-y-2 rounded-xl border border-primary/25 bg-primary/[0.04] ${
        compact ? 'p-2' : 'p-2.5'
      }`}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-05)]" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('chat.searchMemberPlaceholder')}
          className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] py-1.5 pl-8 pr-7 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('chat.clearSearchAria')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[var(--color-05)] hover:text-[var(--color-01)]"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Selected user chips stay visible across different search queries */}
      {selectedUsers.length > 0 && (
        <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto pr-0.5">
          {selectedUsers.map((user) => (
            <span
              key={user.id}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/15 py-0.5 pl-1.5 pr-1 text-[11px] font-medium text-[var(--color-02)]"
            >
              <span className="truncate">
                {user.fullName || `@${user.username}`}
              </span>
              <button
                type="button"
                onClick={() => removeSelectedUser(user.id)}
                aria-label={t('chat.removeSelectionAria', {
                  name: user.fullName || user.username,
                })}
                className="rounded-full p-0.5 transition-colors hover:bg-primary/20"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div
        className={`${
          compact ? 'max-h-28' : 'max-h-36'
        } space-y-1 overflow-y-auto pr-1`}
      >
        {loading ? (
          <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
            <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
            <span>{t('common.loading')}</span>
          </div>
        ) : candidates.length === 0 ? (
          <p className="py-2 text-center text-[11px] text-[var(--color-05)]">
            {query.trim()
              ? t('chat.noMatchingMember', { query: query.trim() })
              : t('chat.allMembersInGroup')}
          </p>
        ) : (
          candidates.map((user) => {
            const checked = selectedIdSet.has(user.id);
            const atLimit = !checked && selectedUsers.length >= remainingSlots;
            return (
              <button
                key={user.id}
                type="button"
                disabled={atLimit}
                onClick={() => toggleUser(user)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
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

      {error && (
        <p className="text-[11px] font-medium text-rose-500">{error}</p>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="text-[11px] text-[var(--color-05)]">
          {t('chat.selectedPeople', { count: selectedUsers.length })}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          {onCancel && (
            <button
              type="button"
              disabled={submitting}
              onClick={onCancel}
              className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] disabled:opacity-50"
            >
              {t('common.close')}
            </button>
          )}
          <button
            type="button"
            disabled={submitting || selectedUsers.length === 0}
            onClick={() => void handleSubmit()}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[var(--color-02)] px-3 py-1 text-[11px] font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <UserPlus className="h-3 w-3" />
            )}
            <span>
              {t('chat.addSelected', { count: selectedUsers.length })}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
