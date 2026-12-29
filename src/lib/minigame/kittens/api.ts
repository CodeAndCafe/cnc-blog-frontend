import { getBrowserCookies } from '@/lib/cookies';
import {
  normalizeKittensHistoryPayload,
  normalizeKittensLeaderboardPayload,
  normalizeKittensMatchState,
  normalizeKittensRoomSnapshot,
  normalizeKittensRoomSummary,
} from '@/lib/minigame/kittens/backendAdapter';
import type {
  CreateKittensRoomRequest,
  KittensActionPayload,
  KittensAvatarId,
  KittensHistoryItem,
  KittensLeaderboardFilter,
  KittensLeaderboardModeFilter,
  KittensLeaderboardResponse,
  KittensRoomSnapshot,
  KittensRoomSummary,
  UpdateKittensRoomConfigRequest,
} from '@/lib/minigame/kittens/types';
import { getStoredGuestToken } from '@/lib/minigame/monopoly/guestSession';
import { getRuntimeApiUrl } from '@/lib/runtime-config';

export {
  normalizeKittensHistoryPayload,
  normalizeKittensLeaderboardPayload,
  normalizeKittensMatchState,
  normalizeKittensRoomSnapshot,
  normalizeKittensRoomSummary,
};

const KITTENS_API_BASE = '/api/minigames/kittens';
const REQUEST_TIMEOUT_MS = 12_000;

export interface KittensApiCallOptions {
  authToken?: string;
  guestToken?: string;
  signal?: AbortSignal;
}

function resolveApiBaseUrl(): string {
  const configured = getRuntimeApiUrl();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

function resolveBearerToken(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const cookies = getBrowserCookies();
  if (!cookies) return '';
  const raw = cookies.get('accessToken') || cookies.get('ssoToken');
  return typeof raw === 'string' ? raw.trim() : '';
}

function resolveGuestToken(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  return getStoredGuestToken();
}

function buildHeaders(options?: KittensApiCallOptions): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const bearer = resolveBearerToken(options?.authToken);
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  const guest = resolveGuestToken(options?.guestToken);
  if (guest) headers['X-Guest-Token'] = guest;
  return headers;
}

interface RawFetchResult {
  ok: boolean;
  status: number;
  data: unknown;
  offline: boolean;
  error?: string;
}

async function kittensFetch(
  path: string,
  init?: { method?: string; body?: unknown; options?: KittensApiCallOptions },
): Promise<RawFetchResult> {
  const base = resolveApiBaseUrl();
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const method = (init?.method || 'GET').toUpperCase();
  const headers = buildHeaders(init?.options);
  if (init?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const externalSignal = init?.options?.signal;
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: 'include',
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = text;
      }
    }
    if (res.ok) {
      return { ok: true, status: res.status, data: parsed, offline: false };
    }
    const isJsonObject =
      parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
    const isUnavailable =
      res.status === 502 ||
      res.status === 503 ||
      res.status === 504 ||
      (res.status === 404 && !isJsonObject);
    const errMsg =
      parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message?: unknown }).message ?? '')
        : parsed && typeof parsed === 'object' && 'error' in parsed
          ? String((parsed as { error?: unknown }).error ?? '')
          : `HTTP ${res.status}`;
    return {
      ok: false,
      status: res.status,
      data: parsed,
      offline: isUnavailable,
      error: errMsg || `HTTP ${res.status}`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 0,
      data: null,
      offline: true,
      error: err instanceof Error ? err.message : 'Network unavailable',
    };
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}

export async function listKittensRooms(
  options?: KittensApiCallOptions,
): Promise<{ rooms: KittensRoomSummary[]; offline: boolean }> {
  const res = await kittensFetch(`${KITTENS_API_BASE}/rooms`, {
    method: 'GET',
    options,
  });
  if (!res.ok) return { rooms: [], offline: res.offline };
  const payload = res.data;
  const list = Array.isArray(payload)
    ? payload
    : payload &&
        typeof payload === 'object' &&
        'rooms' in payload &&
        Array.isArray((payload as { rooms?: unknown }).rooms)
      ? (payload as { rooms: unknown[] }).rooms
      : [];
  const rooms = list
    .map((item) => normalizeKittensRoomSummary(item))
    .filter((r): r is KittensRoomSummary => Boolean(r));
  return { rooms, offline: false };
}

