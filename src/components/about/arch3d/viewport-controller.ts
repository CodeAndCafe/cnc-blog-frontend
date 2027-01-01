import type React from 'react';

import {
  buildScreenRay,
  createMat4,
  intersectRayOBB,
  type Mat4,
  mat4ComposeTRS,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectWorldToScreen,
  transformPointMat4,
  type Vec3,
} from '@/lib/about/math3d';
import type { IArchitectureLayer, StackLayerId } from '@/lib/about/team-data';
import type { PendingProgram } from '@/lib/about/webgl2/gl-program';

import { createFrameBudget } from '../scroll-activity';
import {
  CAMERA_PRESETS,
  CONDUIT_OFFSETS,
  LAYER_COLORS,
  PLATE_D,
  PLATE_H,
  PLATE_HALF,
  PLATE_W,
  rgbCss,
} from './constants';
import {
  type ArchGlState,
  createArchGlState,
  disposeArchGlState,
} from './gl-resources';

export interface MountArch3DViewportOptions {
  viewport: HTMLDivElement;
  canvas: HTMLCanvasElement;
  /** Linked WebGL2 program, or null to draw with Canvas 2D. */
  program: PendingProgram | null;
  explodeRef: React.MutableRefObject<number>;
  selectedIdRef: React.MutableRefObject<StackLayerId>;
  hoveredIdRef: React.MutableRefObject<StackLayerId | null>;
  layersRef: React.MutableRefObject<IArchitectureLayer[]>;
  cameraTargetRef: React.MutableRefObject<{
    az: number;
    el: number;
    dist: number;
  }>;
  canvasRectRef: React.MutableRefObject<DOMRect | null>;
  tagRefs: React.MutableRefObject<Record<string, HTMLButtonElement | null>>;
  renderOnceRef: React.MutableRefObject<(() => void) | null>;
  pickRef: React.MutableRefObject<
    ((x: number, y: number) => StackLayerId | null) | null
  >;
  onDarkChange: (isDark: boolean) => void;
  onRendererLabelChange: (label: 'WebGL2' | 'Canvas2D 3D') => void;
  onFallbackTo2D: () => void;
}

