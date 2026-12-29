import type { IGeometryBuffers } from '@/lib/about/math3d';

/* ============================================================================
 * GLSL ES 3.00 Shaders
 * ========================================================================== */

export const MESH_VERTEX_SHADER = `#version 300 es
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

export const MESH_FRAGMENT_SHADER = `#version 300 es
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

export const INSTANCED_PACKET_VERTEX_SHADER = `#version 300 es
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

export const INSTANCED_PACKET_FRAGMENT_SHADER = `#version 300 es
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

export const FLOOR_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;

uniform mat4 uViewProj;

out vec3 vWorldPos;

void main() {
  vWorldPos = aPos;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const FLOOR_FRAGMENT_SHADER = `#version 300 es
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
 * WebGL2 Program & Mesh GPU Upload Helpers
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

export function linkProgram(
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

export interface MeshGpuHandle {
  vao: WebGLVertexArrayObject;
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  baryBuf: WebGLBuffer;
  idxBuf: WebGLBuffer;
  vertexCount: number;
  triangleCount: number;
  indexCount: number;
}

export function uploadMesh(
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

export function deleteMesh(
  gl: WebGL2RenderingContext,
  m: MeshGpuHandle | null,
): void {
  if (!m) return;
  gl.deleteVertexArray(m.vao);
  gl.deleteBuffer(m.posBuf);
  gl.deleteBuffer(m.normBuf);
  gl.deleteBuffer(m.baryBuf);
  gl.deleteBuffer(m.idxBuf);
}

export function readThemeBgRgb(dark: boolean): [number, number, number] {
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
}
