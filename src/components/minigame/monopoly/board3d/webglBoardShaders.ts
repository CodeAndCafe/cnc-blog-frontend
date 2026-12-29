import { linkProgram } from '@/lib/about/webgl2/shaders-gpu';

/* ============================================================================
 * 1. Solid Studio PBR-Lite Shader (Plinth, Gold Trim, Pedestals, Jail Bars)
 * ========================================================================== */

const SOLID_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 3) in vec3 aColor;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vVertColor;

void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorldPos = world.xyz;
  vWorldNorm = normalize(mat3(uModel) * aNorm);
  vVertColor = aColor;
  gl_Position = uViewProj * world;
}
`;

const SOLID_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vVertColor;

uniform vec3 uCamPos;
uniform vec3 uTint;
uniform vec3 uRimColor;
uniform vec3 uBgColor;
uniform float uMetalness;
uniform float uGloss;
uniform float uOpacity;
uniform float uIsDark;

out vec4 fragColor;

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.45, 0.88, 0.52));
  vec3 L2 = normalize(vec3(-0.68, 0.42, -0.58));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);

  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float specPow = mix(20.0, 72.0, uGloss);
  float spec1 = pow(max(dot(N, H1), 0.0), specPow);
  float spec2 = pow(max(dot(N, H2), 0.0), specPow * 0.55);

  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 3.0);

  vec3 skyCol = uIsDark > 0.5 ? vec3(0.24, 0.28, 0.34) : vec3(0.95, 0.94, 0.90);
  vec3 groundCol = uIsDark > 0.5 ? vec3(0.08, 0.07, 0.06) : vec3(0.54, 0.50, 0.45);
  vec3 hemi = mix(groundCol, skyCol, N.y * 0.5 + 0.5);

  vec3 base = vVertColor * uTint;
  vec3 keyTint = vec3(1.0, 0.96, 0.88);
  vec3 fillTint = uIsDark > 0.5 ? vec3(0.46, 0.68, 0.88) : vec3(0.68, 0.78, 0.94);

  vec3 lit = base * (hemi * (uIsDark > 0.5 ? 0.58 : 0.46) + diff1 * 0.78 * keyTint + diff2 * 0.28 * fillTint);
  vec3 specCol = mix(vec3(1.0, 0.98, 0.92), base, uMetalness * 0.65);
  lit += spec1 * specCol * mix(0.28, 0.85, uMetalness);
  lit += spec2 * fillTint * mix(0.10, 0.32, uMetalness);
  lit += fresnel * uRimColor * mix(0.18, 0.52, uMetalness);

  float dist = length(uCamPos - vWorldPos);
  float fog = smoothstep(20.0, 36.0, dist);
  vec3 finalCol = mix(lit, uBgColor, fog * 0.28);
  fragColor = vec4(finalCol, uOpacity);
}
`;

/* ============================================================================
 * 2. Textured Studio PBR Shader (2048px Board Atlas, 3D Dice, Card Decks)
 * ========================================================================== */

const TEXTURED_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec2 vUv;

void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorldPos = world.xyz;
  vWorldNorm = normalize(mat3(uModel) * aNorm);
  vUv = aUv;
  gl_Position = uViewProj * world;
}
`;

const TEXTURED_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec2 vUv;

uniform sampler2D uTex;
uniform vec3 uCamPos;
uniform float uGloss;
uniform float uAmbientBoost;
uniform float uIsDark;
uniform float uOpacity;

out vec4 fragColor;

void main() {
  vec4 texel = texture(uTex, vUv);
  if (texel.a < 0.02) discard;

  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.42, 0.90, 0.48));
  vec3 L2 = normalize(vec3(-0.62, 0.55, -0.52));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  vec3 H1 = normalize(L1 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), mix(18.0, 56.0, uGloss));

  // Keep printed board typography vivid and readable across both dark & light themes
  float ambient = mix(0.62, 0.78, uAmbientBoost) * (uIsDark > 0.5 ? 0.95 : 1.02);
  vec3 keyLight = vec3(1.0, 0.98, 0.94) * diff1 * 0.40;
  vec3 fillLight = vec3(0.84, 0.90, 1.0) * diff2 * 0.14;
  vec3 col = texel.rgb * (ambient + keyLight + fillLight);
  col += vec3(1.0, 0.96, 0.86) * spec1 * mix(0.08, 0.34, uGloss);

  fragColor = vec4(col, texel.a * uOpacity);
}
`;

