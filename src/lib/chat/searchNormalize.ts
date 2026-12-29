/**
 * Shared Vietnamese / English / Japanese diacritic-insensitive search helpers
 * used by both Emoji search and Sticker search.
 */

const COMBINING_DIACRITICS_REGEX = /[\u0300-\u036f]/g;
const VIETNAMESE_D_REGEX = /[đĐ]/g;
const MULTI_SPACE_REGEX = /\s+/g;

/**
 * Normalizes text for accent-insensitive search across Vietnamese, English,
 * and Japanese:
 * - Applies NFKC to fold full-width ASCII / spaces (common with JA IME)
 * - Decomposes via NFD and strips Latin combining marks (U+0300..U+036F)
 * - Maps Vietnamese `đ` / `Đ` to `d`
 * - Recomposes to NFC so Japanese dakuten/handakuten stay intact
 * - Lowercases, trims, and collapses internal whitespace
 */
export function normalizeSearchText(value: string): string {
  if (!value) return '';
  return value
    .normalize('NFKC')
    .normalize('NFD')
    .replace(COMBINING_DIACRITICS_REGEX, '')
    .replace(VIETNAMESE_D_REGEX, 'd')
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(MULTI_SPACE_REGEX, ' ');
}

/**
 * Converts Katakana characters (U+30A1..U+30F6) to Hiragana (U+3041..U+3096)
 * so Japanese searches match regardless of kana script choice.
 */
export function foldJapaneseKana(value: string): string {
  if (!value) return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += value[i];
    }
  }
  return out;
}

export function normalizeSearchForMatch(value: string): string {
  return foldJapaneseKana(normalizeSearchText(value));
}

export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeSearchForMatch(query);
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

/**
 * Scores a searchable item against a query.
 * Returns 0 when not matched, or a positive relevance score (higher is better):
 * - 100: exact normalized match on a field
 * - 80: full normalized query prefix match
 * - 60: full normalized query substring match
 * - 40: all space-separated tokens match across fields
 */
export function scoreSearchMatch(
  fields: readonly string[],
  rawQuery: string,
): number {
  const normalizedQuery = normalizeSearchForMatch(rawQuery);
  if (!normalizedQuery) return 1;

  const normalizedFields: string[] = [];
  for (let i = 0; i < fields.length; i += 1) {
    const f = normalizeSearchForMatch(fields[i]);
    if (!f) continue;
    normalizedFields.push(f);
    if (f === normalizedQuery) return 100;
  }

  let bestScore = 0;
  for (let i = 0; i < normalizedFields.length; i += 1) {
    const f = normalizedFields[i];
    if (f.startsWith(normalizedQuery)) {
      bestScore = Math.max(bestScore, 80);
    } else if (f.includes(normalizedQuery)) {
      bestScore = Math.max(bestScore, 60);
    }
  }
  if (bestScore > 0) return bestScore;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length <= 1) return 0;

  const combined = normalizedFields.join(' ');
  const allMatch = tokens.every((token) => combined.includes(token));
  return allMatch ? 40 : 0;
}
