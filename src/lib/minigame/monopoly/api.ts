import { getBrowserCookies } from '@/lib/cookies';
import {
  normalizeGuestProfilePayload,
  normalizeLeaderboardPayload,
  normalizeMatchHistoryPayload,
  normalizeRoomSnapshot,
  serializeActionForBackend,
} from '@/lib/minigame/monopoly/backendAdapter';
import {
  clearStoredGuestProfile,
  clearStoredGuestToken,
  createLocalFallbackGuestProfile,
  getStoredGuestToken,
  setStoredGuestProfile,
  setStoredGuestToken,
} from '@/lib/minigame/monopoly/guestSession';
import type {
  ActionPayload,
  CreateRoomRequest,
  GuestProfile,
  LeaderboardFilter,
  LeaderboardResponse,
  LeaderboardRuleFilter,
  LeaderboardSort,
  MatchHistoryItem,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import { getRuntimeApiUrl } from '@/lib/runtime-config';

const API_BASE_PATH = '/api/minigames';
const REQUEST_TIMEOUT_MS = 12_000;

export interface ApiCallOptions {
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

function buildHeaders(options?: ApiCallOptions): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  const bearer = resolveBearerToken(options?.authToken);
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }
  const guest = resolveGuestToken(options?.guestToken);
  if (guest) {
    headers['X-Guest-Token'] = guest;
  }
  return headers;
}

interface RawFetchResult {
  ok: boolean;
  status: number;
  data: unknown;
  offline: boolean;
  error?: string;
}

