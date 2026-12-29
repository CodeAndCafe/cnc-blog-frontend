import { useCallback, useEffect, useRef, useState } from 'react';

import {
  normalizeSearchText,
  scoreSearchMatch,
} from '@/lib/chat/searchNormalize';
import { FALLBACK_STICKER_PACKS } from '@/lib/stickers/fallbackPacks';

import { getChatStickersRequest } from '@/requests/chat';

import type { IChatSticker, IChatStickerPack } from '@/types/model/chat';

export { FALLBACK_STICKER_PACKS };

export const STICKER_COOLDOWN_MS = 400;
export const OPTIMISTIC_STICKER_ID_PREFIX = 'opt-sticker-';
export const OPTIMISTIC_TEXT_ID_PREFIX = 'opt-msg-';

export const RECENT_STICKERS_STORAGE_KEY = 'cnc_chat_recent_stickers_v1';
export const MAX_RECENT_STICKERS = 8;

const SHORT_COOLDOWN_SINGLE_SHOT_THRESHOLD_MS = 1000;
const LONG_COOLDOWN_COARSE_TICK_MS = 500;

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
        const resolved = apiPacks.length > 0 ? apiPacks : cloneFallbackPacks();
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

export function clearRecentStickers(): string[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(RECENT_STICKERS_STORAGE_KEY);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return [];
}

export function resolveRecentStickers(
  packs: readonly IChatStickerPack[],
  keys: readonly string[],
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
  return result.slice(0, MAX_RECENT_STICKERS);
}

export function getLocalizedStickerLabel(
  sticker: Pick<IChatSticker, 'id' | 'label'>,
  lang?: string,
): string {
  const normalized = (lang || 'vi').toLowerCase();
  if (normalized.startsWith('ja')) {
    return (
      sticker.label?.ja || sticker.label?.en || sticker.label?.vi || sticker.id
    );
  }
  if (normalized.startsWith('en')) {
    return (
      sticker.label?.en || sticker.label?.vi || sticker.label?.ja || sticker.id
    );
  }
  return (
    sticker.label?.vi || sticker.label?.en || sticker.label?.ja || sticker.id
  );
}

