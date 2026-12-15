'use client';

import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Layers, RotateCcw } from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  type IGeometryBuffers,
  type Mat4,
  type Vec3,
  buildBeveledPlateGeometry,
  buildCylinderGeometry,
  buildOctahedronGeometry,
  buildScreenRay,
  createMat4,
  intersectRayOBB,
  mat4ComposeTRS,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectWorldToScreen,
  transformPointMat4,
} from '@/lib/about/math3d';
import type {
  AboutLocale,
  IAboutCopy,
  IArchitectureLayer,
  ITeamMemberProfile,
  StackLayerId,
  TeamMemberKey,
} from '@/lib/about/team-data';
import { cn } from '@/lib/utils';

export interface IArchitectureExploded3DProps {
  locale: AboutLocale;
  layers: IArchitectureLayer[];
  selectedLayerId: StackLayerId;
  onSelectLayer: (id: StackLayerId) => void;
  members: ITeamMemberProfile[];
  copy: IAboutCopy['architecture'];
}

type CameraPreset = 'iso' | 'side' | 'top';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { az: number; el: number; dist: number }
> = {
  iso: { az: 0.62, el: 0.42, dist: 6.3 },
  side: { az: 0.06, el: 0.08, dist: 6.1 },
  top: { az: 0.46, el: 1.18, dist: 6.6 },
};

const LAYER_COLORS: Record<
  StackLayerId,
  {
    light: [number, number, number];
    dark: [number, number, number];
    hexLight: string;
    hexDark: string;
  }
> = {
  clients: {
    light: [0.412, 0.255, 0.776],
    dark: [0.714, 0.573, 0.965],
    hexLight: '#6941c6',
    hexDark: '#b692f6',
  },
  realtime: {
    light: [0.008, 0.416, 0.635],
    dark: [0.22, 0.741, 0.973],
    hexLight: '#026aa2',
    hexDark: '#38bdf8',
  },
  'rust-core': {
    light: [0.722, 0.176, 0.031],
    dark: [0.984, 0.573, 0.235],
    hexLight: '#b82d08',
    hexDark: '#fb923c',
  },
  security: {
    light: [0.208, 0.22, 0.804],
    dark: [0.506, 0.549, 0.973],
    hexLight: '#3538cd',
    hexDark: '#818cf8',
  },
  'data-runtime': {
    light: [0.008, 0.478, 0.282],
    dark: [0.204, 0.827, 0.6],
    hexLight: '#027a48',
    hexDark: '#34d399',
  },
};

const CONDUIT_OFFSETS: readonly [number, number][] = [
  [-0.92, -0.56],
  [0.92, -0.56],
  [0.92, 0.56],
  [-0.92, 0.56],
];

const PLATE_W = 2.86;
const PLATE_H = 0.24;
const PLATE_D = 1.92;
const PLATE_HALF: Vec3 = [PLATE_W * 0.5, PLATE_H * 0.52, PLATE_D * 0.5];

const ARCH_UI_FALLBACK: Record<
  AboutLocale,
  {
    iso: string;
    side: string;
    top: string;
    reset: string;
    explode: string;
    protocol: string;
    stack: string;
    decision: string;
    owners: string;
    canvasAria: string;
  }
> = {
  vi: {
    iso: 'Isometric',
    side: 'Mặt cạnh',
    top: 'Từ trên',
    reset: 'Đặt lại',
    explode: 'Độ tách lớp 3D',
    protocol: 'Giao thức',
    stack: 'Thành phần thực tế',
    decision: 'Quyết định kỹ thuật',
    owners: 'Kỹ sư phụ trách',
    canvasAria: 'Mô hình 3D tách lớp 5 tầng kiến trúc Code & Cafe',
  },
  en: {
    iso: 'Isometric',
    side: 'Side',
    top: 'Top',
    reset: 'Reset',
    explode: 'Explode Depth',
    protocol: 'Protocol',
    stack: 'Production Stack',
    decision: 'Architectural Decision',
    owners: 'Contributors',
    canvasAria: 'Interactive 3D exploded 5-layer architecture of Code & Cafe',
  },
  ja: {
    iso: 'アイソメ',
    side: '側面',
    top: '上面',
    reset: 'リセット',
    explode: '展開深度',
    protocol: 'プロトコル',
    stack: '構成技術',
    decision: '設計判断',
    owners: '担当エンジニア',
    canvasAria: 'Code & Cafe 5層アーキテクチャの3D分解ビュー',
  },
};

