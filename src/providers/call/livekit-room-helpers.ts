import type {
  Room,
  VideoCaptureOptions,
  VideoResolution,
} from 'livekit-client';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';

import { leaveCallRequest } from '@/requests/call';

import { classifyCallMediaError, isTerminalCameraError } from './error-helpers';
import type { CallTranslateFn, LiveKitModule } from './types';

import type { IActiveCallSession, ICallDevicesState } from '@/types/model/call';

export function createLiveKitRoom(lk: LiveKitModule): Room {
  return new lk.Room({
    adaptiveStream: {
      pixelDensity: 'screen',
    },
    dynacast: true,
    videoCaptureDefaults: {
      resolution: lk.VideoPresets.h1080.resolution,
    },
    audioCaptureDefaults: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    publishDefaults: {
      simulcast: true,
      videoEncoding: {
        maxBitrate: 3_000_000,
        maxFramerate: 30,
      },
      videoSimulcastLayers: [
        lk.VideoPresets.h180,
        lk.VideoPresets.h360,
        lk.VideoPresets.h720,
      ],
      screenShareEncoding: {
        maxBitrate: 4_000_000,
        maxFramerate: 30,
      },
      degradationPreference: 'balanced',
      dtx: true,
      red: true,
      videoCodec: 'h264',
      backupCodec: true,
    },
  });
}

export async function safelyDisconnectRoom(
  room: Room,
  intentionalDisconnectRef: MutableRefObject<boolean>,
): Promise<void> {
  intentionalDisconnectRef.current = true;
  try {
    room.removeAllListeners();
    await room.disconnect(true);
  } catch {
    // Ignore LiveKit disconnect cleanup errors
  } finally {
    intentionalDisconnectRef.current = false;
  }
}

// Cascading camera resolution fallback: try 1080p -> 720p -> browser default {}
// so webcams that reject 1080p still open cleanly instead of failing video.
export async function enableRoomCameraWithFallback(
  room: Room,
  lk: LiveKitModule,
  roomRef: MutableRefObject<Room | null>,
  cameraFallbackInFlightRef: MutableRefObject<boolean>,
): Promise<void> {
  const activeDeviceId = room.getActiveDevice('videoinput');
  const deviceOpt: Pick<VideoCaptureOptions, 'deviceId'> =
    activeDeviceId && activeDeviceId !== 'default'
      ? { deviceId: activeDeviceId }
      : {};

  // Passing `resolution: {} as VideoResolution` prevents LiveKit's
  // mergeDefaultOptions from re-applying videoCaptureDefaults.resolution (h1080)
  // while flattening zero resolution constraints in constraintsForOptions.
  const tiers: VideoCaptureOptions[] = [
    { ...deviceOpt, resolution: lk.VideoPresets.h1080.resolution },
    { ...deviceOpt, resolution: lk.VideoPresets.h720.resolution },
    { resolution: {} as VideoResolution },
  ];

  let lastError: unknown = null;
  cameraFallbackInFlightRef.current = true;
  try {
    for (let i = 0; i < tiers.length; i += 1) {
      if (roomRef.current !== room) return;
      try {
        await room.localParticipant.setCameraEnabled(true, tiers[i]);
        return;
      } catch (err) {
        lastError = err;
        if (isTerminalCameraError(err, lk) || i === tiers.length - 1) {
          throw err;
        }
      }
    }
  } finally {
    cameraFallbackInFlightRef.current = false;
  }

  if (lastError) {
    throw lastError;
  }
}

export async function fetchLiveKitDevices(
  room: Room,
  lk: LiveKitModule,
): Promise<ICallDevicesState> {
  const [audioInputs, videoInputs, audioOutputs] = await Promise.all([
    lk.Room.getLocalDevices('audioinput', false).catch(() => []),
    lk.Room.getLocalDevices('videoinput', false).catch(() => []),
    lk.Room.getLocalDevices('audiooutput', false).catch(() => []),
  ]);
  const supportsOutput = lk.supportsAudioOutputSelection();
  const selectedAudioInputId =
    room.getActiveDevice('audioinput') || audioInputs[0]?.deviceId || '';
  const selectedVideoInputId =
    room.getActiveDevice('videoinput') || videoInputs[0]?.deviceId || '';
  const selectedAudioOutputId =
    room.getActiveDevice('audiooutput') || audioOutputs[0]?.deviceId || '';

  return {
    audioInputs,
    videoInputs,
    audioOutputs,
    selectedAudioInputId,
    selectedVideoInputId,
    selectedAudioOutputId,
    supportsAudioOutputSelection: supportsOutput,
  };
}