export function mountArch3DViewport(
  opts: MountArch3DViewportOptions,
): () => void {
  const {
    viewport,
    canvas,
    program,
    explodeRef,
    selectedIdRef,
    hoveredIdRef,
    layersRef,
    cameraTargetRef,
    canvasRectRef,
    tagRefs,
    renderOnceRef,
    pickRef,
    onDarkChange,
    onRendererLabelChange,
    onFallbackTo2D,
  } = opts;

  let currentDark = document.documentElement.classList.contains('dark');
  onDarkChange(currentDark);
  let reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  let isVisible = true;
  let rafId = 0;
  let frameTimerId: number | null = null;
  let scrollResumeTimerId: number | null = null;
  const isLowPower =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;
  let width = 600;
  let height = 440;
  let dpr = 1;
  let elapsed = 0;
  let lastTs = performance.now();
  const frameBudget = createFrameBudget();

  let az = CAMERA_PRESETS.iso.az;
  let el = CAMERA_PRESETS.iso.el;
  let dist = CAMERA_PRESETS.iso.dist;
  let smoothExplode = explodeRef.current;
  const slideOffsets = new Float32Array(5);

  // Pre-allocated matrices
  const projMat = createMat4();
  const viewMat = createMat4();
  const viewProjMat = createMat4();
  const invViewProjMat = createMat4();
  const plateModels: Mat4[] = Array.from({ length: 5 }, () => createMat4());
  const plateInvModels: Mat4[] = Array.from({ length: 5 }, () => createMat4());
  const conduitModel = createMat4();
  const packetModel = createMat4();

  // Try WebGL2 first; fallback cleanly to Canvas2D 3D
  let glState: ArchGlState | null = null;
  let ctx2d: CanvasRenderingContext2D | null = null;

  const disposeGl = () => {
    disposeArchGlState(glState);
    glState = null;
  };

  const initRenderer = (): boolean => {
    if (program) {
      glState = createArchGlState(program);
      if (glState) onRendererLabelChange('WebGL2');
      return Boolean(glState);
    }
    ctx2d = canvas.getContext('2d');
    onRendererLabelChange('Canvas2D 3D');
    return Boolean(ctx2d);
  };

  const resize = () => {
    const rect = viewport.getBoundingClientRect();
    canvasRectRef.current = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  };

  const invalidateCanvasRect = () => {
    canvasRectRef.current = null;
  };

  const lastTagState: Record<
    string,
    {
      visible: boolean;
      x: number;
      y: number;
      transform: string;
      opacity: string;
    }
  > = {};

  const computePlateLayout = (dtSec: number, animate: boolean) => {
    const target = cameraTargetRef.current;
    const damp = animate ? 1 - Math.exp(-dtSec * 9.5) : 1;
    az += (target.az - az) * damp;
    el += (target.el - el) * damp;
    dist += (target.dist - dist) * damp;
    smoothExplode += (explodeRef.current - smoothExplode) * damp;

    const cosEl = Math.cos(el);
    const camPos: Vec3 = [
      Math.sin(az) * cosEl * dist,
      Math.sin(el) * dist,
      Math.cos(az) * cosEl * dist,
    ];

    mat4Perspective(
      projMat,
      (40 * Math.PI) / 180,
      width / Math.max(height, 1),
      0.15,
      40,
    );
    mat4LookAt(viewMat, camPos, [0, 0, 0], [0, 1, 0]);
    mat4Multiply(viewProjMat, projMat, viewMat);
    mat4Invert(invViewProjMat, viewProjMat);

    const currentLayers = layersRef.current;
    const count = Math.min(5, currentLayers.length);
    const spacing = 0.29 + smoothExplode * 0.56;
    const centerOffset = (count - 1) * spacing * 0.5;

    for (let i = 0; i < count; i += 1) {
      const layer = currentLayers[i];
      const isSelected = layer.id === selectedIdRef.current;
      const targetSlide = isSelected ? 0.44 : 0;
      slideOffsets[i] += (targetSlide - slideOffsets[i]) * damp;
      const y = centerOffset - i * spacing;
      const z = slideOffsets[i];
      mat4ComposeTRS(plateModels[i], [0, y, z], [0, 0, 0], [1, 1, 1]);
      mat4Invert(plateInvModels[i], plateModels[i]);
    }

    return { camPos, spacing, centerOffset, count };
  };

  const drawWebGLFrame = (
    st: ArchGlState,
    camPos: Vec3,
    centerOffset: number,
    spanHeight: number,
    count: number,
    currentLayers: IArchitectureLayer[],
    bgCol: [number, number, number],
  ) => {
    const { gl, prog, plateGpu, conduitGpu, packetGpu } = st;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(prog);
    gl.uniformMatrix4fv(st.uViewProj, false, viewProjMat);
    gl.uniform3f(st.uCamPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform3f(st.uBgColor, bgCol[0], bgCol[1], bgCol[2]);
    gl.uniform1f(st.uIsDark, currentDark ? 1 : 0);

    // 1. Vertical Protocol Conduits
    gl.bindVertexArray(conduitGpu.vao);
    const conduitCol: [number, number, number] = currentDark
      ? [0.38, 0.62, 0.96]
      : [0.22, 0.36, 0.72];
    gl.uniform3f(st.uBaseColor, conduitCol[0], conduitCol[1], conduitCol[2]);
    gl.uniform1f(st.uWireMix, 0.0);
    gl.uniform1f(st.uHighlight, 0.35);
    gl.uniform1f(st.uOpacity, 0.55);

    for (let c = 0; c < CONDUIT_OFFSETS.length; c += 1) {
      const [cx, cz] = CONDUIT_OFFSETS[c];
      mat4ComposeTRS(conduitModel, [cx, 0, cz], [0, 0, 0], [1, spanHeight, 1]);
      gl.uniformMatrix4fv(st.uModel, false, conduitModel);
      gl.drawElements(
        gl.TRIANGLES,
        conduitGpu.indexCount,
        gl.UNSIGNED_SHORT,
        0,
      );
    }

    // 2. Animated Micro-Packets Along Conduits
    gl.bindVertexArray(packetGpu.vao);
    const packetsPerConduit = 3;
    for (let c = 0; c < CONDUIT_OFFSETS.length; c += 1) {
      const [cx, cz] = CONDUIT_OFFSETS[c];
      const dir = c % 2 === 0 ? 1 : -1;
      for (let p = 0; p < packetsPerConduit; p += 1) {
        const phase =
          (((elapsed * 0.42 + p / packetsPerConduit + c * 0.19) % 1) + 1) % 1;
        const normY = dir === 1 ? phase : 1 - phase;
        const py = -centerOffset + normY * spanHeight;
        const layerPick =
          currentLayers[Math.min(count - 1, Math.floor((1 - normY) * count))];
        const palette = LAYER_COLORS[layerPick?.id ?? 'realtime'];
        const pc = currentDark ? palette.dark : palette.light;

        mat4ComposeTRS(
          packetModel,
          [cx, py, cz],
          [elapsed * 2.1, elapsed * 3.0 + c, 0],
          [1, 1, 1],
        );
        gl.uniformMatrix4fv(st.uModel, false, packetModel);
        gl.uniform3f(st.uBaseColor, pc[0], pc[1], pc[2]);
        gl.uniform1f(st.uWireMix, 0.0);
        gl.uniform1f(st.uHighlight, 0.9);
        gl.uniform1f(st.uOpacity, 0.95);
        gl.drawElements(
          gl.TRIANGLES,
          packetGpu.indexCount,
          gl.UNSIGNED_SHORT,
          0,
        );
      }
    }

    // 3. Draw Selected Plate Solid First, Then Unselected Plates in X-Ray Wireframe
    gl.bindVertexArray(plateGpu.vao);
    for (let pass = 0; pass < 2; pass += 1) {
      const drawSelectedPass = pass === 0;
      gl.depthMask(drawSelectedPass);
      for (let i = 0; i < count; i += 1) {
        const layer = currentLayers[i];
        const isSelected = layer.id === selectedIdRef.current;
        if (isSelected !== drawSelectedPass) continue;

        const isHovered = layer.id === hoveredIdRef.current;
        const palette = LAYER_COLORS[layer.id] ?? LAYER_COLORS.clients;
        const col = currentDark ? palette.dark : palette.light;

        gl.uniformMatrix4fv(st.uModel, false, plateModels[i]);
        gl.uniform3f(st.uBaseColor, col[0], col[1], col[2]);
        gl.uniform1f(st.uWireMix, isSelected ? 0.0 : isHovered ? 0.48 : 0.88);
        gl.uniform1f(st.uHighlight, isSelected ? 0.72 : isHovered ? 0.45 : 0.0);
        gl.uniform1f(st.uOpacity, isSelected ? 0.96 : isHovered ? 0.82 : 0.72);
        gl.drawElements(
          gl.TRIANGLES,
          plateGpu.indexCount,
          gl.UNSIGNED_SHORT,
          0,
        );
      }
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
  };

  const drawCanvas2DFrame = (
    ctx: CanvasRenderingContext2D,
    centerOffset: number,
    count: number,
    currentLayers: IArchitectureLayer[],
  ) => {
    // Canvas2D 3D Fallback: Projected 3D Beveled Plates + Vertical Conduits
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Conduits
    ctx.strokeStyle = currentDark
      ? 'rgba(96, 165, 250, 0.35)'
      : 'rgba(53, 56, 205, 0.26)';
    ctx.lineWidth = 1.4;
    for (const [cx, cz] of CONDUIT_OFFSETS) {
      const topP = projectWorldToScreen(
        [cx, centerOffset, cz],
        viewProjMat,
        width,
        height,
      );
      const botP = projectWorldToScreen(
        [cx, -centerOffset, cz],
        viewProjMat,
        width,
        height,
      );
      ctx.beginPath();
      ctx.moveTo(topP.x, topP.y);
      ctx.lineTo(botP.x, botP.y);
      ctx.stroke();
    }

    // Painter's sort plates back-to-front
    const order = Array.from({ length: count }, (_, idx) => {
      const center = transformPointMat4(plateModels[idx], [0, 0, 0]);
      const proj = projectWorldToScreen(center, viewProjMat, width, height);
      return { idx, depth: proj.ndcZ };
    }).sort((a, b) => b.depth - a.depth);

    const corners: Vec3[] = [
      [-PLATE_W * 0.5, PLATE_H * 0.5, -PLATE_D * 0.5],
      [PLATE_W * 0.5, PLATE_H * 0.5, -PLATE_D * 0.5],
      [PLATE_W * 0.5, PLATE_H * 0.5, PLATE_D * 0.5],
      [-PLATE_W * 0.5, PLATE_H * 0.5, PLATE_D * 0.5],
    ];

    for (const { idx } of order) {
      const layer = currentLayers[idx];
      const isSelected = layer.id === selectedIdRef.current;
      const palette = LAYER_COLORS[layer.id] ?? LAYER_COLORS.clients;
      const col = currentDark ? palette.dark : palette.light;

      const topPts = corners.map((c) =>
        projectWorldToScreen(
          transformPointMat4(plateModels[idx], c),
          viewProjMat,
          width,
          height,
        ),
      );
      const botPts = corners.map((c) =>
        projectWorldToScreen(
          transformPointMat4(plateModels[idx], [c[0], -c[1], c[2]]),
          viewProjMat,
          width,
          height,
        ),
      );

      // Side rim
      ctx.beginPath();
      ctx.moveTo(topPts[3].x, topPts[3].y);
      ctx.lineTo(topPts[2].x, topPts[2].y);
      ctx.lineTo(botPts[2].x, botPts[2].y);
      ctx.lineTo(botPts[3].x, botPts[3].y);
      ctx.closePath();
      ctx.fillStyle = rgbCss(col, isSelected ? 0.72 : 0.16);
      ctx.fill();

      // Top face
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let k = 1; k < 4; k += 1) ctx.lineTo(topPts[k].x, topPts[k].y);
      ctx.closePath();
      ctx.fillStyle = rgbCss(col, isSelected ? 0.88 : 0.12);
      ctx.fill();
      ctx.strokeStyle = rgbCss(col, isSelected ? 1 : 0.78);
      ctx.lineWidth = isSelected ? 2 : 1.15;
      ctx.stroke();
    }
  };

  const syncPlateTagDom = (
    count: number,
    currentLayers: IArchitectureLayer[],
  ) => {
    // Sync projected plate index tags directly on DOM refs (ZERO setState in rAF, quantized >=0.5px diff)
    const padX = Math.min(54, width * 0.14);
    for (let i = 0; i < count; i += 1) {
      const layer = currentLayers[i];
      const tagEl = tagRefs.current[layer.id];
      if (!tagEl) continue;

      let prev = lastTagState[layer.id];
      if (!prev) {
        prev = {
          visible: false,
          x: Number.NaN,
          y: Number.NaN,
          transform: '',
          opacity: '',
        };
        lastTagState[layer.id] = prev;
      }

      const edgeWorld = transformPointMat4(plateModels[i], [
        PLATE_W * 0.56,
        0,
        0,
      ]);
      const sp = projectWorldToScreen(edgeWorld, viewProjMat, width, height);
      if (!sp.visible) {
        if (prev.visible || prev.opacity !== '0') {
          tagEl.style.opacity = '0';
          prev.opacity = '0';
        }
        prev.visible = false;
        continue;
      }
      const tx = Math.max(padX, Math.min(width - padX, sp.x));
      const ty = Math.max(48, Math.min(height - 32, sp.y));
      if (
        !prev.visible ||
        Number.isNaN(prev.x) ||
        Math.abs(tx - prev.x) >= 0.5 ||
        Math.abs(ty - prev.y) >= 0.5
      ) {
        const qx = (Math.round(tx * 2) / 2).toFixed(1);
        const qy = (Math.round(ty * 2) / 2).toFixed(1);
        const nextTransform = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, -50%)`;
        if (prev.transform !== nextTransform) {
          tagEl.style.transform = nextTransform;
          prev.transform = nextTransform;
        }
        prev.x = tx;
        prev.y = ty;
      }
      if (prev.opacity !== '1') {
        tagEl.style.opacity = '1';
        prev.opacity = '1';
      }
      prev.visible = true;
    }
  };

  const drawFrame = (dtSec: number, animate: boolean) => {
    if (width <= 0 || height <= 0) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dtSec));
    if (animate) elapsed += safeDt;

    const { camPos, spacing, centerOffset, count } = computePlateLayout(
      safeDt,
      animate,
    );
    const currentLayers = layersRef.current;
    const spanHeight = Math.max(0.4, (count - 1) * spacing);
    const bgCol: [number, number, number] = currentDark
      ? [0.035, 0.051, 0.122]
      : [1.0, 1.0, 1.0];

    if (glState) {
      drawWebGLFrame(
        glState,
        camPos,
        centerOffset,
        spanHeight,
        count,
        currentLayers,
        bgCol,
      );
    } else if (ctx2d) {
      drawCanvas2DFrame(ctx2d, centerOffset, count, currentLayers);
    }

    syncPlateTagDom(count, currentLayers);
  };

  pickRef.current = (localX: number, localY: number) => {
    const ray = buildScreenRay(localX, localY, width, height, invViewProjMat);
    const currentLayers = layersRef.current;
    const count = Math.min(5, currentLayers.length);
    let bestId: StackLayerId | null = null;
    let bestT = Infinity;

    for (let i = 0; i < count; i += 1) {
      const t = intersectRayOBB(ray, PLATE_HALF, plateInvModels[i]);
      if (t !== null && t < bestT) {
        bestT = t;
        bestId = currentLayers[i].id;
      }
    }
    return bestId;
  };

  renderOnceRef.current = () => {
    if (reducedMotion || !rafId) {
      drawFrame(0.016, false);
    }
  };

  const tick = (now: number) => {
    rafId = 0;
    if (scrollResumeTimerId !== null || !isVisible || document.hidden) {
      return;
    }
    const dt = Math.min(0.06, Math.max(0.001, (now - lastTs) / 1000));
    frameBudget.sample(now - lastTs);
    lastTs = now;
    drawFrame(dt, !reducedMotion);
    if (!reducedMotion && isVisible && !document.hidden) {
      if (width < 768 || isLowPower) {
        frameTimerId = window.setTimeout(() => {
          frameTimerId = null;
          if (
            !reducedMotion &&
            isVisible &&
            !document.hidden &&
            scrollResumeTimerId === null
          ) {
            rafId = window.requestAnimationFrame(tick);
          }
        }, 36);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    }
  };

  const startLoop = () => {
    if (scrollResumeTimerId !== null) return;
    if (reducedMotion) {
      drawFrame(0.016, false);
      return;
    }
    if (!rafId && frameTimerId === null && isVisible && !document.hidden) {
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (frameTimerId !== null) {
      window.clearTimeout(frameTimerId);
      frameTimerId = null;
    }
  };

  if (!initRenderer()) {
    if (program) {
      onFallbackTo2D();
    }
    return () => {
      renderOnceRef.current = null;
      pickRef.current = null;
    };
  }

  resize();
  drawFrame(0.016, false);
  startLoop();

  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopLoop();
    if (program) {
      onFallbackTo2D();
    }
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  const resizeObs =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize();
          if (reducedMotion || !rafId) drawFrame(0.016, false);
        })
      : null;
  resizeObs?.observe(viewport);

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
  interObs?.observe(viewport);

  const themeObs = new MutationObserver(() => {
    currentDark = document.documentElement.classList.contains('dark');
    onDarkChange(currentDark);
    if (reducedMotion || !rafId) drawFrame(0.016, false);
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
      drawFrame(0.016, false);
    } else {
      startLoop();
    }
  };
  motionMq.addEventListener?.('change', onMotionChange);

  const onVisibility = () => {
    if (document.hidden) stopLoop();
    else startLoop();
  };
  const onScrollPause = () => {
    invalidateCanvasRect();
    if (rafId && frameBudget.hasHeadroom()) return;
    stopLoop();
    if (scrollResumeTimerId !== null) {
      window.clearTimeout(scrollResumeTimerId);
    }
    scrollResumeTimerId = window.setTimeout(() => {
      scrollResumeTimerId = null;
      if (isVisible && !document.hidden) {
        startLoop();
      }
    }, 140);
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('scroll', onScrollPause, { passive: true });
  window.addEventListener('resize', invalidateCanvasRect, { passive: true });

  return () => {
    renderOnceRef.current = null;
    pickRef.current = null;
    canvasRectRef.current = null;
    stopLoop();
    if (scrollResumeTimerId !== null) {
      window.clearTimeout(scrollResumeTimerId);
      scrollResumeTimerId = null;
    }
    canvas.removeEventListener('webglcontextlost', onContextLost);
    resizeObs?.disconnect();
    interObs?.disconnect();
    themeObs.disconnect();
    motionMq.removeEventListener?.('change', onMotionChange);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('scroll', onScrollPause);
    window.removeEventListener('resize', invalidateCanvasRect);
    disposeGl();
  };
}
