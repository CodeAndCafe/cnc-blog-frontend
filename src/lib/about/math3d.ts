/**
 * Zero-dependency 3D math, ray-picking, and procedural geometry toolkit
 * for the Code & Cafe `/about` WebGL2 and Canvas2D 3D engines.
 *
 * Conventions:
 * - Right-handed world space (+X right, +Y up, +Z toward viewer).
 * - Column-major 4x4 Float32Array matrices matching GLSL ES 3.00 `mat4`.
 */

export type Mat4 = Float32Array;
export type Vec3 = [number, number, number];

export interface Ray3D {
  origin: Vec3;
  dir: Vec3;
}

export interface ScreenProjection {
  x: number;
  y: number;
  ndcZ: number;
  visible: boolean;
}

export interface IGeometryBuffers {
  positions: Float32Array;
  normals: Float32Array;
  barycentrics: Float32Array;
  indices: Uint16Array;
  vertexCount: number;
  triangleCount: number;
}

/* ============================================================================
 * Vector Helpers
 * ========================================================================== */

export function vec3Add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vec3Sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vec3Scale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

export function vec3Dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vec3Cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vec3Length(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function vec3Normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-8) return [0, 0, 0];
  const inv = 1 / len;
  return [v[0] * inv, v[1] * inv, v[2] * inv];
}

export function vec3Lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const u = 1 - t;
  return [a[0] * u + b[0] * t, a[1] * u + b[1] * t, a[2] * u + b[2] * t];
}

export function vec3CubicBezier(
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  t: number,
  out?: Vec3,
): Vec3 {
  const u = 1 - t;
  const b0 = u * u * u;
  const b1 = 3 * u * u * t;
  const b2 = 3 * u * t * t;
  const b3 = t * t * t;
  const x = b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0];
  const y = b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1];
  const z = b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2];
  if (out) {
    out[0] = x;
    out[1] = y;
    out[2] = z;
    return out;
  }
  return [x, y, z];
}

/* ============================================================================
 * Zero-Allocation Column-Major 4x4 Matrix Algebra
 * ========================================================================== */

const MUL_SCRATCH = new Float32Array(16);
const INV_AUG = new Float64Array(32);