export interface AttachLiveKitRoomListenersParams {
  room: Room;
  lk: LiveKitModule;
  callId: string;
  isConnected: () => boolean;
  roomRef: MutableRefObject<Room | null>;
  activeSpeakersRef: MutableRefObject<string[]>;
  cameraFallbackInFlightRef: MutableRefObject<boolean>;
  intentionalDisconnectRef: MutableRefObject<boolean>;
  connectAttemptRef: MutableRefObject<number>;
  activeSessionRef: MutableRefObject<IActiveCallSession | null>;
  leavingCallIdsRef: MutableRefObject<Set<string>>;
  tRef: MutableRefObject<CallTranslateFn>;
  setActiveSession: Dispatch<SetStateAction<IActiveCallSession | null>>;
  syncRoomToState: () => void;
  refreshDevices: () => Promise<void>;
  showCallNotice: (message: string) => void;
}

export function attachLiveKitRoomListeners({
  room,
  lk,
  callId,
  isConnected,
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
}: AttachLiveKitRoomListenersParams): void {
  const handleRoomMutation = () => {
    if (roomRef.current !== room) return;
    syncRoomToState();
  };

  room.on(lk.RoomEvent.ParticipantConnected, handleRoomMutation);
  room.on(lk.RoomEvent.ParticipantDisconnected, handleRoomMutation);
  room.on(lk.RoomEvent.TrackPublished, handleRoomMutation);
  room.on(lk.RoomEvent.TrackUnpublished, handleRoomMutation);
  room.on(lk.RoomEvent.TrackSubscribed, handleRoomMutation);
  room.on(lk.RoomEvent.TrackUnsubscribed, handleRoomMutation);
  room.on(lk.RoomEvent.TrackMuted, handleRoomMutation);
  room.on(lk.RoomEvent.TrackUnmuted, handleRoomMutation);
  room.on(lk.RoomEvent.LocalTrackPublished, handleRoomMutation);
  room.on(lk.RoomEvent.LocalTrackUnpublished, handleRoomMutation);
  room.on(lk.RoomEvent.ConnectionQualityChanged, handleRoomMutation);
  room.on(lk.RoomEvent.AudioPlaybackStatusChanged, handleRoomMutation);
  room.on(lk.RoomEvent.ActiveSpeakersChanged, (speakers) => {
    if (roomRef.current !== room) return;
    activeSpeakersRef.current = speakers.map((s) => s.identity);
    syncRoomToState();
  });
  room.on(lk.RoomEvent.MediaDevicesChanged, () => {
    if (roomRef.current !== room) return;
    void refreshDevices();
  });
  room.on(lk.RoomEvent.MediaDevicesError, (err, kind) => {
    if (roomRef.current !== room) return;
    if (kind === 'videoinput' && cameraFallbackInFlightRef.current) return;
    const mediaKind = kind === 'videoinput' ? 'cam' : 'mic';
    const msg = classifyCallMediaError(err, mediaKind, tRef.current, lk);
    if (msg) {
      setActiveSession((prev) =>
        prev && prev.call.id === callId
          ? { ...prev, warningMessage: msg }
          : prev,
      );
    }
  });
  room.on(lk.RoomEvent.Reconnecting, () => {
    if (roomRef.current !== room) return;
    setActiveSession((prev) =>
      prev && prev.call.id === callId
        ? { ...prev, phase: 'reconnecting' }
        : prev,
    );
  });
  room.on(lk.RoomEvent.Reconnected, () => {
    if (roomRef.current !== room) return;
    setActiveSession((prev) =>
      prev && prev.call.id === callId ? { ...prev, phase: 'connected' } : prev,
    );
    syncRoomToState();
    void refreshDevices();
  });
  room.on(lk.RoomEvent.Disconnected, (reason) => {
    if (!isConnected()) return;
    if (roomRef.current !== room) return;
    roomRef.current = null;
    activeSpeakersRef.current = [];
    if (intentionalDisconnectRef.current) return;

    connectAttemptRef.current += 1;
    const currentCallId = activeSessionRef.current?.call.id;
    setActiveSession(null);

    if (reason === lk.DisconnectReason.DUPLICATE_IDENTITY) {
      // Same user joined from another device (e.g. mobile): close locally
      // without calling leaveCallRequest so we do not terminate their other session.
      showCallNotice(tRef.current('call.disconnectedDuplicateNotice'));
      return;
    }

    if (currentCallId && !leavingCallIdsRef.current.has(currentCallId)) {
      leavingCallIdsRef.current.add(currentCallId);
      void leaveCallRequest(currentCallId)
        .catch(() => {
          // Ignore cleanup leave errors
        })
        .finally(() => {
          leavingCallIdsRef.current.delete(currentCallId);
        });
      showCallNotice(tRef.current('call.disconnectedNotice'));
    }
  });
}
