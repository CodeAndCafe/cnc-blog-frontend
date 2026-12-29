import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  computeGridNextIndex,
  computeInlineSearchGridHeightPx,
  computeTablistNextIndex,
  MIN_MOBILE_SEARCH_GRID_HEIGHT_PX,
  resolveInlineTrayHeightPx,
} from '@/lib/chat/pickerGridNav';
import {
  getPersistedPickerState,
  getPickerScrollTop,
  resetPersistedPickerState,
  setPickerScrollTop,
  updatePersistedPickerState,
} from '@/lib/chat/pickerState';
import {
  isMessengerRoutePathname,
  resolveSnowfallLayerConfig,
} from '@/lib/chat/snowfallLayer';
import {
  FALLBACK_STICKER_PACKS,
  recordRecentSticker,
} from '@/lib/chat-stickers';

import { ChatEmojiStickerPanel } from '@/components/chat/ChatEmojiPickerPopover';
import ChatInlineEmojiStickerTray from '@/components/chat/ChatInlineEmojiStickerTray';
import ChatStickerMessage from '@/components/chat/ChatStickerMessage';
import { PickerStickerTabPanel } from '@/components/chat/picker/PickerStickerTabPanel';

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
  resetPersistedPickerState();
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

describe('pickerState persistence across tray close/reopen', () => {
  it('preserves active tab, selected category, selected sticker pack, and scroll offsets', () => {
    installMockStorage();
    resetPersistedPickerState();

    const initial = getPersistedPickerState();
    assert.equal(initial.activeTab, 'emoji');
    assert.equal(initial.activeCategory, 'smileys');
    assert.equal(initial.activeStickerPackId, 'capybara');

    updatePersistedPickerState({
      activeTab: 'sticker',
      activeCategory: 'animals',
      activeStickerPackId: 'fat_dragon',
    });
    setPickerScrollTop('emoji:animals', 184);
    setPickerScrollTop('sticker:fat_dragon', 240);

    // Re-read after close/reopen (and verify sessionStorage persistence)
    const restored = getPersistedPickerState();
    assert.equal(restored.activeTab, 'sticker');
    assert.equal(restored.activeCategory, 'animals');
    assert.equal(restored.activeStickerPackId, 'fat_dragon');
    assert.equal(getPickerScrollTop('emoji:animals'), 184);
    assert.equal(getPickerScrollTop('sticker:fat_dragon'), 240);
  });

  it('sanitizes invalid or corrupted storage payloads safely', () => {
    const store = installMockStorage();
    resetPersistedPickerState();
    store.set('cnc_chat_picker_state_v1', '{not valid json');

    const safe = getPersistedPickerState();
    assert.equal(safe.activeTab, 'emoji');
    assert.equal(safe.activeCategory, 'smileys');
    assert.equal(safe.activeStickerPackId, 'capybara');
  });
});

describe('roving tabindex grid & tablist keyboard navigation', () => {
  it('moves accurately across 2D grid rows, columns, Home/End, and partial last row', () => {
    // 10 items in 4 columns:
    // Row 0: 0 1 2 3
    // Row 1: 4 5 6 7
    // Row 2: 8 9
    assert.equal(computeGridNextIndex(0, 'ArrowRight', 10, 4), 1);
    assert.equal(computeGridNextIndex(0, 'ArrowLeft', 10, 4), 0);
    assert.equal(computeGridNextIndex(9, 'ArrowRight', 10, 4), 9);
    assert.equal(computeGridNextIndex(1, 'ArrowDown', 10, 4), 5);
    // From col 3 of row 1 (index 7), ArrowDown jumps to last item on row 2 (index 9)
    assert.equal(computeGridNextIndex(7, 'ArrowDown', 10, 4), 9);
    assert.equal(computeGridNextIndex(9, 'ArrowDown', 10, 4), 9);
    assert.equal(computeGridNextIndex(9, 'ArrowUp', 10, 4), 5);
    assert.equal(computeGridNextIndex(2, 'ArrowUp', 10, 4), 2);
    assert.equal(computeGridNextIndex(6, 'Home', 10, 4), 0);
    assert.equal(computeGridNextIndex(2, 'End', 10, 4), 9);
    assert.equal(computeGridNextIndex(0, 'PageDown', 30, 4), 12);
    assert.equal(computeGridNextIndex(15, 'PageUp', 30, 4), 3);
    assert.equal(computeGridNextIndex(0, 'Enter', 10, 4), null);
    assert.equal(computeGridNextIndex(0, 'ArrowRight', 0, 4), null);
  });

  it('wraps cleanly in horizontal ARIA tablists on ArrowLeft / ArrowRight / Home / End', () => {
    assert.equal(computeTablistNextIndex(0, 'ArrowLeft', 5), 4);
    assert.equal(computeTablistNextIndex(4, 'ArrowRight', 5), 0);
    assert.equal(computeTablistNextIndex(2, 'Home', 5), 0);
    assert.equal(computeTablistNextIndex(2, 'End', 5), 4);
    assert.equal(computeTablistNextIndex(2, 'Tab', 5), null);
  });
});