export function createMat4(): Mat4 {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

export function mat4Identity(out: Mat4): Mat4 {
  out.fill(0);
  out[0] = 1;
  out[5] = 1;
  out[10] = 1;
  out[15] = 1;
  return out;
}

export function mat4Copy(out: Mat4, src: Mat4): Mat4 {
  out.set(src);
  return out;
}

export function mat4Perspective(
  out: Mat4,
  fovYRad: number,
  aspect: number,
  near: number,
  far: number,
): Mat4 {
  const f = 1 / Math.tan(fovYRad * 0.5);
  const invRange = 1 / (near - far);

  out.fill(0);
  out[0] = f / Math.max(aspect, 1e-4);
  out[5] = f;
  out[10] = (far + near) * invRange;
  out[11] = -1;
  out[14] = 2 * far * near * invRange;
  return out;
}

export function mat4LookAt(out: Mat4, eye: Vec3, target: Vec3, up: Vec3): Mat4 {
  const zAxis = vec3Normalize(vec3Sub(eye, target));
  const xAxis = vec3Normalize(vec3Cross(up, zAxis));
  const yAxis = vec3Cross(zAxis, xAxis);

  out[0] = xAxis[0];
  out[1] = yAxis[0];
  out[2] = zAxis[0];
  out[3] = 0;

  out[4] = xAxis[1];
  out[5] = yAxis[1];
  out[6] = zAxis[1];
  out[7] = 0;

  out[8] = xAxis[2];
  out[9] = yAxis[2];
  out[10] = zAxis[2];
  out[11] = 0;

  out[12] = -vec3Dot(xAxis, eye);
  out[13] = -vec3Dot(yAxis, eye);
  out[14] = -vec3Dot(zAxis, eye);
  out[15] = 1;
  return out;
}

export function mat4Multiply(out: Mat4, left: Mat4, right: Mat4): Mat4 {
  const dst = out === left || out === right ? MUL_SCRATCH : out;

  for (let col = 0; col < 4; col += 1) {
    const c = col * 4;
    const r0 = right[c];
    const r1 = right[c + 1];
    const r2 = right[c + 2];
    const r3 = right[c + 3];

    dst[c] = left[0] * r0 + left[4] * r1 + left[8] * r2 + left[12] * r3;
    dst[c + 1] = left[1] * r0 + left[5] * r1 + left[9] * r2 + left[13] * r3;
    dst[c + 2] = left[2] * r0 + left[6] * r1 + left[10] * r2 + left[14] * r3;
    dst[c + 3] = left[3] * r0 + left[7] * r1 + left[11] * r2 + left[15] * r3;
  }

  if (dst !== out) {
    out.set(dst);
  }
  return out;
}

export function mat4FromTranslation(
  out: Mat4,
  x: number,
  y: number,
  z: number,
): Mat4 {
  mat4Identity(out);
  out[12] = x;
  out[13] = y;
  out[14] = z;
  return out;
}

export function mat4FromScale(
  out: Mat4,
  sx: number,
  sy: number,
  sz: number,
): Mat4 {
  out.fill(0);
  out[0] = sx;
  out[5] = sy;
  out[10] = sz;
  out[15] = 1;
  return out;
}

export function mat4FromRotationX(out: Mat4, rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  mat4Identity(out);
  out[5] = c;
  out[6] = s;
  out[9] = -s;
  out[10] = c;
  return out;
}

export function mat4FromRotationY(out: Mat4, rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  mat4Identity(out);
  out[0] = c;
  out[2] = -s;
  out[8] = s;
  out[10] = c;
  return out;
}

export function mat4FromRotationZ(out: Mat4, rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  mat4Identity(out);
  out[0] = c;
  out[1] = s;
  out[4] = -s;
  out[5] = c;
  return out;
}

export function mat4ComposeTRS(
  out: Mat4,
  pos: Vec3,
  rot: Vec3,
  scale: Vec3,
): Mat4 {
  const cx = Math.cos(rot[0]);
  const sx = Math.sin(rot[0]);
  const cy = Math.cos(rot[1]);
  const sy = Math.sin(rot[1]);
  const cz = Math.cos(rot[2]);
  const sz = Math.sin(rot[2]);

  // Rotation order: Y * X * Z
  const r00 = cy * cz + sy * sx * sz;
  const r01 = cx * sz;
  const r02 = -sy * cz + cy * sx * sz;

  const r10 = -cy * sz + sy * sx * cz;
  const r11 = cx * cz;
  const r12 = sy * sz + cy * sx * cz;

  const r20 = sy * cx;
  const r21 = -sx;
  const r22 = cy * cx;

  out[0] = r00 * scale[0];
  out[1] = r01 * scale[0];
  out[2] = r02 * scale[0];
  out[3] = 0;

  out[4] = r10 * scale[1];
  out[5] = r11 * scale[1];
  out[6] = r12 * scale[1];
  out[7] = 0;

  out[8] = r20 * scale[2];
  out[9] = r21 * scale[2];
  out[10] = r22 * scale[2];
  out[11] = 0;

  out[12] = pos[0];
  out[13] = pos[1];
  out[14] = pos[2];
  out[15] = 1;
  return out;
}

/**
 * Inverts a 4x4 column-major matrix via partial-pivoting Gauss-Jordan elimination.
 * Returns `true` when invertible, `false` for singular matrices.
 */
export function mat4Invert(out: Mat4, src: Mat4): boolean {
  // Build augmented row-major [A | I] in 4 rows x 8 cols
  for (let row = 0; row < 4; row += 1) {
    const base = row * 8;
    for (let col = 0; col < 4; col += 1) {
      INV_AUG[base + col] = src[col * 4 + row];
      INV_AUG[base + 4 + col] = row === col ? 1 : 0;
    }
  }

  for (let pivot = 0; pivot < 4; pivot += 1) {
    let bestRow = pivot;
    let bestAbs = Math.abs(INV_AUG[pivot * 8 + pivot]);
    for (let r = pivot + 1; r < 4; r += 1) {
      const candidate = Math.abs(INV_AUG[r * 8 + pivot]);
      if (candidate > bestAbs) {
        bestAbs = candidate;
        bestRow = r;
      }
    }

    if (bestAbs < 1e-12) {
      return false;
    }

    if (bestRow !== pivot) {
      for (let c = 0; c < 8; c += 1) {
        const tmp = INV_AUG[pivot * 8 + c];
        INV_AUG[pivot * 8 + c] = INV_AUG[bestRow * 8 + c];
        INV_AUG[bestRow * 8 + c] = tmp;
      }
    }

    const diag = INV_AUG[pivot * 8 + pivot];
    const invDiag = 1 / diag;
    for (let c = 0; c < 8; c += 1) {
      INV_AUG[pivot * 8 + c] *= invDiag;
    }

    for (let r = 0; r < 4; r += 1) {
      if (r === pivot) continue;
      const factor = INV_AUG[r * 8 + pivot];
      if (Math.abs(factor) < 1e-15) continue;
      for (let c = 0; c < 8; c += 1) {
        INV_AUG[r * 8 + c] -= factor * INV_AUG[pivot * 8 + c];
      }
    }
  }

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      out[col * 4 + row] = INV_AUG[row * 8 + 4 + col];
    }
  }
  return true;
}

