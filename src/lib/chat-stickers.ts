import { useCallback, useEffect, useRef, useState } from 'react';

import { getChatStickersRequest } from '@/requests/chat';

import type { IChatSticker, IChatStickerPack } from '@/types/model/chat';

export const STICKER_COOLDOWN_MS = 400;
export const OPTIMISTIC_STICKER_ID_PREFIX = 'opt-sticker-';

export function isOptimisticStickerMessageId(id?: string | null): boolean {
  return typeof id === 'string' && id.startsWith(OPTIMISTIC_STICKER_ID_PREFIX);
}

const STICKER_CDN_BASE = 'https://s3.codeandcafe.com/cnc-blog/stickers/capybara';
const RECENT_STICKERS_STORAGE_KEY = 'cnc_chat_recent_stickers_v1';
const MAX_RECENT_STICKERS = 8;

function makeCapybaraSticker(
  id: string,
  vi: string,
  en: string,
  ja: string,
  keywords: string[],
): IChatSticker {
  return {
    id,
    packId: 'capybara',
    url: `${STICKER_CDN_BASE}/${id}.webp`,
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
    iconUrl: `${STICKER_CDN_BASE}/hi.webp`,
    stickers: [
      makeCapybaraSticker('hi', 'Xin chào', 'Hi!', 'やあ！', [
        'hi',
        'hello',
        'chao',
        'xin chao',
        'wave',
      ]),
      makeCapybaraSticker('love', 'Yêu thương', 'Love', '大好き', [
        'love',
        'heart',
        'yeu',
        'tim',
        'thuong',
      ]),
      makeCapybaraSticker('haha', 'Cười xỉu', 'Haha', 'ははは', [
        'haha',
        'lol',
        'cuoi',
        'vui',
        'laugh',
      ]),
      makeCapybaraSticker(
        'coffee',
        'Cà phê code',
        'Coffee & Code',
        'コーヒータイム',
        ['coffee', 'cafe', 'code', 'work', 'ca phe'],
      ),
      makeCapybaraSticker('ok', 'Ok luôn', 'OK!', 'オッケー', [
        'ok',
        'good',
        'thumbs up',
        'duoc',
        'chuan',
      ]),
      makeCapybaraSticker('cry', 'Huhu', 'Cry', 'えんえん', [
        'cry',
        'sad',
        'huhu',
        'khoc',
        'buon',
      ]),
      makeCapybaraSticker('shocked', 'Hả?!', 'Shocked', 'ええっ！？', [
        'shock',
        'wow',
        'ha',
        'bat ngo',
        'surprised',
      ]),
      makeCapybaraSticker('sleepy', 'Buồn ngủ', 'Sleepy', 'ねむい', [
        'sleep',
        'zzz',
        'ngu',
        'buon ngu',
        'tired',
      ]),
      makeCapybaraSticker('angry', 'Dỗi rồi', 'Pouty', 'ぷんぷん', [
        'angry',
        'mad',
        'doi',
        'gian',
        'grumpy',
      ]),
      makeCapybaraSticker('chill', 'Thư giãn', 'Chill', 'まったり', [
        'chill',
        'relax',
        'yuzu',
        'thu gian',
        'onsen',
      ]),
      makeCapybaraSticker('party', 'Quẩy lên', 'Party!', 'やったー！', [
        'party',
        'yay',
        'celebrate',
        'chuc mung',
        'quay',
      ]),
      makeCapybaraSticker('shy', 'Ngại quá', 'Shy', 'てれる', [
        'shy',
        'blush',
        'ngai',
        'xau ho',
        'cute',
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
