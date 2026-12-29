import type { TFunction } from '@/lib/i18n/engine';

import type {
  CallDeviceKind,
  CallType,
  IActiveCallSession,
  ICallDevicesState,
  IChatCall,
} from '@/types/model/call';

export type LiveKitModule = typeof import('livekit-client');

export type CallTranslateFn = TFunction;

export const INCOMING_RING_TIMEOUT_MS = 45_000;
export const NOTICE_AUTO_DISMISS_MS = 6_000;

export const EMPTY_DEVICES: ICallDevicesState = {
  audioInputs: [],
  videoInputs: [],
  audioOutputs: [],
  selectedAudioInputId: '',
  selectedVideoInputId: '',
  selectedAudioOutputId: '',
  supportsAudioOutputSelection: false,
};

export interface CallRetryTarget {
  conversationId: string;
  callType: CallType;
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

export interface CallRuntimeProps {
  store: import('./callExternalStore').CallExternalStore;
  dismissedIncomingIdsRef: import('react').MutableRefObject<Set<string>>;
  refreshActiveCallsRef: import('react').MutableRefObject<() => Promise<void>>;
}