/* ============================================================================
 * GLSL ES 3.00 Plate & Conduit Shaders (Solid + X-Ray Analytical Wireframe)
 * ========================================================================== */

const ARCH_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec3 aBary;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vBary;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = normalize(mat3(uModel) * aNorm);
  vBary = aBary;
  gl_Position = uViewProj * wp;
}
`;

const ARCH_FS = `#version 300 es
precision highp float;
precision highp int;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vBary;

uniform vec3 uCamPos;
uniform vec3 uBaseColor;
uniform vec3 uBgColor;
uniform float uWireMix; // 0.0 = solid PBR-lite, 1.0 = X-Ray CAD wireframe
uniform float uHighlight;
uniform float uOpacity;
uniform float uIsDark;

out vec4 fragColor;

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);

  vec3 L1 = normalize(vec3(0.58, 0.88, 0.56));
  vec3 L2 = normalize(vec3(-0.68, 0.25, -0.62));
  float d1 = max(dot(N, L1), 0.0);
  float d2 = max(dot(N, L2), 0.0);
  vec3 H1 = normalize(L1 + V);
  float spec = pow(max(dot(N, H1), 0.0), 38.0);

  vec3 solidCol = uBaseColor * (0.36 + d1 * 0.72 + d2 * 0.28);
  solidCol += spec * mix(vec3(1.0), uBaseColor, 0.3) * 0.45;
  solidCol += fresnel * mix(uBaseColor, vec3(1.0), 0.35) * (0.45 + uHighlight * 0.45);
  solidCol += uBaseColor * uHighlight * 0.2;

  // Single-pass analytical barycentric wireframe for X-Ray unselected layers
  vec3 dv = max(fwidth(vBary), vec3(0.0001));
  vec3 a3 = smoothstep(vec3(0.0), dv * 1.45, vBary);
  float edge = 1.0 - min(min(a3.x, a3.y), a3.z);

  vec3 xrayBg = mix(uBgColor, uBaseColor, uIsDark > 0.5 ? 0.14 : 0.1);
  vec3 xrayEdge = mix(uBaseColor, vec3(1.0), uIsDark > 0.5 ? 0.25 : 0.0);
  vec3 xrayCol = mix(xrayBg, xrayEdge, edge);
  float xrayAlpha = mix(uIsDark > 0.5 ? 0.14 : 0.12, 0.88, edge);

  vec3 col = mix(solidCol, xrayCol, uWireMix);
  float alpha = mix(uOpacity, xrayAlpha * uOpacity, uWireMix);
  fragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}
