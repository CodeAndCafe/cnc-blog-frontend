import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  type NewYearCelebrationSession,
  type NewYearStage,
  type NewYearTimerHost,
  type NewYearVisualStage,
  computeYearTransition,
  getNewYearFallbackCopy,
  NEW_YEAR_REDUCED_TIMELINE_MS,
  NEW_YEAR_TIMELINE_MS,
  resetInMemoryNewYearSeenForTests,
  startNewYearCelebrationLifecycle,
} from '@/lib/new-year-celebration';

import NewYearCelebrationOverlay, {
  NewYearCelebrationView,
} from '@/components/new-year/NewYearCelebrationOverlay';

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

interface ScheduledTimer {
  id: number;
  runAt: number;
  fn: () => void;
}

function createFakeHost(options?: {
  search?: string;
  reducedMotion?: boolean;
  initialStorage?: Record<string, string>;
}) {
  let nowMs = 0;
  let nextTimerId = 1;
  const timers = new Map<number, ScheduledTimer>();
  const keyListeners = new Set<
    (event: { key?: string; preventDefault?: () => void }) => void
  >();
  const storageMap = new Map<string, string>(
    Object.entries(options?.initialStorage ?? {}),
  );
  let storageGetCalls = 0;
  let storageSetCalls = 0;

  const host: NewYearTimerHost = {
    location: { search: options?.search ?? '' },
    localStorage: {
      getItem(key: string) {
        storageGetCalls += 1;
        return storageMap.has(key) ? (storageMap.get(key) ?? null) : null;
      },
      setItem(key: string, value: string) {
        storageSetCalls += 1;
        storageMap.set(key, String(value));
      },
    },
    matchMedia(query: string) {
      return {
        matches:
          query.includes('prefers-reduced-motion') &&
          Boolean(options?.reducedMotion),
      };
    },
    setTimeout(fn: () => void, ms: number) {
      const id = nextTimerId;
      nextTimerId += 1;
      timers.set(id, { id, runAt: nowMs + ms, fn });
      return id;
    },
    clearTimeout(id: number) {
      timers.delete(id);
    },
    addEventListener(type, listener) {
      if (type === 'keydown') {
        keyListeners.add(listener);
      }
    },
    removeEventListener(type, listener) {
      if (type === 'keydown') {
        keyListeners.delete(listener);
      }
    },
  };

  function advanceBy(deltaMs: number) {
    const target = nowMs + deltaMs;
    let hasDueTimer = true;
    while (hasDueTimer) {
      let nextDue: ScheduledTimer | null = null;
      timers.forEach((timer) => {
        if (
          timer.runAt <= target &&
          (!nextDue || timer.runAt < nextDue.runAt)
        ) {
          nextDue = timer;
        }
      });
      if (!nextDue) {
        hasDueTimer = false;
        break;
      }
      const dueTimer = nextDue as ScheduledTimer;
      timers.delete(dueTimer.id);
      nowMs = dueTimer.runAt;
      dueTimer.fn();
    }
    nowMs = target;
  }

  function dispatchKeyDown(key: string) {
    let prevented = false;
    for (const listener of Array.from(keyListeners)) {
      listener({
        key,
        preventDefault() {
          prevented = true;
        },
      });
    }
    return prevented;
  }

  return {
    host,
    timers,
    keyListeners,
    storageMap,
    get storageGetCalls() {
      return storageGetCalls;
    },
    get storageSetCalls() {
      return storageSetCalls;
    },
    advanceBy,
    dispatchKeyDown,
  };
}

afterEach(() => {
  resetInMemoryNewYearSeenForTests();
});

