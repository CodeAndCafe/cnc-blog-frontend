import { useCallback, useEffect, useRef, useState } from 'react';

import type { IChatSticker } from '@/types/model/chat';

export const STICKER_COOLDOWN_MS = 400;
const SHORT_COOLDOWN_SINGLE_SHOT_THRESHOLD_MS = 1000;
const LONG_COOLDOWN_COARSE_TICK_MS = 500;
export const OPTIMISTIC_STICKER_ID_PREFIX = 'opt-sticker-';
export const OPTIMISTIC_TEXT_ID_PREFIX = 'opt-msg-';

export const RECENT_STICKERS_STORAGE_KEY = 'cnc_chat_recent_stickers_v1';
export const MAX_RECENT_STICKERS = 8;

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

export function getStickerKeyLite(packId: string, stickerId: string): string {
  return `${packId}:${stickerId}`;
}

export function loadRecentStickerKeysLite(): string[] {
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

export function recordRecentStickerLite(
  packId: string,
  stickerId: string,
): string[] {
  const key = getStickerKeyLite(packId.trim(), stickerId.trim());
  if (!packId.trim() || !stickerId.trim()) return loadRecentStickerKeysLite();
  const prev = loadRecentStickerKeysLite().filter((item) => item !== key);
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

export function getLocalizedStickerLabelLite(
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

export interface StickerRateLimitInfoLite {
  isRateLimited: boolean;
  retryAfterMs: number;
  message: string;
}

export function extractStickerRateLimitLite(
  error: unknown,
): StickerRateLimitInfoLite {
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

export function useStickerCooldownLite() {
  const [state, setState] = useState<{
    remainingMs: number;
    totalMs: number;
    expiresAt: number;
  }>({
    remainingMs: 0,
    totalMs: STICKER_COOLDOWN_MS,
    expiresAt: 0,
  });

  const expiresAtRef = useRef(0);
  const totalMsRef = useRef(STICKER_COOLDOWN_MS);
  const timerIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disposedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerIdRef.current !== null) {
      clearTimeout(timerIdRef.current);
      timerIdRef.current = null;
    }
  }, []);

  const scheduleNext = useCallback(() => {
    clearTimer();
    if (disposedRef.current || expiresAtRef.current <= 0) return;
    const left = Math.max(0, expiresAtRef.current - Date.now());
    if (left <= 0) {
      expiresAtRef.current = 0;
      setState({ remainingMs: 0, totalMs: totalMsRef.current, expiresAt: 0 });
      return;
    }
    const delay =
      left <= SHORT_COOLDOWN_SINGLE_SHOT_THRESHOLD_MS
        ? left
        : Math.min(LONG_COOLDOWN_COARSE_TICK_MS, left);
    timerIdRef.current = setTimeout(() => {
      timerIdRef.current = null;
      if (disposedRef.current) return;
      const nextLeft = Math.max(0, expiresAtRef.current - Date.now());
      if (nextLeft <= 0) {
        expiresAtRef.current = 0;
        setState({ remainingMs: 0, totalMs: totalMsRef.current, expiresAt: 0 });
        return;
      }
      setState({
        remainingMs: nextLeft,
        totalMs: totalMsRef.current,
        expiresAt: expiresAtRef.current,
      });
      scheduleNext();
    }, delay);
  }, [clearTimer]);

  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
      clearTimer();
      expiresAtRef.current = 0;
    };
  }, [clearTimer]);

  const startCooldown = useCallback(
    (durationMs = STICKER_COOLDOWN_MS) => {
      if (disposedRef.current) return;
      const safeDuration = Math.max(200, Math.round(durationMs));
      const nextExpires = Date.now() + safeDuration;
      if (nextExpires > expiresAtRef.current) {
        expiresAtRef.current = nextExpires;
        totalMsRef.current = safeDuration;
        setState({
          remainingMs: safeDuration,
          totalMs: safeDuration,
          expiresAt: nextExpires,
        });
        scheduleNext();
      }
    },
    [scheduleNext],
  );

  const isCoolingDownNow = useCallback(
    () => expiresAtRef.current > Date.now(),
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
