import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  closeBrowserNotifications,
  getBrowserNotificationState,
  isSiteInUse,
  requestBrowserNotifications,
  setBrowserNotificationsOn,
  showBrowserNotification,
} from './browser-notifications';

class FakeNotification {
  static permission: NotificationPermission = 'default';
  static answer: NotificationPermission = 'granted';
  static all: FakeNotification[] = [];
  static async requestPermission() {
    FakeNotification.permission = FakeNotification.answer;
    return FakeNotification.permission;
  }
  closed = false;
  onclick: (() => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(
    public title: string,
    public options: NotificationOptions,
  ) {
    FakeNotification.all.push(this);
  }
  close() {
    this.closed = true;
    this.onclose?.();
  }
}

const page = { hidden: true, focused: false };
let heldLocks: Array<{ name: string }> = [];
let userAgent = '';

function define(name: string, value: unknown) {
  Object.defineProperty(globalThis, name, { configurable: true, value });
}

describe('browser notifications', () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    page.hidden = true;
    page.focused = false;
    heldLocks = [];
    userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140';
    FakeNotification.permission = 'default';
    FakeNotification.answer = 'granted';
    FakeNotification.all = [];
    define('Notification', FakeNotification);
    define('document', {
      get hidden() {
        return page.hidden;
      },
      hasFocus: () => page.focused,
    });
    define('window', {
      isSecureContext: true,
      focus: () => {
        page.focused = true;
      },
      navigator: {
        get userAgent() {
          return userAgent;
        },
        locks: { query: async () => ({ held: heldLocks }) },
      },
      localStorage: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
        removeItem: (key: string) => items.delete(key),
      },
    });
  });

  afterEach(() => {
    closeBrowserNotifications();
    for (const name of ['Notification', 'document', 'window']) {
      delete (globalThis as Record<string, unknown>)[name];
    }
  });

  it('stays silent until the user allows it, then can be switched off', async () => {
    const input = { tag: 'chat-1', title: 'An', body: 'Xin chào' };
    assert.equal(getBrowserNotificationState(), 'default');
    assert.equal(showBrowserNotification(input), false);

    assert.equal(await requestBrowserNotifications(), 'on');
    assert.equal(showBrowserNotification(input), true);

    setBrowserNotificationsOn(false);
    assert.equal(getBrowserNotificationState(), 'off');
    assert.equal(FakeNotification.all[0].closed, true);
    assert.equal(showBrowserNotification(input), false);
  });

  it('reports a refusal, and phones as unsupported', async () => {
    FakeNotification.answer = 'denied';
    assert.equal(await requestBrowserNotifications(), 'denied');
    userAgent = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140';
    assert.equal(getBrowserNotificationState(), 'unsupported');
  });

  it('opens the conversation on click', async () => {
    await requestBrowserNotifications();
    let opened = '';
    showBrowserNotification({
      tag: 'chat-7',
      title: 'An',
      body: 'Xin chào',
      onOpen: () => {
        opened = 'chat-7';
      },
    });
    const [notification] = FakeNotification.all;
    assert.equal(notification.options.tag, 'chat-7');
    notification.onclick?.();
    assert.equal(opened, 'chat-7');
    assert.equal(notification.closed, true);
    assert.equal(page.focused, true);
  });

  it('closes message notifications without touching a ringing call', async () => {
    await requestBrowserNotifications();
    showBrowserNotification({ tag: 'chat-1', title: 'An', body: '1' });
    showBrowserNotification({ tag: 'call-1', title: 'An', body: '2' });
    closeBrowserNotifications('chat-');
    assert.deepEqual(
      FakeNotification.all.map((item) => item.closed),
      [true, false],
    );
  });

  it('stays quiet while this tab or another tab of the site is in use', async () => {
    assert.equal(await isSiteInUse(), false);
    heldLocks = [{ name: 'cnc-blog-active-tab' }];
    assert.equal(await isSiteInUse(), true);
    heldLocks = [];
    page.hidden = false;
    assert.equal(await isSiteInUse(), false);
    page.focused = true;
    assert.equal(await isSiteInUse(), true);
  });
});