`;

function compileArchShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string,
): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

interface ArchMeshGpu {
  vao: WebGLVertexArrayObject;
  pos: WebGLBuffer;
  norm: WebGLBuffer;
  bary: WebGLBuffer;
  idx: WebGLBuffer;
  indexCount: number;
}

function uploadArchMesh(
  gl: WebGL2RenderingContext,
  geom: IGeometryBuffers,
): ArchMeshGpu | null {
  const vao = gl.createVertexArray();
  const pos = gl.createBuffer();
  const norm = gl.createBuffer();
  const bary = gl.createBuffer();
  const idx = gl.createBuffer();
  if (!vao || !pos || !norm || !bary || !idx) return null;

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, pos);
  gl.bufferData(gl.ARRAY_BUFFER, geom.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, norm);
  gl.bufferData(gl.ARRAY_BUFFER, geom.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, bary);
  gl.bufferData(gl.ARRAY_BUFFER, geom.barycentrics, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  return { vao, pos, norm, bary, idx, indexCount: geom.indices.length };
}

function rgbCss(c: [number, number, number], alpha = 1): string {
  return `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${alpha.toFixed(3)})`;
}

const ArchitectureExploded3D = React.memo(function ArchitectureExploded3D({
  locale,
  layers,
  selectedLayerId,
  onSelectLayer,
  members,
  copy,
}: IArchitectureExploded3DProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRectRef = useRef<DOMRect | null>(null);
  const lastCursorRef = useRef<string>('grab');
  const tagRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [explodePct, setExplodePct] = useState<number>(58);
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [canvasBackend, setCanvasBackend] = useState<'webgl2' | '2d'>('webgl2');
  const [rendererLabel, setRendererLabel] = useState<'WebGL2' | 'Canvas2D 3D'>(
    'WebGL2',
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const explodeRef = useRef(0.58);
  const selectedIdRef = useRef<StackLayerId>(selectedLayerId);
  const hoveredIdRef = useRef<StackLayerId | null>(null);
  const onSelectLayerRef = useRef(onSelectLayer);
  const layersRef = useRef(layers);
  const cameraTargetRef = useRef({ ...CAMERA_PRESETS.iso });
  const renderOnceRef = useRef<(() => void) | null>(null);
  const pickRef = useRef<
    ((x: number, y: number) => StackLayerId | null) | null
  >(null);

  explodeRef.current = explodePct / 100;
  selectedIdRef.current = selectedLayerId;
  onSelectLayerRef.current = onSelectLayer;
  layersRef.current = layers;

  const pointerRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: 0,
    isTouch: false,
    captured: false,
  });

  const ui = ARCH_UI_FALLBACK[locale] ?? ARCH_UI_FALLBACK.vi;

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? layers[0],
    [layers, selectedLayerId],
  );

  const memberByKey = useMemo(() => {
    const map = {} as Record<TeamMemberKey, ITeamMemberProfile | undefined>;
    for (const m of members) {
      map[m.key] = m;
    }
    return map;
  }, [members]);

  useEffect(() => {
    renderOnceRef.current?.();
  }, [explodePct, selectedLayerId]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const canvas = canvasRef.current;
    if (!viewport || !canvas) return;

    let currentDark = document.documentElement.classList.contains('dark');
    setIsDark(currentDark);
    let reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    let isVisible = true;
    let rafId = 0;
    let width = 600;
    let height = 440;
    let dpr = 1;
    let elapsed = 0;
    let lastTs = performance.now();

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
    const plateInvModels: Mat4[] = Array.from({ length: 5 }, () =>
      createMat4(),
    );
    const conduitModel = createMat4();
    const packetModel = createMat4();

    // Try WebGL2 first; fallback cleanly to Canvas2D 3D
    let gl: WebGL2RenderingContext | null = null;
    let glProg: WebGLProgram | null = null;
    let plateGpu: ArchMeshGpu | null = null;
    let conduitGpu: ArchMeshGpu | null = null;
    let packetGpu: ArchMeshGpu | null = null;
    let ctx2d: CanvasRenderingContext2D | null = null;

    let uModel: WebGLUniformLocation | null = null;
    let uViewProj: WebGLUniformLocation | null = null;
    let uCamPos: WebGLUniformLocation | null = null;
    let uBaseColor: WebGLUniformLocation | null = null;
    let uBgColor: WebGLUniformLocation | null = null;
    let uWireMix: WebGLUniformLocation | null = null;
    let uHighlight: WebGLUniformLocation | null = null;
    let uOpacity: WebGLUniformLocation | null = null;
    let uIsDark: WebGLUniformLocation | null = null;

    const disposeGl = () => {
      if (!gl) return;
      const freeMesh = (m: ArchMeshGpu | null) => {
        if (!m || !gl) return;
        gl.deleteVertexArray(m.vao);
        gl.deleteBuffer(m.pos);
        gl.deleteBuffer(m.norm);
        gl.deleteBuffer(m.bary);
        gl.deleteBuffer(m.idx);
      };
      freeMesh(plateGpu);
      freeMesh(conduitGpu);
      freeMesh(packetGpu);
      plateGpu = null;
      conduitGpu = null;
      packetGpu = null;
      if (glProg) {
        gl.deleteProgram(glProg);
        glProg = null;
      }
      gl = null;
    };

    const initRenderer = (tryWebGL2: boolean): boolean => {
      disposeGl();
      ctx2d = null;
      if (tryWebGL2) {
        const candidate = canvas.getContext('webgl2', {
          antialias: true,
          alpha: true,
          depth: true,
          powerPreference: 'high-performance',
        });
        if (candidate) {
          const vs = compileArchShader(
            candidate,
            candidate.VERTEX_SHADER,
            ARCH_VS,
          );
          const fs = compileArchShader(
            candidate,
            candidate.FRAGMENT_SHADER,
            ARCH_FS,
          );
          if (vs && fs) {
            const prog = candidate.createProgram();
            if (prog) {
              candidate.attachShader(prog, vs);
              candidate.attachShader(prog, fs);
              candidate.linkProgram(prog);
              candidate.deleteShader(vs);
              candidate.deleteShader(fs);
              if (candidate.getProgramParameter(prog, candidate.LINK_STATUS)) {
                const pMesh = uploadArchMesh(
                  candidate,
                  buildBeveledPlateGeometry(PLATE_W, PLATE_H, PLATE_D, 0.14),
                );
                const cMesh = uploadArchMesh(
                  candidate,
                  buildCylinderGeometry(0.024, 1.0, 10),
                );
                const pkMesh = uploadArchMesh(
                  candidate,
                  buildOctahedronGeometry(0.056),
                );
                if (pMesh && cMesh && pkMesh) {
                  gl = candidate;
                  glProg = prog;
                  plateGpu = pMesh;
                  conduitGpu = cMesh;
                  packetGpu = pkMesh;
                  uModel = gl.getUniformLocation(prog, 'uModel');
                  uViewProj = gl.getUniformLocation(prog, 'uViewProj');
                  uCamPos = gl.getUniformLocation(prog, 'uCamPos');
                  uBaseColor = gl.getUniformLocation(prog, 'uBaseColor');
                  uBgColor = gl.getUniformLocation(prog, 'uBgColor');
                  uWireMix = gl.getUniformLocation(prog, 'uWireMix');
                  uHighlight = gl.getUniformLocation(prog, 'uHighlight');
                  uOpacity = gl.getUniformLocation(prog, 'uOpacity');
                  uIsDark = gl.getUniformLocation(prog, 'uIsDark');
                  setRendererLabel('WebGL2');
                  return true;
                }
              }
              candidate.deleteProgram(prog);
            }
          }
          if (vs) candidate.deleteShader(vs);
          if (fs) candidate.deleteShader(fs);
        }
        return false;
      }
      ctx2d = canvas.getContext('2d');
      setRendererLabel('Canvas2D 3D');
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

      if (gl && glProg && plateGpu && conduitGpu && packetGpu) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        gl.useProgram(glProg);
        gl.uniformMatrix4fv(uViewProj, false, viewProjMat);
        gl.uniform3f(uCamPos, camPos[0], camPos[1], camPos[2]);
        gl.uniform3f(uBgColor, bgCol[0], bgCol[1], bgCol[2]);
        gl.uniform1f(uIsDark, currentDark ? 1 : 0);

        // 1. Vertical Protocol Conduits
        gl.bindVertexArray(conduitGpu.vao);
        const conduitCol: [number, number, number] = currentDark
          ? [0.38, 0.62, 0.96]
          : [0.22, 0.36, 0.72];
        gl.uniform3f(uBaseColor, conduitCol[0], conduitCol[1], conduitCol[2]);
        gl.uniform1f(uWireMix, 0.0);
        gl.uniform1f(uHighlight, 0.35);
        gl.uniform1f(uOpacity, 0.55);

        for (let c = 0; c < CONDUIT_OFFSETS.length; c += 1) {
          const [cx, cz] = CONDUIT_OFFSETS[c];
          mat4ComposeTRS(
            conduitModel,
            [cx, 0, cz],
            [0, 0, 0],
            [1, spanHeight, 1],
          );
          gl.uniformMatrix4fv(uModel, false, conduitModel);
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
              (((elapsed * 0.42 + p / packetsPerConduit + c * 0.19) % 1) + 1) %
              1;
            const normY = dir === 1 ? phase : 1 - phase;
            const py = -centerOffset + normY * spanHeight;
            const layerPick =
              currentLayers[
                Math.min(count - 1, Math.floor((1 - normY) * count))
              ];
            const palette = LAYER_COLORS[layerPick?.id ?? 'realtime'];
            const pc = currentDark ? palette.dark : palette.light;

            mat4ComposeTRS(
              packetModel,
              [cx, py, cz],
              [elapsed * 2.1, elapsed * 3.0 + c, 0],
              [1, 1, 1],
            );
            gl.uniformMatrix4fv(uModel, false, packetModel);
            gl.uniform3f(uBaseColor, pc[0], pc[1], pc[2]);
            gl.uniform1f(uWireMix, 0.0);
            gl.uniform1f(uHighlight, 0.9);
            gl.uniform1f(uOpacity, 0.95);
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

            gl.uniformMatrix4fv(uModel, false, plateModels[i]);
            gl.uniform3f(uBaseColor, col[0], col[1], col[2]);
            gl.uniform1f(uWireMix, isSelected ? 0.0 : isHovered ? 0.48 : 0.88);
            gl.uniform1f(
              uHighlight,
              isSelected ? 0.72 : isHovered ? 0.45 : 0.0,
            );
            gl.uniform1f(uOpacity, isSelected ? 0.96 : isHovered ? 0.82 : 0.72);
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
      } else if (ctx2d) {
        // Canvas2D 3D Fallback: Projected 3D Beveled Plates + Vertical Conduits
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2d.clearRect(0, 0, width, height);

        // Conduits
        ctx2d.strokeStyle = currentDark
          ? 'rgba(96, 165, 250, 0.35)'
          : 'rgba(53, 56, 205, 0.26)';
        ctx2d.lineWidth = 1.4;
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
          ctx2d.beginPath();
          ctx2d.moveTo(topP.x, topP.y);
          ctx2d.lineTo(botP.x, botP.y);
          ctx2d.stroke();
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
          ctx2d.beginPath();
          ctx2d.moveTo(topPts[3].x, topPts[3].y);
          ctx2d.lineTo(topPts[2].x, topPts[2].y);
          ctx2d.lineTo(botPts[2].x, botPts[2].y);
          ctx2d.lineTo(botPts[3].x, botPts[3].y);
          ctx2d.closePath();
          ctx2d.fillStyle = rgbCss(col, isSelected ? 0.72 : 0.16);
          ctx2d.fill();

          // Top face
          ctx2d.beginPath();
          ctx2d.moveTo(topPts[0].x, topPts[0].y);
          for (let k = 1; k < 4; k += 1) ctx2d.lineTo(topPts[k].x, topPts[k].y);
          ctx2d.closePath();
          ctx2d.fillStyle = rgbCss(col, isSelected ? 0.88 : 0.12);
          ctx2d.fill();
          ctx2d.strokeStyle = rgbCss(col, isSelected ? 1 : 0.78);
          ctx2d.lineWidth = isSelected ? 2 : 1.15;
          ctx2d.stroke();
        }
      }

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
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      drawFrame(dt, !reducedMotion);
      if (!reducedMotion && isVisible && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (reducedMotion) {
        drawFrame(0.016, false);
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

    const ready = initRenderer(canvasBackend === 'webgl2');
    if (!ready) {
      if (canvasBackend === 'webgl2') {
        setCanvasBackend('2d');
      }
      return;
    }

    resize();
    drawFrame(0.016, false);
    startLoop();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      stopLoop();
      if (canvasBackend === 'webgl2') {
        setCanvasBackend('2d');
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
      setIsDark(currentDark);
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
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('scroll', invalidateCanvasRect, { passive: true });
    window.addEventListener('resize', invalidateCanvasRect, { passive: true });

    return () => {
      renderOnceRef.current = null;
      pickRef.current = null;
      canvasRectRef.current = null;
      stopLoop();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      resizeObs?.disconnect();
      interObs?.disconnect();
      themeObs.disconnect();
      motionMq.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', invalidateCanvasRect);
      window.removeEventListener('resize', invalidateCanvasRect);
      disposeGl();
    };
  }, [canvasBackend]);

  const applyPreset = useCallback((next: CameraPreset) => {
    setPreset(next);
    cameraTargetRef.current = { ...CAMERA_PRESETS[next] };
    renderOnceRef.current?.();
  }, []);

  const handleReset = useCallback(() => {
    setPreset('iso');
    setExplodePct(58);
    cameraTargetRef.current = { ...CAMERA_PRESETS.iso };
    renderOnceRef.current?.();
  }, []);

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      canvasRectRef.current = event.currentTarget.getBoundingClientRect();
    },
    [],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      canvasRectRef.current = event.currentTarget.getBoundingClientRect();
      const st = pointerRef.current;
      st.active = true;
      st.pointerId = event.pointerId;
      st.startX = event.clientX;
      st.startY = event.clientY;
      st.lastX = event.clientX;
      st.lastY = event.clientY;
      st.moved = 0;
      st.isTouch = event.pointerType === 'touch';
      st.captured = false;

      if (!st.isTouch) {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        st.captured = true;
      }
    },
    [],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const st = pointerRef.current;
      if (st.active && st.pointerId === event.pointerId) {
        const dx = event.clientX - st.lastX;
        const dy = event.clientY - st.lastY;
        const totalDx = Math.abs(event.clientX - st.startX);
        const totalDy = Math.abs(event.clientY - st.startY);

        if (st.isTouch && !st.captured) {
          if (totalDy > 10 && totalDy > totalDx) {
            st.active = false;
            return;
          }
          if (totalDx > 8 && totalDx >= totalDy) {
            event.currentTarget.setPointerCapture?.(event.pointerId);
            st.captured = true;
            setIsDragging(true);
          } else {
            return;
          }
        }

        st.lastX = event.clientX;
        st.lastY = event.clientY;
        st.moved += Math.hypot(dx, dy);
        if (st.moved > 3 && !isDragging) setIsDragging(true);

        cameraTargetRef.current.az -= dx * 0.008;
        if (!st.isTouch) {
          cameraTargetRef.current.el = Math.max(
            -0.35,
            Math.min(1.26, cameraTargetRef.current.el + dy * 0.006),
          );
        }
        renderOnceRef.current?.();
        return;
      }

      if (event.pointerType === 'mouse' && pickRef.current) {
        let rect = canvasRectRef.current;
        if (!rect) {
          rect = event.currentTarget.getBoundingClientRect();
          canvasRectRef.current = rect;
        }
        const hit = pickRef.current(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        hoveredIdRef.current = hit;
        const nextCursor = hit ? 'pointer' : 'grab';
        if (lastCursorRef.current !== nextCursor) {
          lastCursorRef.current = nextCursor;
          event.currentTarget.style.cursor = nextCursor;
        }
      }
    },
    [isDragging],
  );

  const handlePointerUpOrCancel = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const st = pointerRef.current;
      if (!st.active || st.pointerId !== event.pointerId) return;

      const wasClick = st.moved < 6;
      if (st.captured) {
        try {
          event.currentTarget.releasePointerCapture?.(event.pointerId);
        } catch {
          // Ignore
        }
      }
      st.active = false;
      st.captured = false;
      setIsDragging(false);

      if (wasClick && pickRef.current) {
        const rect =
          canvasRectRef.current ?? event.currentTarget.getBoundingClientRect();
        canvasRectRef.current = rect;
        const hit = pickRef.current(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        if (hit) {
          onSelectLayerRef.current(hit);
        }
      }
    },
    [],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      hoveredIdRef.current = null;
      if (lastCursorRef.current !== 'grab') {
        lastCursorRef.current = 'grab';
        event.currentTarget.style.cursor = 'grab';
      }
    },
    [],
  );

  const explodeLabel = copy.explodeLabel || ui.explode;
  const presetLabels = {
    iso: copy.presets?.isometric || ui.iso,
    side: copy.presets?.side || ui.side,
    top: copy.presets?.top || ui.top,
    reset: copy.presets?.reset || ui.reset,
  };
  const inspectorLabels = {
    protocol: copy.inspector?.protocolLabel || ui.protocol,
    stack: copy.inspector?.stackLabel || ui.stack,
    decision: copy.inspector?.decisionLabel || ui.decision,
    owners: copy.inspector?.contributorsLabel || ui.owners,
    layerAria:
      copy.inspector?.layerSelectAriaLabel || 'Code & Cafe architecture layers',
  };

  return (
    <div className="about-arch3d">
      {/* Left Column: 3D Exploded Viewport + Slider + Layer Pills */}
      <div className="about-arch3d__stage-col">
        <div ref={viewportRef} className="about-arch3d__viewport">
          <canvas
            key={canvasBackend}
            ref={canvasRef}
            className={cn('about-arch3d__canvas', isDragging && 'is-dragging')}
            role="img"
            aria-label={ui.canvasAria}
            onPointerEnter={handlePointerEnter}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            onPointerLeave={handlePointerLeave}
          />

          {/* Camera Preset Pills */}
          <div className="about-arch3d__presets" role="group">
            <button
              type="button"
              className={cn(
                'about-arch3d__preset-btn',
                preset === 'iso' && 'is-active',
              )}
              onClick={() => applyPreset('iso')}
            >
              {presetLabels.iso}
            </button>
            <button
              type="button"
              className={cn(
                'about-arch3d__preset-btn',
                preset === 'side' && 'is-active',
              )}
              onClick={() => applyPreset('side')}
            >
              {presetLabels.side}
            </button>
            <button
              type="button"
              className={cn(
                'about-arch3d__preset-btn',
                preset === 'top' && 'is-active',
              )}
              onClick={() => applyPreset('top')}
            >
              {presetLabels.top}
            </button>
            <button
              type="button"
              className="about-arch3d__preset-btn"
              onClick={handleReset}
              aria-label={presetLabels.reset}
              title={presetLabels.reset}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{presetLabels.reset}</span>
            </button>
          </div>

          <div className="about-arch3d__engine-pill">
            <Layers size={13} aria-hidden="true" />
            <span>{rendererLabel}</span>
          </div>

          {/* Projected Plate Code Tags */}
          <div className="about-arch3d__plate-tags">
            {layers.map((layer) => {
              const active = layer.id === selectedLayerId;
              const palette = LAYER_COLORS[layer.id] ?? LAYER_COLORS.clients;
              const accent = isDark ? palette.hexDark : palette.hexLight;
              return (
                <button
                  key={layer.id}
                  ref={(el) => {
                    tagRefs.current[layer.id] = el;
                  }}
                  type="button"
                  style={{ '--plate-accent': accent } as React.CSSProperties}
                  className={cn(
                    'about-arch3d__plate-tag',
                    active && 'is-active',
                  )}
                  onClick={() => onSelectLayer(layer.id)}
                >
                  {layer.code}
                </button>
              );
            })}
          </div>
        </div>

        {/* Continuous Explode Depth Slider + Accessible 5-Layer Pills */}
        <div className="about-arch3d__controls">
          <div className="about-arch3d__explode-control">
            <label htmlFor="about-arch-explode-slider">
              <span>{explodeLabel}</span>
              <strong className="about-tabular">{explodePct}%</strong>
            </label>
            <input
              id="about-arch-explode-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={explodePct}
              onChange={(e) => setExplodePct(Number(e.target.value))}
              className="about-arch3d__slider"
            />
          </div>

          <div
            className="about-arch3d__layer-pills"
            role="tablist"
            aria-label={inspectorLabels.layerAria}
          >
            {layers.map((layer) => {
              const active = layer.id === selectedLayerId;
              const palette = LAYER_COLORS[layer.id] ?? LAYER_COLORS.clients;
              const accent = isDark ? palette.hexDark : palette.hexLight;
              return (
                <button
                  key={layer.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  style={{ '--plate-accent': accent } as React.CSSProperties}
                  className={cn(
                    'about-arch3d__layer-pill',
                    active && 'is-active',
                  )}
                  onClick={() => onSelectLayer(layer.id)}
                >
                  <span className="about-arch3d__layer-idx">{layer.code}</span>
                  <span className="about-arch3d__layer-name">
                    {layer.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Paired Technical Inspector Panel */}
      {selectedLayer && (
        <aside className="about-arch3d__inspector" aria-live="polite">
          <div className="about-arch3d__inspector-head">
            <span
              className="about-arch3d__code-badge"
              style={
                {
                  '--plate-accent': isDark
                    ? LAYER_COLORS[selectedLayer.id]?.hexDark
                    : LAYER_COLORS[selectedLayer.id]?.hexLight,
                } as React.CSSProperties
              }
            >
              {selectedLayer.code}
            </span>
            <span
              className="about-arch3d__protocol-pill"
              title={inspectorLabels.protocol}
            >
              {selectedLayer.protocol}
            </span>
          </div>

          <h3 className="about-arch3d__inspector-title">
            {selectedLayer.title}
          </h3>
          <p className="about-arch3d__inspector-subtitle">
            {selectedLayer.subtitle}
          </p>

          <div className="about-arch3d__inspector-block">
            <span className="about-arch3d__block-label">
              {inspectorLabels.stack}
            </span>
            <div className="about-arch3d__tags">
              {selectedLayer.stackTags.map((tag) => (
                <span key={tag} className="about-arch3d__tag">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="about-arch3d__inspector-block">
            <span className="about-arch3d__block-label">
              {inspectorLabels.decision}
            </span>
            <p className="about-arch3d__decision">{selectedLayer.decision}</p>
          </div>

          <div className="about-arch3d__inspector-block">
            <span className="about-arch3d__block-label">
              {inspectorLabels.owners}
            </span>
            <div className="about-arch3d__contributors">
              {selectedLayer.contributors.map((key) => {
                const prof = memberByKey[key];
                const accent = prof
                  ? isDark
                    ? prof.accentHexDark
                    : prof.accentHexLight
                  : '#6941c6';
                return (
                  <span
                    key={key}
                    className="about-arch3d__contributor-chip"
                    style={{ '--member-accent': accent } as React.CSSProperties}
                  >
                    <span
                      className="about-hero3d__node-dot"
                      aria-hidden="true"
                    />
                    <span>{prof?.shortName ?? key}</span>
                  </span>
                );
              })}
            </div>
          </div>

          <Link
            to={
              selectedLayer.livePath as
                | '/'
                | '/cv-studio'
                | '/messenger'
                | '/interviews'
            }
            preload={false}
            className="about-arch3d__live-link"
          >
            <span>{selectedLayer.liveLabel}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </aside>
      )}
    </div>
  );
});

export default ArchitectureExploded3D;