describe('mobile search tray height >= 140px invariant', () => {
  it('guarantees >= 140px scrollable result grid height even on cramped mobile viewports', () => {
    for (const trayHeight of [120, 156, 180, 200, 256, 320, 420]) {
      const effective = resolveInlineTrayHeightPx(trayHeight, true);
      const gridHeight = computeInlineSearchGridHeightPx(trayHeight);
      assert.ok(
        effective >= 200,
        `Expected effective search tray >= 200px for input ${trayHeight}, got ${effective}`,
      );
      assert.ok(
        gridHeight >= MIN_MOBILE_SEARCH_GRID_HEIGHT_PX,
        `Expected result grid >= ${MIN_MOBILE_SEARCH_GRID_HEIGHT_PX}px for tray ${trayHeight}, got ${gridHeight}`,
      );
    }
  });
});

describe('WinterSnowfall route layering', () => {
  it('renders cleanly behind blog/home UI (z-[5]) and suppresses painting over /messenger', () => {
    assert.equal(isMessengerRoutePathname('/'), false);
    assert.equal(isMessengerRoutePathname('/blogs/hello-world'), false);
    assert.equal(isMessengerRoutePathname('/messenger'), true);
    assert.equal(isMessengerRoutePathname('/messenger/conv-1'), true);

    const homeLayer = resolveSnowfallLayerConfig('/');
    assert.equal(homeLayer.shouldAnimate, true);
    assert.equal(homeLayer.zIndexClass, 'z-[5]');

    const messengerLayer = resolveSnowfallLayerConfig('/messenger');
    assert.equal(messengerLayer.shouldAnimate, false);
    assert.equal(messengerLayer.zIndexClass, '-z-10');

    const snowfallSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WinterSnowfall.tsx'),
      'utf8',
    );
    assert.equal(snowfallSource.includes('z-[15]'), false);
    assert.equal(snowfallSource.includes('z-[5]'), true);
    assert.equal(snowfallSource.includes('-z-10'), true);
    assert.equal(snowfallSource.includes('resolveSnowfallLayerConfig'), true);
  });
});

