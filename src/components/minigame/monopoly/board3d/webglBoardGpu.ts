import { TOKEN_BY_ID } from '@/lib/minigame/monopoly/boardData';
import type { TokenId } from '@/lib/minigame/monopoly/types';

import { DIE_HALF_SIZE } from './board3dSimulation';
import {
  type BoardMeshData,
  type BoardMeshGpu,
  buildBillboardQuadMesh,
  buildBoardPlinthMesh,
  buildBoardSurfaceQuad,
  buildCardFaceQuadMesh,
  buildCardStackSidesMesh,
  buildCoinPrismMesh,
  buildGoldHardwareMesh,
  buildGrandHotelMesh,
  buildJailBarsMesh,
  buildMiniatureHouseMesh,
  buildTokenPedestalMesh,
  buildUnitQuadXZMesh,
  buildUvDieMesh,
  deleteBoardMesh,
  uploadBoardMesh,
} from './webglBoardMeshes';
import { PARTICLE_INSTANCE_STRIDE } from './webglBoardParticles';
import type { BoardShaderPrograms } from './webglBoardShaders';

export const BUILDING_INSTANCE_STRIDE = 10; // pos(3) + rotScale(4) + tint(3)
export const MAX_HOUSES = 128;
export const MAX_HOTELS = 40;
export const TOKEN_IDS: readonly TokenId[] = [
  'nonla',
  'xichlo',
  'dragon',
  'coffee',
  'lotus',
  'vespa',
];

export interface InstancedMeshGpu {
  vao: WebGLVertexArrayObject;
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  colorBuf: WebGLBuffer;
  idxBuf: WebGLBuffer;
  instBuf: WebGLBuffer;
  indexCount: number;
}

/* ============================================================================
 * GPU-Instanced VAO Upload Helpers (Houses, Hotels, Particles)
 * ========================================================================== */

export function createInstancedBuildingGpu(
  gl: WebGL2RenderingContext,
  mesh: BoardMeshData,
  maxInstances: number,
): InstancedMeshGpu | null {
  const vao = gl.createVertexArray();
  const posBuf = gl.createBuffer();
  const normBuf = gl.createBuffer();
  const colorBuf = gl.createBuffer();
  const idxBuf = gl.createBuffer();
  const instBuf = gl.createBuffer();
  if (!vao || !posBuf || !normBuf || !colorBuf || !idxBuf || !instBuf) {
    return null;
  }

  gl.bindVertexArray(vao);

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.colors, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    maxInstances * BUILDING_INSTANCE_STRIDE * 4,
    gl.DYNAMIC_DRAW,
  );
  const strideBytes = BUILDING_INSTANCE_STRIDE * 4;
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 3, gl.FLOAT, false, strideBytes, 0);
  gl.vertexAttribDivisor(4, 1);

  gl.enableVertexAttribArray(5);
  gl.vertexAttribPointer(5, 4, gl.FLOAT, false, strideBytes, 12);
  gl.vertexAttribDivisor(5, 1);

  gl.enableVertexAttribArray(6);
  gl.vertexAttribPointer(6, 3, gl.FLOAT, false, strideBytes, 28);
  gl.vertexAttribDivisor(6, 1);

  gl.bindVertexArray(null);

  return {
    vao,
    posBuf,
    normBuf,
    colorBuf,
    idxBuf,
    instBuf,
    indexCount: mesh.indices.length,
  };
}

export function createInstancedParticleGpu(
  gl: WebGL2RenderingContext,
  mesh: BoardMeshData,
  maxParticles: number,
): InstancedMeshGpu | null {
  const vao = gl.createVertexArray();
  const posBuf = gl.createBuffer();
  const normBuf = gl.createBuffer();
  const colorBuf = gl.createBuffer();
  const idxBuf = gl.createBuffer();
  const instBuf = gl.createBuffer();
  if (!vao || !posBuf || !normBuf || !colorBuf || !idxBuf || !instBuf) {
    return null;
  }

  gl.bindVertexArray(vao);

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    maxParticles * PARTICLE_INSTANCE_STRIDE * 4,
    gl.DYNAMIC_DRAW,
  );
  const strideBytes = PARTICLE_INSTANCE_STRIDE * 4;
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 3, gl.FLOAT, false, strideBytes, 0);
  gl.vertexAttribDivisor(4, 1);

  gl.enableVertexAttribArray(5);
  gl.vertexAttribPointer(5, 4, gl.FLOAT, false, strideBytes, 12);
  gl.vertexAttribDivisor(5, 1);

  gl.enableVertexAttribArray(6);
  gl.vertexAttribPointer(6, 3, gl.FLOAT, false, strideBytes, 28);
  gl.vertexAttribDivisor(6, 1);

  gl.bindVertexArray(null);

  return {
    vao,
    posBuf,
    normBuf,
    colorBuf,
    idxBuf,
    instBuf,
    indexCount: mesh.indices.length,
  };
}