/* ============================================================================
 * 3. GPU-Instanced Miniature Houses & Grand Palace Hotels Shader
 * ========================================================================== */

const BUILDING_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 3) in vec3 aVertColor;
layout(location = 4) in vec3 aInstPos;
layout(location = 5) in vec4 aInstRotScale; // x=yaw, y=scaleXZ, z=scaleY, w=glow
layout(location = 6) in vec3 aInstTint;

uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vColor;
out float vGlow;

void main() {
  float yaw = aInstRotScale.x;
  float c = cos(yaw);
  float s = sin(yaw);

  vec3 scaled = vec3(
    aPos.x * aInstRotScale.y,
    aPos.y * aInstRotScale.z,
    aPos.z * aInstRotScale.y
  );
  vec3 rotPos = vec3(
    scaled.x * c - scaled.z * s,
    scaled.y,
    scaled.x * s + scaled.z * c
  );
  vec3 rotNorm = vec3(
    aNorm.x * c - aNorm.z * s,
    aNorm.y,
    aNorm.x * s + aNorm.z * c
  );

  vec3 worldPos = aInstPos + rotPos;
  vWorldPos = worldPos;
  vWorldNorm = normalize(rotNorm);
  vColor = aVertColor * aInstTint;
  vGlow = aInstRotScale.w;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const BUILDING_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vColor;
in float vGlow;

uniform vec3 uCamPos;
uniform float uIsDark;

out vec4 fragColor;

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.48, 0.86, 0.50));
  vec3 L2 = normalize(vec3(-0.65, 0.45, -0.55));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  vec3 H1 = normalize(L1 + V);
  float spec = pow(max(dot(N, H1), 0.0), 34.0);
  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);

  // Detect warm lit window panels (high red + green, lower blue)
  float isWindow = smoothstep(0.75, 0.96, vColor.r) * smoothstep(0.65, 0.90, vColor.g);

  vec3 lit = vColor * (0.48 + diff1 * 0.62 + diff2 * 0.22);
  lit += vec3(1.0, 0.96, 0.82) * spec * 0.28;
  lit += vec3(1.0, 0.88, 0.46) * isWindow * (uIsDark > 0.5 ? 0.58 : 0.26);
  lit += vec3(1.0, 0.86, 0.42) * (fresnel * 0.22 + vGlow * 0.42);
  fragColor = vec4(lit, 1.0);
}
`;

/* ============================================================================
 * 4. Upright Camera-Facing Token Figurine Billboard Shader
 * ========================================================================== */

const TOKEN_BILLBOARD_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos; // quad [-0.5..0.5, 0..1, 0]
layout(location = 2) in vec2 aUv;

uniform mat4 uViewProj;
uniform vec3 uWorldBase;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec2 uSize;

out vec2 vUv;

void main() {
  vec3 worldPos = uWorldBase
    + uCamRight * (aPos.x * uSize.x)
    + uCamUp * (aPos.y * uSize.y);
  vUv = aUv;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const TOKEN_BILLBOARD_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uTex;
uniform vec3 uAccent;
uniform float uActiveGlow;
uniform float uTime;

out vec4 fragColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  vec2 texUv = vec2(vUv.x, 1.0 - vUv.y);
  vec4 tex = texture(uTex, texUv);

  // Subtle cream/parchment medallion backing behind transparent WebP margins
  vec3 medallionBg = mix(vec3(0.98, 0.95, 0.88), uAccent * 0.35 + vec3(0.75), 0.24);
  vec3 insideCol = mix(medallionBg, tex.rgb, tex.a);

  // Brushed antique-gold metallic rim around the figurine medallion
  float outerEdge = smoothstep(1.0, 0.92, r);
  float rimBand = smoothstep(0.78, 0.86, r) * (1.0 - smoothstep(0.94, 1.0, r));
  float accentRing = smoothstep(0.71, 0.78, r) * (1.0 - smoothstep(0.79, 0.85, r));

  float sheen = 0.5 + 0.5 * sin(uTime * 3.0 + p.x * 3.2 - p.y * 2.4);
  vec3 goldRim = mix(vec3(0.78, 0.58, 0.16), vec3(1.0, 0.93, 0.62), 0.52 + sheen * 0.35 * (0.4 + uActiveGlow * 0.6));

  vec3 col = insideCol;
  col = mix(col, uAccent, accentRing * 0.92);
  col = mix(col, goldRim, rimBand);
  col += vec3(1.0, 0.90, 0.50) * uActiveGlow * 0.14 * (1.0 - r * 0.4);

  fragColor = vec4(col, outerEdge);
}
`;

