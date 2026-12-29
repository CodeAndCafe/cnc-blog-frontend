import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  buildUniquePostSlug,
  computePostSlugBase,
  generatePostSlug,
  previewUpdatedPostSlug,
  uuidRandomSuffix,
} from '@/utils/post-slug';

const SAMPLE_UUID = '0195f12a-3b4c-7d8e-9f0a-1b2c3d4e5f60';
const SAMPLE_SUFFIX = '3d4e5f60';

describe('post-slug Go speakingurl@7.0.0 parity', () => {
  it('matches Go slug.GeneratePostSlug on Vietnamese diacritics, quirks, symbols, and currencies', () => {
    const cases: Array<[string, string]> = [
      ['Học Lập Trình Rust Cơ Bản', 'hoc-lap-trinh-rust-co-ban'],
      ['Bài Viết Đọc Ghi MongoDB', 'bai-viet-doc-ghi-mongodb'],
      [`Café & Rust 🚀 ${'\u2014'} 100% Fast!`, 'cafe-rust-100-fast'],
      ['hello_world_test', 'hello_world_test'],
      ['Rust & Node.js: 100$ / 500₫', 'rust-node-js-100usd-500vnd'],
      // ExactV7Quirks: 'ỏ'/'Ỏ' omitted and 'Ử' -> 'ư' sanitized to '-'
      ['Câu hỏi về Ửng hộ', 'cau-h-i-ve-ng-ho'],
      ['Ỏng ẹo và ở nhà cùng thử nghiệm', 'ng-eo-va-o-nha-cung-thu-nghiem'],
      ['Ä Ö Ü ß', 'ae-oe-ue-ss'],
      [
        '€50 £20 ¥100 元10 円5 ฿99 ₹40 ¢5',
        'eur50-gbp20-cny100-cny10-yen5-thb99-inr40-cent5',
      ],
      ['   \u00A0\uFEFFHello   World\u3000  ', 'hello-world'],
      ['🎉🚀🔥', ''],
      ['日本語のタイトル', ''],
    ];

    for (const [input, expected] of cases) {
      assert.equal(
        generatePostSlug(input),
        expected,
        `generatePostSlug(${JSON.stringify(input)})`,
      );
    }
  });

  it('matches Go slug.GeneratePostSlug across international scripts', () => {
    const cases: Array<[string, string]> = [
      ['Привет мир', 'privet-mir'],
      ['Polski żółć łódź', 'polski-zolc-lodz'],
      ['Český článek', 'cesky-clanek'],
      ['Slovenský článok ľĺŕ', 'slovensky-clanok-llr'],
      ['Ελληνικά Ωmega βήτα', 'ellinika-wmega-vita'],
      ['Latviešu āēģīķļņū', 'latviesu-aegiklnu'],
      ['Македонски ЌЉЊ ќљњ', 'makedonski-kjljnj-kjljnj'],
      ['Українська ЄІЇҐ єіїґ', 'ukrayinska-yeiyig-yeiyig'],
      ['Српски ђјћџ ЂЈЋЏ', 'srpski-djjcdz-djjcdz'],
      ['مرحبا بالعالم ٢٠٢٦', 'mrhba-balaalm-2026'],
      ['ދިވެހި', 'dhivehi'],
      ['မြန်မာ ၁၂၃', 'myanma-123'],
    ];

    for (const [input, expected] of cases) {
      assert.equal(
        generatePostSlug(input),
        expected,
        `generatePostSlug(${JSON.stringify(input)})`,
      );
    }
  });

  it('matches Go SpeakingURL truncation at 120 chars with ExactV7Quirks', () => {
    assert.equal(generatePostSlug('a'.repeat(130)).length, 119);

    const words = 'word '.repeat(30).trim();
    const wordSlug = generatePostSlug(words);
    assert.equal(wordSlug.length, 119);
    assert.equal(wordSlug.endsWith('-'), false);

    // Lucky boundary: separator sits right at index 120
    const lucky = `${'a'.repeat(120)}-tail`;
    assert.equal(generatePostSlug(lucky), 'a'.repeat(120));

    const longTail = `abc-def-ghi-${'z'.repeat(115)}`;
    assert.equal(generatePostSlug(longTail), 'abc-def-ghi');
  });
});

