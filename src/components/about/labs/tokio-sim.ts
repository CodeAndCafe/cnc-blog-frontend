import type { IAboutCopy } from '@/lib/about/team-data';

export type BackpressurePolicy = 'semaphore' | 'dropTail' | 'adaptiveShed';
export type TokioPresetKey =
  | 'blogRead'
  | 'sseFanout'
  | 'chatBurst'
  | 'coldCache';

export interface TokioPresetConfig {
  load: number;
  workers: number;
  pool: number;
  cacheHit: number;
  policy: BackpressurePolicy;
}

export const TOKIO_PRESETS: Record<TokioPresetKey, TokioPresetConfig> = {
  blogRead: {
    load: 2400,
    workers: 8,
    pool: 24,
    cacheHit: 86,
    policy: 'semaphore',
  },
  sseFanout: {
    load: 6800,
    workers: 16,
    pool: 32,
    cacheHit: 74,
    policy: 'adaptiveShed',
  },
  chatBurst: {
    load: 9200,
    workers: 8,
    pool: 16,
    cacheHit: 40,
    policy: 'dropTail',
  },
  coldCache: {
    load: 4800,
    workers: 4,
    pool: 12,
    cacheHit: 8,
    policy: 'semaphore',
  },
};

export const WORKER_CHOICES = [2, 4, 8, 16] as const;

export interface SimPacket {
  progress: number;
  speed: number;
  lane: 'cache' | 'db' | 'shed';
  jitterY: number;
}

export interface LatencyPoint {
  p50: number;
  p95: number;
  p99: number;
}

export interface TokioMetricsSnapshot {
  throughput: number;
  p50: number;
  p95: number;
  p99: number;
  queueDepth: number;
  poolUtil: number;
  shedRate: number;
  burstRemaining: number;
}

export interface TokioSimState {
  queueDepth: number;
  burstTimer: number;
  ringBuffer: Float32Array;
  ringCursor: number;
  ringFilled: number;
  rngSeed: number;
  packets: SimPacket[];
  lastMetrics: TokioMetricsSnapshot;
}

export interface TokioSimConfig {
  load: number;
  workers: number;
  pool: number;
  cacheHit: number;
  policy: BackpressurePolicy;
  paused: boolean;
  isDarkTheme: boolean;
  stages: IAboutCopy['labs']['nguyen']['pipelineStages'];
}

export function createInitialTokioSimState(): TokioSimState {
  return {
    queueDepth: 0,
    burstTimer: 0,
    ringBuffer: new Float32Array(256),
    ringCursor: 0,
    ringFilled: 0,
    rngSeed: 1337,
    packets: [],
    lastMetrics: {
      throughput: 2400,
      p50: 1.8,
      p95: 7.4,
      p99: 11.2,
      queueDepth: 2,
      poolUtil: 14,
      shedRate: 0,
      burstRemaining: 0,
    },
  };
}

export function seedInitialPackets(sim: TokioSimState): void {
  if (sim.packets.length > 0) return;
  for (let i = 0; i < 38; i += 1) {
    sim.packets.push({
      progress: (i * 0.026) % 1,
      speed: 0.45 + (i % 5) * 0.06,
      lane: i % 4 === 0 ? 'db' : 'cache',
      jitterY: ((i % 7) - 3) * 3.5,
    });
  }
}

function nextRand(sim: TokioSimState): number {
  sim.rngSeed = (sim.rngSeed * 1664525 + 1013904223) >>> 0;
  return sim.rngSeed / 4294967296;
}

function percentileFromSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * p)),
  );
  return sorted[idx];
}

