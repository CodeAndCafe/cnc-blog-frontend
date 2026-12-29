import type { IPendingChatAttachment } from '@/components/chat/ChatAttachmentComposerStrip';

import { registerChatSessionCleanup } from '@/providers/chat/chatExternalStore';

import type { IChatReplyPreview } from '@/types/model/chat';

export const CHAT_DRAFTS_STORAGE_KEY = 'cnc_chat_drafts_v1';
const MAX_PERSISTED_DRAFTS = 50;

export interface IConversationDraftEntry {
  text: string;
  replyTo: IChatReplyPreview | null;
  updatedAt: number;
}

export type ConversationDraftMap = Record<string, IConversationDraftEntry>;

type DraftStoreListener = () => void;

let memoryDrafts: ConversationDraftMap | null = null;
let pendingAttachmentsMap: Record<string, IPendingChatAttachment[]> = {};
const listeners = new Set<DraftStoreListener>();
let storageListenerAttached = false;

function isValidReplyPreview(value: unknown): value is IChatReplyPreview {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<IChatReplyPreview>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.content === 'string' &&
    typeof candidate.createdAt === 'string' &&
    Boolean(candidate.sender) &&
    typeof candidate.sender === 'object'
  );
}

function sanitizeDraftMap(raw: unknown): ConversationDraftMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const entries: Array<[string, IConversationDraftEntry]> = [];
  for (const [convId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!convId || !val || typeof val !== 'object') continue;
    const item = val as Partial<IConversationDraftEntry>;
    const text = typeof item.text === 'string' ? item.text : '';
    const replyTo = isValidReplyPreview(item.replyTo) ? item.replyTo : null;
    if (!text && !replyTo) continue;
    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
        ? item.updatedAt
        : 0;
    entries.push([convId, { text, replyTo, updatedAt }]);
  }

  entries.sort((a, b) => b[1].updatedAt - a[1].updatedAt);
  const trimmed = entries.slice(0, MAX_PERSISTED_DRAFTS);
  const result: ConversationDraftMap = {};
  for (const [convId, entry] of trimmed) {
    result[convId] = entry;
  }
  return result;
}

function readFromStorage(): ConversationDraftMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CHAT_DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeDraftMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

function writeToStorage(map: ConversationDraftMap): void {
  if (typeof window === 'undefined') return;
  try {
    const keys = Object.keys(map);
    if (keys.length === 0) {
      window.localStorage.removeItem(CHAT_DRAFTS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CHAT_DRAFTS_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

function ensureLoaded(): ConversationDraftMap {
  if (memoryDrafts === null) {
    memoryDrafts = readFromStorage();
  }
  if (!storageListenerAttached && typeof window !== 'undefined') {
    storageListenerAttached = true;
    window.addEventListener('storage', (event: StorageEvent) => {
      if (event.key !== CHAT_DRAFTS_STORAGE_KEY) return;
      memoryDrafts = readFromStorage();
      notifyListeners();
    });
  }
  return memoryDrafts;
}

function notifyListeners(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Isolate listener errors
    }
  });
}

function commitDraftMap(next: ConversationDraftMap): void {
  const sanitized = sanitizeDraftMap(next);
  memoryDrafts = sanitized;
  writeToStorage(sanitized);
  notifyListeners();
}

export function getAllConversationDrafts(): ConversationDraftMap {
  return ensureLoaded();
}

export function getConversationDraft(
  conversationId: string | null | undefined,
): IConversationDraftEntry {
  if (!conversationId) {
    return { text: '', replyTo: null, updatedAt: 0 };
  }
  const map = ensureLoaded();
  return map[conversationId] ?? { text: '', replyTo: null, updatedAt: 0 };
}

export function setConversationDraftText(
  conversationId: string,
  text: string,
): void {
  if (!conversationId) return;
  const current = ensureLoaded();
  const prev = current[conversationId];
  const replyTo = prev?.replyTo ?? null;

  if (!text && !replyTo) {
    if (!prev) return;
    const next = { ...current };
    delete next[conversationId];
    commitDraftMap(next);
    return;
  }

  if (prev && prev.text === text) return;

  commitDraftMap({
    ...current,
    [conversationId]: {
      text,
      replyTo,
      updatedAt: Date.now(),
    },
  });
}

export function setConversationReplyTo(
  conversationId: string,
  replyTo: IChatReplyPreview | null,
): void {
  if (!conversationId) return;
  const current = ensureLoaded();
  const prev = current[conversationId];
  const text = prev?.text ?? '';

  if (!text && !replyTo) {
    if (!prev) return;
    const next = { ...current };
    delete next[conversationId];
    commitDraftMap(next);
    return;
  }

  if (prev && prev.replyTo?.id === replyTo?.id && Boolean(prev.replyTo) === Boolean(replyTo)) {
    return;
  }

  commitDraftMap({
    ...current,
    [conversationId]: {
      text,
      replyTo,
      updatedAt: Date.now(),
    },
  });
}

export function clearConversationDraft(
  conversationId: string,
  opts?: { keepReplyTo?: boolean },
): void {
  if (!conversationId) return;
  const current = ensureLoaded();
  const prev = current[conversationId];
  if (!prev) return;

  if (opts?.keepReplyTo && prev.replyTo) {
    commitDraftMap({
      ...current,
      [conversationId]: {
        text: '',
        replyTo: prev.replyTo,
        updatedAt: Date.now(),
      },
    });
    return;
  }

  const next = { ...current };
  delete next[conversationId];
  commitDraftMap(next);
}

export function getPendingAttachmentsStore(): Record<
  string,
  IPendingChatAttachment[]
> {
  return pendingAttachmentsMap;
}

export function getPendingAttachmentsForConversation(
  conversationId: string | null | undefined,
): IPendingChatAttachment[] {
  if (!conversationId) return [];
  return pendingAttachmentsMap[conversationId] ?? [];
}

export function setPendingAttachmentsForConversation(
  conversationId: string,
  updater: (prev: IPendingChatAttachment[]) => IPendingChatAttachment[],
): IPendingChatAttachment[] {
  const prevList = pendingAttachmentsMap[conversationId] ?? [];
  const nextList = updater(prevList);
  if (nextList === prevList) return prevList;
  if (nextList.length === 0) {
    if (conversationId in pendingAttachmentsMap) {
      const nextMap = { ...pendingAttachmentsMap };
      delete nextMap[conversationId];
      pendingAttachmentsMap = nextMap;
      notifyListeners();
    }
    return [];
  }
  pendingAttachmentsMap = {
    ...pendingAttachmentsMap,
    [conversationId]: nextList,
  };
  notifyListeners();
  return nextList;
}

export function clearAllConversationDrafts(): void {
  memoryDrafts = {};
  writeToStorage({});
  for (const list of Object.values(pendingAttachmentsMap)) {
    for (const item of list) {
      if (item.previewUrl && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(item.previewUrl);
        } catch {
          // Ignore revoke errors
        }
      }
    }
  }
  pendingAttachmentsMap = {};
  notifyListeners();
}

export function resetDraftStoreForTesting(): void {
  memoryDrafts = null;
  pendingAttachmentsMap = {};
  listeners.clear();
}

export function subscribeDraftStore(listener: DraftStoreListener): () => void {
  ensureLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

registerChatSessionCleanup(clearAllConversationDrafts);
