import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  clearProfileSyncRecord,
  computeTokenFingerprint,
  decodeJwtUserCached,
  getJwtDecodeCount,
  hasFreshProfileSync,
  InitialAuthProvider,
  PROFILE_SYNC_TTL_MS,
  resetJwtDecodeCache,
  resolveAuthViewer,
  useAuthViewer,
  writeProfileSyncRecord,
} from '@/hooks/useAuthViewer';

import {
  buildMemberByIdMap,
  resolveMessageSenderDisplayName,
  resolveMessageSenderOriginalIdentity,
} from '@/components/chat/chatCoreHelpers';
import {
  computeMessageOffsetTop,
  computeVirtualWindowRange,
  estimateMessageHeightPx,
  MESSAGE_WINDOW_THRESHOLD,
} from '@/components/chat/messenger/useMessageWindowing';
import ChatMessageItem from '@/components/chat/shared/ChatMessageItem';

import { createCallExternalStore } from '@/providers/call/callExternalStore';
import type { ICallActionsContextValue } from '@/providers/call/types';
import { createChatExternalStore } from '@/providers/chat/chatExternalStore';
import type { IChatActionsContextValue } from '@/providers/chat/types';
import { createNotificationExternalStore } from '@/providers/notificationExternalStore';

import type {
  IChatConversation,
  IChatMessage,
  IChatParticipant,
} from '@/types/model/chat';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function makeFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

function installMockStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  (globalThis as { window?: unknown }).window = {
    localStorage: mockStorage,
    sessionStorage: mockStorage,
  };
  return store;
}

const originalWindow = (globalThis as { window?: unknown }).window;

afterEach(() => {
  resetJwtDecodeCache();
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

function createStubChatActions(): IChatActionsContextValue {
  const noop = () => {};
  const noopAsync = async () => null;
  return {
    getConversations: () => [],
    setActiveConversationId: noop,
    setDockView: noop,
    showChatNotice: noop,
    clearChatNotice: noop,
    refreshConversations: async () => {},
    loadMessages: async () => ({ conversation: null, status: 'ok' }),
    loadOlderMessages: async () => 0,
    loadMessagesAround: async () => false,
    retryFailedMessage: async () => {},
    dismissFailedMessage: noop,
    sendMessage: noopAsync,
    sendStickerMessage: noopAsync,
    sendAttachmentsMessage: noopAsync,
    toggleMessageReaction: noopAsync,
    markRead: async () => {},
    openDirectChat: noopAsync,
    createGroup: noopAsync,
    addGroupMembers: noopAsync,
    uploadGroupAvatar: noopAsync,
    removeGroupAvatar: noopAsync,
    updateMemberNickname: noopAsync,
    openDock: noop,
    closeDock: noop,
    openForwardModal: noop,
    closeForwardModal: noop,
    forwardPost: noopAsync,
    dmPostAuthor: noopAsync,
    subscribeCallEvents: () => noop,
    subscribeCallResync: () => noop,
  };
}

function createStubCallActions(): ICallActionsContextValue {
  const noop = () => {};
  const noopAsync = async () => {};
  return {
    startCall: noopAsync,
    joinCall: noopAsync,
    acceptIncomingCall: noopAsync,
    declineIncomingCall: noopAsync,
    leaveCall: noopAsync,
    endCallForAll: noopAsync,
    toggleMic: noopAsync,
    toggleCam: noopAsync,
    toggleScreenShare: noopAsync,
    switchDevice: noopAsync,
    refreshDevices: noopAsync,
    resumeAudioPlayback: noopAsync,
    setMinimized: noop,
    clearCallNotice: noop,
    clearSessionWarning: noop,
    dismissErrorSession: noop,
    retryErrorSession: noopAsync,
    canEndCallForAll: () => false,
    refreshActiveCalls: noopAsync,
  };
}

function createMockMessages(count: number): IChatMessage[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `msg-${idx}`,
    conversationId: 'conv-1',
    sender: {
      id: idx % 2 === 0 ? 'user-1' : 'user-2',
      username: idx % 2 === 0 ? 'alice' : 'bob',
      fullName: idx % 2 === 0 ? 'Alice' : 'Bob',
      avatarUrl: '',
    },
    content: `Message number ${idx}`,
    createdAt: new Date(1700000000000 + idx * 1000).toISOString(),
  }));
}