describe('NewYearCelebrationOverlay lifecycle choreography, dismiss, persistence, and reduced motion', () => {
  it('runs enter -> sweep -> roll -> celebrate -> exit -> unmount on Jan 1, persists seen immediately, and blocks replay', () => {
    const fake = createFakeHost();
    const observed: Array<NewYearStage | null> = [];
    let latestSession: NewYearCelebrationSession | null = null;

    const controller = startNewYearCelebrationLifecycle({
      now: new Date(2027, 0, 1, 0, 5, 0),
      host: fake.host,
      onStateChange(session) {
        latestSession = session;
        observed.push(session ? session.stage : null);
      },
    });

    assert.equal(controller.isActive, true);
    assert.deepEqual(observed, ['enter']);
    // Marked seen immediately upon trigger so page reload on Jan 1 never replays
    assert.equal(fake.storageMap.get('cnc_new_year_celebration_seen_2027'), '1');
    assert.equal(fake.keyListeners.size, 1);

    fake.advanceBy(NEW_YEAR_TIMELINE_MS.sweepStart);
    assert.deepEqual(observed, ['enter', 'sweep']);

    fake.advanceBy(
      NEW_YEAR_TIMELINE_MS.rollStart - NEW_YEAR_TIMELINE_MS.sweepStart,
    );
    assert.deepEqual(observed, ['enter', 'sweep', 'roll']);

    fake.advanceBy(
      NEW_YEAR_TIMELINE_MS.celebrateStart - NEW_YEAR_TIMELINE_MS.rollStart,
    );
    assert.deepEqual(observed, ['enter', 'sweep', 'roll', 'celebrate']);

    fake.advanceBy(
      NEW_YEAR_TIMELINE_MS.exitStart - NEW_YEAR_TIMELINE_MS.celebrateStart,
    );
    assert.deepEqual(observed, ['enter', 'sweep', 'roll', 'celebrate', 'exit']);
    assert.equal(fake.keyListeners.size, 0);

    fake.advanceBy(
      NEW_YEAR_TIMELINE_MS.unmountAt - NEW_YEAR_TIMELINE_MS.exitStart,
    );
    assert.deepEqual(observed, [
      'enter',
      'sweep',
      'roll',
      'celebrate',
      'exit',
      null,
    ]);
    assert.equal(latestSession, null);
    assert.equal(fake.timers.size, 0);
    assert.equal(fake.keyListeners.size, 0);

    // Reload on same Jan 1, 2027 stays silent
    const replayEvents: Array<NewYearStage | null> = [];
    const replay = startNewYearCelebrationLifecycle({
      now: new Date(2027, 0, 1, 14, 0, 0),
      host: fake.host,
      onStateChange(session) {
        replayEvents.push(session ? session.stage : null);
      },
    });
    assert.equal(replay.isActive, false);
    assert.deepEqual(replayEvents, []);

    // Next year Jan 1, 2028 triggers again with 2027 -> 2028
    const nextBox: { current: NewYearCelebrationSession | null } = {
      current: null,
    };
    const nextController = startNewYearCelebrationLifecycle({
      now: new Date(2028, 0, 1, 0, 0, 1),
      host: fake.host,
      onStateChange(session) {
        nextBox.current = session;
      },
    });
    assert.equal(nextController.isActive, true);
    assert.equal(nextBox.current?.transition.oldYear, 2027);
    assert.equal(nextBox.current?.transition.newYear, 2028);
    nextController.cleanup();
  });

  it('stays completely silent on Dec 31 and Jan 2 with zero timers or listeners', () => {
    const fake = createFakeHost();
    const events: Array<NewYearStage | null> = [];

    const dec31 = startNewYearCelebrationLifecycle({
      now: new Date(2026, 11, 31, 23, 59, 0),
      host: fake.host,
      onStateChange: (s) => events.push(s ? s.stage : null),
    });
    const jan2 = startNewYearCelebrationLifecycle({
      now: new Date(2027, 0, 2, 0, 1, 0),
      host: fake.host,
      onStateChange: (s) => events.push(s ? s.stage : null),
    });

    assert.equal(dec31.isActive, false);
    assert.equal(jan2.isActive, false);
    assert.deepEqual(events, []);
    assert.equal(fake.timers.size, 0);
    assert.equal(fake.keyListeners.size, 0);
    assert.equal(fake.storageGetCalls, 0);
    assert.equal(fake.storageSetCalls, 0);
  });

  it('runs preview query mode (?previewNewYear=2030) without reading or writing localStorage even on dismiss', () => {
    const fake = createFakeHost({
      search: '?previewNewYear=2030',
      initialStorage: { cnc_new_year_celebration_seen_2030: '1' },
    });
    const activeBox: { current: NewYearCelebrationSession | null } = {
      current: null,
    };
    const stages: Array<NewYearStage | null> = [];

    const controller = startNewYearCelebrationLifecycle({
      now: new Date(2026, 11, 31, 20, 0, 0),
      host: fake.host,
      onStateChange(session) {
        activeBox.current = session;
        stages.push(session ? session.stage : null);
      },
    });

    assert.equal(controller.isActive, true);
    assert.equal(activeBox.current?.isPreview, true);
    assert.equal(activeBox.current?.transition.oldYear, 2029);
    assert.equal(activeBox.current?.transition.newYear, 2030);

    // Dismiss early via Skip
    controller.dismiss();
    assert.deepEqual(stages, ['enter', 'exit']);
    assert.equal(activeBox.current?.manualExit, true);

    fake.advanceBy(NEW_YEAR_TIMELINE_MS.manualExitDuration);
    assert.deepEqual(stages, ['enter', 'exit', null]);
    assert.equal(fake.timers.size, 0);
    assert.equal(fake.storageGetCalls, 0);
    assert.equal(fake.storageSetCalls, 0);
  });

  it('dismisses cleanly on Escape key press during sweep/roll and cleans up all timers', () => {
    const fake = createFakeHost();
    const stages: Array<NewYearStage | null> = [];

    const controller = startNewYearCelebrationLifecycle({
      now: new Date(2027, 0, 1, 10, 0, 0),
      host: fake.host,
      onStateChange(session) {
        stages.push(session ? session.stage : null);
      },
    });

    fake.advanceBy(NEW_YEAR_TIMELINE_MS.sweepStart);
    assert.deepEqual(stages, ['enter', 'sweep']);

    // Unrelated key does nothing
    assert.equal(fake.dispatchKeyDown('Enter'), false);
    assert.deepEqual(stages, ['enter', 'sweep']);

    // Escape triggers immediate manual exit and cancels all future stage timers
    assert.equal(fake.dispatchKeyDown('Escape'), true);
    assert.deepEqual(stages, ['enter', 'sweep', 'exit']);
    assert.equal(fake.keyListeners.size, 0);
    assert.equal(fake.timers.size, 1);

    // Idempotent duplicate dismiss
    controller.dismiss();
    assert.deepEqual(stages, ['enter', 'sweep', 'exit']);

    fake.advanceBy(NEW_YEAR_TIMELINE_MS.manualExitDuration);
    assert.deepEqual(stages, ['enter', 'sweep', 'exit', null]);
    assert.equal(fake.timers.size, 0);
  });

  it('honors prefers-reduced-motion with a single calm change and auto-unmounts', () => {
    const fake = createFakeHost({ reducedMotion: true });
    const stages: Array<NewYearStage | null> = [];
    const latestBox: { current: NewYearCelebrationSession | null } = {
      current: null,
    };

    startNewYearCelebrationLifecycle({
      now: new Date(2027, 0, 1, 8, 0, 0),
      host: fake.host,
      onStateChange(session) {
        latestBox.current = session;
        stages.push(session ? session.stage : null);
      },
    });

    assert.equal(latestBox.current?.reducedMotion, true);
    assert.deepEqual(stages, ['enter']);

    fake.advanceBy(NEW_YEAR_REDUCED_TIMELINE_MS.celebrateStart);
    assert.deepEqual(stages, ['enter', 'celebrate']);

    fake.advanceBy(
      NEW_YEAR_REDUCED_TIMELINE_MS.exitStart -
        NEW_YEAR_REDUCED_TIMELINE_MS.celebrateStart,
    );
    assert.deepEqual(stages, ['enter', 'celebrate', 'exit']);

    fake.advanceBy(
      NEW_YEAR_REDUCED_TIMELINE_MS.unmountAt -
        NEW_YEAR_REDUCED_TIMELINE_MS.exitStart,
    );
    assert.deepEqual(stages, ['enter', 'celebrate', 'exit', null]);
    assert.equal(fake.timers.size, 0);
    assert.equal(fake.keyListeners.size, 0);
  });
});

