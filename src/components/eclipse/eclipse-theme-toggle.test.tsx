import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as nodeModule from 'node:module';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  cleanupActiveEclipseVortex,
  computeParticleCount,
  computeVisibleRayDistance,
  isReducedMotionPreferred,
  sampleVortexPalette,
  triggerEclipseVortex,
  VORTEX_CANVAS_ATTR,
  VORTEX_DESKTOP_PARTICLE_COUNT,
  VORTEX_DURATION_MS,
  VORTEX_MAX_DPR,
  VORTEX_MOBILE_PARTICLE_COUNT,
} from '@/components/eclipse/eclipse-vortex-engine';

// Stub Vite ?url CSS asset imports used transitively by theme-provider -> stylesheet-loader
type ResolveFn = (
  specifier: string,
  context: Record<string, unknown>,
  nextResolve: (specifier: string, context: Record<string, unknown>) => unknown,
) => unknown;

const registerModuleHooks = (
  nodeModule as unknown as {
    registerHooks?: (hooks: { resolve: ResolveFn }) => void;
  }
).registerHooks;

registerModuleHooks?.({
  resolve(specifier, context, nextResolve) {
    if (specifier.includes('.css?url')) {
      return {
        url: 'data:text/javascript,export default "";',
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

interface MockCanvasNode {
  tagName: string;
  attributes: Map<string, string>;
  style: Record<string, string>;
  width: number;
  height: number;
  parentNode: MockBody | null;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  getContext: (type: string) => MockCanvasContext2D | null;
  getBoundingClientRect: () => {
    left: number;
    top: number;
    width: number;
    height: number;
  };
}

interface MockCanvasContext2D {
  calls: string[];
  arcCenters: Array<{ x: number; y: number; r: number }>;
  globalCompositeOperation: string;
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap: string;
  setTransform: (...args: number[]) => void;
  clearRect: (...args: number[]) => void;
  save: () => void;
  restore: () => void;
  beginPath: () => void;
  rect: (x: number, y: number, w: number, h: number) => void;
  clip: (fillRule?: string) => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  quadraticCurveTo: (cpx: number, cpy: number, x: number, y: number) => void;
  arc: (x: number, y: number, r: number, ...rest: number[]) => void;
  fill: () => void;
  stroke: () => void;
  createRadialGradient: (...args: number[]) => {
    addColorStop: (offset: number, color: string) => void;
  };
}

interface MockBody {
  children: MockCanvasNode[];
  appendChild: (node: MockCanvasNode) => MockCanvasNode;
  removeChild: (node: MockCanvasNode) => MockCanvasNode;
}

function createMockCanvasContext(): MockCanvasContext2D {
  const calls: string[] = [];
  const arcCenters: Array<{ x: number; y: number; r: number }> = [];
  return {
    calls,
    arcCenters,
    globalCompositeOperation: 'source-over',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    setTransform: () => {
      calls.push('setTransform');
    },
    clearRect: () => {
      calls.push('clearRect');
    },
    save: () => {
      calls.push('save');
    },
    restore: () => {
      calls.push('restore');
    },
    beginPath: () => {
      calls.push('beginPath');
    },
    rect: () => {
      calls.push('rect');
    },
    clip: () => {
      calls.push('clip');
    },
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {
      calls.push('quadraticCurveTo');
    },
    arc: (x: number, y: number, r: number) => {
      calls.push('arc');
      arcCenters.push({ x, y, r });
    },
    fill: () => {
      calls.push('fill');
    },
    stroke: () => {
      calls.push('stroke');
    },
    createRadialGradient: () => ({
      addColorStop: () => {},
    }),
  };
}

function installMockDom(options: {
  reducedMotion?: boolean;
  dpr?: number;
  width?: number;
  height?: number;
  canvasRect?: { left: number; top: number; width: number; height: number };
  nullContext?: boolean;
}) {
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevDocument = (globalThis as Record<string, unknown>).document;

  const rafQueue = new Map<number, (ts: number) => void>();
  let nextRafId = 1;
  const listeners = new Map<string, Set<() => void>>();

  const body: MockBody = {
    children: [],
    appendChild(node) {
      node.parentNode = body;
      body.children.push(node);
      return node;
    },
    removeChild(node) {
      const idx = body.children.indexOf(node);
      if (idx >= 0) {
        body.children.splice(idx, 1);
      }
      node.parentNode = null;
      return node;
    },
  };

  const createdContexts: MockCanvasContext2D[] = [];

  const mockDocument = {
    body,
    documentElement: {
      classList: {
        contains: () => false,
      },
    },
    createElement(tag: string): MockCanvasNode {
      const attrs = new Map<string, string>();
      const ctx = options.nullContext ? null : createMockCanvasContext();
      if (ctx) createdContexts.push(ctx);
      return {
        tagName: tag.toUpperCase(),
        attributes: attrs,
        style: {},
        width: 0,
        height: 0,
        parentNode: null,
        setAttribute(name: string, value: string) {
          attrs.set(name, value);
        },
        getAttribute(name: string) {
          return attrs.get(name) ?? null;
        },
        getContext(type: string) {
          return type === '2d' ? ctx : null;
        },
        getBoundingClientRect() {
          return (
            options.canvasRect ?? {
              left: 0,
              top: 0,
              width: options.width ?? 1280,
              height: options.height ?? 800,
            }
          );
        },
      };
    },
  };

  const mockWindow = {
    innerWidth: options.width ?? 1280,
    innerHeight: options.height ?? 800,
    devicePixelRatio: options.dpr ?? 2,
    matchMedia(query: string) {
      return {
        matches:
          query.includes('prefers-reduced-motion') &&
          Boolean(options.reducedMotion),
      };
    },
    addEventListener(event: string, fn: () => void) {
      const set = listeners.get(event) ?? new Set();
      set.add(fn);
      listeners.set(event, set);
    },
    removeEventListener(event: string, fn: () => void) {
      listeners.get(event)?.delete(fn);
    },
    requestAnimationFrame(cb: (ts: number) => void) {
      const id = nextRafId;
      nextRafId += 1;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id: number) {
      rafQueue.delete(id);
    },
  };

  (globalThis as Record<string, unknown>).window = mockWindow;
  (globalThis as Record<string, unknown>).document = mockDocument;

  return {
    body,
    createdContexts,
    rafQueue,
    listeners,
    stepRaf(timestampMs: number) {
      const entries = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of entries) {
        cb(timestampMs);
      }
    },
    restore() {
      cleanupActiveEclipseVortex();
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
      if (prevDocument === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        (globalThis as Record<string, unknown>).document = prevDocument;
      }
    },
  };
}

describe('eclipse-vortex-engine palette, particle budgets, and canvas lifecycle', () => {
  afterEach(() => {
    cleanupActiveEclipseVortex();
  });

  it('produces gold -> rose/magenta -> violet/indigo progression for to-dark and reverses for to-light', () => {
    const darkStart = sampleVortexPalette('to-dark', 0.14);
    const darkMid = sampleVortexPalette('to-dark', 0.55);
    const darkLate = sampleVortexPalette('to-dark', 0.88);

    // Molten gold: strong red & green, lower blue
    assert.ok(darkStart.r > 235 && darkStart.g > 200 && darkStart.b < 110);
    // Rose/magenta: strong red & blue, lower green
    assert.ok(darkMid.r > 220 && darkMid.b > 140 && darkMid.g < 130);
    // Cosmic violet/indigo-blue: strong blue
    assert.ok(darkLate.b > 220);

    const lightStart = sampleVortexPalette('to-light', 0.05);
    const lightMid = sampleVortexPalette('to-light', 0.54);
    const lightEnd = sampleVortexPalette('to-light', 1.0);

    // Indigo/violet starlight -> rose-coral -> golden solar flare
    assert.ok(lightStart.b > 230);
    assert.ok(lightMid.r > 230 && lightMid.g < 140);
    assert.ok(lightEnd.r > 240 && lightEnd.g > 210 && lightEnd.b < 100);
  });

  it('keeps particle budgets tuned for dense dual-band swirling and caps DPR <= 2', () => {
    assert.equal(VORTEX_DESKTOP_PARTICLE_COUNT, 340);
    assert.equal(VORTEX_MOBILE_PARTICLE_COUNT, 260);
    assert.equal(computeParticleCount(1440), VORTEX_DESKTOP_PARTICLE_COUNT);
    assert.equal(computeParticleCount(390), VORTEX_MOBILE_PARTICLE_COUNT);
    assert.equal(VORTEX_MAX_DPR, 2);
    assert.ok(VORTEX_DURATION_MS >= 1650 && VORTEX_DURATION_MS <= 1850);

    // Top-right header origin has short ray upward (-PI/2) and long ray bottom-left (3*PI/4)
    const upDist = computeVisibleRayDistance(1064, 32, -Math.PI / 2, 1280, 800);
    const interiorDist = computeVisibleRayDistance(
      1064,
      32,
      (3 * Math.PI) / 4,
      1280,
      800,
    );
    assert.ok(Math.abs(upDist - 32) < 1);
    assert.ok(interiorDist > 900);
  });

  it('keeps dense curved spiral streaks visible across 420ms and 640ms for top-right header origin', () => {
    const env = installMockDom({ dpr: 2, width: 1280, height: 800 });
    try {
      triggerEclipseVortex({
        direction: 'to-dark',
        originX: 1064,
        originY: 32,
        orbRadius: 12,
      });

      const ctx = env.createdContexts[0];
      // Step smoothly at 60fps from 0ms to 640ms so particle angles evolve realistically
      for (let t = 0; t <= 420; t += 20) {
        ctx.calls.length = 0;
        env.stepRaf(1000 + t);
      }
      const curvesAt420 = ctx.calls.filter(
        (c) => c === 'quadraticCurveTo',
      ).length;
      // Each curved streak emits 2 quadraticCurveTo calls -> expect >= 160 visible streaks (>= 320 curves)
      assert.ok(
        curvesAt420 >= 320,
        `Expected >= 160 visible curved streaks at 420ms, got ${curvesAt420 / 2}`,
      );

      for (let t = 440; t <= 640; t += 20) {
        ctx.calls.length = 0;
        env.stepRaf(1000 + t);
      }
      const curvesAt640 = ctx.calls.filter(
        (c) => c === 'quadraticCurveTo',
      ).length;
      assert.ok(
        curvesAt640 >= 300,
        `Expected >= 150 visible curved streaks still swirling at 640ms, got ${curvesAt640 / 2}`,
      );

      env.stepRaf(1000 + VORTEX_DURATION_MS + 40);
      assert.equal(env.body.children.length, 0);
    } finally {
      env.restore();
    }
  });

  it('mounts a fixed pointer-events-none HiDPI canvas, animates curved streaks, and auto-unmounts after duration', () => {
    const env = installMockDom({ dpr: 3, width: 1280, height: 800 });
    try {
      const cleanup = triggerEclipseVortex({
        direction: 'to-dark',
        originX: 1120,
        originY: 32,
        orbRadius: 12,
      });

      assert.equal(env.body.children.length, 1);
      const canvas = env.body.children[0];
      assert.equal(canvas.getAttribute(VORTEX_CANVAS_ATTR), 'to-dark');
      assert.equal(canvas.getAttribute('aria-hidden'), 'true');
      assert.equal(canvas.style.position, 'fixed');
      assert.equal(canvas.style.width, '100%');
      assert.equal(canvas.style.height, '100%');
      assert.equal(canvas.style.pointerEvents, 'none');
      assert.equal(canvas.style.zIndex, '9999');
      // DPR capped at 2 even when devicePixelRatio is 3
      assert.equal(canvas.width, 1280 * 2);
      assert.equal(canvas.height, 800 * 2);

      // Step through initial, mid-transition, and completion frames
      env.stepRaf(1000);
      env.stepRaf(1450);
      assert.ok(
        env.createdContexts[0].calls.includes('quadraticCurveTo'),
        'Expected curved spiral streaks to be drawn during mid-vortex',
      );
      assert.equal(env.body.children.length, 1);

      // Complete past VORTEX_DURATION_MS -> auto-unmounts cleanly
      env.stepRaf(1000 + VORTEX_DURATION_MS + 20);
      assert.equal(env.body.children.length, 0);
      assert.equal(env.rafQueue.size, 0);
      assert.equal(env.listeners.get('resize')?.size ?? 0, 0);

      // Cleanup function is safely idempotent
      cleanup();
      assert.equal(env.body.children.length, 0);
    } finally {
      env.restore();
    }
  });

  it('animates reverse sunrise vortex (to-light) with curved streaks and outward flare rays and unmounts cleanly', () => {
    const env = installMockDom({ dpr: 2, width: 1280, height: 800 });
    try {
      triggerEclipseVortex({
        direction: 'to-light',
        originX: 1120,
        originY: 32,
        orbRadius: 12,
      });

      assert.equal(env.body.children.length, 1);
      assert.equal(
        env.body.children[0].getAttribute(VORTEX_CANVAS_ATTR),
        'to-light',
      );

      // Step through early crescent, mid swirl, late golden ray burst, and completion
      env.stepRaf(2000);
      env.stepRaf(2450);
      env.stepRaf(3100);
      assert.ok(env.createdContexts[0].calls.includes('quadraticCurveTo'));
      assert.ok(env.createdContexts[0].calls.includes('stroke'));
      assert.equal(env.body.children.length, 1);

      env.stepRaf(2000 + VORTEX_DURATION_MS + 30);
      assert.equal(env.body.children.length, 0);
      assert.equal(env.rafQueue.size, 0);
    } finally {
      env.restore();
    }
  });

  it('prevents canvas leaks on rapid consecutive toggles (double/triple clicks)', () => {
    const env = installMockDom({ width: 1280, height: 800 });
    try {
      triggerEclipseVortex({
        direction: 'to-dark',
        originX: 900,
        originY: 30,
        orbRadius: 12,
      });
      assert.equal(env.body.children.length, 1);
      assert.equal(
        env.body.children[0].getAttribute(VORTEX_CANVAS_ATTR),
        'to-dark',
      );

      triggerEclipseVortex({
        direction: 'to-light',
        originX: 900,
        originY: 30,
        orbRadius: 12,
      });
      assert.equal(
        env.body.children.length,
        1,
        'Second click must replace the first canvas immediately',
      );
      assert.equal(
        env.body.children[0].getAttribute(VORTEX_CANVAS_ATTR),
        'to-light',
      );

      env.stepRaf(500);
      env.stepRaf(500 + VORTEX_DURATION_MS + 50);
      assert.equal(
        env.body.children.length,
        0,
        'Zero canvases should remain after settle',
      );
    } finally {
      env.restore();
    }
  });

  it('skips mounting any canvas when prefers-reduced-motion: reduce is active', () => {
    const env = installMockDom({ reducedMotion: true });
    try {
      assert.equal(isReducedMotionPreferred(), true);
      const cleanup = triggerEclipseVortex({
        direction: 'to-dark',
        originX: 500,
        originY: 40,
      });
      assert.equal(env.body.children.length, 0);
      assert.equal(env.rafQueue.size, 0);
      cleanup();
    } finally {
      env.restore();
    }
  });

  it('aligns canvas bitmap 1:1 to rendered canvas rect (no 100vh stretch) and tracks live anchorEl across mobile scroll', () => {
    // Simulate Android Chrome dynamic viewport mismatch:
    // window.innerHeight=680 while fixed canvas rendered rect is 390x840 with top offset 0
    let anchorTop = 492;
    const mockAnchor = {
      isConnected: true,
      getBoundingClientRect() {
        return { left: 305, top: anchorTop, width: 30, height: 30 };
      },
    } as unknown as Element;

    const env = installMockDom({
      dpr: 2.75,
      width: 390,
      height: 680,
      canvasRect: { left: 0, top: 0, width: 390, height: 840 },
    });
    try {
      triggerEclipseVortex({
        direction: 'to-dark',
        originX: 320,
        originY: 507,
        orbRadius: 15,
        anchorEl: mockAnchor,
      });

      const canvas = env.body.children[0];
      assert.equal(canvas.style.width, '100%');
      assert.equal(canvas.style.height, '100%');
      // Bitmap matches rendered canvas CSS rect (840), NOT stretched from innerHeight (680)
      assert.equal(canvas.width, 390 * 2);
      assert.equal(canvas.height, 840 * 2);

      // Verify all orb effects center strictly on anchor (320, 507) with zero off-center flash drift
      const ctx = env.createdContexts[0];
      env.stepRaf(1000);
      ctx.arcCenters.length = 0;
      env.stepRaf(1250);
      assert.ok(
        ctx.arcCenters.some(
          (a) =>
            Math.abs(a.x - 320) < 0.5 &&
            Math.abs(a.y - 507) < 0.5 &&
            Math.abs(a.r - 15 * 1.03) < 0.5,
        ),
        'Corona ring must center strictly on anchorEl (320, 507)',
      );
      assert.ok(
        ctx.calls.includes('clip'),
        'Eclipse orb effects must clip out inner dark lunar disc cleanly',
      );

      // Simulate scrolling the mobile drawer up by 40px mid-animation
      anchorTop = 452;
      ctx.arcCenters.length = 0;
      env.stepRaf(1400);
      assert.ok(
        ctx.arcCenters.some(
          (a) =>
            Math.abs(a.x - 320) < 0.5 &&
            Math.abs(a.y - 467) < 0.5 &&
            Math.abs(a.r - 15 * 1.03) < 0.5,
        ),
        'Corona ring must live-track anchorEl after mobile drawer scroll (320, 467)',
      );

      env.stepRaf(1000 + VORTEX_DURATION_MS + 40);
      assert.equal(env.body.children.length, 0);
    } finally {
      env.restore();
    }
  });

  it('handles missing 2D canvas context gracefully without leaking DOM nodes', () => {
    const env = installMockDom({ nullContext: true });
    try {
      triggerEclipseVortex({
        direction: 'to-light',
        originX: 300,
        originY: 40,
      });
      assert.equal(env.body.children.length, 0);
    } finally {
      env.restore();
    }
  });
});

describe('EclipseThemeToggle SSR markup, contract, CSS parity, and lazy chunking', () => {
  it('renders clean SSR markup for sm and md sizes with cnc-eclipse-toggle and 8 sculpted lunar craters', async () => {
    const { default: EclipseThemeToggle } = await import(
      '@/components/eclipse/EclipseThemeToggle'
    );
    const smHtml = renderToStaticMarkup(
      React.createElement(EclipseThemeToggle, {
        size: 'sm',
        ariaLabel: 'Toggle eclipse mode',
        title: 'Eclipse mode',
        className: 'custom-slot',
      }),
    );

    assert.match(
      smHtml,
      /class="cnc-eclipse-toggle cnc-eclipse-toggle--sm custom-slot"/,
    );
    assert.match(smHtml, /role="switch"/);
    assert.match(smHtml, /aria-checked="false"/);
    assert.match(smHtml, /aria-label="Toggle eclipse mode"/);
    assert.match(smHtml, /title="Eclipse mode"/);
    assert.match(smHtml, /data-eclipse-size="sm"/);
    // Uncontrolled SSR omits data-eclipse-mode so .dark CSS applies with 0 FOUC
    assert.equal(smHtml.includes('data-eclipse-mode='), false);
    assert.match(smHtml, /cnc-eclipse-track/);
    assert.match(smHtml, /cnc-eclipse-corona/);
    assert.match(smHtml, /cnc-eclipse-sun/);
    assert.match(smHtml, /cnc-eclipse-moon/);

    const mdDarkHtml = renderToStaticMarkup(
      React.createElement(EclipseThemeToggle, {
        size: 'md',
        value: 'dark',
      }),
    );
    assert.match(mdDarkHtml, /cnc-eclipse-toggle--md/);
    assert.match(mdDarkHtml, /data-eclipse-mode="dark"/);
    assert.match(mdDarkHtml, /aria-checked="true"/);

    // Confirm unique SVG gradient IDs across multiple instances on the same page
    const pairHtml = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(EclipseThemeToggle, { size: 'sm' }),
        React.createElement(EclipseThemeToggle, { size: 'md' }),
      ),
    );
    const clipMatches = Array.from(
      pairHtml.matchAll(/<clipPath id="([^"]+)"/g),
      (m) => m[1],
    );
    assert.equal(clipMatches.length, 2);
    assert.notEqual(clipMatches[0], clipMatches[1]);
  });

  it('resolves current dark polarity cleanly for controlled and uncontrolled inputs', async () => {
    const { resolveCurrentEclipseDark } = await import(
      '@/components/eclipse/EclipseThemeToggle'
    );
    assert.equal(resolveCurrentEclipseDark('dark', 'light'), true);
    assert.equal(resolveCurrentEclipseDark('light', 'dark'), false);
    assert.equal(resolveCurrentEclipseDark(undefined, 'dark'), true);
    assert.equal(resolveCurrentEclipseDark(undefined, 'light'), false);
    assert.equal(resolveCurrentEclipseDark(undefined, undefined), false);
  });

  it('keeps vortex engine strictly dynamically imported, honors reduced motion, and uses zero Unicode dashes', () => {
    const toggleSrc = fs.readFileSync(
      path.join(
        FRONTEND_ROOT,
        'src',
        'components',
        'eclipse',
        'EclipseThemeToggle.tsx',
      ),
      'utf8',
    );
    const engineSrc = fs.readFileSync(
      path.join(
        FRONTEND_ROOT,
        'src',
        'components',
        'eclipse',
        'eclipse-vortex-engine.ts',
      ),
      'utf8',
    );
    const cssSrc = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'styles', 'eclipse-theme-toggle.css'),
      'utf8',
    );
    const testSrc = fs.readFileSync(
      path.join(
        FRONTEND_ROOT,
        'src',
        'components',
        'eclipse',
        'eclipse-theme-toggle.test.tsx',
      ),
      'utf8',
    );

    // Must dynamically import vortex engine and never runtime-import it statically
    assert.match(toggleSrc, /import\('\.\/eclipse-vortex-engine'\)/);
    assert.equal(
      /^import\s+(?!type\b)[^;]*?eclipse-vortex-engine/m.test(toggleSrc),
      false,
      'EclipseThemeToggle must not statically runtime-import eclipse-vortex-engine',
    );

    // CSS must support .dark parity, hover gating for touch/post-click lock, and reduced motion
    assert.match(cssSrc, /\.dark\s+\.cnc-eclipse-toggle/);
    assert.match(
      cssSrc,
      /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)/,
    );
    assert.match(cssSrc, /data-eclipse-settled-click='1'/);
    assert.match(cssSrc, /prefers-reduced-motion:\s*reduce/);
    assert.match(cssSrc, /\.cnc-eclipse-toggle--sm/);
    assert.match(cssSrc, /\.cnc-eclipse-toggle--md/);
    assert.match(toggleSrc, /data-eclipse-settled-click/);
    assert.match(toggleSrc, /onPointerLeave/);
    assert.match(toggleSrc, /onBlur/);

    // Zero Unicode em-dashes (\u2014) or en-dashes (\u2013) in all owned files
    for (const [label, content] of [
      ['EclipseThemeToggle.tsx', toggleSrc],
      ['eclipse-vortex-engine.ts', engineSrc],
      ['eclipse-theme-toggle.css', cssSrc],
      ['eclipse-theme-toggle.test.tsx', testSrc],
    ] as const) {
      assert.equal(
        /[\u2013\u2014]/.test(content),
        false,
        `${label} must not contain Unicode en-dash or em-dash characters`,
      );
    }
  });
});
