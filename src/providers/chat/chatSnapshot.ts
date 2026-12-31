import { CHAT_SNAPSHOT_PREFIX, clearChatSnapshots } from './chatSnapshotStorage';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

export const CHAT_SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60_000;
export const CHAT_SNAPSHOT_MAX_CHARS = 400_000;
const MAX_CONVERSATIONS = 30;
const MAX_THREADS = 8;
const MAX_MESSAGES_PER_THREAD = 30;

// Presence is only meaningful live, so it is never restored from disk.
const VOLATILE_KEYS = new Set(['isOnline', 'lastSeenAt', 'onlineClients']);

export interface IChatSnapshot {
  conversations: IChatConversation[];
  totalUnread: number;
  messages: Record<string, IChatMessage[]>;
}

const toTime = (value?: string | null): number => Date.parse(value || '') || 0;

export function serializeChatSnapshot(
  snapshot: IChatSnapshot,
  savedAt: number,
): string | null {
  const conversations = snapshot.conversations.slice(0, MAX_CONVERSATIONS);
  if (conversations.length === 0) return null;
  let threads = conversations
    .filter((conv) => (snapshot.messages[conv.id]?.length ?? 0) > 0)
    .slice(0, MAX_THREADS)
    .map((conv): [string, IChatMessage[]] => [
      conv.id,
      snapshot.messages[conv.id]
        .filter((msg) => !msg.sendStatus)
        .slice(-MAX_MESSAGES_PER_THREAD),
    ]);

  for (;;) {
    const raw = JSON.stringify(
      {
        v: 1,
        savedAt,
        conversations,
        totalUnread: snapshot.totalUnread,
        messages: Object.fromEntries(threads),
      },
      (key: string, value: unknown) =>
        VOLATILE_KEYS.has(key) ? undefined : value,
    );
    if (raw.length <= CHAT_SNAPSHOT_MAX_CHARS) return raw;
    if (threads.length === 0) return null;
    // Drop the least recent thread first
    threads = threads.slice(0, -1);
  }
}

export function parseChatSnapshot(
  raw: string | null,
  now: number,
): IChatSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as
      | (Partial<IChatSnapshot> & { v?: unknown; savedAt?: unknown })
      | null;
    if (
      !parsed ||
      parsed.v !== 1 ||
      typeof parsed.savedAt !== 'number' ||
      now < parsed.savedAt ||
      now - parsed.savedAt > CHAT_SNAPSHOT_MAX_AGE_MS ||
      !Array.isArray(parsed.conversations) ||
      !parsed.messages ||
      typeof parsed.messages !== 'object'
    ) {
      return null;
    }
    return {
      conversations: parsed.conversations,
      totalUnread:
        typeof parsed.totalUnread === 'number' ? parsed.totalUnread : 0,
      messages: parsed.messages,
    };
  } catch {
    return null;
  }
}

export function readChatSnapshot(userId: string): IChatSnapshot | null {
  try {
    return parseChatSnapshot(
      window.localStorage.getItem(`${CHAT_SNAPSHOT_PREFIX}${userId}`),
      Date.now(),
    );
  } catch {
    return null;
  }
}

export function writeChatSnapshot(
  userId: string,
  snapshot: IChatSnapshot,
): void {
  const raw = serializeChatSnapshot(snapshot, Date.now());
  if (!raw) return;
  clearChatSnapshots(userId);
  try {
    window.localStorage.setItem(`${CHAT_SNAPSHOT_PREFIX}${userId}`, raw);
  } catch {
    // Ignore quota or private-mode errors
  }
}

/** True when the cached thread already ends at the conversation's last message. */
export function isThreadCurrent(
  conversation: IChatConversation,
  cached: IChatMessage[] | undefined,
): boolean {
  if (!cached || cached.length === 0) return false;
  return (
    toTime(cached[cached.length - 1].createdAt) >=
    toTime(conversation.lastMessageAt)
  );
}

/**
 * Drops cached history that does not connect to a fresh latest page. Without this, a thread
 * that received more than one page of messages while the site was closed would hide a gap.
 */
export function dropDisconnectedHistory(
  existing: IChatMessage[],
  latestPage: IChatMessage[],
  hasMore: boolean,
): IChatMessage[] {
  if (!hasMore || latestPage.length === 0) return existing;
  const pageIds = new Set(latestPage.map((msg) => msg.id));
  if (existing.some((msg) => pageIds.has(msg.id))) return existing;
  const oldestTime = toTime(latestPage[0].createdAt);
  return existing.filter(
    (msg) => Boolean(msg.sendStatus) || toTime(msg.createdAt) >= oldestTime,
  );
}
