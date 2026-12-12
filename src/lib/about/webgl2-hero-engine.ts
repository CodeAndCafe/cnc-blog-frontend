import {
  type IGeometryBuffers,
  type Mat4,
  type Vec3,
  buildFloorQuadGeometry,
  buildGeodesicSphereGeometry,
  buildOctahedronGeometry,
  buildScreenRay,
  buildTorusGeometry,
  createMat4,
  intersectRaySphere,
  mat4ComposeTRS,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectWorldToScreen,
  vec3CubicBezier,
} from '@/lib/about/math3d';

export type HeroRenderMode = 'solid' | 'wireframe' | 'points';
export type HeroNodeId = 'core' | 'phuoc' | 'nguyen' | 'hieu';

export interface HeroNodeAnchor {
  id: HeroNodeId;
  x: number;
  y: number;
  visible: boolean;
  depth: number;
}

export interface HeroTelemetrySnapshot {
  fps: number;
  frameMs: number;
  verts: number;
  tris: number;
  drawCalls: number;
  rendererLabel: 'WebGL2' | 'Canvas2D 3D';
  dpr: number;
  azimuthDeg: number;
  elevationDeg: number;
}

export interface IHeroEngine {
  setMode(mode: HeroRenderMode): void;
  setTheme(isDark: boolean): void;
  setSelectedNode(id: HeroNodeId | null): void;
  setHoveredNode(id: HeroNodeId | null): void;
  setScrollProgress(p: number): void;
  orbitDelta(dAzimuthRad: number, dElevationRad: number): void;
  zoomBy(delta: number): void;
  resetCamera(): void;
  pickAt(localX: number, localY: number): HeroNodeId | null;
  resize(width: number, height: number, dpr: number): void;
  renderFrame(dtSec: number, animate: boolean): void;
  getTelemetry(): HeroTelemetrySnapshot;
  getAnchors(): HeroNodeAnchor[];
  dispose(): void;
}

export interface EngineerOrbitSpec {
  id: Exclude<HeroNodeId, 'core'>;
  angleOffset: number;
  lightRgb: [number, number, number];
  darkRgb: [number, number, number];
  lightHex: string;
  darkHex: string;
}

// Strictly equal size, radius, and amplitude for all 3 engineers spaced 120 deg apart.
export const HERO_ENGINEERS: readonly EngineerOrbitSpec[] = [
  {
    id: 'phuoc',
    angleOffset: 0.28,
    lightRgb: [0.412, 0.255, 0.776], // #6941c6
    darkRgb: [0.714, 0.573, 0.965], // #b692f6
    lightHex: '#6941c6',
    darkHex: '#b692f6',
  },
  {
    id: 'nguyen',
    angleOffset: 0.28 + (Math.PI * 2) / 3,
    lightRgb: [0.008, 0.416, 0.635], // #026aa2
    darkRgb: [0.22, 0.741, 0.973], // #38bdf8
    lightHex: '#026aa2',
    darkHex: '#38bdf8',
  },
  {
    id: 'hieu',
    angleOffset: 0.28 + (Math.PI * 4) / 3,
    lightRgb: [0.722, 0.176, 0.031], // #b82d08
    darkRgb: [0.984, 0.573, 0.235], // #fb923c
    lightHex: '#b82d08',
    darkHex: '#fb923c',
  },
] as const;

export const HERO_CORE_POS: Vec3 = [0, 0.14, 0];
export const HERO_CORE_RADIUS = 0.84;
export const HERO_ENGINEER_ORBIT_RADIUS = 2.26;
export const HERO_ENGINEER_NODE_RADIUS = 0.34;
export const HERO_FLOOR_Y = -1.62;

export const HERO_STACK_RINGS: ReadonlyArray<{
  name: string;
  radius: number;
  tiltX: number;
  tiltZ: number;
  speed: number;
  lightRgb: [number, number, number];
  darkRgb: [number, number, number];
}> = [
  {
    name: 'TanStack Web',
    radius: 1.06,
    tiltX: 0.48,
    tiltZ: 0.22,
    speed: 0.32,
    lightRgb: [0.412, 0.255, 0.776],
    darkRgb: [0.686, 0.545, 0.969],
  },
  {
    name: 'Lynx Mobile',
    radius: 1.18,
    tiltX: -0.58,
    tiltZ: 0.42,
    speed: -0.26,
    lightRgb: [0.208, 0.22, 0.804],
    darkRgb: [0.506, 0.549, 0.973],
  },
  {
    name: 'Rust Axum',
    radius: 1.3,
    tiltX: 0.24,
    tiltZ: -0.62,
    speed: 0.21,
    lightRgb: [0.722, 0.176, 0.031],
    darkRgb: [0.984, 0.573, 0.235],
  },
  {
    name: 'SSE/WS Bus',
    radius: 1.42,
    tiltX: -0.34,
    tiltZ: -0.36,
    speed: -0.18,
    lightRgb: [0.008, 0.416, 0.635],
    darkRgb: [0.22, 0.741, 0.973],
  },
  {
    name: 'PostgreSQL 18',
    radius: 1.54,
    tiltX: 0.72,
    tiltZ: 0.14,
    speed: 0.15,
    lightRgb: [0.008, 0.478, 0.282],
    darkRgb: [0.204, 0.827, 0.6],
  },
];