export function advanceTokioSim(
  sim: TokioSimState,
  cfg: TokioSimConfig,
  dt: number,
): void {
  if (sim.burstTimer > 0) {
    sim.burstTimer = Math.max(0, sim.burstTimer - dt);
  }

  const burstMult = sim.burstTimer > 0 ? 3 : 1;
  const incomingRps = cfg.load * burstMult;
  const cacheRatio = cfg.cacheHit / 100;
  const cacheRps = incomingRps * cacheRatio;
  const dbArrivalRps = incomingRps * (1 - cacheRatio);

  const workerCapRps = cfg.workers * 920;
  const pgCapRps = cfg.pool * 135;
  const dbCapacityRps = Math.max(80, Math.min(workerCapRps, pgCapRps));

  const maxQueue =
    cfg.policy === 'semaphore' ? 820 : cfg.policy === 'dropTail' ? 160 : 220;

  const arrivedDb = dbArrivalRps * dt;
  const servedDbCap = dbCapacityRps * dt;
  let shedCount = 0;

  // Adaptive shed trims arrivals early once queuing wait exceeds 32ms
  const estWaitMs = (sim.queueDepth / dbCapacityRps) * 1000;
  let admittedDb = arrivedDb;
  if (cfg.policy === 'adaptiveShed' && estWaitMs > 32) {
    const shedFrac = Math.min(0.88, (estWaitMs - 32) / 95);
    shedCount += arrivedDb * shedFrac;
    admittedDb -= arrivedDb * shedFrac;
  }

  sim.queueDepth += admittedDb;
  if (sim.queueDepth > maxQueue) {
    shedCount += sim.queueDepth - maxQueue;
    sim.queueDepth = maxQueue;
  }

  const servedDb = Math.min(sim.queueDepth, servedDbCap);
  sim.queueDepth = Math.max(0, sim.queueDepth - servedDb);

  const servedDbRps = servedDb / Math.max(dt, 0.001);
  const shedRps = shedCount / Math.max(dt, 0.001);
  const totalThroughput = Math.round(cacheRps + servedDbRps);
  const shedRatePct =
    incomingRps > 0 ? Math.min(100, (shedRps / incomingRps) * 100) : 0;
  const poolUtilPct = Math.min(
    100,
    ((servedDbRps + (sim.queueDepth > 1 ? pgCapRps * 0.15 : 0)) / pgCapRps) *
      100,
  );

  // Push 12 realistic latency samples into the 256-sample ring buffer
  const baseQueueMs = (sim.queueDepth / dbCapacityRps) * 1000;
  for (let i = 0; i < 12; i += 1) {
    const u = nextRand(sim);
    let sampleMs: number;
    if (u < cacheRatio) {
      // Cache fast-path (0.7ms - 2.4ms)
      sampleMs = 0.7 + nextRand(sim) * 1.7 + (cfg.load / 12000) * 0.8;
    } else {
      // Go worker + PG query (4.5ms - 14ms + queueing wait + lognormal tail)
      const tailSpike = nextRand(sim) > 0.9 ? nextRand(sim) * 18 : 0;
      sampleMs = 4.6 + nextRand(sim) * 7.8 + baseQueueMs + tailSpike;
    }
    sim.ringBuffer[sim.ringCursor] = sampleMs;
    sim.ringCursor = (sim.ringCursor + 1) % sim.ringBuffer.length;
    if (sim.ringFilled < sim.ringBuffer.length) sim.ringFilled += 1;
  }

  const valid = Array.from(sim.ringBuffer.subarray(0, sim.ringFilled)).sort(
    (a, b) => a - b,
  );
  const p50 = percentileFromSorted(valid, 0.5);
  const p95 = percentileFromSorted(valid, 0.95);
  const p99 = percentileFromSorted(valid, 0.99);

  sim.lastMetrics = {
    throughput: totalThroughput,
    p50: Number(p50.toFixed(1)),
    p95: Number(p95.toFixed(1)),
    p99: Number(p99.toFixed(1)),
    queueDepth: Math.round(sim.queueDepth),
    poolUtil: Math.round(poolUtilPct),
    shedRate: Number(shedRatePct.toFixed(1)),
    burstRemaining: Number(sim.burstTimer.toFixed(1)),
  };

  // Update visual packets
  const targetPackets = Math.min(
    78,
    Math.max(18, Math.round(incomingRps / 160)),
  );
  while (sim.packets.length < targetPackets) {
    const r = nextRand(sim);
    const lane: SimPacket['lane'] =
      r < shedRatePct / 100
        ? 'shed'
        : r < shedRatePct / 100 + cacheRatio * (1 - shedRatePct / 100)
          ? 'cache'
          : 'db';
    sim.packets.push({
      progress: nextRand(sim) * 0.12,
      speed:
        lane === 'cache'
          ? 0.68 + nextRand(sim) * 0.25
          : 0.36 + nextRand(sim) * 0.16,
      lane,
      jitterY: (nextRand(sim) - 0.5) * 18,
    });
  }
  if (sim.packets.length > targetPackets) {
    sim.packets.length = targetPackets;
  }

  const dbSlowdown = Math.max(0.28, 1 - Math.min(0.72, baseQueueMs / 120));
  for (let i = 0; i < sim.packets.length; i += 1) {
    const pk = sim.packets[i];
    const mult = pk.lane === 'db' ? dbSlowdown : 1;
    pk.progress += pk.speed * mult * dt;
    if (pk.progress >= 1) {
      pk.progress = 0;
      const r = nextRand(sim);
      pk.lane =
        r < shedRatePct / 100
          ? 'shed'
          : r < shedRatePct / 100 + cacheRatio * (1 - shedRatePct / 100)
            ? 'cache'
            : 'db';
      pk.jitterY = (nextRand(sim) - 0.5) * 18;
    }
  }
}

