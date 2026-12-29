import { type Vec3, vec3CubicBezier } from '@/lib/about/math3d';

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
