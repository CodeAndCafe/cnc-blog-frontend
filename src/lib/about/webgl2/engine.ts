import {
  buildFloorQuadGeometry,
  buildGeodesicSphereGeometry,
  buildOctahedronGeometry,
  buildScreenRay,
  buildTorusGeometry,
  createMat4,
  intersectRaySphere,
  type Mat4,
  mat4ComposeTRS,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectWorldToScreen,
  type Vec3,
} from '@/lib/about/math3d';

import { finishProgram, type PendingProgram, startProgram } from './gl-program';
import {
  computeEngineerPositions,
  createPacketSeeds,
  evaluateBusPacketPosition,
  HERO_CORE_POS,
  HERO_CORE_RADIUS,
  HERO_ENGINEER_NODE_RADIUS,
  HERO_ENGINEERS,
  HERO_FLOOR_Y,
  HERO_STACK_RINGS,
  type HeroNodeAnchor,
  type HeroNodeId,
  type HeroRenderMode,
  type IHeroEngine,
} from './scene-spec';
import {
  deleteMesh,
  FLOOR_FRAGMENT_SHADER,
  FLOOR_VERTEX_SHADER,
  INSTANCED_PACKET_FRAGMENT_SHADER,
  INSTANCED_PACKET_VERTEX_SHADER,
  MESH_FRAGMENT_SHADER,
  MESH_VERTEX_SHADER,
  type MeshGpuHandle,
  readThemeBgRgb,
  uploadMesh,
} from './shaders-gpu';

const DEFAULT_AZIMUTH = 0.42;
const DEFAULT_ELEVATION = 0.34;
const DEFAULT_DISTANCE = 6.45;

export interface HeroPrograms {
  mesh: PendingProgram;
  packet: PendingProgram;
  floor: PendingProgram;
}

function isLowPowerDevice(): boolean {
  return (
    (typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4) ||
    (typeof window !== 'undefined' && window.innerWidth < 768)
  );
}

