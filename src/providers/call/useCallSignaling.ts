import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  startTransition,
  useCallback,
  useEffect,
} from 'react';

import { callRingtone } from '@/lib/call-ringtone';

import { getActiveCallsRequest } from '@/requests/call';

import { isLiveCallStatus } from './error-helpers';
import type { CallTranslateFn } from './types';

import type { IActiveCallSession, IChatCall } from '@/types/model/call';
import type { IChatStreamEvent } from '@/types/model/chat';

export interface UseCallSignalingParams {
  mounted: boolean;
  isAuthenticated: boolean;
  sessionVersion: number;
  subscribeCallEvents: (
    listener: (event: IChatStreamEvent) => void,
  ) => () => void;
  subscribeCallResync: (listener: () => void) => () => void;
  tRef: MutableRefObject<CallTranslateFn>;
  currentUserIdRef: MutableRefObject<string>;
  isAuthenticatedRef: MutableRefObject<boolean>;
  activeSessionRef: MutableRefObject<IActiveCallSession | null>;
  incomingCallRef: MutableRefObject<IChatCall | null>;
  connectAttemptRef: MutableRefObject<number>;
  dismissedIncomingIdsRef: MutableRefObject<Set<string>>;
  setActiveCallsByConversation: Dispatch<
    SetStateAction<Record<string, IChatCall>>
  >;
  setIncomingCall: Dispatch<SetStateAction<IChatCall | null>>;
  setActiveSession: Dispatch<SetStateAction<IActiveCallSession | null>>;
  setIsBusyStarting: Dispatch<SetStateAction<boolean>>;
  setCallNotice: Dispatch<SetStateAction<string | null>>;
  disconnectCurrentRoom: () => Promise<void>;
  showCallNotice: (message: string) => void;
}

export interface UseCallSignalingResult {
  refreshActiveCalls: () => Promise<void>;
}

