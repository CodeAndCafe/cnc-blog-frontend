'use client';

import type {
  ConnectionQuality,
  Participant,
  RemoteAudioTrack,
  Room,
  Track,
  VideoCaptureOptions,
  VideoResolution,
} from 'livekit-client';
import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { callRingtone } from '@/lib/call-ringtone';

import { useChatActions, useChatStore } from '@/providers/ChatProvider';
import {
  declineCallRequest,
  endCallRequest,
  getActiveCallsRequest,
  joinCallRequest,
  leaveCallKeepalive,
  leaveCallRequest,
  startConversationCallRequest,
} from '@/requests/call';

import type {
  CallDeviceKind,
  CallType,
  IActiveCallSession,
  ICallDevicesState,
  ICallParticipantMetadata,
  ICallParticipantTileModel,
  ICallRemoteAudioItem,
  ICallScreenShareTileModel,
  ICallTokenResponse,
  IChatCall,
} from '@/types/model/call';
import type { IChatConversation, IChatStreamEvent } from '@/types/model/chat';

type LiveKitModule = typeof import('livekit-client');

const INCOMING_RING_TIMEOUT_MS = 45_000;
const NOTICE_AUTO_DISMISS_MS = 6_000;

const EMPTY_DEVICES: ICallDevicesState = {
  audioInputs: [],
  videoInputs: [],
  audioOutputs: [],
  selectedAudioInputId: '',
  selectedVideoInputId: '',
  selectedAudioOutputId: '',
  supportsAudioOutputSelection: false,
};

interface ExtractedApiError {
  status: number | null;
  code: string;
  message: string;
}

function extractApiError(error: unknown): ExtractedApiError {
  if (!error || typeof error !== 'object') {
    return { status: null, code: '', message: '' };
  }
  const obj = error as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    response?: {
      status?: unknown;
      data?: { status?: unknown; code?: unknown; message?: unknown };
    };
  };
  const rawStatus =
    obj.status ??
    obj.statusCode ??
    obj.response?.status ??
    obj.response?.data?.status;
  const parsedStatus =
    typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);
  const status =
    Number.isFinite(parsedStatus) && parsedStatus > 0 ? parsedStatus : null;

  const rawCode = obj.code ?? obj.response?.data?.code;
  const code = typeof rawCode === 'string' ? rawCode.trim() : '';

  const rawMessage = obj.message ?? obj.response?.data?.message;
  const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';

  return { status, code, message };
}

function isLiveCallStatus(status?: string): boolean {
  return status === 'ringing' || status === 'active';
}

function isTerminalCameraError(error: unknown, lk: LiveKitModule): boolean {
  if (
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    !navigator.mediaDevices
  ) {
    return true;
  }

  const errObj =
    error && typeof error === 'object'
      ? (error as { name?: string; message?: string })
      : null;
  const errName = errObj?.name || '';
  const errMsg = (errObj?.message || '').toLowerCase();
  const failure = lk.MediaDeviceFailure.getFailure(error as Error);

  if (
    failure === lk.MediaDeviceFailure.PermissionDenied ||
    errName === 'NotAllowedError' ||
    errName === 'PermissionDeniedError' ||
    errName === 'SecurityError' ||
    errMsg.includes('permission')
  ) {
    return true;
  }

  if (
    failure === lk.MediaDeviceFailure.NotFound ||
    errName === 'NotFoundError' ||
    errName === 'DevicesNotFoundError'
  ) {
    return true;
  }

  return false;
}

function parseParticipantMetadata(
  raw?: string,
): ICallParticipantMetadata | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as ICallParticipantMetadata;
    }
  } catch {
    // Ignore invalid JSON metadata
  }
  return null;
}