export function transformPointMat4(m: Mat4, p: Vec3): Vec3 {
  const x = p[0];
  const y = p[1];
  const z = p[2];
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  const invW = Math.abs(w) > 1e-7 ? 1 / w : 1;
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) * invW,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) * invW,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) * invW,
  ];
}

export function transformDirMat4(m: Mat4, d: Vec3): Vec3 {
  const x = d[0];
  const y = d[1];
  const z = d[2];
  return [
    m[0] * x + m[4] * y + m[8] * z,
    m[1] * x + m[5] * y + m[9] * z,
    m[2] * x + m[6] * y + m[10] * z,
  ];
}

/* ============================================================================
 * Projection & Ray-Picking Helpers
 * ========================================================================== */

export function projectWorldToScreen(
  worldPos: Vec3,
  viewProj: Mat4,
  width: number,
  height: number,
): ScreenProjection {
  const x = worldPos[0];
  const y = worldPos[1];
  const z = worldPos[2];

  const clipX =
    viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
  const clipY =
    viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
  const clipZ =
    viewProj[2] * x + viewProj[6] * y + viewProj[10] * z + viewProj[14];
  const clipW =
    viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];

  if (clipW <= 1e-5) {
    return { x: -9999, y: -9999, ndcZ: 2, visible: false };
  }

  const ndcX = clipX / clipW;
  const ndcY = clipY / clipW;
  const ndcZ = clipZ / clipW;

  return {
    x: (ndcX * 0.5 + 0.5) * width,
    y: (0.5 - ndcY * 0.5) * height,
    ndcZ,
    visible: ndcZ >= -1 && ndcZ <= 1,
  };
}

export function buildScreenRay(
  localX: number,
  localY: number,
  width: number,
  height: number,
  invViewProj: Mat4,
): Ray3D {
  const ndcX = (localX / Math.max(width, 1)) * 2 - 1;
  const ndcY = 1 - (localY / Math.max(height, 1)) * 2;

  const nearPt = transformPointMat4(invViewProj, [ndcX, ndcY, -1]);
  const farPt = transformPointMat4(invViewProj, [ndcX, ndcY, 1]);
  const dir = vec3Normalize(vec3Sub(farPt, nearPt));

  return { origin: nearPt, dir };
}

export function intersectRaySphere(
  ray: Ray3D,
  center: Vec3,
  radius: number,
): number | null {
  const oc = vec3Sub(ray.origin, center);
  const b = vec3Dot(oc, ray.dir);
  const c = vec3Dot(oc, oc) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;

  const sqrtD = Math.sqrt(disc);
  const tNear = -b - sqrtD;
  if (tNear >= 0) return tNear;
  const tFar = -b + sqrtD;
  return tFar >= 0 ? tFar : null;
}

export function intersectRayAABB(
  ray: Ray3D,
  min: Vec3,
  max: Vec3,
): number | null {
  let tMin = -Infinity;
  let tMax = Infinity;

  for (let axis = 0; axis < 3; axis += 1) {
    const dir = ray.dir[axis];
    const orig = ray.origin[axis];
    if (Math.abs(dir) < 1e-8) {
      if (orig < min[axis] || orig > max[axis]) return null;
    } else {
      const invD = 1 / dir;
      let t1 = (min[axis] - orig) * invD;
      let t2 = (max[axis] - orig) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }
  }

  if (tMax < 0) return null;
  return tMin >= 0 ? tMin : tMax;
}

