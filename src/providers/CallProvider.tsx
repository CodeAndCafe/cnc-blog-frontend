'use client';

import React, {
  createContext,
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { useAuthViewer } from '@/hooks/useAuthViewer';

import {
  type CallExternalStore,
  createCallExternalStore,
} from '@/providers/call/callExternalStore';
import type {
  ICallActionsContextValue,
  ICallContextValue,
  ICallDirectoryContextValue,
  ICallSessionContextValue,
} from '@/providers/call/types';
import { useChatRuntimeActive } from '@/providers/ChatProvider';

export type {
  ICallActionsContextValue,
  ICallContextValue,
  ICallDirectoryContextValue,
  ICallSessionContextValue,
};

const CallExternalStoreContext = createContext<CallExternalStore | null>(null);

const LazyCallSignalingBridge = lazy(
  () => import('@/providers/call/CallSignalingBridge'),
);
const LazyCallRuntime = lazy(() => import('@/providers/CallProviderImpl'));

const NOOP = () => {};
const NOOP_ASYNC = async (): Promise<void> => {};
const RETURN_FALSE = () => false;

function CallSessionRuntimeGate({
  store,
  eagerRequested,
  dismissedIncomingIdsRef,
  refreshActiveCallsRef,
}: {
  store: CallExternalStore;
  eagerRequested: boolean;
  dismissedIncomingIdsRef: React.MutableRefObject<Set<string>>;
  refreshActiveCallsRef: React.MutableRefObject<() => Promise<void>>;
}) {
  const subscribeOverlay = useCallback(
    (onStoreChange: () => void) => store.subscribe('overlay', onStoreChange),
    [store],
  );
  const hasOverlay = useSyncExternalStore(
    subscribeOverlay,
    store.getHasOverlaySnapshot,
    store.getHasOverlaySnapshot,
  );

  if (!hasOverlay && !eagerRequested) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyCallRuntime
        store={store}
        dismissedIncomingIdsRef={dismissedIncomingIdsRef}
        refreshActiveCallsRef={refreshActiveCallsRef}
      />
    </Suspense>
  );
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const viewer = useAuthViewer();
  const chatRuntimeActive = useChatRuntimeActive();
  const shouldActivate = viewer.mounted && viewer.isAuthenticated;
  const [eagerSessionRequested, setEagerSessionRequested] = useState(false);

  const dismissedIncomingIdsRef = useRef<Set<string>>(new Set());
  const refreshActiveCallsRef = useRef<() => Promise<void>>(NOOP_ASYNC);
  const liveActionsRef = useRef<ICallActionsContextValue | null>(null);
  const pendingResolversRef = useRef<
    Array<(actions: ICallActionsContextValue) => void>
  >([]);

  const handleRefreshReady = useCallback((fn: () => Promise<void>) => {
    refreshActiveCallsRef.current = fn;
  }, []);

  const waitForLiveActions =
    useCallback((): Promise<ICallActionsContextValue | null> => {
      if (liveActionsRef.current) {
        return Promise.resolve(liveActionsRef.current);
      }
      startTransition(() => {
        setEagerSessionRequested(true);
      });
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(liveActionsRef.current), 5000);
        pendingResolversRef.current.push((actions) => {
          clearTimeout(timer);
          resolve(actions);
        });
      });
    }, []);

  const fallbackActions = useMemo<ICallActionsContextValue>(
    () => ({
      startCall: async (conversationId, callType) => {
        const actions = await waitForLiveActions();
        await actions?.startCall(conversationId, callType);
      },
      joinCall: async (call, opts) => {
        const actions = await waitForLiveActions();
        await actions?.joinCall(call, opts);
      },
      acceptIncomingCall: async (mode) => {
        const actions = await waitForLiveActions();
        await actions?.acceptIncomingCall(mode);
      },
      declineIncomingCall: async () => {
        const actions = await waitForLiveActions();
        await actions?.declineIncomingCall();
      },
      leaveCall: NOOP_ASYNC,
      endCallForAll: NOOP_ASYNC,
      toggleMic: NOOP_ASYNC,
      toggleCam: NOOP_ASYNC,
      toggleScreenShare: NOOP_ASYNC,
      switchDevice: NOOP_ASYNC,
      refreshDevices: NOOP_ASYNC,
      resumeAudioPlayback: NOOP_ASYNC,
      setMinimized: NOOP,
      clearCallNotice: NOOP,
      clearSessionWarning: NOOP,
      dismissErrorSession: NOOP,
      retryErrorSession: NOOP_ASYNC,
      canEndCallForAll: RETURN_FALSE,
      refreshActiveCalls: () => refreshActiveCallsRef.current(),
    }),
    [waitForLiveActions],
  );

  const [store] = useState<CallExternalStore>(() =>
    createCallExternalStore(fallbackActions),
  );

  useEffect(() => {
    return store.subscribe('actions', () => {
      const current = store.getActionsSnapshot();
      if (current !== fallbackActions) {
        liveActionsRef.current = current;
        if (pendingResolversRef.current.length > 0) {
          const resolvers = pendingResolversRef.current;
          pendingResolversRef.current = [];
          for (const resolve of resolvers) {
            resolve(current);
          }
        }
      } else {
        liveActionsRef.current = null;
      }
    });
  }, [store, fallbackActions]);

  useEffect(() => {
    if (!shouldActivate) {
      liveActionsRef.current = null;
      refreshActiveCallsRef.current = NOOP_ASYNC;
      dismissedIncomingIdsRef.current.clear();
      store.reset(fallbackActions);
      setEagerSessionRequested(false);
    }
  }, [shouldActivate, store, fallbackActions]);

  const signalingActive =
    shouldActivate && (chatRuntimeActive || eagerSessionRequested);

  return (
    <CallExternalStoreContext.Provider value={store}>
      {children}
      {signalingActive && (
        <>
          <Suspense fallback={null}>
            <LazyCallSignalingBridge
              store={store}
              dismissedIncomingIdsRef={dismissedIncomingIdsRef}
              onRefreshHandleReady={handleRefreshReady}
            />
          </Suspense>
          <CallSessionRuntimeGate
            store={store}
            eagerRequested={eagerSessionRequested}
            dismissedIncomingIdsRef={dismissedIncomingIdsRef}
            refreshActiveCallsRef={refreshActiveCallsRef}
          />
        </>
      )}
    </CallExternalStoreContext.Provider>
  );
}

function useCallExternalStore(): CallExternalStore {
  const store = useContext(CallExternalStoreContext);
  if (!store) {
    throw new Error('useCall hooks must be used within a CallProvider');
  }
  return store;
}

export function useHasCallOverlay(): boolean {
  const store = useCallExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('overlay', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getHasOverlaySnapshot,
    store.getHasOverlaySnapshot,
  );
}

export function useCallDirectory(): ICallDirectoryContextValue {
  const store = useCallExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('directory', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getDirectorySnapshot,
    store.getDirectorySnapshot,
  );
}

export function useCallSession(): ICallSessionContextValue {
  const store = useCallExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('session', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getSessionSnapshot,
    store.getSessionSnapshot,
  );
}

export function useCallActions(): ICallActionsContextValue {
  const store = useCallExternalStore();
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe('actions', onStoreChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    store.getActionsSnapshot,
    store.getActionsSnapshot,
  );
}

export function useCall(): ICallContextValue {
  const directory = useCallDirectory();
  const session = useCallSession();
  const actions = useCallActions();
  return useMemo(
    () => ({ ...directory, ...session, ...actions }),
    [directory, session, actions],
  );
}
