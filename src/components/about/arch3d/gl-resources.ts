import {
  type IGeometryBuffers,
  buildBeveledPlateGeometry,
  buildCylinderGeometry,
  buildOctahedronGeometry,
} from '@/lib/about/math3d';

import { PLATE_D, PLATE_H, PLATE_W } from './constants';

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

export interface ArchMeshGpu {
  vao: WebGLVertexArrayObject;
  pos: WebGLBuffer;
  norm: WebGLBuffer;
  bary: WebGLBuffer;
  idx: WebGLBuffer;
  indexCount: number;
}

export interface ArchGlState {
  gl: WebGL2RenderingContext;
  prog: WebGLProgram;
  plateGpu: ArchMeshGpu;
  conduitGpu: ArchMeshGpu;
  packetGpu: ArchMeshGpu;
  uModel: WebGLUniformLocation | null;
  uViewProj: WebGLUniformLocation | null;
  uCamPos: WebGLUniformLocation | null;
  uBaseColor: WebGLUniformLocation | null;
  uBgColor: WebGLUniformLocation | null;
  uWireMix: WebGLUniformLocation | null;
  uHighlight: WebGLUniformLocation | null;
  uOpacity: WebGLUniformLocation | null;
  uIsDark: WebGLUniformLocation | null;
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

function freeArchMesh(gl: WebGL2RenderingContext, m: ArchMeshGpu | null): void {
  if (!m) return;
  gl.deleteVertexArray(m.vao);
  gl.deleteBuffer(m.pos);
  gl.deleteBuffer(m.norm);
  gl.deleteBuffer(m.bary);
  gl.deleteBuffer(m.idx);
}

export function createArchGlState(
  canvas: HTMLCanvasElement,
): ArchGlState | null {
  const candidate = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    depth: true,
    powerPreference: 'high-performance',
  });
  if (!candidate) return null;

  const vs = compileArchShader(candidate, candidate.VERTEX_SHADER, ARCH_VS);
  const fs = compileArchShader(candidate, candidate.FRAGMENT_SHADER, ARCH_FS);
  if (!vs || !fs) {
    if (vs) candidate.deleteShader(vs);
    if (fs) candidate.deleteShader(fs);
    return null;
  }

  const prog = candidate.createProgram();
  if (!prog) {
    candidate.deleteShader(vs);
    candidate.deleteShader(fs);
    return null;
  }

  candidate.attachShader(prog, vs);
  candidate.attachShader(prog, fs);
  candidate.linkProgram(prog);
  candidate.deleteShader(vs);
  candidate.deleteShader(fs);

  if (!candidate.getProgramParameter(prog, candidate.LINK_STATUS)) {
    candidate.deleteProgram(prog);
    return null;
  }

  const plateGpu = uploadArchMesh(
    candidate,
    buildBeveledPlateGeometry(PLATE_W, PLATE_H, PLATE_D, 0.14),
  );
  const conduitGpu = uploadArchMesh(
    candidate,
    buildCylinderGeometry(0.024, 1.0, 10),
  );
  const packetGpu = uploadArchMesh(candidate, buildOctahedronGeometry(0.056));

  if (!plateGpu || !conduitGpu || !packetGpu) {
    freeArchMesh(candidate, plateGpu);
    freeArchMesh(candidate, conduitGpu);
    freeArchMesh(candidate, packetGpu);
    candidate.deleteProgram(prog);
    return null;
  }

  return {
    gl: candidate,
    prog,
    plateGpu,
    conduitGpu,
    packetGpu,
    uModel: candidate.getUniformLocation(prog, 'uModel'),
    uViewProj: candidate.getUniformLocation(prog, 'uViewProj'),
    uCamPos: candidate.getUniformLocation(prog, 'uCamPos'),
    uBaseColor: candidate.getUniformLocation(prog, 'uBaseColor'),
    uBgColor: candidate.getUniformLocation(prog, 'uBgColor'),
    uWireMix: candidate.getUniformLocation(prog, 'uWireMix'),
    uHighlight: candidate.getUniformLocation(prog, 'uHighlight'),
    uOpacity: candidate.getUniformLocation(prog, 'uOpacity'),
    uIsDark: candidate.getUniformLocation(prog, 'uIsDark'),
  };
}

export function disposeArchGlState(state: ArchGlState | null): void {
  if (!state) return;
  freeArchMesh(state.gl, state.plateGpu);
  freeArchMesh(state.gl, state.conduitGpu);
  freeArchMesh(state.gl, state.packetGpu);
  state.gl.deleteProgram(state.prog);
}