export interface PacketSeed {
  busIndex: number; // 0..2 radial to core, 3..5 triangle perimeter
  phase: number;
  speed: number;
  direction: 1 | -1;
  archSign: number;
  scale: number;
}

export function createPacketSeeds(count: number): PacketSeed[] {
  const seeds: PacketSeed[] = [];
  for (let i = 0; i < count; i += 1) {
    const busIndex = i % 6;
    const phase = (((i * 0.61803398875) % 1) + 1) % 1;
    const speed = 0.22 + ((i * 17) % 19) * 0.012;
    const direction: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const archSign = i % 3 === 0 ? 1 : -1;
    const scale = 0.72 + ((i * 13) % 7) * 0.09;
    seeds.push({ busIndex, phase, speed, direction, archSign, scale });
  }
  return seeds;
}

export function computeEngineerPositions(
  elapsed: number,
): Record<Exclude<HeroNodeId, 'core'>, Vec3> {
  const drift = elapsed * 0.16;
  const out = {} as Record<Exclude<HeroNodeId, 'core'>, Vec3>;
  for (let i = 0; i < HERO_ENGINEERS.length; i += 1) {
    const spec = HERO_ENGINEERS[i];
    const angle = spec.angleOffset + drift;
    const bob = Math.sin(elapsed * 0.85 + (i * Math.PI * 2) / 3) * 0.09;
    out[spec.id] = [
      Math.cos(angle) * HERO_ENGINEER_ORBIT_RADIUS,
      HERO_CORE_POS[1] + bob,
      Math.sin(angle) * HERO_ENGINEER_ORBIT_RADIUS,
    ];
  }
  return out;
}

export function evaluateBusPacketPosition(
  seed: PacketSeed,
  elapsed: number,
  engPos: Record<Exclude<HeroNodeId, 'core'>, Vec3>,
  out: Vec3,
): number {
  const rawT = (seed.phase + elapsed * seed.speed) % 1;
  const t = seed.direction === 1 ? rawT : 1 - rawT;

  let p0: Vec3;
  let p3: Vec3;
  let colorIdx = 0;

  if (seed.busIndex < 3) {
    const eng = HERO_ENGINEERS[seed.busIndex];
    colorIdx = seed.busIndex;
    p0 = engPos[eng.id];
    p3 = HERO_CORE_POS;
  } else {
    const aIdx = seed.busIndex - 3;
    const bIdx = (aIdx + 1) % 3;
    colorIdx = aIdx;
    p0 = engPos[HERO_ENGINEERS[aIdx].id];
    p3 = engPos[HERO_ENGINEERS[bIdx].id];
  }

  const midX = (p0[0] + p3[0]) * 0.5;
  const midY = (p0[1] + p3[1]) * 0.5;
  const midZ = (p0[2] + p3[2]) * 0.5;
  const archY = seed.busIndex < 3 ? 0.54 * seed.archSign : 0.34 * seed.archSign;

  const p1: Vec3 = [
    p0[0] * 0.68 + midX * 0.32,
    p0[1] * 0.65 + (midY + archY) * 0.35,
    p0[2] * 0.68 + midZ * 0.32,
  ];
  const p2: Vec3 = [
    p3[0] * 0.68 + midX * 0.32,
    p3[1] * 0.65 + (midY + archY) * 0.35,
    p3[2] * 0.68 + midZ * 0.32,
  ];

  vec3CubicBezier(p0, p1, p2, p3, t, out);
  return colorIdx;
}

/* ============================================================================
 * GLSL ES 3.00 Shaders
 * ========================================================================== */

const MESH_VERTEX_SHADER = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec3 aBary;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uScroll;
uniform float uMode; // 0.0 = solid, 1.0 = wireframe, 2.0 = points
uniform float uPointSize;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vBary;
out float vPulse;

