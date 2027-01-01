import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { extractRouteLocaleSlice } from '@/lib/i18n/core-extract';
import { createI18nInstance } from '@/lib/i18n/engine';

describe('i18n engine deduplication, /app hydration safety, and slim /messenger seed', () => {
  it('registers mobileApp resources before initialization and preserves them when coreVi merges with overwrite=false', () => {
    const viJson = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'src/locales/vi.json'),
        'utf8',
      ),
    ) as Record<string, unknown>;

    const instance = createI18nInstance({
      resources: {},
      lng: 'vi',
      fallbackLng: 'vi',
    });
    // Simulate pre-initI18n() module evaluation state on /app client hydration
    instance.isInitialized = false;

    instance.addResourceBundle(
      'vi',
      'translation',
      { mobileApp: viJson.mobileApp },
      true,
      false,
    );

    // Now simulate initI18n() merging coreVi with overwrite=false
    instance.isInitialized = true;
    instance.addResourceBundle(
      'vi',
      'translation',
      {
        common: viJson.common,
        header: viJson.header,
        footer: viJson.footer,
      },
      true,
      false,
    );

    // Every critical /app translation key resolves to real Vietnamese copy, not raw keys
    assert.notEqual(instance.t('mobileApp.title'), 'mobileApp.title');
    assert.notEqual(instance.t('mobileApp.badge'), 'mobileApp.badge');
    assert.notEqual(
      instance.t('mobileApp.previewTabChat'),
      'mobileApp.previewTabChat',
    );
    assert.notEqual(instance.t('header.about'), 'header.about');
  });

  it('skips notifyStore when addResourceBundle merges identical values (zero redundant re-renders)', () => {
    const instance = createI18nInstance({
      resources: {
        vi: {
          translation: {
            header: { home: 'Trang chu' },
            mobileApp: { badge: 'Android APK' },
          },
        },
      },
      lng: 'vi',
      fallbackLng: 'vi',
    });

    let notifications = 0;
    const unsub = instance.subscribe(() => {
      notifications += 1;
    });

    // Re-merging identical keys must NOT trigger any store subscriber update
    instance.addResourceBundle(
      'vi',
      'translation',
      { header: { home: 'Trang chu' } },
      true,
      true,
    );
    assert.equal(notifications, 0);

    // Adding a genuinely new key triggers exactly 1 subscriber notification
    instance.addResourceBundle(
      'vi',
      'translation',
      { header: { about: 'Gioi thieu' } },
      true,
      true,
    );
    assert.equal(notifications, 1);
    unsub();
  });

  it('keeps /messenger SSR seed slim while covering above-the-fold sidebar keys for zero Mobile CLS', () => {
    const viJson = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'src/locales/vi.json'),
        'utf8',
      ),
    ) as Record<string, unknown>;

    const slice = extractRouteLocaleSlice(viJson, '/messenger') as Record<
      string,
      unknown
    >;
    const notifications = slice.notifications as Record<string, unknown>;
    // Only the two header bell labels, never the full notifications section
    assert.deepEqual(Object.keys(notifications), ['bellAria', 'bellUnreadAria']);

    const chat = slice.chat as Record<string, unknown>;
    assert.ok(chat.loginToOpenTitle);
    assert.ok(chat.loginToOpenDesc);
    assert.ok(chat.loginNow);
    assert.ok(chat.createGroup);
    assert.ok(chat.all);
    assert.ok(chat.unread);
    assert.ok(chat.groups);
    assert.ok(chat.searchPlaceholder);
    assert.ok(chat.title);

    const call = slice.call as Record<string, unknown>;
    assert.ok(call.startAudioCall);
    assert.ok(call.startVideoCall);

    // Slim above-the-fold subset stays well under 4 KB (vs 22 KB full seed)
    const serializedBytes = Buffer.byteLength(
      JSON.stringify({ chat, call, notifications }),
      'utf8',
    );
    assert.ok(
      serializedBytes < 4096,
      `Expected slim /messenger seed < 4 KB, got ${serializedBytes} B`,
    );
  });

  it('seeds the notification bell label on every route so signed-in headers hydrate cleanly', () => {
    for (const lang of ['vi', 'en', 'ja']) {
      const locale = JSON.parse(
        fs.readFileSync(
          path.resolve(process.cwd(), `src/locales/${lang}.json`),
          'utf8',
        ),
      ) as { notifications: Record<string, string> };
      for (const route of ['/', '/about', '/messenger', '/login']) {
        assert.deepEqual(extractRouteLocaleSlice(locale, route).notifications, {
          bellAria: locale.notifications.bellAria,
          bellUnreadAria: locale.notifications.bellUnreadAria,
        });
      }
    }
    // The Vite config builds the client bundle from its own copy of this slice.
    assert.match(
      fs.readFileSync(path.resolve(process.cwd(), 'vite.config.mts'), 'utf8'),
      /pickKeys\(notifications, \['bellAria', 'bellUnreadAria'\]\)/,
    );
  });

  it('verifies MobileAppClient registers mobileAppVi unconditionally before first render', () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/pages/MobileAppClient.tsx'),
      'utf8',
    );
    assert.equal(source.includes('i18next.isInitialized'), false);
    assert.equal(source.includes('ensureMobileAppViResources()'), true);
    assert.equal(source.includes('registerRouteResourceBundle'), true);

    const i18nClientSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/I18nClient.tsx'),
      'utf8',
    );
    assert.equal(i18nClientSource.includes('isRouteLocaleCovered'), true);
  });
});
