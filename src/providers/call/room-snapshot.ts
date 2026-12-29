import type {
  ConnectionQuality,
  Participant,
  RemoteAudioTrack,
  Room,
  Track,
} from 'livekit-client';

import type { LiveKitModule } from './types';

import type {
  ICallParticipantMetadata,
  ICallParticipantTileModel,
  ICallRemoteAudioItem,
  ICallScreenShareTileModel,
  IChatCall,
} from '@/types/model/call';

export interface RoomSnapshot {
  participants: ICallParticipantTileModel[];
  screenShareTile: ICallScreenShareTileModel | null;
  remoteAudioTracks: ICallRemoteAudioItem[];
  micEnabled: boolean;
  camEnabled: boolean;
  screenShareEnabled: boolean;
}

export function parseParticipantMetadata(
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

export function resolveParticipantProfile(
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

export function buildRoomSnapshot(
  room: Room,
  lk: LiveKitModule,
  call: IChatCall,
  activeSpeakerIds: string[],
  fallbackMemberLabel: string,
): RoomSnapshot {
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