/* ============================================================================
 * 5. GPU-Instanced Particle Shader (1 Draw Call for Coins, Beams, Fireworks)
 * ========================================================================== */

const PARTICLE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 4) in vec3 aInstPos;
layout(location = 5) in vec4 aInstMeta;  // x=scale, y=spin, z=alpha, w=shape(0=coin,1=spark,2=confetti)
layout(location = 6) in vec3 aInstColor;

uniform mat4 uViewProj;

out vec3 vColor;
out vec3 vNorm;
out vec3 vWorldPos;
out float vAlpha;

void main() {
  float spin = aInstMeta.y;
  float cy = cos(spin);
  float sy = sin(spin);
  float cx = cos(spin * 0.62);
  float sx = sin(spin * 0.62);

  vec3 p = aPos;
  if (aInstMeta.w < 0.5) {
    // Flat gleaming gold coin
    p.y *= 0.24;
  } else if (aInstMeta.w > 1.5) {
    // Fluttering confetti ribbon
    p.x *= 1.35;
    p.y *= 0.12;
    p.z *= 0.72;
  }

  vec3 r1 = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  vec3 r2 = vec3(r1.x * cy - r1.z * sy, r1.y, r1.x * sy + r1.z * cy);

  vec3 n1 = vec3(aNorm.x, aNorm.y * cx - aNorm.z * sx, aNorm.y * sx + aNorm.z * cx);
  vec3 n2 = vec3(n1.x * cy - n1.z * sy, n1.y, n1.x * sy + n1.z * cy);

  vec3 worldPos = aInstPos + r2 * aInstMeta.x;
  vWorldPos = worldPos;
  vNorm = normalize(n2);
  vColor = aInstColor;
  vAlpha = aInstMeta.z;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const PARTICLE_FS = `#version 300 es
precision highp float;

in vec3 vColor;
in vec3 vNorm;
in vec3 vWorldPos;
in float vAlpha;

uniform vec3 uCamPos;

out vec4 fragColor;

void main() {
  if (vAlpha <= 0.01) discard;
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.45, 0.9, 0.35));
  float diff = abs(dot(N, L));
  vec3 H = normalize(L + V);
  float spec = pow(max(abs(dot(N, H)), 0.0), 28.0);

  vec3 col = vColor * (0.64 + diff * 0.48) + vec3(1.0, 0.96, 0.78) * spec * 0.55;
  fragColor = vec4(col, vAlpha);
}
`;

/* ============================================================================
 * 6. Procedural Ground Ring / Tile Spotlight / Soft Shadow Shader
 * ========================================================================== */

const EFFECT_QUAD_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos; // XZ unit quad [-0.5..0.5, 0, -0.5..0.5]
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec2 vUv;

void main() {
  vUv = aUv;
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}
`;

const EFFECT_QUAD_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform vec3 uColor;
uniform float uOpacity;
uniform float uMode; // 0=soft shadow, 1=shockwave ring, 2=tile border spotlight, 3=active spinning aura
uniform float uTime;

out vec4 fragColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  if (uMode < 0.5) {
    // Soft radial ground contact shadow
    float d = length(p);
    float a = smoothstep(1.0, 0.12, d) * uOpacity;
    if (a <= 0.005) discard;
    fragColor = vec4(uColor, a);
    return;
  }

  if (uMode < 1.5) {
    // Expanding shockwave ring
    float d = length(p);
    float ring = smoothstep(0.62, 0.84, d) * (1.0 - smoothstep(0.86, 1.0, d));
    float innerGlow = smoothstep(0.45, 0.82, d) * (1.0 - smoothstep(0.82, 0.95, d)) * 0.4;
    float a = (ring + innerGlow) * uOpacity;
    if (a <= 0.005) discard;
    fragColor = vec4(uColor, a);
    return;
  }

  if (uMode < 2.5) {
    // Crisp rectangular golden spotlight frame around hovered/selected tile
    vec2 edgeDist = min(vUv, 1.0 - vUv);
    float d = min(edgeDist.x, edgeDist.y);
    float border = 1.0 - smoothstep(0.055, 0.105, d);
    float innerFill = (1.0 - smoothstep(0.0, 0.35, d)) * 0.18;
    float pulse = 0.86 + 0.14 * sin(uTime * 5.2);
    float a = (border * 0.92 + innerFill) * uOpacity * pulse;
    if (a <= 0.005) discard;
    vec3 col = uColor * (0.95 + border * 0.25);
    fragColor = vec4(col, a);
    return;
  }

  // Mode 3: Active player spinning golden aura halo
  float d = length(p);
  float angle = atan(p.y, p.x);
  float sweep = 0.65 + 0.35 * sin(angle * 3.0 - uTime * 4.2);
  float outerRing = smoothstep(0.64, 0.80, d) * (1.0 - smoothstep(0.84, 0.98, d));
  float softFill = smoothstep(0.82, 0.15, d) * 0.24;
  float a = (outerRing * sweep + softFill) * uOpacity;
  if (a <= 0.005) discard;
  fragColor = vec4(uColor, a);
}
`;

/* ============================================================================
 * Program Bundle Compiler & Disposer
 * ========================================================================== */

export interface BoardShaderPrograms {
  solid: WebGLProgram;
  textured: WebGLProgram;
  building: WebGLProgram;
  tokenBillboard: WebGLProgram;
  particle: WebGLProgram;
  effectQuad: WebGLProgram;
}

export function createBoardShaderPrograms(
  gl: WebGL2RenderingContext,
): BoardShaderPrograms | null {
  const solid = linkProgram(gl, SOLID_VS, SOLID_FS);
  const textured = linkProgram(gl, TEXTURED_VS, TEXTURED_FS);
  const building = linkProgram(gl, BUILDING_VS, BUILDING_FS);
  const tokenBillboard = linkProgram(
    gl,
    TOKEN_BILLBOARD_VS,
    TOKEN_BILLBOARD_FS,
  );
  const particle = linkProgram(gl, PARTICLE_VS, PARTICLE_FS);
  const effectQuad = linkProgram(gl, EFFECT_QUAD_VS, EFFECT_QUAD_FS);

  if (
    !solid ||
    !textured ||
    !building ||
    !tokenBillboard ||
    !particle ||
    !effectQuad
  ) {
    if (solid) gl.deleteProgram(solid);
    if (textured) gl.deleteProgram(textured);
    if (building) gl.deleteProgram(building);
    if (tokenBillboard) gl.deleteProgram(tokenBillboard);
    if (particle) gl.deleteProgram(particle);
    if (effectQuad) gl.deleteProgram(effectQuad);
    return null;
  }

  return {
    solid,
    textured,
    building,
    tokenBillboard,
    particle,
    effectQuad,
  };
}

export function deleteBoardShaderPrograms(
  gl: WebGL2RenderingContext,
  progs: BoardShaderPrograms | null,
): void {
  if (!progs) return;
  gl.deleteProgram(progs.solid);
  gl.deleteProgram(progs.textured);
  gl.deleteProgram(progs.building);
  gl.deleteProgram(progs.tokenBillboard);
  gl.deleteProgram(progs.particle);
  gl.deleteProgram(progs.effectQuad);
}
