import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useEffect,
} from 'react';

import {
  closeBrowserNotifications,
  getBrowserNotificationState,
  isSiteInUse,
  onPageActive,
  showBrowserNotification,
} from '@/lib/browser-notifications';
import { callRingtone } from '@/lib/call-ringtone';

import { resolveMediaUrl } from '@/utils/media-url';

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

  // Show a browser notification for calls that arrive while the site is not in use
  const incomingCallId = incomingCall?.id ?? null;

  useEffect(() => {
    if (!incomingCallId || getBrowserNotificationState() !== 'on') return;

    const call = incomingCallRef.current;
    if (!call || call.id !== incomingCallId) return;

    const isGroup = call.conversationKind === 'group';
    const callerName =
      call.initiator.fullName ||
      call.initiator.username ||
      tRef.current('chat.memberFallback');
    const callLabel =
      call.callType === 'video'
        ? tRef.current('call.incomingVideoLabel')
        : tRef.current('call.incomingAudioLabel');
    const tag = `call-${call.id}`;
    let disposed = false;

    void isSiteInUse().then((inUse) => {
      if (disposed || inUse) return;
      showBrowserNotification({
        tag,
        title: isGroup
          ? call.conversationTitle || tRef.current('chat.groupChatFallback')
          : callerName,
        body: isGroup
          ? `${callLabel} (${tRef.current('call.incomingGroupBy', { name: callerName })})`
          : callLabel,
        icon: resolveMediaUrl(call.initiator.avatarUrl),
        requireInteraction: true,
      });
    });
    const stopListening = onPageActive(() => closeBrowserNotifications(tag));

    return () => {
      disposed = true;
      stopListening();
      closeBrowserNotifications(tag);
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
