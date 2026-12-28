import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  type IApplyTextareaCaretTarget,
  applyTextareaCaret,
  clampSelectionRange,
  insertTextAtSelection,
  resolveActiveSelectionRange,
  resolveComposerInputMode,
  shouldExpandLeftActionsOnBlur,
  shouldPreventFocusStealOnMouseDown,
} from '@/components/chat/chatComposerHelpers';

function createMockTextarea(initialValue = ''): IApplyTextareaCaretTarget & {
  focusCalls: Array<FocusOptions | undefined>;
  selectionCalls: Array<[number, number]>;
  attributes: Record<string, string>;
} {
  const focusCalls: Array<FocusOptions | undefined> = [];
  const selectionCalls: Array<[number, number]> = [];
  const attributes: Record<string, string> = {};

  return {
    value: initialValue,
    scrollHeight: 240,
    scrollWidth: 420,
    scrollTop: 0,
    scrollLeft: 0,
    focusCalls,
    selectionCalls,
    attributes,
    focus(options?: FocusOptions) {
      focusCalls.push(options);
    },
    setSelectionRange(start: number, end: number) {
      selectionCalls.push([start, end]);
    },
    setAttribute(name: string, value: string) {
      attributes[name] = value;
    },
    removeAttribute(name: string) {
      delete attributes[name];
    },
  };
}

