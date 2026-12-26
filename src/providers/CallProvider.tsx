'use client';

import React, {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { ensureLocaleLoaded } from '@/lib/i18n/loader';

import { useChatMeta } from '@/providers/ChatProvider';
import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';

import type {
  CallDeviceKind,
  CallType,
  IActiveCallSession,
  IChatCall,
} from '@/types/model/call';

export interface ICallDirectoryContextValue {
  activeCallsByConversation: Record<string, IChatCall>;
  incomingCall: IChatCall | null;
  activeSessionCallId: string | null;
  activeSessionConversationId: string | null;
  activeSessionMinimized: boolean;
  isBusyStarting: boolean;
  callNotice: string | null;
}

export interface ICallSessionContextValue {
  activeSession: IActiveCallSession | null;
}

export interface ICallActionsContextValue {
  startCall: (conversationId: string, callType: CallType) => Promise<void>;
  joinCall: (
    call: IChatCall,
    opts?: { initialVideo?: boolean },
  ) => Promise<void>;
  acceptIncomingCall: (mode: CallType) => Promise<void>;
  declineIncomingCall: () => Promise<void>;
  leaveCall: () => Promise<void>;
  endCallForAll: () => Promise<void>;
  toggleMic: () => Promise<void>;
  toggleCam: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  switchDevice: (kind: CallDeviceKind, deviceId: string) => Promise<void>;
  refreshDevices: () => Promise<void>;
  resumeAudioPlayback: () => Promise<void>;
  setMinimized: (minimized: boolean) => void;
  clearCallNotice: () => void;
  clearSessionWarning: () => void;
  dismissErrorSession: () => void;
  retryErrorSession: () => Promise<void>;
  canEndCallForAll: (call: IChatCall) => boolean;
  refreshActiveCalls: () => Promise<void>;
}

export type ICallContextValue = ICallDirectoryContextValue &
  ICallSessionContextValue &
  ICallActionsContextValue;

const CallDirectoryContext = createContext<ICallDirectoryContextValue | null>(
  null,
);
const CallSessionContext = createContext<ICallSessionContextValue | null>(null);
const CallActionsContext = createContext<ICallActionsContextValue | null>(null);

const LazyCallRuntime = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/providers/CallProviderImpl'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

const NOOP = () => {};
const NOOP_ASYNC = async (): Promise<void> => {};
const RETURN_FALSE = () => false;

const FALLBACK_DIRECTORY: ICallDirectoryContextValue = {
  activeCallsByConversation: {},
  incomingCall: null,
  activeSessionCallId: null,
  activeSessionConversationId: null,
  activeSessionMinimized: false,
  isBusyStarting: false,
  callNotice: null,
};

const FALLBACK_SESSION: ICallSessionContextValue = {
  activeSession: null,
};

const FALLBACK_ACTIONS: ICallActionsContextValue = {
  startCall: NOOP_ASYNC,
  joinCall: NOOP_ASYNC,
  acceptIncomingCall: NOOP_ASYNC,
  declineIncomingCall: NOOP_ASYNC,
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
  refreshActiveCalls: NOOP_ASYNC,
};

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { mounted, isAuthenticated } = useChatMeta();
  const shouldActivate = mounted && isAuthenticated;

  const [liveDirectory, setLiveDirectory] =
    useState<ICallDirectoryContextValue | null>(null);
  const [liveSession, setLiveSession] =
    useState<ICallSessionContextValue | null>(null);
  const [liveActions, setLiveActions] =
    useState<ICallActionsContextValue | null>(null);

  useEffect(() => {
    if (!shouldActivate) {
      setLiveDirectory(null);
      setLiveSession(null);
      setLiveActions(null);
    }
  }, [shouldActivate]);

  const activeDirectory =
    shouldActivate && liveDirectory ? liveDirectory : FALLBACK_DIRECTORY;
  const activeSession =
    shouldActivate && liveSession ? liveSession : FALLBACK_SESSION;
  const activeActions =
    shouldActivate && liveActions ? liveActions : FALLBACK_ACTIONS;

  return (
    <CallActionsContext.Provider value={activeActions}>
      <CallDirectoryContext.Provider value={activeDirectory}>
        <CallSessionContext.Provider value={activeSession}>
          {children}
          {shouldActivate && (
            <Suspense fallback={null}>
              <LazyCallRuntime
                onDirectory={setLiveDirectory}
                onSession={setLiveSession}
                onActions={setLiveActions}
              />
            </Suspense>
          )}
        </CallSessionContext.Provider>
      </CallDirectoryContext.Provider>
    </CallActionsContext.Provider>
  );
}

export function useCallDirectory(): ICallDirectoryContextValue {
  const ctx = useContext(CallDirectoryContext);
  if (!ctx) {
    throw new Error('useCallDirectory must be used within a CallProvider');
  }
  return ctx;
}

export function useCallSession(): ICallSessionContextValue {
  const ctx = useContext(CallSessionContext);
  if (!ctx) {
    throw new Error('useCallSession must be used within a CallProvider');
  }
  return ctx;
}

export function useCallActions(): ICallActionsContextValue {
  const ctx = useContext(CallActionsContext);
  if (!ctx) {
    throw new Error('useCallActions must be used within a CallProvider');
  }
  return ctx;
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
