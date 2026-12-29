'use client';

import { useEffect, useRef, useState } from 'react';

import {
  type ChatTranslateFn,
  getConversationDisplayTitle,
} from '@/components/chat/chatHelpers';

import { searchChatUsersRequest } from '@/requests/chat';

import type { IChatConversation, IChatUserDirectory } from '@/types/model/chat';

export type ChatConversationFilter = 'all' | 'group' | 'unread';

export function filterChatConversations(
  conversations: IChatConversation[],
  filter: ChatConversationFilter,
  searchQuery: string,
  t: ChatTranslateFn,
): IChatConversation[] {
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
}

export interface UseDebouncedChatUserSearchParams {
  enabled: boolean;
  query: string;
  limit?: number;
  debounceMs?: number;
  allowEmptyQuery?: boolean;
  excludeUserIds?: Set<string> | string | null;
}

export interface UseDebouncedChatUserSearchResult {
  users: IChatUserDirectory[];
  loading: boolean;
  clearUsers: () => void;
}

const DEFAULT_DEBOUNCE_MS = 220;

export function useDebouncedChatUserSearch({
  enabled,
  query,
  limit = 20,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  allowEmptyQuery = false,
  excludeUserIds,
}: UseDebouncedChatUserSearchParams): UseDebouncedChatUserSearchResult {
  const [users, setUsers] = useState<IChatUserDirectory[]>([]);
  const [loading, setLoading] = useState(false);
  const excludeRef = useRef(excludeUserIds);
  excludeRef.current = excludeUserIds;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    const trimmed = query.trim();
    if (!allowEmptyQuery && !trimmed) {
      setUsers([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchChatUsersRequest(trimmed, limit);
        if (!cancelled) {
          const list = Array.isArray(res?.users) ? res.users : [];
          const excluded = excludeRef.current;
          const filtered = list.filter((u) => {
            if (!excluded) return true;
            if (typeof excluded === 'string') return u.id !== excluded;
            return !excluded.has(u.id);
          });
          setUsers(filtered);
        }
      } catch {
        if (!cancelled) setUsers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, debounceMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [allowEmptyQuery, debounceMs, enabled, limit, query]);

  return {
    users,
    loading,
    clearUsers: () => setUsers([]),
  };
}