describe('NewYearCelebrationOverlay never stacks old and new text', () => {
  const STAGES: NewYearStage[] = ['enter', 'sweep', 'roll', 'celebrate', 'exit'];

  function renderView(props: {
    year: number;
    locale: 'vi' | 'en' | 'ja';
    stage: NewYearStage;
    reducedMotion: boolean;
    visualStage?: NewYearVisualStage;
  }) {
    const transition = computeYearTransition(props.year);
    return renderToStaticMarkup(
      React.createElement(NewYearCelebrationView, {
        transition,
        stage: props.stage,
        visualStage: props.visualStage,
        reducedMotion: props.reducedMotion,
        copy: getNewYearFallbackCopy(props.locale, transition),
        onDismiss: () => {},
      }),
    );
  }

  const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

  it('keeps at most one status line and exactly one digit per slot in the DOM', () => {
    for (const year of [2027, 2030, 2100, 3000]) {
      for (const locale of ['vi', 'en', 'ja'] as const) {
        for (const reducedMotion of [false, true]) {
          for (const stage of STAGES) {
            const html = renderView({ year, locale, stage, reducedMotion });
            const label = `${year} ${locale} ${stage} reduced=${reducedMotion}`;
            const farewell = count(html, /cnc-ny-line--farewell/g);
            const welcome = count(html, /cnc-ny-line--welcome/g);
            const turned = stage !== 'enter' && stage !== 'sweep';

            assert.equal(farewell, turned ? 0 : 1, `farewell: ${label}`);
            assert.equal(
              welcome,
              stage === 'celebrate' || stage === 'exit' ? 1 : 0,
              `welcome: ${label}`,
            );
            assert.equal(
              count(html, /class="cnc-ny-digit[ "]/g),
              count(html, /data-ny-digit-index=/g),
              `one digit per slot: ${label}`,
            );
            const digits = Array.from(
              html.matchAll(/class="cnc-ny-digit[^>]*>(\d)</g),
              (m) => m[1],
            ).join('');
            const shown = String(turned ? year : year - 1);
            // An unchanged zero is drawn as the eclipse, not as a character
            const eclipse = count(html, /cnc-ny-slot--eclipse/g);
            assert.equal(eclipse, year < 2100 ? 1 : 0, `eclipse: ${label}`);
            assert.equal(
              digits,
              eclipse ? shown.slice(0, 1) + shown.slice(2) : shown,
              `digits: ${label}`,
            );
          }
        }
      }
    }
  });

  it('freezes the current picture when skipped early instead of popping in the greeting', () => {
    const html = renderView({
      year: 2027,
      locale: 'vi',
      stage: 'exit',
      visualStage: 'enter',
      reducedMotion: false,
    });
    assert.match(html, /Tạm biệt 2026/);
    assert.doesNotMatch(html, /Chào 2027/);
    assert.match(html, /data-ny-stage="exit"/);
    assert.match(html, /data-ny-celebrated="0"/);

    const fake = createFakeHost();
    const seen: Array<NewYearVisualStage | undefined> = [];
    const controller = startNewYearCelebrationLifecycle({
      now: new Date(2027, 0, 1, 9, 0, 0),
      host: fake.host,
      onStateChange: (s) => seen.push(s?.visualStage),
    });
    fake.advanceBy(NEW_YEAR_TIMELINE_MS.sweepStart);
    controller.dismiss();
    assert.deepEqual(seen, ['enter', 'sweep', 'sweep']);
  });

  it('starts the stage timers only after the first painted frame', () => {
    const fake = createFakeHost();
    const frames = new Map<number, (ts: number) => void>();
    let nextFrame = 1;
    const host: NewYearTimerHost = {
      ...fake.host,
      requestAnimationFrame(cb) {
        frames.set(nextFrame, cb);
        nextFrame += 1;
        return nextFrame - 1;
      },
      cancelAnimationFrame(id) {
        frames.delete(id);
      },
    };
    const flushFrame = () => {
      const due = Array.from(frames.values());
      frames.clear();
      due.forEach((cb) => cb(0));
    };
    const start = () =>
      startNewYearCelebrationLifecycle({
        forcePreviewYear: 2027,
        host,
        onStateChange: () => {},
      });

    const controller = start();
    assert.equal(fake.timers.size, 0);
    flushFrame();
    assert.equal(fake.timers.size, 0);
    flushFrame();
    assert.equal(fake.timers.size, 5);
    controller.cleanup();
    assert.equal(fake.timers.size, 0);

    // Unmounting before the first frame leaves nothing behind
    start().cleanup();
    assert.equal(frames.size, 0);

    // React StrictMode mounts, cleans up, and mounts again on a real Jan 1.
    // The discarded run must not use up the only showing of the year.
    const startReal = () =>
      startNewYearCelebrationLifecycle({
        now: new Date(2027, 0, 1, 9, 0, 0),
        host,
        onStateChange: () => {},
      });
    startReal().cleanup();
    assert.equal(fake.storageMap.size, 0);
    const second = startReal();
    assert.equal(second.isActive, true);
    flushFrame();
    flushFrame();
    assert.equal(
      fake.storageMap.get('cnc_new_year_celebration_seen_2027'),
      '1',
    );
    assert.equal(fake.timers.size, 5);
    second.cleanup();
    assert.equal(startReal().isActive, false);
  });

  it('never keeps a final entrance frame that could override exit styles', () => {
    const css = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'styles', 'new-year-celebration.css'),
      'utf8',
    );
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const animations = Array.from(
      rules.matchAll(/animation:\s*(cnc-ny-[a-z-]+)([^;]*);/g),
    );
    assert.ok(animations.length > 10);
    for (const [, name, rest] of animations) {
      if (/\b(both|forwards)\b/.test(rest)) {
        assert.match(
          name,
          /^cnc-ny-(wheel-out|fade-out)$/,
          `${name} must not keep its final frame`,
        );
      }
    }
  });
});

