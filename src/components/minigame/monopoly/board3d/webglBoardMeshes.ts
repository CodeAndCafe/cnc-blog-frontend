import {
  type Vec3,
  vec3Cross,
  vec3Normalize,
  vec3Sub,
} from '@/lib/about/math3d';

import {
  BOARD_HALF_WORLD,
  DICE_TRAY_RADIUS_WORLD,
  INNER_HALF_WORLD,
  PLINTH_DEPTH_WORLD,
  PLINTH_HALF_WORLD,
} from './board3dTypes';

/* ============================================================================
 * Indexed Mesh Buffer Types & Upload Helpers
 * ========================================================================== */

export interface BoardMeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  indices: Uint16Array;
}

export interface BoardMeshGpu {
  vao: WebGLVertexArrayObject;
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  uvBuf: WebGLBuffer;
  colorBuf: WebGLBuffer;
  idxBuf: WebGLBuffer;
  indexCount: number;
}

interface MeshBuilder {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

function createBuilder(): MeshBuilder {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

function pushTri(
  b: MeshBuilder,
  a: Vec3,
  c: Vec3,
  d: Vec3,
  col: Vec3,
  uvA: [number, number] = [0, 0],
  uvC: [number, number] = [1, 0],
  uvD: [number, number] = [1, 1],
  customNorm?: Vec3,
): void {
  const n =
    customNorm ?? vec3Normalize(vec3Cross(vec3Sub(c, a), vec3Sub(d, a)));
  const baseIdx = b.positions.length / 3;
  b.positions.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  b.normals.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
  b.uvs.push(uvA[0], uvA[1], uvC[0], uvC[1], uvD[0], uvD[1]);
  b.colors.push(
    col[0],
    col[1],
    col[2],
    col[0],
    col[1],
    col[2],
    col[0],
    col[1],
    col[2],
  );
  b.indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
}

function pushQuad(
  b: MeshBuilder,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  col: Vec3,
  uv0: [number, number] = [0, 0],
  uv1: [number, number] = [1, 0],
  uv2: [number, number] = [1, 1],
  uv3: [number, number] = [0, 1],
  customNorm?: Vec3,
): void {
  pushTri(b, p0, p1, p2, col, uv0, uv1, uv2, customNorm);
  pushTri(b, p0, p2, p3, col, uv0, uv2, uv3, customNorm);
}

function pushBox(
  b: MeshBuilder,
  cx: number,
  cy: number,
  cz: number,
  wx: number,
  wy: number,
  wz: number,
  col: Vec3,
  topCol?: Vec3,
): void {
  const hx = wx * 0.5;
  const hy = wy * 0.5;
  const hz = wz * 0.5;
  const x0 = cx - hx;
  const x1 = cx + hx;
  const y0 = cy - hy;
  const y1 = cy + hy;
  const z0 = cz - hz;
  const z1 = cz + hz;
  const tc = topCol ?? col;

  // +Y Top
  pushQuad(
    b,
    [x0, y1, z1],
    [x1, y1, z1],
    [x1, y1, z0],
    [x0, y1, z0],
    tc,
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1, 0],
  );
  // -Y Bottom
  pushQuad(
    b,
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y0, z1],
    [x0, y0, z1],
    col,
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, -1, 0],
  );
  // +Z Front
  pushQuad(
    b,
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
    col,
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0, 1],
  );
  // -Z Back
  pushQuad(
    b,
    [x1, y0, z0],
    [x0, y0, z0],
    [x0, y1, z0],
    [x1, y1, z0],
    col,
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0, -1],
  );
  // +X Right
  pushQuad(
    b,
    [x1, y0, z1],
    [x1, y0, z0],
    [x1, y1, z0],
    [x1, y1, z1],
    col,
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [1, 0, 0],
  );
  // -X Left
  pushQuad(
    b,
    [x0, y0, z0],
    [x0, y0, z1],
    [x0, y1, z1],
    [x0, y1, z0],
    col,
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 0, 0],
  );
}