describe('Shared AuthViewerContext single-decode & profile freshness cache', () => {
  it('decodes a given JWT at most once across 9 PostBlog-style consumers and shares context', () => {
    resetJwtDecodeCache();
    const uid = '01950f0a-7c90-7000-8000-000000000001';
    const token = makeFakeJwt({ user: { id: uid, username: 'hieulm' } });

    for (let i = 0; i < 9; i += 1) {
      const viewer = resolveAuthViewer({
        mounted: true,
        initialAuth: { isAuthenticated: false, userId: null, username: '' },
        accessToken: token,
      });
      assert.equal(viewer.isAuthenticated, true);
      assert.equal(viewer.userId, uid);
      assert.equal(viewer.username, 'hieulm');
    }
    assert.equal(
      getJwtDecodeCount(),
      1,
      '9 viewer resolutions with the same JWT must decode exactly once',
    );

    // Switching to a second token decodes once more
    const nextToken = makeFakeJwt({
      user: { id: uid, username: 'hieulm-2' },
    });
    assert.equal(decodeJwtUserCached(nextToken)?.username, 'hieulm-2');
    assert.equal(getJwtDecodeCount(), 2);

    // 9 React consumers inside InitialAuthProvider receive shared context cleanly on SSR
    const seenUsernames: string[] = [];
    function CardConsumer() {
      const viewer = useAuthViewer();
      seenUsernames.push(viewer.username);
      return React.createElement('span', null, viewer.username);
    }

    const html = renderToStaticMarkup(
      React.createElement(
        InitialAuthProvider,
        {
          value: {
            isAuthenticated: true,
            userId: uid,
            username: 'hieulm',
          },
        },
        React.createElement(
          'div',
          null,
          Array.from({ length: 9 }, (_, idx) =>
            React.createElement(CardConsumer, { key: idx }),
          ),
        ),
      ),
    );
    assert.equal(seenUsernames.length, 9);
    assert.ok(seenUsernames.every((u) => u === 'hieulm'));
    assert.ok(html.includes('hieulm'));
  });

  it('skips redundant profile fetches within TTL and invalidates on token change or logout', () => {
    installMockStorage();
    const uid = '01950f0a-7c90-7000-8000-000000000001';
    const tokenA = makeFakeJwt({ user: { id: uid, username: 'hieulm' } });
    const tokenB = makeFakeJwt({
      user: { id: uid, username: 'hieulm' },
      iat: 999999,
    });
    const t0 = 1_700_000_000_000;

    assert.equal(hasFreshProfileSync(uid, 'hieulm', tokenA, t0), false);
    assert.notEqual(
      computeTokenFingerprint(tokenA),
      computeTokenFingerprint(tokenB),
    );

    writeProfileSyncRecord(uid, 'hieulm', tokenA, t0);
    assert.equal(hasFreshProfileSync(uid, 'hieulm', tokenA, t0 + 60_000), true);
    // Different token invalidates freshness
    assert.equal(
      hasFreshProfileSync(uid, 'hieulm', tokenB, t0 + 60_000),
      false,
    );
    // Expired TTL invalidates freshness
    assert.equal(
      hasFreshProfileSync(uid, 'hieulm', tokenA, t0 + PROFILE_SYNC_TTL_MS + 1),
      false,
    );

    clearProfileSyncRecord();
    assert.equal(hasFreshProfileSync(uid, 'hieulm', tokenA, t0 + 1000), false);
  });
});