describe('ChatEmojiStickerPanel & ChatStickerMessage rendered ARIA and >= 44px guarantees', () => {
  it('renders roving tabindex, Backspace button, ARIA roles, and zero buttons < 44x44px in emoji mode', () => {
    installMockStorage();
    resetPersistedPickerState();

    const html = renderToStaticMarkup(
      React.createElement(ChatEmojiStickerPanel, {
        mode: 'composer',
        layout: 'inline',
        active: true,
        onSelectEmoji: () => undefined,
        onSelectSticker: () => undefined,
        onBackspace: () => undefined,
        onClose: () => undefined,
      }),
    );

    assert.ok(html.includes('role="tablist"'));
    assert.ok(html.includes('role="tab"'));
    assert.ok(html.includes('role="tabpanel"'));
    assert.ok(html.includes('role="listbox"'));
    assert.ok(html.includes('data-chat-picker-backspace="true"'));
    assert.ok(html.includes('data-chat-picker-close="true"'));

    // Roving tabindex: exactly one option button in the emoji grid has tabIndex=0
    const optionMatches = html.match(/<button[^>]*role="option"[^>]*>/g) ?? [];
    assert.ok(optionMatches.length >= 40, 'Expected full smileys emoji grid');
    const focusableOptions = optionMatches.filter(
      (tag) => tag.includes('tabIndex="0"') || tag.includes('tabindex="0"'),
    );
    assert.equal(
      focusableOptions.length,
      1,
      'Roving tabindex must expose exactly 1 tabIndex=0 option in emoji grid',
    );

    // Every interactive button inside picker enforces >= 44px min dimensions
    const allButtons = html.match(/<button[^>]*>/g) ?? [];
    assert.ok(allButtons.length > 0);
    for (const btn of allButtons) {
      const hasMinHeight =
        btn.includes('min-h-[44px]') || btn.includes('min-h-[64px]');
      const hasMinWidth =
        btn.includes('min-w-[44px]') || btn.includes('min-w-[64px]');
      assert.ok(
        hasMinHeight && hasMinWidth,
        `Found picker button missing >= 44x44px constraint: ${btn}`,
      );
    }
  });

  it('renders sticker pack thumbnails, shimmer placeholders, and >= 44px buttons in sticker mode', () => {
    installMockStorage();
    resetPersistedPickerState();
    updatePersistedPickerState({
      activeTab: 'sticker',
      activeStickerPackId: 'fat_tiger',
    });

    // Record 8 recent stickers to verify none are truncated
    for (const sticker of FALLBACK_STICKER_PACKS[0].stickers.slice(0, 8)) {
      recordRecentSticker(sticker.packId, sticker.id);
    }

    const html = renderToStaticMarkup(
      React.createElement(ChatEmojiStickerPanel, {
        mode: 'composer',
        layout: 'inline',
        active: true,
        onSelectEmoji: () => undefined,
        onSelectSticker: () => undefined,
        onBackspace: () => undefined,
        onClose: () => undefined,
      }),
    );

    // All 5 pack icon thumbnails rendered
    for (const pack of FALLBACK_STICKER_PACKS) {
      assert.ok(
        html.includes(pack.iconUrl),
        `Expected pack tab thumbnail ${pack.iconUrl}`,
      );
    }
    // Fixed aspect-ratio shimmer placeholder rendered before load
    assert.ok(html.includes('data-sticker-shimmer="true"'));
    // Fat tiger pack (24 stickers) rendered via StickerGrid
    const stickerButtons =
      html.match(/data-chat-sticker-btn="fat_tiger:[^"]+"/g) ?? [];
    assert.equal(stickerButtons.length, 24);

    // Direct render of PickerStickerTabPanel with 8 recent stickers verifies all 8 render (no .slice(0, 4))
    const eightRecents = FALLBACK_STICKER_PACKS[0].stickers.slice(0, 8);
    const stickerPanelHtml = renderToStaticMarkup(
      React.createElement(PickerStickerTabPanel, {
        panelId: 'test-sticker-panel',
        isInline: true,
        compact: false,
        isSearchActive: false,
        trimmedQuery: '',
        activeLang: 'vi',
        stickerPacks: FALLBACK_STICKER_PACKS,
        visibleStickerPack: FALLBACK_STICKER_PACKS[3],
        recentStickers: eightRecents,
        searchedStickers: [],
        isStickerCoolingDown: false,
        isStickerDisabled: false,
        cooldownSecondsLabel: '0.0',
        cooldownTotalMs: 400,
        cooldownBarCollapsed: false,
        stickerPreview: null,
        scrollContainerRef: { current: null },
        firstResultBtnRef: { current: null },
        onScroll: () => undefined,
        onSelectStickerPack: () => undefined,
        onClearRecentStickers: () => undefined,
        onPickSticker: () => undefined,
        onPreviewStart: () => undefined,
        onPreviewEnd: () => undefined,
        onDismissPreview: () => undefined,
      }),
    );
    const recentGridMatch = stickerPanelHtml.match(
      /data-chat-sticker-grid="recent"[\s\S]*?<\/div>/,
    );
    assert.ok(recentGridMatch, 'Expected recent sticker grid in DOM');
    const renderedRecentBtns =
      recentGridMatch[0].match(/data-chat-sticker-btn="/g) ?? [];
    assert.equal(
      renderedRecentBtns.length,
      8,
      'All 8 recent stickers must render without .slice(0, 4) truncation',
    );

    // Inline tray renders with relative z-10 stacking and forwards onBackspace cleanly
    const trayHtml = renderToStaticMarkup(
      React.createElement(ChatInlineEmojiStickerTray, {
        open: true,
        height: 280,
        onClose: () => undefined,
        onSelectEmoji: () => undefined,
        onSelectSticker: () => undefined,
        onBackspace: () => undefined,
      }),
    );
    assert.ok(trayHtml.includes('data-chat-emoji-tray="inline"'));
    assert.ok(trayHtml.includes('data-chat-picker-backspace="true"'));
    assert.ok(trayHtml.includes('relative z-10'));

    // ChatStickerMessage renders shimmer when valid URL and fallback when URL missing
    const sampleSticker = FALLBACK_STICKER_PACKS[0].stickers[0];
    const msgHtml = renderToStaticMarkup(
      React.createElement(ChatStickerMessage, { sticker: sampleSticker }),
    );
    assert.ok(msgHtml.includes('data-sticker-message-shimmer="true"'));
    assert.ok(msgHtml.includes(sampleSticker.url));

    const brokenMsgHtml = renderToStaticMarkup(
      React.createElement(ChatStickerMessage, {
        sticker: { ...sampleSticker, url: '' },
      }),
    );
    assert.ok(brokenMsgHtml.includes('role="img"'));
  });
});

describe('picker codebase quality invariants', () => {
  it('contains zero em/en-dashes and keeps every owned non-test file <= 1,000 lines', () => {
    const ownedFiles = [
      'src/lib/chat/searchNormalize.ts',
      'src/lib/chat/emojiCatalog.ts',
      'src/lib/chat/emojiCatalogDataPrimary.ts',
      'src/lib/chat/emojiCatalogDataSecondary.ts',
      'src/lib/chat/pickerState.ts',
      'src/lib/chat/pickerGridNav.ts',
      'src/lib/chat/snowfallLayer.ts',
      'src/lib/chat-stickers.ts',
      'src/lib/stickers/capybaraPack.ts',
      'src/lib/stickers/catMemePack.ts',
      'src/lib/stickers/huskyPack.ts',
      'src/lib/stickers/fatTigerPack.ts',
      'src/lib/stickers/fatDragonPack.ts',
      'src/components/chat/picker/PickerBackspaceButton.tsx',
      'src/components/chat/picker/EmojiGrid.tsx',
      'src/components/chat/picker/StickerGrid.tsx',
      'src/components/chat/picker/PickerEmojiTabPanel.tsx',
      'src/components/chat/picker/PickerStickerTabPanel.tsx',
      'src/components/chat/ChatEmojiPickerPopover.tsx',
      'src/components/chat/ChatInlineEmojiStickerTray.tsx',
      'src/components/chat/ChatStickerMessage.tsx',
      'src/components/WinterSnowfall.tsx',
    ];

    for (const relPath of ownedFiles) {
      const fullPath = path.resolve(process.cwd(), relPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.equal(
        /[\u2013\u2014]/.test(content),
        false,
        `Unexpected en/em-dash found in ${relPath}`,
      );
      const lineCount = content.split(/\r?\n/).length;
      assert.ok(
        lineCount <= 1000,
        `File ${relPath} exceeds 1,000 lines (${lineCount})`,
      );
    }

    // Ensure no `.slice(0, 4)` recent sticker truncation remains in picker
    const stickerPanelSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/chat/picker/PickerStickerTabPanel.tsx',
      ),
      'utf8',
    );
    assert.equal(
      stickerPanelSource.includes('recentStickers.slice(0, 4)'),
      false,
    );
  });
});
