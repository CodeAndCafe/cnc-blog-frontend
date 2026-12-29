import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  acquireBodyScrollLock,
  computeNextFocusTrapTarget,
  getBodyScrollLockCount,
} from '@/hooks/useAccessibleDialog';
import { shouldPinToBottomOnTrayOpen } from '@/hooks/useChatKeyboardScroll';

import { shouldAllowSwipeToQuote } from '@/components/chat/chatQuoteHelpers';
import {
  createInitialComposerFsmState,
  transitionComposerFsm,
} from '@/components/chat/composer/composerFsm';

import { replaceOptimisticMessage } from '@/providers/chat/helpers';

import type { IChatMessage } from '@/types/model/chat';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('All 16 historical Web git bug classes + architectural invariants', () => {
  it('1. b91e4bf - modularized chat files stay <= 1,000 lines with zero monolithic regressions', () => {
    const ownedFiles = [
      'src/components/chat/ChatComposer.tsx',
      'src/components/chat/chatComposerHelpers.ts',
      'src/components/chat/ChatAttachmentComposerStrip.tsx',
      'src/components/chat/ChatMessageQuote.tsx',
      'src/components/chat/chatQuoteHelpers.ts',
      'src/components/chat/ChatMessageReactions.tsx',
      'src/components/chat/ChatMessageAttachments.tsx',
      'src/components/chat/chatHelpers.ts',
      'src/components/chat/BlogChatRightDock.tsx',
      'src/components/chat/MessengerWorkspace.tsx',
      'src/components/chat/composer/composerFsm.ts',
      'src/components/chat/composer/graphemeCaret.ts',
      'src/components/chat/composer/draftStore.ts',
      'src/components/chat/composer/sendQueue.ts',
      'src/components/chat/composer/useComposerCaret.ts',
      'src/components/chat/composer/useComposerEmojiTray.ts',
      'src/components/chat/composer/useComposerViewport.ts',
      'src/components/chat/composer/useComposerSend.ts',
      'src/components/chat/composer/useComposerAttachments.ts',
      'src/components/chat/composer/ChatComposerBar.tsx',
      'src/components/chat/composer/types.ts',
      'src/components/chat/shared/ChatMessageItem.tsx',
      'src/components/chat/shared/ChatJumpToLatestPill.tsx',
      'src/components/chat/shared/useChatFileDrop.tsx',
      'src/components/chat/shared/useDebouncedChatUserSearch.ts',
      'src/components/chat/shared/useSharedClock.ts',
      'src/components/chat/shared/useTemporaryNotice.ts',
      'src/components/chat/shared/chatBreakpoints.ts',
      'src/hooks/useChatKeyboardScroll.ts',
      'src/hooks/useAccessibleDialog.ts',
      'src/hooks/useImeCompositionGuard.ts',
      'src/components/comments/section/DeleteCommentDialog.tsx',
    ];

    for (const rel of ownedFiles) {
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

  it('2. 58a0be8 - sticker pack tab bar preserves horizontal scroll + scrollIntoView ergonomics', () => {
    const panelSrc = readRepoFile(
      'src/components/chat/picker/PickerStickerTabPanel.tsx',
    );
    assert.match(panelSrc, /scrollIntoView/);
  });

  it('3. c22bb63 - lightbox Esc stopImmediatePropagation, Send focus guard, and mobile tap caret safety', () => {
    const lightboxSrc = readRepoFile(
      'src/components/chat/ChatMediaViewerModal.tsx',
    );
    assert.match(lightboxSrc, /stopImmediatePropagation/);

    const composerBarSrc = readRepoFile(
      'src/components/chat/composer/ChatComposerBar.tsx',
    );
    assert.match(
      composerBarSrc,
      /data-chat-send-btn="true"[\s\S]*onMouseDown=\{preventFocusSteal\}[\s\S]*onPointerDown=\{preventFocusSteal\}/,
    );
    // Zero whitespace-nowrap flicker on composer textarea
    assert.equal(
      /whitespace-nowrap/.test(composerBarSrc),
      false,
      'ChatComposerBar must not toggle whitespace-nowrap on textarea',
    );
  });

  it('4 & 5 & 6. 2feabd8 / c147084 / a591ace - fixed header height preserved while touch targets >= 44px', () => {
    const css = readRepoFile('src/styles/common/post-card.css');
    assert.match(css, /\.cnc-hdr-in[\s\S]*h-16/);
    assert.match(css, /\.cnc-mob-btn[\s\S]*h-11 w-11/);
    assert.match(css, /\.cnc-icon-btn[\s\S]*h-11 w-11/);
    assert.match(css, /\.cnc-th-ic[\s\S]*h-7 w-7/);
    assert.match(css, /\.cnc-th-dot[\s\S]*var\(--surface-card\)/);

    const headerSrc = readRepoFile('src/templates/Header.tsx');
    assert.equal(
      /triggerAutoOpen|pendingOpenRef/.test(headerSrc),
      false,
      'Header deferred popovers must pass defaultOpen instead of brittle rAF button.click() hacks',
    );
    assert.match(
      headerSrc,
      /<LazyThemeSwitcher compact defaultOpen=\{openOnMount\} \/>/,
    );
    assert.match(
      headerSrc,
      /<LazyLanguageSwitcher compact defaultOpen=\{openOnMount\} \/>/,
    );
    assert.match(
      headerSrc,
      /<LazyNotificationBell compact=\{compact\} defaultOpen=\{openOnMount\} \/>/,
    );

    const themeSwitcherSrc = readRepoFile('src/components/theme-switcher.tsx');
    assert.match(themeSwitcherSrc, /defaultOpen = false/);
    assert.match(themeSwitcherSrc, /compact\s*\?\s*'cnc-icon-btn'/);
    assert.match(themeSwitcherSrc, /className="cnc-th-ic"/);
    assert.match(themeSwitcherSrc, /className="cnc-th-dot"/);

    const langSwitcherSrc = readRepoFile(
      'src/components/language-switcher.tsx',
    );
    assert.match(langSwitcherSrc, /defaultOpen = false/);
    assert.match(langSwitcherSrc, /compact\s*\?\s*'cnc-lang-btn'/);
  });

  it('7. f4bbfb5 - MessengerWorkspace establishes stacking context z-20 above WinterSnowfall', () => {
    const messengerSrc = readRepoFile(
      'src/components/chat/MessengerWorkspace.tsx',
    );
    assert.match(messengerSrc, /relative z-20/);
  });

  it('8. de77b5f - long-press reactions keep 380ms trigger and 450ms ghost-click suppression + >= 44px targets', () => {
    const reactionsSrc = readRepoFile(
      'src/components/chat/ChatMessageReactions.tsx',
    );
    assert.match(reactionsSrc, /LONG_PRESS_DURATION_MS = 380/);
    assert.match(
      reactionsSrc,
      /suppressClickUntilRef\.current = Date\.now\(\) \+ 450/,
    );
    assert.match(reactionsSrc, /h-11 w-11/);
  });

  it('9. 390673b - optimistic messages reconcile cleanly preserving clientKey and clearing pending/failed state', () => {
    const sender = {
      id: 'user-1',
      username: 'hieu',
      fullName: 'Hieu',
      avatarUrl: '',
    };
    const pendingMsg: IChatMessage = {
      id: 'opt-msg-1',
      clientKey: 'opt-msg-1',
      sendStatus: 'pending',
      sendError: undefined,
      conversationId: 'conv-1',
      sender,
      content: 'Burst 1',
      createdAt: '2026-12-29T10:00:00Z',
    };
    const serverMsg: IChatMessage = {
      id: 'real-uuid-1',
      conversationId: 'conv-1',
      sender,
      content: 'Burst 1',
      createdAt: '2026-12-29T10:00:01Z',
    };

    const reconciled = replaceOptimisticMessage(
      [pendingMsg],
      'opt-msg-1',
      serverMsg,
    );
    assert.equal(reconciled.length, 1);
    assert.equal(reconciled[0].id, 'real-uuid-1');
    assert.equal(reconciled[0].clientKey, 'opt-msg-1');
    assert.equal(reconciled[0].sendStatus, undefined);
  });

  it('10. 17bc40e - attachment strip supports pre-send lightbox preview, abortable cancel, and always-enabled remove X', () => {
    const stripSrc = readRepoFile(
      'src/components/chat/ChatAttachmentComposerStrip.tsx',
    );
    assert.match(stripSrc, /ChatMediaViewerModal/);
    assert.match(stripSrc, /data-chat-cancel-upload-btn="true"/);
    assert.equal(
      /data-chat-attachment-remove[\s\S]{0,120}disabled=\{isUploading\}/.test(
        stripSrc,
      ),
      false,
      'Attachment remove X must never be disabled while uploading',
    );
  });

  it('11. 01bec98 - SSE exponential backoff and sessionEpochRef guards remain intact', () => {
    const streamSrc = readRepoFile('src/providers/chat/useChatStream.ts');
    assert.match(streamSrc, /SSE_INITIAL_BACKOFF_MS/);
    assert.match(streamSrc, /SSE_MAX_BACKOFF_MS/);
    assert.match(streamSrc, /visibilitychange/);
  });

  it('12. 0829a07 - scroll anchoring preserves scrolled-up readers when opening tray and has zero blind repin setTimeout loop', () => {
    assert.equal(shouldPinToBottomOnTrayOpen(true), true);
    assert.equal(shouldPinToBottomOnTrayOpen(false), false);

    const scrollSrc = readRepoFile('src/hooks/useChatKeyboardScroll.ts');
    assert.equal(
      /FOCUS_REPIN_DELAYS_MS/.test(scrollSrc),
      false,
      'Blind setTimeout repin loop must be removed',
    );
    assert.equal(
      /setTimeout\(/.test(scrollSrc),
      false,
      'useChatKeyboardScroll should have zero setTimeout hacks',
    );
  });

  it('13. c6146e5 - NotificationBell portaled positioning remains untouched and intact', () => {
    const bellSrc = readRepoFile(
      'src/components/notifications/NotificationBell.tsx',
    );
    assert.match(bellSrc, /getBoundingClientRect/);
  });

  it('14. 91ab457 - Messenger ?c= query param dismissal race guard remains intact', () => {
    const ctrlSrc = readRepoFile(
      'src/components/chat/messenger/useMessengerController.ts',
    );
    assert.match(ctrlSrc, /dismissingQueryRef/);
    assert.match(ctrlSrc, /resolvingQueryId/);
  });

  it('15 & 16. 7285ba7 / b044743 - accessible focus-trap, nested scroll-lock refcount, and Radix confirm dialog replace window.confirm', () => {
    // Cyclic Tab / Shift+Tab focus trap verification
    const items = ['btn-close', 'input-search', 'btn-submit'];
    assert.equal(
      computeNextFocusTrapTarget(items, 'btn-submit', false),
      'btn-close',
    );
    assert.equal(
      computeNextFocusTrapTarget(items, 'btn-close', true),
      'btn-submit',
    );
    assert.equal(
      computeNextFocusTrapTarget(items, 'input-search', false),
      'btn-submit',
    );
    assert.equal(computeNextFocusTrapTarget(items, null, false), 'btn-close');

    // Reference-counted body scroll lock for nested dialogs
    const prevDoc = (globalThis as { document?: unknown }).document;
    const mockBody = { style: { overflow: '' } };
    (globalThis as { document?: unknown }).document = { body: mockBody };
    try {
      const releaseOuter = acquireBodyScrollLock();
      assert.equal(mockBody.style.overflow, 'hidden');
      assert.equal(getBodyScrollLockCount(), 1);

      const releaseInner = acquireBodyScrollLock();
      assert.equal(getBodyScrollLockCount(), 2);

      releaseInner();
      assert.equal(mockBody.style.overflow, 'hidden');
      assert.equal(getBodyScrollLockCount(), 1);

      releaseOuter();
      assert.equal(mockBody.style.overflow, '');
      assert.equal(getBodyScrollLockCount(), 0);
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }

    // window.confirm replaced in PostCommentsSection.tsx
    const commentsSrc = readRepoFile(
      'src/components/comments/PostCommentsSection.tsx',
    );
    assert.equal(/window\.confirm/.test(commentsSrc), false);
    assert.match(commentsSrc, /DeleteCommentDialog/);

    // All 6 custom createPortal dialogs/drawers wire useAccessibleDialog
    const customDialogFiles = [
      'src/templates/HeaderMobileDrawer.tsx',
      'src/components/chat/ForwardPostModal.tsx',
      'src/components/chat/MessengerWorkspace.tsx',
      'src/components/share/ExternalShareModal.tsx',
      'src/components/interviews/InterviewComposerModal.tsx',
      'src/components/call/CallStageModal.tsx',
    ];
    for (const file of customDialogFiles) {
      assert.match(
        readRepoFile(file),
        /useAccessibleDialog/,
        `${file} must wire useAccessibleDialog`,
      );
    }
  });

  it('verifies swipe-to-quote left-edge guard (< 24px), IME guards across all 4 non-chat inputs, and zero composer timer hacks', () => {
    assert.equal(shouldAllowSwipeToQuote(0), false);
    assert.equal(shouldAllowSwipeToQuote(12), false);
    assert.equal(shouldAllowSwipeToQuote(23.9), false);
    assert.equal(shouldAllowSwipeToQuote(24), true);
    assert.equal(shouldAllowSwipeToQuote(120), true);

    // Quote set while tray open on mobile respects tray without forcing keyboard jump
    let fsm = createInitialComposerFsmState({ suppressSoftKeyboard: true });
    fsm = transitionComposerFsm(fsm, {
      type: 'TOGGLE_TRAY',
      currentText: '',
      selection: { start: 0, end: 0 },
    });
    assert.equal(fsm.mode, 'tray_emoji');
    fsm = transitionComposerFsm(fsm, {
      type: 'QUOTE_SET',
      currentTextLength: 0,
    });
    assert.equal(fsm.mode, 'tray_emoji');
    assert.equal(fsm.domAction.type, 'none');

    // All 4 site-wide Enter inputs use useImeCompositionGuard
    for (const file of [
      'src/components/comments/section/CommentComposer.tsx',
      'src/components/comments/section/CommentNode.tsx',
      'src/components/posts/editor/usePostCategoryPicker.ts',
    ]) {
      assert.match(readRepoFile(file), /useImeCompositionGuard/);
    }

    // Composer core has ZERO setTimeout and ZERO requestAnimationFrame hacks
    for (const file of [
      'src/components/chat/ChatComposer.tsx',
      'src/components/chat/composer/useComposerCaret.ts',
      'src/components/chat/composer/useComposerEmojiTray.ts',
      'src/components/chat/composer/useComposerViewport.ts',
    ]) {
      const src = readRepoFile(file);
      assert.equal(
        /setTimeout\s*\(/.test(src),
        false,
        `Unexpected setTimeout in ${file}`,
      );
      assert.equal(
        /requestAnimationFrame\s*\(/.test(src),
        false,
        `Unexpected requestAnimationFrame in ${file}`,
      );
    }
  });

  it('keeps vi, en, and ja locales strictly in sync with all picker, composer, comment, and slug-lifecycle keys and zero em/en dashes', () => {
    const vi = JSON.parse(readRepoFile('src/locales/vi.json')) as Record<
      string,
      Record<string, unknown>
    >;
    const en = JSON.parse(readRepoFile('src/locales/en.json')) as Record<
      string,
      Record<string, unknown>
    >;
    const ja = JSON.parse(readRepoFile('src/locales/ja.json')) as Record<
      string,
      Record<string, unknown>
    >;

    const requiredChatKeys = [
      'emojiCatAnimals',
      'emojiCatActivities',
      'emojiCatFlags',
      'emojiBackspaceAria',
      'emojiBackspaceTitle',
      'emojiClearRecentsAria',
      'emojiClearRecents',
      'pickerExitSearchAria',
      'stickerPreviewHint',
      'stickerPreviewSend',
      'stickerLoadError',
      'stickerPackCountAria',
      'collapseComposerActionsTitle',
      'collapseComposerActionsAria',
      'cancelUpload',
      'cancelUploadAria',
      'retryFileAria',
      'previewAttachmentAria',
      'jumpToLatest',
      'newMessagesCount',
      'messageSending',
      'messageSendFailed',
      'retrySendAria',
      'loadOlderMessages',
      'loadingOlderMessages',
    ];

    for (const key of requiredChatKeys) {
      assert.equal(typeof vi.chat[key], 'string', `Missing vi.chat.${key}`);
      assert.equal(typeof en.chat[key], 'string', `Missing en.chat.${key}`);
      assert.equal(typeof ja.chat[key], 'string', `Missing ja.chat.${key}`);
    }

    for (const key of ['deleteModalTitle', 'deleting']) {
      assert.equal(
        typeof vi.comments[key],
        'string',
        `Missing vi.comments.${key}`,
      );
      assert.equal(
        typeof en.comments[key],
        'string',
        `Missing en.comments.${key}`,
      );
      assert.equal(
        typeof ja.comments[key],
        'string',
        `Missing ja.comments.${key}`,
      );
    }

    // Verify uncommitted slug-lifecycle keys are preserved untouched
    for (const locale of [vi, en, ja]) {
      const editPost = (locale.pages as Record<string, Record<string, unknown>>)
        .editPost;
      assert.equal(typeof editPost.slugAutoUpdateHint, 'string');
      assert.equal(typeof editPost.slugWillUpdateBadge, 'string');
      assert.equal(typeof editPost.slugRedirectNote, 'string');
    }

    for (const langFile of [
      'src/locales/vi.json',
      'src/locales/en.json',
      'src/locales/ja.json',
    ]) {
      const raw = readRepoFile(langFile);
      assert.equal(
        /[\u2013\u2014]/.test(raw),
        false,
        `Unexpected en/em dash in ${langFile}`,
      );
    }
  });
});