describe('Zero-double-render sliced external stores (Chat, Call, Notification)', () => {
  it('keeps the chat state used for hydration equal to the server render after the client syncs', () => {
    const store = createChatExternalStore(createStubChatActions(), {
      mounted: false,
      isAuthenticated: true,
      currentUserId: 'user-1',
      currentUsername: 'alice',
      conversationsLoading: true,
    });
    const atCreation = { ...store.serverSnapshots };
    assert.equal(atCreation.conversations, store.getConversationsSnapshot());

    store.syncAuthIdentity({
      mounted: true,
      isAuthenticated: true,
      currentUserId: 'user-1',
      currentUsername: 'alice',
    });
    store.setTotalUnread(3);
    store.setDockOpen(true);

    assert.equal(store.getConversationsSnapshot().mounted, true);
    assert.equal(store.getDockSnapshot().dockOpen, true);
    assert.equal(store.serverSnapshots.conversations.mounted, false);
    assert.equal(store.serverSnapshots.meta.mounted, false);
    assert.equal(store.serverSnapshots.totalUnread, 0);
    assert.equal(store.serverSnapshots.dock.dockOpen, false);
    assert.deepEqual({ ...store.serverSnapshots }, atCreation);

    // Passing the live getter as the server snapshot is what caused React #418.
    const providerSrc = readRepoFile('src/providers/ChatProvider.tsx');
    const reused = Array.from(
      providerSrc.matchAll(/store\.(get\w+Snapshot),\s+store\.\1,/g),
      (match) => match[1],
    );
    assert.deepEqual(reused, ['getActionsSnapshot']);
  });

  it('isolates Chat presence ticks from messages, dock, meta, and conversations and batches into 1 render pass', () => {
    const store = createChatExternalStore(createStubChatActions(), {
      mounted: true,
      isAuthenticated: true,
      currentUserId: 'user-1',
      currentUsername: 'alice',
      conversationsLoading: false,
    });

    const counts = {
      meta: 0,
      unread: 0,
      dock: 0,
      presence: 0,
      conversations: 0,
      messages: 0,
      actions: 0,
      all: 0,
    };
    store.subscribe('meta', () => {
      counts.meta += 1;
    });
    store.subscribe('unread', () => {
      counts.unread += 1;
    });
    store.subscribe('dock', () => {
      counts.dock += 1;
    });
    store.subscribe('presence', () => {
      counts.presence += 1;
    });
    store.subscribe('conversations', () => {
      counts.conversations += 1;
    });
    store.subscribe('messages', () => {
      counts.messages += 1;
    });
    store.subscribe('actions', () => {
      counts.actions += 1;
    });
    store.subscribe('all', () => {
      counts.all += 1;
    });

    // Presence update MUST notify ONLY presence (and compat 'all'), never composer/messages/dock/meta
    store.setPresenceByUserId({
      'user-2': {
        userId: 'user-2',
        isOnline: true,
        onlineClients: ['web'],
        lastSeenAt: null,
      },
    });
    assert.equal(counts.presence, 1);
    assert.equal(counts.all, 1);
    assert.equal(counts.meta, 0);
    assert.equal(counts.dock, 0);
    assert.equal(counts.conversations, 0);
    assert.equal(counts.messages, 0);
    assert.equal(counts.actions, 0);

    // Message update MUST notify ONLY messages (and compat 'all')
    store.setMessagesByConversation({
      'conv-1': createMockMessages(2),
    });
    assert.equal(counts.messages, 1);
    assert.equal(counts.all, 2);
    assert.equal(counts.presence, 1);
    assert.equal(counts.dock, 0);
    assert.equal(counts.meta, 0);

    // Batched multi-field SSE update emits at most 1 notification per subscribed slice
    store.batch(() => {
      store.setTotalUnread(5);
      store.setIsConnected(true);
      store.setDockOpen(true);
    });
    assert.equal(counts.dock, 1);
    assert.equal(counts.meta, 1);
    assert.equal(counts.unread, 1);
    assert.equal(counts.all, 3);
    assert.equal(store.getDockSnapshot().dockOpen, true);
    assert.equal(store.getMetaSnapshot().totalUnread, 5);
    assert.equal(store.getTotalUnreadSnapshot(), 5);
  });

  it('isolates Call overlay trigger boolean from background activeCallsByConversation updates', () => {
    const store = createCallExternalStore(createStubCallActions());
    let overlayNotifies = 0;
    let dirNotifies = 0;
    store.subscribe('overlay', () => {
      overlayNotifies += 1;
    });
    store.subscribe('directory', () => {
      dirNotifies += 1;
    });

    const sampleCall = {
      id: 'call-1',
      conversationId: 'conv-1',
      conversationKind: 'direct' as const,
      conversationTitle: 'Bob',
      roomName: 'call-room-1',
      callType: 'audio' as const,
      status: 'ringing' as const,
      initiator: { id: 'u2', username: 'bob', fullName: 'Bob', avatarUrl: '' },
      participants: [],
      activeParticipantCount: 1,
      startedAt: new Date().toISOString(),
    };

    // Active call banner update in another conversation must NOT mount CallOverlayRoot
    store.setActiveCallsByConversation({ 'conv-1': sampleCall });
    assert.equal(dirNotifies, 1);
    assert.equal(overlayNotifies, 0);
    assert.equal(store.getHasOverlaySnapshot(), false);

    // Incoming call flips overlay boolean once
    store.setIncomingCall(sampleCall);
    assert.equal(overlayNotifies, 1);
    assert.equal(store.getHasOverlaySnapshot(), true);

    // Clearing incoming call flips overlay back to false once
    store.setIncomingCall(null);
    assert.equal(overlayNotifies, 2);
    assert.equal(store.getHasOverlaySnapshot(), false);
  });

  it('isolates Notification unreadCount slice from loading and SSE connection state', () => {
    const store = createNotificationExternalStore({
      mounted: true,
      isAuthenticated: true,
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      isMarkingAll: false,
      sseConnected: false,
      fetchNotifications: async () => {},
      openNotification: async () => {},
      markAllRead: async () => {},
    });

    let unreadNotifies = 0;
    let stateNotifies = 0;
    store.subscribe('unread', () => {
      unreadNotifies += 1;
    });
    store.subscribe('state', () => {
      stateNotifies += 1;
    });

    store.setIsLoading(true);
    store.setSseConnected(true);
    assert.equal(unreadNotifies, 0);
    assert.equal(stateNotifies, 2);

    store.setUnreadCount(4);
    assert.equal(unreadNotifies, 1);
    assert.equal(store.getUnreadCountSnapshot(), 4);
  });
});

