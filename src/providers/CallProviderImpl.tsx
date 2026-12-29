'use client';

import type { Room } from 'livekit-client';
import {
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';

import { callRingtone } from '@/lib/call-ringtone';
import { useTranslation } from '@/lib/i18n/engine';

import { useChatActions, useChatMeta } from '@/providers/ChatProvider';
import { leaveCallKeepalive } from '@/requests/call';

import {
  type CallRetryTarget,
  type CallRuntimeProps,
  type ICallActionsContextValue,
  type LiveKitModule,
  NOTICE_AUTO_DISMISS_MS,
} from './call/types';
import { useCallSessionActions } from './call/useCallSessionActions';
import { useIncomingCallAlerts } from './call/useIncomingCallAlerts';
import { useLiveKitRoom } from './call/useLiveKitRoom';

import type { IActiveCallSession, IChatCall } from '@/types/model/call';

export type {
  CallRuntimeProps,
  ICallActionsContextValue,
  ICallContextValue,
  ICallDirectoryContextValue,
  ICallSessionContextValue,
} from './call/types';

export default function CallRuntime({
  store,
  dismissedIncomingIdsRef,
  refreshActiveCallsRef,
}: CallRuntimeProps) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;

  const { isAuthenticated, currentUserId } = useChatMeta();
  const { getConversations } = useChatActions();

  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;
  const isAuthenticatedRef = useRef(isAuthenticated);
  isAuthenticatedRef.current = isAuthenticated;
  const getConversationsRef = useRef(getConversations);
  getConversationsRef.current = getConversations;

  const activeSessionRef = useRef<IActiveCallSession | null>(
    store.getSessionSnapshot().activeSession,
  );
  const incomingCallRef = useRef<IChatCall | null>(
    store.getDirectorySnapshot().incomingCall,
  );

  // Keep refs synchronized with external store updates driven by CallSignalingBridge
  const subscribeDirectory = useCallback(
    (onChange: () => void) => store.subscribe('directory', onChange),
    [store],
  );
  const incomingCall = useSyncExternalStore(
    subscribeDirectory,
    () => store.getDirectorySnapshot().incomingCall,
    () => null,
  );
  incomingCallRef.current = incomingCall;

  const subscribeSession = useCallback(
    (onChange: () => void) => store.subscribe('session', onChange),
    [store],
  );
  const activeCallIdForUnload = useSyncExternalStore(
    subscribeSession,
    () => {
      const s = store.getSessionSnapshot().activeSession;
      activeSessionRef.current = s;
      return s && s.phase !== 'error' ? s.call.id : null;
    },
    () => null,
  );

  const setActiveSession = useCallback(
    (action: SetStateAction<IActiveCallSession | null>) => {
      store.setActiveSession((prev) => {
        const next = typeof action === 'function' ? action(prev) : action;
        activeSessionRef.current = next;
        return next;
      });
    },
    [store],
  );

  const setIncomingCall = useCallback(
    (action: SetStateAction<IChatCall | null>) => {
      store.setIncomingCall((prev) => {
        const next = typeof action === 'function' ? action(prev) : action;
        incomingCallRef.current = next;
        return next;
      });
    },
    [store],
  );

  const roomRef = useRef<Room | null>(null);
  const livekitModRef = useRef<LiveKitModule | null>(null);
  const activeSpeakersRef = useRef<string[]>([]);
  const connectAttemptRef = useRef(0);
  const intentionalDisconnectRef = useRef(false);
  const cameraFallbackInFlightRef = useRef(false);
  const leavingCallIdsRef = useRef<Set<string>>(new Set());
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRetryTargetRef = useRef<CallRetryTarget | null>(null);

  const showCallNotice = useCallback(
    (message: string) => {
      if (!message) return;
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      store.setCallNotice(message);
      noticeTimerRef.current = setTimeout(() => {
        store.setCallNotice(null);
        noticeTimerRef.current = null;
      }, NOTICE_AUTO_DISMISS_MS);
    },
    [store],
  );

  const clearCallNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    store.setCallNotice(null);
  }, [store]);

  const refreshActiveCalls = useCallback(
    () => refreshActiveCallsRef.current(),
    [refreshActiveCallsRef],
  );

  const {
    disconnectCurrentRoom,
    syncRoomToState,
    refreshDevices,
    connectWithTokenResponse,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    switchDevice,
    resumeAudioPlayback,
  } = useLiveKitRoom({
    tRef,
    activeSessionRef,
    roomRef,
    livekitModRef,
    activeSpeakersRef,
    connectAttemptRef,
    intentionalDisconnectRef,
    cameraFallbackInFlightRef,
    leavingCallIdsRef,
    lastRetryTargetRef,
    setActiveCallsByConversation: store.setActiveCallsByConversation,
    setIncomingCall,
    setActiveSession,
    showCallNotice,
  });

  const {
    startCall,
    joinCall,
    acceptIncomingCall,
    declineIncomingCall,
    leaveCall,
    endCallForAll,
    setMinimized,
    clearSessionWarning,
    dismissErrorSession,
    retryErrorSession,
    canEndCallForAll,
  } = useCallSessionActions({
    tRef,
    isAuthenticatedRef,
    currentUserIdRef,
    getConversationsRef,
    activeSessionRef,
    incomingCallRef,
    roomRef,
    connectAttemptRef,
    leavingCallIdsRef,
    dismissedIncomingIdsRef,
    lastRetryTargetRef,
    setActiveCallsByConversation: store.setActiveCallsByConversation,
    setIncomingCall,
    setActiveSession,
    setIsBusyStarting: store.setIsBusyStarting,
    disconnectCurrentRoom,
    syncRoomToState,
    connectWithTokenResponse,
    showCallNotice,
    clearCallNotice,
  });

  // Handle remote call_ended notifications from CallSignalingBridge cleanly
  useEffect(() => {
    store.setActiveCallEndedHandler((call) => {
      connectAttemptRef.current += 1;
      callRingtone.stop();
      void disconnectCurrentRoom();
      setActiveSession(null);

      if (call.status === 'declined' || call.endReason === 'declined') {
        showCallNotice(tRef.current('call.callDeclinedNotice'));
      } else if (call.status === 'missed' || call.endReason === 'timeout') {
        showCallNotice(tRef.current('call.callNoAnswerNotice'));
      } else {
        showCallNotice(tRef.current('call.callEndedNotice'));
      }
    });
    return () => {
      store.setActiveCallEndedHandler(null);
    };
  }, [disconnectCurrentRoom, setActiveSession, showCallNotice, store]);

  useIncomingCallAlerts({
    incomingCall,
    incomingCallRef,
    dismissedIncomingIdsRef,
    tRef,
    setIncomingCall,
    setActiveCallsByConversation: store.setActiveCallsByConversation,
    refreshActiveCalls,
  });

  // Keepalive POST /leave + LiveKit disconnect on pagehide
  useEffect(() => {
    if (!activeCallIdForUnload || typeof window === 'undefined') return;

    const handlePageHide = () => {
      const current = activeSessionRef.current;
      if (current && current.phase !== 'error' && current.call.id) {
        leaveCallKeepalive(current.call.id);
      }
      const room = roomRef.current;
      if (room) {
        intentionalDisconnectRef.current = true;
        try {
          void room.disconnect(true);
        } catch {
          // Ignore teardown errors
        }
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [activeCallIdForUnload]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      callRingtone.stop();
      void disconnectCurrentRoom();
    };
  }, [disconnectCurrentRoom]);

  const actionsValue = useMemo<ICallActionsContextValue>(
    () => ({
      startCall,
      joinCall,
      acceptIncomingCall,
      declineIncomingCall,
      leaveCall,
      endCallForAll,
      toggleMic,
      toggleCam,
      toggleScreenShare,
      switchDevice,
      refreshDevices,
      resumeAudioPlayback,
      setMinimized,
      clearCallNotice,
      clearSessionWarning,
      dismissErrorSession,
      retryErrorSession,
      canEndCallForAll,
      refreshActiveCalls,
    }),
    [
      startCall,
      joinCall,
      acceptIncomingCall,
      declineIncomingCall,
      leaveCall,
      endCallForAll,
      toggleMic,
      toggleCam,
      toggleScreenShare,
      switchDevice,
      refreshDevices,
      resumeAudioPlayback,
      setMinimized,
      clearCallNotice,
      clearSessionWarning,
      dismissErrorSession,
      retryErrorSession,
      canEndCallForAll,
      refreshActiveCalls,
    ],
  );

  useEffect(() => {
    store.setActions(actionsValue);
  }, [store, actionsValue]);

  return null;
}
