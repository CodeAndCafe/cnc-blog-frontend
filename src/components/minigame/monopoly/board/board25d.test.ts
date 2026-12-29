import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createMonopolyGame } from '@/lib/minigame/monopoly';
import type { GameEvent } from '@/lib/minigame/monopoly/types';

import {
  createFxEngineState,
  emitFxForEvent,
  emitMonopolyBurst,
  emitVictoryFireworks,
  hasFxWork,
  stepAndDrawFxFrame,
} from './boardFxEngine';
import {
  type CameraMode,
  buildPerimeterPathTiles,
  getTokenBoardCoord,
  TILE_GRID_SLOTS,
} from './boardGeometry';
import {
  clampFaceValue,
  DICE_CUBE_SCALE_W_RATIO,
  DICE_MAX_ELEVATION,
  DICE_REST_Y_RATIO,
  DICE_SIZE_DIMENSIONS,
  targetAnglesForFace,
} from './dice3dRenderer';

function createNoopCtx(): CanvasRenderingContext2D {
  const noop = () => undefined;
  return {
    save: noop,
    restore: noop,
    setTransform: noop,
    clearRect: noop,
    beginPath: noop,
    arc: noop,
    ellipse: noop,
    stroke: noop,
    fill: noop,
    moveTo: noop,
    lineTo: noop,
    closePath: noop,
    translate: noop,
    rotate: noop,
    fillRect: noop,
    strokeRect: noop,
    rect: noop,
    clip: noop,
    globalAlpha: 1,
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;
}

describe('Monopoly 2.5D Studio Board, Perimeter Pathing & Unified VFX', () => {
  it('supports all three pinned CameraMode values cleanly', () => {
    const modes: CameraMode[] = ['3d', '2.5d', '2d'];
    assert.equal(modes.length, 3);
    assert.equal(TILE_GRID_SLOTS.length, 40);
  });

  it('always follows board corners around the perimeter even on long jumps', () => {
    // Long jump from Chance (7) to Phu Quoc (39): must hit corners 10, 20, 30
    const longPath = buildPerimeterPathTiles(7, 39, false);
    assert.ok(longPath.includes(10), 'must visit corner 10');
    assert.ok(longPath.includes(20), 'must visit corner 20');
    assert.ok(longPath.includes(30), 'must visit corner 30');
    assert.equal(longPath[longPath.length - 1], 39);

    // Wrap-around jump from Tile 22 to Tile 5: must hit corners 30 and 0
    const wrapPath = buildPerimeterPathTiles(22, 5, false);
    assert.ok(wrapPath.includes(30), 'must visit corner 30');
    assert.ok(wrapPath.includes(0), 'must visit corner 0 (GO)');
    assert.equal(wrapPath[wrapPath.length - 1], 5);

    // Backwards 3 spaces card (Tile 11 -> Tile 8): steps backwards through corner 10
    const backPath = buildPerimeterPathTiles(11, 8, false);
    assert.deepEqual(backPath, [10, 9, 8]);

    // Direct Go To Jail arc skips passing GO
    const jailPath = buildPerimeterPathTiles(30, 10, true);
    assert.deepEqual(jailPath, [10]);
  });

  it('separates Tile 10 Jail cell coordinates from Just Visiting walkway', () => {
    const inJail = getTokenBoardCoord(10, true, 0, 1);
    const visiting = getTokenBoardCoord(10, false, 0, 1);
    assert.ok(inJail.x > visiting.x, 'jail cell sits inside right of walkway');
    assert.ok(inJail.y < visiting.y, 'visiting lane wraps bottom/left');
  });

  it('triggers all 6 Canvas2D VFX categories and sleeps at 0% CPU once drained', () => {
    const state = createMonopolyGame({
      players: [
        { id: 'p1', displayName: 'An', playerType: 'user', tokenId: 'nonla' },
        { id: 'p2', displayName: 'Binh', playerType: 'bot', tokenId: 'dragon' },
      ],
    });
    const eng = createFxEngineState();
    eng.width = 600;
    eng.height = 600;
    assert.equal(hasFxWork(eng), false);

    const makeEv = (partial: Partial<GameEvent>): GameEvent => ({
      seq: 1,
      type: 'passed_go',
      messageVi: '',
      messageEn: '',
      timestamp: new Date().toISOString(),
      ...partial,
    });

    // 1. Gold coin fountain on passed_go & free_parking_won
    emitFxForEvent(eng, state, makeEv({ type: 'passed_go', amount: 2000 }));
    assert.ok(eng.coins.length >= 18);

    // 2. Curved Bezier coin stream on rent_paid
    emitFxForEvent(
      eng,
      state,
      makeEv({
        type: 'rent_paid',
        actorId: 'p1',
        targetId: 'p2',
        tileIndex: 3,
        amount: 600,
      }),
    );
    assert.ok(eng.bezierOrbs.length >= 9);

    // 3. Doubles shockwave + lightning sparks
    emitFxForEvent(eng, state, makeEv({ type: 'dice_rolled', dice: [5, 5] }));
    assert.ok(eng.rings.length >= 2);

    // 4. Construction dust & sparkles
    emitFxForEvent(eng, state, makeEv({ type: 'house_built', tileIndex: 1 }));
    assert.ok(eng.sparks.length > 0);

    // 5. Tile 10 slamming iron jail bars
    emitFxForEvent(eng, state, makeEv({ type: 'sent_to_jail', actorId: 'p1' }));
    assert.equal(eng.jailSlams.length, 1);

    // 6. Monopoly burst + victory fireworks
    emitMonopolyBurst(eng, 'brown');
    emitVictoryFireworks(eng);
    assert.equal(hasFxWork(eng), true);

    // Simulate 5 seconds at 20Hz -> every queue MUST drain cleanly to 0% idle
    const ctx = createNoopCtx();
    for (let f = 0; f < 100; f += 1) {
      stepAndDrawFxFrame(ctx, eng, 0.05);
    }
    assert.equal(hasFxWork(eng), false);
  });

  it('produces finite Euler target angles and keeps peak dice bounce unclipped inside canvas', () => {
    assert.equal(clampFaceValue(99), 6);
    assert.equal(clampFaceValue(-4), 1);
    for (let v = 1; v <= 6; v += 1) {
      const a0 = targetAnglesForFace(v, 0);
      const a1 = targetAnglesForFace(v, 1);
      assert.ok(Number.isFinite(a0.rx) && Number.isFinite(a0.ry));
      assert.ok(Number.isFinite(a1.rx) && Number.isFinite(a1.ry));
    }

    // Worst-case 3D cube diagonal corner at peak bounce must stay inside y > 0
    for (const size of ['sm', 'md', 'lg'] as const) {
      const dims = DICE_SIZE_DIMENSIONS[size];
      const cubeScale = dims.w * DICE_CUBE_SCALE_W_RATIO;
      const baseCy = dims.h * DICE_REST_Y_RATIO;
      const peakLift = DICE_MAX_ELEVATION * cubeScale * 0.84;
      const maxCornerYExtent = cubeScale * Math.sqrt(3) * (5.4 / (5.4 - 1.0));
      const minTopY = baseCy - peakLift - maxCornerYExtent;
      assert.ok(
        minTopY >= 2,
        `expected unclipped top margin for ${size}, got ${minTopY.toFixed(1)}px`,
      );
    }
  });
});
