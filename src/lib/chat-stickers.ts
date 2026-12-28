import { useCallback, useEffect, useRef, useState } from 'react';

import { getChatStickersRequest } from '@/requests/chat';

import type { IChatSticker, IChatStickerPack } from '@/types/model/chat';

export const STICKER_COOLDOWN_MS = 400;
export const OPTIMISTIC_STICKER_ID_PREFIX = 'opt-sticker-';
export const OPTIMISTIC_TEXT_ID_PREFIX = 'opt-msg-';

export function isOptimisticStickerMessageId(id?: string | null): boolean {
  return typeof id === 'string' && id.startsWith(OPTIMISTIC_STICKER_ID_PREFIX);
}

export function isOptimisticChatMessageId(id?: string | null): boolean {
  return (
    typeof id === 'string' &&
    (id.startsWith(OPTIMISTIC_STICKER_ID_PREFIX) ||
      id.startsWith(OPTIMISTIC_TEXT_ID_PREFIX))
  );
}

const STICKER_CDN_ROOT = 'https://s3.codeandcafe.com/cnc-blog/stickers';
const RECENT_STICKERS_STORAGE_KEY = 'cnc_chat_recent_stickers_v1';
const MAX_RECENT_STICKERS = 8;

function makeSticker(
  packId: string,
  id: string,
  vi: string,
  en: string,
  ja: string,
  keywords: string[],
): IChatSticker {
  return {
    id,
    packId,
    url: `${STICKER_CDN_ROOT}/${packId}/${id}.webp`,
    label: { vi, en, ja },
    keywords,
    width: 512,
    height: 512,
  };
}

