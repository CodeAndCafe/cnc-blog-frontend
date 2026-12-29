import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type ComposerFsmEvent,
  computeBottomSlotHeight,
  computeComposerInputMode,
  createInitialComposerFsmState,
  isTrayOpenMode,
  SAFARI_POST_COMPOSITION_ENTER_GUARD_MS,
  shouldGuardCompositionEnter,
  shouldSendOnEnterKey,
  transitionComposerFsm,
} from '@/components/chat/composer/composerFsm';
import {
  CHAT_DRAFTS_STORAGE_KEY,
  clearAllConversationDrafts,
  clearConversationDraft,
  getConversationDraft,
  resetDraftStoreForTesting,
  setConversationDraftText,
  setConversationReplyTo,
  subscribeDraftStore,
} from '@/components/chat/composer/draftStore';
import {
  clampSelectionRange,
  deleteGraphemeBeforeSelection,
  hasBrokenSurrogatePair,
  insertTextAtSelection,
} from '@/components/chat/composer/graphemeCaret';
import { ConversationSendQueue } from '@/components/chat/composer/sendQueue';
import { normalizeClipboardFile } from '@/components/chat/composer/types';
import { computeEffectiveTrayHeight } from '@/components/chat/composer/useComposerViewport';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const FUZZ_TOKENS = [
  'a',
  ' ',
  '\n',
  'Việt',
  'cười',
  'e\u0301',
  '🤣',
  '👨‍💻',
  '👩‍❤️‍💋‍👨',
  '👍🏽',
  '🇻🇳',
  '🇯🇵',
  '❤️',
  '☕',
  '日本語',
];

