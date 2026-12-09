import {
  type Mat4,
  type Vec3,
  buildGeodesicSphereGeometry,
  buildScreenRay,
  createMat4,
  intersectRaySphere,
  mat4ComposeTRS,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectWorldToScreen,
  transformPointMat4,
  vec3Cross,
  vec3Dot,
  vec3Normalize,
  vec3Sub,
} from '@/lib/about/math3d';
import {
  type HeroNodeAnchor,
  type HeroNodeId,
  type HeroRenderMode,
  type HeroTelemetrySnapshot,
  type IHeroEngine,
  computeEngineerPositions,
  createPacketSeeds,
  evaluateBusPacketPosition,
  HERO_CORE_POS,
  HERO_CORE_RADIUS,
  HERO_ENGINEERS,
  HERO_FLOOR_Y,
  HERO_STACK_RINGS,
} from '@/lib/about/webgl2-hero-engine';

const DEFAULT_AZIMUTH = 0.42;
const DEFAULT_ELEVATION = 0.34;
const DEFAULT_DISTANCE = 6.45;

function rgbToCss(rgb: [number, number, number], alpha = 1): string {
  const r = Math.round(Math.min(1, Math.max(0, rgb[0])) * 255);
  const g = Math.round(Math.min(1, Math.max(0, rgb[1])) * 255);
  const b = Math.round(Math.min(1, Math.max(0, rgb[2])) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

export function createCanvas2DHeroFallback(
  canvas: HTMLCanvasElement,
  initialDark: boolean,
): IHeroEngine | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const coreGeom = buildGeodesicSphereGeometry(HERO_CORE_RADIUS, 1, true);
  const packetSeeds = createPacketSeeds(72);

  let mode: HeroRenderMode = 'solid';
  let isDark = initialDark;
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

  const projMat: Mat4 = createMat4();
  const viewMat: Mat4 = createMat4();
  const viewProjMat: Mat4 = createMat4();
  const invViewProjMat: Mat4 = createMat4();
  const coreModelMat: Mat4 = createMat4();
  const ringModelMat: Mat4 = createMat4();
  const packetTmpPos: Vec3 = [0, 0, 0];

  let latestEngPos = computeEngineerPositions(0);
  const anchors: HeroNodeAnchor[] = [
    { id: 'core', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'phuoc', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'nguyen', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'hieu', x: 0, y: 0, visible: true, depth: 0 },
  ];

  let fpsAccumTime = 0;
  let fpsFrames = 0;
  let measuredFps = 60;
  let measuredFrameMs = 16.6;
  let lastVerts = 0;
  let lastTris = 0;
  let lastDrawCalls = 0;

  const lightDir: Vec3 = vec3Normalize([0.55, 0.82, 0.62]);

  const updateCamera = (): Vec3 => {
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
    return camPos;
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

    updateCamera();
    latestEngPos = computeEngineerPositions(elapsed);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    lastVerts = 0;
    lastTris = 0;
    lastDrawCalls = 0;

    // 1. Perspective Floor Grid
    ctx.strokeStyle = isDark
      ? 'rgba(130, 150, 224, 0.18)'
      : 'rgba(65, 82, 130, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const gridLimit = 4.2;
    const gridStep = 0.84;
    for (let g = -gridLimit; g <= gridLimit + 0.01; g += gridStep) {
      const a0 = projectWorldToScreen(
        [-gridLimit, HERO_FLOOR_Y, g],
        viewProjMat,
        width,
        height,
      );
      const a1 = projectWorldToScreen(
        [gridLimit, HERO_FLOOR_Y, g],
        viewProjMat,
        width,
        height,
      );
      if (a0.visible && a1.visible) {
        ctx.moveTo(a0.x, a0.y);
        ctx.lineTo(a1.x, a1.y);
      }
      const b0 = projectWorldToScreen(
        [g, HERO_FLOOR_Y, -gridLimit],
        viewProjMat,
        width,
        height,
      );
      const b1 = projectWorldToScreen(
        [g, HERO_FLOOR_Y, gridLimit],
        viewProjMat,
        width,
        height,
      );
      if (b0.visible && b1.visible) {
        ctx.moveTo(b0.x, b0.y);
        ctx.lineTo(b1.x, b1.y);
      }
    }
    ctx.stroke();
    lastDrawCalls += 1;

    // Floor orbit ring guide
    ctx.strokeStyle = isDark
      ? 'rgba(167, 139, 250, 0.24)'
      : 'rgba(105, 65, 198, 0.2)';
    ctx.beginPath();
    const orbitGuideSegs = 48;
    for (let i = 0; i <= orbitGuideSegs; i += 1) {
      const a = (i / orbitGuideSegs) * Math.PI * 2;
      const p = projectWorldToScreen(
        [Math.cos(a) * 2.26, HERO_FLOOR_Y, Math.sin(a) * 2.26],
        viewProjMat,
        width,
        height,
      );
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    lastDrawCalls += 1;

    // 2. Five Internal Stack Rings
    for (let rIdx = 0; rIdx < HERO_STACK_RINGS.length; rIdx += 1) {
      const ring = HERO_STACK_RINGS[rIdx];
      mat4ComposeTRS(
        ringModelMat,
        HERO_CORE_POS,
        [ring.tiltX, elapsed * ring.speed + rIdx * 0.55, ring.tiltZ],
        [1, 1, 1],
      );
      const col = isDark ? ring.darkRgb : ring.lightRgb;
      ctx.strokeStyle = rgbToCss(col, mode === 'wireframe' ? 0.72 : 0.45);
      ctx.lineWidth = mode === 'wireframe' ? 1.35 : 1.5;
      ctx.beginPath();
      const segs = 36;
      for (let s = 0; s <= segs; s += 1) {
        const theta = (s / segs) * Math.PI * 2;
        const wp = transformPointMat4(ringModelMat, [
          Math.cos(theta) * ring.radius,
          0,
          Math.sin(theta) * ring.radius,
        ]);
        const sp = projectWorldToScreen(wp, viewProjMat, width, height);
        if (mode === 'points') {
          if (s < segs && sp.visible) {
            ctx.fillStyle = rgbToCss(col, 0.85);
            ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
          }
        } else if (s === 0) {
          ctx.moveTo(sp.x, sp.y);
        } else {
          ctx.lineTo(sp.x, sp.y);
        }
      }
      if (mode !== 'points') ctx.stroke();
      lastVerts += segs;
      lastDrawCalls += 1;
    }

    // 3. Central Geodesic Core (depth-sorted triangles)
    const coreHl =
      selectedNode === 'core' ? 1 : hoveredNode === 'core' ? 0.5 : 0;
    const coreScale = 1 + coreHl * 0.06;
    mat4ComposeTRS(
      coreModelMat,
      HERO_CORE_POS,
      [0.24 + elapsed * 0.14, elapsed * 0.22, 0.12],
      [coreScale, coreScale, coreScale],
    );

    interface CoreTri {
      p0: { x: number; y: number };
      p1: { x: number; y: number };
      p2: { x: number; y: number };
      depth: number;
      shade: number;
    }

    const coreTris: CoreTri[] = [];
    const posArr = coreGeom.positions;
    for (let i = 0; i < coreGeom.triangleCount; i += 1) {
      const b = i * 9;
      const w0 = transformPointMat4(coreModelMat, [
        posArr[b],
        posArr[b + 1],
        posArr[b + 2],
      ]);
      const w1 = transformPointMat4(coreModelMat, [
        posArr[b + 3],
        posArr[b + 4],
        posArr[b + 5],
      ]);
      const w2 = transformPointMat4(coreModelMat, [
        posArr[b + 6],
        posArr[b + 7],
        posArr[b + 8],
      ]);

      const s0 = projectWorldToScreen(w0, viewProjMat, width, height);
      const s1 = projectWorldToScreen(w1, viewProjMat, width, height);
      const s2 = projectWorldToScreen(w2, viewProjMat, width, height);
      if (!s0.visible || !s1.visible || !s2.visible) continue;

      const normal = vec3Normalize(vec3Cross(vec3Sub(w1, w0), vec3Sub(w2, w0)));
      const shade = Math.max(0.22, vec3Dot(normal, lightDir) * 0.72 + 0.35);

      coreTris.push({
        p0: s0,
        p1: s1,
        p2: s2,
        depth: (s0.ndcZ + s1.ndcZ + s2.ndcZ) / 3,
        shade,
      });
    }

    coreTris.sort((a, b) => b.depth - a.depth);
    const coreBase: [number, number, number] = isDark
      ? [0.44, 0.38, 0.88]
      : [0.41, 0.28, 0.74];

    for (const tri of coreTris) {
      if (mode === 'points') {
        ctx.fillStyle = rgbToCss(coreBase, 0.88);
        ctx.beginPath();
        ctx.arc(tri.p0.x, tri.p0.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      ctx.beginPath();
      ctx.moveTo(tri.p0.x, tri.p0.y);
      ctx.lineTo(tri.p1.x, tri.p1.y);
      ctx.lineTo(tri.p2.x, tri.p2.y);
      ctx.closePath();

      if (mode === 'solid') {
        ctx.fillStyle = rgbToCss(
          [
            coreBase[0] * (tri.shade + coreHl * 0.25),
            coreBase[1] * (tri.shade + coreHl * 0.25),
            coreBase[2] * (tri.shade + coreHl * 0.25),
          ],
          0.9,
        );
        ctx.fill();
        ctx.strokeStyle = isDark
          ? 'rgba(182, 146, 246, 0.34)'
          : 'rgba(105, 65, 198, 0.24)';
        ctx.lineWidth = 0.75;
        ctx.stroke();
      } else {
        ctx.fillStyle = rgbToCss(coreBase, isDark ? 0.1 : 0.08);
        ctx.fill();
        ctx.strokeStyle = rgbToCss(coreBase, 0.85);
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }
    }
    lastVerts += coreGeom.vertexCount;
    lastTris += mode === 'points' ? 0 : coreTris.length;
    lastDrawCalls += 1;

    // 4. Bus Data Packets
    for (let i = 0; i < packetSeeds.length; i += 1) {
      const seed = packetSeeds[i];
      const colorIdx = evaluateBusPacketPosition(
        seed,
        elapsed,
        latestEngPos,
        packetTmpPos,
      );
      const sp = projectWorldToScreen(packetTmpPos, viewProjMat, width, height);
      if (!sp.visible) continue;
      const engSpec = HERO_ENGINEERS[colorIdx];
      const col = isDark ? engSpec.darkRgb : engSpec.lightRgb;
      const r = 2.6 * seed.scale;
      ctx.fillStyle = rgbToCss(col, 0.88);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    lastVerts += packetSeeds.length * 8;
    lastDrawCalls += 1;

    // 5. Three Strictly Equal-Size Orbiting Engineer Nodes
    const sortedEng = HERO_ENGINEERS.map((eng) => {
      const pos = latestEngPos[eng.id];
      const proj = projectWorldToScreen(pos, viewProjMat, width, height);
      return { eng, pos, proj };
    }).sort((a, b) => b.proj.ndcZ - a.proj.ndcZ);

    for (const item of sortedEng) {
      const { eng, proj } = item;
      if (!proj.visible) continue;
      const col = isDark ? eng.darkRgb : eng.lightRgb;
      const isSel = selectedNode === eng.id;
      const isHov = hoveredNode === eng.id;
      const baseR = Math.max(13, Math.min(26, width * 0.028));
      const r = baseR * (isSel ? 1.15 : isHov ? 1.08 : 1);

      // Soft radial glow
      const halo = ctx.createRadialGradient(
        proj.x,
        proj.y,
        r * 0.2,
        proj.x,
        proj.y,
        r * 2.4,
      );
      halo.addColorStop(0, rgbToCss(col, isSel ? 0.5 : 0.3));
      halo.addColorStop(1, rgbToCss(col, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Equal sphere body or CAD circle
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
      if (mode === 'solid') {
        const grad = ctx.createRadialGradient(
          proj.x - r * 0.32,
          proj.y - r * 0.32,
          r * 0.12,
          proj.x,
          proj.y,
          r,
        );
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.32, rgbToCss(col, 1));
        grad.addColorStop(
          1,
          rgbToCss([col[0] * 0.48, col[1] * 0.48, col[2] * 0.48], 1),
        );
        ctx.fillStyle = grad;
        ctx.fill();
      } else if (mode === 'wireframe') {
        ctx.fillStyle = rgbToCss(col, 0.14);
        ctx.fill();
        ctx.strokeStyle = rgbToCss(col, 0.95);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.strokeStyle = rgbToCss(col, 0.9);
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Outer tilted gimbal ring
      ctx.strokeStyle = rgbToCss(col, 0.65);
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.ellipse(proj.x, proj.y, r * 1.48, r * 0.56, 0.38, 0, Math.PI * 2);
      ctx.stroke();
      lastDrawCalls += 1;
    }

    // 6. Update projected DOM anchors
    const coreAnchor = projectWorldToScreen(
      [HERO_CORE_POS[0], HERO_CORE_POS[1] - 0.98, HERO_CORE_POS[2]],
      viewProjMat,
      width,
      height,
    );
    anchors[0] = {
      id: 'core',
      x: coreAnchor.x,
      y: coreAnchor.y,
      visible: coreAnchor.visible,
      depth: coreAnchor.ndcZ,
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
        const hit = intersectRaySphere(ray, latestEngPos[eng.id], 0.58);
        if (hit !== null && hit < bestT) {
          bestT = hit;
          bestId = eng.id;
        }
      }
      const coreHit = intersectRaySphere(ray, HERO_CORE_POS, 0.96);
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
    getTelemetry(): HeroTelemetrySnapshot {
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
        rendererLabel: 'Canvas2D 3D',
        dpr: Number(dpr.toFixed(2)),
        azimuthDeg: effAzDeg < 0 ? effAzDeg + 360 : effAzDeg,
        elevationDeg: effElDeg,
      };
    },
    getAnchors() {
      return anchors;
    },
    dispose() {
      disposed = true;
    },
  };
}
