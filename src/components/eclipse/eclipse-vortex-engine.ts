export type EclipseVortexDirection = 'to-dark' | 'to-light';

export interface EclipseVortexOptions {
  direction: EclipseVortexDirection;
  originX: number;
  originY: number;
  orbRadius?: number;
  /** Optional live DOM element (the Sun/eclipse orb) tracked relative to canvas rect each frame. */
  anchorEl?: Element | null;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface ColorStop {
  t: number;
  color: RgbColor;
}

interface VortexParticle {
  band: 'inner' | 'wide';
  angle: number;
  radius: number;
  startRadius: number;
  endRadius: number;
  radialNorm: number;
  angularSpeed: number;
  arcBaseRad: number;
  width: number;
  colorOffset: number;
  alphaScale: number;
  twinkleFreq: number;
  twinklePhase: number;
  isHeroStar: boolean;
}

interface FlareRay {
  angle: number;
  lengthScale: number;
  width: number;
  brightness: number;
  phaseOffset: number;
}

export const VORTEX_DURATION_MS = 1750;
export const VORTEX_MAX_DPR = 2;
export const VORTEX_CANVAS_ATTR = 'data-eclipse-vortex';
export const VORTEX_DESKTOP_PARTICLE_COUNT = 340;
export const VORTEX_MOBILE_PARTICLE_COUNT = 260;
const SAFETY_CLEANUP_BUFFER_MS = 260;

// Molten gold/amber -> rose/magenta -> cosmic violet/indigo-blue -> starlight
const TO_DARK_STOPS: ReadonlyArray<ColorStop> = [
  { t: 0.0, color: { r: 254, g: 243, b: 162 } },
  { t: 0.14, color: { r: 253, g: 224, b: 71 } },
  { t: 0.28, color: { r: 251, g: 146, b: 60 } },
  { t: 0.45, color: { r: 244, g: 114, b: 182 } },
  { t: 0.59, color: { r: 236, g: 72, b: 153 } },
  { t: 0.77, color: { r: 167, g: 139, b: 250 } },
  { t: 0.9, color: { r: 96, g: 165, b: 250 } },
  { t: 1.0, color: { r: 224, g: 231, b: 255 } },
];

// High-chroma indigo/violet -> vivid rose-coral -> fiery tangerine -> radiant solar gold
const TO_LIGHT_STOPS: ReadonlyArray<ColorStop> = [
  { t: 0.0, color: { r: 79, g: 70, b: 229 } },
  { t: 0.18, color: { r: 124, g: 58, b: 237 } },
  { t: 0.36, color: { r: 192, g: 64, b: 180 } },
  { t: 0.54, color: { r: 244, g: 63, b: 94 } },
  { t: 0.7, color: { r: 249, g: 115, b: 22 } },
  { t: 0.84, color: { r: 245, g: 158, b: 11 } },
  { t: 0.94, color: { r: 250, g: 204, b: 21 } },
  { t: 1.0, color: { r: 253, g: 224, b: 71 } },
];

let activeCleanup: (() => void) | null = null;

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function easeOutQuart(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv * inv;
}

function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function isReducedMotionPreferred(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function computeParticleCount(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth < 640) {
    return VORTEX_MOBILE_PARTICLE_COUNT;
  }
  return VORTEX_DESKTOP_PARTICLE_COUNT;
}

export function computeVisibleRayDistance(
  originX: number,
  originY: number,
  angle: number,
  vw: number,
  vh: number,
): number {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let dist = Infinity;

  if (cos > 1e-4) {
    dist = Math.min(dist, (vw - originX) / cos);
  } else if (cos < -1e-4) {
    dist = Math.min(dist, -originX / cos);
  }

  if (sin > 1e-4) {
    dist = Math.min(dist, (vh - originY) / sin);
  } else if (sin < -1e-4) {
    dist = Math.min(dist, -originY / sin);
  }

  if (!Number.isFinite(dist) || dist < 0) {
    return 0;
  }
  return dist;
}

export function sampleVortexPalette(
  direction: EclipseVortexDirection,
  progress: number,
): RgbColor {
  const stops = direction === 'to-dark' ? TO_DARK_STOPS : TO_LIGHT_STOPS;
  const t = clamp(progress, 0, 1);

  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t || 1;
      const local = (t - a.t) / span;
      return {
        r: Math.round(a.color.r + (b.color.r - a.color.r) * local),
        g: Math.round(a.color.g + (b.color.g - a.color.g) * local),
        b: Math.round(a.color.b + (b.color.b - a.color.b) * local),
      };
    }
  }

  return { ...stops[stops.length - 1].color };
}