void main() {
  vec3 pos = aPos;
  if (uMode > 1.5) {
    float wave = sin(pos.x * 3.8 + uTime * 2.1 + uScroll * 4.5) *
                 cos(pos.z * 3.4 - uTime * 1.7) * 0.045;
    pos += aNorm * wave;
  }
  vec4 world = uModel * vec4(pos, 1.0);
  vWorldPos = world.xyz;
  vWorldNorm = normalize(mat3(uModel) * aNorm);
  vBary = aBary;
  vPulse = 0.5 + 0.5 * sin(uTime * 2.4 + pos.y * 5.0);
  gl_Position = uViewProj * world;
  if (uMode > 1.5) {
    float depthScale = clamp(7.2 / max(gl_Position.w, 1.2), 0.65, 2.2);
    gl_PointSize = uPointSize * depthScale;
  }
}
`;

const MESH_FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vBary;
in float vPulse;

uniform vec3 uCamPos;
uniform vec3 uBaseColor;
uniform vec3 uRimColor;
uniform vec3 uBgColor;
uniform float uHighlight;
uniform float uOpacity;
uniform float uIsDark;
uniform float uMode; // 0.0 = solid, 1.0 = wireframe, 2.0 = points

out vec4 fragColor;

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.8);

  if (uMode > 1.5) {
    // Hex/circular analytical SDF point sprite
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    vec2 q = abs(p);
    float hexDist = max(q.x * 0.866025 + q.y * 0.5, q.y);
    if (hexDist > 0.92) discard;
    float core = smoothstep(0.92, 0.25, hexDist);
    float ring = smoothstep(0.92, 0.72, hexDist) - smoothstep(0.72, 0.55, hexDist);
    vec3 col = mix(uBaseColor, uRimColor, 0.42 + 0.35 * vPulse + uHighlight * 0.25);
    col += ring * uRimColor * 0.5;
    float alpha = clamp((core * 0.85 + ring * 0.45) * uOpacity, 0.0, 1.0);
    fragColor = vec4(col, alpha);
    return;
  }

  if (uMode > 0.5) {
    // Single-pass analytical barycentric CAD wireframe via fwidth()
    vec3 d = fwidth(vBary);
    vec3 a3 = smoothstep(vec3(0.0), d * (1.35 + uHighlight * 0.55), vBary);
    float edgeFactor = 1.0 - min(min(a3.x, a3.y), a3.z);

    vec3 wireColor = mix(uBaseColor, uRimColor, 0.35 + fresnel * 0.45 + uHighlight * 0.3);
    vec3 fillCol = mix(uBgColor, uBaseColor, uIsDark > 0.5 ? 0.14 : 0.1);
    vec3 col = mix(fillCol, wireColor, edgeFactor);
    float alpha = clamp(mix(uIsDark > 0.5 ? 0.18 : 0.12, 0.96, edgeFactor) * uOpacity, 0.0, 1.0);
    fragColor = vec4(col, alpha);
    return;
  }

  // Mode 0: Studio PBR-lite dual directional lights + Blinn-Phong + Fresnel rim
  vec3 L1 = normalize(vec3(0.55, 0.82, 0.62));
  vec3 L2 = normalize(vec3(-0.72, 0.28, -0.58));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);

  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), 42.0);
  float spec2 = pow(max(dot(N, H2), 0.0), 22.0);

  vec3 skyCol = uIsDark > 0.5 ? vec3(0.16, 0.22, 0.38) : vec3(0.84, 0.88, 0.96);
  vec3 groundCol = uIsDark > 0.5 ? vec3(0.05, 0.07, 0.14) : vec3(0.62, 0.66, 0.76);
  vec3 hemi = mix(groundCol, skyCol, N.y * 0.5 + 0.5);

  vec3 keyTint = uIsDark > 0.5 ? vec3(1.0, 0.98, 0.95) : vec3(1.0, 0.99, 0.97);
  vec3 fillTint = uIsDark > 0.5 ? vec3(0.45, 0.65, 1.0) : vec3(0.55, 0.68, 0.95);

  vec3 lit = uBaseColor * (hemi * (uIsDark > 0.5 ? 0.55 : 0.42) + diff1 * 0.78 * keyTint + diff2 * 0.34 * fillTint);
  lit += spec1 * mix(vec3(1.0), uRimColor, 0.35) * (uIsDark > 0.5 ? 0.52 : 0.44);
  lit += spec2 * fillTint * 0.18;
  lit += fresnel * uRimColor * (0.48 + uHighlight * 0.55);
  lit += uBaseColor * uHighlight * 0.24;

  // Subtle radial aerial perspective blend
  float dist = length(uCamPos - vWorldPos);
  float fog = smoothstep(8.0, 15.5, dist);
  vec3 finalCol = mix(lit, uBgColor, fog * 0.45);
  fragColor = vec4(finalCol, uOpacity);
}
`;

const INSTANCED_PACKET_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 3) in vec3 aInstPos;
layout(location = 4) in float aInstScale;
layout(location = 5) in vec3 aInstColor;

uniform mat4 uViewProj;
uniform float uTime;

out vec3 vColor;
out vec3 vNorm;
out vec3 vWorldPos;

