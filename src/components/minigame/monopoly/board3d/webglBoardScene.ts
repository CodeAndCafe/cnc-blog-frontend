import {
  type Mat4,
  type Vec3,
  createMat4,
  mat4ComposeTRS,
} from '@/lib/about/math3d';
import { readThemeBgRgb } from '@/lib/about/webgl2/shaders-gpu';
import type { TokenId } from '@/lib/minigame/monopoly/types';

import { getSpotlightColors, getSpotlightDeckPos } from './board3dCardFx';
import { Board3DSimulation, DIE_HALF_SIZE } from './board3dSimulation';
import {
  type Board3DEngineCallbacks,
  type Board3DEngineHandle,
  type Board3DSyncSnapshot,
  type PickResult,
  CHANCE_DECK_POS,
  CHANCE_DECK_ROT_Y,
  CHEST_DECK_POS,
  CHEST_DECK_ROT_Y,
  getTileBuildingSlots,
  getTileWorldRect,
  hexToRgb01,
} from './board3dTypes';
import {
  bakeBoardAtlasCanvas,
  computeBoardAtlasSignature,
  getBoardAssetCache,
} from './webglBoardAtlas';
import {
  BUILDING_INSTANCE_STRIDE,
  createBoardGpuMeshBundle,
  createBoardUniformCache,
  createDeckTopCanvas,
  createDiceAtlasCanvas,
  createTokenFallbackCanvas,
  deleteBoardGpuMeshBundle,
  MAX_HOTELS,
  MAX_HOUSES,
  TOKEN_IDS,
  uploadCanvasTexture,
} from './webglBoardGpu';
import type { BoardMeshGpu } from './webglBoardMeshes';
import {
  Board3DVfxController,
  PARTICLE_INSTANCE_STRIDE,
} from './webglBoardParticles';
import {
  createBoardShaderPrograms,
  deleteBoardShaderPrograms,
} from './webglBoardShaders';
import { BOARD_MEDIA, getPlayerAccentColor } from '../board/boardGeometry';