function pushCylinder(
  b: MeshBuilder,
  cx: number,
  yBottom: number,
  yTop: number,
  cz: number,
  rBottom: number,
  rTop: number,
  segments: number,
  col: Vec3,
  topCol?: Vec3,
): void {
  const tc = topCol ?? col;
  const topCenter: Vec3 = [cx, yTop, cz];
  const botCenter: Vec3 = [cx, yBottom, cz];

  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const b0: Vec3 = [cx + c0 * rBottom, yBottom, cz + s0 * rBottom];
    const b1: Vec3 = [cx + c1 * rBottom, yBottom, cz + s1 * rBottom];
    const t0: Vec3 = [cx + c0 * rTop, yTop, cz + s0 * rTop];
    const t1: Vec3 = [cx + c1 * rTop, yTop, cz + s1 * rTop];

    // Side quad
    pushQuad(b, b0, b1, t1, t0, col);
    // Top cap
    pushTri(
      b,
      topCenter,
      t1,
      t0,
      tc,
      [0.5, 0.5],
      [1, 0.5],
      [0.5, 1],
      [0, 1, 0],
    );
    // Bottom cap
    pushTri(
      b,
      botCenter,
      b0,
      b1,
      col,
      [0.5, 0.5],
      [1, 0.5],
      [0.5, 1],
      [0, -1, 0],
    );
  }
}

function pushRingTorus(
  b: MeshBuilder,
  cy: number,
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  col: Vec3,
): void {
  const pt = (u: number, v: number): Vec3 => {
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const cv = Math.cos(v);
    const sv = Math.sin(v);
    const r = majorR + minorR * cv;
    return [r * cu, cy + minorR * sv, r * su];
  };

  for (let i = 0; i < radialSegs; i += 1) {
    const u0 = (i / radialSegs) * Math.PI * 2;
    const u1 = ((i + 1) / radialSegs) * Math.PI * 2;
    for (let j = 0; j < tubularSegs; j += 1) {
      const v0 = (j / tubularSegs) * Math.PI * 2;
      const v1 = ((j + 1) / tubularSegs) * Math.PI * 2;
      pushQuad(b, pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1), col);
    }
  }
}

function finalize(b: MeshBuilder): BoardMeshData {
  return {
    positions: new Float32Array(b.positions),
    normals: new Float32Array(b.normals),
    uvs: new Float32Array(b.uvs),
    colors: new Float32Array(b.colors),
    indices: new Uint16Array(b.indices),
  };
}

export function uploadBoardMesh(
  gl: WebGL2RenderingContext,
  data: BoardMeshData,
): BoardMeshGpu | null {
  const vao = gl.createVertexArray();
  const posBuf = gl.createBuffer();
  const normBuf = gl.createBuffer();
  const uvBuf = gl.createBuffer();
  const colorBuf = gl.createBuffer();
  const idxBuf = gl.createBuffer();
  if (!vao || !posBuf || !normBuf || !uvBuf || !colorBuf || !idxBuf) {
    return null;
  }

  gl.bindVertexArray(vao);

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.uvs, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.colors, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);

  return {
    vao,
    posBuf,
    normBuf,
    uvBuf,
    colorBuf,
    idxBuf,
    indexCount: data.indices.length,
  };
}

export function deleteBoardMesh(
  gl: WebGL2RenderingContext,
  mesh: BoardMeshGpu | null,
): void {
  if (!mesh) return;
  gl.deleteVertexArray(mesh.vao);
  gl.deleteBuffer(mesh.posBuf);
  gl.deleteBuffer(mesh.normBuf);
  gl.deleteBuffer(mesh.uvBuf);
  gl.deleteBuffer(mesh.colorBuf);
  gl.deleteBuffer(mesh.idxBuf);
}

/* ============================================================================
 * 1. Sculpted Mahogany Plinth Base
 * ========================================================================== */

