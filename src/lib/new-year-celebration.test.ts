import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import { extractCoreLocaleSlice } from '@/lib/i18n/core-extract';
import { createI18nInstance } from '@/lib/i18n/engine';
import {
  buildReelSequence,
  computeYearTransition,
  getNewYearFallbackCopy,
  getNewYearStorageKey,
  hasSeenNewYearCelebration,
  isNewYearsDay,
  markNewYearCelebrationSeen,
  NEW_YEAR_PARTICLES,
  normalizeNewYearLocale,
  parsePreviewNewYearParam,
  resetInMemoryNewYearSeenForTests,
  resolveNewYearTrigger,
} from '@/lib/new-year-celebration';

interface SpyStorage {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  data: Map<string, string>;
  getCalls: number;
  setCalls: number;
}

function createSpyStorage(initial?: Record<string, string>): SpyStorage {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  const spy: SpyStorage = {
    data,
    getCalls: 0,
    setCalls: 0,
    storage: {
      getItem(key: string) {
        spy.getCalls += 1;
        return data.has(key) ? (data.get(key) ?? null) : null;
      },
      setItem(key: string, value: string) {
        spy.setCalls += 1;
        data.set(key, String(value));
      },
    },
  };
  return spy;
}

afterEach(() => {
  resetInMemoryNewYearSeenForTests();
});

describe('new-year-celebration pure date and transition logic', () => {
  it('detects January 1st accurately across years and stays false on Dec 31 and Jan 2', () => {
    assert.equal(isNewYearsDay(new Date(2027, 0, 1, 0, 0, 0)), true);
    assert.equal(isNewYearsDay(new Date(2027, 0, 1, 12, 30, 0)), true);
    assert.equal(isNewYearsDay(new Date(2027, 0, 1, 23, 59, 59)), true);
    assert.equal(isNewYearsDay(new Date(2028, 0, 1, 8, 0, 0)), true);
    assert.equal(isNewYearsDay(new Date(2030, 0, 1, 0, 0, 1)), true);
    assert.equal(isNewYearsDay(new Date(2100, 0, 1, 6, 0, 0)), true);

    assert.equal(isNewYearsDay(new Date(2026, 11, 31, 23, 59, 59)), false);
    assert.equal(isNewYearsDay(new Date(2027, 0, 2, 0, 0, 0)), false);
    assert.equal(isNewYearsDay(new Date(2027, 1, 1, 10, 0, 0)), false);
    assert.equal(isNewYearsDay(new Date(Number.NaN)), false);
  });

  it('dynamically computes single-digit and multi-digit rollovers without hardcoding years', () => {
    const t2027 = computeYearTransition(2027);
    assert.equal(t2027.oldYear, 2026);
    assert.equal(t2027.newYear, 2027);
    assert.deepEqual(t2027.digits, [
      { index: 0, oldDigit: '2', newDigit: '2', changed: false },
      { index: 1, oldDigit: '0', newDigit: '0', changed: false },
      { index: 2, oldDigit: '2', newDigit: '2', changed: false },
      { index: 3, oldDigit: '6', newDigit: '7', changed: true },
    ]);

    const t2028 = computeYearTransition(2028);
    assert.equal(t2028.oldYear, 2027);
    assert.equal(t2028.newYear, 2028);
    assert.deepEqual(
      t2028.digits.filter((d) => d.changed).map((d) => d.index),
      [3],
    );

    const t2030 = computeYearTransition(2030);
    assert.equal(t2030.oldYear, 2029);
    assert.equal(t2030.newYear, 2030);
    assert.deepEqual(t2030.digits, [
      { index: 0, oldDigit: '2', newDigit: '2', changed: false },
      { index: 1, oldDigit: '0', newDigit: '0', changed: false },
      { index: 2, oldDigit: '2', newDigit: '3', changed: true },
      { index: 3, oldDigit: '9', newDigit: '0', changed: true },
    ]);

    const t2100 = computeYearTransition(2100);
    assert.equal(t2100.oldYear, 2099);
    assert.equal(t2100.newYear, 2100);
    assert.deepEqual(
      t2100.digits.filter((d) => d.changed).map((d) => d.index),
      [1, 2, 3],
    );

    const t3000 = computeYearTransition(3000);
    assert.equal(t3000.oldYear, 2999);
    assert.equal(t3000.newYear, 3000);
    assert.deepEqual(
      t3000.digits.filter((d) => d.changed).map((d) => d.index),
      [0, 1, 2, 3],
    );
  });

  it('builds mechanical odometer reel sequences starting at oldDigit and landing on newDigit', () => {
    const seq67 = buildReelSequence('6', '7', 1);
    assert.equal(seq67[0], '6');
    assert.equal(seq67[seq67.length - 1], '7');
    assert.equal(seq67.length, 12);

    const seq90 = buildReelSequence('9', '0', 1);
    assert.equal(seq90[0], '9');
    assert.equal(seq90[seq90.length - 1], '0');
    assert.equal(seq90.length, 12);

    assert.deepEqual(buildReelSequence('2', '2', 1), ['2']);
    assert.equal(NEW_YEAR_PARTICLES.length, 28);
  });
});

