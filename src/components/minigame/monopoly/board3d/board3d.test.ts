import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Vec3,
  createMat4,
  mat4ComposeTRS,
  transformDirMat4,
} from '@/lib/about/math3d';
import { createMonopolyGame } from '@/lib/minigame/monopoly';
import type { GameEvent } from '@/lib/minigame/monopoly/types';

import {
  Board3DSimulation,
  DIE_HALF_SIZE,
  faceTargetAngles,
} from './board3dSimulation';
import {
  type Board3DSyncSnapshot,
  BOARD_HALF_WORLD,
  buildHopTilePath3D,
  getTileBuildingSlots,
  pickBoardXZ,
  TILE_WORLD_RECTS,
} from './board3dTypes';
import { computeBoardAtlasSignature } from './webglBoardAtlas';
import {
  buildBoardPlinthMesh,
  buildBoardSurfaceQuad,
  buildCoinPrismMesh,
  buildGoldHardwareMesh,
  buildGrandHotelMesh,
  buildJailBarsMesh,
  buildMiniatureHouseMesh,
  buildUvDieMesh,
} from './webglBoardMeshes';
import { Board3DVfxController } from './webglBoardParticles';

function makeSnapshot(
  overrides?: Partial<Board3DSyncSnapshot>,
): Board3DSyncSnapshot {
  const gameState = createMonopolyGame({
    players: [
      { id: 'p1', displayName: 'An', playerType: 'user', tokenId: 'nonla' },
      { id: 'p2', displayName: 'Binh', playerType: 'bot', tokenId: 'dragon' },
    ],
  });
  return {
    gameState,
    activePlayerId: 'p1',
    localPlayerId: 'p1',
    selectedTileId: null,
    recentEvents: gameState.events,
    isRollingDice: false,
    diceOverride: null,
    diceRollNonce: 0,
    canRoll: true,
    reducedMotion: false,
    followCamera: true,
    isDark: false,
    ...overrides,
  };
}