export function buildBoardPlinthMesh(): BoardMeshData {
  const b = createBuilder();
  const h = PLINTH_HALF_WORLD;
  const bevel = 0.22;
  const topY = -0.008;
  const midTopY = -0.1;
  const midBotY = -PLINTH_DEPTH_WORLD + 0.08;
  const botY = -PLINTH_DEPTH_WORLD;

  const woodTop: Vec3 = [0.36, 0.16, 0.08];
  const woodSide: Vec3 = [0.24, 0.1, 0.045];
  const woodDeep: Vec3 = [0.14, 0.055, 0.025];

  const makeOct = (r: number, ch: number, y: number): Vec3[] => [
    [-r + ch, y, -r],
    [r - ch, y, -r],
    [r, y, -r + ch],
    [r, y, r - ch],
    [r - ch, y, r],
    [-r + ch, y, r],
    [-r, y, r - ch],
    [-r, y, -r + ch],
  ];

  const innerTop = makeOct(h - bevel * 0.7, bevel * 0.65, topY);
  const outerTop = makeOct(h, bevel, midTopY);
  const outerBot = makeOct(h + 0.08, bevel * 1.15, midBotY);
  const innerBot = makeOct(h - 0.12, bevel * 0.8, botY);

  const topCenter: Vec3 = [0, topY, 0];
  const botCenter: Vec3 = [0, botY, 0];

  for (let i = 0; i < 8; i += 1) {
    const nxt = (i + 1) % 8;
    pushTri(
      b,
      topCenter,
      innerTop[nxt],
      innerTop[i],
      woodTop,
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 1, 0],
    );
    pushQuad(
      b,
      innerTop[i],
      innerTop[nxt],
      outerTop[nxt],
      outerTop[i],
      woodTop,
    );
    pushQuad(
      b,
      outerTop[i],
      outerTop[nxt],
      outerBot[nxt],
      outerBot[i],
      woodSide,
    );
    pushQuad(
      b,
      outerBot[i],
      outerBot[nxt],
      innerBot[nxt],
      innerBot[i],
      woodDeep,
    );
    pushTri(
      b,
      botCenter,
      innerBot[i],
      innerBot[nxt],
      woodDeep,
      [0, 0],
      [1, 0],
      [0, 1],
      [0, -1, 0],
    );
  }

  return finalize(b);
}

/* ============================================================================
 * 2. Antique-Gold Frame, Embossed Corner Clasps & Center Medallion Ring
 * ========================================================================== */

export function buildGoldHardwareMesh(): BoardMeshData {
  const b = createBuilder();
  const goldBright: Vec3 = [0.95, 0.82, 0.42];
  const goldMid: Vec3 = [0.83, 0.68, 0.22];
  const goldDeep: Vec3 = [0.64, 0.48, 0.12];

  // Outer perimeter antique-gold frame bars
  const frameMid = BOARD_HALF_WORLD + 0.12;
  const barLen = (BOARD_HALF_WORLD + 0.24) * 2;
  const barW = 0.22;
  const barH = 0.1;
  pushBox(b, 0, 0.035, -frameMid, barLen, barH, barW, goldMid, goldBright);
  pushBox(b, 0, 0.035, frameMid, barLen, barH, barW, goldMid, goldBright);
  pushBox(
    b,
    -frameMid,
    0.035,
    0,
    barW,
    barH,
    barLen - barW * 2,
    goldMid,
    goldBright,
  );
  pushBox(
    b,
    frameMid,
    0.035,
    0,
    barW,
    barH,
    barLen - barW * 2,
    goldMid,
    goldBright,
  );

  // Subtle raised gold frame bordering the recessed inner emerald arena
  const innerLen = INNER_HALF_WORLD * 2 + 0.08;
  const innerW = 0.07;
  const innerH = 0.04;
  pushBox(
    b,
    0,
    0.018,
    -INNER_HALF_WORLD,
    innerLen,
    innerH,
    innerW,
    goldDeep,
    goldBright,
  );
  pushBox(
    b,
    0,
    0.018,
    INNER_HALF_WORLD,
    innerLen,
    innerH,
    innerW,
    goldDeep,
    goldBright,
  );
  pushBox(
    b,
    -INNER_HALF_WORLD,
    0.018,
    0,
    innerW,
    innerH,
    innerLen - innerW,
    goldDeep,
    goldBright,
  );
  pushBox(
    b,
    INNER_HALF_WORLD,
    0.018,
    0,
    innerW,
    innerH,
    innerLen - innerW,
    goldDeep,
    goldBright,
  );

  // 4 embossed gilded corner clasps
  const claspPos = BOARD_HALF_WORLD + 0.3;
  const corners: readonly [number, number][] = [
    [-claspPos, -claspPos],
    [claspPos, -claspPos],
    [claspPos, claspPos],
    [-claspPos, claspPos],
  ];
  for (const [cx, cz] of corners) {
    pushCylinder(b, cx, 0.0, 0.095, cz, 0.24, 0.19, 8, goldMid, goldBright);
    pushCylinder(
      b,
      cx,
      0.095,
      0.135,
      cz,
      0.13,
      0.07,
      8,
      goldBright,
      goldBright,
    );
  }

  // Central gilded dice tray medallion bezel ring
  pushRingTorus(b, 0.035, DICE_TRAY_RADIUS_WORLD, 0.048, 44, 8, goldMid);

  return finalize(b);
}

