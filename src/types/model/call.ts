import type {
  ConnectionQuality,
  RemoteAudioTrack,
  Track,
} from 'livekit-client';

import type {
  ChatConversationKind,
  IChatUserDirectory,
} from '@/types/model/chat';

export type CallType = 'audio' | 'video';

export type CallStatus = 'ringing' | 'active' | 'ended' | 'missed' | 'declined';

export type CallParticipantState =
  | 'invited'
  | 'joined'
  | 'left'
  | 'declined'
  | 'missed';

export type CallEndReason =
  | 'completed'
  | 'declined'
  | 'cancelled'
  | 'timeout'
  | 'empty_timeout';

export interface IChatCallParticipant {
  userId: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  nickname?: string | null;
  state: CallParticipantState;
  joinedAt?: string;
  leftAt?: string;
}

export interface IChatCall {
  id: string;
  conversationId: string;
  conversationKind: ChatConversationKind;
  conversationTitle: string;
  conversationAvatarUrl?: string | null;
  roomName: string;
  callType: CallType;
  status: CallStatus;
  initiator: IChatUserDirectory;
  participants: IChatCallParticipant[];
  activeParticipantCount: number;
  startedAt: string;
  answeredAt?: string;
  endedAt?: string;
  endReason?: CallEndReason;
}

export interface ICallConfigResponse {
  configured: boolean;
  livekitUrl?: string;
}

export interface IActiveCallsResponse {
  calls: IChatCall[];
}

export interface IActiveConversationCallResponse {
  call: IChatCall | null;
}

export interface ICallTokenResponse {
  call: IChatCall;
  livekitUrl: string;
  token: string;
  roomName: string;
  identity: string;
  joinedExisting: boolean;
}

export interface ICallActionResponse {
  call: IChatCall;
}

export type CallSessionPhase =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export type CallDeviceKind = 'audioinput' | 'videoinput' | 'audiooutput';

export interface ICallParticipantMetadata {
  userId?: string;
  username?: string;
  fullName?: string;
  avatarUrl?: string;
}

export interface ICallParticipantTileModel {
  identity: string;
  sid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  isLocal: boolean;
  isSpeaking: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  connectionQuality: ConnectionQuality | 'unknown';
  videoTrack: Track | null;
}

export interface ICallScreenShareTileModel {
  identity: string;
  sid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  isLocal: boolean;
  videoTrack: Track;
}

export interface ICallRemoteAudioItem {
  id: string;
  identity: string;
  track: RemoteAudioTrack;
}

export interface ICallDevicesState {
  audioInputs: MediaDeviceInfo[];
  videoInputs: MediaDeviceInfo[];
  audioOutputs: MediaDeviceInfo[];
  selectedAudioInputId: string;
  selectedVideoInputId: string;
  selectedAudioOutputId: string;
  supportsAudioOutputSelection: boolean;
}

export interface IActiveCallSession {
  call: IChatCall;
  phase: CallSessionPhase;
  minimized: boolean;
  startedVideo: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  screenShareEnabled: boolean;
  audioPlaybackBlocked: boolean;
  errorCode: string | null;
  errorMessage: string | null;
  warningMessage: string | null;
  connectedAtMs: number | null;
  activeSpeakerIds: string[];
  participants: ICallParticipantTileModel[];
  screenShareTile: ICallScreenShareTileModel | null;
  remoteAudioTracks: ICallRemoteAudioItem[];
  devices: ICallDevicesState;
}