export function createWebGL2BoardEngine(
  canvas: HTMLCanvasElement,
  initialDark: boolean,
  callbacks: Board3DEngineCallbacks,
): Board3DEngineHandle | null {
  const isLowPower =
    (typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4) ||
    (typeof window !== 'undefined' && window.innerWidth < 768);

  const gl = canvas.getContext('webgl2', {
    antialias: !isLowPower,
    alpha: true,
    depth: true,
    powerPreference: isLowPower ? 'default' : 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;

  const progs = createBoardShaderPrograms(gl);
  if (!progs) return null;

  const vfx = new Board3DVfxController(isLowPower);
  const meshes = createBoardGpuMeshBundle(gl, vfx.maxParticles);
  if (!meshes) {
    deleteBoardShaderPrograms(gl, progs);
    return null;
  }

  const {
    plinth: plinthMesh,
    gold: goldMesh,
    surface: surfaceMesh,
    die: dieMesh,
    pedestal: pedestalMesh,
    cardStack: cardStackMesh,
    cardFace: cardFaceMesh,
    jailBars: jailBarsMesh,
    effectQuad: effectQuadMesh,
    billboard: billboardMesh,
    houseInst,
    hotelInst,
    particleInst,
  } = meshes;

  const uniforms = createBoardUniformCache(gl, progs);
  const uSolid = uniforms.solid;
  const uTex = uniforms.tex;
  const uBuild = uniforms.build;
  const uToken = uniforms.token;
  const uPart = uniforms.part;
  const uFx = uniforms.fx;

  // Textures & offscreen baker canvas
  const assets = getBoardAssetCache();
  const atlasCanvas = document.createElement('canvas');
  const atlasResolution = isLowPower ? 1024 : 2048;
  let boardTex: WebGLTexture | null = null;
  let lastAtlasSig = '';

  const diceCanvas = createDiceAtlasCanvas();
  const diceTex = diceCanvas
    ? uploadCanvasTexture(gl, null, diceCanvas, { mipmap: true })
    : null;

  let chanceDeckTex: WebGLTexture | null = null;
  let chestDeckTex: WebGLTexture | null = null;
  const tokenTexMap = new Map<TokenId, WebGLTexture>();
  const tokenTexImgUploaded = new Set<TokenId>();

  const refreshDeckAndTokenTextures = () => {
    const chanceC = createDeckTopCanvas(
      'chance',
      assets.get(BOARD_MEDIA.deckChance),
    );
    if (chanceC) {
      chanceDeckTex = uploadCanvasTexture(gl, chanceDeckTex, chanceC, {
        mipmap: true,
      });
    }
    const chestC = createDeckTopCanvas(
      'community_chest',
      assets.get(BOARD_MEDIA.deckChest),
    );
    if (chestC) {
      chestDeckTex = uploadCanvasTexture(gl, chestDeckTex, chestC, {
        mipmap: true,
      });
    }

    for (const tid of TOKEN_IDS) {
      if (tokenTexImgUploaded.has(tid)) continue;
      const img = assets.get(BOARD_MEDIA.tokens[tid]);
      if (img) {
        const uploaded = uploadCanvasTexture(
          gl,
          tokenTexMap.get(tid) ?? null,
          img,
          { mipmap: true },
        );
        if (uploaded) {
          tokenTexMap.set(tid, uploaded);
          tokenTexImgUploaded.add(tid);
        }
      } else if (!tokenTexMap.has(tid)) {
        const fb = createTokenFallbackCanvas(tid);
        if (fb) {
          const uploaded = uploadCanvasTexture(gl, null, fb, { mipmap: false });
          if (uploaded) tokenTexMap.set(tid, uploaded);
        }
      }
    }
  };

  refreshDeckAndTokenTextures();

  // Engine state
  const sim = new Board3DSimulation();
  const identityMat: Mat4 = createMat4();
  const modelMat: Mat4 = createMat4();
  const houseInstData = new Float32Array(MAX_HOUSES * BUILDING_INSTANCE_STRIDE);
  const hotelInstData = new Float32Array(MAX_HOTELS * BUILDING_INSTANCE_STRIDE);

  let isDark = initialDark;
  let themeBg: [number, number, number] = readThemeBgRgb(initialDark);
  let snapshot: Board3DSyncSnapshot | null = null;
  let hoveredPick: PickResult = null;
  let lastFrameMs = 0;
  let dirty = true;
  let disposed = false;

  const unsubscribeAssets = assets.subscribe(() => {
    if (disposed) return;
    refreshDeckAndTokenTextures();
    dirty = true;
  });

  const ensureBoardAtlas = (snap: Board3DSyncSnapshot) => {
    const sig = computeBoardAtlasSignature(
      snap.gameState,
      isDark,
      assets.version,
      atlasResolution,
    );
    if (sig === lastAtlasSig && boardTex) return;
    lastAtlasSig = sig;
    bakeBoardAtlasCanvas(atlasCanvas, snap.gameState, assets, atlasResolution);
    boardTex = uploadCanvasTexture(gl, boardTex, atlasCanvas, { mipmap: true });
  };

  const drawSolidMesh = (
    mesh: BoardMeshGpu,
    model: Mat4,
    tint: Vec3,
    rim: Vec3,
    metalness: number,
    gloss: number,
    opacity = 1,
  ) => {
    gl.uniformMatrix4fv(uSolid.model, false, model);
    gl.uniform3fv(uSolid.tint, tint);
    gl.uniform3fv(uSolid.rimColor, rim);
    gl.uniform1f(uSolid.metalness, metalness);
    gl.uniform1f(uSolid.gloss, gloss);
    gl.uniform1f(uSolid.opacity, opacity);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  };

  const drawEffectQuad = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sz: number,
    color: Vec3,
    opacity: number,
    mode: number,
  ) => {
    mat4ComposeTRS(modelMat, [x, y, z], [0, 0, 0], [sx, 1, sz]);
    gl.uniformMatrix4fv(uFx.model, false, modelMat);
    gl.uniform3fv(uFx.color, color);
    gl.uniform1f(uFx.opacity, opacity);
    gl.uniform1f(uFx.mode, mode);
    gl.drawElements(
      gl.TRIANGLES,
      effectQuadMesh.indexCount,
      gl.UNSIGNED_SHORT,
      0,
    );
  };

  const renderFrame = (snap: Board3DSyncSnapshot) => {
    ensureBoardAtlas(snap);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    const darkFlag = isDark ? 1 : 0;

    // 1. Opaque sculpted solid hardware (Mahogany Plinth + Gold Frame + Card Stack Sides + Pedestals + Jail Bars)
    gl.useProgram(progs.solid);
    gl.uniformMatrix4fv(uSolid.viewProj, false, sim.viewProjMat);
    gl.uniform3fv(uSolid.camPos, sim.camPos);
    gl.uniform3fv(uSolid.bgColor, themeBg);
    gl.uniform1f(uSolid.isDark, darkFlag);

    drawSolidMesh(
      plinthMesh,
      identityMat,
      [1, 1, 1],
      [0.55, 0.34, 0.16],
      0.18,
      0.38,
    );
    drawSolidMesh(
      goldMesh,
      identityMat,
      [1, 1, 1],
      [1.0, 0.9, 0.52],
      0.88,
      0.85,
    );

    // 3D stacked Co Hoi & Khi Van deck blocks
    mat4ComposeTRS(
      modelMat,
      CHANCE_DECK_POS,
      [0, CHANCE_DECK_ROT_Y, 0],
      [1, 1, 1],
    );
    drawSolidMesh(
      cardStackMesh,
      modelMat,
      [1, 1, 1],
      [0.95, 0.78, 0.42],
      0.2,
      0.35,
    );

    mat4ComposeTRS(
      modelMat,
      CHEST_DECK_POS,
      [0, CHEST_DECK_ROT_Y, 0],
      [1, 1, 1],
    );
    drawSolidMesh(
      cardStackMesh,
      modelMat,
      [1, 1, 1],
      [0.65, 0.85, 0.98],
      0.2,
      0.35,
    );

    // Sculpted brass figurine pedestals
    snap.gameState.players.forEach((player, idx) => {
      if (player.bankrupt) return;
      const tok = sim.tokens.get(player.id);
      if (!tok) return;
      const rgb = hexToRgb01(getPlayerAccentColor(player, idx));
      mat4ComposeTRS(
        modelMat,
        [tok.x, tok.y + 0.005, tok.z],
        [0, 0, 0],
        [tok.scaleXZ, tok.scaleY, tok.scaleXZ],
      );
      drawSolidMesh(pedestalMesh, modelMat, rgb, [1.0, 0.9, 0.5], 0.72, 0.78);
    });

    // 3D Slamming Iron Jail Bars on Tile 10 inner cell
    if (vfx.jailBars.visibility > 0.02) {
      const jailRect = getTileWorldRect(10);
      mat4ComposeTRS(
        modelMat,
        [
          jailRect.centerX + 0.22,
          vfx.jailBars.dropY + 0.005,
          jailRect.centerZ - 0.22,
        ],
        [0, 0, 0],
        [1, vfx.jailBars.visibility, 1],
      );
      drawSolidMesh(
        jailBarsMesh,
        modelMat,
        [1, 1, 1],
        [0.72, 0.76, 0.82],
        0.82,
        0.72,
      );
    }

    // 2. Opaque textured meshes (2048px Board Tabletop + Deck Tops + 3D Tumbling Dice)
    gl.useProgram(progs.textured);
    gl.uniformMatrix4fv(uTex.viewProj, false, sim.viewProjMat);
    gl.uniform3fv(uTex.camPos, sim.camPos);
    gl.uniform1f(uTex.isDark, darkFlag);
    gl.uniform1i(uTex.tex, 0);
    gl.activeTexture(gl.TEXTURE0);

    if (boardTex) {
      gl.bindTexture(gl.TEXTURE_2D, boardTex);
      gl.uniformMatrix4fv(uTex.model, false, identityMat);
      gl.uniform1f(uTex.gloss, 0.24);
      gl.uniform1f(uTex.ambientBoost, 1.0);
      gl.uniform1f(uTex.opacity, 1.0);
      gl.bindVertexArray(surfaceMesh.vao);
      gl.drawElements(
        gl.TRIANGLES,
        surfaceMesh.indexCount,
        gl.UNSIGNED_SHORT,
        0,
      );
    }

    // Card deck top face textures (lifted with luminous highlight during spotlight)
    const spotDeck = snap.cardSpotlight?.deck ?? null;
    const deckLift = snap.reducedMotion
      ? 0.04
      : 0.055 + 0.024 * Math.sin(sim.elapsed * 6.0);
    const drawDeckTopFace = (
      tex: WebGLTexture | null,
      pos: Vec3,
      rotY: number,
      glow: boolean,
    ) => {
      if (!tex) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      mat4ComposeTRS(
        modelMat,
        [pos[0], pos[1] + 0.194 + (glow ? deckLift : 0), pos[2]],
        [0, rotY, 0],
        glow ? [1.06, 1.06, 1.06] : [1, 1, 1],
      );
      gl.uniformMatrix4fv(uTex.model, false, modelMat);
      gl.uniform1f(uTex.gloss, glow ? 0.58 : 0.35);
      gl.uniform1f(uTex.ambientBoost, glow ? 1.18 : 0.85);
      gl.uniform1f(uTex.opacity, 1.0);
      gl.bindVertexArray(cardFaceMesh.vao);
      gl.drawElements(
        gl.TRIANGLES,
        cardFaceMesh.indexCount,
        gl.UNSIGNED_SHORT,
        0,
      );
    };
    drawDeckTopFace(
      chanceDeckTex,
      CHANCE_DECK_POS,
      CHANCE_DECK_ROT_Y,
      spotDeck === 'chance',
    );
    drawDeckTopFace(
      chestDeckTex,
      CHEST_DECK_POS,
      CHEST_DECK_ROT_Y,
      spotDeck === 'community_chest',
    );

    // Dual 3D Physical Tumbling Dice
    if (diceTex) {
      gl.bindTexture(gl.TEXTURE_2D, diceTex);
      gl.uniform1f(uTex.gloss, 0.72);
      gl.uniform1f(uTex.ambientBoost, 0.65);
      gl.uniform1f(uTex.opacity, 1.0);
      gl.bindVertexArray(dieMesh.vao);
      for (let i = 0; i < 2; i += 1) {
        const d = sim.dice[i];
        mat4ComposeTRS(
          modelMat,
          [d.x, d.y, d.z],
          [d.rx, d.ry, d.rz],
          [1, 1, 1],
        );
        gl.uniformMatrix4fv(uTex.model, false, modelMat);
        gl.drawElements(gl.TRIANGLES, dieMesh.indexCount, gl.UNSIGNED_SHORT, 0);
      }
    }

    // 3. GPU-Instanced 3D Miniature Houses & Grand Palace Hotels (1 instanced draw call each!)
    let houseCount = 0;
    let hotelCount = 0;
    for (let tileIdx = 0; tileIdx < 40; tileIdx += 1) {
      const prop = snap.gameState.properties[tileIdx];
      if (!prop || (!prop.hotel && prop.houses <= 0)) continue;

      if (prop.hotel && hotelCount < MAX_HOTELS) {
        const slots = getTileBuildingSlots(tileIdx, 1, true);
        if (slots[0]) {
          const drop = vfx.evaluateBuildingDrop(`${tileIdx}:hotel`);
          const base = hotelCount * BUILDING_INSTANCE_STRIDE;
          hotelInstData[base] = slots[0].x;
          hotelInstData[base + 1] = 0.006 + drop.yOffset;
          hotelInstData[base + 2] = slots[0].z;
          hotelInstData[base + 3] = slots[0].yaw;
          hotelInstData[base + 4] = drop.scaleXZ;
          hotelInstData[base + 5] = drop.scaleY;
          hotelInstData[base + 6] = drop.glow;
          hotelInstData[base + 7] = 1;
          hotelInstData[base + 8] = 1;
          hotelInstData[base + 9] = 1;
          hotelCount += 1;
        }
      } else if (prop.houses > 0) {
        const slots = getTileBuildingSlots(tileIdx, prop.houses, false);
        for (let h = 0; h < slots.length && houseCount < MAX_HOUSES; h += 1) {
          const drop = vfx.evaluateBuildingDrop(`${tileIdx}:h${h}`);
          const base = houseCount * BUILDING_INSTANCE_STRIDE;
          houseInstData[base] = slots[h].x;
          houseInstData[base + 1] = 0.006 + drop.yOffset;
          houseInstData[base + 2] = slots[h].z;
          houseInstData[base + 3] = slots[h].yaw;
          houseInstData[base + 4] = drop.scaleXZ;
          houseInstData[base + 5] = drop.scaleY;
          houseInstData[base + 6] = drop.glow;
          houseInstData[base + 7] = 1;
          houseInstData[base + 8] = 1;
          houseInstData[base + 9] = 1;
          houseCount += 1;
        }
      }
    }

    if (houseCount > 0 || hotelCount > 0) {
      gl.useProgram(progs.building);
      gl.uniformMatrix4fv(uBuild.viewProj, false, sim.viewProjMat);
      gl.uniform3fv(uBuild.camPos, sim.camPos);
      gl.uniform1f(uBuild.isDark, darkFlag);

      if (houseCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, houseInst.instBuf);
        gl.bufferSubData(
          gl.ARRAY_BUFFER,
          0,
          houseInstData.subarray(0, houseCount * BUILDING_INSTANCE_STRIDE),
        );
        gl.bindVertexArray(houseInst.vao);
        gl.drawElementsInstanced(
          gl.TRIANGLES,
          houseInst.indexCount,
          gl.UNSIGNED_SHORT,
          0,
          houseCount,
        );
      }
      if (hotelCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, hotelInst.instBuf);
        gl.bufferSubData(
          gl.ARRAY_BUFFER,
          0,
          hotelInstData.subarray(0, hotelCount * BUILDING_INSTANCE_STRIDE),
        );
        gl.bindVertexArray(hotelInst.vao);
        gl.drawElementsInstanced(
          gl.TRIANGLES,
          hotelInst.indexCount,
          gl.UNSIGNED_SHORT,
          0,
          hotelCount,
        );
      }
    }

    // 4. Translucent Ground Effects (Contact Shadows, Active Aura, Tile Spotlights, Shockwaves)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    gl.useProgram(progs.effectQuad);
    gl.uniformMatrix4fv(uFx.viewProj, false, sim.viewProjMat);
    gl.uniform1f(uFx.time, sim.elapsed);
    gl.bindVertexArray(effectQuadMesh.vao);

    // Grounded soft studio shadow anchoring the sculpted mahogany plinth
    drawEffectQuad(
      0.16,
      -0.555,
      0.22,
      14.4,
      14.4,
      [0.02, 0.015, 0.01],
      isDark ? 0.62 : 0.34,
      0,
    );

    // Dice ground shadows responding to bounce elevation
    for (let i = 0; i < 2; i += 1) {
      const d = sim.dice[i];
      const lift = Math.max(0, d.y - DIE_HALF_SIZE);
      const sz = 0.85 * Math.max(0.55, 1 - lift * 0.22);
      const op = Math.max(0.14, 0.44 - lift * 0.14);
      drawEffectQuad(
        d.x + 0.06,
        0.012,
        d.z + 0.06,
        sz,
        sz,
        [0.02, 0.03, 0.02],
        op,
        0,
      );
    }

    // Active dice tray golden pulse when user can roll
    if (snap.canRoll && !snap.isRollingDice) {
      const pulse = 0.55 + 0.25 * Math.sin(sim.elapsed * 3.8);
      drawEffectQuad(0, 0.015, 0, 3.18, 3.18, [0.98, 0.84, 0.34], pulse, 3);
    }

    // Hovered, selected, or pending-buy tile golden spotlight borders
    const drawTileBorder = (
      tileIdx: number,
      y: number,
      color: Vec3,
      op: number,
      scale = 0.99,
    ) => {
      const r = getTileWorldRect(tileIdx);
      drawEffectQuad(
        r.centerX,
        y,
        r.centerZ,
        r.width * scale,
        r.depth * scale,
        color,
        op,
        2,
      );
    };
    if (snap.selectedTileId !== null) {
      drawTileBorder(snap.selectedTileId, 0.016, [0.98, 0.84, 0.34], 0.92);
    }
    if (
      snap.gameState.pendingBuyTileIndex !== null &&
      snap.gameState.pendingBuyTileIndex !== snap.selectedTileId
    ) {
      drawTileBorder(
        snap.gameState.pendingBuyTileIndex,
        0.016,
        [0.16, 0.88, 0.56],
        0.88,
      );
    }
    if (
      hoveredPick?.kind === 'tile' &&
      hoveredPick.tileId !== snap.selectedTileId
    ) {
      drawTileBorder(hoveredPick.tileId, 0.017, [1.0, 0.92, 0.58], 0.78);
    }

    // Co Hoi / Khi Van Card Spotlight Beacon over landed tile + pulsing 3D deck halo
    if (snap.cardSpotlight) {
      const spot = snap.cardSpotlight;
      const r = getTileWorldRect(spot.tileIndex);
      const deckPos = getSpotlightDeckPos(spot.deck);
      const { tileRgb, deckRgb } = getSpotlightColors(spot);
      const pulse = snap.reducedMotion
        ? 0.9
        : 0.72 + 0.28 * Math.sin(sim.elapsed * 5.8);
      const ringSize = Math.max(r.width, r.depth) * 1.48;
      drawTileBorder(spot.tileIndex, 0.019, tileRgb, 0.96 * pulse, 1.04);
      drawEffectQuad(
        r.centerX,
        0.021,
        r.centerZ,
        ringSize,
        ringSize,
        tileRgb,
        0.92 * pulse,
        3,
      );
      drawEffectQuad(
        deckPos[0],
        0.022,
        deckPos[2],
        2.28,
        2.28,
        deckRgb,
        0.95 * pulse,
        3,
      );
    }

    // Token contact shadows + active player spinning golden aura ring
    snap.gameState.players.forEach((player) => {
      if (player.bankrupt) return;
      const tok = sim.tokens.get(player.id);
      if (!tok) return;
      const shadowScale = Math.max(0.5, 0.62 - tok.y * 0.25);
      const shadowOp = Math.max(0.14, 0.42 - tok.y * 0.28);
      drawEffectQuad(
        tok.x,
        0.013,
        tok.z,
        shadowScale,
        shadowScale,
        [0.03, 0.02, 0.01],
        shadowOp,
        0,
      );

      if (player.id === snap.activePlayerId) {
        drawEffectQuad(
          tok.x,
          0.018,
          tok.z,
          0.86,
          0.86,
          [0.98, 0.83, 0.3],
          0.92,
          3,
        );
      }
    });

    // Expanding ground shockwave rings
    for (let i = 0; i < vfx.rings.length; i += 1) {
      const ring = vfx.rings[i];
      if (!ring.active) continue;
      const prog = Math.min(1, ring.age / ring.life);
      const ease = 1 - Math.pow(1 - prog, 2.5);
      const diameter = (0.3 + ease * ring.maxRadius) * 2;
      const alpha = (1 - prog) * 0.88;
      drawEffectQuad(
        ring.x,
        0.02 + i * 0.0005,
        ring.z,
        diameter,
        diameter,
        [ring.r, ring.g, ring.b],
        alpha,
        1,
      );
    }

    // 5. Flying drawn card arc
    if (vfx.flyingCard.active && vfx.flyingCard.opacity > 0.02) {
      const deckTex =
        vfx.flyingCard.deck === 'chance' ? chanceDeckTex : chestDeckTex;
      if (deckTex) {
        gl.depthMask(true);
        gl.useProgram(progs.textured);
        gl.uniformMatrix4fv(uTex.viewProj, false, sim.viewProjMat);
        gl.uniform3fv(uTex.camPos, sim.camPos);
        gl.uniform1f(uTex.isDark, darkFlag);
        gl.uniform1f(uTex.gloss, 0.45);
        gl.uniform1f(uTex.ambientBoost, 0.95);
        gl.uniform1f(uTex.opacity, vfx.flyingCard.opacity);
        gl.bindTexture(gl.TEXTURE_2D, deckTex);
        mat4ComposeTRS(
          modelMat,
          [vfx.flyingCard.x, vfx.flyingCard.y, vfx.flyingCard.z],
          [vfx.flyingCard.rotX, vfx.flyingCard.rotY, vfx.flyingCard.rotZ],
          [1.06, 1.06, 1.06],
        );
        gl.uniformMatrix4fv(uTex.model, false, modelMat);
        gl.bindVertexArray(cardFaceMesh.vao);
        gl.drawElements(
          gl.TRIANGLES,
          cardFaceMesh.indexCount,
          gl.UNSIGNED_SHORT,
          0,
        );
        gl.depthMask(false);
      }
    }

    // 6. Upright Camera-Facing Player Token Figurines (depth-sorted back-to-front)
    const tokenOrder: Array<{
      playerIdx: number;
      distSq: number;
    }> = [];
    snap.gameState.players.forEach((p, idx) => {
      if (p.bankrupt) return;
      const tok = sim.tokens.get(p.id);
      if (!tok) return;
      const dx = sim.camPos[0] - tok.x;
      const dy = sim.camPos[1] - (tok.y + 0.4);
      const dz = sim.camPos[2] - tok.z;
      tokenOrder.push({ playerIdx: idx, distSq: dx * dx + dy * dy + dz * dz });
    });
    tokenOrder.sort((a, b) => b.distSq - a.distSq);

    if (tokenOrder.length > 0) {
      gl.useProgram(progs.tokenBillboard);
      gl.uniformMatrix4fv(uToken.viewProj, false, sim.viewProjMat);
      gl.uniform3fv(uToken.camRight, sim.camRight);
      gl.uniform3fv(uToken.camUp, sim.camUp);
      gl.uniform1f(uToken.time, sim.elapsed);
      gl.uniform1i(uToken.tex, 0);
      gl.bindVertexArray(billboardMesh.vao);

      for (const item of tokenOrder) {
        const player = snap.gameState.players[item.playerIdx];
        const tok = sim.tokens.get(player.id);
        if (!tok) continue;
        const tex = tokenTexMap.get(player.tokenId);
        if (!tex) continue;

        const isActive = player.id === snap.activePlayerId;
        const idleBob =
          isActive && !snap.reducedMotion && tok.queue.length === 0
            ? Math.sin(sim.elapsed * 3.2) * 0.045
            : 0;
        const accentRgb = hexToRgb01(
          getPlayerAccentColor(player, item.playerIdx),
        );
        const sz = isActive ? 0.68 : 0.58;

        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform3f(uToken.worldBase, tok.x, tok.y + 0.115 + idleBob, tok.z);
        gl.uniform2f(uToken.size, sz * tok.scaleXZ, sz * tok.scaleY);
        gl.uniform3fv(uToken.accent, accentRgb);
        gl.uniform1f(uToken.activeGlow, isActive ? 1.0 : 0.0);
        gl.drawElements(
          gl.TRIANGLES,
          billboardMesh.indexCount,
          gl.UNSIGNED_SHORT,
          0,
        );
      }
    }

    // 7. Single-Draw-Call GPU-Instanced Particle System (Coins, Bezier Beams, Sparks, Confetti)
    if (vfx.activeParticleCount > 0) {
      gl.useProgram(progs.particle);
      gl.uniformMatrix4fv(uPart.viewProj, false, sim.viewProjMat);
      gl.uniform3fv(uPart.camPos, sim.camPos);

      gl.bindBuffer(gl.ARRAY_BUFFER, particleInst.instBuf);
      gl.bufferSubData(
        gl.ARRAY_BUFFER,
        0,
        vfx.instanceData.subarray(
          0,
          vfx.activeParticleCount * PARTICLE_INSTANCE_STRIDE,
        ),
      );
      gl.bindVertexArray(particleInst.vao);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        particleInst.indexCount,
        gl.UNSIGNED_SHORT,
        0,
        vfx.activeParticleCount,
      );
    }

    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };

  return {
    backend: 'webgl2',

    resize(width, height, dpr) {
      const nextW = Math.max(1, Math.round(width * dpr));
      const nextH = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      sim.resize(width, height);
      dirty = true;
    },

    syncState(nextSnap) {
      snapshot = nextSnap;
      if (isDark !== nextSnap.isDark) {
        isDark = nextSnap.isDark;
        themeBg = readThemeBgRgb(isDark);
      }
      sim.syncState(nextSnap);
      vfx.syncStateAndEvents(
        nextSnap.gameState,
        nextSnap.recentEvents,
        nextSnap.reducedMotion,
        nextSnap.gameSpeed,
        nextSnap.cardSpotlight !== undefined,
      );
      vfx.syncCardSpotlight(
        nextSnap.cardSpotlight,
        nextSnap.gameState,
        nextSnap.reducedMotion,
      );
      dirty = true;
    },

    stepAndRender(nowMs, isIdleFrame) {
      if (disposed || !snapshot) return false;

      const dt =
        lastFrameMs > 0
          ? Math.min(0.05, Math.max(0.004, (nowMs - lastFrameMs) / 1000))
          : 0.016;
      lastFrameMs = nowMs;

      const simActive = sim.step(dt, snapshot, vfx);
      const vfxActive = vfx.step(
        dt,
        snapshot.gameState.phase === 'game_over',
        snapshot.reducedMotion,
      );
      const spotlightActive = Boolean(
        snapshot.cardSpotlight && !snapshot.reducedMotion,
      );
      const activelyMoving = simActive || vfxActive || spotlightActive;

      // Update projected 3D event callout via zero-setState callback
      if (callbacks.onCalloutChange) {
        const call = vfx.activeCallout;
        if (call) {
          const prog = call.age / call.life;
          const proj = sim.projectToScreen([
            call.worldPos[0],
            call.worldPos[1] + prog * 0.95,
            call.worldPos[2],
          ]);
          const op =
            prog < 0.14 ? prog / 0.14 : prog > 0.72 ? (1 - prog) / 0.28 : 1;
          callbacks.onCalloutChange({
            visible: proj.visible && op > 0.02,
            text: call.text,
            subText: call.subText,
            variant: call.variant,
            screenX: proj.x,
            screenY: proj.y,
            opacity: op,
          });
        } else {
          callbacks.onCalloutChange({
            visible: false,
            text: '',
            subText: '',
            variant: 'gold',
            screenX: 0,
            screenY: 0,
            opacity: 0,
          });
        }
      }

      if (activelyMoving || dirty || !isIdleFrame) {
        renderFrame(snapshot);
        dirty = false;
      }

      return activelyMoving;
    },

    orbitBy(deltaYaw, deltaPitch) {
      sim.orbitBy(deltaYaw, deltaPitch);
      callbacks.onManualOrbitStart?.();
      dirty = true;
    },

    zoomBy(deltaDistance) {
      sim.zoomBy(deltaDistance);
      dirty = true;
    },

    rotateQuarterTurn() {
      sim.rotateQuarterTurn();
      dirty = true;
    },

    resetView() {
      sim.resetView();
      dirty = true;
    },

    setTheme(nextDark) {
      isDark = nextDark;
      themeBg = readThemeBgRgb(nextDark);
      dirty = true;
    },

    pickAt(localX, localY) {
      return sim.pickAt(localX, localY);
    },

    setHoveredPick(pick, screenX, screenY) {
      const changed =
        pick?.kind !== hoveredPick?.kind ||
        (pick?.kind === 'tile' &&
          hoveredPick?.kind === 'tile' &&
          pick.tileId !== hoveredPick.tileId);
      hoveredPick = pick;
      if (changed) dirty = true;

      if (callbacks.onHoverChange) {
        callbacks.onHoverChange({
          visible: Boolean(pick),
          tileId: pick?.kind === 'tile' ? pick.tileId : null,
          isDiceTray: pick?.kind === 'dice_tray',
          screenX,
          screenY,
        });
      }
    },

    markDirty() {
      dirty = true;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribeAssets();
      deleteBoardGpuMeshBundle(gl, meshes);
      if (boardTex) gl.deleteTexture(boardTex);
      if (diceTex) gl.deleteTexture(diceTex);
      if (chanceDeckTex) gl.deleteTexture(chanceDeckTex);
      if (chestDeckTex) gl.deleteTexture(chestDeckTex);
      tokenTexMap.forEach((t) => gl.deleteTexture(t));
      tokenTexMap.clear();
      deleteBoardShaderPrograms(gl, progs);
    },
  };
}