export function intersectRayOBB(
  worldRay: Ray3D,
  halfExtents: Vec3,
  invModel: Mat4,
): number | null {
  const localOrigin = transformPointMat4(invModel, worldRay.origin);
  const localDirRaw = transformDirMat4(invModel, worldRay.dir);
  const localDirLen = vec3Length(localDirRaw);
  if (localDirLen < 1e-8) return null;

  const localRay: Ray3D = {
    origin: localOrigin,
    dir: vec3Scale(localDirRaw, 1 / localDirLen),
  };

  const hitLocal = intersectRayAABB(
    localRay,
    [-halfExtents[0], -halfExtents[1], -halfExtents[2]],
    [halfExtents[0], halfExtents[1], halfExtents[2]],
  );
  if (hitLocal === null) return null;
  return hitLocal / localDirLen;
}

/* ============================================================================
 * Procedural Geometry Builders (with Analytical Barycentric Wireframe Coords)
 * ========================================================================== */

interface TriBuilder {
  positions: number[];
  normals: number[];
  barycentrics: number[];
}

function createTriBuilder(): TriBuilder {
  return { positions: [], normals: [], barycentrics: [] };
}

function pushTriangle(
  b: TriBuilder,
  a: Vec3,
  c: Vec3,
  d: Vec3,
  na?: Vec3,
  nc?: Vec3,
  nd?: Vec3,
): void {
  const faceN =
    na && nc && nd
      ? na
      : vec3Normalize(vec3Cross(vec3Sub(c, a), vec3Sub(d, a)));
  const n0 = na ?? faceN;
  const n1 = nc ?? faceN;
  const n2 = nd ?? faceN;

  b.positions.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  b.normals.push(n0[0], n0[1], n0[2], n1[0], n1[1], n1[2], n2[0], n2[1], n2[2]);
  b.barycentrics.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
}

function finalizeGeometry(b: TriBuilder): IGeometryBuffers {
  const vertexCount = b.positions.length / 3;
  const indices = new Uint16Array(vertexCount);
  for (let i = 0; i < vertexCount; i += 1) {
    indices[i] = i;
  }
  return {
    positions: new Float32Array(b.positions),
    normals: new Float32Array(b.normals),
    barycentrics: new Float32Array(b.barycentrics),
    indices,
    vertexCount,
    triangleCount: vertexCount / 3,
  };
}

/**
 * Builds a geodesic subdivided icosahedron sphere.
 * - `subdivisions = 2` produces 320 crisp geodesic triangles (960 verts).
 * - `subdivisions = 1` produces 80 triangles (240 verts) for orbiting nodes.
 */