describe('new-year-celebration persistence and preview query handling', () => {
  it('persists once per year under cnc_new_year_celebration_seen_${newYear} and re-triggers next year', () => {
    const spy = createSpyStorage();
    assert.equal(getNewYearStorageKey(2027), 'cnc_new_year_celebration_seen_2027');

    const jan1_2027 = new Date(2027, 0, 1, 9, 0, 0);
    const first = resolveNewYearTrigger({
      now: jan1_2027,
      storage: spy.storage,
    });
    assert.equal(first.shouldShow, true);
    assert.equal(first.isPreview, false);
    assert.equal(first.transition?.oldYear, 2026);
    assert.equal(first.transition?.newYear, 2027);

    assert.equal(markNewYearCelebrationSeen(2027, spy.storage), true);
    assert.equal(spy.data.get('cnc_new_year_celebration_seen_2027'), '1');
    assert.equal(hasSeenNewYearCelebration(2027, spy.storage), true);

    const secondSameYear = resolveNewYearTrigger({
      now: jan1_2027,
      storage: spy.storage,
    });
    assert.equal(secondSameYear.shouldShow, false);
    assert.equal(secondSameYear.transition, null);

    // Next year Jan 1, 2028 must trigger cleanly with 2027 -> 2028
    const jan1_2028 = new Date(2028, 0, 1, 0, 0, 5);
    const nextYear = resolveNewYearTrigger({
      now: jan1_2028,
      storage: spy.storage,
    });
    assert.equal(nextYear.shouldShow, true);
    assert.equal(nextYear.isPreview, false);
    assert.equal(nextYear.transition?.oldYear, 2027);
    assert.equal(nextYear.transition?.newYear, 2028);
  });

  it('stays completely silent on Dec 31 and Jan 2 without preview flags', () => {
    const spy = createSpyStorage();
    const dec31 = resolveNewYearTrigger({
      now: new Date(2026, 11, 31, 23, 59, 59),
      storage: spy.storage,
    });
    assert.equal(dec31.shouldShow, false);
    assert.equal(dec31.transition, null);

    const jan2 = resolveNewYearTrigger({
      now: new Date(2027, 0, 2, 0, 0, 1),
      storage: spy.storage,
    });
    assert.equal(jan2.shouldShow, false);
    assert.equal(jan2.transition, null);
    assert.equal(spy.getCalls, 0);
    assert.equal(spy.setCalls, 0);
  });

  it('handles storage exceptions safely in private mode with in-memory fallback', () => {
    const throwingStorage: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };

    const jan1 = new Date(2027, 0, 1, 10, 0, 0);
    const before = resolveNewYearTrigger({
      now: jan1,
      storage: throwingStorage,
    });
    assert.equal(before.shouldShow, true);

    assert.equal(markNewYearCelebrationSeen(2027, throwingStorage), false);
    assert.equal(hasSeenNewYearCelebration(2027, throwingStorage), true);

    const after = resolveNewYearTrigger({
      now: jan1,
      storage: throwingStorage,
    });
    assert.equal(after.shouldShow, false);
  });

  it('supports ?previewNewYear=1 and ?previewNewYear=YYYY (2000..2999) without touching localStorage', () => {
    const dec31_2026 = new Date(2026, 11, 31, 18, 0, 0);
    const jan1_2027 = new Date(2027, 0, 1, 9, 0, 0);

    assert.equal(parsePreviewNewYearParam('?previewNewYear=1', dec31_2026), 2027);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=1', jan1_2027), 2027);
    assert.equal(parsePreviewNewYearParam('?foo=bar&previewNewYear=2030', dec31_2026), 2030);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=2000', dec31_2026), 2000);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=2999', dec31_2026), 2999);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=1999', dec31_2026), null);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=3000', dec31_2026), null);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=abc', dec31_2026), null);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=0', dec31_2026), null);

    // Even when 2027 is already marked seen in storage, preview bypasses and never touches storage
    const spy = createSpyStorage({
      cnc_new_year_celebration_seen_2027: '1',
    });

    const previewOne = resolveNewYearTrigger({
      now: jan1_2027,
      search: '?previewNewYear=1',
      storage: spy.storage,
    });
    assert.equal(previewOne.shouldShow, true);
    assert.equal(previewOne.isPreview, true);
    assert.equal(previewOne.transition?.oldYear, 2026);
    assert.equal(previewOne.transition?.newYear, 2027);

    const preview2030 = resolveNewYearTrigger({
      now: dec31_2026,
      search: '?previewNewYear=2030',
      storage: spy.storage,
    });
    assert.equal(preview2030.shouldShow, true);
    assert.equal(preview2030.isPreview, true);
    assert.equal(preview2030.transition?.oldYear, 2029);
    assert.equal(preview2030.transition?.newYear, 2030);

    const forced = resolveNewYearTrigger({
      now: dec31_2026,
      forcePreviewYear: 2100,
      storage: spy.storage,
    });
    assert.equal(forced.shouldShow, true);
    assert.equal(forced.isPreview, true);
    assert.equal(forced.transition?.oldYear, 2099);
    assert.equal(forced.transition?.newYear, 2100);

    // Zero storage reads or writes across all preview modes
    assert.equal(spy.getCalls, 0);
    assert.equal(spy.setCalls, 0);
  });
});