export const FALLBACK_STICKER_PACKS: readonly IChatStickerPack[] = [
  {
    id: 'capybara',
    name: 'Capybara Chill',
    iconUrl: `${STICKER_CDN_ROOT}/capybara/hi.webp`,
    stickers: [
      makeSticker('capybara', 'hi', 'Xin chào', 'Hi!', 'やあ！', [
        'hi',
        'hello',
        'chao',
        'xin chao',
        'wave',
      ]),
      makeSticker('capybara', 'love', 'Yêu thương', 'Love', '大好き', [
        'love',
        'heart',
        'yeu',
        'tim',
        'thuong',
      ]),
      makeSticker('capybara', 'haha', 'Cười xỉu', 'Haha', 'ははは', [
        'haha',
        'lol',
        'cuoi',
        'vui',
        'laugh',
      ]),
      makeSticker(
        'capybara',
        'coffee',
        'Cà phê code',
        'Coffee & Code',
        'コーヒータイム',
        ['coffee', 'cafe', 'code', 'work', 'ca phe'],
      ),
      makeSticker('capybara', 'ok', 'Ok luôn', 'OK!', 'オッケー', [
        'ok',
        'good',
        'thumbs up',
        'duoc',
        'chuan',
      ]),
      makeSticker('capybara', 'cry', 'Huhu', 'Cry', 'えんえん', [
        'cry',
        'sad',
        'huhu',
        'khoc',
        'buon',
      ]),
      makeSticker('capybara', 'shocked', 'Hả?!', 'Shocked', 'ええっ！？', [
        'shock',
        'wow',
        'ha',
        'bat ngo',
        'surprised',
      ]),
      makeSticker('capybara', 'sleepy', 'Buồn ngủ', 'Sleepy', 'ねむい', [
        'sleep',
        'zzz',
        'ngu',
        'buon ngu',
        'tired',
      ]),
      makeSticker('capybara', 'angry', 'Dỗi rồi', 'Pouty', 'ぷんぷん', [
        'angry',
        'mad',
        'doi',
        'gian',
        'grumpy',
      ]),
      makeSticker('capybara', 'chill', 'Thư giãn', 'Chill', 'まったり', [
        'chill',
        'relax',
        'yuzu',
        'thu gian',
        'onsen',
      ]),
      makeSticker('capybara', 'party', 'Quẩy lên', 'Party!', 'やったー！', [
        'party',
        'yay',
        'celebrate',
        'chuc mung',
        'quay',
      ]),
      makeSticker('capybara', 'shy', 'Ngại quá', 'Shy', 'てれる', [
        'shy',
        'blush',
        'ngai',
        'xau ho',
        'cute',
      ]),
      makeSticker('capybara', 'thumbs_down', 'Không ổn', 'Nope', 'ムリ', [
        'no',
        'nope',
        'khong',
        'khong on',
        'reject',
        'thumbs down',
      ]),
      makeSticker('capybara', 'thinking', 'Để xem...', 'Hmm...', 'うーん', [
        'think',
        'hmm',
        'de xem',
        'suy nghi',
        'wonder',
      ]),
      makeSticker('capybara', 'cool', 'Quá đỉnh', 'Cool', 'イケてる', [
        'cool',
        'sunglasses',
        'dinh',
        'ngau',
        'pro',
        'swag',
      ]),
      makeSticker('capybara', 'hungry', 'Đói quá', 'Hungry', 'お腹すいた', [
        'hungry',
        'eat',
        'food',
        'doi',
        'an',
        'com',
      ]),
      makeSticker('capybara', 'sorry', 'Xin lỗi nha', 'Sorry', 'ごめんね', [
        'sorry',
        'apologize',
        'xin loi',
        'forgive',
        'bow',
      ]),
      makeSticker(
        'capybara',
        'working',
        'Chạy deadline',
        'Grinding',
        '残業中',
        ['work', 'deadline', 'code', 'busy', 'laptop', 'panic'],
      ),
      makeSticker('capybara', 'money', 'Lương về!', 'Payday!', '給料日！', [
        'money',
        'rich',
        'payday',
        'luong',
        'tien',
        'cash',
      ]),
      makeSticker(
        'capybara',
        'mindblown',
        'Ủa alo?!',
        'Mind Blown',
        '頭パンク',
        ['mindblown', 'wow', 'ua alo', 'soc', 'explode', 'brain'],
      ),
    ],
  },
  {
    id: 'cat_meme',
    name: 'Mèo Meme',
    iconUrl: `${STICKER_CDN_ROOT}/cat_meme/huh.webp`,
    stickers: [
      makeSticker('cat_meme', 'huh', 'Hả??', 'Huh?!', 'はぁ？', [
        'huh',
        'cat',
        'meo',
        'ha',
        'confused',
        'meme',
      ]),
      makeSticker(
        'cat_meme',
        'crying_thumbs_up',
        'Ổn mà...',
        "I'm Fine",
        '大丈夫...',
        ['cry', 'fine', 'on ma', 'khoc', 'thumbs up', 'sad', 'meo'],
      ),
      makeSticker('cat_meme', 'smug', 'Chắc chưa?', 'Smug', 'ドヤ顔', [
        'smug',
        'chac chua',
        'salad',
        'cat',
        'meme',
        'smirk',
      ]),
      makeSticker('cat_meme', 'side_eye', 'Nhìn gì?', 'Side Eye', 'ジト目', [
        'side eye',
        'sus',
        'nhin gi',
        'lieu',
        'judge',
        'meo',
      ]),
      makeSticker('cat_meme', 'scream', 'Á á á!', 'AAAA!', 'ぎゃー！', [
        'scream',
        'panic',
        'het',
        'so',
        'aaa',
        'cat',
        'meme',
      ]),
      makeSticker('cat_meme', 'pop_cat', 'Măm măm', 'Pop!', 'パクッ', [
        'pop',
        'popcat',
        'mam mam',
        'eat',
        'mouth',
        'meo',
      ]),
      makeSticker('cat_meme', 'polite', 'Dạ vâng', 'Polite', 'かしこまり', [
        'polite',
        'da vang',
        'awkward',
        'smile',
        'beluga',
        'meo',
      ]),
      makeSticker('cat_meme', 'ban_hammer', 'Gõ đầu!', 'Bonk!', 'ボンク！', [
        'bonk',
        'hammer',
        'go dau',
        'ban',
        'angry',
        'meo',
      ]),
      makeSticker('cat_meme', 'vibing', 'Quẩy nhạc', 'Vibing', 'ノリノリ', [
        'vibe',
        'vibing',
        'music',
        'nhac',
        'chill',
        'headphone',
        'meo',
      ]),
      makeSticker(
        'cat_meme',
        'loading',
        'Đang load...',
        'Loading...',
        '処理中...',
        ['loading', 'lag', 'blank', 'brain', 'dang load', 'meo'],
      ),
      makeSticker('cat_meme', 'rich', 'Đại gia', 'Rich Cat', 'お金持ち', [
        'rich',
        'cash',
        'dai gia',
        'tien',
        'boss',
        'cool',
        'meo',
      ]),
      makeSticker('cat_meme', 'dead_inside', 'Hết cứu', 'Done', 'もう無理', [
        'dead',
        'tired',
        'het cuu',
        'met',
        'done',
        'ghost',
        'meo',
      ]),
    ],
  },
  {
    id: 'husky',
    name: 'Husky Ngáo',
    iconUrl: `${STICKER_CDN_ROOT}/husky/derp.webp`,
    stickers: [
      makeSticker('husky', 'derp', 'Ngáo ngơ', 'Derp', 'アホ顔', [
        'derp',
        'husky',
        'ngao',
        'dog',
        'silly',
        'tongue',
      ]),
      makeSticker('husky', 'awoo', 'Gâu ù ù!', 'Awoo!', 'アオーン！', [
        'awoo',
        'howl',
        'gau',
        'sing',
        'husky',
        'dog',
      ]),
      makeSticker('husky', 'judge', 'Chê nha', 'Judging', 'ジト目', [
        'judge',
        'che',
        'deadpan',
        'bruh',
        'husky',
        'dog',
      ]),
      makeSticker('husky', 'happy', 'Mừng quá!', 'Yay!', 'うれしい！', [
        'happy',
        'yay',
        'mung',
        'vui',
        'excited',
        'husky',
      ]),
      makeSticker('husky', 'shock', 'Cái gì cơ?!', 'Whaaat?!', 'マジで！？', [
        'shock',
        'what',
        'cai gi co',
        'wow',
        'surprised',
        'husky',
      ]),
      makeSticker(
        'husky',
        'dramatic',
        'Ôi trời ơi!',
        'Dramatic',
        'オーマイガー',
        ['dramatic', 'faint', 'oi troi oi', 'drama', 'omg', 'husky'],
      ),
      makeSticker('husky', 'beg', 'Cho miếng đi', 'Please!', 'ちょうだい', [
        'beg',
        'please',
        'xin',
        'cho mieng di',
        'puppy eyes',
        'husky',
      ]),
      makeSticker('husky', 'sleep', 'Khò khò', 'Zzz...', 'ぐーぐー', [
        'sleep',
        'zzz',
        'kho kho',
        'ngu',
        'nap',
        'husky',
      ]),
      makeSticker('husky', 'rage', 'Cọc rồi nha', 'Spicy!', 'おこ！', [
        'rage',
        'angry',
        'coc',
        'gian',
        'mad',
        'husky',
      ]),
      makeSticker('husky', 'love', 'Yêu lắm', 'Love u!', 'だいすき', [
        'love',
        'heart',
        'yeu',
        'tim',
        'hug',
        'husky',
      ]),
      makeSticker('husky', 'zoomies', 'Chạy lẹ!', 'Zoomies!', '爆走！', [
        'zoomies',
        'run',
        'chay le',
        'fast',
        'speed',
        'husky',
      ]),
      makeSticker('husky', 'ok_boss', 'Rõ thưa sếp', 'Roger!', '了解！', [
        'ok',
        'roger',
        'salute',
        'ro thua sep',
        'yes',
        'husky',
      ]),
    ],
  },
];