export function deleteInstancedGpu(
  gl: WebGL2RenderingContext,
  gpu: InstancedMeshGpu | null,
): void {
  if (!gpu) return;
  gl.deleteVertexArray(gpu.vao);
  gl.deleteBuffer(gpu.posBuf);
  gl.deleteBuffer(gpu.normBuf);
  gl.deleteBuffer(gpu.colorBuf);
  gl.deleteBuffer(gpu.idxBuf);
  gl.deleteBuffer(gpu.instBuf);
}

/* ============================================================================
 * WebGL2 Texture Upload Helper (Mipmaps + EXT_texture_filter_anisotropic)
 * ========================================================================== */

export function uploadCanvasTexture(
  gl: WebGL2RenderingContext,
  existingTex: WebGLTexture | null,
  source: HTMLCanvasElement | HTMLImageElement,
  options?: { mipmap?: boolean; clamp?: boolean; flipY?: boolean },
): WebGLTexture | null {
  const tex = existingTex ?? gl.createTexture();
  if (!tex) return null;

  const useMipmap = options?.mipmap ?? true;
  const clamp = options?.clamp ?? true;
  const flipY = options?.flipY ?? false;

  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY ? 1 : 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

  const wrap = clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  if (useMipmap) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );

    const anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    if (anisoExt) {
      const maxAniso = gl.getParameter(
        anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT,
      ) as number;
      if (Number.isFinite(maxAniso) && maxAniso > 1) {
        gl.texParameterf(
          gl.TEXTURE_2D,
          anisoExt.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(8, maxAniso),
        );
      }
    }
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }

  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

/* ============================================================================
 * Procedural 6-Face Dice Atlas, Card Deck Tops & Token Medallion Fallback
 * ========================================================================== */

function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const PIP_LAYOUTS: Record<number, readonly [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.5, -0.5],
    [0.5, 0.5],
  ],
  3: [
    [-0.52, -0.52],
    [0, 0],
    [0.52, 0.52],
  ],
  4: [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ],
  5: [
    [-0.52, -0.52],
    [0.52, -0.52],
    [0, 0],
    [-0.52, 0.52],
    [0.52, 0.52],
  ],
  6: [
    [-0.48, -0.54],
    [0.48, -0.54],
    [-0.48, 0],
    [0.48, 0],
    [-0.48, 0.54],
    [0.48, 0.54],
  ],
};

export function createDiceAtlasCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cell = 256;
  const canvas = document.createElement('canvas');
  canvas.width = cell * 3;
  canvas.height = cell * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  for (let face = 1; face <= 6; face += 1) {
    const idx = face - 1;
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const ox = col * cell;
    const oy = row * cell;

    const grad = ctx.createLinearGradient(ox, oy, ox + cell, oy + cell);
    grad.addColorStop(0, '#FFFDF5');
    grad.addColorStop(0.65, '#F5EBD4');
    grad.addColorStop(1, '#E3D1AC');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, cell, cell);

    const pad = 16;
    drawRoundedBox(ctx, ox + pad, oy + pad, cell - pad * 2, cell - pad * 2, 26);
    ctx.strokeStyle = '#C9A234';
    ctx.lineWidth = 7;
    ctx.stroke();

    drawRoundedBox(
      ctx,
      ox + pad + 6,
      oy + pad + 6,
      cell - (pad + 6) * 2,
      cell - (pad + 6) * 2,
      20,
    );
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3;
    ctx.stroke();

    const isCrimson = face === 1 || face === 4;
    const pips = PIP_LAYOUTS[face];
    const r = face === 1 ? cell * 0.145 : cell * 0.088;

    for (const [u, v] of pips) {
      const px = ox + cell * 0.5 + u * cell * 0.44;
      const py = oy + cell * 0.5 + v * cell * 0.44;

      ctx.beginPath();
      ctx.arc(px, py, r * 1.16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(180, 140, 56, 0.45)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = isCrimson ? '#B91C1C' : '#1C1917';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px - r * 0.28, py - r * 0.28, r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = isCrimson
        ? 'rgba(254, 202, 202, 0.75)'
        : 'rgba(255, 255, 255, 0.36)';
      ctx.fill();
    }
  }

  return canvas;
}