describe('new-year-celebration trilingual i18n parity across vi, en, ja', () => {
  it('syncs common.newYearCelebration keys across vi, en, ja and includes them in core SSR locale slice', () => {
    const localesDir = path.resolve(process.cwd(), 'src', 'locales');
    const vi = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'vi.json'), 'utf8'),
    ) as Record<string, unknown>;
    const en = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'en.json'), 'utf8'),
    ) as Record<string, unknown>;
    const ja = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'ja.json'), 'utf8'),
    ) as Record<string, unknown>;

    const coreVi = extractCoreLocaleSlice(vi);
    const coreCommon = coreVi.common as Record<string, unknown>;
    assert.ok(coreCommon.newYearCelebration);

    const i18n = createI18nInstance({
      resources: {
        vi: { translation: vi },
        en: { translation: en },
        ja: { translation: ja },
      },
      lng: 'vi',
      fallbackLng: 'vi',
    });

    assert.equal(
      i18n.t('common.newYearCelebration.farewell', { oldYear: 2026 }),
      'Tạm biệt 2026',
    );
    assert.equal(
      i18n.t('common.newYearCelebration.greeting', { newYear: 2027 }),
      'Chúc Mừng Năm Mới 2027!',
    );
    assert.equal(i18n.t('common.newYearCelebration.skip'), 'Bỏ qua');

    void i18n.changeLanguage('en');
    assert.equal(
      i18n.t('common.newYearCelebration.farewell', { oldYear: 2026 }),
      'Farewell 2026',
    );
    assert.equal(
      i18n.t('common.newYearCelebration.greeting', { newYear: 2027 }),
      'Happy New Year 2027!',
    );
    assert.equal(i18n.t('common.newYearCelebration.skip'), 'Skip');

    void i18n.changeLanguage('ja');
    assert.equal(
      i18n.t('common.newYearCelebration.farewell', { oldYear: 2026 }),
      'さようなら 2026',
    );
    assert.equal(
      i18n.t('common.newYearCelebration.greeting', { newYear: 2027 }),
      'あけましておめでとう 2027！',
    );
    assert.equal(i18n.t('common.newYearCelebration.skip'), 'スキップ');

    // Verify fallback helper matches locale normalization & copy
    assert.equal(normalizeNewYearLocale('ja-JP'), 'ja');
    assert.equal(normalizeNewYearLocale('en-US'), 'en');
    assert.equal(normalizeNewYearLocale('fr-FR'), 'vi');

    const transition = computeYearTransition(2027);
    assert.equal(getNewYearFallbackCopy('vi', transition).greeting, 'Chúc Mừng Năm Mới 2027!');
    assert.equal(getNewYearFallbackCopy('en', transition).greeting, 'Happy New Year 2027!');
    assert.equal(getNewYearFallbackCopy('ja', transition).greeting, 'あけましておめでとう 2027！');
  });
});
