import { EMOJI_CATALOG_PRIMARY } from '@/lib/chat/emojiCatalogDataPrimary';
import { EMOJI_CATALOG_SECONDARY } from '@/lib/chat/emojiCatalogDataSecondary';
import { scoreSearchMatch } from '@/lib/chat/searchNormalize';

export type EmojiCategoryId =
  | 'recent'
  | 'smileys'
  | 'gestures'
  | 'hearts'
  | 'animals'
  | 'food'
  | 'activities'
  | 'tech'
  | 'flags';

export interface IEmojiItem {
  emoji: string;
  name: string;
  keywords: string[];
  category: Exclude<EmojiCategoryId, 'recent'>;
}

export interface IEmojiCategoryMeta {
  id: EmojiCategoryId;
  labelKey: string;
  defaultLabel: string;
}

export const QUICK_REACTION_EMOJIS = [
  '👍',
  '❤️',
  '😂',
  '😮',
  '😢',
  '🔥',
] as const;

export const EMOJI_CATEGORIES: readonly IEmojiCategoryMeta[] = [
  { id: 'recent', labelKey: 'chat.emojiCatRecent', defaultLabel: 'Recent' },
  { id: 'smileys', labelKey: 'chat.emojiCatSmileys', defaultLabel: 'Smileys' },
  {
    id: 'gestures',
    labelKey: 'chat.emojiCatGestures',
    defaultLabel: 'Gestures',
  },
  {
    id: 'hearts',
    labelKey: 'chat.emojiCatHearts',
    defaultLabel: 'Hearts & Symbols',
  },
  {
    id: 'animals',
    labelKey: 'chat.emojiCatAnimals',
    defaultLabel: 'Animals & Nature',
  },
  {
    id: 'food',
    labelKey: 'chat.emojiCatFood',
    defaultLabel: 'Food & Coffee',
  },
  {
    id: 'activities',
    labelKey: 'chat.emojiCatActivities',
    defaultLabel: 'Activities & Travel',
  },
  {
    id: 'tech',
    labelKey: 'chat.emojiCatTech',
    defaultLabel: 'Tech & Objects',
  },
  {
    id: 'flags',
    labelKey: 'chat.emojiCatFlags',
    defaultLabel: 'Flags & Combos',
  },
];

export const EMOJI_CATALOG: readonly IEmojiItem[] = [
  ...EMOJI_CATALOG_PRIMARY,
  ...EMOJI_CATALOG_SECONDARY,
];

const EMOJI_BY_GLYPH = new Map<string, IEmojiItem>();
const EMOJIS_BY_CATEGORY = new Map<
  Exclude<EmojiCategoryId, 'recent'>,
  IEmojiItem[]
>();

for (let i = 0; i < EMOJI_CATALOG.length; i += 1) {
  const item = EMOJI_CATALOG[i];
  if (!EMOJI_BY_GLYPH.has(item.emoji)) {
    EMOJI_BY_GLYPH.set(item.emoji, item);
  }
  const list = EMOJIS_BY_CATEGORY.get(item.category);
  if (list) {
    list.push(item);
  } else {
    EMOJIS_BY_CATEGORY.set(item.category, [item]);
  }
}

export const RECENT_EMOJIS_STORAGE_KEY = 'cnc_chat_recent_emojis_v1';
export const MAX_RECENT_EMOJIS = 24;

export function getEmojiItem(emoji: string): IEmojiItem | undefined {
  return EMOJI_BY_GLYPH.get(emoji);
}

export function getEmojiLabel(emoji: string): string {
  return EMOJI_BY_GLYPH.get(emoji)?.name ?? emoji;
}

export function loadRecentEmojis(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_EMOJIS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0,
      )
      .slice(0, MAX_RECENT_EMOJIS);
  } catch {
    return [];
  }
}

export function recordRecentEmoji(emoji: string): string[] {
  const trimmed = emoji.trim();
  if (!trimmed) return loadRecentEmojis();
  const prev = loadRecentEmojis().filter((item) => item !== trimmed);
  const next = [trimmed, ...prev].slice(0, MAX_RECENT_EMOJIS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        RECENT_EMOJIS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return next;
}

export function clearRecentEmojis(): string[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(RECENT_EMOJIS_STORAGE_KEY);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return [];
}

export function searchEmojis(query: string): IEmojiItem[] {
  const trimmed = query.trim();
  if (!trimmed) return [...EMOJI_CATALOG];

  const scored: Array<{ item: IEmojiItem; score: number; index: number }> = [];
  for (let i = 0; i < EMOJI_CATALOG.length; i += 1) {
    const item = EMOJI_CATALOG[i];
    if (item.emoji.includes(trimmed)) {
      scored.push({ item, score: 120, index: i });
      continue;
    }
    const score = scoreSearchMatch(
      [item.name, item.category, ...item.keywords],
      trimmed,
    );
    if (score > 0) {
      scored.push({ item, score, index: i });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.item);
}

export function getEmojisByCategory(
  category: Exclude<EmojiCategoryId, 'recent'>,
): IEmojiItem[] {
  return [...(EMOJIS_BY_CATEGORY.get(category) ?? [])];
}