describe('chatComposerHelpers', () => {
  it('advances UTF-16 caret accurately across surrogate-pair and ZWJ emojis', () => {
    const step1 = insertTextAtSelection('', '🤣', null);
    assert.equal(step1.nextText, '🤣');
    assert.equal(step1.nextCaret, '🤣'.length);
    assert.equal(step1.nextCaret, 2);

    const step2 = insertTextAtSelection(step1.nextText, '👨‍💻', {
      start: step1.nextCaret,
      end: step1.nextCaret,
    });
    assert.equal(step2.nextText, '🤣👨‍💻');
    assert.equal(step2.nextCaret, '🤣'.length + '👨‍💻'.length);
    assert.equal(step2.nextCaret, 7);

    const step3 = insertTextAtSelection(step2.nextText, '❤️', {
      start: step2.nextCaret,
      end: step2.nextCaret,
    });
    assert.equal(step3.nextText, '🤣👨‍💻❤️');
    assert.equal(step3.nextCaret, 9);

    // Typing immediately after picking emojis inserts right at nextCaret
    const step4 = insertTextAtSelection(step3.nextText, ' hi', {
      start: step3.nextCaret,
      end: step3.nextCaret,
    });
    assert.equal(step4.nextText, '🤣👨‍💻❤️ hi');
    assert.equal(step4.nextCaret, 12);
  });

  it('inserts an emoji in the middle of existing text and replaces selected ranges cleanly', () => {
    const mid = insertTextAtSelection('Hello world', '😀', {
      start: 5,
      end: 5,
    });
    assert.equal(mid.nextText, 'Hello😀 world');
    assert.equal(mid.nextCaret, 7);

    const midFollowUp = insertTextAtSelection(mid.nextText, '!', {
      start: mid.nextCaret,
      end: mid.nextCaret,
    });
    assert.equal(midFollowUp.nextText, 'Hello😀! world');
    assert.equal(midFollowUp.nextCaret, 8);

    const replaced = insertTextAtSelection('Hello world', '👨‍💻', {
      start: 6,
      end: 11,
    });
    assert.equal(replaced.nextText, 'Hello 👨‍💻');
    assert.equal(replaced.nextCaret, 11);
  });

  it('clamps out-of-bounds and inverted ranges safely', () => {
    assert.deepEqual(clampSelectionRange(null, 5), { start: 5, end: 5 });
    assert.deepEqual(clampSelectionRange({ start: -4, end: 99 }, 5), {
      start: 0,
      end: 5,
    });
    assert.deepEqual(clampSelectionRange({ start: 4, end: 2 }, 5), {
      start: 4,
      end: 4,
    });
  });

  it('prefers live DOM selection when focused and synced, and falls back to saved range when unfocused or pending commit', () => {
    // Live focused and synced textarea
    assert.deepEqual(
      resolveActiveSelectionRange(
        { value: 'Hello world', selectionStart: 5, selectionEnd: 5 },
        true,
        'Hello world',
        { start: 11, end: 11 },
      ),
      { start: 5, end: 5 },
    );

    // Focus moved to emoji search input (unfocused composer) -> uses savedRange
    assert.deepEqual(
      resolveActiveSelectionRange(
        { value: 'Hello world', selectionStart: 0, selectionEnd: 0 },
        false,
        'Hello world',
        { start: 5, end: 5 },
      ),
      { start: 5, end: 5 },
    );

    // Rapid back-to-back click before React committed previous emoji -> uses savedRange
    assert.deepEqual(
      resolveActiveSelectionRange(
        { value: 'Hello', selectionStart: 5, selectionEnd: 5 },
        true,
        'Hello😀',
        { start: 7, end: 7 },
      ),
      { start: 7, end: 7 },
    );
  });

  it('computes mobile inputMode suppression and left-action blur coherence accurately', () => {
    assert.equal(resolveComposerInputMode(true, true), 'none');
    assert.equal(resolveComposerInputMode(false, true), undefined);
    assert.equal(resolveComposerInputMode(true, false), undefined);
    assert.equal(resolveComposerInputMode(false, false), undefined);

    // Opening emoji tray on empty draft must NOT expand left buttons on blur
    assert.equal(shouldExpandLeftActionsOnBlur('', true), false);
    assert.equal(shouldExpandLeftActionsOnBlur('   ', true), false);
    // Closing tray on empty draft blurs back to expanded left buttons
    assert.equal(shouldExpandLeftActionsOnBlur('', false), true);
    // Non-empty draft stays collapsed when blurred
    assert.equal(shouldExpandLeftActionsOnBlur('😀', false), false);
  });

  it('prevents mousedown focus theft on composer buttons while allowing search input focus and reaction popovers', () => {
    const emojiButtonTarget = {
      closest: () => null,
    } as unknown as EventTarget;
    const searchInputTarget = {
      closest: (selector: string) =>
        selector.includes('input') ? { tagName: 'INPUT' } : null,
    } as unknown as EventTarget;

    assert.equal(
      shouldPreventFocusStealOnMouseDown(emojiButtonTarget, 'composer'),
      true,
    );
    assert.equal(
      shouldPreventFocusStealOnMouseDown(searchInputTarget, 'composer'),
      false,
    );
    assert.equal(
      shouldPreventFocusStealOnMouseDown(emojiButtonTarget, 'reaction'),
      false,
    );
  });

  it('applies focus, caret range, inputMode, and scroll-to-end deterministically', () => {
    const desktopTa = createMockTextarea('Hello 😀');
    const desktopCaret = applyTextareaCaret(desktopTa, 8, 8, {
      focus: true,
      scrollToEnd: true,
      inputMode: null,
    });
    assert.deepEqual(desktopCaret, { start: 8, end: 8 });
    assert.deepEqual(desktopTa.focusCalls, [{ preventScroll: true }]);
    assert.deepEqual(desktopTa.selectionCalls, [[8, 8]]);
    assert.equal('inputmode' in desktopTa.attributes, false);
    assert.equal(desktopTa.scrollTop, desktopTa.scrollHeight);
    assert.equal(desktopTa.scrollLeft, desktopTa.scrollWidth);

    const mobileTa = createMockTextarea('Hi 👨‍🔬');
    mobileTa.scrollTop = 12;
    const mobileCaret = applyTextareaCaret(mobileTa, 3, 3, {
      focus: true,
      scrollToEnd: false,
      inputMode: 'none',
    });
    assert.deepEqual(mobileCaret, { start: 3, end: 3 });
    assert.equal(mobileTa.attributes.inputmode, 'none');
    assert.deepEqual(mobileTa.selectionCalls, [[3, 3]]);
    // Middle-of-text insertion does not jump scrollTop to bottom
    assert.equal(mobileTa.scrollTop, 12);
  });

  it('contains zero en-dashes or em-dashes in modified chat composer files', () => {
    const chatDir = path.resolve(process.cwd(), 'src/components/chat');
    const files = [
      'chatComposerHelpers.ts',
      'chatComposerHelpers.test.ts',
      'ChatComposer.tsx',
      'ChatInlineEmojiStickerTray.tsx',
      'ChatEmojiPickerPopover.tsx',
    ];
    for (const file of files) {
      const content = fs.readFileSync(path.join(chatDir, file), 'utf8');
      assert.equal(
        /[\u2013\u2014]/.test(content),
        false,
        `Unexpected en/em dash found in ${file}`,
      );
    }
  });
});
