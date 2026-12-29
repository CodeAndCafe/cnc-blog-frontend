export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface FaceDef {
  value: number;
  normal: Vec3;
  right: Vec3;
  up: Vec3;
  corners: readonly [Vec3, Vec3, Vec3, Vec3];
}

export interface DiePhysics {
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  targetRx: number;
  targetRy: number;
  targetRz: number;
  elevation: number;
  vz: number;
  offsetX: number;
  offsetY: number;
  vx: number;
  vy: number;
  bounces: number;
  value: number;
}

export interface LandingRing {
  cx: number;
  cy: number;
  progress: number;
  isDoubles: boolean;
}

export interface LightningSpark {
  angle: number;
  radius: number;
  speed: number;
  life: number;
}

export interface CachedDiceGradients {
  ctx: CanvasRenderingContext2D;
  unitShadow: CanvasGradient;
  unitGoldGlow: CanvasGradient;
  unitSpec: CanvasGradient;
}

export const DICE_SIZE_DIMENSIONS: Record<
  'sm' | 'md' | 'lg',
  { w: number; h: number }
> = {
  sm: { w: 120, h: 78 },
  md: { w: 168, h: 108 },
  lg: { w: 224, h: 142 },
};

export const DICE_MAX_ELEVATION = 0.92;
export const DICE_REST_Y_RATIO = 0.63;
export const DICE_CUBE_SCALE_W_RATIO = 0.126;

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

export function clampFaceValue(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(6, Math.round(val)));
}