let cachedStickerPacks: IChatStickerPack[] | null = null;
let inFlightStickerPacksPromise: Promise<IChatStickerPack[]> | null = null;

function cloneFallbackPacks(): IChatStickerPack[] {
  return FALLBACK_STICKER_PACKS.map((pack) => ({
    ...pack,
    stickers: pack.stickers.map((s) => ({
      ...s,
      label: { ...s.label },
      keywords: s.keywords ? [...s.keywords] : undefined,
    })),
  }));
}

export async function loadStickerPacks(): Promise<IChatStickerPack[]> {
  if (cachedStickerPacks) {
    return cachedStickerPacks;
  }
  if (!inFlightStickerPacksPromise) {
    inFlightStickerPacksPromise = getChatStickersRequest()
      .then((res) => {
        const apiPacks = Array.isArray(res?.packs)
          ? res.packs.filter(
              (pack) =>
                Boolean(pack?.id) &&
                Array.isArray(pack.stickers) &&
                pack.stickers.length > 0,
            )
          : [];
        const resolved =
          apiPacks.length > 0 ? apiPacks : cloneFallbackPacks();
        cachedStickerPacks = resolved;
        return resolved;
      })
      .catch(() => {
        return cloneFallbackPacks();
      })
      .finally(() => {
        inFlightStickerPacksPromise = null;
      });
  }
  return inFlightStickerPacksPromise;
}

