import type { SetStateAction } from 'react';

import type { INotificationContextValue } from './NotificationProvider';

import type { INotificationItem } from '@/types/model/notification';

export type NotificationStoreSlice = 'state' | 'unread';

function resolveAction<T>(prev: T, action: SetStateAction<T>): T {
  return typeof action === 'function'
    ? (action as (curr: T) => T)(prev)
    : action;
}

const EMPTY_NOTIFICATIONS: INotificationItem[] = [];

export interface NotificationExternalStore {
  subscribe: (slice: NotificationStoreSlice, listener: () => void) => () => void;
  batch: <T>(fn: () => T) => T;
  getStateSnapshot: () => INotificationContextValue;
  getUnreadCountSnapshot: () => number;
  syncAuth: (next: { mounted: boolean; isAuthenticated: boolean }) => void;
  setActions: (actions: {
    fetchNotifications: () => Promise<void>;
    openNotification: (item: INotificationItem) => Promise<void>;
    markAllRead: () => Promise<void>;
  }) => void;
  setNotifications: (action: SetStateAction<INotificationItem[]>) => void;
  setUnreadCount: (action: SetStateAction<number>) => void;
  setIsLoading: (action: SetStateAction<boolean>) => void;
  setIsMarkingAll: (action: SetStateAction<boolean>) => void;
  setSseConnected: (action: SetStateAction<boolean>) => void;
  reset: (next: {
    mounted: boolean;
    isAuthenticated: boolean;
    fetchNotifications: () => Promise<void>;
    openNotification: (item: INotificationItem) => Promise<void>;
    markAllRead: () => Promise<void>;
  }) => void;
}

export function createNotificationExternalStore(
  initial: INotificationContextValue,
): NotificationExternalStore {
  const listenersBySlice: Record<NotificationStoreSlice, Set<() => void>> = {
    state: new Set(),
    unread: new Set(),
  };

  let mounted = initial.mounted;
  let isAuthenticated = initial.isAuthenticated;
  let notifications: INotificationItem[] = initial.notifications;
  let unreadCount = initial.unreadCount;
  let isLoading = initial.isLoading;
  let isMarkingAll = initial.isMarkingAll;
  let sseConnected = initial.sseConnected;
  let fetchNotifications = initial.fetchNotifications;
  let openNotification = initial.openNotification;
  let markAllRead = initial.markAllRead;

  let stateSnap: INotificationContextValue = initial;

  let batchDepth = 0;
  const dirtySlices = new Set<NotificationStoreSlice>();

  const flush = () => {
    if (batchDepth > 0 || dirtySlices.size === 0) return;
    const toNotify = new Set(dirtySlices);
    dirtySlices.clear();

    if (toNotify.has('state')) {
      stateSnap = {
        mounted,
        isAuthenticated,
        notifications,
        unreadCount,
        isLoading,
        isMarkingAll,
        sseConnected,
        fetchNotifications,
        openNotification,
        markAllRead,
      };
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

  const markDirty = (...slices: NotificationStoreSlice[]) => {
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
    getStateSnapshot: () => stateSnap,
    getUnreadCountSnapshot: () => unreadCount,

    syncAuth(next) {
      if (
        mounted === next.mounted &&
        isAuthenticated === next.isAuthenticated
      ) {
        return;
      }
      mounted = next.mounted;
      isAuthenticated = next.isAuthenticated;
      markDirty('state');
    },

    setActions(next) {
      if (
        fetchNotifications === next.fetchNotifications &&
        openNotification === next.openNotification &&
        markAllRead === next.markAllRead
      ) {
        return;
      }
      fetchNotifications = next.fetchNotifications;
      openNotification = next.openNotification;
      markAllRead = next.markAllRead;
      markDirty('state');
    },

    setNotifications(action) {
      const next = resolveAction(notifications, action);
      if (next === notifications) return;
      notifications = next;
      markDirty('state');
    },

    setUnreadCount(action) {
      const next = resolveAction(unreadCount, action);
      if (next === unreadCount) return;
      unreadCount = next;
      markDirty('state', 'unread');
    },

    setIsLoading(action) {
      const next = resolveAction(isLoading, action);
      if (next === isLoading) return;
      isLoading = next;
      markDirty('state');
    },

    setIsMarkingAll(action) {
      const next = resolveAction(isMarkingAll, action);
      if (next === isMarkingAll) return;
      isMarkingAll = next;
      markDirty('state');
    },

    setSseConnected(action) {
      const next = resolveAction(sseConnected, action);
      if (next === sseConnected) return;
      sseConnected = next;
      markDirty('state');
    },

    reset(next) {
      batch(() => {
        mounted = next.mounted;
        isAuthenticated = next.isAuthenticated;
        notifications = EMPTY_NOTIFICATIONS;
        const unreadChanged = unreadCount !== 0;
        unreadCount = 0;
        isLoading = false;
        isMarkingAll = false;
        sseConnected = false;
        fetchNotifications = next.fetchNotifications;
        openNotification = next.openNotification;
        markAllRead = next.markAllRead;
        if (unreadChanged) {
          markDirty('state', 'unread');
        } else {
          markDirty('state');
        }
      });
    },
  };
}
