import React, { useEffect, useRef } from 'react';

export interface Dice3DCanvasProps {
  dice: [number, number];
  rolling: boolean;
  isDoubles?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onRollClick?: () => void;
  disabled?: boolean;
  reducedMotion?: boolean;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface FaceDef {
  value: number;
  normal: Vec3;
  right: Vec3;
  up: Vec3;
  corners: readonly [Vec3, Vec3, Vec3, Vec3];
}

interface DiePhysics {
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  targetRx: number;
  targetRy: number;
  targetRz: number;
  bouncePhase: number;
  elevation: number;
  value: number;
}

const SIZE_DIMENSIONS: Record<'sm' | 'md' | 'lg', { w: number; h: number }> = {
  sm: { w: 120, h: 66 },
  md: { w: 168, h: 90 },
  lg: { w: 224, h: 118 },
};

const PIP_COORDS: Record<number, readonly [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.48, -0.48],
    [0.48, 0.48],
  ],
  3: [
    [-0.5, -0.5],
    [0, 0],
    [0.5, 0.5],
  ],
  4: [
    [-0.48, -0.48],
    [0.48, -0.48],
    [-0.48, 0.48],
    [0.48, 0.48],
  ],
  5: [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0, 0],
    [-0.5, 0.5],
    [0.5, 0.5],
  ],
  6: [
    [-0.48, -0.52],
    [0.48, -0.52],
    [-0.48, 0],
    [0.48, 0],
    [-0.48, 0.52],
    [0.48, 0.52],
  ],
};

// Standard opposite faces sum to 7: 1<->6, 2<->5, 3<->4
const CUBE_FACES: readonly FaceDef[] = [
  {
    value: 1,
    normal: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 },
    up: { x: 0, y: 1, z: 0 },
    corners: [
      { x: -1, y: -1, z: 1 },
      { x: 1, y: -1, z: 1 },
      { x: 1, y: 1, z: 1 },
      { x: -1, y: 1, z: 1 },
    ],
  },
  {
    value: 6,
    normal: { x: 0, y: 0, z: -1 },
    right: { x: -1, y: 0, z: 0 },
    up: { x: 0, y: 1, z: 0 },
    corners: [
      { x: 1, y: -1, z: -1 },
      { x: -1, y: -1, z: -1 },
      { x: -1, y: 1, z: -1 },
      { x: 1, y: 1, z: -1 },
    ],
  },
  {
    value: 2,
    normal: { x: 0, y: 1, z: 0 },
    right: { x: 1, y: 0, z: 0 },
    up: { x: 0, y: 0, z: -1 },
    corners: [
      { x: -1, y: 1, z: 1 },
      { x: 1, y: 1, z: 1 },
      { x: 1, y: 1, z: -1 },
      { x: -1, y: 1, z: -1 },
    ],
  },
  {
    value: 5,
    normal: { x: 0, y: -1, z: 0 },
    right: { x: 1, y: 0, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    corners: [
      { x: -1, y: -1, z: -1 },
      { x: 1, y: -1, z: -1 },
      { x: 1, y: -1, z: 1 },
      { x: -1, y: -1, z: 1 },
    ],
  },
  {
    value: 3,
    normal: { x: 1, y: 0, z: 0 },
    right: { x: 0, y: 0, z: -1 },
    up: { x: 0, y: 1, z: 0 },
    corners: [
      { x: 1, y: -1, z: 1 },
      { x: 1, y: -1, z: -1 },
      { x: 1, y: 1, z: -1 },
      { x: 1, y: 1, z: 1 },
    ],
  },
  {
    value: 4,
    normal: { x: -1, y: 0, z: 0 },
    right: { x: 0, y: 0, z: 1 },
    up: { x: 0, y: 1, z: 0 },
    corners: [
      { x: -1, y: -1, z: -1 },
      { x: -1, y: -1, z: 1 },
      { x: -1, y: 1, z: 1 },
      { x: -1, y: 1, z: -1 },
    ],
  },
];