export function drawTokioPipeline(
  ctx: CanvasRenderingContext2D,
  sim: TokioSimState,
  cfg: TokioSimConfig,
  width: number,
  height: number,
  dpr: number,
): void {
  const mSnap = sim.lastMetrics;
  const dark = cfg.isDarkTheme;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const ink = dark ? '#f5f5f7' : '#1d1d1f';
  const inkSub = dark ? '#94a3b8' : '#515154';
  const nodeBg = dark ? 'rgba(23, 32, 61, 0.92)' : 'rgba(245, 245, 247, 0.95)';
  const border = dark ? 'rgba(245, 245, 247, 0.16)' : 'rgba(9, 13, 31, 0.14)';
  const lineCol = dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(9, 13, 31, 0.18)';
  const cacheCol = dark ? '#34d399' : '#027a48';
  const dbCol = dark ? '#38bdf8' : '#026aa2';
  const shedCol = dark ? '#f87171' : '#c01048';

  const padX = Math.max(16, width * 0.04);
  const colW = width - padX * 2;
  const xRouter = padX + colW * 0.08;
  const xCache = padX + colW * 0.45;
  const xWorkers = padX + colW * 0.42;
  const xPg = padX + colW * 0.7;
  const xEgress = padX + colW * 0.92;

  const yMid = height * 0.52;
  const yTop = height * 0.24;
  const yBot = height * 0.74;

  // Connector paths
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 2;

  // Router -> Cache -> Egress
  ctx.beginPath();
  ctx.moveTo(xRouter, yMid);
  ctx.quadraticCurveTo(xRouter + colW * 0.14, yTop, xCache, yTop);
  ctx.quadraticCurveTo(xEgress - colW * 0.14, yTop, xEgress, yMid);
  ctx.stroke();

  // Router -> Workers -> PG -> Egress
  ctx.beginPath();
  ctx.moveTo(xRouter, yMid);
  ctx.quadraticCurveTo(xRouter + colW * 0.12, yBot, xWorkers, yBot);
  ctx.lineTo(xPg, yBot);
  ctx.quadraticCurveTo(xEgress - colW * 0.08, yBot, xEgress, yMid);
  ctx.stroke();

  // Draw animated packets along curves
  const packets = sim.packets;
  for (let i = 0; i < packets.length; i += 1) {
    const pk = packets[i];
    const t = pk.progress;
    let px = xRouter;
    let py = yMid;
    let col = dbCol;

    if (pk.lane === 'cache') {
      col = cacheCol;
      px = xRouter + (xEgress - xRouter) * t;
      const arch = Math.sin(t * Math.PI);
      py = yMid - (yMid - yTop) * arch + pk.jitterY * 0.35;
    } else if (pk.lane === 'shed') {
      col = shedCol;
      const st = Math.min(1, t * 2.2);
      px = xRouter + (xWorkers - xRouter) * st * 0.7;
      py = yMid + st * (height - yMid - 14);
    } else {
      col = dbCol;
      px = xRouter + (xEgress - xRouter) * t;
      const arch = Math.sin(t * Math.PI);
      py = yMid + (yBot - yMid) * Math.min(1, arch * 1.25) + pk.jitterY * 0.35;
    }

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(px, py, pk.lane === 'shed' ? 3.2 : 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw stage boxes
  const boxW = Math.min(110, Math.max(70, colW * 0.18));
  const boxH = 44;
  const drawStageBox = (
    cx: number,
    cy: number,
    title: string,
    sub: string,
    accent: string,
    fillPct?: number,
  ) => {
    const bx = cx - boxW * 0.5;
    const by = cy - boxH * 0.5;
    ctx.fillStyle = nodeBg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(bx, by, boxW, boxH, 10);
    } else {
      ctx.rect(bx, by, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    // Top accent bar
    ctx.fillStyle = accent;
    ctx.fillRect(bx + 8, by + 2, boxW - 16, 2.5);

    // Optional utilization bar
    if (typeof fillPct === 'number') {
      const barW = (boxW - 16) * Math.max(0, Math.min(1, fillPct / 100));
      ctx.fillStyle = fillPct > 85 ? shedCol : accent;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(bx + 8, by + boxH - 8, barW, 4);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = ink;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, cx, cy - 6);

    ctx.fillStyle = inkSub;
    ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(sub, cx, cy + 9);
  };

  drawStageBox(
    xRouter,
    yMid,
    cfg.stages.router,
    `${Math.round(cfg.load * (mSnap.burstRemaining > 0 ? 3 : 1))}/s`,
    dbCol,
  );
  drawStageBox(
    xCache,
    yTop,
    cfg.stages.cache,
    `${cfg.cacheHit}% hit`,
    cacheCol,
    cfg.cacheHit,
  );
  drawStageBox(
    xWorkers,
    yBot,
    cfg.stages.workers,
    `${cfg.workers}x Go`,
    dbCol,
    Math.min(100, (mSnap.queueDepth / 180) * 100),
  );
  drawStageBox(
    xPg,
    yBot,
    cfg.stages.pgPool,
    `${cfg.pool} conns (${mSnap.poolUtil}%)`,
    mSnap.poolUtil > 88 ? shedCol : dbCol,
    mSnap.poolUtil,
  );
  drawStageBox(
    xEgress,
    yMid,
    cfg.stages.egress,
    mSnap.shedRate > 0 ? `${mSnap.shedRate}% 503` : '200 OK',
    mSnap.shedRate > 1 ? shedCol : cacheCol,
  );
}

export function buildLatencyChartPaths(history: LatencyPoint[]) {
  const maxLat = Math.max(25, ...history.map((pt) => pt.p99));
  const w = 340;
  const h = 96;
  const padX = 10;
  const padY = 10;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const toPath = (selector: (pt: LatencyPoint) => number) =>
    history
      .map((pt, idx) => {
        const x = padX + (idx / Math.max(1, history.length - 1)) * plotW;
        const y = padY + plotH * (1 - Math.min(1, selector(pt) / maxLat));
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return {
    maxLat: Math.round(maxLat),
    p50Path: toPath((pt) => pt.p50),
    p95Path: toPath((pt) => pt.p95),
    p99Path: toPath((pt) => pt.p99),
  };
}
