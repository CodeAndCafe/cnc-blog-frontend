import { useSyncExternalStore } from 'react';

/** `off` means the browser allows it but the user switched it off on this site. */
export type BrowserNotificationState =
  | 'unsupported'
  | 'default'
  | 'denied'
  | 'off'
  | 'on';

export interface BrowserNotificationInput {
  /** One notification per tag: a newer one replaces the older one. */
  tag: string;
  title: string;
  body: string;
  icon?: string;
  requireInteraction?: boolean;
  onOpen?: () => void;
}

const SWITCHED_OFF_KEY = 'cnc-browser-notifications-off';
const ACTIVE_TAB_LOCK = 'cnc-blog-active-tab';
const DEFAULT_ICON = '/icon.png';

const listeners = new Set<() => void>();
const shown = new Map<string, Notification>();

function emit(): void {
  for (const listener of Array.from(listeners)) listener();
}

/** Phone browsers only allow notifications from a service worker, so they count as unsupported. */
function isSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Notification !== 'undefined' &&
    window.isSecureContext !== false &&
    !/Android|iPhone|iPad|iPod/i.test(window.navigator?.userAgent ?? '')
  );
}

function isSwitchedOff(): boolean {
  try {
    return window.localStorage.getItem(SWITCHED_OFF_KEY) === '1';
  } catch {
    return false;
  }
}

export function getBrowserNotificationState(): BrowserNotificationState {
  if (!isSupported()) return 'unsupported';
  if (Notification.permission !== 'granted') return Notification.permission;
  return isSwitchedOff() ? 'off' : 'on';
}

export function setBrowserNotificationsOn(on: boolean): void {
  try {
    if (on) window.localStorage.removeItem(SWITCHED_OFF_KEY);
    else window.localStorage.setItem(SWITCHED_OFF_KEY, '1');
  } catch {
    // Storage can be blocked: the browser permission still applies
  }
  if (!on) closeBrowserNotifications();
  emit();
}

/** Call it from a click: browsers ignore or block a request the user did not start. */
export async function requestBrowserNotifications(): Promise<BrowserNotificationState> {
  if (!isSupported()) return 'unsupported';
  try {
    await Notification.requestPermission();
  } catch {
    // Treated as "not decided yet" below
  }
  if (Notification.permission === 'granted') setBrowserNotificationsOn(true);
  else emit();
  return getBrowserNotificationState();
}

export function useBrowserNotificationState(): BrowserNotificationState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getBrowserNotificationState,
    () => 'unsupported',
  );
}

export function isPageActive(): boolean {
  return !document.hidden && document.hasFocus();
}

/** Runs the callback each time the user comes back to this tab. */
export function onPageActive(callback: () => void): () => void {
  const handle = () => {
    if (isPageActive()) callback();
  };
  window.addEventListener('focus', handle);
  document.addEventListener('visibilitychange', handle);
  return () => {
    window.removeEventListener('focus', handle);
    document.removeEventListener('visibilitychange', handle);
  };
}

/**
 * Holds a browser lock while this tab is the one in use, so the other open tabs of the
 * site stay quiet. The browser frees the lock by itself when a tab closes or crashes.
 */
export function announceActiveTab(): () => void {
  const locks = window.navigator.locks;
  if (!locks) return () => {};
  let release: (() => void) | null = null;

  const sync = () => {
    if (!isPageActive()) {
      release?.();
      release = null;
      return;
    }
    if (release) return;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    locks.request(ACTIVE_TAB_LOCK, { mode: 'shared' }, () => held).catch(() => {
      release = null;
    });
  };
  const drop = () => {
    release?.();
    release = null;
  };

  sync();
  window.addEventListener('focus', sync);
  window.addEventListener('blur', sync);
  window.addEventListener('pagehide', drop);
  document.addEventListener('visibilitychange', sync);
  return () => {
    drop();
    window.removeEventListener('focus', sync);
    window.removeEventListener('blur', sync);
    window.removeEventListener('pagehide', drop);
    document.removeEventListener('visibilitychange', sync);
  };
}

/** True when a notification would only repeat what the user already sees in some tab. */
export async function isSiteInUse(): Promise<boolean> {
  if (isPageActive()) return true;
  try {
    const { held } = await window.navigator.locks.query();
    return Boolean(held?.some((lock) => lock.name === ACTIVE_TAB_LOCK));
  } catch {
    return false;
  }
}

export function showBrowserNotification({
  tag,
  title,
  body,
  icon,
  requireInteraction = false,
  onOpen,
}: BrowserNotificationInput): boolean {
  if (getBrowserNotificationState() !== 'on') return false;
  try {
    const options: NotificationOptions & { renotify?: boolean } = {
      body,
      tag,
      icon: icon || DEFAULT_ICON,
      requireInteraction,
      renotify: true,
    };
    const notification = new Notification(title, options);
    shown.set(tag, notification);
    notification.onclick = () => {
      window.focus();
      notification.close();
      onOpen?.();
    };
    notification.onclose = () => {
      if (shown.get(tag) === notification) shown.delete(tag);
    };
    return true;
  } catch {
    return false;
  }
}

/** Closes the notifications this tab is showing, or only those whose tag starts with `prefix`. */
export function closeBrowserNotifications(prefix = ''): void {
  for (const [tag, notification] of Array.from(shown)) {
    if (!tag.startsWith(prefix)) continue;
    shown.delete(tag);
    try {
      notification.close();
    } catch {
      // Already gone
    }
  }
}