async function minigameFetch(
  path: string,
  init?: {
    method?: string;
    body?: unknown;
    options?: ApiCallOptions;
  },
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

    // Only treat network errors (status 0), gateway errors (502-504), or
    // non-JSON 404 responses (unmounted API proxy) as offline.
    // JSON 404s from the API (e.g. stale guest token or invalid room code) are online domain responses.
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

export async function initOrFetchGuestSession(
  params?: { displayName?: string } & ApiCallOptions,
): Promise<{ profile: GuestProfile; guestToken: string; offline: boolean }> {
  const existingToken = resolveGuestToken(params?.guestToken);
  if (existingToken) {
    const getRes = await minigameFetch(`${API_BASE_PATH}/guest-session`, {
      method: 'GET',
      options: params,
    });
    if (getRes.ok) {
      const normalized = normalizeGuestProfilePayload(getRes.data);
      if (normalized) {
        const token = normalized.guestToken || existingToken;
        const merged = { ...normalized.profile, guestToken: token };
        setStoredGuestToken(token);
        setStoredGuestProfile(merged);
        return { profile: merged, guestToken: token, offline: false };
      }
    }
    if (getRes.offline) {
      const fallback = createLocalFallbackGuestProfile(params?.displayName);
      return { profile: fallback, guestToken: existingToken, offline: true };
    }
    // Stale or revoked guest token returned JSON 401/404 from live backend -> clear and re-provision.
    clearStoredGuestToken();
    clearStoredGuestProfile();
  }

  const postRes = await minigameFetch(`${API_BASE_PATH}/guest-session`, {
    method: 'POST',
    body: params?.displayName ? { displayName: params.displayName } : {},
    options: params,
  });
  if (postRes.ok) {
    const normalized = normalizeGuestProfilePayload(postRes.data);
    if (normalized) {
      const token = normalized.guestToken || existingToken;
      if (token) setStoredGuestToken(token);
      const merged = { ...normalized.profile, guestToken: token || undefined };
      setStoredGuestProfile(merged);
      return { profile: merged, guestToken: token, offline: false };
    }
  }

  const fallback = createLocalFallbackGuestProfile(params?.displayName);
  return { profile: fallback, guestToken: existingToken, offline: true };
}

export async function updateGuestProfile(
  displayName: string,
  options?: ApiCallOptions,
): Promise<{ profile: GuestProfile; offline: boolean; error?: string }> {
  const res = await minigameFetch(`${API_BASE_PATH}/guest-session`, {
    method: 'PATCH',
    body: { displayName },
    options,
  });
  if (res.ok) {
    const normalized = normalizeGuestProfilePayload(res.data);
    if (normalized) {
      const token = normalized.guestToken || resolveGuestToken(options?.guestToken);
      const merged = { ...normalized.profile, guestToken: token || undefined };
      setStoredGuestProfile(merged);
      return { profile: merged, offline: false };
    }
  }
  const fallback = createLocalFallbackGuestProfile(displayName);
  return { profile: fallback, offline: res.offline, error: res.error };
}

export async function claimGuestSession(
  options?: ApiCallOptions,
): Promise<{ claimed: boolean; mergedGames?: number; error?: string }> {
  const guestToken = resolveGuestToken(options?.guestToken);
  if (!guestToken) {
    return { claimed: false, error: 'No guest session token to claim' };
  }
  const res = await minigameFetch(`${API_BASE_PATH}/guest-session/claim`, {
    method: 'POST',
    body: { guestToken },
    options,
  });
  if (res.ok) {
    clearStoredGuestToken();
    clearStoredGuestProfile();
    const rec =
      res.data && typeof res.data === 'object'
        ? (res.data as Record<string, unknown>)
        : {};
    const mergedGames =
      typeof rec.mergedGames === 'number' ? rec.mergedGames : undefined;
    return { claimed: true, mergedGames };
  }
  return { claimed: false, error: res.error };
}

export async function listMonopolyRooms(
  options?: ApiCallOptions,
): Promise<{ rooms: RoomSnapshot[]; offline: boolean }> {
  const res = await minigameFetch(`${API_BASE_PATH}/monopoly/rooms`, {
    method: 'GET',
    options,
  });
  if (!res.ok) {
    return { rooms: [], offline: res.offline };
  }
  const payload = res.data;
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && 'rooms' in payload && Array.isArray((payload as { rooms?: unknown }).rooms)
      ? ((payload as { rooms: unknown[] }).rooms)
      : payload && typeof payload === 'object' && 'data' in payload && Array.isArray((payload as { data?: unknown }).data)
        ? ((payload as { data: unknown[] }).data)
        : [];

  const rooms = list
    .map((item) => normalizeRoomSnapshot(item))
    .filter((r): r is RoomSnapshot => Boolean(r));
  return { rooms, offline: false };
}

export async function createMonopolyRoom(
  req: CreateRoomRequest,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await minigameFetch(`${API_BASE_PATH}/monopoly/rooms`, {
    method: 'POST',
    body: {
      name: req.name,
      mode: req.mode === 'online_pvp' ? 'online' : req.mode,
      maxPlayers: req.maxPlayers,
      botCount: req.botCount,
      botDifficulty: req.botDifficulty ?? 'medium',
      tokenId: req.tokenId ?? 'nonla',
      rules: req.rules,
      ...(req.isPrivate !== undefined ? { isPrivate: req.isPrivate } : {}),
    },
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return {
    room: normalizeRoomSnapshot(res.data),
    offline: false,
  };
}

export async function getMonopolyRoom(
  roomIdOrCode: string,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomIdOrCode)}`,
    { method: 'GET', options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export async function joinMonopolyRoom(
  roomIdOrCode: string,
  payload?: { tokenId?: TokenId },
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomIdOrCode)}/join`,
    { method: 'POST', body: payload ?? {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export async function startMonopolyRoom(
  roomId: string,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export async function submitMonopolyAction(
  roomId: string,
  action: ActionPayload,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/action`,
    {
      method: 'POST',
      body: serializeActionForBackend(action),
      options,
    },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export async function stepMonopolyAi(
  roomId: string,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/step-ai`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export async function leaveMonopolyRoom(
  roomId: string,
  options?: ApiCallOptions,
): Promise<{ ok: boolean; offline: boolean }> {
  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/leave`,
    { method: 'POST', body: {}, options },
  );
  return { ok: res.ok, offline: res.offline };
}

export async function fetchMonopolyLeaderboard(
  params?: {
    filter?: LeaderboardFilter;
    ruleMode?: LeaderboardRuleFilter;
    sort?: LeaderboardSort;
    limit?: number;
    offset?: number;
  } & ApiCallOptions,
): Promise<{ data: LeaderboardResponse; offline: boolean }> {
  const filter: LeaderboardFilter = params?.filter ?? 'all';
  const ruleMode: LeaderboardRuleFilter = params?.ruleMode ?? 'official';
  const sort: LeaderboardSort = params?.sort ?? 'elo';
  const limit = params?.limit ?? 25;
  const offset = params?.offset ?? 0;

  const qs = new URLSearchParams({
    filter,
    ruleMode,
    sort,
    limit: String(limit),
    offset: String(offset),
  });

  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/leaderboard?${qs.toString()}`,
    { method: 'GET', options: params },
  );
  if (!res.ok) {
    return {
      data: {
        entries: [],
        total: 0,
        limit,
        offset,
        filter,
        ruleMode,
        sort,
        myEntry: null,
      },
      offline: res.offline,
    };
  }
  return {
    data: normalizeLeaderboardPayload(res.data, {
      filter,
      ruleMode,
      sort,
      limit,
      offset,
    }),
    offline: false,
  };
}

export async function fetchMonopolyHistory(
  params?: { limit?: number; offset?: number } & ApiCallOptions,
): Promise<{ items: MatchHistoryItem[]; offline: boolean }> {
  const qs = new URLSearchParams({
    limit: String(params?.limit ?? 15),
    offset: String(params?.offset ?? 0),
  });
  const res = await minigameFetch(
    `${API_BASE_PATH}/monopoly/history?${qs.toString()}`,
    { method: 'GET', options: params },
  );
  if (!res.ok) {
    return { items: [], offline: res.offline };
  }
  return {
    items: normalizeMatchHistoryPayload(res.data),
    offline: false,
  };
}

export interface MonopolyStreamHandlers {
  onRoomUpdate: (room: RoomSnapshot) => void;
  onConnected?: () => void;
  onResync?: () => void;
  onError?: (message: string) => void;
  authToken?: string;
  guestToken?: string;
}

/**
 * Opens an SSE EventSource to `/api/minigames/monopoly/rooms/{roomId}/stream`
 * with automatic exponential-backoff reconnect and snapshot resync.
 */
export function subscribeMonopolyRoomStream(
  roomId: string,
  handlers: MonopolyStreamHandlers,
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
    const res = await getMonopolyRoom(roomId, {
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
      const room = normalizeRoomSnapshot(parsed);
      if (room) {
        handlers.onRoomUpdate(room);
      }
    } catch {
      // Ignore malformed keepalive or non-JSON frames
    }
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
    const url = `${base}${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/stream${suffix}`;

    try {
      source = new EventSource(url, { withCredentials: true });
    } catch (err: unknown) {
      handlers.onError?.(
        err instanceof Error ? err.message : 'Unable to open SSE stream',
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
      handlers.onError?.('Stream disconnected, reconnecting...');
      scheduleReconnect();
    };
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
