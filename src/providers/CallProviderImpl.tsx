'use client';

import type { Room } from 'livekit-client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { callRingtone } from '@/lib/call-ringtone';
import { useTranslation } from '@/lib/i18n/engine';

import { useChatActions, useChatMeta } from '@/providers/ChatProvider';
import { leaveCallKeepalive } from '@/requests/call';

import {
  type CallRetryTarget,
  type CallRuntimeProps,
  type ICallActionsContextValue,
  type ICallDirectoryContextValue,
  type ICallSessionContextValue,
  type LiveKitModule,
  NOTICE_AUTO_DISMISS_MS,
} from './call/types';
import { useCallSessionActions } from './call/useCallSessionActions';
import { useCallSignaling } from './call/useCallSignaling';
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
  onDirectory,
  onSession,
  onActions,
}: CallRuntimeProps) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;

  const { mounted, isAuthenticated, currentUserId, sessionVersion } =
    useChatMeta();
  const { getConversations, subscribeCallEvents, subscribeCallResync } =
    useChatActions();

  const [activeCallsByConversation, setActiveCallsByConversation] = useState<
    Record<string, IChatCall>
  >({});
  const [incomingCall, setIncomingCall] = useState<IChatCall | null>(null);
  const [activeSession, setActiveSession] = useState<IActiveCallSession | null>(
    null,
  );
  const [isBusyStarting, setIsBusyStarting] = useState(false);
  const [callNotice, setCallNotice] = useState<string | null>(null);

  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;
  const isAuthenticatedRef = useRef(isAuthenticated);
  isAuthenticatedRef.current = isAuthenticated;
  const getConversationsRef = useRef(getConversations);
  getConversationsRef.current = getConversations;

  const activeSessionRef = useRef<IActiveCallSession | null>(null);
  activeSessionRef.current = activeSession;
  const incomingCallRef = useRef<IChatCall | null>(null);
  incomingCallRef.current = incomingCall;

  const roomRef = useRef<Room | null>(null);
  const livekitModRef = useRef<LiveKitModule | null>(null);
  const activeSpeakersRef = useRef<string[]>([]);
  const connectAttemptRef = useRef(0);
  const intentionalDisconnectRef = useRef(false);
  const cameraFallbackInFlightRef = useRef(false);
  const leavingCallIdsRef = useRef<Set<string>>(new Set());
  const dismissedIncomingIdsRef = useRef<Set<string>>(new Set());
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRetryTargetRef = useRef<CallRetryTarget | null>(null);

  const showCallNotice = useCallback((message: string) => {
    if (!message) return;
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setCallNotice(message);
    noticeTimerRef.current = setTimeout(() => {
      setCallNotice(null);
      noticeTimerRef.current = null;
    }, NOTICE_AUTO_DISMISS_MS);
  }, []);

  const clearCallNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setCallNotice(null);
  }, []);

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
    setActiveCallsByConversation,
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
    setActiveCallsByConversation,
    setIncomingCall,
    setActiveSession,
    setIsBusyStarting,
    disconnectCurrentRoom,
    syncRoomToState,
    connectWithTokenResponse,
    showCallNotice,
    clearCallNotice,
  });

  const { refreshActiveCalls } = useCallSignaling({
    mounted,
    isAuthenticated,
    sessionVersion,
    subscribeCallEvents,
    subscribeCallResync,
    tRef,
    currentUserIdRef,
    isAuthenticatedRef,
    activeSessionRef,
    incomingCallRef,
    connectAttemptRef,
    dismissedIncomingIdsRef,
    setActiveCallsByConversation,
    setIncomingCall,
    setActiveSession,
    setIsBusyStarting,
    setCallNotice,
    disconnectCurrentRoom,
    showCallNotice,
  });

  useIncomingCallAlerts({
    incomingCall,
    incomingCallRef,
    dismissedIncomingIdsRef,
    tRef,
    setIncomingCall,
    setActiveCallsByConversation,
    refreshActiveCalls,
  });

  // Keepalive POST /leave + LiveKit disconnect on pagehide
  const activeCallIdForUnload =
    activeSession && activeSession.phase !== 'error'
      ? activeSession.call.id
      : null;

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

  const directoryValue = useMemo<ICallDirectoryContextValue>(
    () => ({
      activeCallsByConversation,
      incomingCall,
      activeSessionCallId: activeSession?.call.id ?? null,
      activeSessionConversationId: activeSession?.call.conversationId ?? null,
      activeSessionMinimized: Boolean(activeSession?.minimized),
      isBusyStarting,
      callNotice,
    }),
    [
      activeCallsByConversation,
      incomingCall,
      activeSession?.call.id,
      activeSession?.call.conversationId,
      activeSession?.minimized,
      isBusyStarting,
      callNotice,
    ],
  );

  const sessionValue = useMemo<ICallSessionContextValue>(
    () => ({
      activeSession,
    }),
    [activeSession],
  );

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
    onDirectory(directoryValue);
  }, [directoryValue, onDirectory]);

  useEffect(() => {
    onSession(sessionValue);
  }, [sessionValue, onSession]);

  useEffect(() => {
    onActions(actionsValue);
  }, [actionsValue, onActions]);

  return null;
}
