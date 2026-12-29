import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useEffect,
} from 'react';

import { callRingtone } from '@/lib/call-ringtone';

import { type CallTranslateFn, INCOMING_RING_TIMEOUT_MS } from './types';

import type { IChatCall } from '@/types/model/call';

export interface UseIncomingCallAlertsParams {
  incomingCall: IChatCall | null;
  incomingCallRef: MutableRefObject<IChatCall | null>;
  dismissedIncomingIdsRef: MutableRefObject<Set<string>>;
  tRef: MutableRefObject<CallTranslateFn>;
  setIncomingCall: Dispatch<SetStateAction<IChatCall | null>>;
  setActiveCallsByConversation: Dispatch<
    SetStateAction<Record<string, IChatCall>>
  >;
  refreshActiveCalls: () => Promise<void>;
}

export function useIncomingCallAlerts({
  incomingCall,
  incomingCallRef,
  dismissedIncomingIdsRef,
  tRef,
  setIncomingCall,
  setActiveCallsByConversation,
  refreshActiveCalls,
}: UseIncomingCallAlertsParams): void {
  // Play/stop Web Audio dual-tone ringtone tied strictly to incomingCall
  useEffect(() => {
    if (incomingCall) {
      callRingtone.startIncoming();
    } else {
      callRingtone.stop();
    }
    return () => {
      callRingtone.stop();
    };
  }, [incomingCall]);

  // Show desktop Notification for incoming calls arriving while the tab is hidden
  const incomingCallId = incomingCall?.id ?? null;

  useEffect(() => {
    if (
      !incomingCallId ||
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      typeof Notification === 'undefined'
    ) {
      return;
    }

    if (!document.hidden || Notification.permission !== 'granted') {
      return;
    }

    const call = incomingCallRef.current;
    if (!call || call.id !== incomingCallId) return;

    const isVideo = call.callType === 'video';
    const isGroup = call.conversationKind === 'group';
    const callerName =
      call.initiator.fullName ||
      call.initiator.username ||
      tRef.current('chat.memberFallback');
    const title = isGroup
      ? call.conversationTitle || tRef.current('chat.groupChatFallback')
      : callerName;
    const callLabel = isVideo
      ? tRef.current('call.incomingVideoLabel')
      : tRef.current('call.incomingAudioLabel');
    const body = isGroup
      ? `${callLabel} (${tRef.current('call.incomingGroupBy', { name: callerName })})`
      : callLabel;

    let notification: Notification | null = null;
    try {
      notification = new Notification(title, {
        body,
        tag: `call-${call.id}`,
        requireInteraction: true,
        ...(call.initiator.avatarUrl ? { icon: call.initiator.avatarUrl } : {}),
      });
      notification.onclick = () => {
        window.focus();
        notification?.close();
      };
    } catch {
      // Some mobile browsers disallow direct Notification construction without a SW
      return;
    }

    const handleVisible = () => {
      if (!document.hidden) {
        notification?.close();
      }
    };
    document.addEventListener('visibilitychange', handleVisible);

    return () => {
      document.removeEventListener('visibilitychange', handleVisible);
      try {
        notification?.close();
      } catch {
        // Ignore close errors
      }
    };
  }, [incomingCallId, incomingCallRef, tRef]);

  // 45s client-side incoming ring timeout matching backend reaper
  useEffect(() => {
    if (!incomingCall) return;
    const callId = incomingCall.id;
    const convId = incomingCall.conversationId;
    const startedMs = new Date(incomingCall.startedAt).getTime();
    const remainingMs = Number.isNaN(startedMs)
      ? INCOMING_RING_TIMEOUT_MS
      : Math.max(
          1_000,
          Math.min(
            INCOMING_RING_TIMEOUT_MS,
            startedMs + INCOMING_RING_TIMEOUT_MS - Date.now(),
          ),
        );

    const timer = setTimeout(() => {
      dismissedIncomingIdsRef.current.add(callId);
      callRingtone.stop();
      setIncomingCall((prev) => (prev?.id === callId ? null : prev));
      setActiveCallsByConversation((prev) => {
        if (prev[convId]?.id === callId && prev[convId]?.status === 'ringing') {
          const next = { ...prev };
          delete next[convId];
          return next;
        }
        return prev;
      });
      void refreshActiveCalls();
    }, remainingMs);

    return () => clearTimeout(timer);
  }, [
    dismissedIncomingIdsRef,
    incomingCall,
    refreshActiveCalls,
    setActiveCallsByConversation,
    setIncomingCall,
  ]);
}