describe('ChatMessageItem memoization, O(1) member lookup, and Messenger windowing', () => {
  it('resolves group nicknames and original identity via O(1) memberById Map', () => {
    const members: IChatParticipant[] = [
      {
        id: 'u1',
        username: 'alice',
        fullName: 'Alice Nguyen',
        avatarUrl: '',
        role: 'owner',
        nickname: 'Boss Alice',
      },
      {
        id: 'u2',
        username: 'bob',
        fullName: 'Bob Tran',
        avatarUrl: '',
        role: 'member',
        nickname: null,
      },
    ];
    const conv: Pick<IChatConversation, 'kind' | 'members'> = {
      kind: 'group',
      members,
    };
    const memberById = buildMemberByIdMap(members);
    assert.equal(memberById.size, 2);

    const msgFromAlice = {
      sender: { id: 'u1', username: 'alice', fullName: 'Alice', avatarUrl: '' },
    };
    assert.equal(
      resolveMessageSenderDisplayName(msgFromAlice, conv, 'Member', memberById),
      'Boss Alice',
    );
    assert.equal(
      resolveMessageSenderOriginalIdentity(msgFromAlice, conv, memberById),
      'Alice Nguyen (@alice)',
    );

    // ChatMessageItem must remain wrapped in React.memo
    assert.equal(
      (ChatMessageItem as unknown as { $$typeof?: symbol }).$$typeof,
      Symbol.for('react.memo'),
    );
  });

  it('windows long message lists (> 40 msgs) cleanly while preserving bottom anchor, scroll range, and quote-jump pins', () => {
    const shortList = createMockMessages(MESSAGE_WINDOW_THRESHOLD);
    const shortRange = computeVirtualWindowRange({
      messages: shortList,
      measuredHeights: new Map(),
      scrollTop: 0,
      viewportHeight: 600,
      hasUserScrolled: false,
    });
    assert.equal(shortRange.enabled, false);
    assert.equal(shortRange.startIndex, 0);
    assert.equal(shortRange.endIndex, MESSAGE_WINDOW_THRESHOLD - 1);

    // 120-message thread anchors initially to tail without mounting all 120 bubbles
    const longList = createMockMessages(120);
    const initialRange = computeVirtualWindowRange({
      messages: longList,
      measuredHeights: new Map(),
      scrollTop: 0,
      viewportHeight: 600,
      hasUserScrolled: false,
    });
    assert.equal(initialRange.enabled, true);
    assert.equal(initialRange.endIndex, 119);
    assert.ok(
      initialRange.endIndex - initialRange.startIndex + 1 <= 40,
      'Initial tail window must bound mounted messages',
    );
    assert.ok(initialRange.topSpacerPx > 0);
    assert.equal(initialRange.bottomSpacerPx, 0);

    // Scrolled near top mounts head slice with bottom spacer > 0
    const topRange = computeVirtualWindowRange({
      messages: longList,
      measuredHeights: new Map(),
      scrollTop: 100,
      viewportHeight: 600,
      hasUserScrolled: true,
    });
    assert.equal(topRange.startIndex, 0);
    assert.equal(topRange.topSpacerPx, 0);
    assert.ok(topRange.bottomSpacerPx > 0);

    // Quote jump pin guarantees target message is included in rendered slice
    const jumpTargetIdx = 12;
    const pinnedRange = computeVirtualWindowRange({
      messages: longList,
      measuredHeights: new Map(),
      scrollTop: computeMessageOffsetTop(longList, new Map(), jumpTargetIdx),
      viewportHeight: 600,
      hasUserScrolled: true,
      pinnedIndices: [jumpTargetIdx],
    });
    assert.ok(
      pinnedRange.startIndex <= jumpTargetIdx &&
        pinnedRange.endIndex >= jumpTargetIdx,
    );

    // Measured heights override default estimates accurately
    const customHeights = new Map<string, number>([['msg-0', 200]]);
    assert.equal(computeMessageOffsetTop(longList, customHeights, 1), 200);
    assert.equal(
      computeMessageOffsetTop(longList, customHeights, 2),
      200 + estimateMessageHeightPx(longList[1]),
    );
  });
});

