import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { FALLBACK_MOBILE_RELEASE } from '@/lib/mobile-app/release';

import {
  cacheRelease,
  canAskForPermission,
  formatMegabytes,
  isAndroid,
  isAppleMobile,
  markPermissionAsked,
  markReleaseSeen,
  readCachedRelease,
  readSeenVersionCode,
  RELEASE_RECHECK_MS,
  shouldAnnounceRelease,
  toReleaseNotice,
} from './release-notice';
import { getSiteNoticeStrings } from './strings';

const DAY_MS = 24 * 60 * 60_000;
const NOW = Date.parse('2027-01-02T00:00:00Z');

function installStorage() {
  const items = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
        removeItem: (key: string) => items.delete(key),
      },
    },
  });
  return items;
}

describe('new app version notice', () => {
  beforeEach(() => {
    installStorage();
  });

  it('announces a version once, and again only for a newer one', () => {
    const release = { versionCode: 27, publishedAt: '2027-01-01T16:00:00Z' };
    assert.equal(
      shouldAnnounceRelease(release, readSeenVersionCode(), NOW),
      true,
    );
    markReleaseSeen(27);
    assert.equal(
      shouldAnnounceRelease(release, readSeenVersionCode(), NOW),
      false,
    );
    markReleaseSeen(26);
    assert.equal(readSeenVersionCode(), 27);
    assert.equal(
      shouldAnnounceRelease(
        { ...release, versionCode: 28 },
        readSeenVersionCode(),
        NOW,
      ),
      true,
    );
  });

  it('does not call a month-old version new', () => {
    const publishedAt = new Date(NOW - 31 * DAY_MS).toISOString();
    assert.equal(
      shouldAnnounceRelease({ versionCode: 27, publishedAt }, 0, NOW),
      false,
    );
  });

  it('is meant for Android and desktop, never for iPhone or iPad', () => {
    const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605';
    assert.equal(isAppleMobile('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)'), true);
    assert.equal(isAppleMobile(ipad, 5), true);
    assert.equal(isAppleMobile(ipad, 0), false);
    assert.equal(isAndroid('Mozilla/5.0 (Linux; Android 15; Pixel 9)'), true);
  });

  it('reuses the last answer for half an hour, per language', () => {
    const notice = toReleaseNotice(FALLBACK_MOBILE_RELEASE, 'vi');
    assert.equal(notice.highlight, FALLBACK_MOBILE_RELEASE.changelog.vi[0]);
    cacheRelease(notice, 'vi', NOW);
    assert.deepEqual(readCachedRelease('vi', NOW + 60_000), notice);
    assert.equal(readCachedRelease('en', NOW + 60_000), null);
    assert.equal(readCachedRelease('vi', NOW + RELEASE_RECHECK_MS), null);
  });

  it('ignores damaged storage', () => {
    const items = installStorage();
    items.set('cnc-app-release-latest', '{broken');
    items.set('cnc-app-release-seen', 'abc');
    assert.equal(readCachedRelease('vi', NOW), null);
    assert.equal(readSeenVersionCode(), 0);
  });

  it('asks about browser notifications at most once a month', () => {
    assert.equal(canAskForPermission(NOW), true);
    markPermissionAsked(NOW);
    assert.equal(canAskForPermission(NOW + 29 * DAY_MS), false);
    assert.equal(canAskForPermission(NOW + 31 * DAY_MS), true);
  });

  it('has the same texts in every language', () => {
    const keys = Object.keys(getSiteNoticeStrings('vi')).sort();
    for (const lang of ['en-US', 'ja']) {
      const strings = getSiteNoticeStrings(lang);
      assert.deepEqual(Object.keys(strings).sort(), keys);
      assert.ok(strings.releaseVersion.includes('{version}'));
    }
    assert.equal(formatMegabytes(2_189_662, 'vi'), '2,1 MB');
    assert.equal(formatMegabytes(2_189_662, 'en'), '2.1 MB');
  });
});
