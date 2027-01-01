import type { Room } from 'livekit-client';
import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
} from 'react';

import { callRingtone } from '@/lib/call-ringtone';

import { leaveCallRequest } from '@/requests/call';

import { classifyCallMediaError } from './error-helpers';
import {
  attachLiveKitRoomListeners,
  createLiveKitRoom,
  enableRoomCameraWithFallback,
  fetchLiveKitDevices,
  safelyDisconnectRoom,
} from './livekit-room-helpers';
import { buildRoomSnapshot } from './room-snapshot';
import {
  type CallRetryTarget,
  type CallTranslateFn,
  EMPTY_DEVICES,
  type LiveKitModule,
} from './types';

import type {
  CallDeviceKind,
  IActiveCallSession,
  ICallTokenResponse,
  IChatCall,
} from '@/types/model/call';

export interface UseLiveKitRoomParams {
  tRef: MutableRefObject<CallTranslateFn>;
  activeSessionRef: MutableRefObject<IActiveCallSession | null>;
  roomRef: MutableRefObject<Room | null>;
  livekitModRef: MutableRefObject<LiveKitModule | null>;
  activeSpeakersRef: MutableRefObject<string[]>;
  connectAttemptRef: MutableRefObject<number>;
  intentionalDisconnectRef: MutableRefObject<boolean>;
  cameraFallbackInFlightRef: MutableRefObject<boolean>;
  leavingCallIdsRef: MutableRefObject<Set<string>>;
  lastRetryTargetRef: MutableRefObject<CallRetryTarget | null>;
  setActiveCallsByConversation: Dispatch<
    SetStateAction<Record<string, IChatCall>>
  >;
  setIncomingCall: Dispatch<SetStateAction<IChatCall | null>>;
  setActiveSession: Dispatch<SetStateAction<IActiveCallSession | null>>;
  showCallNotice: (message: string) => void;
}

export interface UseLiveKitRoomResult {
  disconnectCurrentRoom: () => Promise<void>;
  syncRoomToState: () => void;
  refreshDevices: () => Promise<void>;
  connectWithTokenResponse: (
    tokenRes: ICallTokenResponse,
    initialVideo: boolean,
    attemptId: number,
  ) => Promise<void>;
  toggleMic: () => Promise<void>;
  toggleCam: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  switchDevice: (kind: CallDeviceKind, deviceId: string) => Promise<void>;
  resumeAudioPlayback: () => Promise<void>;
}

