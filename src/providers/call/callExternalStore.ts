import type { SetStateAction } from 'react';

import type {
  ICallActionsContextValue,
  ICallDirectoryContextValue,
  ICallSessionContextValue,
} from './types';

import type { IActiveCallSession, IChatCall } from '@/types/model/call';

export type CallStoreSlice = 'directory' | 'session' | 'actions' | 'overlay';

function resolveAction<T>(prev: T, action: SetStateAction<T>): T {
  return typeof action === 'function'
    ? (action as (curr: T) => T)(prev)
    : action;
}

const EMPTY_ACTIVE_CALLS: Record<string, IChatCall> = {};

export interface CallExternalStore {
  subscribe: (slice: CallStoreSlice, listener: () => void) => () => void;
  batch: <T>(fn: () => T) => T;
  getDirectorySnapshot: () => ICallDirectoryContextValue;
  getSessionSnapshot: () => ICallSessionContextValue;
  getActionsSnapshot: () => ICallActionsContextValue;
  getHasOverlaySnapshot: () => boolean;
  setActions: (actions: ICallActionsContextValue) => void;
  setActiveCallEndedHandler: (handler: ((call: IChatCall) => void) | null) => void;
  notifyActiveCallEnded: (call: IChatCall) => void;
  setActiveCallsByConversation: (
    action: SetStateAction<Record<string, IChatCall>>,
  ) => void;
  setIncomingCall: (action: SetStateAction<IChatCall | null>) => void;
  setActiveSession: (
    action: SetStateAction<IActiveCallSession | null>,
  ) => void;
  setIsBusyStarting: (action: SetStateAction<boolean>) => void;
  setCallNotice: (action: SetStateAction<string | null>) => void;
  reset: (fallbackActions: ICallActionsContextValue) => void;
}

export function createCallExternalStore(
  initialActions: ICallActionsContextValue,
): CallExternalStore {
  const listenersBySlice: Record<CallStoreSlice, Set<() => void>> = {
    directory: new Set(),
    session: new Set(),
    actions: new Set(),
    overlay: new Set(),
  };

  let activeCallsByConversation: Record<string, IChatCall> = EMPTY_ACTIVE_CALLS;
  let incomingCall: IChatCall | null = null;
  let activeSession: IActiveCallSession | null = null;
  let isBusyStarting = false;
  let callNotice: string | null = null;
  let actions: ICallActionsContextValue = initialActions;
  let activeCallEndedHandler: ((call: IChatCall) => void) | null = null;

  let directorySnap: ICallDirectoryContextValue = {
    activeCallsByConversation,
    incomingCall,
    activeSessionCallId: null,
    activeSessionConversationId: null,
    activeSessionMinimized: false,
    isBusyStarting,
    callNotice,
  };
  let sessionSnap: ICallSessionContextValue = {
    activeSession,
  };
  let hasOverlay = false;

  let batchDepth = 0;
  const dirtySlices = new Set<CallStoreSlice>();

  const flush = () => {
    if (batchDepth > 0 || dirtySlices.size === 0) return;
    const toNotify = new Set(dirtySlices);
    dirtySlices.clear();

    if (toNotify.has('session')) {
      sessionSnap = { activeSession };
    }
    if (toNotify.has('directory')) {
      directorySnap = {
        activeCallsByConversation,
        incomingCall,
        activeSessionCallId: activeSession?.call.id ?? null,
        activeSessionConversationId: activeSession?.call.conversationId ?? null,
        activeSessionMinimized: Boolean(activeSession?.minimized),
        isBusyStarting,
        callNotice,
      };
    }

    const nextHasOverlay = Boolean(
      incomingCall || activeSession?.call.id || callNotice,
    );
    if (nextHasOverlay !== hasOverlay) {
      hasOverlay = nextHasOverlay;
      toNotify.add('overlay');
    } else {
      toNotify.delete('overlay');
    }

    const invoked = new Set<() => void>();
    toNotify.forEach((slice) => {
      listenersBySlice[slice].forEach((listener) => {
        if (!invoked.has(listener)) {
          invoked.add(listener);
          listener();
        }
      });
    });
  };

  const markDirty = (...slices: CallStoreSlice[]) => {
    for (const s of slices) {
      dirtySlices.add(s);
    }
    flush();
  };

  const batch = <T>(fn: () => T): T => {
    batchDepth += 1;
    try {
      return fn();
    } finally {
      batchDepth -= 1;
      flush();
    }
  };

  return {
    subscribe(slice, listener) {
      listenersBySlice[slice].add(listener);
      return () => {
        listenersBySlice[slice].delete(listener);
      };
    },
    batch,
    getDirectorySnapshot: () => directorySnap,
    getSessionSnapshot: () => sessionSnap,
    getActionsSnapshot: () => actions,
    getHasOverlaySnapshot: () => hasOverlay,

    setActions(next) {
      if (actions === next) return;
      actions = next;
      markDirty('actions');
    },

    setActiveCallEndedHandler(handler) {
      activeCallEndedHandler = handler;
    },

    notifyActiveCallEnded(call) {
      activeCallEndedHandler?.(call);
    },

    setActiveCallsByConversation(action) {
      const next = resolveAction(activeCallsByConversation, action);
      if (next === activeCallsByConversation) return;
      activeCallsByConversation = next;
      markDirty('directory');
    },

    setIncomingCall(action) {
      const next = resolveAction(incomingCall, action);
      if (next === incomingCall) return;
      incomingCall = next;
      markDirty('directory', 'overlay');
    },

    setActiveSession(action) {
      const prev = activeSession;
      const next = resolveAction(prev, action);
      if (next === prev) return;
      activeSession = next;
      const dirChanged =
        (prev?.call.id ?? null) !== (next?.call.id ?? null) ||
        (prev?.call.conversationId ?? null) !==
          (next?.call.conversationId ?? null) ||
        Boolean(prev?.minimized) !== Boolean(next?.minimized);
      if (dirChanged) {
        markDirty('session', 'directory', 'overlay');
      } else {
        markDirty('session');
      }
    },

    setIsBusyStarting(action) {
      const next = resolveAction(isBusyStarting, action);
      if (next === isBusyStarting) return;
      isBusyStarting = next;
      markDirty('directory');
    },

    setCallNotice(action) {
      const next = resolveAction(callNotice, action);
      if (next === callNotice) return;
      callNotice = next;
      markDirty('directory', 'overlay');
    },

    reset(fallbackActions) {
      batch(() => {
        activeCallsByConversation = EMPTY_ACTIVE_CALLS;
        incomingCall = null;
        activeSession = null;
        isBusyStarting = false;
        callNotice = null;
        actions = fallbackActions;
        markDirty('directory', 'session', 'actions', 'overlay');
      });
    },
  };
}