export async function createKittensRoom(
  req: CreateKittensRoomRequest,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await kittensFetch(`${KITTENS_API_BASE}/rooms`, {
    method: 'POST',
    body: req,
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function getKittensRoom(
  roomIdOrCode: string,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}`,
    { method: 'GET', options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function joinKittensRoom(
  roomIdOrCode: string,
  payload?: { avatarId?: KittensAvatarId },
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}/join`,
    { method: 'POST', body: payload ?? {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function updateKittensRoomConfig(
  roomId: string,
  payload: UpdateKittensRoomConfigRequest,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/config`,
    { method: 'POST', body: payload, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function startKittensRoom(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function sendKittensAction(
  roomId: string,
  action: KittensActionPayload,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: action, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function stepKittensAi(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  acted: boolean;
  offline: boolean;
  error?: string;
}> {
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/step-ai`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, acted: false, offline: res.offline, error: res.error };
  }
  const acted =
    res.data && typeof res.data === 'object' && 'acted' in res.data
      ? Boolean((res.data as { acted?: unknown }).acted)
      : true;
  return {
    room: normalizeKittensRoomSnapshot(res.data),
    acted,
    offline: false,
  };
}

export async function leaveKittensRoom(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<{
  ok: boolean;
  room: KittensRoomSnapshot | null;
  offline: boolean;
}> {
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/leave`,
    { method: 'POST', body: {}, options },
  );
  return {
    ok: res.ok,
    room: res.ok ? normalizeKittensRoomSnapshot(res.data) : null,
    offline: res.offline,
  };
}

export async function fetchKittensLeaderboard(
  params?: {
    mode?: KittensLeaderboardModeFilter;
    filter?: KittensLeaderboardFilter;
    sort?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } & KittensApiCallOptions,
): Promise<{ data: KittensLeaderboardResponse; offline: boolean }> {
  const mode: KittensLeaderboardModeFilter = params?.mode ?? 'all';
  const filter: KittensLeaderboardFilter = params?.filter ?? 'all';
  const limit = params?.limit ?? 20;
  const offset = params?.offset ?? 0;

  const qs = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (mode !== 'all') qs.set('mode', mode);
  if (filter !== 'all') qs.set('filter', filter);
  if (params?.sort?.trim()) qs.set('sort', params.sort.trim());
  if (params?.search?.trim()) qs.set('search', params.search.trim());

  const res = await kittensFetch(
    `${KITTENS_API_BASE}/leaderboard?${qs.toString()}`,
    { method: 'GET', options: params },
  );
  if (!res.ok) {
    return {
      data: {
        entries: [],
        myEntry: null,
        total: 0,
        mode,
        filter,
        limit,
        offset,
      },
      offline: res.offline,
    };
  }
  return {
    data: normalizeKittensLeaderboardPayload(res.data, {
      mode,
      filter,
      limit,
      offset,
    }),
    offline: false,
  };
}

export async function fetchKittensHistory(
  params?: { limit?: number } & KittensApiCallOptions,
): Promise<{ items: KittensHistoryItem[]; offline: boolean }> {
  const qs = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  const res = await kittensFetch(
    `${KITTENS_API_BASE}/history?${qs.toString()}`,
    { method: 'GET', options: params },
  );
  if (!res.ok) return { items: [], offline: res.offline };
  return {
    items: normalizeKittensHistoryPayload(res.data),
    offline: false,
  };
}

export interface KittensRoomStreamHandlers {
  onRoomUpdate: (room: KittensRoomSnapshot) => void;
  onConnected?: () => void;
  onResync?: () => void;
  onError?: (message: string) => void;
  authToken?: string;
  guestToken?: string;
}

export function subscribeKittensRoomStream(
  roomId: string,
  handlers: KittensRoomStreamHandlers,
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }

  let closed = false;
  let source: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  const triggerResync = async () => {
    if (closed) return;
    handlers.onResync?.();
    const res = await getKittensRoom(roomId, {
      authToken: handlers.authToken,
      guestToken: handlers.guestToken,
    });
    if (!closed && res.room) {
      handlers.onRoomUpdate(res.room);
    }
  };

  const handlePayload = (rawData: string) => {
    if (closed || !rawData) return;
    try {
      const parsed = JSON.parse(rawData) as unknown;
      const room = normalizeKittensRoomSnapshot(parsed);
      if (room) handlers.onRoomUpdate(room);
    } catch {
      // Ignore keepalive comments or malformed SSE frames
    }
  };

  const scheduleReconnect = () => {
    if (closed || reconnectTimer !== null) return;
    const delayMs = Math.min(15_000, 1_000 * Math.pow(2, attempt));
    attempt = Math.min(attempt + 1, 5);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delayMs);
  };

  const connect = () => {
    if (closed) return;
    const base = resolveApiBaseUrl();
    const qs = new URLSearchParams();
    const bearer = resolveBearerToken(handlers.authToken);
    const guest = resolveGuestToken(handlers.guestToken);
    if (bearer) qs.set('token', bearer);
    if (guest) qs.set('guestToken', guest);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const url = `${base}${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/stream${suffix}`;

    try {
      source = new EventSource(url, { withCredentials: true });
    } catch (err: unknown) {
      handlers.onError?.(
        err instanceof Error
          ? err.message
          : 'Unable to open Exploding Kittens SSE stream',
      );
      scheduleReconnect();
      return;
    }

    source.addEventListener('connected', (ev) => {
      const wasReconnect = attempt > 0;
      attempt = 0;
      handlers.onConnected?.();
      handlePayload((ev as MessageEvent<string>).data);
      if (wasReconnect) {
        void triggerResync();
      }
    });

    source.addEventListener('state_update', (ev) => {
      handlePayload((ev as MessageEvent<string>).data);
    });

    source.addEventListener('resync', () => {
      void triggerResync();
    });

    source.onmessage = (ev) => {
      handlePayload(ev.data);
    };

    source.onerror = () => {
      if (closed) return;
      source?.close();
      source = null;
      handlers.onError?.(
        'Exploding Kittens stream disconnected, reconnecting...',
      );
      scheduleReconnect();
    };
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (source) {
      source.close();
      source = null;
    }
  };
}