export function createDeckTopCanvas(
  deck: 'chance' | 'community_chest',
  art: HTMLImageElement | null,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const w = 384;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const isChance = deck === 'chance';
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (isChance) {
    grad.addColorStop(0, '#9A3412');
    grad.addColorStop(1, '#431407');
  } else {
    grad.addColorStop(0, '#075985');
    grad.addColorStop(1, '#082F49');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (art) {
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.drawImage(art, 0, 0, w, h);
    ctx.restore();
  }

  drawRoundedBox(ctx, 10, 10, w - 20, h - 20, 14);
  ctx.strokeStyle = '#F5DF94';
  ctx.lineWidth = 6;
  ctx.stroke();

  drawRoundedBox(ctx, 36, h - 58, w - 72, 40, 20);
  ctx.fillStyle = 'rgba(10, 20, 16, 0.82)';
  ctx.fill();
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '900 22px Inter, system-ui, sans-serif';
  ctx.fillText(isChance ? 'CƠ HỘI' : 'KHÍ VẬN', w * 0.5, h - 37);

  return canvas;
}

export function createTokenFallbackCanvas(
  tokenId: TokenId,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const spec = TOKEN_BY_ID[tokenId] ?? TOKEN_BY_ID.nonla;
  const grad = ctx.createRadialGradient(
    s * 0.4,
    s * 0.35,
    8,
    s * 0.5,
    s * 0.5,
    s * 0.5,
  );
  grad.addColorStop(0, '#FFFBEB');
  grad.addColorStop(1, '#E7D8B5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '68px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
  ctx.fillText(spec.emojiFallback, s * 0.5, s * 0.54);
  return canvas;
}

/* ============================================================================
 * WebGL2 Scene Mesh Bundle & Uniform Location Cache
 * ========================================================================== */

export interface BoardGpuMeshBundle {
  plinth: BoardMeshGpu;
  gold: BoardMeshGpu;
  surface: BoardMeshGpu;
  die: BoardMeshGpu;
  pedestal: BoardMeshGpu;
  cardStack: BoardMeshGpu;
  cardFace: BoardMeshGpu;
  jailBars: BoardMeshGpu;
  effectQuad: BoardMeshGpu;
  billboard: BoardMeshGpu;
  houseInst: InstancedMeshGpu;
  hotelInst: InstancedMeshGpu;
  particleInst: InstancedMeshGpu;
}

export function createBoardGpuMeshBundle(
  gl: WebGL2RenderingContext,
  maxParticles: number,
): BoardGpuMeshBundle | null {
  const plinth = uploadBoardMesh(gl, buildBoardPlinthMesh());
  const gold = uploadBoardMesh(gl, buildGoldHardwareMesh());
  const surface = uploadBoardMesh(gl, buildBoardSurfaceQuad());
  const die = uploadBoardMesh(gl, buildUvDieMesh(DIE_HALF_SIZE * 2));
  const pedestal = uploadBoardMesh(gl, buildTokenPedestalMesh());
  const cardStack = uploadBoardMesh(gl, buildCardStackSidesMesh());
  const cardFace = uploadBoardMesh(gl, buildCardFaceQuadMesh());
  const jailBars = uploadBoardMesh(gl, buildJailBarsMesh());
  const effectQuad = uploadBoardMesh(gl, buildUnitQuadXZMesh());
  const billboard = uploadBoardMesh(gl, buildBillboardQuadMesh());
  const houseInst = createInstancedBuildingGpu(
    gl,
    buildMiniatureHouseMesh(),
    MAX_HOUSES,
  );
  const hotelInst = createInstancedBuildingGpu(
    gl,
    buildGrandHotelMesh(),
    MAX_HOTELS,
  );
  const particleInst = createInstancedParticleGpu(
    gl,
    buildCoinPrismMesh(),
    maxParticles,
  );

  if (
    !plinth ||
    !gold ||
    !surface ||
    !die ||
    !pedestal ||
    !cardStack ||
    !cardFace ||
    !jailBars ||
    !effectQuad ||
    !billboard ||
    !houseInst ||
    !hotelInst ||
    !particleInst
  ) {
    deleteBoardMesh(gl, plinth);
    deleteBoardMesh(gl, gold);
    deleteBoardMesh(gl, surface);
    deleteBoardMesh(gl, die);
    deleteBoardMesh(gl, pedestal);
    deleteBoardMesh(gl, cardStack);
    deleteBoardMesh(gl, cardFace);
    deleteBoardMesh(gl, jailBars);
    deleteBoardMesh(gl, effectQuad);
    deleteBoardMesh(gl, billboard);
    deleteInstancedGpu(gl, houseInst);
    deleteInstancedGpu(gl, hotelInst);
    deleteInstancedGpu(gl, particleInst);
    return null;
  }

  return {
    plinth,
    gold,
    surface,
    die,
    pedestal,
    cardStack,
    cardFace,
    jailBars,
    effectQuad,
    billboard,
    houseInst,
    hotelInst,
    particleInst,
  };
}

export function deleteBoardGpuMeshBundle(
  gl: WebGL2RenderingContext,
  bundle: BoardGpuMeshBundle,
): void {
  deleteBoardMesh(gl, bundle.plinth);
  deleteBoardMesh(gl, bundle.gold);
  deleteBoardMesh(gl, bundle.surface);
  deleteBoardMesh(gl, bundle.die);
  deleteBoardMesh(gl, bundle.pedestal);
  deleteBoardMesh(gl, bundle.cardStack);
  deleteBoardMesh(gl, bundle.cardFace);
  deleteBoardMesh(gl, bundle.jailBars);
  deleteBoardMesh(gl, bundle.effectQuad);
  deleteBoardMesh(gl, bundle.billboard);
  deleteInstancedGpu(gl, bundle.houseInst);
  deleteInstancedGpu(gl, bundle.hotelInst);
  deleteInstancedGpu(gl, bundle.particleInst);
}

export function createBoardUniformCache(
  gl: WebGL2RenderingContext,
  progs: BoardShaderPrograms,
) {
  return {
    solid: {
      model: gl.getUniformLocation(progs.solid, 'uModel'),
      viewProj: gl.getUniformLocation(progs.solid, 'uViewProj'),
      camPos: gl.getUniformLocation(progs.solid, 'uCamPos'),
      tint: gl.getUniformLocation(progs.solid, 'uTint'),
      rimColor: gl.getUniformLocation(progs.solid, 'uRimColor'),
      bgColor: gl.getUniformLocation(progs.solid, 'uBgColor'),
      metalness: gl.getUniformLocation(progs.solid, 'uMetalness'),
      gloss: gl.getUniformLocation(progs.solid, 'uGloss'),
      opacity: gl.getUniformLocation(progs.solid, 'uOpacity'),
      isDark: gl.getUniformLocation(progs.solid, 'uIsDark'),
    },
    tex: {
      model: gl.getUniformLocation(progs.textured, 'uModel'),
      viewProj: gl.getUniformLocation(progs.textured, 'uViewProj'),
      tex: gl.getUniformLocation(progs.textured, 'uTex'),
      camPos: gl.getUniformLocation(progs.textured, 'uCamPos'),
      gloss: gl.getUniformLocation(progs.textured, 'uGloss'),
      ambientBoost: gl.getUniformLocation(progs.textured, 'uAmbientBoost'),
      isDark: gl.getUniformLocation(progs.textured, 'uIsDark'),
      opacity: gl.getUniformLocation(progs.textured, 'uOpacity'),
    },
    build: {
      viewProj: gl.getUniformLocation(progs.building, 'uViewProj'),
      camPos: gl.getUniformLocation(progs.building, 'uCamPos'),
      isDark: gl.getUniformLocation(progs.building, 'uIsDark'),
    },
    token: {
      viewProj: gl.getUniformLocation(progs.tokenBillboard, 'uViewProj'),
      worldBase: gl.getUniformLocation(progs.tokenBillboard, 'uWorldBase'),
      camRight: gl.getUniformLocation(progs.tokenBillboard, 'uCamRight'),
      camUp: gl.getUniformLocation(progs.tokenBillboard, 'uCamUp'),
      size: gl.getUniformLocation(progs.tokenBillboard, 'uSize'),
      tex: gl.getUniformLocation(progs.tokenBillboard, 'uTex'),
      accent: gl.getUniformLocation(progs.tokenBillboard, 'uAccent'),
      activeGlow: gl.getUniformLocation(progs.tokenBillboard, 'uActiveGlow'),
      time: gl.getUniformLocation(progs.tokenBillboard, 'uTime'),
    },
    part: {
      viewProj: gl.getUniformLocation(progs.particle, 'uViewProj'),
      camPos: gl.getUniformLocation(progs.particle, 'uCamPos'),
    },
    fx: {
      model: gl.getUniformLocation(progs.effectQuad, 'uModel'),
      viewProj: gl.getUniformLocation(progs.effectQuad, 'uViewProj'),
      color: gl.getUniformLocation(progs.effectQuad, 'uColor'),
      opacity: gl.getUniformLocation(progs.effectQuad, 'uOpacity'),
      mode: gl.getUniformLocation(progs.effectQuad, 'uMode'),
      time: gl.getUniformLocation(progs.effectQuad, 'uTime'),
    },
  };
}
