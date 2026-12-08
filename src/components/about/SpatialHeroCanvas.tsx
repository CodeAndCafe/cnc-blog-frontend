'use client';

import React, { useEffect, useRef } from 'react';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

interface SpatialHeroCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  activeLayerRef?: React.MutableRefObject<number>;
  activeLayer?: number;
  beaconLabels?: [string, string, string];
  className?: string;
}

const DEFAULT_BEACON_LABELS: [string, string, string] = [
  'Hiếu · Lead',
  'Phước · Core',
  'Nguyên · UI',
];

const CUBE_VERTICES: Vec3[] = [
  { x: -1, y: -1, z: -1 },
  { x: 1, y: -1, z: -1 },
  { x: 1, y: 1, z: -1 },
  { x: -1, y: 1, z: -1 },
  { x: -1, y: -1, z: 1 },
  { x: 1, y: -1, z: 1 },
  { x: 1, y: 1, z: 1 },
  { x: -1, y: 1, z: 1 },
];

const CUBE_EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

const OCTA_VERTICES: Vec3[] = [
  { x: 0, y: -1.48, z: 0 },
  { x: 1.48, y: 0, z: 0 },
  { x: 0, y: 0, z: 1.48 },
  { x: -1.48, y: 0, z: 0 },
  { x: 0, y: 0, z: -1.48 },
  { x: 0, y: 1.48, z: 0 },
];

const OCTA_EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [5, 1],
  [5, 2],
  [5, 3],
  [5, 4],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 1],
];

// Deterministic orbital dust points (no Math.random hydration/frame jitter)
const ORBIT_NODES: Array<{
  angle: number;
  radius: number;
  yOffset: number;
  speed: number;
  size: number;
}> = Array.from({ length: 24 }, (_, idx) => {
  const golden = idx * 2.399963229728653;
  return {
    angle: golden,
    radius: 1.65 + ((idx * 37) % 100) / 110,
    yOffset: (((idx * 53) % 100) / 100 - 0.5) * 1.9,
    speed: 0.12 + ((idx * 19) % 10) * 0.014,
    size: 1.3 + (idx % 3) * 0.65,
  };
});

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate around Y
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = p.x * cosY + p.z * sinY;
  const z1 = -p.x * sinY + p.z * cosY;

  // Rotate around X
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = p.y * cosX - z1 * sinX;
  const z2 = p.y * sinX + z1 * cosX;

  // Rotate around Z
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const x3 = x1 * cosZ - y2 * sinZ;
  const y3 = x1 * sinZ + y2 * cosZ;

  return { x: x3, y: y3, z: z2 };
}

function projectPoint(
  p: Vec3,
  width: number,
  height: number,
  fov: number,
  cameraZ: number,
): ProjectedPoint {
  const denom = Math.max(0.6, cameraZ - p.z);
  const scale = fov / denom;
  return {
    x: width * 0.5 + p.x * scale,
    y: height * 0.5 + p.y * scale,
    z: p.z,
    scale,
  };
}