/** Create the context and start linking; build the engine once they are ready. */
export function startHeroPrograms(
  canvas: HTMLCanvasElement,
): HeroPrograms | null {
  const isLowPower = isLowPowerDevice();
  const gl = canvas.getContext('webgl2', {
    antialias: !isLowPower,
    alpha: true,
    depth: true,
    powerPreference: isLowPower ? 'default' : 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;

  const mesh = startProgram(gl, MESH_VERTEX_SHADER, MESH_FRAGMENT_SHADER);
  const packet = startProgram(
    gl,
    INSTANCED_PACKET_VERTEX_SHADER,
    INSTANCED_PACKET_FRAGMENT_SHADER,
  );
  const floor = startProgram(gl, FLOOR_VERTEX_SHADER, FLOOR_FRAGMENT_SHADER);
  return mesh && packet && floor ? { mesh, packet, floor } : null;
}

export function createWebGL2HeroEngine(
  canvas: HTMLCanvasElement,
  initialDark: boolean,
  programs: HeroPrograms,
): IHeroEngine | null {
  const isLowPower = isLowPowerDevice();
  const { gl } = programs.mesh;
  const meshProg = finishProgram(programs.mesh);
  const packetProg = finishProgram(programs.packet);
  const floorProg = finishProgram(programs.floor);

  if (!meshProg || !packetProg || !floorProg) {
    if (meshProg) gl.deleteProgram(meshProg);
    if (packetProg) gl.deleteProgram(packetProg);
    if (floorProg) gl.deleteProgram(floorProg);
    return null;
  }

  // Build procedural meshes
  const coreMesh = uploadMesh(
    gl,
    buildGeodesicSphereGeometry(HERO_CORE_RADIUS, 2, false),
  );
  const nodeMesh = uploadMesh(
    gl,
    buildGeodesicSphereGeometry(HERO_ENGINEER_NODE_RADIUS, 1, false),
  );
  const nodeGimbalMesh = uploadMesh(gl, buildTorusGeometry(0.49, 0.015, 24, 6));
  const stackRingMeshes = HERO_STACK_RINGS.map((ring) =>
    uploadMesh(gl, buildTorusGeometry(ring.radius, 0.017, 32, 6)),
  );
  const floorMesh = uploadMesh(gl, buildFloorQuadGeometry(9.0, HERO_FLOOR_Y));

  const packetGeom = buildOctahedronGeometry(0.052);
  const packetCount = isLowPower ? 64 : 180;
  const packetSeeds = createPacketSeeds(packetCount);

  // Interleaved per-instance data: pos(3) + scale(1) + color(3) = 7 floats
  const instanceStrideFloats = 7;
  const instanceData = new Float32Array(packetCount * instanceStrideFloats);

  const packetVao = gl.createVertexArray();
  const packetPosBuf = gl.createBuffer();
  const packetNormBuf = gl.createBuffer();
  const packetIdxBuf = gl.createBuffer();
  const packetInstBuf = gl.createBuffer();

  if (
    !coreMesh ||
    !nodeMesh ||
    !nodeGimbalMesh ||
    !floorMesh ||
    stackRingMeshes.some((r) => !r) ||
    !packetVao ||
    !packetPosBuf ||
    !packetNormBuf ||
    !packetIdxBuf ||
    !packetInstBuf
  ) {
    deleteMesh(gl, coreMesh);
    deleteMesh(gl, nodeMesh);
    deleteMesh(gl, nodeGimbalMesh);
    deleteMesh(gl, floorMesh);
    stackRingMeshes.forEach((m) => deleteMesh(gl, m));
    gl.deleteProgram(meshProg);
    gl.deleteProgram(packetProg);
    gl.deleteProgram(floorProg);
    return null;
  }

  gl.bindVertexArray(packetVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, packetPosBuf);
  gl.bufferData(gl.ARRAY_BUFFER, packetGeom.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, packetNormBuf);
  gl.bufferData(gl.ARRAY_BUFFER, packetGeom.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, packetIdxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, packetGeom.indices, gl.STATIC_DRAW);

  gl.bindBuffer(gl.ARRAY_BUFFER, packetInstBuf);
  gl.bufferData(gl.ARRAY_BUFFER, instanceData.byteLength, gl.DYNAMIC_DRAW);

  const strideBytes = instanceStrideFloats * 4;
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 3, gl.FLOAT, false, strideBytes, 0);
  gl.vertexAttribDivisor(3, 1);

  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 1, gl.FLOAT, false, strideBytes, 12);
  gl.vertexAttribDivisor(4, 1);

  gl.enableVertexAttribArray(5);
  gl.vertexAttribPointer(5, 3, gl.FLOAT, false, strideBytes, 16);
  gl.vertexAttribDivisor(5, 1);

  gl.bindVertexArray(null);

  // Uniform locations
  const uMesh = {
    model: gl.getUniformLocation(meshProg, 'uModel'),
    viewProj: gl.getUniformLocation(meshProg, 'uViewProj'),
    time: gl.getUniformLocation(meshProg, 'uTime'),
    scroll: gl.getUniformLocation(meshProg, 'uScroll'),
    mode: gl.getUniformLocation(meshProg, 'uMode'),
    pointSize: gl.getUniformLocation(meshProg, 'uPointSize'),
    camPos: gl.getUniformLocation(meshProg, 'uCamPos'),
    baseColor: gl.getUniformLocation(meshProg, 'uBaseColor'),
    rimColor: gl.getUniformLocation(meshProg, 'uRimColor'),
    bgColor: gl.getUniformLocation(meshProg, 'uBgColor'),
    highlight: gl.getUniformLocation(meshProg, 'uHighlight'),
    opacity: gl.getUniformLocation(meshProg, 'uOpacity'),
    isDark: gl.getUniformLocation(meshProg, 'uIsDark'),
  };

  const uPacket = {
    viewProj: gl.getUniformLocation(packetProg, 'uViewProj'),
    time: gl.getUniformLocation(packetProg, 'uTime'),
    camPos: gl.getUniformLocation(packetProg, 'uCamPos'),
    isDark: gl.getUniformLocation(packetProg, 'uIsDark'),
  };

  const uFloor = {
    viewProj: gl.getUniformLocation(floorProg, 'uViewProj'),
    gridMajor: gl.getUniformLocation(floorProg, 'uGridMajor'),
    gridMinor: gl.getUniformLocation(floorProg, 'uGridMinor'),
    bgColor: gl.getUniformLocation(floorProg, 'uBgColor'),
    isDark: gl.getUniformLocation(floorProg, 'uIsDark'),
  };

  // State
  let mode: HeroRenderMode = 'solid';
  let isDark = initialDark;
  let themeBgColor: [number, number, number] = readThemeBgRgb(initialDark);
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

  // Scratch matrices
  const projMat: Mat4 = createMat4();
  const viewMat: Mat4 = createMat4();
  const viewProjMat: Mat4 = createMat4();
  const invViewProjMat: Mat4 = createMat4();
  const modelMat: Mat4 = createMat4();
  const packetTmpPos: Vec3 = [0, 0, 0];

  let latestEngPos = computeEngineerPositions(0);
  const anchors: HeroNodeAnchor[] = [
    { id: 'core', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'phuoc', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'nguyen', x: 0, y: 0, visible: true, depth: 0 },
    { id: 'hieu', x: 0, y: 0, visible: true, depth: 0 },
  ];

  // Rolling FPS window
  let fpsAccumTime = 0;
  let fpsFrames = 0;
  let measuredFps = 60;
  let measuredFrameMs = 16.6;
  let lastVerts = 0;
  let lastTris = 0;
  let lastDrawCalls = 0;

  const updateCameraMatrices = () => {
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

    return { camPos, effAz, effEl };
  };

  const drawMesh = (
    mesh: MeshGpuHandle,
    m: Mat4,
    baseColor: [number, number, number],
    rimColor: [number, number, number],
    highlight: number,
    opacity: number,
    pointSize: number,
  ) => {
    gl.uniformMatrix4fv(uMesh.model, false, m);
    gl.uniform3f(uMesh.baseColor, baseColor[0], baseColor[1], baseColor[2]);
    gl.uniform3f(uMesh.rimColor, rimColor[0], rimColor[1], rimColor[2]);
    gl.uniform1f(uMesh.highlight, highlight);
    gl.uniform1f(uMesh.opacity, opacity);
    gl.uniform1f(uMesh.pointSize, pointSize * dpr);

    gl.bindVertexArray(mesh.vao);
    if (mode === 'points') {
      gl.drawArrays(gl.POINTS, 0, mesh.vertexCount);
    } else {
      gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }
    lastVerts += mesh.vertexCount;
    lastTris += mode === 'points' ? 0 : mesh.triangleCount;
    lastDrawCalls += 1;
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

    const { camPos } = updateCameraMatrices();
    latestEngPos = computeEngineerPositions(elapsed);

    // Clear with transparent alpha so parent CSS surface blends cleanly
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const bgColor: [number, number, number] = themeBgColor;

    lastVerts = 0;
    lastTris = 0;
    lastDrawCalls = 0;

    // 1. Analytical Anti-Aliased Floor Grid
    gl.depthMask(false);
    gl.useProgram(floorProg);
    gl.uniformMatrix4fv(uFloor.viewProj, false, viewProjMat);
    if (isDark) {
      gl.uniform3f(uFloor.gridMajor, 0.48, 0.56, 0.88);
      gl.uniform3f(uFloor.gridMinor, 0.24, 0.3, 0.52);
    } else {
      gl.uniform3f(uFloor.gridMajor, 0.28, 0.34, 0.54);
      gl.uniform3f(uFloor.gridMinor, 0.56, 0.62, 0.76);
    }
    gl.uniform3f(uFloor.bgColor, bgColor[0], bgColor[1], bgColor[2]);
    gl.uniform1f(uFloor.isDark, isDark ? 1 : 0);
    gl.bindVertexArray(floorMesh.vao);
    gl.drawElements(gl.TRIANGLES, floorMesh.indexCount, gl.UNSIGNED_SHORT, 0);
    lastVerts += floorMesh.vertexCount;
    lastTris += floorMesh.triangleCount;
    lastDrawCalls += 1;
    gl.depthMask(true);

    // 2. Main Procedural Meshes (Core + 5 Stack Rings + 3 Equal Engineers)
    gl.useProgram(meshProg);
    gl.uniformMatrix4fv(uMesh.viewProj, false, viewProjMat);
    gl.uniform1f(uMesh.time, elapsed);
    gl.uniform1f(uMesh.scroll, smoothScroll);
    gl.uniform1f(
      uMesh.mode,
      mode === 'solid' ? 0 : mode === 'wireframe' ? 1 : 2,
    );
    gl.uniform3f(uMesh.camPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform3f(uMesh.bgColor, bgColor[0], bgColor[1], bgColor[2]);
    gl.uniform1f(uMesh.isDark, isDark ? 1 : 0);

    // Central Code & Cafe Geodesic Core
    const coreHighlight =
      selectedNode === 'core' ? 0.9 : hoveredNode === 'core' ? 0.45 : 0;
    const coreScale = 1 + coreHighlight * 0.06;
    mat4ComposeTRS(
      modelMat,
      HERO_CORE_POS,
      [0.24 + elapsed * 0.14, elapsed * 0.22, 0.12],
      [coreScale, coreScale, coreScale],
    );
    drawMesh(
      coreMesh,
      modelMat,
      isDark ? [0.22, 0.27, 0.52] : [0.32, 0.36, 0.62],
      isDark ? [0.68, 0.56, 0.98] : [0.412, 0.255, 0.776],
      coreHighlight,
      mode === 'wireframe' ? 0.95 : 0.96,
      5.2,
    );

    // 5 Internal Stack Rings
    for (let i = 0; i < HERO_STACK_RINGS.length; i += 1) {
      const ring = HERO_STACK_RINGS[i];
      const mesh = stackRingMeshes[i];
      if (!mesh) continue;
      mat4ComposeTRS(
        modelMat,
        HERO_CORE_POS,
        [ring.tiltX, elapsed * ring.speed + i * 0.55, ring.tiltZ],
        [1, 1, 1],
      );
      const col = isDark ? ring.darkRgb : ring.lightRgb;
      drawMesh(mesh, modelMat, col, col, coreHighlight * 0.4, 0.84, 3.2);
    }

    // 3 Strictly Equal-Size Engineer Nodes (120 deg apart)
    for (let i = 0; i < HERO_ENGINEERS.length; i += 1) {
      const eng = HERO_ENGINEERS[i];
      const pos = latestEngPos[eng.id];
      const isSel = selectedNode === eng.id;
      const isHov = hoveredNode === eng.id;
      const hl = isSel ? 1.0 : isHov ? 0.55 : 0.0;
      const s = 1 + (isSel ? 0.14 : isHov ? 0.08 : 0);
      const col = isDark ? eng.darkRgb : eng.lightRgb;
      const rim: [number, number, number] = isDark
        ? [
            Math.min(1, col[0] * 1.25),
            Math.min(1, col[1] * 1.25),
            Math.min(1, col[2] * 1.25),
          ]
        : col;

      mat4ComposeTRS(
        modelMat,
        pos,
        [elapsed * 0.38 + i, elapsed * 0.52 + i * 1.3, 0],
        [s, s, s],
      );
      drawMesh(nodeMesh, modelMat, col, rim, hl, 0.98, 5.8);

      // Matching equal gimbal ring around each engineer node
      mat4ComposeTRS(
        modelMat,
        pos,
        [
          0.65 + Math.sin(elapsed * 0.7 + i) * 0.2,
          elapsed * 0.45 + i * 2.1,
          0.35,
        ],
        [s, s, s],
      );
      drawMesh(nodeGimbalMesh, modelMat, col, rim, hl * 0.7, 0.78, 2.8);
    }

    // 3. GPU-Instanced Octahedral Packet Pulses along 3D Bezier Buses
    for (let i = 0; i < packetCount; i += 1) {
      const seed = packetSeeds[i];
      const colorIdx = evaluateBusPacketPosition(
        seed,
        elapsed,
        latestEngPos,
        packetTmpPos,
      );
      const engSpec = HERO_ENGINEERS[colorIdx];
      const col = isDark ? engSpec.darkRgb : engSpec.lightRgb;
      const base = i * instanceStrideFloats;
      instanceData[base] = packetTmpPos[0];
      instanceData[base + 1] = packetTmpPos[1];
      instanceData[base + 2] = packetTmpPos[2];
      instanceData[base + 3] = seed.scale * (mode === 'points' ? 0.85 : 1.0);
      instanceData[base + 4] = col[0];
      instanceData[base + 5] = col[1];
      instanceData[base + 6] = col[2];
    }

    gl.useProgram(packetProg);
    gl.uniformMatrix4fv(uPacket.viewProj, false, viewProjMat);
    gl.uniform1f(uPacket.time, elapsed);
    gl.uniform3f(uPacket.camPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform1f(uPacket.isDark, isDark ? 1 : 0);

    gl.bindVertexArray(packetVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, packetInstBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instanceData);
    gl.drawElementsInstanced(
      gl.TRIANGLES,
      packetGeom.indices.length,
      gl.UNSIGNED_SHORT,
      0,
      packetCount,
    );
    gl.bindVertexArray(null);

    lastVerts += packetGeom.vertexCount * packetCount;
    lastTris += packetGeom.triangleCount * packetCount;
    lastDrawCalls += 1;

    // 4. Update projected 2D anchor positions for crisp DOM node pills
    const coreProj = projectWorldToScreen(
      [HERO_CORE_POS[0], HERO_CORE_POS[1] - 0.98, HERO_CORE_POS[2]],
      viewProjMat,
      width,
      height,
    );
    anchors[0] = {
      id: 'core',
      x: coreProj.x,
      y: coreProj.y,
      visible: coreProj.visible,
      depth: coreProj.ndcZ,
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
      themeBgColor = readThemeBgRgb(nextDark);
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
        const hit = intersectRaySphere(ray, latestEngPos[eng.id], 0.54);
        if (hit !== null && hit < bestT) {
          bestT = hit;
          bestId = eng.id;
        }
      }

      const coreHit = intersectRaySphere(ray, HERO_CORE_POS, 0.94);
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
    getTelemetry() {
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
        rendererLabel: 'WebGL2',
        dpr: Number(dpr.toFixed(2)),
        azimuthDeg: effAzDeg < 0 ? effAzDeg + 360 : effAzDeg,
        elevationDeg: effElDeg,
      };
    },
    getAnchors() {
      return anchors;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      deleteMesh(gl, coreMesh);
      deleteMesh(gl, nodeMesh);
      deleteMesh(gl, nodeGimbalMesh);
      deleteMesh(gl, floorMesh);
      stackRingMeshes.forEach((m) => deleteMesh(gl, m));
      gl.deleteVertexArray(packetVao);
      gl.deleteBuffer(packetPosBuf);
      gl.deleteBuffer(packetNormBuf);
      gl.deleteBuffer(packetIdxBuf);
      gl.deleteBuffer(packetInstBuf);
      gl.deleteProgram(meshProg);
      gl.deleteProgram(packetProg);
      gl.deleteProgram(floorProg);
    },
  };
}