export function searchStickers(
  packs: readonly IChatStickerPack[],
  query: string,
): IChatSticker[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return packs.flatMap((pack) => pack.stickers);
  }

  const scored: Array<{
    sticker: IChatSticker;
    score: number;
    index: number;
  }> = [];
  let seq = 0;

  for (const pack of packs) {
    const packName = pack.name || '';
    const packIdSpaced = (pack.id || '').replace(/[_-]+/g, ' ');
    for (const sticker of pack.stickers) {
      const idSpaced = (sticker.id || '').replace(/[_-]+/g, ' ');
      const fields = [
        sticker.id,
        idSpaced,
        sticker.label?.vi || '',
        sticker.label?.en || '',
        sticker.label?.ja || '',
        ...(sticker.keywords || []),
        packName,
        packIdSpaced,
      ];
      const score = scoreSearchMatch(fields, trimmed);
      if (score > 0) {
        scored.push({ sticker, score, index: seq });
      }
      seq += 1;
    }
  }

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.sticker);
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
  const normalized = normalizeSearchText(trimmed);
  for (const pack of source) {
    for (const sticker of pack.stickers) {
      if (normalizeSearchText(sticker.label?.vi || '') === normalized) {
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

  const isRateLimited = status === 429 || errCode === 'STICKER_RATE_LIMITED';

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

/**
 * Computes the next timeout delay for a deadline-based cooldown.
 * Short cooldowns (<= 1000ms, including default 400ms) fire a single completion
 * timer with zero intermediate React ticks; long server 429 cooldowns tick at
 * a coarse 500ms interval (<= 2Hz) rather than 20Hz.
 */
export function computeNextCooldownTickDelayMs(remainingMs: number): number {
  if (remainingMs <= 0) return 0;
  if (remainingMs <= SHORT_COOLDOWN_SINGLE_SHOT_THRESHOLD_MS) {
    return remainingMs;
  }
  return Math.min(LONG_COOLDOWN_COARSE_TICK_MS, remainingMs);
}

export interface ICooldownTimerEnv {
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (id: ReturnType<typeof setTimeout>) => void;
}

export interface ICooldownController {
  start: (durationMs?: number) => void;
  isCoolingDownNow: () => boolean;
  getRemainingMs: () => number;
  getExpiresAt: () => number;
  dispose: () => void;
}

/**
 * Pure deadline-based cooldown scheduler with deterministic timer cleanup and
 * zero `setInterval` churn.
 */
export function createCooldownController(
  onUpdate: (state: {
    remainingMs: number;
    totalMs: number;
    expiresAt: number;
  }) => void,
  env?: ICooldownTimerEnv,
): ICooldownController {
  const clock: ICooldownTimerEnv = env ?? {
    now: () => Date.now(),
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (id) => globalThis.clearTimeout(id),
  };

  let expiresAt = 0;
  let totalMs = STICKER_COOLDOWN_MS;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const clearTimer = () => {
    if (timerId !== null) {
      clock.clearTimeout(timerId);
      timerId = null;
    }
  };

  const scheduleNext = () => {
    clearTimer();
    if (disposed || expiresAt <= 0) return;
    const left = Math.max(0, expiresAt - clock.now());
    if (left <= 0) {
      expiresAt = 0;
      onUpdate({ remainingMs: 0, totalMs, expiresAt: 0 });
      return;
    }
    const delay = computeNextCooldownTickDelayMs(left);
    timerId = clock.setTimeout(() => {
      timerId = null;
      if (disposed) return;
      const nextLeft = Math.max(0, expiresAt - clock.now());
      if (nextLeft <= 0) {
        expiresAt = 0;
        onUpdate({ remainingMs: 0, totalMs, expiresAt: 0 });
        return;
      }
      onUpdate({ remainingMs: nextLeft, totalMs, expiresAt });
      scheduleNext();
    }, delay);
  };

  return {
    start(durationMs = STICKER_COOLDOWN_MS) {
      if (disposed) return;
      const safeDuration = Math.max(200, Math.round(durationMs));
      const now = clock.now();
      const nextExpires = now + safeDuration;
      if (nextExpires > expiresAt) {
        expiresAt = nextExpires;
        totalMs = safeDuration;
        onUpdate({ remainingMs: safeDuration, totalMs, expiresAt });
        scheduleNext();
      }
    },
    isCoolingDownNow() {
      return expiresAt > clock.now();
    },
    getRemainingMs() {
      return Math.max(0, expiresAt - clock.now());
    },
    getExpiresAt() {
      return expiresAt;
    },
    dispose() {
      disposed = true;
      clearTimer();
      expiresAt = 0;
    },
  };
}

export function useStickerCooldown() {
  const [state, setState] = useState<{
    remainingMs: number;
    totalMs: number;
    expiresAt: number;
  }>({
    remainingMs: 0,
    totalMs: STICKER_COOLDOWN_MS,
    expiresAt: 0,
  });

  const controllerRef = useRef<ICooldownController | null>(null);

  useEffect(() => {
    const controller = createCooldownController((next) => {
      setState(next);
    });
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, []);

  const startCooldown = useCallback((durationMs = STICKER_COOLDOWN_MS) => {
    if (!controllerRef.current) {
      controllerRef.current = createCooldownController((next) => {
        setState(next);
      });
    }
    controllerRef.current.start(durationMs);
  }, []);

  const isCoolingDownNow = useCallback(
    () => controllerRef.current?.isCoolingDownNow() ?? false,
    [],
  );

  return {
    cooldownRemainingMs: state.remainingMs,
    cooldownTotalMs: state.totalMs,
    cooldownExpiresAt: state.expiresAt,
    isCoolingDown: state.remainingMs > 0,
    isCoolingDownNow,
    startCooldown,
  };
}