/* ============================================================================
 * 3. Board Tabletop UV Plane
 * ========================================================================== */

export function buildBoardSurfaceQuad(): BoardMeshData {
  const b = createBuilder();
  const h = BOARD_HALF_WORLD;
  const y = 0.004;
  const white: Vec3 = [1, 1, 1];
  // Top-left (-h, -h) -> UV (0, 0); Bottom-right (+h, +h) -> UV (1, 1)
  pushQuad(
    b,
    [-h, y, h],
    [h, y, h],
    [h, y, -h],
    [-h, y, -h],
    white,
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1, 0],
  );
  return finalize(b);
}

/* ============================================================================
 * 4. 3D UV-Mapped Beveled Ivory Die (6-Face 3x2 Atlas Layout)
 * ========================================================================== */

/**
 * Atlas layout (3 columns x 2 rows):
 * Row 0 (v: 0..0.5): [Face 1] [Face 2] [Face 3]
 * Row 1 (v: 0.5..1): [Face 4] [Face 5] [Face 6]
 * Standard opposite faces sum to 7:
 * +Y = 1, -Y = 6, +Z = 2, -Z = 5, +X = 3, -X = 4.
 */
export function buildUvDieMesh(size = 0.56): BoardMeshData {
  const b = createBuilder();
  const h = size * 0.5;
  const white: Vec3 = [1, 1, 1];
  const pad = 0.012;

  const faceUvs = (
    faceVal: number,
  ): [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ] => {
    const idx = faceVal - 1;
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const u0 = col / 3 + pad;
    const u1 = (col + 1) / 3 - pad;
    const v0 = row / 2 + pad;
    const v1 = (row + 1) / 2 - pad;
    return [
      [u0, v1],
      [u1, v1],
      [u1, v0],
      [u0, v0],
    ];
  };

  // +Y = 1
  const uv1 = faceUvs(1);
  pushQuad(
    b,
    [-h, h, h],
    [h, h, h],
    [h, h, -h],
    [-h, h, -h],
    white,
    uv1[0],
    uv1[1],
    uv1[2],
    uv1[3],
    [0, 1, 0],
  );
  // -Y = 6
  const uv6 = faceUvs(6);
  pushQuad(
    b,
    [-h, -h, -h],
    [h, -h, -h],
    [h, -h, h],
    [-h, -h, h],
    white,
    uv6[0],
    uv6[1],
    uv6[2],
    uv6[3],
    [0, -1, 0],
  );
  // +Z = 2
  const uv2 = faceUvs(2);
  pushQuad(
    b,
    [-h, -h, h],
    [h, -h, h],
    [h, h, h],
    [-h, h, h],
    white,
    uv2[0],
    uv2[1],
    uv2[2],
    uv2[3],
    [0, 0, 1],
  );
  // -Z = 5
  const uv5 = faceUvs(5);
  pushQuad(
    b,
    [h, -h, -h],
    [-h, -h, -h],
    [-h, h, -h],
    [h, h, -h],
    white,
    uv5[0],
    uv5[1],
    uv5[2],
    uv5[3],
    [0, 0, -1],
  );
  // +X = 3
  const uv3 = faceUvs(3);
  pushQuad(
    b,
    [h, -h, h],
    [h, -h, -h],
    [h, h, -h],
    [h, h, h],
    white,
    uv3[0],
    uv3[1],
    uv3[2],
    uv3[3],
    [1, 0, 0],
  );
  // -X = 4
  const uv4 = faceUvs(4);
  pushQuad(
    b,
    [-h, -h, -h],
    [-h, -h, h],
    [-h, h, h],
    [-h, h, -h],
    white,
    uv4[0],
    uv4[1],
    uv4[2],
    uv4[3],
    [-1, 0, 0],
  );

  return finalize(b);
}

/* ============================================================================
 * 5. Sculpted Miniature Emerald Villa House & Crimson-Gold Grand Palace Hotel
 * ========================================================================== */

