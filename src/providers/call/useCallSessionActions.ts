import type { Room } from 'livekit-client';
import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
} from 'react';

import { callRingtone } from '@/lib/call-ringtone';

import {
  declineCallRequest,
  endCallRequest,
  joinCallRequest,
  leaveCallRequest,
  startConversationCallRequest,
} from '@/requests/call';

import { formatCallApiError, isLiveCallStatus } from './error-helpers';
import type { CallRetryTarget, CallTranslateFn } from './types';

import type {
  CallType,
  IActiveCallSession,
  ICallTokenResponse,
  IChatCall,
} from '@/types/model/call';
import type { IChatConversation } from '@/types/model/chat';

export interface UseCallSessionActionsParams {
  tRef: MutableRefObject<CallTranslateFn>;
  isAuthenticatedRef: MutableRefObject<boolean>;
  currentUserIdRef: MutableRefObject<string>;
  getConversationsRef: MutableRefObject<() => IChatConversation[]>;
  activeSessionRef: MutableRefObject<IActiveCallSession | null>;
  incomingCallRef: MutableRefObject<IChatCall | null>;
  roomRef: MutableRefObject<Room | null>;
  connectAttemptRef: MutableRefObject<number>;
  leavingCallIdsRef: MutableRefObject<Set<string>>;
  dismissedIncomingIdsRef: MutableRefObject<Set<string>>;
  lastRetryTargetRef: MutableRefObject<CallRetryTarget | null>;
  setActiveCallsByConversation: Dispatch<
    SetStateAction<Record<string, IChatCall>>
  >;
  setIncomingCall: Dispatch<SetStateAction<IChatCall | null>>;
  setActiveSession: Dispatch<SetStateAction<IActiveCallSession | null>>;
  setIsBusyStarting: Dispatch<SetStateAction<boolean>>;
  disconnectCurrentRoom: () => Promise<void>;
  syncRoomToState: () => void;
  connectWithTokenResponse: (
    tokenRes: ICallTokenResponse,
    initialVideo: boolean,
    attemptId: number,
  ) => Promise<void>;
  showCallNotice: (message: string) => void;
  clearCallNotice: () => void;
}

export interface UseCallSessionActionsResult {
  startCall: (conversationId: string, callType: CallType) => Promise<void>;
  joinCall: (
    call: IChatCall,
    opts?: { initialVideo?: boolean },
  ) => Promise<void>;
  acceptIncomingCall: (mode: CallType) => Promise<void>;
  declineIncomingCall: () => Promise<void>;
  leaveCall: () => Promise<void>;
  endCallForAll: () => Promise<void>;
  setMinimized: (minimized: boolean) => void;
  clearSessionWarning: () => void;
  dismissErrorSession: () => void;
  retryErrorSession: () => Promise<void>;
  canEndCallForAll: (call: IChatCall) => boolean;
}