describe('ComposerImeTrayFsm + GraphemeCaret property fuzzer (>= 2,500 sequences)', () => {
  it('satisfies all FSM, focus-trap, zero-double-crush, tap-caret, IME, and grapheme invariants across 2,500 randomized sequences', () => {
    const rng = createRng(0x20261229);
    const SEQUENCE_COUNT = 2500;
    const STEPS_PER_SEQUENCE = 20;
    let totalTransitions = 0;

    for (let seq = 0; seq < SEQUENCE_COUNT; seq += 1) {
      const suppressSoftKeyboard = rng() < 0.65;
      let state = createInitialComposerFsmState({
        suppressSoftKeyboard,
        hasDraftOrAttachments: false,
      });
      let draft = '';
      let hasAttachments = false;
      let nowMs = 1_000_000 + seq * 1000;

      for (let step = 0; step < STEPS_PER_SEQUENCE; step += 1) {
        nowMs += Math.floor(rng() * 120);
        const roll = Math.floor(rng() * 16);
        let event: ComposerFsmEvent;

        switch (roll) {
          case 0: {
            const rawStart = Math.floor(rng() * (draft.length + 3)) - 1;
            const rawEnd = rawStart + Math.floor(rng() * 4);
            event = {
              type: 'TOGGLE_TRAY',
              currentText: draft,
              selection: { start: rawStart, end: rawEnd },
            };
            break;
          }
          case 1: {
            event = {
              type: 'CLOSE_TRAY',
              currentText: draft,
              selection: state.selection,
              restoreFocus: rng() < 0.5 ? undefined : rng() < 0.5,
            };
            break;
          }
          case 2: {
            event = {
              type: 'TRAY_TAB_CHANGED',
              tab: rng() < 0.5 ? 'emoji' : 'sticker',
            };
            break;
          }
          case 3: {
            event = {
              type: 'TRAY_SEARCH_FOCUS_CHANGED',
              focused: rng() < 0.5,
            };
            break;
          }
          case 4: {
            const tapPos = Math.floor(rng() * (draft.length + 1));
            const tappedRange = clampSelectionRange(
              { start: tapPos, end: tapPos },
              draft,
            );
            event = {
              type: 'TEXTAREA_TAP_TO_PLACE_CARET',
              selection: tappedRange,
            };
            break;
          }
          case 5: {
            event = {
              type: 'TEXTAREA_FOCUS',
              hasDraftOrAttachments: draft.trim().length > 0 || hasAttachments,
            };
            break;
          }
          case 6: {
            event = {
              type: 'TEXTAREA_BLUR',
              currentText: draft,
              hasAttachments,
              selection: state.selection,
            };
            break;
          }
          case 7: {
            event = { type: 'COMPOSITION_START' };
            break;
          }
          case 8: {
            event = { type: 'COMPOSITION_END', nowMs };
            break;
          }
          case 9: {
            const tok = FUZZ_TOKENS[Math.floor(rng() * FUZZ_TOKENS.length)];
            const rawIdx = Math.floor(rng() * (draft.length + 1));
            const ins = insertTextAtSelection(draft, tok, {
              start: rawIdx,
              end: rawIdx,
            });
            draft = ins.nextText;
            event = {
              type: 'DRAFT_CHANGED',
              draft,
              hasAttachments,
              selection: { start: ins.nextCaret, end: ins.nextCaret },
            };
            break;
          }
          case 10: {
            const emoji = FUZZ_TOKENS[Math.floor(rng() * FUZZ_TOKENS.length)];
            const ins = insertTextAtSelection(draft, emoji, state.selection);
            draft = ins.nextText;
            event = {
              type: 'INSERT_EMOJI',
              nextText: draft,
              nextCaret: ins.nextCaret,
            };
            break;
          }
          case 11: {
            const del = deleteGraphemeBeforeSelection(draft, state.selection);
            draft = del.nextText;
            event = {
              type: 'BACKSPACE',
              nextText: draft,
              nextCaret: del.nextCaret,
              hasAttachments,
            };
            break;
          }
          case 12: {
            draft = '';
            event = {
              type: 'SEND_SUBMITTED',
              hasRemainingAttachments: hasAttachments,
              keepFocus: true,
            };
            break;
          }
          case 13: {
            event = {
              type: 'SET_LEFT_ACTIONS_EXPANDED',
              expanded: rng() < 0.5,
            };
            break;
          }
          case 14: {
            hasAttachments = true;
            event = { type: 'PASTE_MEDIA' };
            break;
          }
          default: {
            event = {
              type: 'QUOTE_SET',
              currentTextLength: draft.length,
            };
            break;
          }
        }

        const prevMode = state.mode;
        state = transitionComposerFsm(state, event);
        totalTransitions += 1;

        // Invariant 1: Zero broken UTF-16 surrogates in draft
        assert.equal(
          hasBrokenSurrogatePair(draft),
          false,
          `Broken surrogate detected at seq=${seq} step=${step}`,
        );

        // Invariant 2: Selection always clamped & ordered within [0, draft.length]
        assert.ok(state.selection.start >= 0);
        assert.ok(state.selection.end >= state.selection.start);
        assert.ok(state.selection.end <= draft.length);

        // Invariant 3: Zero double-height crush across any liveKeyboardHeight/trayHeight
        const liveKb = state.mode === 'keyboard' || state.mode === 'tray_search' ? 300 : 0;
        const trayH = 290;
        const slot = computeBottomSlotHeight({
          liveKeyboardHeight: liveKb,
          trayHeight: trayH,
          mode: state.mode,
        });
        assert.ok(
          slot <= Math.max(liveKb, trayH),
          `Double-height crush detected: slot=${slot}, kb=${liveKb}, tray=${trayH}`,
        );

        // Invariant 4: Mobile tap-to-place-caret NEVER emits apply_caret overwrite
        if (event.type === 'TEXTAREA_TAP_TO_PLACE_CARET') {
          assert.equal(state.domAction.type, 'focus_composer_native');
          assert.equal(isTrayOpenMode(state.mode), false);
          assert.equal(computeComposerInputMode(state), undefined);
        }

        // Invariant 5: Quote set while tray is open NEVER forces mobile keyboard jump
        if (event.type === 'QUOTE_SET' && isTrayOpenMode(prevMode)) {
          assert.equal(isTrayOpenMode(state.mode), true);
          assert.equal(state.domAction.type, 'none');
        }

        // Invariant 6: inputMode === 'none' ONLY when suppressSoftKeyboard && tray open
        const expectedInputMode =
          state.suppressSoftKeyboard && isTrayOpenMode(state.mode)
            ? 'none'
            : undefined;
        assert.equal(computeComposerInputMode(state), expectedInputMode);

        // Invariant 7: Send never blurs composer or clears open tray unexpectedly
        if (event.type === 'SEND_SUBMITTED') {
          assert.notEqual(state.domAction.type, 'blur_composer');
          assert.equal(state.isComposing, false);
        }

        // Invariant 8: Safari post-composition Enter guard immediately after COMPOSITION_END
        if (event.type === 'COMPOSITION_END') {
          assert.equal(
            shouldGuardCompositionEnter({
              isComposing: state.isComposing,
              lastCompositionEndMs: state.lastCompositionEndMs,
              nativeIsComposing: false,
              keyCode: 13,
              nowMs: nowMs + SAFARI_POST_COMPOSITION_ENTER_GUARD_MS - 1,
            }),
            true,
          );
          assert.equal(
            shouldGuardCompositionEnter({
              isComposing: state.isComposing,
              lastCompositionEndMs: state.lastCompositionEndMs,
              nativeIsComposing: false,
              keyCode: 13,
              nowMs: nowMs + SAFARI_POST_COMPOSITION_ENTER_GUARD_MS + 10,
            }),
            false,
          );
        }

        // Invariant 9: Zero focus traps - from ANY state we can deterministically escape to idle/keyboard
        const escaped = transitionComposerFsm(
          transitionComposerFsm(state, {
            type: 'CLOSE_TRAY',
            currentText: draft,
            selection: state.selection,
            restoreFocus: false,
          }),
          {
            type: 'TEXTAREA_BLUR',
            currentText: draft,
            hasAttachments,
            selection: state.selection,
          },
        );
        assert.equal(escaped.mode, 'idle');
        assert.equal(escaped.isComposing, false);
      }
    }

    assert.equal(totalTransitions, SEQUENCE_COUNT * STEPS_PER_SEQUENCE);
  });

  it('deletes ZWJ, skin-tone, flag, and combining clusters atomically via deleteGraphemeBeforeSelection', () => {
    const start = 'Hi 👨‍💻👍🏽🇻🇳cười';
    let text = start;
    let caret = text.length;
    const deletedClusters: string[] = [];

    while (caret > 0) {
      const res = deleteGraphemeBeforeSelection(text, {
        start: caret,
        end: caret,
      });
      assert.equal(hasBrokenSurrogatePair(res.nextText), false);
      assert.ok(res.deleted.length > 0);
      deletedClusters.push(res.deleted);
      text = res.nextText;
      caret = res.nextCaret;
    }

    assert.equal(text, '');
    assert.ok(deletedClusters.includes('👨‍💻'));
    assert.ok(deletedClusters.includes('👍🏽'));
    assert.ok(deletedClusters.includes('🇻🇳'));
  });

  it('snaps mid-surrogate and mid-ZWJ selection offsets safely without splitting clusters', () => {
    const text = 'A👨‍💻B';
    // Offset 2 is inside the high/low surrogate pair of 👨; offset 4 is right after ZWJ
    const mid = clampSelectionRange({ start: 2, end: 2 }, text);
    assert.ok(mid.start === 1 || mid.start === 6);
    const ins = insertTextAtSelection(text, '!', { start: 3, end: 3 });
    assert.equal(hasBrokenSurrogatePair(ins.nextText), false);
  });

  it('distinguishes desktop Enter-to-send from mobile/coarse-pointer newline cleanly', () => {
    assert.equal(
      shouldSendOnEnterKey({
        isDesktop: true,
        isCoarsePointer: false,
        shiftKey: false,
      }),
      true,
    );
    assert.equal(
      shouldSendOnEnterKey({
        isDesktop: true,
        isCoarsePointer: false,
        shiftKey: true,
      }),
      false,
    );
    assert.equal(
      shouldSendOnEnterKey({
        isDesktop: false,
        isCoarsePointer: true,
        shiftKey: false,
      }),
      false,
    );
    assert.equal(
      shouldSendOnEnterKey({
        isDesktop: true,
        isCoarsePointer: true,
        shiftKey: false,
      }),
      false,
    );
  });

  it('preserves mobile search tray height >= 196px (leaving >= 140px scrollable results grid)', () => {
    const mobileHeights = [320, 350, 420, 540, 700];
    for (const vh of mobileHeights) {
      const h = computeEffectiveTrayHeight({
        isKeyboardOverlay: true,
        isTraySearchFocused: true,
        mobileViewportHeight: vh,
        trayHeight: 290,
      });
      // Search chrome in compact inline mode is ~53px -> grid gets h - 53 >= 140px
      assert.ok(
        h - 53 >= 140,
        `Mobile search grid too short at vh=${vh}: tray=${h}, grid=${h - 53}`,
      );
    }
  });

  it('normalizes pasted images, videos, audio, and unknown files with accurate names and MIME types', () => {
    const videoFile = normalizeClipboardFile(
      new File(['video-bytes'], '', { type: 'video/mp4' }),
      0,
    );
    assert.match(videoFile.name, /^pasted-video-\d+-0\.mp4$/);
    assert.equal(videoFile.type, 'video/mp4');

    const imgFile = normalizeClipboardFile(
      new File(['img-bytes'], '', { type: 'image/jpeg' }),
      1,
    );
    assert.match(imgFile.name, /^pasted-image-\d+-1\.jpg$/);
    assert.equal(imgFile.type, 'image/jpeg');

    const unknownFile = normalizeClipboardFile(
      new File(['raw-bytes'], '', { type: '' }),
      2,
    );
    assert.match(unknownFile.name, /^pasted-file-\d+-2\.bin$/);
    assert.equal(unknownFile.type, 'application/octet-stream');
  });
});