export function buildMiniatureHouseMesh(): BoardMeshData {
  const b = createBuilder();
  const wallCol: Vec3 = [0.1, 0.56, 0.34];
  const eaveCol: Vec3 = [0.96, 0.91, 0.78];
  const roofCol: Vec3 = [0.07, 0.42, 0.24];
  const roofRidge: Vec3 = [0.16, 0.7, 0.42];
  const winCol: Vec3 = [1.0, 0.9, 0.48];
  const doorCol: Vec3 = [0.45, 0.22, 0.08];

  // Foundation plinth + walls
  pushBox(b, 0, 0.018, 0, 0.19, 0.036, 0.19, eaveCol);
  pushBox(b, 0, 0.095, 0, 0.165, 0.12, 0.165, wallCol);

  // Cream cornice / eaves rim
  pushBox(b, 0, 0.158, 0, 0.195, 0.018, 0.195, eaveCol);

  // Pitched gabled roof (2 sloped planes + 2 gable triangles)
  const rx = 0.108;
  const rz = 0.108;
  const yBase = 0.165;
  const yPeak = 0.258;
  const pFL: Vec3 = [-rx, yBase, rz];
  const pFR: Vec3 = [rx, yBase, rz];
  const pBL: Vec3 = [-rx, yBase, -rz];
  const pBR: Vec3 = [rx, yBase, -rz];
  const peakL: Vec3 = [-rx, yPeak, 0];
  const peakR: Vec3 = [rx, yPeak, 0];

  pushQuad(b, pFL, pFR, peakR, peakL, roofCol);
  pushQuad(b, pBR, pBL, peakL, peakR, roofRidge);
  pushTri(b, pBL, pFL, peakL, eaveCol);
  pushTri(b, pFR, pBR, peakR, eaveCol);

  // Chimney
  pushBox(b, 0.055, 0.23, -0.035, 0.032, 0.07, 0.032, eaveCol, doorCol);

  // Warm lit windows + door on front & back
  pushBox(b, -0.04, 0.1, 0.084, 0.036, 0.042, 0.008, winCol);
  pushBox(b, 0.04, 0.1, 0.084, 0.036, 0.042, 0.008, winCol);
  pushBox(b, 0, 0.068, 0.084, 0.032, 0.062, 0.009, doorCol);
  pushBox(b, -0.04, 0.1, -0.084, 0.036, 0.042, 0.008, winCol);
  pushBox(b, 0.04, 0.1, -0.084, 0.036, 0.042, 0.008, winCol);

  return finalize(b);
}

export function buildGrandHotelMesh(): BoardMeshData {
  const b = createBuilder();
  const crimsonMain: Vec3 = [0.76, 0.12, 0.16];
  const crimsonDark: Vec3 = [0.54, 0.08, 0.11];
  const goldTrim: Vec3 = [0.95, 0.8, 0.34];
  const creamStone: Vec3 = [0.96, 0.91, 0.78];
  const winGlow: Vec3 = [1.0, 0.91, 0.5];

  // Marble stepped podium
  pushBox(b, 0, 0.02, 0, 0.38, 0.04, 0.24, creamStone, goldTrim);

  // Main grand palace wing
  pushBox(b, 0, 0.14, 0, 0.33, 0.2, 0.2, crimsonMain);
  // Gold middle cornice
  pushBox(b, 0, 0.246, 0, 0.36, 0.022, 0.23, goldTrim);

  // Upper penthouse tier
  pushBox(b, 0, 0.31, 0, 0.22, 0.11, 0.15, crimsonDark);
  pushBox(b, 0, 0.37, 0, 0.25, 0.02, 0.18, goldTrim);

  // Golden imperial rooftop spire
  pushCylinder(b, 0, 0.38, 0.48, 0, 0.055, 0.008, 6, goldTrim, goldTrim);

  // Entrance canopy
  pushBox(b, 0, 0.095, 0.118, 0.11, 0.018, 0.045, goldTrim);

  // Lit palace windows across both tiers (front & back)
  const cols = [-0.105, -0.035, 0.035, 0.105];
  for (const wx of cols) {
    pushBox(b, wx, 0.175, 0.102, 0.032, 0.042, 0.008, winGlow);
    pushBox(b, wx, 0.175, -0.102, 0.032, 0.042, 0.008, winGlow);
  }
  pushBox(b, -0.05, 0.31, 0.077, 0.042, 0.044, 0.008, winGlow);
  pushBox(b, 0.05, 0.31, 0.077, 0.042, 0.044, 0.008, winGlow);
  pushBox(b, -0.05, 0.31, -0.077, 0.042, 0.044, 0.008, winGlow);
  pushBox(b, 0.05, 0.31, -0.077, 0.042, 0.044, 0.008, winGlow);

  return finalize(b);
}

/* ============================================================================
 * 6. Figurine Pedestal, 3D Stacked Card Decks, Iron Jail Bars & Particle Coin
 * ========================================================================== */