describe('computePostSlugBase, buildUniquePostSlug, and previewUpdatedPostSlug', () => {
  it('extracts the last 8 lowercase hex chars from UUID without hyphens', () => {
    assert.equal(uuidRandomSuffix(SAMPLE_UUID, 8), SAMPLE_SUFFIX);
    assert.equal(uuidRandomSuffix(SAMPLE_UUID.toUpperCase(), 8), SAMPLE_SUFFIX);
  });

  it('falls back through en -> vi -> ja -> post-<8hex> when primary title has no slug base', () => {
    assert.equal(
      computePostSlugBase('日本語タイトル', {
        ja: { title: '日本語タイトル', description: '' },
        vi: { title: 'Hướng dẫn Rust', description: '' },
        en: { title: 'Rust Guide', description: '' },
      }),
      'rust-guide',
    );
    assert.equal(
      computePostSlugBase('日本語タイトル', {
        ja: { title: '日本語タイトル', description: '' },
        vi: { title: 'Hướng dẫn Rust', description: '' },
      }),
      'huong-dan-rust',
    );
    assert.equal(
      computePostSlugBase('日本語タイトル', {
        ja: { title: '日本語タイトル', description: '' },
      }),
      '',
    );
    assert.equal(
      buildUniquePostSlug(SAMPLE_UUID, '日本語タイトル', {
        ja: { title: '日本語タイトル', description: '' },
      }),
      `post-${SAMPLE_SUFFIX}`,
    );
    assert.equal(
      buildUniquePostSlug(SAMPLE_UUID, 'Học Rust', null),
      `hoc-rust-${SAMPLE_SUFFIX}`,
    );
  });

  it('enforces the No-Churn rule for legacy slugs, punctuation-only edits, and secondary locale edits', () => {
    // Legacy slug without -<8hex> preserved when body/description/punctuation changes only
    assert.equal(
      previewUpdatedPostSlug({
        existingId: SAMPLE_UUID,
        existingSlug: 'legacy-rust-guide',
        existingTitle: 'Legacy Rust Guide',
        existingDefaultLocale: 'en',
        nextTitle: '  Legacy Rust Guide!!!  ',
        nextDefaultLocale: 'en',
      }),
      'legacy-rust-guide',
    );

    // Editing secondary locale while default locale title stays unchanged preserves slug
    assert.equal(
      previewUpdatedPostSlug({
        existingId: SAMPLE_UUID,
        existingSlug: `hoc-rust-${SAMPLE_SUFFIX}`,
        existingTitle: 'Học Rust',
        existingDefaultLocale: 'vi',
        existingTranslations: {
          vi: { title: 'Học Rust', description: 'Mô tả' },
          en: { title: 'Learn Rust', description: 'Desc' },
        },
        nextTitle: 'Học Rust',
        nextDefaultLocale: 'vi',
        nextTranslations: {
          vi: { title: 'Học Rust', description: 'Mô tả mới' },
          en: { title: 'Mastering Rust 2026', description: 'New desc' },
        },
      }),
      `hoc-rust-${SAMPLE_SUFFIX}`,
    );
  });

  it('computes the updated canonical slug when default-locale title or defaultLocale changes', () => {
    // Default-locale title changed on a legacy slug -> transitions to <new-base>-<8hex>
    assert.equal(
      previewUpdatedPostSlug({
        existingId: SAMPLE_UUID,
        existingSlug: 'legacy-rust-guide',
        existingTitle: 'Legacy Rust Guide',
        existingDefaultLocale: 'en',
        nextTitle: 'Modern Go & Rust Guide',
        nextDefaultLocale: 'en',
      }),
      `modern-go-rust-guide-${SAMPLE_SUFFIX}`,
    );

    // Switching defaultLocale from vi to en updates slug to English title base
    assert.equal(
      previewUpdatedPostSlug({
        existingId: SAMPLE_UUID,
        existingSlug: `hoc-rust-${SAMPLE_SUFFIX}`,
        existingTitle: 'Học Rust',
        existingDefaultLocale: 'vi',
        existingTranslations: {
          vi: { title: 'Học Rust', description: 'Mô tả' },
          en: { title: 'Learn Rust Fast', description: 'Desc' },
        },
        nextTitle: 'Learn Rust Fast',
        nextDefaultLocale: 'en',
        nextTranslations: {
          vi: { title: 'Học Rust', description: 'Mô tả' },
          en: { title: 'Learn Rust Fast', description: 'Desc' },
        },
      }),
      `learn-rust-fast-${SAMPLE_SUFFIX}`,
    );

    // Switching from Latin title to Japanese-only title with no fallback -> post-<8hex>
    assert.equal(
      previewUpdatedPostSlug({
        existingId: SAMPLE_UUID,
        existingSlug: `hoc-rust-${SAMPLE_SUFFIX}`,
        existingTitle: 'Học Rust',
        existingDefaultLocale: 'vi',
        nextTitle: '日本語のみの記事',
        nextDefaultLocale: 'ja',
        nextTranslations: {
          ja: { title: '日本語のみの記事', description: '概要' },
        },
      }),
      `post-${SAMPLE_SUFFIX}`,
    );
  });

  it('keeps pages.editPost i18n keys synced across vi, en, ja with zero en/em dashes', () => {
    const localesDir = path.resolve(process.cwd(), 'src/locales');
    const vi = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'vi.json'), 'utf8'),
    ) as { pages: { editPost: Record<string, string> } };
    const en = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'en.json'), 'utf8'),
    ) as { pages: { editPost: Record<string, string> } };
    const ja = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'ja.json'), 'utf8'),
    ) as { pages: { editPost: Record<string, string> } };

    const viKeys = Object.keys(vi.pages.editPost).sort();
    const enKeys = Object.keys(en.pages.editPost).sort();
    const jaKeys = Object.keys(ja.pages.editPost).sort();
    assert.deepEqual(enKeys, viKeys);
    assert.deepEqual(jaKeys, viKeys);

    for (const requiredKey of [
      'slugPreservedHint',
      'slugAutoUpdateHint',
      'slugWillUpdateBadge',
      'slugRedirectNote',
    ]) {
      assert.ok(vi.pages.editPost[requiredKey]);
      assert.ok(en.pages.editPost[requiredKey]);
      assert.ok(ja.pages.editPost[requiredKey]);
    }

    for (const [lang, section] of [
      ['vi', vi.pages.editPost],
      ['en', en.pages.editPost],
      ['ja', ja.pages.editPost],
    ] as const) {
      for (const [key, val] of Object.entries(section)) {
        assert.equal(
          /[\u2013\u2014]/.test(val),
          false,
          `Unexpected en/em dash in ${lang}.pages.editPost.${key}`,
        );
      }
    }
  });
});
