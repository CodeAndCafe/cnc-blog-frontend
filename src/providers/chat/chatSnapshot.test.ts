import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CHAT_SNAPSHOT_MAX_AGE_MS,
  CHAT_SNAPSHOT_MAX_CHARS,
  dropDisconnectedHistory,
  isThreadCurrent,
  parseChatSnapshot,
  serializeChatSnapshot,
} from './chatSnapshot';
import { clearChatSnapshots } from './chatSnapshotStorage';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

const at = (second: number) =>
  new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();
const msg = (
  id: string,
  second: number,
  extra: Partial<IChatMessage> = {},
): IChatMessage => ({
  id,
  conversationId: 'c1',
  sender: { id: 'u1', username: 'u1', fullName: 'U1', avatarUrl: '' },
  content: 'hi',
  createdAt: at(second),
  ...extra,
});
const conv = (id: string): IChatConversation => ({
  id,
  kind: 'direct',
  title: id,
  members: [
    {
      id: 'u1',
      username: 'u1',
      fullName: 'U1',
      avatarUrl: '',
      role: 'member',
      isOnline: true,
    },
  ],
  memberCount: 1,
  unreadCount: 0,
  lastMessagePreview: '',
  lastMessageAt: at(5),
  createdAt: at(0),
  updatedAt: at(5),
});

describe('chat snapshot', () => {
  it('round-trips data without presence or unsent messages', () => {
    const raw = serializeChatSnapshot(
      {
        conversations: [conv('c1')],
        totalUnread: 2,
        messages: { c1: [msg('m1', 1), msg('m2', 2, { sendStatus: 'failed' })] },
      },
      1000,
    );
    const snapshot = parseChatSnapshot(raw, 2000);
    assert.equal(snapshot?.totalUnread, 2);
    assert.deepEqual(
      snapshot?.messages.c1.map((m) => m.id),
      ['m1'],
    );
    assert.equal(snapshot?.conversations[0].members[0].isOnline, undefined);
  });

  it('rejects expired or malformed data', () => {
    const raw = serializeChatSnapshot(
      { conversations: [conv('c1')], totalUnread: 0, messages: {} },
      1000,
    );
    assert.equal(parseChatSnapshot(raw, 1001 + CHAT_SNAPSHOT_MAX_AGE_MS), null);
    assert.equal(parseChatSnapshot('{broken', 2000), null);
  });

  it('drops the least recent threads to fit the size limit', () => {
    const conversations = Array.from({ length: 8 }, (_, i) => conv(`c${i}`));
    const messages = Object.fromEntries(
      conversations.map((c) => [
        c.id,
        Array.from({ length: 30 }, (_, i) =>
          msg(`${c.id}-${i}`, i, { content: 'y'.repeat(4000) }),
        ),
      ]),
    );
    const raw = serializeChatSnapshot(
      { conversations, totalUnread: 0, messages },
      1000,
    );
    assert.ok(raw && raw.length <= CHAT_SNAPSHOT_MAX_CHARS);
    const snapshot = parseChatSnapshot(raw, 2000);
    assert.equal(snapshot?.conversations.length, 8);
    assert.ok(snapshot?.messages.c0);
    assert.equal(snapshot?.messages.c7, undefined);
  });

  it('detects whether a cached thread is current', () => {
    assert.equal(isThreadCurrent(conv('c1'), [msg('m1', 5)]), true);
    assert.equal(isThreadCurrent(conv('c1'), [msg('m1', 4)]), false);
    assert.equal(isThreadCurrent(conv('c1'), undefined), false);
  });

  it('drops only history that no longer connects to the latest page', () => {
    const cached = [msg('m1', 1), msg('m2', 2)];
    assert.deepEqual(dropDisconnectedHistory(cached, [msg('m9', 9)], true), []);
    assert.equal(dropDisconnectedHistory(cached, [msg('m9', 9)], false), cached);
    assert.equal(
      dropDisconnectedHistory(cached, [msg('m2', 2), msg('m3', 3)], true),
      cached,
    );
  });

  it('clears saved chats on logout but nothing else', () => {
    const data: Record<string, string> = {
      cnc_chat_snapshot_v1_a: 'x',
      cnc_chat_snapshot_v1_b: 'x',
      theme: 'dark',
    };
    const removeItem = (key: string) => {
      delete data[key];
    };
    Object.defineProperty(data, 'removeItem', { value: removeItem });
    const scope = globalThis as unknown as { window?: unknown };
    const previous = scope.window;
    scope.window = { localStorage: data };
    try {
      clearChatSnapshots('a');
      assert.deepEqual(Object.keys(data), ['cnc_chat_snapshot_v1_a', 'theme']);
      clearChatSnapshots();
      assert.deepEqual(Object.keys(data), ['theme']);
    } finally {
      scope.window = previous;
    }
  });
});