function resolveParticipantProfile(
  participant: Participant,
  call: IChatCall,
  fallbackLabel: string,
): { displayName: string; username: string; avatarUrl: string } {
  const meta = parseParticipantMetadata(participant.metadata);
  const callParticipant = call.participants.find(
    (p) => p.userId === participant.identity,
  );
  const isInitiator = call.initiator.id === participant.identity;

  const username =
    meta?.username ||
    callParticipant?.username ||
    (isInitiator ? call.initiator.username : '') ||
    '';
  const displayName =
    meta?.fullName ||
    callParticipant?.fullName ||
    (isInitiator ? call.initiator.fullName : '') ||
    participant.name ||
    username ||
    fallbackLabel;
  const avatarUrl =
    meta?.avatarUrl ||
    callParticipant?.avatarUrl ||
    (isInitiator ? call.initiator.avatarUrl : '') ||
    '';

  return { displayName, username, avatarUrl };
}

function buildRoomSnapshot(
  room: Room,
  lk: LiveKitModule,
  call: IChatCall,
  activeSpeakerIds: string[],
  fallbackMemberLabel: string,
): {
  participants: ICallParticipantTileModel[];
  screenShareTile: ICallScreenShareTileModel | null;
  remoteAudioTracks: ICallRemoteAudioItem[];
  micEnabled: boolean;
  camEnabled: boolean;
  screenShareEnabled: boolean;
} {
  const speakerSet = new Set(activeSpeakerIds);
  const remoteTiles: ICallParticipantTileModel[] = [];
  const remoteAudioTracks: ICallRemoteAudioItem[] = [];
  let screenShareTile: ICallScreenShareTileModel | null = null;

  const buildCameraTile = (
    participant: Participant,
    isLocal: boolean,
  ): ICallParticipantTileModel => {
    const profile = resolveParticipantProfile(
      participant,
      call,
      fallbackMemberLabel,
    );
    const camPub = participant.getTrackPublication(lk.Track.Source.Camera);
    const micPub = participant.getTrackPublication(lk.Track.Source.Microphone);

    const hasVideo = Boolean(
      camPub &&
        camPub.track &&
        !camPub.isMuted &&
        (isLocal || camPub.isSubscribed),
    );
    const micEnabled = isLocal
      ? room.localParticipant.isMicrophoneEnabled
      : Boolean(micPub && !micPub.isMuted);
    const camEnabled = isLocal
      ? room.localParticipant.isCameraEnabled
      : hasVideo;

    return {
      identity: participant.identity,
      sid: participant.sid || participant.identity,
      displayName: profile.displayName,
      username: profile.username,
      avatarUrl: profile.avatarUrl,
      isLocal,
      isSpeaking:
        participant.isSpeaking || speakerSet.has(participant.identity),
      micEnabled,
      camEnabled,
      connectionQuality: (participant.connectionQuality ?? 'unknown') as
        | ConnectionQuality
        | 'unknown',
      videoTrack: hasVideo ? ((camPub?.track as Track | null) ?? null) : null,
    };
  };

  for (const remote of Array.from(room.remoteParticipants.values())) {
    remoteTiles.push(buildCameraTile(remote, false));

    if (!screenShareTile) {
      const screenPub = remote.getTrackPublication(lk.Track.Source.ScreenShare);
      if (
        screenPub &&
        screenPub.track &&
        screenPub.isSubscribed &&
        !screenPub.isMuted
      ) {
        const profile = resolveParticipantProfile(
          remote,
          call,
          fallbackMemberLabel,
        );
        screenShareTile = {
          identity: remote.identity,
          sid: screenPub.trackSid || `${remote.identity}-screen`,
          displayName: profile.displayName,
          username: profile.username,
          avatarUrl: profile.avatarUrl,
          isLocal: false,
          videoTrack: screenPub.track as Track,
        };
      }
    }

    for (const pub of Array.from(remote.audioTrackPublications.values())) {
      if (
        pub.isSubscribed &&
        pub.track &&
        pub.track.kind === lk.Track.Kind.Audio
      ) {
        remoteAudioTracks.push({
          id: `${remote.identity}:${pub.trackSid}`,
          identity: remote.identity,
          track: pub.track as RemoteAudioTrack,
        });
      }
    }
  }

  remoteTiles.sort((a, b) => {
    if (a.isSpeaking !== b.isSpeaking) return a.isSpeaking ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });

  const localTile = buildCameraTile(room.localParticipant, true);

  if (!screenShareTile) {
    const localScreenPub = room.localParticipant.getTrackPublication(
      lk.Track.Source.ScreenShare,
    );
    if (localScreenPub && localScreenPub.track && !localScreenPub.isMuted) {
      const profile = resolveParticipantProfile(
        room.localParticipant,
        call,
        fallbackMemberLabel,
      );
      screenShareTile = {
        identity: room.localParticipant.identity,
        sid:
          localScreenPub.trackSid || `${room.localParticipant.identity}-screen`,
        displayName: profile.displayName,
        username: profile.username,
        avatarUrl: profile.avatarUrl,
        isLocal: true,
        videoTrack: localScreenPub.track as Track,
      };
    }
  }

  return {
    participants: [...remoteTiles, localTile],
    screenShareTile,
    remoteAudioTracks,
    micEnabled: room.localParticipant.isMicrophoneEnabled,
    camEnabled: room.localParticipant.isCameraEnabled,
    screenShareEnabled: room.localParticipant.isScreenShareEnabled,
  };
}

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

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;

  const {
    mounted,
    isAuthenticated,
    currentUserId,
    conversations,
    sessionVersion,
  } = useChatStore();
  const { subscribeCallEvents, subscribeCallResync } = useChatActions();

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
  const conversationsRef = useRef<IChatConversation[]>(conversations);
  conversationsRef.current = conversations;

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
  const lastRetryTargetRef = useRef<{
    conversationId: string;
    callType: CallType;
  } | null>(null);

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

  const formatApiErrorMessage = useCallback(
    (error: unknown): { code: string | null; message: string } => {
      const info = extractApiError(error);
      if (info.code === 'LIVEKIT_NOT_CONFIGURED' || info.status === 503) {
        return {
          code: 'LIVEKIT_NOT_CONFIGURED',
          message: tRef.current('call.errorNotConfigured'),
        };
      }
      if (info.code === 'CALL_ALREADY_ENDED' || info.status === 409) {
        return {
          code: 'CALL_ALREADY_ENDED',
          message: tRef.current('call.errorAlreadyEnded'),
        };
      }
      if (info.status === 403) {
        return {
          code: 'FORBIDDEN',
          message: tRef.current('call.errorForbidden'),
        };
      }
      if (info.status === 404) {
        return {
          code: 'NOT_FOUND',
          message: tRef.current('call.errorNotFound'),
        };
      }
      return {
        code: info.code || null,
        message: info.message || tRef.current('call.errorStartFailed'),
      };
    },
    [],
  );

  const classifyMediaErrorMessage = useCallback(
    (
      error: unknown,
      kind: 'mic' | 'cam' | 'screen',
      lk?: LiveKitModule | null,
    ): string | null => {
      const errObj =
        error && typeof error === 'object'
          ? (error as { name?: string; message?: string })
          : null;
      const errName = errObj?.name || '';
      const errMsg = (errObj?.message || '').toLowerCase();

      if (kind === 'screen') {
        if (errName === 'NotAllowedError' || errName === 'AbortError') {
          return null;
        }
        return tRef.current('call.errorScreenShareFailed');
      }

      if (
        typeof window !== 'undefined' &&
        !window.isSecureContext &&
        !navigator.mediaDevices
      ) {
        return tRef.current('call.errorInsecureContext');
      }

      const failure = lk?.MediaDeviceFailure?.getFailure(error as Error);
      if (
        failure === lk?.MediaDeviceFailure?.PermissionDenied ||
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'SecurityError' ||
        errMsg.includes('permission')
      ) {
        return kind === 'mic'
          ? tRef.current('call.permissionMicDenied')
          : tRef.current('call.permissionCamDenied');
      }

      if (
        failure === lk?.MediaDeviceFailure?.NotFound ||
        errName === 'NotFoundError' ||
        errName === 'DevicesNotFoundError'
      ) {
        return kind === 'mic'
          ? tRef.current('call.deviceMicNotFound')
          : tRef.current('call.deviceCamNotFound');
      }

      if (
        failure === lk?.MediaDeviceFailure?.DeviceInUse ||
        errName === 'NotReadableError' ||
        errName === 'TrackStartError'
      ) {
        return tRef.current('call.deviceInUse');
      }

      return kind === 'mic'
        ? tRef.current('call.permissionMicDenied')
        : tRef.current('call.permissionCamDenied');
    },
    [],
  );

  const disconnectCurrentRoom = useCallback(async () => {
    const existingRoom = roomRef.current;
    roomRef.current = null;
    activeSpeakersRef.current = [];
    if (!existingRoom) return;

    intentionalDisconnectRef.current = true;
    try {
      existingRoom.removeAllListeners();
      await existingRoom.disconnect(true);
    } catch {
      // Ignore LiveKit disconnect cleanup errors
    } finally {
      intentionalDisconnectRef.current = false;
    }
  }, []);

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
  }, []);

  // Cascading camera resolution fallback: try 1080p -> 720p -> browser default {}
  // so webcams that reject 1080p still open cleanly instead of failing video.
  const enableCameraWithFallback = useCallback(
    async (room: Room, lk: LiveKitModule) => {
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
    },
    [],
  );

  const refreshDevices = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const lk = livekitModRef.current;
    const room = roomRef.current;
    if (!lk || !room) return;

    try {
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

      setActiveSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          devices: {
            audioInputs,
            videoInputs,
            audioOutputs,
            selectedAudioInputId,
            selectedVideoInputId,
            selectedAudioOutputId,
            supportsAudioOutputSelection: supportsOutput,
          },
        };
      });
    } catch {
      // Device enumeration may be unavailable in restricted contexts
    }
  }, []);

  const shouldOfferIncomingCall = useCallback((call: IChatCall): boolean => {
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
  }, []);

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
  }, [disconnectCurrentRoom, shouldOfferIncomingCall]);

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

      const room = new lk.Room({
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
      roomRef.current = room;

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
        const msg = classifyMediaErrorMessage(err, mediaKind, lk);
        if (msg) {
          setActiveSession((prev) =>
            prev && prev.call.id === call.id
              ? { ...prev, warningMessage: msg }
              : prev,
          );
        }
      });
      room.on(lk.RoomEvent.Reconnecting, () => {
        if (roomRef.current !== room) return;
        setActiveSession((prev) =>
          prev && prev.call.id === call.id
            ? { ...prev, phase: 'reconnecting' }
            : prev,
        );
      });
      room.on(lk.RoomEvent.Reconnected, () => {
        if (roomRef.current !== room) return;
        setActiveSession((prev) =>
          prev && prev.call.id === call.id
            ? { ...prev, phase: 'connected' }
            : prev,
        );
        syncRoomToState();
        void refreshDevices();
      });
      let hasConnected = false;

      room.on(lk.RoomEvent.Disconnected, (reason) => {
        if (!hasConnected) return;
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
          intentionalDisconnectRef.current = true;
          try {
            room.removeAllListeners();
            await room.disconnect(true);
          } catch {
            // noop
          } finally {
            intentionalDisconnectRef.current = false;
          }
          return;
        }
        if (roomRef.current === room) {
          roomRef.current = null;
        }
        activeSpeakersRef.current = [];
        intentionalDisconnectRef.current = true;
        try {
          room.removeAllListeners();
          await room.disconnect(true);
        } catch {
          // noop
        } finally {
          intentionalDisconnectRef.current = false;
        }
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
        intentionalDisconnectRef.current = true;
        try {
          room.removeAllListeners();
          await room.disconnect(true);
        } catch {
          // noop
        } finally {
          intentionalDisconnectRef.current = false;
        }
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
        micWarning = classifyMediaErrorMessage(micResult.reason, 'mic', lk);
      }

      const camResult = initialVideo ? mediaResults[1] : undefined;
      if (camResult && camResult.status === 'rejected') {
        camFailed = true;
        camWarning = classifyMediaErrorMessage(camResult.reason, 'cam', lk);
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
      classifyMediaErrorMessage,
      enableCameraWithFallback,
      refreshDevices,
      showCallNotice,
      syncRoomToState,
    ],
  );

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
    [disconnectCurrentRoom],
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
        const formatted = formatApiErrorMessage(error);
        showCallNotice(formatted.message);
      } finally {
        if (connectAttemptRef.current === attemptId) {
          setIsBusyStarting(false);
        }
      }
    },
    [
      clearCallNotice,
      connectWithTokenResponse,
      formatApiErrorMessage,
      leaveCallInternal,
      showCallNotice,
      syncRoomToState,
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
        const formatted = formatApiErrorMessage(error);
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
      clearCallNotice,
      connectWithTokenResponse,
      formatApiErrorMessage,
      leaveCallInternal,
      showCallNotice,
      syncRoomToState,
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
    [joinCall],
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
  }, []);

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
  }, [disconnectCurrentRoom]);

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
      const msg = classifyMediaErrorMessage(err, 'mic', lk);
      if (msg) {
        setActiveSession((prev) =>
          prev ? { ...prev, warningMessage: msg } : prev,
        );
      }
    }
  }, [classifyMediaErrorMessage, refreshDevices, syncRoomToState]);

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
      const msg = classifyMediaErrorMessage(err, 'cam', lk);
      if (msg) {
        setActiveSession((prev) =>
          prev ? { ...prev, warningMessage: msg } : prev,
        );
      }
    }
  }, [
    classifyMediaErrorMessage,
    enableCameraWithFallback,
    refreshDevices,
    syncRoomToState,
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
      const msg = classifyMediaErrorMessage(err, 'screen', lk);
      if (msg) {
        setActiveSession((prev) =>
          prev ? { ...prev, warningMessage: msg } : prev,
        );
      }
    }
  }, [classifyMediaErrorMessage, syncRoomToState]);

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
    [showCallNotice],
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
  }, [syncRoomToState]);

  const setMinimized = useCallback((minimized: boolean) => {
    setActiveSession((prev) => (prev ? { ...prev, minimized } : prev));
  }, []);

  const clearSessionWarning = useCallback(() => {
    setActiveSession((prev) =>
      prev ? { ...prev, warningMessage: null } : prev,
    );
  }, []);

  const dismissErrorSession = useCallback(() => {
    connectAttemptRef.current += 1;
    void disconnectCurrentRoom();
    setActiveSession(null);
  }, [disconnectCurrentRoom]);

  const retryErrorSession = useCallback(async () => {
    const target = lastRetryTargetRef.current;
    setActiveSession(null);
    if (target) {
      await startCall(target.conversationId, target.callType);
    }
  }, [startCall]);

  const canEndCallForAll = useCallback((call: IChatCall): boolean => {
    const myId = currentUserIdRef.current;
    if (!myId) return false;
    if (call.conversationKind === 'direct') return true;
    if (call.initiator.id === myId) return true;
    const conv = conversationsRef.current.find(
      (c) => c.id === call.conversationId,
    );
    const me = conv?.members?.find((m) => m.id === myId);
    return me?.role === 'owner' || me?.role === 'admin';
  }, []);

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
    disconnectCurrentRoom,
    refreshActiveCalls,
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
    shouldOfferIncomingCall,
    disconnectCurrentRoom,
    refreshActiveCalls,
    showCallNotice,
  ]);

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
  }, [incomingCallId]);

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
  }, [incomingCall, refreshActiveCalls]);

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

  return (
    <CallActionsContext.Provider value={actionsValue}>
      <CallDirectoryContext.Provider value={directoryValue}>
        <CallSessionContext.Provider value={sessionValue}>
          {children}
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