function rgba(c: RgbColor, alpha: number): string {
  const a = clamp(alpha, 0, 1);
  return `rgba(${c.r},${c.g},${c.b},${a.toFixed(3)})`;
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function sampleInteriorAngle(
  originX: number,
  originY: number,
  vw: number,
  vh: number,
  minRayDist: number,
  rand: () => number,
): { angle: number; rayDist: number } {
  let bestAngle = rand() * Math.PI * 2;
  let bestRay = computeVisibleRayDistance(originX, originY, bestAngle, vw, vh);

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = rand() * Math.PI * 2;
    const dist = computeVisibleRayDistance(originX, originY, candidate, vw, vh);
    if (dist >= minRayDist) {
      return { angle: candidate, rayDist: dist };
    }
    if (dist > bestRay) {
      bestRay = dist;
      bestAngle = candidate;
    }
  }

  return { angle: bestAngle, rayDist: bestRay };
}

function createParticles(
  count: number,
  direction: EclipseVortexDirection,
  originX: number,
  originY: number,
  orbRadius: number,
  vw: number,
  vh: number,
): VortexParticle[] {
  const seed =
    (Math.floor(Date.now()) ^
      (direction === 'to-dark' ? 0x51a3f2 : 0x9c4e17)) >>>
    0;
  const rand = createSeededRandom(seed);
  const particles: VortexParticle[] = [];

  const innerEdge = Math.max(11, orbRadius * 1.12);
  const minViewportDim = Math.max(240, Math.min(vw, vh));
  const innerMaxR = Math.max(innerEdge + 110, minViewportDim * 0.52);
  const innerSpan = innerMaxR - innerEdge;

  // 60% dense inner-to-mid spiral halo around the orb; 40% wide visible-interior sweep
  const innerCount = Math.round(count * 0.6);
  const wideCount = Math.max(0, count - innerCount);
  const minWideRay = minViewportDim * 0.36;

  // Band A: Dense inner-to-mid spiral vortex hugging the eclipse orb
  for (let i = 0; i < innerCount; i += 1) {
    const u = (i + rand()) / innerCount;
    const radialNorm = Math.pow(u, 1.15);

    // Keep tight full-circle halo right around the orb; bias mid-halo into the visible
    // viewport at peak swirl (350-750ms) when origin sits near a screen edge.
    const shear = 1.95 - radialNorm * 0.82;
    const baseOmega = (3.4 + rand() * 1.9) * shear;
    const angularSpeed =
      direction === 'to-dark' ? baseOmega : -baseOmega * 0.94;

    let angle = (i * 2.399963229728653 + (rand() - 0.5) * 0.42) % (Math.PI * 2);
    if (radialNorm > 0.16) {
      const targetAngle = sampleInteriorAngle(
        originX,
        originY,
        vw,
        vh,
        innerEdge + radialNorm * innerSpan * 0.82,
        rand,
      ).angle;
      // Pre-lead angle so particles rotate squarely into the visible interior at ~480ms
      const midSpinLead = angularSpeed * (0.36 + rand() * 0.16);
      angle = targetAngle - midSpinLead;
    }

    const startRadius =
      direction === 'to-dark'
        ? innerEdge + Math.pow(u, 1.65) * innerSpan * 0.26
        : innerEdge + (0.14 + radialNorm * 0.92) * innerSpan;
    const endRadius =
      direction === 'to-dark'
        ? innerEdge + (0.08 + radialNorm * 0.96) * innerSpan
        : innerEdge + Math.pow(u, 1.45) * innerSpan * 0.44;

    const arcBaseRad = 0.29 + (1 - radialNorm * 0.4) * 0.16;

    particles.push({
      band: 'inner',
      angle,
      radius: startRadius,
      startRadius,
      endRadius,
      radialNorm: radialNorm * 0.58,
      angularSpeed,
      arcBaseRad,
      width: 1.55 + (1 - radialNorm * 0.45) * 1.45 + rand() * 0.55,
      colorOffset: (rand() - 0.5) * 0.16,
      alphaScale: 0.78 + rand() * 0.22,
      twinkleFreq: 7.2 + rand() * 9.0,
      twinklePhase: rand() * Math.PI * 2,
      isHeroStar: rand() < 0.16,
    });
  }

  // Band B: Wide-viewport sweep biased strictly into visible screen interior
  const maxCornerDist =
    Math.hypot(
      Math.max(originX, vw - originX),
      Math.max(originY, vh - originY),
    ) * 1.04;

  for (let i = 0; i < wideCount; i += 1) {
    const u = (i + rand()) / Math.max(1, wideCount);
    const { angle, rayDist } = sampleInteriorAngle(
      originX,
      originY,
      vw,
      vh,
      minWideRay,
      rand,
    );

    const effectiveMaxR = Math.max(
      innerMaxR * 0.78,
      Math.min(maxCornerDist, rayDist * (0.94 + rand() * 0.12)),
    );
    const bandMinR = Math.min(effectiveMaxR * 0.42, minViewportDim * 0.24);
    const span = Math.max(80, effectiveMaxR - bandMinR);
    const radialNorm = 0.36 + u * 0.64;

    const shear = 1.18 - u * 0.42;
    const baseOmega = (2.15 + rand() * 1.35) * shear;
    const angularSpeed =
      direction === 'to-dark' ? baseOmega : -baseOmega * 0.94;

    // Pre-lead angle so wide streaks sweep across the visible viewport at 350-800ms
    const startAngle = angle - angularSpeed * (0.38 + rand() * 0.2);

    const startRadius =
      direction === 'to-dark'
        ? innerEdge + Math.pow(u, 1.3) * Math.min(span * 0.48, innerMaxR * 0.72)
        : bandMinR + Math.pow(u, 0.92) * span;
    const endRadius =
      direction === 'to-dark'
        ? bandMinR + Math.pow(u, 0.88) * span
        : innerEdge +
          Math.pow(u, 1.25) * Math.min(span * 0.56, innerMaxR * 0.82);

    const arcBaseRad = 0.2 + (1 - u * 0.38) * 0.15;

    particles.push({
      band: 'wide',
      angle: startAngle,
      radius: startRadius,
      startRadius,
      endRadius,
      radialNorm,
      angularSpeed,
      arcBaseRad,
      width: 1.3 + (1 - u * 0.35) * 1.25 + rand() * 0.45,
      colorOffset: (rand() - 0.5) * 0.18,
      alphaScale: 0.7 + rand() * 0.3,
      twinkleFreq: 6.5 + rand() * 8.5,
      twinklePhase: rand() * Math.PI * 2,
      isHeroStar: rand() < 0.18,
    });
  }

  return particles;
}