export default function SpatialHeroCanvas({
  scrollProgressRef,
  pointerRef,
  activeLayerRef,
  activeLayer,
  beaconLabels = DEFAULT_BEACON_LABELS,
  className,
}: SpatialHeroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelsRef = useRef<[string, string, string]>(beaconLabels);
  const propActiveLayerRef = useRef<number | undefined>(activeLayer);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    labelsRef.current = beaconLabels;
    redrawRef.current?.();
  }, [beaconLabels]);

  useEffect(() => {
    propActiveLayerRef.current = activeLayer;
    if (activeLayerRef && typeof activeLayer === 'number') {
      activeLayerRef.current = activeLayer;
    }
    redrawRef.current?.();
  }, [activeLayer, activeLayerRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let isVisible = true;
    let isDark = document.documentElement.classList.contains('dark');
    let reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let smoothScroll = scrollProgressRef.current;
    let smoothPx = pointerRef.current.x;
    let smoothPy = pointerRef.current.y;
    let elapsed = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeSec: number) => {
      if (width <= 0 || height <= 0) return;

      ctx.clearRect(0, 0, width, height);

      const minDim = Math.min(width, height);
      const fov = minDim * 0.92;
      const cameraZ = 4.65 - smoothScroll * 0.65;

      const palette = isDark
        ? {
            octaStroke: 'rgba(158, 119, 237, 0.24)',
            cubeStroke: 'rgba(245, 158, 11, 0.34)',
            ringStroke: 'rgba(129, 140, 248, 0.18)',
            triStroke: 'rgba(245, 245, 247, 0.34)',
            dust: 'rgba(196, 181, 253, 0.55)',
            lead: '#fb923c',
            leadGlow: 'rgba(251, 146, 60, 0.34)',
            phuoc: '#a78bfa',
            phuocGlow: 'rgba(167, 139, 250, 0.3)',
            nguyen: '#60a5fa',
            nguyenGlow: 'rgba(96, 165, 250, 0.28)',
            labelInk: 'rgba(245, 245, 247, 0.9)',
            labelBg: 'rgba(17, 24, 48, 0.88)',
            labelBorder: 'rgba(255, 255, 255, 0.16)',
          }
        : {
            octaStroke: 'rgba(105, 65, 198, 0.2)',
            cubeStroke: 'rgba(196, 50, 10, 0.3)',
            ringStroke: 'rgba(53, 56, 205, 0.16)',
            triStroke: 'rgba(29, 29, 31, 0.26)',
            dust: 'rgba(105, 65, 198, 0.36)',
            lead: '#c4320a',
            leadGlow: 'rgba(196, 50, 10, 0.22)',
            phuoc: '#6941c6',
            phuocGlow: 'rgba(105, 65, 198, 0.2)',
            nguyen: '#026aa2',
            nguyenGlow: 'rgba(2, 106, 162, 0.2)',
            labelInk: '#1d1d1f',
            labelBg: 'rgba(255, 255, 255, 0.92)',
            labelBorder: 'rgba(9, 13, 31, 0.14)',
          };

      const rotY = timeSec * 0.24 + smoothScroll * 2.2 + smoothPx * 0.42;
      const rotX = 0.42 + smoothScroll * 0.68 - smoothPy * 0.3;
      const rotZ = 0.14 + smoothScroll * 0.28;

      // 0. Subtle 3D architectural perspective floor plane
      ctx.strokeStyle = palette.ringStroke;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      const gridStep = 0.72;
      const gridHalf = 1.44;
      const gridY = 1.38 + smoothScroll * 0.22;
      for (let g = -gridHalf; g <= gridHalf + 0.01; g += gridStep) {
        const a1 = projectPoint(
          rotatePoint(
            { x: -gridHalf, y: gridY, z: g },
            rotX,
            rotY * 0.5,
            rotZ * 0.4,
          ),
          width,
          height,
          fov,
          cameraZ,
        );
        const a2 = projectPoint(
          rotatePoint(
            { x: gridHalf, y: gridY, z: g },
            rotX,
            rotY * 0.5,
            rotZ * 0.4,
          ),
          width,
          height,
          fov,
          cameraZ,
        );
        ctx.moveTo(a1.x, a1.y);
        ctx.lineTo(a2.x, a2.y);

        const b1 = projectPoint(
          rotatePoint(
            { x: g, y: gridY, z: -gridHalf },
            rotX,
            rotY * 0.5,
            rotZ * 0.4,
          ),
          width,
          height,
          fov,
          cameraZ,
        );
        const b2 = projectPoint(
          rotatePoint(
            { x: g, y: gridY, z: gridHalf },
            rotX,
            rotY * 0.5,
            rotZ * 0.4,
          ),
          width,
          height,
          fov,
          cameraZ,
        );
        ctx.moveTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
      }
      ctx.stroke();

      // 1. Equatorial orbital blueprint ring
      ctx.beginPath();
      const ringSegments = 64;
      const ringRadius = 1.92 + smoothScroll * 0.22;
      for (let i = 0; i <= ringSegments; i += 1) {
        const theta = (i / ringSegments) * Math.PI * 2;
        const rp = rotatePoint(
          {
            x: Math.cos(theta) * ringRadius,
            y: Math.sin(theta * 2) * 0.08,
            z: Math.sin(theta) * ringRadius,
          },
          rotX,
          rotY * 0.7,
          rotZ,
        );
        const proj = projectPoint(rp, width, height, fov, cameraZ);
        if (i === 0) ctx.moveTo(proj.x, proj.y);
        else ctx.lineTo(proj.x, proj.y);
      }
      ctx.strokeStyle = palette.ringStroke;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 2. Outer octahedron architectural frame
      const projOcta = OCTA_VERTICES.map((v) => {
        const scaled = {
          x: v.x * (1 + smoothScroll * 0.14),
          y: v.y * (1 + smoothScroll * 0.14),
          z: v.z * (1 + smoothScroll * 0.14),
        };
        return projectPoint(
          rotatePoint(scaled, rotX, rotY * 0.85, rotZ),
          width,
          height,
          fov,
          cameraZ,
        );
      });

      ctx.strokeStyle = palette.octaStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const [a, b] of OCTA_EDGES) {
        ctx.moveTo(projOcta[a].x, projOcta[a].y);
        ctx.lineTo(projOcta[b].x, projOcta[b].y);
      }
      ctx.stroke();

      // 3. Inner counter-rotating core cube (Code & Cafe engine core)
      const cubeScale = 0.72 + smoothScroll * 0.12;
      const projCube = CUBE_VERTICES.map((v) =>
        projectPoint(
          rotatePoint(
            { x: v.x * cubeScale, y: v.y * cubeScale, z: v.z * cubeScale },
            -rotX * 0.75,
            -rotY * 1.15,
            rotZ * 0.6,
          ),
          width,
          height,
          fov,
          cameraZ,
        ),
      );

      ctx.strokeStyle = palette.cubeStroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (const [a, b] of CUBE_EDGES) {
        ctx.moveTo(projCube[a].x, projCube[a].y);
        ctx.lineTo(projCube[b].x, projCube[b].y);
      }
      ctx.stroke();

      // 4. Depth-sorted ambient spatial nodes
      for (const node of ORBIT_NODES) {
        const a = node.angle + timeSec * node.speed + smoothScroll * 0.8;
        const r = node.radius + smoothScroll * 0.25;
        const rp = rotatePoint(
          {
            x: Math.cos(a) * r,
            y: node.yOffset,
            z: Math.sin(a) * r,
          },
          rotX * 0.85,
          rotY * 0.45,
          0,
        );
        const proj = projectPoint(rp, width, height, fov, cameraZ);
        const alpha = Math.max(0.15, Math.min(0.85, (rp.z + 2.5) / 4.2));
        ctx.fillStyle = palette.dust;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(
          proj.x,
          proj.y,
          node.size * (proj.scale / (fov / 4.5)),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 5. Synchronized Trio Beacons (Hiếu Lead · Phước · Nguyên) in 3D orbit
      const labels = labelsRef.current;
      const currentActiveLayer =
        activeLayerRef?.current ?? propActiveLayerRef.current ?? 0;
      const trioRadius = 1.56 + smoothScroll * 0.32;
      const trioSpecs = [
        {
          label: labels[0],
          angle: timeSec * 0.34 + 0.35,
          y: -0.54,
          color: palette.lead,
          glow: palette.leadGlow,
          radius: currentActiveLayer === 1 ? 8.4 : 7.4,
          emphasized: currentActiveLayer === 1 || currentActiveLayer === 2,
        },
        {
          label: labels[1],
          angle: timeSec * 0.34 + (Math.PI * 2) / 3 + 0.35,
          y: 0.46,
          color: palette.phuoc,
          glow: palette.phuocGlow,
          radius: currentActiveLayer === 1 || currentActiveLayer === 2 ? 7 : 6,
          emphasized: currentActiveLayer === 1 || currentActiveLayer === 2,
        },
        {
          label: labels[2],
          angle: timeSec * 0.34 + (Math.PI * 4) / 3 + 0.35,
          y: 0.12,
          color: palette.nguyen,
          glow: palette.nguyenGlow,
          radius: currentActiveLayer === 0 ? 7.2 : 6,
          emphasized: currentActiveLayer === 0 || currentActiveLayer === 2,
        },
      ];

      const trioProjected = trioSpecs.map((spec) => {
        const pt = rotatePoint(
          {
            x: Math.cos(spec.angle) * trioRadius,
            y: spec.y,
            z: Math.sin(spec.angle) * trioRadius,
          },
          rotX,
          rotY * 0.55,
          rotZ * 0.5,
        );
        return {
          ...spec,
          proj: projectPoint(pt, width, height, fov, cameraZ),
        };
      });

      // Triangle connecting the 3 engineers in 3D space
      ctx.beginPath();
      ctx.moveTo(trioProjected[0].proj.x, trioProjected[0].proj.y);
      ctx.lineTo(trioProjected[1].proj.x, trioProjected[1].proj.y);
      ctx.lineTo(trioProjected[2].proj.x, trioProjected[2].proj.y);
      ctx.closePath();
      ctx.strokeStyle = palette.triStroke;
      ctx.lineWidth = 1.35;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw beacons sorted back-to-front by z with perspective scaling & pill separation
      const sortedBeacons = [...trioProjected].sort(
        (a, b) => a.proj.z - b.proj.z,
      );
      ctx.font =
        '600 12px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.textBaseline = 'middle';

      const placedPills: Array<{ x: number; y: number; w: number; h: number }> =
        [];

      for (const beacon of sortedBeacons) {
        const { x, y, scale, z } = beacon.proj;
        const depthFactor = Math.max(0.76, Math.min(1.24, scale / (fov / 4.5)));
        const r = beacon.radius * depthFactor;
        const depthAlpha = Math.max(0.68, Math.min(1, (z + 2.4) / 3.4));

        // Soft halo
        ctx.globalAlpha = depthAlpha;
        const haloRadius = r * (beacon.emphasized ? 3.8 : 3.2);
        const grad = ctx.createRadialGradient(x, y, 1, x, y, haloRadius);
        grad.addColorStop(0, beacon.glow);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp core sphere
        ctx.fillStyle = beacon.color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Compact floating tag when wide enough, separated to avoid label collisions
        if (width >= 260) {
          const textW = ctx.measureText(beacon.label).width;
          const pillW = textW + 16;
          const pillH = 24;
          const px = Math.min(
            Math.max(8, x + r + 8),
            Math.max(8, width - pillW - 8),
          );
          let py = Math.min(
            Math.max(8, y - pillH * 0.5),
            Math.max(8, height - pillH - 8),
          );

          for (const prev of placedPills) {
            const overlapX =
              px < prev.x + prev.w + 4 && px + pillW + 4 > prev.x;
            const overlapY =
              py < prev.y + prev.h + 4 && py + pillH + 4 > prev.y;
            if (overlapX && overlapY) {
              const tryBelow = prev.y + prev.h + 6;
              const tryAbove = prev.y - pillH - 6;
              if (tryBelow + pillH <= height - 8) {
                py = tryBelow;
              } else if (tryAbove >= 8) {
                py = tryAbove;
              }
            }
          }
          placedPills.push({ x: px, y: py, w: pillW, h: pillH });

          ctx.fillStyle = palette.labelBg;
          ctx.strokeStyle = beacon.emphasized
            ? beacon.color
            : palette.labelBorder;
          ctx.lineWidth = beacon.emphasized ? 1.2 : 1;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(px, py, pillW, pillH, 999);
          } else {
            ctx.rect(px, py, pillW, pillH);
          }
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = palette.labelInk;
          ctx.fillText(beacon.label, px + 8, py + pillH * 0.5 + 0.5);
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (!reducedMotion) {
        elapsed += dt;
        smoothScroll += (scrollProgressRef.current - smoothScroll) * 0.1;
        smoothPx += (pointerRef.current.x - smoothPx) * 0.08;
        smoothPy += (pointerRef.current.y - smoothPy) * 0.08;
      }

      drawFrame(elapsed);

      if (!reducedMotion && isVisible && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (reducedMotion) {
        smoothScroll = 0;
        smoothPx = 0;
        smoothPy = 0;
        drawFrame(0.6);
        return;
      }
      if (!rafId && isVisible && !document.hidden) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    resize();
    redrawRef.current = () => {
      if (reducedMotion || !rafId) {
        drawFrame(elapsed || 0.6);
      }
    };
    startLoop();

    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            if (reducedMotion || !rafId) {
              drawFrame(elapsed || 0.6);
            }
          })
        : null;
    resizeObs?.observe(canvas);

    const interObs =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
              if (isVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0.02 },
          )
        : null;
    interObs?.observe(canvas);

    const themeObs = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
      if (reducedMotion || !rafId) {
        drawFrame(elapsed || 0.6);
      }
    });
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        smoothScroll = 0;
        smoothPx = 0;
        smoothPy = 0;
        drawFrame(0.6);
      } else {
        startLoop();
      }
    };
    motionMq.addEventListener?.('change', onMotionChange);

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      redrawRef.current = null;
      stopLoop();
      resizeObs?.disconnect();
      interObs?.disconnect();
      themeObs.disconnect();
      motionMq.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [scrollProgressRef, pointerRef, activeLayerRef]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