export function buildGeodesicSphereGeometry(
  radius: number,
  subdivisions: number,
  flatShaded = false,
): IGeometryBuffers {
  const phi = (1 + Math.sqrt(5)) * 0.5;
  const rawVerts: Vec3[] = [
    [-1, phi, 0],
    [1, phi, 0],
    [-1, -phi, 0],
    [1, -phi, 0],
    [0, -1, phi],
    [0, 1, phi],
    [0, -1, -phi],
    [0, 1, -phi],
    [phi, 0, -1],
    [phi, 0, 1],
    [-phi, 0, -1],
    [-phi, 0, 1],
  ].map((v) => vec3Normalize(v as Vec3));

  let faces: Array<[Vec3, Vec3, Vec3]> = [
    [rawVerts[0], rawVerts[11], rawVerts[5]],
    [rawVerts[0], rawVerts[5], rawVerts[1]],
    [rawVerts[0], rawVerts[1], rawVerts[7]],
    [rawVerts[0], rawVerts[7], rawVerts[10]],
    [rawVerts[0], rawVerts[10], rawVerts[11]],
    [rawVerts[1], rawVerts[5], rawVerts[9]],
    [rawVerts[5], rawVerts[11], rawVerts[4]],
    [rawVerts[11], rawVerts[10], rawVerts[2]],
    [rawVerts[10], rawVerts[7], rawVerts[6]],
    [rawVerts[7], rawVerts[1], rawVerts[8]],
    [rawVerts[3], rawVerts[9], rawVerts[4]],
    [rawVerts[3], rawVerts[4], rawVerts[2]],
    [rawVerts[3], rawVerts[2], rawVerts[6]],
    [rawVerts[3], rawVerts[6], rawVerts[8]],
    [rawVerts[3], rawVerts[8], rawVerts[9]],
    [rawVerts[4], rawVerts[9], rawVerts[5]],
    [rawVerts[2], rawVerts[4], rawVerts[11]],
    [rawVerts[6], rawVerts[2], rawVerts[10]],
    [rawVerts[8], rawVerts[6], rawVerts[7]],
    [rawVerts[9], rawVerts[8], rawVerts[1]],
  ];

  const midpoint = (a: Vec3, b: Vec3): Vec3 =>
    vec3Normalize([
      (a[0] + b[0]) * 0.5,
      (a[1] + b[1]) * 0.5,
      (a[2] + b[2]) * 0.5,
    ]);

  for (let s = 0; s < subdivisions; s += 1) {
    const next: Array<[Vec3, Vec3, Vec3]> = [];
    for (const [v0, v1, v2] of faces) {
      const m01 = midpoint(v0, v1);
      const m12 = midpoint(v1, v2);
      const m20 = midpoint(v2, v0);
      next.push([v0, m01, m20]);
      next.push([v1, m12, m01]);
      next.push([v2, m20, m12]);
      next.push([m01, m12, m20]);
    }
    faces = next;
  }

  const builder = createTriBuilder();
  for (const [n0, n1, n2] of faces) {
    const p0 = vec3Scale(n0, radius);
    const p1 = vec3Scale(n1, radius);
    const p2 = vec3Scale(n2, radius);
    if (flatShaded) {
      pushTriangle(builder, p0, p1, p2);
    } else {
      pushTriangle(builder, p0, p1, p2, n0, n1, n2);
    }
  }
  return finalizeGeometry(builder);
}

/**
 * Builds an octagonal chamfered architectural plate centered at the origin.
 * Clean bevel edges catch directional specular highlights nicely in PBR-lite mode
 * and stay razor sharp in barycentric CAD wireframe mode.
 */
export function buildBeveledPlateGeometry(
  width: number,
  height: number,
  depth: number,
  bevel = 0.08,
): IGeometryBuffers {
  const hx = width * 0.5;
  const hy = height * 0.5;
  const hz = depth * 0.5;
  const b = Math.min(bevel, hx * 0.35, hz * 0.35, hy * 0.45);
  const bx = hx - b;
  const bz = hz - b;
  const iy = hy - b * 0.7;

  // 8-point chamfered octagon perimeter in XZ (CCW from top)
  const makeLoop = (rx: number, rz: number, y: number): Vec3[] => [
    [-rx + b, y, -rz],
    [rx - b, y, -rz],
    [rx, y, -rz + b],
    [rx, y, rz - b],
    [rx - b, y, rz],
    [-rx + b, y, rz],
    [-rx, y, rz - b],
    [-rx, y, -rz + b],
  ];

  const topInner = makeLoop(bx, bz, hy);
  const topOuter = makeLoop(hx, hz, iy);
  const botOuter = makeLoop(hx, hz, -iy);
  const botInner = makeLoop(bx, bz, -hy);

  const builder = createTriBuilder();
  const topCenter: Vec3 = [0, hy, 0];
  const botCenter: Vec3 = [0, -hy, 0];

  const pushQuad = (q0: Vec3, q1: Vec3, q2: Vec3, q3: Vec3) => {
    pushTriangle(builder, q0, q1, q2);
    pushTriangle(builder, q0, q2, q3);
  };

  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8;

    // Top cap (+Y normal)
    pushTriangle(
      builder,
      topCenter,
      topInner[next],
      topInner[i],
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    );

    // Upper chamfer bevel
    pushQuad(topInner[i], topInner[next], topOuter[next], topOuter[i]);

    // Vertical side wall
    pushQuad(topOuter[i], topOuter[next], botOuter[next], botOuter[i]);

    // Lower chamfer bevel
    pushQuad(botOuter[i], botOuter[next], botInner[next], botInner[i]);

    // Bottom cap (-Y normal)
    pushTriangle(
      builder,
      botCenter,
      botInner[i],
      botInner[next],
      [0, -1, 0],
      [0, -1, 0],
      [0, -1, 0],
    );
  }

  return finalizeGeometry(builder);
}