describe('NewYearCelebrationOverlay SSR safety, DOM rendering, multi-digit rollover, and CSS contracts', () => {
  it('renders empty markup on SSR even on Jan 1 or with forcePreviewYear for zero hydration mismatch', () => {
    const jan1Html = renderToStaticMarkup(
      React.createElement(NewYearCelebrationOverlay, {
        now: new Date(2027, 0, 1, 0, 0, 1),
      }),
    );
    const previewHtml = renderToStaticMarkup(
      React.createElement(NewYearCelebrationOverlay, {
        forcePreviewYear: 2027,
      }),
    );
    assert.equal(jan1Html, '');
    assert.equal(previewHtml, '');
  });

  it('renders single-digit and multi-digit rollover DOM structure across vi, en, ja and reduced motion', () => {
    const t2027 = computeYearTransition(2027);
    const viRollHtml = renderToStaticMarkup(
      React.createElement(NewYearCelebrationView, {
        transition: t2027,
        stage: 'roll',
        reducedMotion: false,
        copy: getNewYearFallbackCopy('vi', t2027),
        onDismiss: () => {},
      }),
    );

    assert.match(viRollHtml, /role="dialog"/);
    assert.match(viRollHtml, /aria-modal="true"/);
    assert.match(viRollHtml, /data-ny-stage="roll"/);
    assert.match(viRollHtml, /data-ny-swept="1"/);
    assert.match(viRollHtml, /data-ny-rolled="1"/);
    assert.match(viRollHtml, /data-ny-celebrated="0"/);
    assert.doesNotMatch(viRollHtml, /Tạm biệt 2026/);
    assert.match(viRollHtml, /Chúc Mừng Năm Mới 2027</);
    assert.match(viRollHtml, /Bỏ qua/);
    assert.match(viRollHtml, /cnc-ny-slot--eclipse/);
    assert.match(viRollHtml, /cnc-ny-digit--new/);
    assert.match(viRollHtml, /cnc-ny-mote/);

    // Multi-digit rollover: 2029 -> 2030 must mark indices 2 and 3 changed
    const t2030 = computeYearTransition(2030);
    const enRolloverHtml = renderToStaticMarkup(
      React.createElement(NewYearCelebrationView, {
        transition: t2030,
        stage: 'celebrate',
        reducedMotion: false,
        copy: getNewYearFallbackCopy('en', t2030),
        onDismiss: () => {},
      }),
    );
    assert.match(enRolloverHtml, /Welcome 2030/);
    assert.match(enRolloverHtml, /Happy New Year 2030</);
    assert.match(enRolloverHtml, />Skip</);
    assert.match(enRolloverHtml, /data-ny-digit-index="0" data-ny-changed="false"/);
    assert.match(enRolloverHtml, /data-ny-digit-index="2" data-ny-changed="true"/);
    assert.match(enRolloverHtml, /data-ny-digit-index="3" data-ny-changed="true"/);

    // Japanese copy + reduced motion
    const jaReducedHtml = renderToStaticMarkup(
      React.createElement(NewYearCelebrationView, {
        transition: t2027,
        stage: 'celebrate',
        reducedMotion: true,
        copy: getNewYearFallbackCopy('ja', t2027),
        onDismiss: () => {},
      }),
    );
    assert.match(jaReducedHtml, /data-ny-reduced-motion="1"/);
    assert.match(jaReducedHtml, /data-ny-rolled="0"/);
    assert.match(jaReducedHtml, /ようこそ 2027/);
    assert.match(jaReducedHtml, /あけましておめでとう 2027</);
    assert.match(jaReducedHtml, /スキップ/);
  });

  it('satisfies CSS, root mount, Dark/Light mode, reduced-motion, and zero-dash invariants', () => {
    const cssSrc = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'styles', 'new-year-celebration.css'),
      'utf8',
    );
    const appCssSrc = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'styles', 'app.css'),
      'utf8',
    );
    const rootSrc = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'routes', '__root.tsx'),
      'utf8',
    );
    const libSrc = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'lib', 'new-year-celebration.ts'),
      'utf8',
    );
    const overlaySrc = fs.readFileSync(
      path.join(
        FRONTEND_ROOT,
        'src',
        'components',
        'new-year',
        'NewYearCelebrationOverlay.tsx',
      ),
      'utf8',
    );

    assert.match(appCssSrc, /@import\s+['"]\.\/new-year-celebration\.css['"];/);
    assert.equal(
      (rootSrc.match(/<NewYearCelebrationOverlay\s*\/>/g) ?? []).length,
      1,
      '__root.tsx must mount NewYearCelebrationOverlay exactly once',
    );

    // The baked light must ship with the page, one drawing per theme
    const art = Array.from(
      cssSrc.matchAll(/--ny-art:\s*url\('(\/images\/[^']+)'\)/g),
      (match) => match[1],
    );
    assert.equal(new Set(art).size, 2);
    for (const file of art) {
      assert.ok(
        fs.existsSync(path.join(FRONTEND_ROOT, 'public', file)),
        `${file} is missing from public/`,
      );
    }

    assert.match(cssSrc, /z-index:\s*9999/);
    assert.match(cssSrc, /safe-area-inset-top/);
    assert.match(cssSrc, /clamp\(/);
    assert.match(cssSrc, /font-variant-numeric:\s*tabular-nums/);
    assert.match(cssSrc, /pointer-events:\s*none/);
    assert.match(cssSrc, /\.dark\s+\.cnc-ny-overlay/);
    assert.equal(
      (cssSrc.match(/--ny-bg:/g) ?? []).length,
      2,
      'light and dark themes each define their own backdrop',
    );
    assert.match(cssSrc, /prefers-reduced-motion:\s*reduce/);
    assert.doesNotMatch(cssSrc, /backdrop-filter|filter:\s*blur/);

    for (const [label, content] of [
      ['new-year-celebration.ts', libSrc],
      ['NewYearCelebrationOverlay.tsx', overlaySrc],
      ['new-year-celebration.css', cssSrc],
    ] as const) {
      assert.equal(
        /[\u2013\u2014]/.test(content),
        false,
        `${label} must not contain Unicode en-dash or em-dash characters`,
      );
    }
  });
});