describe('Monopoly WebGL2 3D Engine', () => {
  it('maps all 40 tiles within world bounds and ray-picks every tile + dice tray accurately', () => {
    assert.equal(TILE_WORLD_RECTS.length, 40);
    for (let i = 0; i < 40; i += 1) {
      const r = TILE_WORLD_RECTS[i];
      assert.ok(r.minX >= -BOARD_HALF_WORLD - 1e-4);
      assert.ok(r.maxX <= BOARD_HALF_WORLD + 1e-4);
      assert.ok(r.minZ >= -BOARD_HALF_WORLD - 1e-4);
      assert.ok(r.maxZ <= BOARD_HALF_WORLD + 1e-4);
      const picked = pickBoardXZ(r.centerX, r.centerZ);
      assert.deepEqual(picked, { kind: 'tile', tileId: i });
    }
    assert.deepEqual(pickBoardXZ(0, 0), { kind: 'dice_tray' });
    assert.equal(pickBoardXZ(BOARD_HALF_WORLD + 1, 0), null);
  });

  it('aligns all 6 3D dice face normals straight to +Y under mat4ComposeTRS for any resting yaw', () => {
    const faceLocalNormals: Record<number, Vec3> = {
      1: [0, 1, 0],
      6: [0, -1, 0],
      2: [0, 0, 1],
      5: [0, 0, -1],
      3: [1, 0, 0],
      4: [-1, 0, 0],
    };
    const m = createMat4();

    for (let face = 1; face <= 6; face += 1) {
      const { rx, rz } = faceTargetAngles(face);
      for (const yaw of [0, 0.45, -1.12, Math.PI * 0.75]) {
        mat4ComposeTRS(m, [0, 0, 0], [rx, yaw, rz], [1, 1, 1]);
        const worldNormal = transformDirMat4(m, faceLocalNormals[face]);
        assert.ok(
          worldNormal[1] > 0.9999,
          `face ${face} yaw ${yaw} produced y=${worldNormal[1]}`,
        );
      }
    }
  });

  it('builds corner-following hop paths that never cut chords across the board', () => {
    assert.deepEqual(buildHopTilePath3D(7, 13, false), [8, 9, 10, 11, 12, 13]);
    assert.deepEqual(buildHopTilePath3D(38, 2, false), [39, 0, 1, 2]);
    assert.deepEqual(buildHopTilePath3D(7, 4, false), [6, 5, 4]);
    assert.deepEqual(buildHopTilePath3D(30, 10, true), [10]);

    const longJump = buildHopTilePath3D(14, 36, false);
    assert.ok(
      longJump.includes(20),
      'long jump must round Free Parking corner',
    );
    assert.ok(longJump.includes(30), 'long jump must round Go To Jail corner');
    assert.equal(longJump[longJump.length - 1], 36);
  });

  it('simulates physical 3D dice rebounds, non-overlapping clack separation, and deterministic doubles landing', () => {
    const sim = new Board3DSimulation();
    const vfx = new Board3DVfxController(false);
    const snap = makeSnapshot();
    sim.syncState(snap);

    // Trigger a doubles roll [4, 4]
    const rollSnap: Board3DSyncSnapshot = {
      ...snap,
      diceOverride: [4, 4],
      diceRollNonce: 1,
      isRollingDice: true,
    };
    sim.syncState(rollSnap);
    assert.equal(sim.dice[0].settled, false);
    assert.equal(sim.dice[1].settled, false);

    // Step simulation 120 frames (~2.0s)
    for (let i = 0; i < 120; i += 1) {
      sim.step(1 / 60, rollSnap, vfx);
      vfx.step(1 / 60, false, false);
    }

    assert.equal(sim.dice[0].settled, true);
    assert.equal(sim.dice[1].settled, true);
    assert.equal(sim.dice[0].value, 4);
    assert.equal(sim.dice[1].value, 4);

    const sep = Math.hypot(
      sim.dice[1].x - sim.dice[0].x,
      sim.dice[1].z - sim.dice[0].z,
    );
    assert.ok(sep >= DIE_HALF_SIZE * 2.4, `dice overlapped: sep=${sep}`);
    assert.equal(vfx.activeCallout?.text, 'TUNG ĐÔI!');
  });

  it('emits 3D coin fountains, Bezier beams, jail bar slams, and building drop springs on events', () => {
    const vfx = new Board3DVfxController(false);
    const snap = makeSnapshot();
    // Initial sync records baseline without replaying historical events
    vfx.syncStateAndEvents(snap.gameState, snap.recentEvents, false);

    // Upgrade tile 1 to 2 houses and emit rent + passed_go + sent_to_jail events
    const nextState = {
      ...snap.gameState,
      properties: {
        ...snap.gameState.properties,
        1: {
          tileIndex: 1,
          ownerId: 'p1',
          houses: 2,
          hotel: false,
          mortgaged: false,
        },
      },
    };
    const nextSeq = snap.gameState.nextEventSeq + 1;
    const events: GameEvent[] = [
      ...snap.recentEvents,
      {
        seq: nextSeq,
        type: 'passed_go',
        actorId: 'p1',
        amount: 2_000,
        messageVi: 'Qua Bắt Đầu',
        messageEn: 'Passed GO',
        timestamp: new Date().toISOString(),
      },
      {
        seq: nextSeq + 1,
        type: 'rent_paid',
        actorId: 'p2',
        targetId: 'p1',
        tileIndex: 1,
        amount: 500,
        messageVi: 'Trả tiền thuê',
        messageEn: 'Paid rent',
        timestamp: new Date().toISOString(),
      },
      {
        seq: nextSeq + 2,
        type: 'sent_to_jail',
        actorId: 'p2',
        tileIndex: 10,
        messageVi: 'Vào tù',
        messageEn: 'Sent to jail',
        timestamp: new Date().toISOString(),
      },
    ];

    vfx.syncStateAndEvents(nextState, events, false);
    const active = vfx.step(0.05, false, false);
    assert.equal(active, true);
    assert.ok(vfx.activeParticleCount > 20, 'should spawn particles');
    assert.equal(vfx.jailBars.slamming, true);
    assert.ok(vfx.evaluateBuildingDrop('1:h0').yOffset > 0.5);
    assert.equal(getTileBuildingSlots(1, 2, false).length, 2);
  });

  it('builds valid Uint16 procedural 3D meshes and stable atlas dirty signatures', () => {
    const meshes = [
      buildBoardPlinthMesh(),
      buildGoldHardwareMesh(),
      buildBoardSurfaceQuad(),
      buildUvDieMesh(),
      buildMiniatureHouseMesh(),
      buildGrandHotelMesh(),
      buildJailBarsMesh(),
      buildCoinPrismMesh(),
    ];
    for (const m of meshes) {
      assert.ok(m.positions.length >= 9);
      assert.equal(m.positions.length, m.normals.length);
      assert.equal(m.positions.length, m.colors.length);
      assert.ok(m.indices.length >= 3);
      assert.ok(m.positions.length / 3 < 65_535);
    }

    const snap = makeSnapshot();
    const sig1 = computeBoardAtlasSignature(snap.gameState, false, 1, 2048);
    const sig2 = computeBoardAtlasSignature(snap.gameState, false, 1, 2048);
    const sigDark = computeBoardAtlasSignature(snap.gameState, true, 1, 2048);
    assert.equal(sig1, sig2);
    assert.notEqual(sig1, sigDark);
  });

  it('frames all 4 outer mahogany plinth corners cleanly inside the 1:1 viewport in default camera view', () => {
    const sim = new Board3DSimulation();
    sim.resize(800, 800);
    const plinthHalf = 5.56;
    const corners: readonly Vec3[] = [
      [-plinthHalf, 0, -plinthHalf],
      [plinthHalf, 0, -plinthHalf],
      [plinthHalf, 0, plinthHalf],
      [-plinthHalf, 0, plinthHalf],
    ];
    for (const c of corners) {
      const p = sim.projectToScreen(c);
      assert.equal(p.visible, true);
      assert.ok(
        p.x >= 16 && p.x <= 784,
        `corner [${c.join(',')}] clipped horizontally at x=${p.x.toFixed(1)}`,
      );
      assert.ok(
        p.y >= 48 && p.y <= 752,
        `corner [${c.join(',')}] clipped vertically at y=${p.y.toFixed(1)}`,
      );
    }
  });

  it('scales 3D dice tumble settle time across fast, normal (~1200ms), and relaxed speeds', () => {
    const measureSettleSec = (gameSpeed: 'fast' | 'normal' | 'relaxed') => {
      const sim = new Board3DSimulation();
      const vfx = new Board3DVfxController(false);
      const baseSnap = makeSnapshot({ gameSpeed });
      sim.syncState(baseSnap);

      const rollSnap: Board3DSyncSnapshot = {
        ...baseSnap,
        diceOverride: [2, 5],
        diceRollNonce: 1,
        isRollingDice: true,
        gameSpeed,
      };
      sim.syncState(rollSnap);

      const dt = 1 / 60;
      for (let f = 1; f <= 200; f += 1) {
        sim.step(dt, rollSnap, vfx);
        vfx.step(dt, false, false);
        if (sim.dice[0].settled && sim.dice[1].settled) {
          return f * dt;
        }
      }
      return 200 * dt;
    };

    const fastSec = measureSettleSec('fast');
    const normalSec = measureSettleSec('normal');
    const relaxedSec = measureSettleSec('relaxed');

    assert.ok(
      normalSec >= 1.15 && normalSec <= 1.55,
      `expected 3D normal settle ~1.20s, got ${normalSec.toFixed(2)}s`,
    );
    assert.ok(
      fastSec < normalSec,
      `expected fast (${fastSec.toFixed(2)}s) < normal (${normalSec.toFixed(2)}s)`,
    );
    assert.ok(
      relaxedSec > normalSec,
      `expected relaxed (${relaxedSec.toFixed(2)}s) > normal (${normalSec.toFixed(2)}s)`,
    );
  });

  it('drives 3D card spotlight beacon, Follow-Cam cue, positive/negative mood bursts, rent_waived & VN quick win', () => {
    const vfx = new Board3DVfxController(false);
    const snap = makeSnapshot();
    vfx.syncStateAndEvents(snap.gameState, snap.recentEvents, false, 'normal');

    // Stage 1: Controlled spotlight defers premature card_drawn FX during card_reveal
    const deferredVfx = new Board3DVfxController(false);
    const cardRevealState = {
      ...snap.gameState,
      phase: 'card_reveal' as const,
    };
    deferredVfx.syncStateAndEvents(
      cardRevealState,
      snap.recentEvents,
      false,
      'normal',
      true,
    );
    deferredVfx.syncStateAndEvents(
      cardRevealState,
      [
        ...snap.recentEvents,
        {
          seq: snap.gameState.nextEventSeq + 1,
          type: 'card_drawn',
          actorId: 'p1',
          tileIndex: 7,
          cardId: 'CH01',
          messageVi: 'Rút Cơ Hội',
          messageEn: 'Drew Chance',
          timestamp: new Date().toISOString(),
        },
      ],
      false,
      'normal',
      true,
    );
    assert.equal(deferredVfx.flyingCard.active, false);
    assert.equal(deferredVfx.activeParticleCount, 0);

    // Stage 2: Glow spotlight over Chance tile 7 + physical Chance deck
    vfx.syncCardSpotlight(
      { deck: 'chance', tileIndex: 7, stage: 'glow' },
      snap.gameState,
      false,
    );
    assert.ok(
      vfx.pendingCameraCue !== null,
      'spotlight glow should cue smooth Follow-Cam glide',
    );
    vfx.step(0.05, false, false);
    assert.ok(vfx.activeParticleCount > 15);
    assert.ok(vfx.rings.some((r) => r.active));

    // Stage 2: Reveal mood explosion (positive & negative)
    vfx.syncCardSpotlight(
      { deck: 'chance', tileIndex: 7, stage: 'reveal', sentiment: 'positive' },
      snap.gameState,
      false,
    );
    vfx.step(0.05, false, false);
    assert.ok(vfx.activeParticleCount > 35);

    vfx.syncCardSpotlight(
      {
        deck: 'community_chest',
        tileIndex: 17,
        stage: 'reveal',
        sentiment: 'negative',
      },
      snap.gameState,
      false,
    );
    vfx.step(0.05, false, false);
    assert.ok(vfx.rings.some((r) => r.active && r.r > 0.9));

    // Clear spotlight cleanly
    vfx.syncCardSpotlight(null, snap.gameState, false);
    assert.equal(vfx.activeSpotlight, null);

    // VN rules: rent_waived emerald shield callout + vietnam_quick_win fireworks
    const nextSeq = snap.gameState.nextEventSeq + 10;
    vfx.syncStateAndEvents(
      snap.gameState,
      [
        ...snap.recentEvents,
        {
          seq: nextSeq,
          type: 'rent_waived',
          actorId: 'p1',
          tileIndex: 3,
          messageVi: 'Miễn thuê',
          messageEn: 'Rent waived',
          timestamp: new Date().toISOString(),
        },
      ],
      false,
      'normal',
    );
    assert.equal(vfx.activeCallout?.variant, 'shield');
    assert.equal(vfx.activeCallout?.subText, 'CHỦ ĐANG Ở TÙ · MIỄN THUÊ!');
    assert.ok((vfx.activeCallout?.life ?? 0) >= 2.2);

    vfx.syncStateAndEvents(
      snap.gameState,
      [
        ...snap.recentEvents,
        {
          seq: nextSeq,
          type: 'rent_waived',
          actorId: 'p1',
          tileIndex: 3,
          messageVi: 'Miễn thuê',
          messageEn: 'Rent waived',
          timestamp: new Date().toISOString(),
        },
        {
          seq: nextSeq + 1,
          type: 'vietnam_quick_win',
          actorId: 'p1',
          messageVi: 'Thắng nhanh VN',
          messageEn: 'Vietnam quick win',
          timestamp: new Date().toISOString(),
        },
      ],
      false,
      'normal',
    );
    assert.equal(vfx.activeCallout?.text, 'THẮNG NHANH VN!');
  });
});
