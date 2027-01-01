import {
  EMOJI_CATEGORIES,
  type EmojiCategoryId,
} from '@/lib/chat/emojiCatalog';

export type PersistedPickerTab = 'emoji' | 'sticker';

export interface IPersistedPickerState {
  activeTab: PersistedPickerTab;
  activeCategory: EmojiCategoryId;
  activeStickerPackId: string;
  scrollTopByKey: Record<string, number>;
}

export const PICKER_STATE_STORAGE_KEY = 'cnc_chat_picker_state_v1';

const VALID_CATEGORY_IDS = new Set<string>(
  EMOJI_CATEGORIES.map((category) => category.id),
);

const DEFAULT_PICKER_STATE: IPersistedPickerState = {
  activeTab: 'emoji',
  activeCategory: 'smileys',
  activeStickerPackId: 'capybara',
  scrollTopByKey: {},
};

let memoryState: IPersistedPickerState | null = null;

function sanitizeState(raw: unknown): IPersistedPickerState {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_PICKER_STATE,
      scrollTopByKey: {},
    };
  }
  const obj = raw as Record<string, unknown>;
  const activeTab: PersistedPickerTab =
    obj.activeTab === 'sticker' ? 'sticker' : 'emoji';
  const activeCategory: EmojiCategoryId =
    typeof obj.activeCategory === 'string' &&
    VALID_CATEGORY_IDS.has(obj.activeCategory)
      ? (obj.activeCategory as EmojiCategoryId)
      : 'smileys';
  const activeStickerPackId =
    typeof obj.activeStickerPackId === 'string' &&
    obj.activeStickerPackId.trim().length > 0
      ? obj.activeStickerPackId.trim()
      : 'capybara';

  const scrollTopByKey: Record<string, number> = {};
  if (
    obj.scrollTopByKey &&
    typeof obj.scrollTopByKey === 'object' &&
    !Array.isArray(obj.scrollTopByKey)
  ) {
    for (const [k, v] of Object.entries(
      obj.scrollTopByKey as Record<string, unknown>,
    )) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        scrollTopByKey[k] = Math.round(v);
      }
    }
  }

  return {
    activeTab,
    activeCategory,
    activeStickerPackId,
    scrollTopByKey,
  };
}

function readFromStorage(): IPersistedPickerState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(PICKER_STATE_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeToStorage(state: IPersistedPickerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(
      PICKER_STATE_STORAGE_KEY,
      JSON.stringify(state),
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getPersistedPickerState(): IPersistedPickerState {
  if (!memoryState) {
    memoryState = readFromStorage() ?? {
      ...DEFAULT_PICKER_STATE,
      scrollTopByKey: {},
    };
  }
  return {
    ...memoryState,
    scrollTopByKey: { ...memoryState.scrollTopByKey },
  };
}

export function updatePersistedPickerState(
  patch: Partial<Omit<IPersistedPickerState, 'scrollTopByKey'>>,
): IPersistedPickerState {
  const current = getPersistedPickerState();
  const next = sanitizeState({
    ...current,
    ...patch,
    scrollTopByKey: current.scrollTopByKey,
  });
  memoryState = next;
  writeToStorage(next);
  return {
    ...next,
    scrollTopByKey: { ...next.scrollTopByKey },
  };
}

export function getPickerScrollTop(scrollKey: string): number {
  const current = getPersistedPickerState();
  return current.scrollTopByKey[scrollKey] ?? 0;
}

export function setPickerScrollTop(scrollKey: string, scrollTop: number): void {
  if (!scrollKey) return;
  const safeTop =
    typeof scrollTop === 'number' && Number.isFinite(scrollTop) && scrollTop > 0
      ? Math.round(scrollTop)
      : 0;
  const current = getPersistedPickerState();
  if (current.scrollTopByKey[scrollKey] === safeTop) return;
  const next: IPersistedPickerState = {
    ...current,
    scrollTopByKey: {
      ...current.scrollTopByKey,
      [scrollKey]: safeTop,
    },
  };
  memoryState = next;
  writeToStorage(next);
}

export function resetPersistedPickerState(): void {
  memoryState = null;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage?.removeItem(PICKER_STATE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