export function targetAnglesForFace(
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

export function nearestAngleTarget(current: number, target: number): number {
  const twoPi = Math.PI * 2;
  const diff =
    ((((target - current) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
  return current + diff;
}

export function makeInitialDie(value: number, dieIndex: 0 | 1): DiePhysics {
  const target = targetAnglesForFace(value, dieIndex);
  return {
    ...target,
    vrx: 0,
    vry: 0,
    vrz: 0,
    targetRx: target.rx,
    targetRy: target.ry,
    targetRz: target.rz,
    elevation: 0,
    vz: 0,
    offsetX: 0,
    offsetY: 0,
    vx: 0,
    vy: 0,
    bounces: 3,
    value: clampFaceValue(value),
  };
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

  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return {
    x: x2 * cz - y1 * sz,
    y: x2 * sz + y1 * cz,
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
  insetRatio = 0.16,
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
    if (i === 0) ctx.moveTo(p1x, p1y);
    else ctx.lineTo(p1x, p1y);
    ctx.quadraticCurveTo(curr.x, curr.y, p2x, p2y);
  }
  ctx.closePath();
}

export function createCachedDiceGradients(
  ctx: CanvasRenderingContext2D,
): CachedDiceGradients {
  const unitShadow = ctx.createRadialGradient(0, 0, 0.12, 0, 0, 1);
  unitShadow.addColorStop(0, 'rgba(12, 8, 4, 0.44)');
  unitShadow.addColorStop(0.65, 'rgba(12, 8, 4, 0.18)');
  unitShadow.addColorStop(1, 'rgba(12, 8, 4, 0)');

  const unitGoldGlow = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
  unitGoldGlow.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  unitGoldGlow.addColorStop(0.55, 'rgba(212, 175, 55, 0.46)');
  unitGoldGlow.addColorStop(1, 'rgba(212, 175, 55, 0)');

  const unitSpec = ctx.createRadialGradient(-0.22, -0.22, 0.04, 0, 0, 1);
  unitSpec.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
  unitSpec.addColorStop(1, 'rgba(255, 255, 255, 0)');

  return { ctx, unitShadow, unitGoldGlow, unitSpec };
}

function renderSingleDie(
  ctx: CanvasRenderingContext2D,
  die: DiePhysics,
  baseCx: number,
  baseCy: number,
  cubeScale: number,
  grads: CachedDiceGradients,
): void {
  const cx = baseCx + die.offsetX * cubeScale;
  const cy = baseCy + die.offsetY * cubeScale;
  const clampedElevation = Math.max(
    0,
    Math.min(DICE_MAX_ELEVATION, die.elevation),
  );
  const liftY = clampedElevation * cubeScale * 0.84;
  const drawCy = cy - liftY;

  // Dynamic tabletop contact shadow scaling with bounce height
  const shadowScale = Math.max(0.54, 1 - clampedElevation * 0.28);
  const shadowAlpha = Math.max(0.24, 1 - clampedElevation * 0.52);
  ctx.save();
  ctx.globalAlpha = shadowAlpha;
  ctx.translate(cx + cubeScale * 0.12, cy + cubeScale * 1.12);
  ctx.scale(cubeScale * 1.32 * shadowScale, cubeScale * 0.42 * shadowScale);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fillStyle = grads.unitShadow;
  ctx.fill();
  ctx.restore();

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
    const r = Math.min(255, Math.round(248 * brightness));
    const g = Math.min(252, Math.round(239 * brightness));
    const b = Math.min(240, Math.round(218 * brightness));

    const faceCx =
      (projected[0].x + projected[1].x + projected[2].x + projected[3].x) *
      0.25;
    const faceCy =
      (projected[0].y + projected[1].y + projected[2].y + projected[3].y) *
      0.25;

    drawChamferedQuad(ctx, projected, 0.16);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fill();

    if (diffuse > 0.36) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = Math.min(0.85, (diffuse - 0.32) * 1.15);
      ctx.translate(faceCx, faceCy);
      ctx.scale(cubeScale * 0.96, cubeScale * 0.96);
      ctx.fillStyle = grads.unitSpec;
      ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
      ctx.restore();
    }

    drawChamferedQuad(ctx, projected, 0.16);
    ctx.lineWidth = Math.max(1.15, cubeScale * 0.085);
    ctx.strokeStyle =
      diffuse > 0.55 ? 'rgba(218, 178, 76, 0.94)' : 'rgba(146, 108, 36, 0.84)';
    ctx.stroke();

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

      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        Math.max(1.2, rxLen * 1.14),
        Math.max(1.2, ryLen * 1.14),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = 'rgba(180, 140, 62, 0.36)';
      ctx.fill();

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
        ? 'rgba(254, 202, 202, 0.68)'
        : 'rgba(255, 255, 255, 0.34)';
      ctx.fill();
      ctx.restore();
    }
  }
}

export function renderDiceScene(
  ctx: CanvasRenderingContext2D,
  dims: { w: number; h: number },
  dpr: number,
  dicePhys: readonly [DiePhysics, DiePhysics],
  doublesBurst: number,
  rings: readonly LandingRing[],
  sparks: readonly LightningSpark[],
  grads: CachedDiceGradients,
): void {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, dims.w, dims.h);

  const cubeScale = dims.w * DICE_CUBE_SCALE_W_RATIO;
  const cy = dims.h * DICE_REST_Y_RATIO;
  const gap = dims.w * 0.225;
  const cx0 = dims.w * 0.5 - gap;
  const cx1 = dims.w * 0.5 + gap;

  if (doublesBurst > 0.02) {
    const radius = (1.12 - doublesBurst * 0.4) * dims.w * 0.46;
    ctx.save();
    ctx.globalAlpha = doublesBurst * 0.62;
    ctx.translate(dims.w * 0.5, cy);
    ctx.scale(radius, radius * 0.65);
    ctx.fillStyle = grads.unitGoldGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const ring of rings) {
    const ease = 1 - Math.pow(1 - ring.progress, 3);
    const rx = (ring.isDoubles ? dims.w * 0.44 : cubeScale * 1.95) * ease + 6;
    const ry = rx * (ring.isDoubles ? 0.52 : 0.38);
    const alpha = (1 - ring.progress) * (ring.isDoubles ? 0.85 : 0.62);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.beginPath();
    ctx.ellipse(ring.cx, ring.cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = ring.isDoubles ? '#FEF08A' : '#D4AF37';
    ctx.lineWidth = ring.isDoubles ? 2.4 : 1.7;
    ctx.stroke();
    ctx.restore();
  }

  renderSingleDie(ctx, dicePhys[0], cx0, cy, cubeScale, grads);
  renderSingleDie(ctx, dicePhys[1], cx1, cy, cubeScale, grads);

  if (sparks.length > 0) {
    ctx.save();
    ctx.translate(dims.w * 0.5, cy);
    for (const sp of sparks) {
      const x1 = Math.cos(sp.angle) * sp.radius;
      const y1 = Math.sin(sp.angle) * sp.radius * 0.62;
      const x2 = Math.cos(sp.angle) * (sp.radius + 9);
      const y2 = Math.sin(sp.angle) * (sp.radius + 9) * 0.62;
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}