function createFlareRays(direction: EclipseVortexDirection): FlareRay[] {
  const rand = createSeededRandom(
    direction === 'to-dark' ? 0x7f19c3 : 0x3b88e1,
  );
  const count = direction === 'to-dark' ? 20 : 26;
  const rays: FlareRay[] = [];
  for (let i = 0; i < count; i += 1) {
    const baseAngle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    rays.push({
      angle: baseAngle,
      lengthScale: 0.78 + rand() * 0.88,
      width: 1.15 + rand() * 1.65,
      brightness: 0.68 + rand() * 0.32,
      phaseOffset: rand() * 0.14,
    });
  }
  return rays;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: RgbColor,
  alpha: number,
): void {
  if (alpha <= 0.02 || size <= 0.5) return;
  ctx.save();
  ctx.strokeStyle = rgba(color, alpha * 0.9);
  ctx.lineWidth = Math.max(0.75, size * 0.22);
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();

  ctx.fillStyle = `rgba(255,255,255,${clamp(alpha, 0, 1).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.8, size * 0.28), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawToDarkOrbEffects(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  orbRadius: number,
  vw: number,
  vh: number,
  p: number,
  rays: ReadonlyArray<FlareRay>,
): void {
  // Clip out the inner eclipsed lunar disc so bright corona/flare layers never
  // wash out the pitch-black Moon inside the concentric corona ring.
  ctx.save();
  if (typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
    ctx.beginPath();
    ctx.rect(0, 0, vw, vh);
    ctx.arc(cx, cy, orbRadius * 0.96, 0, Math.PI * 2, true);
    ctx.clip('evenodd');
  }

  // 1. Subtle cosmic dusk atmospheric halo around the eclipse orb
  const veilAlpha =
    smoothstep(0.0, 0.1, p) * (1 - smoothstep(0.36, 0.78, p)) * 0.24;
  if (veilAlpha > 0.004) {
    const veilR = orbRadius * (5.5 + easeOutCubic(p) * 24);
    const veil = ctx.createRadialGradient(
      cx,
      cy,
      orbRadius * 0.96,
      cx,
      cy,
      veilR,
    );
    veil.addColorStop(0, `rgba(9,12,24,${(veilAlpha * 1.2).toFixed(3)})`);
    veil.addColorStop(0.42, `rgba(24,14,42,${(veilAlpha * 0.75).toFixed(3)})`);
    veil.addColorStop(1, 'rgba(9,12,24,0)');
    ctx.fillStyle = veil;
    ctx.beginPath();
    ctx.arc(cx, cy, veilR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 2. Concentric totality corona flare burst synced with Moon arrival (0.06 - 0.42)
  const flareEnv = smoothstep(0.06, 0.14, p) * (1 - smoothstep(0.2, 0.44, p));
  if (flareEnv > 0.01) {
    const flareProgress = clamp((p - 0.05) / 0.39, 0, 1);
    const flashR = orbRadius * (2.6 + easeOutCubic(flareProgress) * 2.4);
    const flash = ctx.createRadialGradient(
      cx,
      cy,
      orbRadius * 0.94,
      cx,
      cy,
      flashR,
    );
    flash.addColorStop(0, `rgba(255,255,255,${(flareEnv * 0.95).toFixed(3)})`);
    flash.addColorStop(
      0.28,
      `rgba(254,240,138,${(flareEnv * 0.82).toFixed(3)})`,
    );
    flash.addColorStop(0.6, `rgba(251,146,60,${(flareEnv * 0.38).toFixed(3)})`);
    flash.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = flash;
    ctx.beginPath();
    ctx.arc(cx, cy, flashR, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineCap = 'round';
    for (const ray of rays) {
      const rayEnv = clamp(flareEnv * ray.brightness, 0, 1);
      if (rayEnv <= 0.02) continue;
      const innerR = orbRadius * 1.0;
      const outerR =
        orbRadius * (2.0 + ray.lengthScale * 3.1 * easeOutQuart(flareProgress));
      const cos = Math.cos(ray.angle);
      const sin = Math.sin(ray.angle);

      ctx.strokeStyle = `rgba(254,240,138,${(rayEnv * 0.82).toFixed(3)})`;
      ctx.lineWidth = ray.width;
      ctx.beginPath();
      ctx.moveTo(cx + cos * innerR, cy + sin * innerR);
      ctx.lineTo(cx + cos * outerR, cy + sin * outerR);
      ctx.stroke();
    }
  }

  // 3. Expanding corona glow pulse + razor-sharp silver-cream corona ring
  const coronaEnv = smoothstep(0.05, 0.16, p) * (1 - smoothstep(0.72, 0.98, p));
  if (coronaEnv > 0.008) {
    const outerCoronaR = orbRadius * (3.2 + easeOutCubic(p) * 2.1);
    const coronaGrad = ctx.createRadialGradient(
      cx,
      cy,
      orbRadius * 0.94,
      cx,
      cy,
      outerCoronaR,
    );
    coronaGrad.addColorStop(0, 'rgba(255,250,235,0)');
    coronaGrad.addColorStop(
      0.12,
      `rgba(255,248,225,${(coronaEnv * 0.85).toFixed(3)})`,
    );
    coronaGrad.addColorStop(
      0.3,
      `rgba(244,114,182,${(coronaEnv * 0.26).toFixed(3)})`,
    );
    coronaGrad.addColorStop(
      0.58,
      `rgba(167,139,250,${(coronaEnv * 0.16).toFixed(3)})`,
    );
    coronaGrad.addColorStop(1, 'rgba(96,165,250,0)');

    ctx.fillStyle = coronaGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerCoronaR, 0, Math.PI * 2);
    ctx.fill();

    // Razor-sharp eclipse corona ring hugging the orb edge
    ctx.strokeStyle = `rgba(255,251,238,${(coronaEnv * 0.95).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.3, orbRadius * 0.1);
    ctx.beginPath();
    ctx.arc(cx, cy, orbRadius * 1.03, 0, Math.PI * 2);
    ctx.stroke();

    // Expanding chromatic corona wave ring
    const pulseP = clamp((p - 0.06) / 0.58, 0, 1);
    if (pulseP > 0 && pulseP < 1) {
      const waveAlpha = (1 - pulseP) * (1 - pulseP) * 0.44;
      const waveR = orbRadius * (1.15 + easeOutCubic(pulseP) * 8.5);
      const waveColor = sampleVortexPalette('to-dark', 0.22 + pulseP * 0.68);
      ctx.strokeStyle = rgba(waveColor, waveAlpha);
      ctx.lineWidth = Math.max(1.1, 2.8 * (1 - pulseP));
      ctx.beginPath();
      ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
  ctx.restore();
}

function drawToLightOrbEffects(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  orbRadius: number,
  p: number,
  rays: ReadonlyArray<FlareRay>,
): void {
  // 1. Concentric fiery amber-orange sunrise bloom centered strictly on the Sun orb (0.02 - 0.54)
  const crescentEnv =
    smoothstep(0.02, 0.14, p) * (1 - smoothstep(0.36, 0.62, p));
  if (crescentEnv > 0.01) {
    const glowR = orbRadius * (2.6 + easeOutCubic(p) * 2.2);
    const glow = ctx.createRadialGradient(
      cx,
      cy,
      orbRadius * 0.2,
      cx,
      cy,
      glowR,
    );
    glow.addColorStop(0, `rgba(253,224,71,${(crescentEnv * 0.66).toFixed(3)})`);
    glow.addColorStop(
      0.4,
      `rgba(251,146,60,${(crescentEnv * 0.48).toFixed(3)})`,
    );
    glow.addColorStop(
      0.74,
      `rgba(244,63,94,${(crescentEnv * 0.22).toFixed(3)})`,
    );
    glow.addColorStop(1, 'rgba(234,88,12,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Radiant golden solar bloom + outward golden flare rays bursting as daylight returns
  const burstP = clamp((p - 0.36) / 0.62, 0, 1);
  if (burstP > 0 && burstP < 1) {
    const burstEnv =
      smoothstep(0.0, 0.2, burstP) * (1 - smoothstep(0.52, 1.0, burstP));
    const sunHaloR = orbRadius * (3.0 + easeOutCubic(burstP) * 6.2);
    const halo = ctx.createRadialGradient(
      cx,
      cy,
      orbRadius * 0.35,
      cx,
      cy,
      sunHaloR,
    );
    halo.addColorStop(0, `rgba(255,253,235,${(burstEnv * 0.82).toFixed(3)})`);
    halo.addColorStop(0.32, `rgba(253,224,71,${(burstEnv * 0.56).toFixed(3)})`);
    halo.addColorStop(0.66, `rgba(249,115,22,${(burstEnv * 0.28).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, sunHaloR, 0, Math.PI * 2);
    ctx.fill();

    // Outward bursting golden-amber solar flare rays (vivid over light backgrounds)
    ctx.save();
    ctx.lineCap = 'round';
    for (const ray of rays) {
      const localP = clamp(
        (burstP - ray.phaseOffset) / (1 - ray.phaseOffset),
        0,
        1,
      );
      if (localP <= 0 || localP >= 1) continue;
      const rayAlpha =
        smoothstep(0.0, 0.18, localP) *
        (1 - smoothstep(0.48, 1.0, localP)) *
        ray.brightness;
      if (rayAlpha <= 0.02) continue;

      const travel = easeOutQuart(localP);
      const startR = orbRadius * (1.08 + travel * 2.8 * ray.lengthScale);
      const streakLen =
        orbRadius * (1.5 + (1 - localP) * 2.9) * ray.lengthScale;
      const endR = startR + streakLen;
      const cos = Math.cos(ray.angle);
      const sin = Math.sin(ray.angle);

      const tailX = cx + cos * startR;
      const tailY = cy + sin * startR;
      const headX = cx + cos * endR;
      const headY = cy + sin * endR;

      ctx.strokeStyle = `rgba(234,88,12,${(rayAlpha * 0.78).toFixed(3)})`;
      ctx.lineWidth = ray.width;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(headX, headY);
      ctx.stroke();

      ctx.strokeStyle = `rgba(250,204,21,${(rayAlpha * 0.92).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.85, ray.width * 0.56);
      ctx.beginPath();
      ctx.moveTo(
        tailX + (headX - tailX) * 0.42,
        tailY + (headY - tailY) * 0.42,
      );
      ctx.lineTo(headX, headY);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function cleanupActiveEclipseVortex(): void {
  if (activeCleanup) {
    const fn = activeCleanup;
    activeCleanup = null;
    fn();
  }
}

export function triggerEclipseVortex(opts: EclipseVortexOptions): () => void {
  // Always clear any in-flight vortex first so rapid clicks never leak canvases
  cleanupActiveEclipseVortex();

  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !document.body ||
    isReducedMotionPreferred()
  ) {
    return () => {};
  }

  const direction: EclipseVortexDirection = opts.direction;
  const anchorEl = opts.anchorEl ?? null;
  let currentOriginX = Number.isFinite(opts.originX)
    ? opts.originX
    : window.innerWidth / 2;
  let currentOriginY = Number.isFinite(opts.originY)
    ? opts.originY
    : window.innerHeight / 2;
  let currentOrbRadius =
    typeof opts.orbRadius === 'number' &&
    Number.isFinite(opts.orbRadius) &&
    opts.orbRadius > 0
      ? opts.orbRadius
      : 14;

  const canvas = document.createElement('canvas');
  canvas.setAttribute(VORTEX_CANVAS_ATTR, direction);
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.position = 'fixed';
  canvas.style.top = '0';
  canvas.style.left = '0';
  canvas.style.right = '0';
  canvas.style.bottom = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.maxWidth = 'none';
  canvas.style.maxHeight = 'none';
  canvas.style.margin = '0';
  canvas.style.padding = '0';
  canvas.style.border = '0';
  canvas.style.display = 'block';
  canvas.style.boxSizing = 'border-box';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  canvas.style.contain = 'layout style paint';

  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    return () => {};
  }

  let vw = window.innerWidth || 1280;
  let vh = window.innerHeight || 800;
  let canvasLeft = 0;
  let canvasTop = 0;
  let lastDpr = Math.min(window.devicePixelRatio || 1, VORTEX_MAX_DPR);
  let scaleX = lastDpr;
  let scaleY = lastDpr;

  const readCanvasRect = () =>
    typeof canvas.getBoundingClientRect === 'function'
      ? canvas.getBoundingClientRect()
      : null;

  const syncCanvasSize = () => {
    const rect = readCanvasRect();
    const measuredW =
      rect && rect.width > 0 ? rect.width : window.innerWidth || 1280;
    const measuredH =
      rect && rect.height > 0 ? rect.height : window.innerHeight || 800;
    canvasLeft = rect && Number.isFinite(rect.left) ? rect.left : 0;
    canvasTop = rect && Number.isFinite(rect.top) ? rect.top : 0;
    vw = Math.max(1, measuredW);
    vh = Math.max(1, measuredH);
    const dpr = Math.min(window.devicePixelRatio || 1, VORTEX_MAX_DPR);
    lastDpr = dpr;
    const targetW = Math.max(1, Math.round(vw * dpr));
    const targetH = Math.max(1, Math.round(vh * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    scaleX = targetW / vw;
    scaleY = targetH / vh;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  };

  const syncOrigin = () => {
    const rect = readCanvasRect();
    const nextDpr = Math.min(window.devicePixelRatio || 1, VORTEX_MAX_DPR);
    if (rect && rect.width > 0 && rect.height > 0) {
      if (
        Math.abs(rect.width - vw) > 0.5 ||
        Math.abs(rect.height - vh) > 0.5 ||
        Math.abs(nextDpr - lastDpr) > 0.001
      ) {
        syncCanvasSize();
      } else {
        canvasLeft = Number.isFinite(rect.left) ? rect.left : 0;
        canvasTop = Number.isFinite(rect.top) ? rect.top : 0;
      }
    } else if (Math.abs(nextDpr - lastDpr) > 0.001) {
      syncCanvasSize();
    }

    if (
      anchorEl &&
      anchorEl.isConnected !== false &&
      typeof anchorEl.getBoundingClientRect === 'function'
    ) {
      const anchorRect = anchorEl.getBoundingClientRect();
      if (anchorRect.width > 0 && anchorRect.height > 0) {
        currentOriginX = anchorRect.left + anchorRect.width / 2 - canvasLeft;
        currentOriginY = anchorRect.top + anchorRect.height / 2 - canvasTop;
        currentOrbRadius = Math.max(
          8,
          Math.min(anchorRect.width, anchorRect.height) / 2,
        );
      }
    } else if (canvasLeft !== 0 || canvasTop !== 0) {
      currentOriginX =
        (Number.isFinite(opts.originX) ? opts.originX : vw / 2) - canvasLeft;
      currentOriginY =
        (Number.isFinite(opts.originY) ? opts.originY : vh / 2) - canvasTop;
    }
  };

  syncCanvasSize();
  syncOrigin();

  const particleCount = computeParticleCount(vw);
  const particles = createParticles(
    particleCount,
    direction,
    currentOriginX,
    currentOriginY,
    currentOrbRadius,
    vw,
    vh,
  );
  const flareRays = createFlareRays(direction);

  let disposed = false;
  let rafId: number | null = null;
  let safetyTimer: ReturnType<typeof setTimeout> | null = null;
  let startTime: number | null = null;
  let lastTime: number | null = null;

  const visualViewport =
    typeof window.visualViewport !== 'undefined' ? window.visualViewport : null;

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (safetyTimer !== null) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    window.removeEventListener('resize', syncCanvasSize);
    if (visualViewport) {
      visualViewport.removeEventListener('resize', syncCanvasSize);
      visualViewport.removeEventListener('scroll', syncOrigin);
    }
    if (canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    if (activeCleanup === cleanup) {
      activeCleanup = null;
    }
  };

  activeCleanup = cleanup;
  window.addEventListener('resize', syncCanvasSize, { passive: true });
  if (visualViewport) {
    visualViewport.addEventListener('resize', syncCanvasSize, {
      passive: true,
    });
    visualViewport.addEventListener('scroll', syncOrigin, { passive: true });
  }
  safetyTimer = setTimeout(
    cleanup,
    VORTEX_DURATION_MS + SAFETY_CLEANUP_BUFFER_MS,
  );

  const renderFrame = (now: number) => {
    if (disposed) return;
    if (startTime === null) {
      startTime = now;
      lastTime = now;
    }

    const elapsed = Math.max(0, now - startTime);
    const dt = clamp((now - (lastTime ?? now)) / 1000, 0.001, 0.05);
    lastTime = now;

    const p = clamp(elapsed / VORTEX_DURATION_MS, 0, 1);

    syncOrigin();
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    if (direction === 'to-dark') {
      drawToDarkOrbEffects(
        ctx,
        currentOriginX,
        currentOriginY,
        currentOrbRadius,
        vw,
        vh,
        p,
        flareRays,
      );
    } else {
      drawToLightOrbEffects(
        ctx,
        currentOriginX,
        currentOriginY,
        currentOrbRadius,
        p,
        flareRays,
      );
    }

    // Swirl velocity & streak envelopes: vivid curved swirl throughout 250-850ms
    let spinFactor: number;
    let streakFactor: number;
    let globalAlpha: number;

    if (direction === 'to-dark') {
      const rampUp = smoothstep(0.0, 0.06, p);
      const decay = Math.pow(1 - smoothstep(0.32, 0.86, p), 1.45);
      spinFactor = rampUp * decay;
      streakFactor = rampUp * Math.pow(1 - smoothstep(0.38, 0.84, p), 1.25);
      globalAlpha = smoothstep(0.0, 0.05, p) * (1 - smoothstep(0.78, 1.0, p));
    } else {
      const wakeUp = smoothstep(0.0, 0.14, p);
      const sustain = 1 - smoothstep(0.56, 0.94, p);
      spinFactor = wakeUp * (0.25 + 0.92 * sustain);
      streakFactor = wakeUp * (0.2 + 0.95 * sustain);
      globalAlpha = smoothstep(0.0, 0.07, p) * (1 - smoothstep(0.76, 1.0, p));
    }

    // Slower radial expansion keeps the dense spiral halo richly clustered around the orb
    const innerRadialEase =
      direction === 'to-dark'
        ? easeOutCubic(clamp(p / 0.84, 0, 1))
        : easeInOutQuad(clamp(p / 0.92, 0, 1));
    const wideRadialEase =
      direction === 'to-dark'
        ? easeOutCubic(clamp(p / 0.76, 0, 1))
        : easeInOutQuad(clamp(p / 0.9, 0, 1));

    ctx.save();
    ctx.globalCompositeOperation =
      direction === 'to-dark' ? 'lighter' : 'source-over';
    ctx.lineCap = 'round';

    const elapsedSec = elapsed / 1000;

    for (let i = 0; i < particles.length; i += 1) {
      const pt = particles[i];
      const omega = pt.angularSpeed * spinFactor;
      pt.angle += omega * dt;

      const radialEase = pt.band === 'inner' ? innerRadialEase : wideRadialEase;
      pt.radius = pt.startRadius + (pt.endRadius - pt.startRadius) * radialEase;

      const r = pt.radius;
      if (r < currentOrbRadius * 0.94) continue;

      const headX = currentOriginX + Math.cos(pt.angle) * r;
      const headY = currentOriginY + Math.sin(pt.angle) * r;

      // Skip particles well outside the viewport (allow margin for long curved tails)
      if (
        headX < -120 ||
        headX > vw + 120 ||
        headY < -120 ||
        headY > vh + 120
      ) {
        continue;
      }

      // Radial + temporal chromatic progression matching the reference video
      const colorPhase =
        direction === 'to-dark'
          ? clamp(p * 1.12 + pt.radialNorm * 0.28 + pt.colorOffset, 0, 1)
          : clamp(p * 1.14 + (1 - pt.radialNorm) * 0.24 + pt.colorOffset, 0, 1);
      const color = sampleVortexPalette(direction, colorPhase);

      const slowness = 1 - clamp(streakFactor * 1.35, 0, 1);
      const twinkle =
        1 -
        slowness *
          0.42 *
          (0.5 + 0.5 * Math.sin(elapsedSec * pt.twinkleFreq + pt.twinklePhase));

      const inwardFade =
        direction === 'to-light'
          ? smoothstep(currentOrbRadius * 1.0, currentOrbRadius * 2.1, r)
          : 1;

      const alpha = globalAlpha * pt.alphaScale * twinkle * inwardFade;
      if (alpha <= 0.015) continue;

      // Multi-segment curved polar spiral arc so trails clearly wrap around (cx, cy)
      const desiredArcRad = clamp(pt.arcBaseRad * streakFactor, 0, 0.46);
      const maxPixelLen = pt.band === 'inner' ? 88 : 96;
      const clampedArcRad = Math.min(
        desiredArcRad,
        maxPixelLen / Math.max(r, 1),
      );
      const signedArc = (pt.angularSpeed >= 0 ? 1 : -1) * clampedArcRad;
      const arcPixelLength = clampedArcRad * r;

      if (arcPixelLength > 2.6) {
        const radialDrag =
          direction === 'to-dark'
            ? -Math.min(26, arcPixelLength * 0.24)
            : Math.min(22, arcPixelLength * 0.2);

        const a100 = pt.angle - signedArc;
        const a75 = pt.angle - signedArc * 0.75;
        const a50 = pt.angle - signedArc * 0.5;
        const a25 = pt.angle - signedArc * 0.25;

        const r100 = Math.max(currentOrbRadius * 0.92, r + radialDrag);
        const r75 = Math.max(currentOrbRadius * 0.92, r + radialDrag * 0.75);
        const r50 = Math.max(currentOrbRadius * 0.92, r + radialDrag * 0.5);
        const r25 = Math.max(currentOrbRadius * 0.92, r + radialDrag * 0.25);

        const x100 = currentOriginX + Math.cos(a100) * r100;
        const y100 = currentOriginY + Math.sin(a100) * r100;
        const x75 = currentOriginX + Math.cos(a75) * r75;
        const y75 = currentOriginY + Math.sin(a75) * r75;
        const x50 = currentOriginX + Math.cos(a50) * r50;
        const y50 = currentOriginY + Math.sin(a50) * r50;
        const x25 = currentOriginX + Math.cos(a25) * r25;
        const y25 = currentOriginY + Math.sin(a25) * r25;

        // Trailing half of curved spiral arc (soft taper)
        ctx.strokeStyle = rgba(color, alpha * 0.46);
        ctx.lineWidth = Math.max(0.85, pt.width * 0.85);
        ctx.beginPath();
        ctx.moveTo(x100, y100);
        ctx.quadraticCurveTo(x75, y75, x50, y50);
        ctx.stroke();

        // Leading half of curved spiral arc (rich vivid body)
        ctx.strokeStyle = rgba(color, alpha * 0.96);
        ctx.lineWidth = pt.width;
        ctx.beginPath();
        ctx.moveTo(x50, y50);
        ctx.quadraticCurveTo(x25, y25, headX, headY);
        ctx.stroke();

        // Crisp luminous leading spark tip
        if (direction === 'to-dark') {
          ctx.fillStyle = `rgba(255,252,240,${(alpha * 0.88).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(
            headX,
            headY,
            Math.max(0.75, pt.width * 0.44),
            0,
            Math.PI * 2,
          );
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255,244,214,${(alpha * 0.72).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(
            headX,
            headY,
            Math.max(0.65, pt.width * 0.36),
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      } else {
        // Pinpoint deep-space star (or 4-point hero star glint)
        const starRadius = Math.max(0.85, pt.width * 0.56);
        if (pt.isHeroStar && direction === 'to-dark') {
          drawFourPointStar(ctx, headX, headY, starRadius * 2.9, color, alpha);
        } else {
          ctx.fillStyle = rgba(color, alpha * 0.95);
          ctx.beginPath();
          ctx.arc(headX, headY, starRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();

    if (p >= 1) {
      cleanup();
      return;
    }

    rafId = window.requestAnimationFrame(renderFrame);
  };

  if (typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(renderFrame);
  } else {
    cleanup();
  }

  return cleanup;
}