export function useCallSessionActions({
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
}: UseCallSessionActionsParams): UseCallSessionActionsResult {
  const leaveCallInternal = useCallback(
    async (notifyServer: boolean) => {
      connectAttemptRef.current += 1;
      const current = activeSessionRef.current;
      await disconnectCurrentRoom();
      setActiveSession(null);

      if (notifyServer && current?.call.id && current.phase !== 'error') {
        const callId = current.call.id;
        if (!leavingCallIdsRef.current.has(callId)) {
          leavingCallIdsRef.current.add(callId);
          try {
            const res = await leaveCallRequest(callId);
            if (res?.call) {
              setActiveCallsByConversation((prev) => {
                if (isLiveCallStatus(res.call.status)) {
                  return { ...prev, [res.call.conversationId]: res.call };
                }
                if (prev[res.call.conversationId]?.id !== res.call.id) {
                  return prev;
                }
                const next = { ...prev };
                delete next[res.call.conversationId];
                return next;
              });
            }
          } catch {
            // Ignore leave errors if already ended
          } finally {
            leavingCallIdsRef.current.delete(callId);
          }
        }
      }
    },
    [
      activeSessionRef,
      connectAttemptRef,
      disconnectCurrentRoom,
      leavingCallIdsRef,
      setActiveCallsByConversation,
      setActiveSession,
    ],
  );

  const startCall = useCallback(
    async (conversationId: string, callType: CallType) => {
      if (!isAuthenticatedRef.current || !conversationId) return;
      callRingtone.warmAudio();

      const current = activeSessionRef.current;
      if (
        current &&
        current.phase !== 'error' &&
        current.call.conversationId === conversationId
      ) {
        if (roomRef.current && !roomRef.current.canPlaybackAudio) {
          const activeRoom = roomRef.current;
          void activeRoom
            .startAudio()
            .then(() => {
              if (roomRef.current === activeRoom) syncRoomToState();
            })
            .catch(() => {});
        }
        setActiveSession((prev) =>
          prev ? { ...prev, minimized: false } : prev,
        );
        return;
      }

      if (current) {
        await leaveCallInternal(true);
      }

      const attemptId = ++connectAttemptRef.current;
      setIsBusyStarting(true);
      clearCallNotice();

      try {
        const res = await startConversationCallRequest(
          conversationId,
          callType,
        );
        if (connectAttemptRef.current !== attemptId) return;
        const wantVideo = res.joinedExisting
          ? res.call.callType === 'video' && callType === 'video'
          : callType === 'video';
        await connectWithTokenResponse(res, wantVideo, attemptId);
      } catch (error) {
        if (connectAttemptRef.current !== attemptId) return;
        const formatted = formatCallApiError(error, tRef.current);
        showCallNotice(formatted.message);
      } finally {
        if (connectAttemptRef.current === attemptId) {
          setIsBusyStarting(false);
        }
      }
    },
    [
      activeSessionRef,
      clearCallNotice,
      connectAttemptRef,
      connectWithTokenResponse,
      isAuthenticatedRef,
      leaveCallInternal,
      roomRef,
      setActiveSession,
      setIsBusyStarting,
      showCallNotice,
      syncRoomToState,
      tRef,
    ],
  );

  const joinCall = useCallback(
    async (call: IChatCall, opts?: { initialVideo?: boolean }) => {
      if (!isAuthenticatedRef.current || !call?.id) return;
      callRingtone.warmAudio();

      const current = activeSessionRef.current;
      if (current && current.phase !== 'error' && current.call.id === call.id) {
        if (roomRef.current && !roomRef.current.canPlaybackAudio) {
          const activeRoom = roomRef.current;
          void activeRoom
            .startAudio()
            .then(() => {
              if (roomRef.current === activeRoom) syncRoomToState();
            })
            .catch(() => {});
        }
        setActiveSession((prev) =>
          prev ? { ...prev, minimized: false } : prev,
        );
        return;
      }

      if (current) {
        await leaveCallInternal(true);
      }

      const attemptId = ++connectAttemptRef.current;
      setIsBusyStarting(true);
      clearCallNotice();
      setIncomingCall((prev) => (prev?.id === call.id ? null : prev));

      try {
        const res = await joinCallRequest(call.id);
        if (connectAttemptRef.current !== attemptId) return;
        const wantVideo =
          typeof opts?.initialVideo === 'boolean'
            ? opts.initialVideo
            : res.call.callType === 'video';
        await connectWithTokenResponse(res, wantVideo, attemptId);
      } catch (error) {
        if (connectAttemptRef.current !== attemptId) return;
        const formatted = formatCallApiError(error, tRef.current);
        if (formatted.code === 'CALL_ALREADY_ENDED') {
          setActiveCallsByConversation((prev) => {
            if (prev[call.conversationId]?.id !== call.id) return prev;
            const next = { ...prev };
            delete next[call.conversationId];
            return next;
          });
        }
        showCallNotice(formatted.message);
      } finally {
        if (connectAttemptRef.current === attemptId) {
          setIsBusyStarting(false);
        }
      }
    },
    [
      activeSessionRef,
      clearCallNotice,
      connectAttemptRef,
      connectWithTokenResponse,
      isAuthenticatedRef,
      leaveCallInternal,
      roomRef,
      setActiveCallsByConversation,
      setActiveSession,
      setIncomingCall,
      setIsBusyStarting,
      showCallNotice,
      syncRoomToState,
      tRef,
    ],
  );

  const acceptIncomingCall = useCallback(
    async (mode: CallType) => {
      const target = incomingCallRef.current;
      if (!target) return;
      callRingtone.stop();
      callRingtone.warmAudio();
      setIncomingCall(null);
      await joinCall(target, { initialVideo: mode === 'video' });
    },
    [incomingCallRef, joinCall, setIncomingCall],
  );

  const declineIncomingCall = useCallback(async () => {
    const target = incomingCallRef.current;
    if (!target) return;
    callRingtone.stop();
    dismissedIncomingIdsRef.current.add(target.id);
    setIncomingCall(null);

    try {
      const res = await declineCallRequest(target.id);
      if (res?.call && !isLiveCallStatus(res.call.status)) {
        setActiveCallsByConversation((prev) => {
          if (prev[target.conversationId]?.id !== target.id) return prev;
          const next = { ...prev };
          delete next[target.conversationId];
          return next;
        });
      }
    } catch {
      // Ignore decline errors if already ended
    }
  }, [
    dismissedIncomingIdsRef,
    incomingCallRef,
    setActiveCallsByConversation,
    setIncomingCall,
  ]);

  const leaveCall = useCallback(async () => {
    await leaveCallInternal(true);
  }, [leaveCallInternal]);

  const endCallForAll = useCallback(async () => {
    connectAttemptRef.current += 1;
    const current = activeSessionRef.current;
    await disconnectCurrentRoom();
    setActiveSession(null);

    if (current?.call.id) {
      const callId = current.call.id;
      const convId = current.call.conversationId;
      try {
        await endCallRequest(callId);
      } catch {
        // Fallback to leave if user lacked end permission
        await leaveCallRequest(callId).catch(() => {});
      }
      setActiveCallsByConversation((prev) => {
        if (prev[convId]?.id !== callId) return prev;
        const next = { ...prev };
        delete next[convId];
        return next;
      });
    }
  }, [
    activeSessionRef,
    connectAttemptRef,
    disconnectCurrentRoom,
    setActiveCallsByConversation,
    setActiveSession,
  ]);

  const setMinimized = useCallback(
    (minimized: boolean) => {
      setActiveSession((prev) => (prev ? { ...prev, minimized } : prev));
    },
    [setActiveSession],
  );

  const clearSessionWarning = useCallback(() => {
    setActiveSession((prev) =>
      prev ? { ...prev, warningMessage: null } : prev,
    );
  }, [setActiveSession]);

  const dismissErrorSession = useCallback(() => {
    connectAttemptRef.current += 1;
    void disconnectCurrentRoom();
    setActiveSession(null);
  }, [connectAttemptRef, disconnectCurrentRoom, setActiveSession]);

  const retryErrorSession = useCallback(async () => {
    const target = lastRetryTargetRef.current;
    setActiveSession(null);
    if (target) {
      await startCall(target.conversationId, target.callType);
    }
  }, [lastRetryTargetRef, setActiveSession, startCall]);

  const canEndCallForAll = useCallback(
    (call: IChatCall): boolean => {
      const myId = currentUserIdRef.current;
      if (!myId) return false;
      if (call.conversationKind === 'direct') return true;
      if (call.initiator.id === myId) return true;
      const conv = getConversationsRef
        .current()
        .find((c) => c.id === call.conversationId);
      const me = conv?.members?.find((m) => m.id === myId);
      return me?.role === 'owner' || me?.role === 'admin';
    },
    [currentUserIdRef, getConversationsRef],
  );

  return {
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
  };
}