export function useCallSignaling({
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
}: UseCallSignalingParams): UseCallSignalingResult {
  const shouldOfferIncomingCall = useCallback(
    (call: IChatCall): boolean => {
      if (call.status !== 'ringing') return false;
      const myId = currentUserIdRef.current;
      if (!myId) return false;
      if (call.initiator.id === myId) return false;
      if (dismissedIncomingIdsRef.current.has(call.id)) return false;

      const myParticipant = call.participants.find((p) => p.userId === myId);
      if (myParticipant && myParticipant.state !== 'invited') {
        return false;
      }

      if (activeSessionRef.current) {
        return false;
      }

      return true;
    },
    [activeSessionRef, currentUserIdRef, dismissedIncomingIdsRef],
  );

  const refreshActiveCalls = useCallback(async () => {
    if (!isAuthenticatedRef.current) return;
    try {
      const res = await getActiveCallsRequest();
      const list = Array.isArray(res?.calls) ? res.calls : [];
      const nextMap: Record<string, IChatCall> = {};
      for (const call of list) {
        if (call?.id && call.conversationId && isLiveCallStatus(call.status)) {
          nextMap[call.conversationId] = call;
        }
      }

      startTransition(() => {
        setActiveCallsByConversation(nextMap);

        const currentActive = activeSessionRef.current;
        if (currentActive && currentActive.phase !== 'error') {
          const matching = list.find((c) => c.id === currentActive.call.id);
          if (matching) {
            setActiveSession((prev) =>
              prev && prev.call.id === matching.id
                ? { ...prev, call: matching }
                : prev,
            );
          } else {
            // Active call is no longer live on server (ended while tab was backgrounded)
            void disconnectCurrentRoom();
            setActiveSession(null);
          }
        }

        const currentIncoming = incomingCallRef.current;
        if (currentIncoming) {
          const updatedIncoming = list.find((c) => c.id === currentIncoming.id);
          if (!updatedIncoming || !shouldOfferIncomingCall(updatedIncoming)) {
            setIncomingCall(null);
          } else {
            setIncomingCall(updatedIncoming);
          }
        } else {
          const candidate = list.find((c) => shouldOfferIncomingCall(c));
          if (candidate) {
            setIncomingCall(candidate);
          }
        }
      });
    } catch {
      // Keep current state on transient network error
    }
  }, [
    activeSessionRef,
    disconnectCurrentRoom,
    incomingCallRef,
    isAuthenticatedRef,
    setActiveCallsByConversation,
    setActiveSession,
    setIncomingCall,
    shouldOfferIncomingCall,
  ]);

  // Hydrate active calls on auth mount & reset cleanly on logout / account switch
  useEffect(() => {
    if (!mounted) return;

    if (!isAuthenticated) {
      connectAttemptRef.current += 1;
      callRingtone.stop();
      dismissedIncomingIdsRef.current.clear();
      void disconnectCurrentRoom();
      startTransition(() => {
        setActiveCallsByConversation({});
        setIncomingCall(null);
        setActiveSession(null);
        setIsBusyStarting(false);
        setCallNotice(null);
      });
      return;
    }

    void refreshActiveCalls();
  }, [
    mounted,
    isAuthenticated,
    sessionVersion,
    connectAttemptRef,
    dismissedIncomingIdsRef,
    disconnectCurrentRoom,
    refreshActiveCalls,
    setActiveCallsByConversation,
    setActiveSession,
    setCallNotice,
    setIncomingCall,
    setIsBusyStarting,
  ]);

  // Subscribe to ChatProvider's single SSE stream for call events & reconnect resync
  useEffect(() => {
    if (!mounted || !isAuthenticated) return;

    const unsubEvents = subscribeCallEvents((event: IChatStreamEvent) => {
      const call = event.call;
      if (!call?.id || !call.conversationId) return;

      if (event.kind === 'call_started' || event.kind === 'call_updated') {
        if (isLiveCallStatus(call.status)) {
          setActiveCallsByConversation((prev) => ({
            ...prev,
            [call.conversationId]: call,
          }));
        }

        const currentActive = activeSessionRef.current;
        if (currentActive && currentActive.call.id === call.id) {
          setActiveSession((prev) =>
            prev && prev.call.id === call.id ? { ...prev, call } : prev,
          );
        }

        const currentIncoming = incomingCallRef.current;
        if (currentIncoming && currentIncoming.id === call.id) {
          if (shouldOfferIncomingCall(call)) {
            setIncomingCall(call);
          } else {
            setIncomingCall(null);
          }
        } else if (
          event.kind === 'call_started' &&
          shouldOfferIncomingCall(call)
        ) {
          setIncomingCall(call);
        }
        return;
      }

      if (event.kind === 'call_ended') {
        setActiveCallsByConversation((prev) => {
          if (prev[call.conversationId]?.id !== call.id) return prev;
          const next = { ...prev };
          delete next[call.conversationId];
          return next;
        });

        if (incomingCallRef.current?.id === call.id) {
          callRingtone.stop();
          setIncomingCall(null);
        }

        if (
          activeSessionRef.current?.call.id === call.id &&
          activeSessionRef.current.phase !== 'error'
        ) {
          connectAttemptRef.current += 1;
          void disconnectCurrentRoom();
          setActiveSession(null);

          if (call.status === 'declined' || call.endReason === 'declined') {
            showCallNotice(tRef.current('call.callDeclinedNotice'));
          } else if (call.status === 'missed' || call.endReason === 'timeout') {
            showCallNotice(tRef.current('call.callNoAnswerNotice'));
          } else {
            showCallNotice(tRef.current('call.callEndedNotice'));
          }
        }
      }
    });

    const unsubResync = subscribeCallResync(() => {
      void refreshActiveCalls();
    });

    return () => {
      unsubEvents();
      unsubResync();
    };
  }, [
    mounted,
    isAuthenticated,
    subscribeCallEvents,
    subscribeCallResync,
    activeSessionRef,
    connectAttemptRef,
    incomingCallRef,
    shouldOfferIncomingCall,
    disconnectCurrentRoom,
    refreshActiveCalls,
    setActiveCallsByConversation,
    setActiveSession,
    setIncomingCall,
    showCallNotice,
    tRef,
  ]);

  return { refreshActiveCalls };
}
