import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import {
  finishProgram,
  startProgram,
  whenProgramsReady,
} from '@/lib/about/webgl2/gl-program';

import { createFrameBudget } from '@/components/about/scroll-activity';

function readSource(relPath: string): string {
  return fs
    .readFileSync(path.resolve(process.cwd(), relPath), 'utf8')
    .replace(/\r\n/g, '\n');
}

function createFakeGl(options: { parallel: boolean }) {
  const state = { linked: false, statusQueries: 0, deleted: 0 };
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    LINK_STATUS: 3,
    createShader: () => ({}),
    createProgram: () => ({}),
    shaderSource: () => undefined,
    compileShader: () => undefined,
    attachShader: () => undefined,
    linkProgram: () => undefined,
    deleteShader: () => undefined,
    deleteProgram: () => {
      state.deleted += 1;
    },
    getShaderParameter: () => {
      state.statusQueries += 1;
      return true;
    },
    getProgramParameter: (_program: unknown, name: number) => {
      if (name === 99) return state.linked;
      state.statusQueries += 1;
      return true;
    },
    getExtension: () =>
      options.parallel ? { COMPLETION_STATUS_KHR: 99 } : null,
  };
  return { gl: gl as unknown as WebGL2RenderingContext, state };
}

describe('/about stays smooth while scrolling', () => {
  const globals = globalThis as { window?: unknown };
  const originalWindow = globals.window;

  beforeEach(() => {
    globals.window = globalThis;
    mock.timers.enable({ apis: ['setTimeout'] });
  });
  afterEach(() => {
    mock.timers.reset();
    globals.window = originalWindow;
  });

  it('never asks the driver for a blocking status before shaders have linked', () => {
    const { gl, state } = createFakeGl({ parallel: true });
    const pending = startProgram(gl, 'vs', 'fs');
    assert.ok(pending);

    let ready = 0;
    whenProgramsReady([pending], () => {
      ready += 1;
    });
    mock.timers.tick(160);
    assert.equal(ready, 0);
    assert.equal(state.statusQueries, 0);

    state.linked = true;
    mock.timers.tick(16);
    assert.equal(ready, 1);
    assert.ok(finishProgram(pending));
    assert.equal(state.deleted, 0);
  });

  it('still starts without the parallel compile extension and frees cancelled programs', () => {
    const plain = createFakeGl({ parallel: false });
    const first = startProgram(plain.gl, 'vs', 'fs');
    assert.ok(first);
    let ready = 0;
    whenProgramsReady([first], () => {
      ready += 1;
    });
    mock.timers.tick(16);
    assert.equal(ready, 1);

    const { gl, state } = createFakeGl({ parallel: true });
    const second = startProgram(gl, 'vs', 'fs');
    assert.ok(second);
    const cancel = whenProgramsReady([second], () => {
      ready += 1;
    });
    cancel();
    state.linked = true;
    mock.timers.tick(160);
    assert.equal(ready, 1);
    assert.equal(state.deleted, 1);
  });

  it('keeps 3D scenes running during scroll only on devices that hold 60 fps', () => {
    const fast = createFrameBudget();
    assert.equal(fast.hasHeadroom(), false);
    for (let i = 0; i < 30; i += 1) fast.sample(16.7);
    assert.equal(fast.hasHeadroom(), true);

    for (let i = 0; i < 6; i += 1) fast.sample(33.4);
    assert.equal(fast.hasHeadroom(), false);

    const slow = createFrameBudget();
    for (let i = 0; i < 30; i += 1) slow.sample(36);
    assert.equal(slow.hasHeadroom(), false);
  });

  it('avoids the effects that froze the first scroll', () => {
    const dock = /\.about-glass-dock \{[^}]*\}/.exec(
      readSource('src/styles/about/base.css'),
    );
    assert.ok(dock);
    assert.equal(dock[0].includes('backdrop-filter:'), false);

    // Snow is off on /about, so its sprites must not be drawn there either.
    assert.match(
      readSource('src/components/WinterSnowfall.tsx'),
      /if \(!shouldRender\) return;\n\s+if \(spriteThemeDarkRef/,
    );

    // Reveals run as CSS transitions, not as script on every scroll event.
    const reveal = readSource('src/components/about/ScrollStage3D.tsx').split(
      'interface TiltCard3DProps',
    )[0];
    assert.equal(reveal.includes("'scroll'"), false);
  });
});