describe('Lazy Dock/Call/Emoji/Lightbox boundaries & runtime perf invariants', () => {
  it('generates core CSS for every component MainLayout renders without lazy loading', () => {
    // routes-extra.css is not loaded on `/`, so a component missing here renders unstyled there.
    const coreConfig = readRepoFile('src/styles/tailwind.css');
    const eagerFiles = Array.from(
      readRepoFile('src/layouts/MainLayout.tsx').matchAll(
        /^import .* from '@\/((?:components|templates)\/[^']+)';$/gm,
      ),
      (match) => `../${match[1]}.tsx`,
    );
    assert.ok(
      eagerFiles.includes('../components/chat/dock/DockCollapsedFab.tsx'),
    );
    for (const file of eagerFiles) {
      assert.ok(coreConfig.includes(`'${file}'`), `${file} missing in core CSS`);
    }
  });

  it('keeps routes-extra.css a superset of the core utilities', () => {
    // It loads after app.css: a base class repeated here without its responsive
    // variant would override that variant on every shared component.
    const extraCss = readRepoFile('src/styles/routes-extra.css');
    const excluded = Array.from(
      extraCss.matchAll(/^@source not (.+);$/gm),
      (match) => match[1],
    );
    assert.match(extraCss, /^@source '\.\.';$/m);
    assert.deepEqual(excluded, ["'../**/*.test.{ts,tsx}'"]);
    const coreCssSources = readRepoFile('src/styles/tailwind.css').matchAll(
      /^@source '(\.\/[^']+\.css)';$/gm,
    );
    for (const [, file] of coreCssSources) {
      assert.ok(extraCss.includes(`@source '${file}';`), `${file} missing`);
    }
  });

  it('enforces lazy Dock, Call, Emoji Picker, and Media Lightbox boundaries and zero double-render bridges', () => {
    const mainLayoutSrc = readRepoFile('src/layouts/MainLayout.tsx');
    assert.match(mainLayoutSrc, /DockCollapsedFab/);
    assert.match(mainLayoutSrc, /useHasCallOverlay/);
    assert.match(mainLayoutSrc, /if \(!dockOpen\)/);

    const composerSrc = readRepoFile('src/components/chat/ChatComposer.tsx');
    assert.match(composerSrc, /lazy\(\s*\(\)\s*=>\s*import\(['"]@\/components\/chat\/ChatInlineEmojiStickerTray['"]\)/);

    const reactionsSrc = readRepoFile(
      'src/components/chat/ChatMessageReactions.tsx',
    );
    assert.equal(
      /emojiCatalog/.test(reactionsSrc),
      false,
      'ChatMessageReactions must not statically import the 391-emoji catalog',
    );
    assert.match(reactionsSrc, /lazy\(\s*\(\)\s*=>\s*import\(['"]@\/components\/chat\/ChatEmojiPickerPopover['"]\)/);

    for (const file of [
      'src/components/chat/ChatMessageAttachments.tsx',
      'src/components/chat/ChatAttachmentComposerStrip.tsx',
      'src/components/chat/MessengerWorkspace.tsx',
    ]) {
      const src = readRepoFile(file);
      assert.match(
        src,
        /lazy\(\s*\(\)\s*=>\s*import\(['"]@\/components\/chat\/ChatMediaViewerModal['"]\)/,
        `${file} must lazy-load ChatMediaViewerModal`,
      );
    }

    // Zero inline arrow wrappers defeating React.memo(ChatMessageItem)
    const workspaceSrc = readRepoFile(
      'src/components/chat/MessengerWorkspace.tsx',
    );
    assert.equal(
      /onRetryFailedMessage=\{\(/.test(workspaceSrc),
      false,
      'MessengerWorkspace must not pass inline arrow for onRetryFailedMessage',
    );
    assert.equal(
      /onToggleMessageReaction=\{\(/.test(workspaceSrc),
      false,
      'MessengerWorkspace must not pass inline arrow for onToggleMessageReaction',
    );

    const dockSrc = readRepoFile('src/components/chat/BlogChatRightDock.tsx');
    assert.equal(
      /onRetryFailedMessage=\{\(/.test(dockSrc),
      false,
      'BlogChatRightDock must not pass inline arrow for onRetryFailedMessage',
    );

    // Zero useEffect(() => onStore/onDirectory/onBridge) double-render bridges
    const chatImplSrc = readRepoFile('src/providers/ChatProviderImpl.tsx');
    assert.equal(/onStore\(/.test(chatImplSrc), false);
    assert.equal(/onMeta\(/.test(chatImplSrc), false);

    const callImplSrc = readRepoFile('src/providers/CallProviderImpl.tsx');
    assert.equal(/onDirectory\(/.test(callImplSrc), false);
    assert.equal(/onSession\(/.test(callImplSrc), false);

    const notifImplSrc = readRepoFile(
      'src/providers/NotificationProviderImpl.tsx',
    );
    assert.equal(/onBridge\(/.test(notifImplSrc), false);

    // Unified PostBlog cover srcSet/sizes across priority and grid cards (zero duplicate mobile cover download)
    const postBlogSrc = readRepoFile('src/components/post-blog.tsx');
    assert.equal(
      /priority && !useRawCoverFallback \? coverImage\.srcSet/.test(
        postBlogSrc,
      ),
      false,
      'PostBlog must emit consistent srcSet for non-priority cards too',
    );
  });

  it('keeps all modified and newly created runtime files <= 1,000 lines with zero em/en dashes', () => {
    const files = [
      'src/layouts/MainLayout.tsx',
      'src/templates/Header.tsx',
      'src/hooks/useAuthViewer.ts',
      'src/components/post-blog.tsx',
      'src/components/chat/dock/DockCollapsedFab.tsx',
      'src/components/chat/dock/DockMessageItem.tsx',
      'src/components/chat/dock/DockThreadView.tsx',
      'src/components/chat/BlogChatRightDock.tsx',
      'src/components/chat/chatCoreHelpers.ts',
      'src/components/chat/chatHelpers.ts',
      'src/components/chat/shared/stickerLite.ts',
      'src/components/chat/shared/ChatMessageItem.tsx',
      'src/components/chat/picker/ChatEmojiStickerPanel.tsx',
      'src/components/chat/ChatEmojiPickerPopover.tsx',
      'src/components/chat/ChatInlineEmojiStickerTray.tsx',
      'src/components/chat/ChatComposer.tsx',
      'src/components/chat/ChatMessageReactions.tsx',
      'src/components/chat/ChatMessageAttachments.tsx',
      'src/components/chat/ChatAttachmentComposerStrip.tsx',
      'src/components/chat/composer/useComposerViewport.ts',
      'src/components/chat/messenger/useMessageWindowing.ts',
      'src/components/chat/messenger/MessengerMessageList.tsx',
      'src/components/chat/messenger/MessengerSidebar.tsx',
      'src/components/chat/messenger/MessengerThreadHeader.tsx',
      'src/components/chat/messenger/MessengerInfoPane.tsx',
      'src/components/chat/messenger/useMessengerController.ts',
      'src/components/chat/MessengerWorkspace.tsx',
      'src/providers/ChatProvider.tsx',
      'src/providers/ChatProviderImpl.tsx',
      'src/providers/chat/chatExternalStore.ts',
      'src/providers/chat/runtimeHelpers.ts',
      'src/providers/chat/interactiveHelpers.ts',
      'src/providers/chat/ChatInteractiveActionsRuntime.tsx',
      'src/providers/CallProvider.tsx',
      'src/providers/CallProviderImpl.tsx',
      'src/providers/call/callExternalStore.ts',
      'src/providers/call/CallSignalingBridge.tsx',
      'src/providers/NotificationProvider.tsx',
      'src/providers/NotificationProviderImpl.tsx',
      'src/providers/notificationExternalStore.ts',
      'src/providers/NotificationToastStack.tsx',
    ];

    for (const rel of files) {
      const content = readRepoFile(rel);
      const lineCount = content.split(/\r?\n/).length;
      assert.ok(
        lineCount <= 1000,
        `${rel} exceeded 1,000-line ceiling (${lineCount} lines)`,
      );
      assert.equal(
        /[\u2013\u2014]/.test(content),
        false,
        `Unexpected en/em dash found in ${rel}`,
      );
    }
  });
});