function clampFaceValue(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(6, Math.round(val)));
}

/**
 * Euler angles (Rx -> Ry -> Rz) that align the given face normal with +Z,
 * plus a refined museum display tilt so chamfered side edges remain visible.
 */
function targetAnglesForFace(
  faceValue: number,
  dieIndex: 0 | 1,
): { rx: number; ry: number; rz: number } {
  const val = clampFaceValue(faceValue);
  const tiltX = dieIndex === 0 ? -0.22 : -0.18;
  const tiltY = dieIndex === 0 ? 0.21 : -0.23;
  const tiltZ = dieIndex === 0 ? -0.08 : 0.09;

  switch (val) {
    case 1:
      return { rx: tiltX, ry: tiltY, rz: tiltZ };
    case 6:
      return { rx: tiltX, ry: Math.PI + tiltY, rz: tiltZ };
    case 2:
      return { rx: Math.PI / 2 + tiltX, ry: tiltY, rz: tiltZ };
    case 5:
      return { rx: -Math.PI / 2 + tiltX, ry: tiltY, rz: tiltZ };
    case 3:
      return { rx: tiltX, ry: -Math.PI / 2 + tiltY, rz: tiltZ };
    case 4:
    default:
      return { rx: tiltX, ry: Math.PI / 2 + tiltY, rz: tiltZ };
  }
}

