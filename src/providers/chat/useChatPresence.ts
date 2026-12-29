import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { useCallback, useEffect, useRef } from 'react';

import {
  getChatPresenceRequest,
  sendChatPresenceHeartbeatKeepalive,
  sendChatPresenceHeartbeatRequest,
} from '@/requests/chat';

import {
  createPresenceSessionId,
  extractPresenceFromConversations,
  isSamePresenceStatus,
  mergePresenceIntoConversations,
  normalizePresenceStatus,
} from './helpers';
import { PRESENCE_HEARTBEAT_INTERVAL_MS } from './types';

import type {
  IChatConversation,
  IChatPresenceStatus,
} from '@/types/model/chat';

interface UseChatPresenceStateParams {
  tokenRef: MutableRefObject<string>;
  sessionEpochRef: MutableRefObject<number>;
  setPresenceByUserId: Dispatch<
    SetStateAction<Record<string, IChatPresenceStatus>>
  >;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
}

export function useChatPresenceState({
  tokenRef,
  sessionEpochRef,
  setPresenceByUserId,
  updateConversations,
}: UseChatPresenceStateParams) {
  const presenceSessionIdRef = useRef<string>('');

  const getPresenceSessionId = useCallback((): string => {
    if (!presenceSessionIdRef.current) {
      presenceSessionIdRef.current = createPresenceSessionId();
    }
    return presenceSessionIdRef.current;
  }, []);

  const mergePresenceMap = useCallback(
    (updates: Record<string, IChatPresenceStatus>) => {
      const entries = Object.entries(updates);
      if (entries.length === 0) return;
      setPresenceByUserId((prev) => {
        let next: Record<string, IChatPresenceStatus> | null = null;
        for (const [uid, status] of entries) {
          if (!isSamePresenceStatus(prev[uid], status)) {
            if (!next) next = { ...prev };
            next[uid] = status;
          }
        }
        return next || prev;
      });
    },
    [setPresenceByUserId],
  );

  const applyPresenceUpdates = useCallback(
    (updates: Record<string, IChatPresenceStatus>) => {
      if (Object.keys(updates).length === 0) return;
      mergePresenceMap(updates);
      updateConversations((prev) =>
        mergePresenceIntoConversations(prev, updates),
      );
    },
    [mergePresenceMap, updateConversations],
  );

  const seedPresenceFromConversations = useCallback(
    (list: IChatConversation[]) => {
      const extracted = extractPresenceFromConversations(list);
      if (Object.keys(extracted).length > 0) {
        mergePresenceMap(extracted);
      }
    },
    [mergePresenceMap],
  );

  const fetchPresenceSnapshot = useCallback(async () => {
    if (!tokenRef.current) return;
    const epoch = sessionEpochRef.current;
    try {
      const res = await getChatPresenceRequest();
      if (sessionEpochRef.current !== epoch) return;
      const rawMap = res?.presence;
      if (!rawMap || typeof rawMap !== 'object') return;
      const normalized: Record<string, IChatPresenceStatus> = {};
      for (const [key, value] of Object.entries(rawMap)) {
        const status = normalizePresenceStatus(
          value && typeof value === 'object'
            ? { ...value, userId: value.userId || key }
            : null,
        );
        if (status) {
          normalized[status.userId] = status;
        }
      }
      if (Object.keys(normalized).length > 0) {
        applyPresenceUpdates(normalized);
      }
    } catch {
      // Keep UI responsive if presence snapshot endpoint is unavailable
    }
  }, [applyPresenceUpdates, sessionEpochRef, tokenRef]);

  return {
    getPresenceSessionId,
    applyPresenceUpdates,
    seedPresenceFromConversations,
    fetchPresenceSnapshot,
  };
}

interface UseChatPresenceHeartbeatParams {
  mounted: boolean;
  isAuthenticated: boolean;
  currentUserId: string;
  tokenRef: MutableRefObject<string>;
  lastAuthTokenRef: MutableRefObject<string>;
  getPresenceSessionId: () => string;
  applyPresenceUpdates: (updates: Record<string, IChatPresenceStatus>) => void;
  fetchPresenceSnapshot: () => Promise<void>;
}

export function useChatPresenceHeartbeat({
  mounted,
  isAuthenticated,
  currentUserId,
  tokenRef,
  lastAuthTokenRef,
  getPresenceSessionId,
  applyPresenceUpdates,
  fetchPresenceSnapshot,
}: UseChatPresenceHeartbeatParams) {
  // Foreground-only web presence heartbeat lifecycle (20s refresh when visible;
  // immediate keepalive active:false on tab hidden, pagehide, beforeunload, logout).
  useEffect(() => {
    if (
      !mounted ||
      !isAuthenticated ||
      typeof window === 'undefined' ||
      typeof document === 'undefined'
    ) {
      return;
    }

    let disposed = false;
    let reportedActive = false;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    const sessionId = getPresenceSessionId();

    const stopHeartbeatTimer = () => {
      if (heartbeatTimer !== null) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    };

    const sendActiveHeartbeat = async () => {
      if (disposed || document.visibilityState !== 'visible') return;
      if (!tokenRef.current) return;
      reportedActive = true;
      try {
        const res = await sendChatPresenceHeartbeatRequest({
          sessionId,
          client: 'web',
          active: true,
        });
        if (disposed) return;
        const status = normalizePresenceStatus(res);
        if (status) {
          applyPresenceUpdates({ [status.userId]: status });
        }
      } catch {
        // Ignore transient network errors; next heartbeat tick will retry
      }
    };

    const startHeartbeatTimer = () => {
      stopHeartbeatTimer();
      heartbeatTimer = setInterval(() => {
        if (!disposed && document.visibilityState === 'visible') {
          void sendActiveHeartbeat();
        }
      }, PRESENCE_HEARTBEAT_INTERVAL_MS);
    };

    const sendOfflineKeepalive = () => {
      if (!reportedActive) return;
      reportedActive = false;
      const offlineToken = tokenRef.current || lastAuthTokenRef.current;
      sendChatPresenceHeartbeatKeepalive(
        { sessionId, client: 'web', active: false },
        offlineToken,
      );
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'visible') {
        void sendActiveHeartbeat();
        startHeartbeatTimer();
      } else {
        stopHeartbeatTimer();
        sendOfflineKeepalive();
      }
    };

    const handlePageHide = () => {
      stopHeartbeatTimer();
      sendOfflineKeepalive();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (disposed) return;
      if (event.persisted && document.visibilityState === 'visible') {
        void sendActiveHeartbeat();
        startHeartbeatTimer();
      }
    };

    const handleOnline = () => {
      if (!disposed && document.visibilityState === 'visible') {
        void sendActiveHeartbeat();
      }
    };

    void fetchPresenceSnapshot();
    if (document.visibilityState === 'visible') {
      void sendActiveHeartbeat();
      startHeartbeatTimer();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('online', handleOnline);

    return () => {
      disposed = true;
      stopHeartbeatTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('online', handleOnline);
      sendOfflineKeepalive();
    };
  }, [
    mounted,
    isAuthenticated,
    currentUserId,
    tokenRef,
    lastAuthTokenRef,
    getPresenceSessionId,
    applyPresenceUpdates,
    fetchPresenceSnapshot,
  ]);
}