void main() {
  float spin = uTime * 3.2 + aInstPos.x * 2.5 + aInstPos.z * 2.5;
  float c = cos(spin);
  float s = sin(spin);
  vec3 spun = vec3(aPos.x * c - aPos.z * s, aPos.y, aPos.x * s + aPos.z * c);
  vec3 spunNorm = vec3(aNorm.x * c - aNorm.z * s, aNorm.y, aNorm.x * s + aNorm.z * c);

  vec3 worldPos = aInstPos + spun * aInstScale;
  vWorldPos = worldPos;
  vColor = aInstColor;
  vNorm = normalize(spunNorm);
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const INSTANCED_PACKET_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vColor;
in vec3 vNorm;
in vec3 vWorldPos;

uniform vec3 uCamPos;
uniform float uIsDark;

out vec4 fragColor;

void main() {
  vec3 L = normalize(vec3(0.5, 0.9, 0.4));
  vec3 V = normalize(uCamPos - vWorldPos);
  float diff = max(dot(vNorm, L), 0.0);
  float fresnel = pow(1.0 - max(dot(vNorm, V), 0.0), 2.0);
  vec3 col = vColor * (0.62 + diff * 0.55) + vec3(1.0) * fresnel * (uIsDark > 0.5 ? 0.55 : 0.25);
  fragColor = vec4(col, uIsDark > 0.5 ? 0.95 : 0.9);
}
`;

const FLOOR_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;

uniform mat4 uViewProj;

out vec3 vWorldPos;

void main() {
  vWorldPos = aPos;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const FLOOR_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vWorldPos;

uniform vec3 uGridMajor;
uniform vec3 uGridMinor;
uniform vec3 uBgColor;
uniform float uIsDark;

out vec4 fragColor;

float gridLine(vec2 coord, float lineWidth) {
  vec2 deriv = max(fwidth(coord), vec2(0.0001));
  vec2 grid = abs(fract(coord - 0.5) - 0.5) / deriv;
  float line = min(grid.x, grid.y);
  return 1.0 - min(line / lineWidth, 1.0);
}

void main() {
  vec2 xz = vWorldPos.xz;
  float r = length(xz);
  float radialFade = 1.0 - smoothstep(2.6, 8.2, r);
  if (radialFade <= 0.005) discard;

  float minor = gridLine(xz * 1.6, 1.05) * (uIsDark > 0.5 ? 0.28 : 0.22);
  float major = gridLine(xz * 0.4, 1.35) * (uIsDark > 0.5 ? 0.56 : 0.44);

  // Subtle concentric telemetry rings on floor under core & engineer orbit
  float ringCore = 1.0 - smoothstep(0.0, max(fwidth(r) * 1.8, 0.025), abs(r - 0.95));
  float ringOrbit = 1.0 - smoothstep(0.0, max(fwidth(r) * 2.0, 0.03), abs(r - 2.26));

  float intensity = clamp(minor + major + ringCore * 0.34 + ringOrbit * 0.46, 0.0, 1.0);
  vec3 col = mix(uGridMinor, uGridMajor, clamp(major + ringOrbit * 0.8, 0.0, 1.0));
  float alpha = intensity * radialFade * (uIsDark > 0.5 ? 0.72 : 0.62);
  if (alpha <= 0.005) discard;

  fragColor = vec4(mix(uBgColor, col, 0.92), alpha);
}
`;

/* ============================================================================
 * WebGL2 Helpers & Engine Implementation
 * ========================================================================== */

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function linkProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

interface MeshGpuHandle {
  vao: WebGLVertexArrayObject;
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  baryBuf: WebGLBuffer;
  idxBuf: WebGLBuffer;
  vertexCount: number;
  triangleCount: number;
  indexCount: number;
}

function uploadMesh(
  gl: WebGL2RenderingContext,
  geom: IGeometryBuffers,
): MeshGpuHandle | null {
  const vao = gl.createVertexArray();
  const posBuf = gl.createBuffer();
  const normBuf = gl.createBuffer();
  const baryBuf = gl.createBuffer();
  const idxBuf = gl.createBuffer();
  if (!vao || !posBuf || !normBuf || !baryBuf || !idxBuf) {
    return null;
  }

  gl.bindVertexArray(vao);

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geom.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geom.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, baryBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geom.barycentrics, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);

  return {
    vao,
    posBuf,
    normBuf,
    baryBuf,
    idxBuf,
    vertexCount: geom.vertexCount,
    triangleCount: geom.triangleCount,
    indexCount: geom.indices.length,
  };
}

function deleteMesh(gl: WebGL2RenderingContext, m: MeshGpuHandle | null): void {
  if (!m) return;
  gl.deleteVertexArray(m.vao);
  gl.deleteBuffer(m.posBuf);
  gl.deleteBuffer(m.normBuf);
  gl.deleteBuffer(m.baryBuf);
  gl.deleteBuffer(m.idxBuf);
}

const DEFAULT_AZIMUTH = 0.42;
const DEFAULT_ELEVATION = 0.34;
const DEFAULT_DISTANCE = 6.45;