export function buildTokenPedestalMesh(): BoardMeshData {
  const b = createBuilder();
  const white: Vec3 = [1, 1, 1];
  const gold: Vec3 = [0.96, 0.84, 0.44];
  // Base bevel ring tinted by player accent via uTint
  pushCylinder(b, 0, 0.0, 0.065, 0, 0.23, 0.2, 12, white, white);
  // Gilded upper collar
  pushCylinder(b, 0, 0.065, 0.115, 0, 0.19, 0.16, 12, gold, gold);
  return finalize(b);
}

export function buildCardStackSidesMesh(): BoardMeshData {
  const b = createBuilder();
  const edgeCol: Vec3 = [0.93, 0.87, 0.72];
  const goldLine: Vec3 = [0.85, 0.7, 0.28];
  const w = 1.56;
  const d = 1.04;
  // Thick 3D stack of 16 cards with golden middle trim band
  pushBox(b, 0, 0.095, 0, w, 0.19, d, edgeCol, edgeCol);
  pushBox(b, 0, 0.095, 0, w + 0.02, 0.032, d + 0.02, goldLine, goldLine);
  return finalize(b);
}

export function buildCardFaceQuadMesh(w = 1.56, d = 1.04): BoardMeshData {
  const b = createBuilder();
  const hw = w * 0.5;
  const hd = d * 0.5;
  const white: Vec3 = [1, 1, 1];
  pushQuad(
    b,
    [-hw, 0, hd],
    [hw, 0, hd],
    [hw, 0, -hd],
    [-hw, 0, -hd],
    white,
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1, 0],
  );
  // Back face so flying card is double-sided
  pushQuad(
    b,
    [-hw, -0.004, -hd],
    [hw, -0.004, -hd],
    [hw, -0.004, hd],
    [-hw, -0.004, hd],
    [0.96, 0.9, 0.74],
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, -1, 0],
  );
  return finalize(b);
}

export function buildJailBarsMesh(): BoardMeshData {
  const b = createBuilder();
  const iron: Vec3 = [0.26, 0.28, 0.32];
  const ironHighlight: Vec3 = [0.46, 0.49, 0.54];
  const span = 0.84;
  const height = 0.92;
  const half = span * 0.5;

  // Vertical iron cage bars around 4 sides of the inner Jail cell
  const offsets = [-0.36, -0.18, 0.0, 0.18, 0.36];
  for (const o of offsets) {
    pushCylinder(b, o, 0, height, half, 0.022, 0.022, 6, iron, ironHighlight);
    pushCylinder(b, o, 0, height, -half, 0.022, 0.022, 6, iron, ironHighlight);
    pushCylinder(b, half, 0, height, o, 0.022, 0.022, 6, iron, ironHighlight);
    pushCylinder(b, -half, 0, height, o, 0.022, 0.022, 6, iron, ironHighlight);
  }

  // Top & mid iron crossbeams
  for (const y of [height - 0.03, height * 0.52]) {
    pushBox(b, 0, y, half, span + 0.05, 0.045, 0.045, ironHighlight);
    pushBox(b, 0, y, -half, span + 0.05, 0.045, 0.045, ironHighlight);
    pushBox(b, half, y, 0, 0.045, 0.045, span + 0.05, ironHighlight);
    pushBox(b, -half, y, 0, 0.045, 0.045, span + 0.05, ironHighlight);
  }

  return finalize(b);
}

export function buildCoinPrismMesh(): BoardMeshData {
  const b = createBuilder();
  const white: Vec3 = [1, 1, 1];
  pushCylinder(b, 0, -0.5, 0.5, 0, 0.5, 0.5, 8, white, white);
  return finalize(b);
}

export function buildUnitQuadXZMesh(): BoardMeshData {
  const b = createBuilder();
  const white: Vec3 = [1, 1, 1];
  pushQuad(
    b,
    [-0.5, 0, 0.5],
    [0.5, 0, 0.5],
    [0.5, 0, -0.5],
    [-0.5, 0, -0.5],
    white,
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1, 0],
  );
  return finalize(b);
}

export function buildBillboardQuadMesh(): BoardMeshData {
  const b = createBuilder();
  const white: Vec3 = [1, 1, 1];
  pushQuad(
    b,
    [-0.5, 0, 0],
    [0.5, 0, 0],
    [0.5, 1, 0],
    [-0.5, 1, 0],
    white,
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0, 1],
  );
  return finalize(b);
}