/**
 * Builds a sleek architectural torus ring for the 5 internal Code & Cafe stack layers.
 */
export function buildTorusGeometry(
  majorRadius: number,
  minorRadius: number,
  radialSegments = 36,
  tubularSegments = 10,
): IGeometryBuffers {
  const builder = createTriBuilder();

  const ringPoint = (u: number, v: number): { pos: Vec3; norm: Vec3 } => {
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const cv = Math.cos(v);
    const sv = Math.sin(v);
    const r = majorRadius + minorRadius * cv;
    return {
      pos: [r * cu, minorRadius * sv, r * su],
      norm: [cv * cu, sv, cv * su],
    };
  };

  for (let i = 0; i < radialSegments; i += 1) {
    const u0 = (i / radialSegments) * Math.PI * 2;
    const u1 = ((i + 1) / radialSegments) * Math.PI * 2;
    for (let j = 0; j < tubularSegments; j += 1) {
      const v0 = (j / tubularSegments) * Math.PI * 2;
      const v1 = ((j + 1) / tubularSegments) * Math.PI * 2;

      const p00 = ringPoint(u0, v0);
      const p10 = ringPoint(u1, v0);
      const p11 = ringPoint(u1, v1);
      const p01 = ringPoint(u0, v1);

      pushTriangle(
        builder,
        p00.pos,
        p10.pos,
        p11.pos,
        p00.norm,
        p10.norm,
        p11.norm,
      );
      pushTriangle(
        builder,
        p00.pos,
        p11.pos,
        p01.pos,
        p00.norm,
        p11.norm,
        p01.norm,
      );
    }
  }

  return finalizeGeometry(builder);
}

/**
 * Builds a sharp 8-face octahedron used for GPU-instanced data packets.
 */
export function buildOctahedronGeometry(radius = 0.055): IGeometryBuffers {
  const top: Vec3 = [0, radius * 1.35, 0];
  const bot: Vec3 = [0, -radius * 1.35, 0];
  const xp: Vec3 = [radius, 0, 0];
  const xm: Vec3 = [-radius, 0, 0];
  const zp: Vec3 = [0, 0, radius];
  const zm: Vec3 = [0, 0, -radius];

  const builder = createTriBuilder();
  pushTriangle(builder, top, zp, xp);
  pushTriangle(builder, top, xp, zm);
  pushTriangle(builder, top, zm, xm);
  pushTriangle(builder, top, xm, zp);

  pushTriangle(builder, bot, xp, zp);
  pushTriangle(builder, bot, zm, xp);
  pushTriangle(builder, bot, xm, zm);
  pushTriangle(builder, bot, zp, xm);

  return finalizeGeometry(builder);
}

/**
 * Builds a vertical cylinder/conduit tube along the Y axis centered at origin.
 */
export function buildCylinderGeometry(
  radius: number,
  height: number,
  segments = 12,
): IGeometryBuffers {
  const builder = createTriBuilder();
  const hy = height * 0.5;

  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const t0: Vec3 = [c0 * radius, hy, s0 * radius];
    const t1: Vec3 = [c1 * radius, hy, s1 * radius];
    const b0: Vec3 = [c0 * radius, -hy, s0 * radius];
    const b1: Vec3 = [c1 * radius, -hy, s1 * radius];
    const n0: Vec3 = [c0, 0, s0];
    const n1: Vec3 = [c1, 0, s1];

    pushTriangle(builder, t0, t1, b1, n0, n1, n1);
    pushTriangle(builder, t0, b1, b0, n0, n1, n0);
  }

  return finalizeGeometry(builder);
}

/**
 * Builds an analytical XZ floor plane centered at (0, floorY, 0).
 */
export function buildFloorQuadGeometry(
  halfExtent: number,
  floorY: number,
): IGeometryBuffers {
  const builder = createTriBuilder();
  const p0: Vec3 = [-halfExtent, floorY, -halfExtent];
  const p1: Vec3 = [halfExtent, floorY, -halfExtent];
  const p2: Vec3 = [halfExtent, floorY, halfExtent];
  const p3: Vec3 = [-halfExtent, floorY, halfExtent];
  const up: Vec3 = [0, 1, 0];

  pushTriangle(builder, p0, p3, p2, up, up, up);
  pushTriangle(builder, p0, p2, p1, up, up, up);
  return finalizeGeometry(builder);
}
