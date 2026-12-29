'use client';

import { startTransition, useCallback, useEffect, useRef } from 'react';

import { useChatActions, useChatMeta } from '@/providers/ChatProvider';
import { getActiveCallsRequest } from '@/requests/call';

import type { CallExternalStore } from './callExternalStore';

import type { IChatCall } from '@/types/model/call';
import type { IChatStreamEvent } from '@/types/model/chat';

function isLiveCallStatus(status: IChatCall['status']): boolean {
  return status === 'ringing' || status === 'active';
}

export interface CallSignalingBridgeProps {
  store: CallExternalStore;
  dismissedIncomingIdsRef: React.MutableRefObject<Set<string>>;
  onRefreshHandleReady?: (refresh: () => Promise<void>) => void;
}

/**
 * Ultra-lightweight (~3 KB) call signaling listener mounted on authenticated
 * pages while idle. Detects incoming calls & active call banners via ChatProvider's
 * existing SSE stream without loading LiveKit room/session/ringtone modules until
 * a call actually rings, starts, or is joined.
 */
export default function CallSignalingBridge({
  store,
  dismissedIncomingIdsRef,
  onRefreshHandleReady,
}: CallSignalingBridgeProps) {
  const { mounted, isAuthenticated, currentUserId, sessionVersion } =
    useChatMeta();
  const { subscribeCallEvents, subscribeCallResync } = useChatActions();

  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;
  const isAuthenticatedRef = useRef(isAuthenticated);
  isAuthenticatedRef.current = isAuthenticated;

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

      if (store.getSessionSnapshot().activeSession) {
        return false;
      }

      return true;
    },
    [dismissedIncomingIdsRef, store],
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
        store.batch(() => {
          store.setActiveCallsByConversation(nextMap);

          const currentActive = store.getSessionSnapshot().activeSession;
          if (currentActive && currentActive.phase !== 'error') {
            const matching = list.find((c) => c.id === currentActive.call.id);
            if (matching) {
              store.setActiveSession((prev) =>
                prev && prev.call.id === matching.id
                  ? { ...prev, call: matching }
                  : prev,
              );
            } else {
              store.notifyActiveCallEnded({
                ...currentActive.call,
                status: 'ended',
              });
            }
          }

          const currentIncoming = store.getDirectorySnapshot().incomingCall;
          if (currentIncoming) {
            const updatedIncoming = list.find(
              (c) => c.id === currentIncoming.id,
            );
            if (
              !updatedIncoming ||
              !shouldOfferIncomingCall(updatedIncoming)
            ) {
              store.setIncomingCall(null);
            } else {
              store.setIncomingCall(updatedIncoming);
            }
          } else {
            const candidate = list.find((c) => shouldOfferIncomingCall(c));
            if (candidate) {
              store.setIncomingCall(candidate);
            }
          }
        });
      });
    } catch {
      // Keep current state on transient network error
    }
  }, [shouldOfferIncomingCall, store]);

  useEffect(() => {
    onRefreshHandleReady?.(refreshActiveCalls);
  }, [onRefreshHandleReady, refreshActiveCalls]);

  useEffect(() => {
    if (!mounted) return;
    if (!isAuthenticated) {
      dismissedIncomingIdsRef.current.clear();
      startTransition(() => {
        store.batch(() => {
          store.setActiveCallsByConversation({});
          store.setIncomingCall(null);
          store.setActiveSession(null);
          store.setIsBusyStarting(false);
          store.setCallNotice(null);
        });
      });
      return;
    }

    void refreshActiveCalls();
  }, [
    mounted,
    isAuthenticated,
    sessionVersion,
    dismissedIncomingIdsRef,
    refreshActiveCalls,
    store,
  ]);

  useEffect(() => {
    if (!mounted || !isAuthenticated) return;

    const unsubEvents = subscribeCallEvents((event: IChatStreamEvent) => {
      const call = event.call;
      if (!call?.id || !call.conversationId) return;

      if (event.kind === 'call_started' || event.kind === 'call_updated') {
        store.batch(() => {
          if (isLiveCallStatus(call.status)) {
            store.setActiveCallsByConversation((prev) => ({
              ...prev,
              [call.conversationId]: call,
            }));
          }

          const currentActive = store.getSessionSnapshot().activeSession;
          if (currentActive && currentActive.call.id === call.id) {
            store.setActiveSession((prev) =>
              prev && prev.call.id === call.id ? { ...prev, call } : prev,
            );
          }

          const currentIncoming = store.getDirectorySnapshot().incomingCall;
          if (currentIncoming && currentIncoming.id === call.id) {
            if (shouldOfferIncomingCall(call)) {
              store.setIncomingCall(call);
            } else {
              store.setIncomingCall(null);
            }
          } else if (
            event.kind === 'call_started' &&
            shouldOfferIncomingCall(call)
          ) {
            store.setIncomingCall(call);
          }
        });
        return;
      }

      if (event.kind === 'call_ended') {
        store.batch(() => {
          store.setActiveCallsByConversation((prev) => {
            if (prev[call.conversationId]?.id !== call.id) return prev;
            const next = { ...prev };
            delete next[call.conversationId];
            return next;
          });

          if (store.getDirectorySnapshot().incomingCall?.id === call.id) {
            store.setIncomingCall(null);
          }

          const currentActive = store.getSessionSnapshot().activeSession;
          if (
            currentActive?.call.id === call.id &&
            currentActive.phase !== 'error'
          ) {
            store.notifyActiveCallEnded(call);
          }
        });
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
    shouldOfferIncomingCall,
    refreshActiveCalls,
    store,
  ]);

  return null;
}