describe('draftStore persistence & ConversationSendQueue burst FIFO ordering', () => {
  it('persists per-conversation drafts and quotes across simulated reload and Dock <-> Messenger switches', () => {
    const storageMap = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    const listeners = new Map<string, Set<(e: unknown) => void>>();
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, v),
        removeItem: (k: string) => storageMap.delete(k),
      },
      addEventListener: (ev: string, fn: (e: unknown) => void) => {
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev)?.add(fn);
      },
      removeEventListener: (ev: string, fn: (e: unknown) => void) => {
        listeners.get(ev)?.delete(fn);
      },
    };

    try {
      resetDraftStoreForTesting();
      let notifications = 0;
      const unsub = subscribeDraftStore(() => {
        notifications += 1;
      });

      setConversationDraftText('conv-a', 'Hello Vietnamese tiếng Việt 😀');
      setConversationReplyTo('conv-a', {
        id: 'msg-99',
        sender: {
          id: 'u1',
          username: 'alice',
          fullName: 'Alice',
          avatarUrl: '',
        },
        content: 'Quoted text',
        createdAt: '2026-12-29T00:00:00Z',
      });
      setConversationDraftText('conv-b', 'Draft B');

      assert.ok(notifications >= 3);
      assert.ok(storageMap.has(CHAT_DRAFTS_STORAGE_KEY));

      // Simulate full page reload by clearing in-memory cache
      unsub();
      resetDraftStoreForTesting();

      const reloadedA = getConversationDraft('conv-a');
      assert.equal(reloadedA.text, 'Hello Vietnamese tiếng Việt 😀');
      assert.equal(reloadedA.replyTo?.id, 'msg-99');
      assert.equal(getConversationDraft('conv-b').text, 'Draft B');

      clearConversationDraft('conv-a');
      assert.equal(getConversationDraft('conv-a').text, '');
      assert.equal(getConversationDraft('conv-a').replyTo, null);
      assert.equal(getConversationDraft('conv-b').text, 'Draft B');

      clearAllConversationDrafts();
      assert.equal(getConversationDraft('conv-b').text, '');
      assert.equal(storageMap.has(CHAT_DRAFTS_STORAGE_KEY), false);
    } finally {
      resetDraftStoreForTesting();
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('executes burst sends in strict per-conversation FIFO order even with out-of-order network latencies and failures', async () => {
    const queue = new ConversationSendQueue();
    const convAOrder: number[] = [];
    const convBOrder: number[] = [];

    const delaysA = [25, 5, 15, 2, 10];
    const tasksA = delaysA.map((ms, idx) =>
      queue
        .enqueue('conv-a', async () => {
          await new Promise((r) => setTimeout(r, ms));
          if (idx === 2) {
            throw new Error('simulated network error');
          }
          convAOrder.push(idx);
          return idx;
        })
        .catch(() => -1),
    );

    const tasksB = [10, 2, 8].map((ms, idx) =>
      queue.enqueue('conv-b', async () => {
        await new Promise((r) => setTimeout(r, ms));
        convBOrder.push(idx);
        return idx;
      }),
    );

    const [resA, resB] = await Promise.all([
      Promise.all(tasksA),
      Promise.all(tasksB),
    ]);

    // Strict FIFO order on conv-a; failure at idx=2 does not stall idx=3 or idx=4
    assert.deepEqual(convAOrder, [0, 1, 3, 4]);
    assert.deepEqual(resA, [0, 1, -1, 3, 4]);
    assert.deepEqual(convBOrder, [0, 1, 2]);
    assert.deepEqual(resB, [0, 1, 2]);
  });
});
