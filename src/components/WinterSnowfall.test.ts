import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  isSnowfallAboutSuppressed,
  shouldDrawSnowfallFrame,
  SNOWFALL_MIN_FRAME_INTERVAL_MS,
  SNOWFALL_SCROLL_PAUSE_MS,
  SNOWFALL_TARGET_FPS,
} from '@/components/winter-snowfall-throttle';

describe('WinterSnowfall 30fps throttling, scroll pause, and /about suppression', () => {
  it('throttles animation to 30fps by skipping alternate 60fps frames', () => {
    assert.equal(SNOWFALL_TARGET_FPS, 30);
    assert.ok(
      SNOWFALL_MIN_FRAME_INTERVAL_MS >= 30 &&
        SNOWFALL_MIN_FRAME_INTERVAL_MS <= 33.4,
    );

    // First frame always draws when not scrolling
    assert.equal(shouldDrawSnowfallFrame(100, 0, 0), true);

    // Simulate 60fps RAF ticks (every 16.67ms) for 1 second -> should draw <= 30 frames
    let lastDraw = 0;
    let drawnFrames = 0;
    for (let i = 0; i < 60; i += 1) {
      const now = 1000 + i * (1000 / 60);
      if (shouldDrawSnowfallFrame(now, lastDraw, 0)) {
        drawnFrames += 1;
        lastDraw = now;
      }
    }
    assert.ok(
      drawnFrames >= 29 && drawnFrames <= 31,
      `Expected ~30 drawn frames per 60 RAF ticks, got ${drawnFrames}`,
    );
  });

  it('pauses drawing while actively scrolling and resumes cleanly after pause window', () => {
    const scrollStart = 2000;
    const scrollingUntil = scrollStart + SNOWFALL_SCROLL_PAUSE_MS;

    assert.equal(
      shouldDrawSnowfallFrame(scrollStart + 16, 1900, scrollingUntil),
      false,
    );
    assert.equal(
      shouldDrawSnowfallFrame(scrollStart + 100, 1900, scrollingUntil),
      false,
    );
    assert.equal(
      shouldDrawSnowfallFrame(scrollingUntil - 1, 1900, scrollingUntil),
      false,
    );
    assert.equal(
      shouldDrawSnowfallFrame(scrollingUntil, 1900, scrollingUntil),
      true,
    );
  });

  it('suppresses snowfall on /about WebGL2 hero while preserving blog routes', () => {
    assert.equal(isSnowfallAboutSuppressed('/about'), true);
    assert.equal(isSnowfallAboutSuppressed('/about/team'), true);
    assert.equal(isSnowfallAboutSuppressed('/'), false);
    assert.equal(isSnowfallAboutSuppressed('/blogs/rust-guide'), false);
    assert.equal(isSnowfallAboutSuppressed('/app'), false);
    assert.equal(isSnowfallAboutSuppressed(null), false);
  });

  it('preserves seasonal window, z-[5] / /messenger layering, zero dashes, and <= 1000 lines', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WinterSnowfall.tsx'),
      'utf8',
    );
    assert.equal(src.includes('isWinterSeason'), true);
    assert.equal(src.includes('z-[5]'), true);
    assert.equal(src.includes('-z-10'), true);
    assert.equal(src.includes('resolveSnowfallLayerConfig'), true);
    assert.equal(/[\u2013\u2014]/.test(src), false);
    assert.ok(src.split(/\r?\n/).length <= 1000);
  });
});