function nearestAngleTarget(current: number, target: number): number {
  const twoPi = Math.PI * 2;
  const diff =
    ((((target - current) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
  return current + diff;
}

function rotateVec(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = v.y * cx - v.z * sx;
  const z1 = v.y * sx + v.z * cx;
  const x1 = v.x;

  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x1 * cy + z1 * sy;
  const z2 = -x1 * sy + z1 * cy;
  const y2 = y1;

  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return {
    x: x2 * cz - y2 * sz,
    y: x2 * sz + y2 * cz,
    z: z2,
  };
}

function projectPoint(
  p: Vec3,
  centerX: number,
  centerY: number,
  scale: number,
): { x: number; y: number; k: number } {
  const cameraZ = 5.4;
  const k = cameraZ / (cameraZ - p.z);
  return {
    x: centerX + p.x * scale * k,
    y: centerY + p.y * scale * k,
    k,
  };
}

function drawChamferedQuad(
  ctx: CanvasRenderingContext2D,
  pts: readonly { x: number; y: number }[],
  insetRatio = 0.12,
): void {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i + n - 1) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const p1x = curr.x + (prev.x - curr.x) * insetRatio;
    const p1y = curr.y + (prev.y - curr.y) * insetRatio;
    const p2x = curr.x + (next.x - curr.x) * insetRatio;
    const p2y = curr.y + (next.y - curr.y) * insetRatio;
    if (i === 0) {
      ctx.moveTo(p1x, p1y);
    } else {
      ctx.lineTo(p1x, p1y);
    }
    ctx.quadraticCurveTo(curr.x, curr.y, p2x, p2y);
  }
  ctx.closePath();
}

function renderSingleDie(
  ctx: CanvasRenderingContext2D,
  die: DiePhysics,
  cx: number,
  cy: number,
  cubeScale: number,
): void {
  const liftY = die.elevation * cubeScale * 0.9;
  const drawCy = cy - liftY;

  // Soft elliptical tabletop shadow responding to bounce height
  const shadowScale = Math.max(0.55, 1 - die.elevation * 0.28);
  const shadowAlpha = Math.max(0.14, 0.36 - die.elevation * 0.16);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    cx + cubeScale * 0.12,
    cy + cubeScale * 1.18,
    cubeScale * 1.28 * shadowScale,
    cubeScale * 0.42 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  const shadowGrad = ctx.createRadialGradient(
    cx + cubeScale * 0.12,
    cy + cubeScale * 1.18,
    cubeScale * 0.15,
    cx + cubeScale * 0.12,
    cy + cubeScale * 1.18,
    cubeScale * 1.3 * shadowScale,
  );
  shadowGrad.addColorStop(0, `rgba(12, 8, 4, ${shadowAlpha})`);
  shadowGrad.addColorStop(1, 'rgba(12, 8, 4, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fill();
  ctx.restore();

  // Key light vector (upper-left-front)
  const lx = -0.42;
  const ly = -0.58;
  const lz = 0.7;

  const visibleFaces: {
    face: FaceDef;
    rotNormal: Vec3;
    depth: number;
    projected: { x: number; y: number; k: number }[];
  }[] = [];

  for (const face of CUBE_FACES) {
    const rn = rotateVec(face.normal, die.rx, die.ry, die.rz);
    // Perspective backface check
    if (rn.z <= 0.03) continue;
    const rotCorners = face.corners.map((c) =>
      rotateVec(c, die.rx, die.ry, die.rz),
    );
    const depth =
      (rotCorners[0].z + rotCorners[1].z + rotCorners[2].z + rotCorners[3].z) *
      0.25;
    const projected = rotCorners.map((c) =>
      projectPoint(c, cx, drawCy, cubeScale),
    );
    visibleFaces.push({ face, rotNormal: rn, depth, projected });
  }

  visibleFaces.sort((a, b) => a.depth - b.depth);

  for (const item of visibleFaces) {
    const { face, rotNormal, projected } = item;
    const diffuse = Math.max(
      0,
      rotNormal.x * lx + rotNormal.y * ly + rotNormal.z * lz,
    );
    const brightness = 0.72 + diffuse * 0.34;

    // Warm ivory lacquer shading
    const r = Math.min(255, Math.round(248 * brightness));
    const g = Math.min(252, Math.round(239 * brightness));
    const b = Math.min(240, Math.round(218 * brightness));
    const rEdge = Math.min(255, Math.round(220 * brightness));
    const gEdge = Math.min(245, Math.round(202 * brightness));
    const bEdge = Math.min(220, Math.round(168 * brightness));

    const faceCx =
      (projected[0].x + projected[1].x + projected[2].x + projected[3].x) *
      0.25;
    const faceCy =
      (projected[0].y + projected[1].y + projected[2].y + projected[3].y) *
      0.25;

    // Outer metallic gold chamfer rim
    drawChamferedQuad(ctx, projected, 0.16);
    const faceGrad = ctx.createLinearGradient(
      projected[0].x,
      projected[0].y,
      projected[2].x,
      projected[2].y,
    );
    faceGrad.addColorStop(0, `rgb(${r}, ${g}, ${b})`);
    faceGrad.addColorStop(1, `rgb(${rEdge}, ${gEdge}, ${bEdge})`);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Brushed antique gold bevel edge
    ctx.lineWidth = Math.max(1.1, cubeScale * 0.085);
    ctx.strokeStyle =
      diffuse > 0.55 ? 'rgba(218, 178, 76, 0.92)' : 'rgba(146, 108, 36, 0.82)';
    ctx.stroke();

    // Specular ivory sheen highlight
    if (diffuse > 0.4) {
      const specGrad = ctx.createRadialGradient(
        faceCx - cubeScale * 0.25,
        faceCy - cubeScale * 0.25,
        cubeScale * 0.05,
        faceCx,
        faceCy,
        cubeScale * 0.95,
      );
      specGrad.addColorStop(
        0,
        `rgba(255, 255, 255, ${(diffuse - 0.35) * 0.42})`,
      );
      specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = specGrad;
      ctx.fill();
    }

    // Perspective-accurate recessed pips
    const pips = PIP_COORDS[face.value] ?? [];
    const rotRight = rotateVec(face.right, die.rx, die.ry, die.rz);
    const rotUp = rotateVec(face.up, die.rx, die.ry, die.rz);
    const isCrimsonPip = face.value === 1 || face.value === 4;
    const pipRadiusBase = face.value === 1 ? 0.23 : 0.145;

    for (const [u, v] of pips) {
      const p3: Vec3 = {
        x: face.normal.x + face.right.x * u + face.up.x * v,
        y: face.normal.y + face.right.y * u + face.up.y * v,
        z: face.normal.z + face.right.z * u + face.up.z * v,
      };
      const rp = rotateVec(p3, die.rx, die.ry, die.rz);
      const proj = projectPoint(rp, cx, drawCy, cubeScale);

      const rxLen =
        Math.hypot(rotRight.x, rotRight.y) * pipRadiusBase * cubeScale * proj.k;
      const ryLen =
        Math.hypot(rotUp.x, rotUp.y) * pipRadiusBase * cubeScale * proj.k;
      const rotAngle = Math.atan2(rotRight.y, rotRight.x);

      ctx.save();
      ctx.translate(proj.x, proj.y);
      ctx.rotate(rotAngle);

      // Subtle gilded outer recess ring
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        Math.max(1.2, rxLen * 1.12),
        Math.max(1.2, ryLen * 1.12),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = 'rgba(180, 140, 62, 0.35)';
      ctx.fill();

      // Main lacquered pip
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        Math.max(1, rxLen),
        Math.max(1, ryLen),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = isCrimsonPip ? '#B91C1C' : '#1C1917';
      ctx.fill();

      // Tiny recessed specular glint
      ctx.beginPath();
      ctx.ellipse(
        -rxLen * 0.24,
        -ryLen * 0.24,
        Math.max(0.5, rxLen * 0.3),
        Math.max(0.5, ryLen * 0.3),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = isCrimsonPip
        ? 'rgba(254, 202, 202, 0.65)'
        : 'rgba(255, 255, 255, 0.32)';
      ctx.fill();

      ctx.restore();
    }
  }
}

export const Dice3DCanvas: React.FC<Dice3DCanvasProps> = ({
  dice,
  rolling,
  isDoubles = false,
  size = 'md',
  onRollClick,
  disabled = false,
  reducedMotion = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dims = SIZE_DIMENSIONS[size];
  const [dieA, dieB] = dice;

  const stateRef = useRef<{
    dicePhys: [DiePhysics, DiePhysics];
    rolling: boolean;
    isDoubles: boolean;
    doublesBurst: number;
    reducedMotion: boolean;
    rafId: number | null;
    lastTime: number;
  }>({
    dicePhys: [
      {
        ...targetAnglesForFace(dice[0], 0),
        vrx: 0,
        vry: 0,
        vrz: 0,
        targetRx: targetAnglesForFace(dice[0], 0).rx,
        targetRy: targetAnglesForFace(dice[0], 0).ry,
        targetRz: targetAnglesForFace(dice[0], 0).rz,
        bouncePhase: 0,
        elevation: 0,
        value: clampFaceValue(dice[0]),
      },
      {
        ...targetAnglesForFace(dice[1], 1),
        vrx: 0,
        vry: 0,
        vrz: 0,
        targetRx: targetAnglesForFace(dice[1], 1).rx,
        targetRy: targetAnglesForFace(dice[1], 1).ry,
        targetRz: targetAnglesForFace(dice[1], 1).rz,
        bouncePhase: 0.7,
        elevation: 0,
        value: clampFaceValue(dice[1]),
      },
    ],
    rolling,
    isDoubles,
    doublesBurst: 0,
    reducedMotion,
    rafId: null,
    lastTime: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const isMobileViewport =
      typeof window !== 'undefined' && window.innerWidth <= 768;
    const rawDpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = Math.min(rawDpr, isMobileViewport ? 1 : 1.5);

    canvas.width = Math.round(dims.w * dpr);
    canvas.height = Math.round(dims.h * dpr);

    const st = stateRef.current;
    const wasRolling = st.rolling;
    st.rolling = rolling;
    st.isDoubles = isDoubles;
    st.reducedMotion = prefersReduced;

    const d0 = clampFaceValue(dieA);
    const d1 = clampFaceValue(dieB);
    const valueChanged =
      st.dicePhys[0].value !== d0 || st.dicePhys[1].value !== d1;

    if (rolling && !prefersReduced) {
      st.dicePhys[0].vrx = 12.5;
      st.dicePhys[0].vry = 15.2;
      st.dicePhys[0].vrz = 8.4;
      st.dicePhys[1].vrx = -13.8;
      st.dicePhys[1].vry = 14.1;
      st.dicePhys[1].vrz = -9.6;
    } else {
      const t0 = targetAnglesForFace(d0, 0);
      const t1 = targetAnglesForFace(d1, 1);
      st.dicePhys[0].value = d0;
      st.dicePhys[1].value = d1;

      if (prefersReduced) {
        st.dicePhys[0].rx = t0.rx;
        st.dicePhys[0].ry = t0.ry;
        st.dicePhys[0].rz = t0.rz;
        st.dicePhys[0].elevation = 0;
        st.dicePhys[1].rx = t1.rx;
        st.dicePhys[1].ry = t1.ry;
        st.dicePhys[1].rz = t1.rz;
        st.dicePhys[1].elevation = 0;
        st.doublesBurst = 0;
      } else {
        if (valueChanged && !wasRolling) {
          // Give a brisk 3D spin kick whenever a new rolled value arrives
          st.dicePhys[0].rx -= Math.PI * 1.4;
          st.dicePhys[0].ry += Math.PI * 1.2;
          st.dicePhys[0].elevation = 0.45;
          st.dicePhys[1].rx += Math.PI * 1.3;
          st.dicePhys[1].ry -= Math.PI * 1.5;
          st.dicePhys[1].elevation = 0.52;
        }
        st.dicePhys[0].targetRx = nearestAngleTarget(st.dicePhys[0].rx, t0.rx);
        st.dicePhys[0].targetRy = nearestAngleTarget(st.dicePhys[0].ry, t0.ry);
        st.dicePhys[0].targetRz = nearestAngleTarget(st.dicePhys[0].rz, t0.rz);
        st.dicePhys[1].targetRx = nearestAngleTarget(st.dicePhys[1].rx, t1.rx);
        st.dicePhys[1].targetRy = nearestAngleTarget(st.dicePhys[1].ry, t1.ry);
        st.dicePhys[1].targetRz = nearestAngleTarget(st.dicePhys[1].rz, t1.rz);
        if (isDoubles && (wasRolling || valueChanged)) {
          st.doublesBurst = 1.0;
        }
      }
    }

    const drawFrame = () => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, dims.w, dims.h);

      const cubeScale = dims.h * 0.255;
      const cy = dims.h * 0.52;
      const gap = dims.w * 0.23;
      const cx0 = dims.w * 0.5 - gap;
      const cx1 = dims.w * 0.5 + gap;

      // Golden radial shimmer burst on doubles
      if (st.doublesBurst > 0.02) {
        const alpha = st.doublesBurst * 0.55;
        const radius = (1.15 - st.doublesBurst * 0.45) * dims.w * 0.48;
        const burstGrad = ctx.createRadialGradient(
          dims.w * 0.5,
          cy,
          dims.h * 0.08,
          dims.w * 0.5,
          cy,
          radius,
        );
        burstGrad.addColorStop(0, `rgba(254, 240, 138, ${alpha})`);
        burstGrad.addColorStop(0.6, `rgba(212, 175, 55, ${alpha * 0.5})`);
        burstGrad.addColorStop(1, 'rgba(212, 175, 55, 0)');
        ctx.fillStyle = burstGrad;
        ctx.fillRect(0, 0, dims.w, dims.h);
      }

      renderSingleDie(ctx, st.dicePhys[0], cx0, cy, cubeScale);
      renderSingleDie(ctx, st.dicePhys[1], cx1, cy, cubeScale);
      ctx.restore();
    };

    const tick = (now: number) => {
      st.rafId = null;
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      const dt = st.lastTime
        ? Math.min(0.05, Math.max(0.004, (now - st.lastTime) / 1000))
        : 0.016;
      st.lastTime = now;

      let stillAnimating = false;

      if (st.rolling && !st.reducedMotion) {
        stillAnimating = true;
        for (let i = 0; i < 2; i += 1) {
          const die = st.dicePhys[i];
          die.rx += die.vrx * dt;
          die.ry += die.vry * dt;
          die.rz += die.vrz * dt;
          die.bouncePhase += dt * 13.5;
          die.elevation = Math.abs(Math.sin(die.bouncePhase)) * 0.62;
        }
      } else if (!st.reducedMotion) {
        const spring = 1 - Math.exp(-11.5 * dt);
        for (let i = 0; i < 2; i += 1) {
          const die = st.dicePhys[i];
          const drx = die.targetRx - die.rx;
          const dry = die.targetRy - die.ry;
          const drz = die.targetRz - die.rz;
          die.rx += drx * spring;
          die.ry += dry * spring;
          die.rz += drz * spring;
          die.elevation *= Math.exp(-10 * dt);

          if (
            Math.abs(drx) > 0.004 ||
            Math.abs(dry) > 0.004 ||
            Math.abs(drz) > 0.004 ||
            die.elevation > 0.005
          ) {
            stillAnimating = true;
          } else {
            die.rx = die.targetRx;
            die.ry = die.targetRy;
            die.rz = die.targetRz;
            die.elevation = 0;
          }
        }
      }

      if (st.doublesBurst > 0.01 && !st.reducedMotion) {
        st.doublesBurst = Math.max(0, st.doublesBurst - dt * 1.15);
        stillAnimating = true;
      }

      drawFrame();

      if (stillAnimating) {
        st.rafId = window.requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      st.lastTime = 0;
      if (st.rafId !== null) {
        window.cancelAnimationFrame(st.rafId);
      }
      st.rafId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (st.rafId !== null) {
          window.cancelAnimationFrame(st.rafId);
          st.rafId = null;
        }
      } else {
        startLoop();
      }
    };

    // Always paint synchronously so frame 0 is never blank
    drawFrame();
    if (!prefersReduced) {
      startLoop();
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (st.rafId !== null) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = null;
      }
    };
  }, [dieA, dieB, rolling, isDoubles, dims.w, dims.h, reducedMotion]);

  const total = clampFaceValue(dice[0]) + clampFaceValue(dice[1]);
  const ariaLabel = rolling
    ? 'Đang tung xúc xắc'
    : `Xúc xắc: ${dice[0]} và ${dice[1]}, tổng ${total}${
        isDoubles ? ' (Tung đôi)' : ''
      }`;

  const isInteractive = Boolean(onRollClick);

  return (
    <div
      className={`mg-dice-tray mg-dice-tray--${size} ${
        isInteractive ? 'mg-dice-tray--interactive' : ''
      } ${isDoubles && !rolling ? 'mg-dice-tray--doubles' : ''} ${
        rolling ? 'mg-dice-tray--rolling' : ''
      } ${disabled ? 'mg-dice-tray--disabled' : ''}`}
      role={isInteractive ? undefined : 'img'}
      aria-label={isInteractive ? undefined : ariaLabel}
    >
      <canvas
        ref={canvasRef}
        width={dims.w}
        height={dims.h}
        style={{ width: `${dims.w}px`, height: `${dims.h}px` }}
        className="mg-dice-canvas"
        aria-hidden={isInteractive ? true : undefined}
      />
      {isInteractive ? (
        <button
          type="button"
          className="mg-dice-hit-btn"
          onClick={onRollClick}
          disabled={disabled}
          aria-label={
            disabled ? ariaLabel : `${ariaLabel}. Nhấn để tung xúc xắc`
          }
        />
      ) : null}
    </div>
  );
};