export function useStickerCatalog(enabled = true): {
  packs: IChatStickerPack[];
  loading: boolean;
} {
  const [packs, setPacks] = useState<IChatStickerPack[]>(
    () => cachedStickerPacks ?? cloneFallbackPacks(),
  );
  const [loading, setLoading] = useState<boolean>(
    () => enabled && !cachedStickerPacks,
  );

  useEffect(() => {
    if (!enabled) return;
    if (cachedStickerPacks) {
      setPacks(cachedStickerPacks);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void loadStickerPacks().then((loaded) => {
      if (cancelled) return;
      setPacks(loaded);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { packs, loading };
}

export function getStickerKey(packId: string, stickerId: string): string {
  return `${packId}:${stickerId}`;
}

export function loadRecentStickerKeys(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STICKERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is string =>
          typeof item === 'string' && item.includes(':') && item.length > 2,
      )
      .slice(0, MAX_RECENT_STICKERS);
  } catch {
    return [];
  }
}

export function recordRecentSticker(
  packId: string,
  stickerId: string,
): string[] {
  const key = getStickerKey(packId.trim(), stickerId.trim());
  if (!packId.trim() || !stickerId.trim()) return loadRecentStickerKeys();
  const prev = loadRecentStickerKeys().filter((item) => item !== key);
  const next = [key, ...prev].slice(0, MAX_RECENT_STICKERS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        RECENT_STICKERS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return next;
}

export function resolveRecentStickers(
  packs: IChatStickerPack[],
  keys: string[],
): IChatSticker[] {
  if (!keys.length || !packs.length) return [];
  const lookup = new Map<string, IChatSticker>();
  for (const pack of packs) {
    for (const sticker of pack.stickers) {
      lookup.set(getStickerKey(sticker.packId || pack.id, sticker.id), sticker);
    }
  }
  const result: IChatSticker[] = [];
  for (const key of keys) {
    const found = lookup.get(key);
    if (found) result.push(found);
  }
  return result;
}

export function getLocalizedStickerLabel(
  sticker: Pick<IChatSticker, 'id' | 'label'>,
  lang?: string,
): string {
  const normalized = (lang || 'vi').toLowerCase();
  if (normalized.startsWith('ja')) {
    return (
      sticker.label?.ja ||
      sticker.label?.en ||
      sticker.label?.vi ||
      sticker.id
    );
  }
  if (normalized.startsWith('en')) {
    return (
      sticker.label?.en ||
      sticker.label?.vi ||
      sticker.label?.ja ||
      sticker.id
    );
  }
  return (
    sticker.label?.vi ||
    sticker.label?.en ||
    sticker.label?.ja ||
    sticker.id
  );
}

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function searchStickers(
  packs: IChatStickerPack[],
  query: string,
): IChatSticker[] {
  const q = normalizeSearchText(query.trim());
  const all = packs.flatMap((pack) => pack.stickers);
  if (!q) return all;

  return all.filter((sticker) => {
    if (normalizeSearchText(sticker.id).includes(q)) return true;
    if (normalizeSearchText(sticker.label?.vi || '').includes(q)) return true;
    if (normalizeSearchText(sticker.label?.en || '').includes(q)) return true;
    if ((sticker.label?.ja || '').toLowerCase().includes(query.trim().toLowerCase())) {
      return true;
    }
    return (sticker.keywords || []).some((kw) =>
      normalizeSearchText(kw).includes(q),
    );
  });
}

export function findStickerById(
  packId: string,
  stickerId: string,
): IChatSticker | null {
  const normalizedPack = packId.trim();
  const normalizedId = stickerId.trim();
  if (!normalizedPack || !normalizedId) return null;
  const source = cachedStickerPacks ?? FALLBACK_STICKER_PACKS;
  for (const pack of source) {
    for (const sticker of pack.stickers) {
      if (
        (sticker.packId || pack.id) === normalizedPack &&
        sticker.id === normalizedId
      ) {
        return sticker;
      }
    }
  }
  return null;
}

export function findStickerByViLabel(viLabel: string): IChatSticker | null {
  const trimmed = viLabel.trim().toLowerCase();
  if (!trimmed) return null;
  const source = cachedStickerPacks ?? FALLBACK_STICKER_PACKS;
  for (const pack of source) {
    for (const sticker of pack.stickers) {
      if ((sticker.label?.vi || '').trim().toLowerCase() === trimmed) {
        return sticker;
      }
    }
  }
  return null;
}

export interface StickerRateLimitInfo {
  isRateLimited: boolean;
  retryAfterMs: number;
  message: string;
}

export function extractStickerRateLimit(error: unknown): StickerRateLimitInfo {
  if (!error || typeof error !== 'object') {
    return { isRateLimited: false, retryAfterMs: 0, message: '' };
  }

  const obj = error as {
    status?: unknown;
    statusCode?: unknown;
    error?: unknown;
    code?: unknown;
    retryAfterMs?: unknown;
    message?: unknown;
    response?: {
      status?: unknown;
      data?: {
        error?: unknown;
        code?: unknown;
        retryAfterMs?: unknown;
        message?: unknown;
      };
    };
  };

  const rawStatus = obj.status ?? obj.statusCode ?? obj.response?.status;
  const status = typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);
  const errCode =
    (typeof obj.error === 'string' && obj.error) ||
    (typeof obj.code === 'string' && obj.code) ||
    (typeof obj.response?.data?.error === 'string' &&
      obj.response.data.error) ||
    (typeof obj.response?.data?.code === 'string' && obj.response.data.code) ||
    '';

  const isRateLimited =
    status === 429 || errCode === 'STICKER_RATE_LIMITED';

  const rawRetry = obj.retryAfterMs ?? obj.response?.data?.retryAfterMs;
  const parsedRetry =
    typeof rawRetry === 'number' ? rawRetry : Number(rawRetry);
  const retryAfterMs =
    Number.isFinite(parsedRetry) && parsedRetry > 0
      ? Math.round(parsedRetry)
      : isRateLimited
        ? STICKER_COOLDOWN_MS
        : 0;

  const rawMsg =
    (typeof obj.message === 'string' && obj.message.trim()) ||
    (typeof obj.response?.data?.message === 'string' &&
      obj.response.data.message.trim()) ||
    '';

  return {
    isRateLimited,
    retryAfterMs,
    message: rawMsg,
  };
}

export function useStickerCooldown() {
  const [remainingMs, setRemainingMs] = useState(0);
  const [totalMs, setTotalMs] = useState(STICKER_COOLDOWN_MS);
  const expiresAtRef = useRef<number>(0);

  const startCooldown = useCallback((durationMs = STICKER_COOLDOWN_MS) => {
    const safeDuration = Math.max(200, Math.round(durationMs));
    const nextExpires = Date.now() + safeDuration;
    if (nextExpires > expiresAtRef.current) {
      expiresAtRef.current = nextExpires;
      setTotalMs(safeDuration);
      setRemainingMs(safeDuration);
    }
  }, []);

  const isCoolingDownNow = useCallback(
    () => expiresAtRef.current > Date.now(),
    [],
  );

  const isActive = remainingMs > 0;

  useEffect(() => {
    if (!isActive) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, expiresAtRef.current - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        expiresAtRef.current = 0;
        window.clearInterval(timer);
      }
    }, 50);

    return () => {
      window.clearInterval(timer);
    };
  }, [isActive]);

  return {
    cooldownRemainingMs: remainingMs,
    cooldownTotalMs: totalMs,
    isCoolingDown: remainingMs > 0,
    isCoolingDownNow,
    startCooldown,
  };
}