export function useLiveKitRoom({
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
}: UseLiveKitRoomParams): UseLiveKitRoomResult {
  const disconnectCurrentRoom = useCallback(async () => {
    const existingRoom = roomRef.current;
    roomRef.current = null;
    activeSpeakersRef.current = [];
    if (!existingRoom) return;

    await safelyDisconnectRoom(existingRoom, intentionalDisconnectRef);
  }, [activeSpeakersRef, intentionalDisconnectRef, roomRef]);

  const syncRoomToState = useCallback(() => {
    const room = roomRef.current;
    const lk = livekitModRef.current;
    const current = activeSessionRef.current;
    if (!room || !lk || !current) return;

    const snapshot = buildRoomSnapshot(
      room,
      lk,
      current.call,
      activeSpeakersRef.current,
      tRef.current('chat.memberFallback'),
    );

    setActiveSession((prev) => {
      if (!prev || prev.call.id !== current.call.id) return prev;
      return {
        ...prev,
        ...snapshot,
        activeSpeakerIds: activeSpeakersRef.current,
        audioPlaybackBlocked: !room.canPlaybackAudio,
      };
    });
  }, [
    activeSessionRef,
    activeSpeakersRef,
    livekitModRef,
    roomRef,
    setActiveSession,
    tRef,
  ]);

  const enableCameraWithFallback = useCallback(
    async (room: Room, lk: LiveKitModule) => {
      await enableRoomCameraWithFallback(
        room,
        lk,
        roomRef,
        cameraFallbackInFlightRef,
      );
    },
    [cameraFallbackInFlightRef, roomRef],
  );

  const refreshDevices = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const lk = livekitModRef.current;
    const room = roomRef.current;
    if (!lk || !room) return;

    try {
      const devices = await fetchLiveKitDevices(room, lk);
      setActiveSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          devices,
        };
      });
    } catch {
      // Device enumeration may be unavailable in restricted contexts
    }
  }, [livekitModRef, roomRef, setActiveSession]);

  // Connect a LiveKit room from a backend CallTokenResponse
  const connectWithTokenResponse = useCallback(
    async (
      tokenRes: ICallTokenResponse,
      initialVideo: boolean,
      attemptId: number,
    ) => {
      const call = tokenRes.call;
      lastRetryTargetRef.current = {
        conversationId: call.conversationId,
        callType: initialVideo ? 'video' : call.callType,
      };

      setActiveCallsByConversation((prev) => ({
        ...prev,
        [call.conversationId]: call,
      }));
      setIncomingCall((prev) => (prev?.id === call.id ? null : prev));

      setActiveSession({
        call,
        phase: 'connecting',
        minimized: false,
        startedVideo: initialVideo,
        micEnabled: false,
        camEnabled: false,
        screenShareEnabled: false,
        audioPlaybackBlocked: false,
        errorCode: null,
        errorMessage: null,
        warningMessage: null,
        connectedAtMs: null,
        activeSpeakerIds: [],
        participants: [],
        screenShareTile: null,
        remoteAudioTracks: [],
        devices: EMPTY_DEVICES,
      });

      let lk: LiveKitModule;
      try {
        lk = await import('livekit-client');
        livekitModRef.current = lk;
      } catch {
        if (connectAttemptRef.current !== attemptId) return;
        setActiveSession((prev) =>
          prev && prev.call.id === call.id
            ? {
                ...prev,
                phase: 'error',
                errorCode: 'SDK_LOAD_FAILED',
                errorMessage: tRef.current('call.errorConnectFailed'),
              }
            : prev,
        );
        return;
      }

      if (connectAttemptRef.current !== attemptId) return;

      if (!lk.isBrowserSupported()) {
        setActiveSession((prev) =>
          prev && prev.call.id === call.id
            ? {
                ...prev,
                phase: 'error',
                errorCode: 'BROWSER_UNSUPPORTED',
                errorMessage: tRef.current('call.errorBrowserUnsupported'),
              }
            : prev,
        );
        return;
      }

      const room = createLiveKitRoom(lk);
      roomRef.current = room;

      let hasConnected = false;

      attachLiveKitRoomListeners({
        room,
        lk,
        callId: call.id,
        isConnected: () => hasConnected,
        roomRef,
        activeSpeakersRef,
        cameraFallbackInFlightRef,
        intentionalDisconnectRef,
        connectAttemptRef,
        activeSessionRef,
        leavingCallIdsRef,
        tRef,
        setActiveSession,
        syncRoomToState,
        refreshDevices,
        showCallNotice,
      });

      try {
        await room.connect(tokenRes.livekitUrl, tokenRes.token, {
          autoSubscribe: true,
          maxRetries: 4,
          peerConnectionTimeout: 20_000,
          websocketTimeout: 15_000,
        });
        hasConnected = true;
      } catch (connectErr) {
        if (connectAttemptRef.current !== attemptId) {
          await safelyDisconnectRoom(room, intentionalDisconnectRef);
          return;
        }
        if (roomRef.current === room) {
          roomRef.current = null;
        }
        activeSpeakersRef.current = [];
        await safelyDisconnectRoom(room, intentionalDisconnectRef);
        const rawErrMsg =
          connectErr instanceof Error ? connectErr.message.trim() : '';
        const localizedFallback = tRef.current('call.errorConnectFailed');
        const errorMessage =
          rawErrMsg && rawErrMsg !== localizedFallback
            ? `${localizedFallback} (${rawErrMsg})`
            : localizedFallback;
        setActiveSession((prev) =>
          prev && prev.call.id === call.id
            ? {
                ...prev,
                phase: 'error',
                minimized: false,
                errorCode: 'LIVEKIT_CONNECT_FAILED',
                errorMessage,
              }
            : prev,
        );
        if (activeSessionRef.current?.call.id !== call.id) {
          showCallNotice(errorMessage);
        }
        // Notify backend we couldn't stay in the call (at most once)
        if (!leavingCallIdsRef.current.has(call.id)) {
          leavingCallIdsRef.current.add(call.id);
          void leaveCallRequest(call.id)
            .catch(() => {
              // Ignore cleanup leave errors
            })
            .finally(() => {
              leavingCallIdsRef.current.delete(call.id);
            });
        }
        return;
      }

      if (connectAttemptRef.current !== attemptId) {
        await safelyDisconnectRoom(room, intentionalDisconnectRef);
        return;
      }

      // Immediately unlock remote audio playback and show connected call UI
      // so peers are visible/audible right away while local mic/cam warm up.
      void room
        .startAudio()
        .then(() => {
          if (roomRef.current === room) syncRoomToState();
        })
        .catch(() => {});

      const initialSnapshot = buildRoomSnapshot(
        room,
        lk,
        call,
        activeSpeakersRef.current,
        tRef.current('chat.memberFallback'),
      );

      setActiveSession((prev) => {
        if (!prev || prev.call.id !== call.id) return prev;
        return {
          ...prev,
          ...initialSnapshot,
          phase: 'connected',
          connectedAtMs: prev.connectedAtMs ?? Date.now(),
          audioPlaybackBlocked: !room.canPlaybackAudio,
        };
      });

      // Publish local mic and camera in parallel with graceful fallback
      const mediaTasks: Array<Promise<unknown>> = [
        room.localParticipant.setMicrophoneEnabled(true),
      ];
      if (initialVideo) {
        mediaTasks.push(enableCameraWithFallback(room, lk));
      }

      const mediaResults = await Promise.allSettled(mediaTasks);

      if (connectAttemptRef.current !== attemptId || roomRef.current !== room) {
        return;
      }

      let micFailed = false;
      let camFailed = false;
      let micWarning: string | null = null;
      let camWarning: string | null = null;

      const micResult = mediaResults[0];
      if (micResult && micResult.status === 'rejected') {
        micFailed = true;
        micWarning = classifyCallMediaError(
          micResult.reason,
          'mic',
          tRef.current,
          lk,
        );
      }

      const camResult = initialVideo ? mediaResults[1] : undefined;
      if (camResult && camResult.status === 'rejected') {
        camFailed = true;
        camWarning = classifyCallMediaError(
          camResult.reason,
          'cam',
          tRef.current,
          lk,
        );
      }

      const combinedWarning =
        micFailed && camFailed
          ? tRef.current('call.permissionMediaDenied')
          : micWarning || camWarning || null;

      const snapshot = buildRoomSnapshot(
        room,
        lk,
        call,
        activeSpeakersRef.current,
        tRef.current('chat.memberFallback'),
      );

      setActiveSession((prev) => {
        if (!prev || prev.call.id !== call.id) return prev;
        return {
          ...prev,
          ...snapshot,
          phase: prev.phase === 'reconnecting' ? prev.phase : 'connected',
          connectedAtMs: prev.connectedAtMs ?? Date.now(),
          warningMessage: combinedWarning,
          audioPlaybackBlocked: !room.canPlaybackAudio,
        };
      });

      void refreshDevices();
    },
    [
      activeSessionRef,
      activeSpeakersRef,
      cameraFallbackInFlightRef,
      connectAttemptRef,
      enableCameraWithFallback,
      intentionalDisconnectRef,
      lastRetryTargetRef,
      leavingCallIdsRef,
      livekitModRef,
      refreshDevices,
      roomRef,
      setActiveCallsByConversation,
      setActiveSession,
      setIncomingCall,
      showCallNotice,
      syncRoomToState,
      tRef,
    ],
  );

  const toggleMic = useCallback(async () => {
    const room = roomRef.current;
    const lk = livekitModRef.current;
    if (!room) return;
    callRingtone.warmAudio();
    if (!room.canPlaybackAudio) {
      void room
        .startAudio()
        .then(() => {
          if (roomRef.current === room) syncRoomToState();
        })
        .catch(() => {});
    }
    const nextEnabled = !room.localParticipant.isMicrophoneEnabled;
    try {
      await room.localParticipant.setMicrophoneEnabled(nextEnabled);
      setActiveSession((prev) =>
        prev ? { ...prev, warningMessage: null } : prev,
      );
      syncRoomToState();
      if (nextEnabled) {
        void refreshDevices();
      }
    } catch (err) {
      const msg = classifyCallMediaError(err, 'mic', tRef.current, lk);
      if (msg) {
        setActiveSession((prev) =>
          prev ? { ...prev, warningMessage: msg } : prev,
        );
      }
    }
  }, [
    livekitModRef,
    refreshDevices,
    roomRef,
    setActiveSession,
    syncRoomToState,
    tRef,
  ]);

  const toggleCam = useCallback(async () => {
    const room = roomRef.current;
    const lk = livekitModRef.current;
    if (!room) return;
    const nextEnabled = !room.localParticipant.isCameraEnabled;
    try {
      if (nextEnabled && lk) {
        await enableCameraWithFallback(room, lk);
      } else {
        await room.localParticipant.setCameraEnabled(nextEnabled);
      }
      setActiveSession((prev) =>
        prev ? { ...prev, warningMessage: null } : prev,
      );
      syncRoomToState();
      if (nextEnabled) {
        void refreshDevices();
      }
    } catch (err) {
      const msg = classifyCallMediaError(err, 'cam', tRef.current, lk);
      if (msg) {
        setActiveSession((prev) =>
          prev ? { ...prev, warningMessage: msg } : prev,
        );
      }
    }
  }, [
    enableCameraWithFallback,
    livekitModRef,
    refreshDevices,
    roomRef,
    setActiveSession,
    syncRoomToState,
    tRef,
  ]);

  const toggleScreenShare = useCallback(async () => {
    const room = roomRef.current;
    const lk = livekitModRef.current;
    if (!room) return;
    const nextEnabled = !room.localParticipant.isScreenShareEnabled;
    try {
      await room.localParticipant.setScreenShareEnabled(nextEnabled);
      syncRoomToState();
    } catch (err) {
      const msg = classifyCallMediaError(err, 'screen', tRef.current, lk);
      if (msg) {
        setActiveSession((prev) =>
          prev ? { ...prev, warningMessage: msg } : prev,
        );
      }
    }
  }, [livekitModRef, roomRef, setActiveSession, syncRoomToState, tRef]);

  const switchDevice = useCallback(
    async (kind: CallDeviceKind, deviceId: string) => {
      const room = roomRef.current;
      if (!room || !deviceId) return;
      try {
        await room.switchActiveDevice(kind, deviceId);
        setActiveSession((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            devices: {
              ...prev.devices,
              ...(kind === 'audioinput'
                ? { selectedAudioInputId: deviceId }
                : kind === 'videoinput'
                  ? { selectedVideoInputId: deviceId }
                  : { selectedAudioOutputId: deviceId }),
            },
          };
        });
      } catch {
        showCallNotice(tRef.current('call.errorSwitchDevice'));
      }
    },
    [roomRef, setActiveSession, showCallNotice, tRef],
  );

  const resumeAudioPlayback = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.startAudio();
      syncRoomToState();
    } catch {
      // Ignore if still blocked
    }
  }, [roomRef, syncRoomToState]);

  return {
    disconnectCurrentRoom,
    syncRoomToState,
    refreshDevices,
    connectWithTokenResponse,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    switchDevice,
    resumeAudioPlayback,
  };
}
