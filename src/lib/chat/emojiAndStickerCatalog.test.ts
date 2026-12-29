import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import {
  clearRecentEmojis,
  EMOJI_CATALOG,
  EMOJI_CATEGORIES,
  getEmojiLabel,
  getEmojisByCategory,
  loadRecentEmojis,
  MAX_RECENT_EMOJIS,
  recordRecentEmoji,
  searchEmojis,
} from '@/lib/chat/emojiCatalog';
import {
  foldJapaneseKana,
  normalizeSearchText,
  scoreSearchMatch,
} from '@/lib/chat/searchNormalize';
import {
  clearRecentStickers,
  computeNextCooldownTickDelayMs,
  createCooldownController,
  FALLBACK_STICKER_PACKS,
  loadRecentStickerKeys,
  MAX_RECENT_STICKERS,
  recordRecentSticker,
  resolveRecentStickers,
  searchStickers,
  STICKER_COOLDOWN_MS,
} from '@/lib/chat-stickers';

function installMockLocalStorage(): Map<string, string> {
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
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

describe('searchNormalize', () => {
  it('folds Vietnamese diacritics, đ/Đ, full-width ASCII, and preserves Japanese', () => {
    assert.equal(normalizeSearchText('cười'), 'cuoi');
    assert.equal(normalizeSearchText('CƯỜI'), 'cuoi');
    assert.equal(normalizeSearchText('cà phê'), 'ca phe');
    assert.equal(normalizeSearchText('Cảm Ơn'), 'cam on');
    assert.equal(normalizeSearchText('Hổ Béo'), 'ho beo');
    assert.equal(normalizeSearchText('Rồng Béo'), 'rong beo');
    assert.equal(normalizeSearchText('Đói quá đi'), 'doi qua di');
    assert.equal(normalizeSearchText('  ｃｏｆｆｅｅ  '), 'coffee');
    assert.equal(normalizeSearchText('笑顔'), '笑顔');
    assert.equal(normalizeSearchText('ごめんね'), 'ごめんね');
    assert.equal(foldJapaneseKana('コーヒー'), 'こーひー');
  });

  it('ranks exact matches above prefix, substring, and multi-token matches', () => {
    const exact = scoreSearchMatch(['cà phê'], 'ca phe');
    const prefix = scoreSearchMatch(['cà phê sữa'], 'ca phe');
    const sub = scoreSearchMatch(['uống cà phê'], 'ca phe');
    const multi = scoreSearchMatch(['rồng', 'béo meme'], 'rong beo');
    const none = scoreSearchMatch(['mèo meme'], 'rong beo');

    assert.equal(exact, 100);
    assert.equal(prefix, 80);
    assert.equal(sub, 60);
    assert.equal(multi, 40);
    assert.equal(none, 0);
  });
});

describe('expanded emojiCatalog', () => {
  it('covers all 8 core categories with >= 300 unique emojis including ZWJ, skin-tones, and flags', () => {
    assert.ok(
      EMOJI_CATALOG.length >= 300,
      `Expected >= 300 emojis, got ${EMOJI_CATALOG.length}`,
    );

    const seen = new Set<string>();
    for (const item of EMOJI_CATALOG) {
      assert.equal(
        seen.has(item.emoji),
        false,
        `Duplicate emoji found: ${item.emoji}`,
      );
      seen.add(item.emoji);
    }

    const nonRecentCategories = EMOJI_CATEGORIES.filter(
      (cat) => cat.id !== 'recent',
    );
    assert.equal(nonRecentCategories.length, 8);
    for (const cat of nonRecentCategories) {
      const items = getEmojisByCategory(
        cat.id as Exclude<typeof cat.id, 'recent'>,
      );
      assert.ok(items.length >= 20, `Category ${cat.id} has too few items`);
      assert.ok(cat.defaultLabel.length > 0);
    }

    // Popular ZWJ, skin-tone, and flag emojis present
    assert.equal(seen.has('👨‍💻'), true);
    assert.equal(seen.has('❤️‍🔥'), true);
    assert.equal(seen.has('👍🏻'), true);
    assert.equal(seen.has('🇻🇳'), true);
    assert.equal(seen.has('🇯🇵'), true);
  });

  it('matches Vietnamese accented/unaccented, English, and Japanese queries accurately', () => {
    const assertHasEmoji = (query: string, expectedEmoji: string) => {
      const results = searchEmojis(query);
      assert.ok(
        results.some((item) => item.emoji === expectedEmoji),
        `Expected query "${query}" to include ${expectedEmoji}, got ${results.length} hits`,
      );
    };

    assertHasEmoji('cười', '😀');
    assertHasEmoji('cuoi', '😀');
    assertHasEmoji('cười', '😂');
    assertHasEmoji('cà phê', '☕');
    assertHasEmoji('ca phe', '☕');
    assertHasEmoji('coffee', '☕');
    assertHasEmoji('コーヒー', '☕');
    assertHasEmoji('こーひー', '☕');
    assertHasEmoji('cảm ơn', '🙏');
    assertHasEmoji('cam on', '🙏');
    assertHasEmoji('thanks', '🙏');
    assertHasEmoji('ありがとう', '🙏');
    assertHasEmoji('hổ', '🐯');
    assertHasEmoji('ho', '🐯');
    assertHasEmoji('rồng', '🐉');
    assertHasEmoji('rong', '🐉');
    assertHasEmoji('笑顔', '😀');
    assertHasEmoji('việt nam', '🇻🇳');
    assertHasEmoji('viet nam', '🇻🇳');
    assertHasEmoji('lập trình', '👨‍💻');
    assertHasEmoji('lap trinh', '👨‍💻');

    // Accented and unaccented queries return identical emoji sets
    const accentedCuoi = searchEmojis('cười').map((e) => e.emoji);
    const plainCuoi = searchEmojis('cuoi').map((e) => e.emoji);
    assert.deepEqual(accentedCuoi, plainCuoi);
  });

  it('resolves catalog labels for recent emojis and persists/clears recents cleanly', () => {
    installMockLocalStorage();
    assert.equal(getEmojiLabel('🤣'), 'rolling on the floor laughing');
    assert.equal(getEmojiLabel('unknown-glyph'), 'unknown-glyph');

    assert.deepEqual(loadRecentEmojis(), []);
    for (let i = 0; i < MAX_RECENT_EMOJIS + 4; i += 1) {
      recordRecentEmoji(EMOJI_CATALOG[i].emoji);
    }
    const recent = loadRecentEmojis();
    assert.equal(recent.length, MAX_RECENT_EMOJIS);
    assert.equal(recent[0], EMOJI_CATALOG[MAX_RECENT_EMOJIS + 3].emoji);

    // Re-recording moves existing emoji to front without duplicates
    recordRecentEmoji(EMOJI_CATALOG[10].emoji);
    const updated = loadRecentEmojis();
    assert.equal(updated[0], EMOJI_CATALOG[10].emoji);
    assert.equal(
      updated.filter((e) => e === EMOJI_CATALOG[10].emoji).length,
      1,
    );

    assert.deepEqual(clearRecentEmojis(), []);
    assert.deepEqual(loadRecentEmojis(), []);
  });
});

describe('sticker catalog, diacritic search, recents (all 8), and cooldown timer', () => {
  it('preserves all 5 packs and all 92 stickers with valid metadata', () => {
    assert.equal(FALLBACK_STICKER_PACKS.length, 5);
    const countsByPack = Object.fromEntries(
      FALLBACK_STICKER_PACKS.map((p) => [p.id, p.stickers.length]),
    );
    assert.deepEqual(countsByPack, {
      capybara: 20,
      cat_meme: 12,
      husky: 12,
      fat_tiger: 24,
      fat_dragon: 24,
    });

    const total = FALLBACK_STICKER_PACKS.reduce(
      (sum, p) => sum + p.stickers.length,
      0,
    );
    assert.equal(total, 92);

    for (const pack of FALLBACK_STICKER_PACKS) {
      assert.ok(pack.iconUrl.startsWith('https://'));
      for (const s of pack.stickers) {
        assert.ok(s.label.vi.length > 0);
        assert.ok(s.label.en.length > 0);
        assert.ok(s.label.ja.length > 0);
        assert.equal(s.width, 512);
        assert.equal(s.height, 512);
      }
    }
  });

  it('matches Vietnamese accented/unaccented, English, and Japanese queries across all 5 packs', () => {
    const assertStickerMatch = (query: string, expectedKey: string) => {
      const results = searchStickers(FALLBACK_STICKER_PACKS, query);
      assert.ok(
        results.some((s) => `${s.packId}:${s.id}` === expectedKey),
        `Expected sticker search "${query}" to include ${expectedKey}`,
      );
    };

    assertStickerMatch('cười', 'capybara:haha');
    assertStickerMatch('cuoi', 'capybara:haha');
    assertStickerMatch('cười', 'fat_tiger:haha');
    assertStickerMatch('cười', 'fat_dragon:haha');
    assertStickerMatch('cà phê', 'capybara:coffee');
    assertStickerMatch('ca phe', 'capybara:coffee');
    assertStickerMatch('coffee', 'fat_tiger:coffee');
    assertStickerMatch('コーヒー', 'capybara:coffee');
    assertStickerMatch('こーひー', 'capybara:coffee');
    assertStickerMatch('cảm ơn', 'capybara:love');
    assertStickerMatch('cam on', 'cat_meme:polite');
    assertStickerMatch('笑顔', 'capybara:haha');
    assertStickerMatch('笑顔', 'husky:happy');

    // Pack-level accented/unaccented queries return full packs
    const tigerAccented = searchStickers(FALLBACK_STICKER_PACKS, 'hổ');
    const tigerPlain = searchStickers(FALLBACK_STICKER_PACKS, 'ho');
    assert.ok(
      tigerAccented.filter((s) => s.packId === 'fat_tiger').length === 24,
    );
    assert.ok(tigerPlain.filter((s) => s.packId === 'fat_tiger').length === 24);

    const dragonAccented = searchStickers(FALLBACK_STICKER_PACKS, 'rồng');
    const dragonPlain = searchStickers(FALLBACK_STICKER_PACKS, 'rong');
    assert.ok(
      dragonAccented.filter((s) => s.packId === 'fat_dragon').length === 24,
    );
    assert.ok(
      dragonPlain.filter((s) => s.packId === 'fat_dragon').length === 24,
    );
  });

  it('persists and resolves all MAX_RECENT_STICKERS = 8 without truncating to 4', () => {
    installMockLocalStorage();
    assert.equal(MAX_RECENT_STICKERS, 8);

    const firstTen = FALLBACK_STICKER_PACKS[0].stickers.slice(0, 10);
    for (const sticker of firstTen) {
      recordRecentSticker(sticker.packId, sticker.id);
    }

    const keys = loadRecentStickerKeys();
    assert.equal(keys.length, 8);

    const resolved = resolveRecentStickers(FALLBACK_STICKER_PACKS, keys);
    assert.equal(resolved.length, 8);
    assert.equal(resolved[0].id, firstTen[9].id);
    assert.equal(resolved[7].id, firstTen[2].id);

    assert.deepEqual(clearRecentStickers(), []);
    assert.deepEqual(loadRecentStickerKeys(), []);
  });

  it('uses a single deadline timeout for 400ms cooldown (zero 20Hz churn) and cleans up on dispose', () => {
    assert.equal(computeNextCooldownTickDelayMs(0), 0);
    assert.equal(computeNextCooldownTickDelayMs(400), 400);
    assert.equal(computeNextCooldownTickDelayMs(1000), 1000);
    assert.equal(computeNextCooldownTickDelayMs(2500), 500);

    let nowMs = 10_000;
    let nextTimerId = 1;
    const scheduled = new Map<number, { fn: () => void; fireAt: number }>();
    let clearedCount = 0;
    let scheduledCount = 0;

    const fakeEnv = {
      now: () => nowMs,
      setTimeout: (fn: () => void, ms: number) => {
        scheduledCount += 1;
        const id = nextTimerId++;
        scheduled.set(id, { fn, fireAt: nowMs + ms });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimeout: (id: ReturnType<typeof setTimeout>) => {
        if (scheduled.delete(id as unknown as number)) {
          clearedCount += 1;
        }
      },
    };

    const updates: Array<{ remainingMs: number; totalMs: number }> = [];
    const controller = createCooldownController((s) => {
      updates.push({ remainingMs: s.remainingMs, totalMs: s.totalMs });
    }, fakeEnv);

    // 1. Default 400ms cooldown -> exactly 1 timer scheduled, 2 updates total (start + done)
    controller.start(STICKER_COOLDOWN_MS);
    assert.equal(controller.isCoolingDownNow(), true);
    assert.equal(scheduledCount, 1);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].remainingMs, 400);

    // Advance past 400ms deadline
    nowMs += 400;
    for (const [id, entry] of Array.from(scheduled.entries())) {
      if (entry.fireAt <= nowMs) {
        scheduled.delete(id);
        entry.fn();
      }
    }
    assert.equal(controller.isCoolingDownNow(), false);
    assert.equal(updates.length, 2);
    assert.equal(updates[1].remainingMs, 0);

    // 2. Long 429 cooldown (2200ms) -> disposed mid-flight cleans up active timeout cleanly
    controller.start(2200);
    assert.equal(scheduled.size, 1);
    controller.dispose();
    assert.equal(scheduled.size, 0);
    assert.ok(clearedCount >= 1);
    assert.equal(controller.isCoolingDownNow(), false);

    // 3. Guard against re-introducing 50ms setInterval in chat-stickers.ts
    const stickersSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/chat-stickers.ts'),
      'utf8',
    );
    assert.equal(/setInterval\s*\(/.test(stickersSource), false);
  });
});