export function createWebGL2HeroEngine(
  canvas: HTMLCanvasElement,
  initialDark: boolean,
): IHeroEngine | null {
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    depth: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;

  const meshProg = linkProgram(gl, MESH_VERTEX_SHADER, MESH_FRAGMENT_SHADER);
  const packetProg = linkProgram(
    gl,
    INSTANCED_PACKET_VERTEX_SHADER,
    INSTANCED_PACKET_FRAGMENT_SHADER,
  );
  const floorProg = linkProgram(gl, FLOOR_VERTEX_SHADER, FLOOR_FRAGMENT_SHADER);

  if (!meshProg || !packetProg || !floorProg) {
    if (meshProg) gl.deleteProgram(meshProg);
    if (packetProg) gl.deleteProgram(packetProg);
    if (floorProg) gl.deleteProgram(floorProg);
    return null;
  }

  // Build procedural meshes
  const coreMesh = uploadMesh(
    gl,
    buildGeodesicSphereGeometry(HERO_CORE_RADIUS, 2, false),
  );
  const nodeMesh = uploadMesh(
    gl,
    buildGeodesicSphereGeometry(HERO_ENGINEER_NODE_RADIUS, 1, false),
  );
  const nodeGimbalMesh = uploadMesh(gl, buildTorusGeometry(0.49, 0.015, 28, 8));
  const stackRingMeshes = HERO_STACK_RINGS.map((ring) =>
    uploadMesh(gl, buildTorusGeometry(ring.radius, 0.017, 40, 8)),
  );
  const floorMesh = uploadMesh(gl, buildFloorQuadGeometry(9.0, HERO_FLOOR_Y));

  const packetGeom = buildOctahedronGeometry(0.052);
  const isLowPower =
    (typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4) ||
    (typeof window !== 'undefined' && window.innerWidth < 768);
  const packetCount = isLowPower ? 96 : 204;
  const packetSeeds = createPacketSeeds(packetCount);

  // Interleaved per-instance data: pos(3) + scale(1) + color(3) = 7 floats
  const instanceStrideFloats = 7;
  const instanceData = new Float32Array(packetCount * instanceStrideFloats);

  const packetVao = gl.createVertexArray();
  const packetPosBuf = gl.createBuffer();
  const packetNormBuf = gl.createBuffer();
  const packetIdxBuf = gl.createBuffer();
  const packetInstBuf = gl.createBuffer();

  if (
    !coreMesh ||
    !nodeMesh ||
    !nodeGimbalMesh ||
    !floorMesh ||
    stackRingMeshes.some((r) => !r) ||
    !packetVao ||
    !packetPosBuf ||
    !packetNormBuf ||
    !packetIdxBuf ||
    !packetInstBuf
  ) {
    deleteMesh(gl, coreMesh);
    deleteMesh(gl, nodeMesh);
    deleteMesh(gl, nodeGimbalMesh);
    deleteMesh(gl, floorMesh);
    stackRingMeshes.forEach((m) => deleteMesh(gl, m));
    gl.deleteProgram(meshProg);
    gl.deleteProgram(packetProg);
    gl.deleteProgram(floorProg);
    return null;
  }

  gl.bindVertexArray(packetVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, packetPosBuf);
  gl.bufferData(gl.ARRAY_BUFFER, packetGeom.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, packetNormBuf);
  gl.bufferData(gl.ARRAY_BUFFER, packetGeom.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, packetIdxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, packetGeom.indices, gl.STATIC_DRAW);

  gl.bindBuffer(gl.ARRAY_BUFFER, packetInstBuf);
  gl.bufferData(gl.ARRAY_BUFFER, instanceData.byteLength, gl.DYNAMIC_DRAW);

  const strideBytes = instanceStrideFloats * 4;
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 3, gl.FLOAT, false, strideBytes, 0);
  gl.vertexAttribDivisor(3, 1);

  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 1, gl.FLOAT, false, strideBytes, 12);
  gl.vertexAttribDivisor(4, 1);

  gl.enableVertexAttribArray(5);
  gl.vertexAttribPointer(5, 3, gl.FLOAT, false, strideBytes, 16);
  gl.vertexAttribDivisor(5, 1);

  gl.bindVertexArray(null);

  // Uniform locations
  const uMesh = {
    model: gl.getUniformLocation(meshProg, 'uModel'),
    viewProj: gl.getUniformLocation(meshProg, 'uViewProj'),
    time: gl.getUniformLocation(meshProg, 'uTime'),
    scroll: gl.getUniformLocation(meshProg, 'uScroll'),
    mode: gl.getUniformLocation(meshProg, 'uMode'),
    pointSize: gl.getUniformLocation(meshProg, 'uPointSize'),
    camPos: gl.getUniformLocation(meshProg, 'uCamPos'),
    baseColor: gl.getUniformLocation(meshProg, 'uBaseColor'),
    rimColor: gl.getUniformLocation(meshProg, 'uRimColor'),
    bgColor: gl.getUniformLocation(meshProg, 'uBgColor'),
    highlight: gl.getUniformLocation(meshProg, 'uHighlight'),
    opacity: gl.getUniformLocation(meshProg, 'uOpacity'),
    isDark: gl.getUniformLocation(meshProg, 'uIsDark'),
  };

  const uPacket = {
    viewProj: gl.getUniformLocation(packetProg, 'uViewProj'),
    time: gl.getUniformLocation(packetProg, 'uTime'),
    camPos: gl.getUniformLocation(packetProg, 'uCamPos'),
    isDark: gl.getUniformLocation(packetProg, 'uIsDark'),
  };

  const uFloor = {
    viewProj: gl.getUniformLocation(floorProg, 'uViewProj'),
    gridMajor: gl.getUniformLocation(floorProg, 'uGridMajor'),
    gridMinor: gl.getUniformLocation(floorProg, 'uGridMinor'),
    bgColor: gl.getUniformLocation(floorProg, 'uBgColor'),
    isDark: gl.getUniformLocation(floorProg, 'uIsDark'),
  };

  const readThemeBgRgb = (dark: boolean): [number, number, number] => {
    const fallback: [number, number, number] = dark
      ? [0.027, 0.031, 0.047]
      : [0.949, 0.949, 0.969];
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return fallback;
    }
    const raw = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue('--surface-page')
      .trim();
    const hexMatch = /^#([0-9a-f]{6})$/i.exec(raw);
    if (hexMatch) {
      const hex = hexMatch[1];
      return [
        parseInt(hex.slice(0, 2), 16) / 255,
        parseInt(hex.slice(2, 4), 16) / 255,
        parseInt(hex.slice(4, 6), 16) / 255,
      ];
    }
    const rgbMatch = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(raw);
    if (rgbMatch) {
      return [
        Number(rgbMatch[1]) / 255,
        Number(rgbMatch[2]) / 255,
        Number(rgbMatch[3]) / 255,
      ];
    }
    return fallback;
  };

  // State
  let mode: HeroRenderMode = 'solid';
  let isDark = initialDark;
  let themeBgColor: [number, number, number] = readThemeBgRgb(initialDark);
  let selectedNode: HeroNodeId | null = null;
  let hoveredNode: HeroNodeId | null = null;
  let scrollProgress = 0;
  let smoothScroll = 0;

  let width = 800;
  let height = 500;
  let dpr = 1;

  let targetAzimuth = DEFAULT_AZIMUTH;
  let targetElevation = DEFAULT_ELEVATION;
  let targetDistance = DEFAULT_DISTANCE;
  let azimuth = DEFAULT_AZIMUTH;
  let elevation = DEFAULT_ELEVATION;
  let distance = DEFAULT_DISTANCE;

  let elapsed = 0;
  let disposed = false;

  // Scratch matrices
  const projMat: Mat4 = createMat4();
  const viewMat: Mat4 = createMat4();
  const viewProjMat: Mat4 = createMat4();
  const invViewProjMat: Mat4 = createMat4();
  const modelMat: Mat4 = createMat4();
  const packetTmpPos: Vec3 = [0, 0, 0];

  let latestEngPos = computeEngineerPositions(0);
  const anchors: HeroNodeAnchor[] = [
    { id: 'core', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'phuoc', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'nguyen', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'hieu', x: 0, y: 0, visible: true, depth: 0 },
  ];

  // Rolling FPS window
  let fpsAccumTime = 0;
  let fpsFrames = 0;
  let measuredFps = 60;
  let measuredFrameMs = 16.6;
  let lastVerts = 0;
  let lastTris = 0;
  let lastDrawCalls = 0;

  const updateCameraMatrices = () => {
    const effAz = azimuth + smoothScroll * 0.56;
    const effEl = Math.max(
      -0.26,
      Math.min(1.18, elevation + smoothScroll * 0.16),
    );
    const effDist = Math.max(
      4.1,
      Math.min(9.5, distance - smoothScroll * 0.42),
    );

    const cosEl = Math.cos(effEl);
    const camPos: Vec3 = [
      Math.sin(effAz) * cosEl * effDist,
      Math.sin(effEl) * effDist + 0.12,
      Math.cos(effAz) * cosEl * effDist,
    ];

    mat4Perspective(
      projMat,
      (42 * Math.PI) / 180,
      width / Math.max(height, 1),
      0.15,
      45,
    );
    mat4LookAt(viewMat, camPos, [0, 0.08, 0], [0, 1, 0]);
    mat4Multiply(viewProjMat, projMat, viewMat);
    mat4Invert(invViewProjMat, viewProjMat);

    return { camPos, effAz, effEl };
  };

  const drawMesh = (
    mesh: MeshGpuHandle,
    m: Mat4,
    baseColor: [number, number, number],
    rimColor: [number, number, number],
    highlight: number,
    opacity: number,
    pointSize: number,
  ) => {
    gl.uniformMatrix4fv(uMesh.model, false, m);
    gl.uniform3f(uMesh.baseColor, baseColor[0], baseColor[1], baseColor[2]);
    gl.uniform3f(uMesh.rimColor, rimColor[0], rimColor[1], rimColor[2]);
    gl.uniform1f(uMesh.highlight, highlight);
    gl.uniform1f(uMesh.opacity, opacity);
    gl.uniform1f(uMesh.pointSize, pointSize * dpr);

    gl.bindVertexArray(mesh.vao);
    if (mode === 'points') {
      gl.drawArrays(gl.POINTS, 0, mesh.vertexCount);
    } else {
      gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }
    lastVerts += mesh.vertexCount;
    lastTris += mode === 'points' ? 0 : mesh.triangleCount;
    lastDrawCalls += 1;
  };

  const renderFrame = (dtSec: number, animate: boolean) => {
    if (disposed || width <= 0 || height <= 0) return;

    const safeDt = Math.min(0.06, Math.max(0.001, dtSec));
    if (animate) {
      elapsed += safeDt;
      fpsAccumTime += safeDt;
      fpsFrames += 1;
      if (fpsAccumTime >= 0.25) {
        measuredFps = Math.round(fpsFrames / fpsAccumTime);
        measuredFrameMs = (fpsAccumTime / fpsFrames) * 1000;
        fpsAccumTime = 0;
        fpsFrames = 0;
      }
    }

    const damping = animate ? 1 - Math.exp(-safeDt * 11) : 1;
    azimuth += (targetAzimuth - azimuth) * damping;
    elevation += (targetElevation - elevation) * damping;
    distance += (targetDistance - distance) * damping;
    smoothScroll += (scrollProgress - smoothScroll) * (animate ? 0.12 : 1);

    const { camPos } = updateCameraMatrices();
    latestEngPos = computeEngineerPositions(elapsed);

    // Clear with transparent alpha so parent CSS surface blends cleanly
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const bgColor: [number, number, number] = themeBgColor;

    lastVerts = 0;
    lastTris = 0;
    lastDrawCalls = 0;

    // 1. Analytical Anti-Aliased Floor Grid
    gl.depthMask(false);
    gl.useProgram(floorProg);
    gl.uniformMatrix4fv(uFloor.viewProj, false, viewProjMat);
    if (isDark) {
      gl.uniform3f(uFloor.gridMajor, 0.48, 0.56, 0.88);
      gl.uniform3f(uFloor.gridMinor, 0.24, 0.3, 0.52);
    } else {
      gl.uniform3f(uFloor.gridMajor, 0.28, 0.34, 0.54);
      gl.uniform3f(uFloor.gridMinor, 0.56, 0.62, 0.76);
    }
    gl.uniform3f(uFloor.bgColor, bgColor[0], bgColor[1], bgColor[2]);
    gl.uniform1f(uFloor.isDark, isDark ? 1 : 0);
    gl.bindVertexArray(floorMesh.vao);
    gl.drawElements(gl.TRIANGLES, floorMesh.indexCount, gl.UNSIGNED_SHORT, 0);
    lastVerts += floorMesh.vertexCount;
    lastTris += floorMesh.triangleCount;
    lastDrawCalls += 1;
    gl.depthMask(true);

    // 2. Main Procedural Meshes (Core + 5 Stack Rings + 3 Equal Engineers)
    gl.useProgram(meshProg);
    gl.uniformMatrix4fv(uMesh.viewProj, false, viewProjMat);
    gl.uniform1f(uMesh.time, elapsed);
    gl.uniform1f(uMesh.scroll, smoothScroll);
    gl.uniform1f(
      uMesh.mode,
      mode === 'solid' ? 0 : mode === 'wireframe' ? 1 : 2,
    );
    gl.uniform3f(uMesh.camPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform3f(uMesh.bgColor, bgColor[0], bgColor[1], bgColor[2]);
    gl.uniform1f(uMesh.isDark, isDark ? 1 : 0);

    // Central Code & Cafe Geodesic Core
    const coreHighlight =
      selectedNode === 'core' ? 0.9 : hoveredNode === 'core' ? 0.45 : 0;
    const coreScale = 1 + coreHighlight * 0.06;
    mat4ComposeTRS(
      modelMat,
      HERO_CORE_POS,
      [0.24 + elapsed * 0.14, elapsed * 0.22, 0.12],
      [coreScale, coreScale, coreScale],
    );
    drawMesh(
      coreMesh,
      modelMat,
      isDark ? [0.22, 0.27, 0.52] : [0.32, 0.36, 0.62],
      isDark ? [0.68, 0.56, 0.98] : [0.412, 0.255, 0.776],
      coreHighlight,
      mode === 'wireframe' ? 0.95 : 0.96,
      5.2,
    );

    // 5 Internal Stack Rings
    for (let i = 0; i < HERO_STACK_RINGS.length; i += 1) {
      const ring = HERO_STACK_RINGS[i];
      const mesh = stackRingMeshes[i];
      if (!mesh) continue;
      mat4ComposeTRS(
        modelMat,
        HERO_CORE_POS,
        [ring.tiltX, elapsed * ring.speed + i * 0.55, ring.tiltZ],
        [1, 1, 1],
      );
      const col = isDark ? ring.darkRgb : ring.lightRgb;
      drawMesh(mesh, modelMat, col, col, coreHighlight * 0.4, 0.84, 3.2);
    }

    // 3 Strictly Equal-Size Engineer Nodes (120 deg apart)
    for (let i = 0; i < HERO_ENGINEERS.length; i += 1) {
      const eng = HERO_ENGINEERS[i];
      const pos = latestEngPos[eng.id];
      const isSel = selectedNode === eng.id;
      const isHov = hoveredNode === eng.id;
      const hl = isSel ? 1.0 : isHov ? 0.55 : 0.0;
      const s = 1 + (isSel ? 0.14 : isHov ? 0.08 : 0);
      const col = isDark ? eng.darkRgb : eng.lightRgb;
      const rim: [number, number, number] = isDark
        ? [
            Math.min(1, col[0] * 1.25),
            Math.min(1, col[1] * 1.25),
            Math.min(1, col[2] * 1.25),
          ]
        : col;

      mat4ComposeTRS(
        modelMat,
        pos,
        [elapsed * 0.38 + i, elapsed * 0.52 + i * 1.3, 0],
        [s, s, s],
      );
      drawMesh(nodeMesh, modelMat, col, rim, hl, 0.98, 5.8);

      // Matching equal gimbal ring around each engineer node
      mat4ComposeTRS(
        modelMat,
        pos,
        [
          0.65 + Math.sin(elapsed * 0.7 + i) * 0.2,
          elapsed * 0.45 + i * 2.1,
          0.35,
        ],
        [s, s, s],
      );
      drawMesh(nodeGimbalMesh, modelMat, col, rim, hl * 0.7, 0.78, 2.8);
    }

    // 3. GPU-Instanced Octahedral Packet Pulses along 3D Bezier Buses
    for (let i = 0; i < packetCount; i += 1) {
      const seed = packetSeeds[i];
      const colorIdx = evaluateBusPacketPosition(
        seed,
        elapsed,
        latestEngPos,
        packetTmpPos,
      );
      const engSpec = HERO_ENGINEERS[colorIdx];
      const col = isDark ? engSpec.darkRgb : engSpec.lightRgb;
      const base = i * instanceStrideFloats;
      instanceData[base] = packetTmpPos[0];
      instanceData[base + 1] = packetTmpPos[1];
      instanceData[base + 2] = packetTmpPos[2];
      instanceData[base + 3] = seed.scale * (mode === 'points' ? 0.85 : 1.0);
      instanceData[base + 4] = col[0];
      instanceData[base + 5] = col[1];
      instanceData[base + 6] = col[2];
    }

    gl.useProgram(packetProg);
    gl.uniformMatrix4fv(uPacket.viewProj, false, viewProjMat);
    gl.uniform1f(uPacket.time, elapsed);
    gl.uniform3f(uPacket.camPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform1f(uPacket.isDark, isDark ? 1 : 0);

    gl.bindVertexArray(packetVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, packetInstBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instanceData);
    gl.drawElementsInstanced(
      gl.TRIANGLES,
      packetGeom.indices.length,
      gl.UNSIGNED_SHORT,
      0,
      packetCount,
    );
    gl.bindVertexArray(null);

    lastVerts += packetGeom.vertexCount * packetCount;
    lastTris += packetGeom.triangleCount * packetCount;
    lastDrawCalls += 1;

    // 4. Update projected 2D anchor positions for crisp DOM node pills
    const coreProj = projectWorldToScreen(
      [HERO_CORE_POS[0], HERO_CORE_POS[1] - 0.98, HERO_CORE_POS[2]],
      viewProjMat,
      width,
      height,
    );
    anchors[0] = {
      id: 'core',
      x: coreProj.x,
      y: coreProj.y,
      visible: coreProj.visible,
      depth: coreProj.ndcZ,
    };

    for (let i = 0; i < HERO_ENGINEERS.length; i += 1) {
      const eng = HERO_ENGINEERS[i];
      const pos = latestEngPos[eng.id];
      const proj = projectWorldToScreen(
        [pos[0], pos[1] + 0.56, pos[2]],
        viewProjMat,
        width,
        height,
      );
      anchors[i + 1] = {
        id: eng.id,
        x: proj.x,
        y: proj.y,
        visible: proj.visible,
        depth: proj.ndcZ,
      };
    }
  };

  return {
    setMode(next) {
      mode = next;
    },
    setTheme(nextDark) {
      isDark = nextDark;
      themeBgColor = readThemeBgRgb(nextDark);
    },
    setSelectedNode(id) {
      selectedNode = id;
    },
    setHoveredNode(id) {
      hoveredNode = id;
    },
    setScrollProgress(p) {
      scrollProgress = Math.max(0, Math.min(1, p));
    },
    orbitDelta(dAz, dEl) {
      targetAzimuth += dAz;
      targetElevation = Math.max(-0.24, Math.min(1.12, targetElevation + dEl));
    },
    zoomBy(delta) {
      targetDistance = Math.max(4.3, Math.min(9.2, targetDistance + delta));
    },
    resetCamera() {
      targetAzimuth = DEFAULT_AZIMUTH;
      targetElevation = DEFAULT_ELEVATION;
      targetDistance = DEFAULT_DISTANCE;
    },
    pickAt(localX, localY) {
      const ray = buildScreenRay(localX, localY, width, height, invViewProjMat);
      let bestId: HeroNodeId | null = null;
      let bestT = Infinity;

      for (const eng of HERO_ENGINEERS) {
        const hit = intersectRaySphere(ray, latestEngPos[eng.id], 0.54);
        if (hit !== null && hit < bestT) {
          bestT = hit;
          bestId = eng.id;
        }
      }

      const coreHit = intersectRaySphere(ray, HERO_CORE_POS, 0.94);
      if (coreHit !== null && coreHit < bestT) {
        bestId = 'core';
      }

      return bestId;
    },
    resize(nextW, nextH, nextDpr) {
      width = Math.max(1, nextW);
      height = Math.max(1, nextH);
      dpr = Math.min(Math.max(1, nextDpr), 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    },
    renderFrame,
    getTelemetry() {
      const effAzDeg = Math.round(
        (((azimuth + smoothScroll * 0.56) * 180) / Math.PI) % 360,
      );
      const effElDeg = Math.round(
        ((elevation + smoothScroll * 0.16) * 180) / Math.PI,
      );
      return {
        fps: measuredFps,
        frameMs: Number(measuredFrameMs.toFixed(1)),
        verts: lastVerts,
        tris: lastTris,
        drawCalls: lastDrawCalls,
        rendererLabel: 'WebGL2',
        dpr: Number(dpr.toFixed(2)),
        azimuthDeg: effAzDeg < 0 ? effAzDeg + 360 : effAzDeg,
        elevationDeg: effElDeg,
      };
    },
    getAnchors() {
      return anchors;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      deleteMesh(gl, coreMesh);
      deleteMesh(gl, nodeMesh);
      deleteMesh(gl, nodeGimbalMesh);
      deleteMesh(gl, floorMesh);
      stackRingMeshes.forEach((m) => deleteMesh(gl, m));
      gl.deleteVertexArray(packetVao);
      gl.deleteBuffer(packetPosBuf);
      gl.deleteBuffer(packetNormBuf);
      gl.deleteBuffer(packetIdxBuf);
      gl.deleteBuffer(packetInstBuf);
      gl.deleteProgram(meshProg);
      gl.deleteProgram(packetProg);
      gl.deleteProgram(floorProg);
    },
  };
}
