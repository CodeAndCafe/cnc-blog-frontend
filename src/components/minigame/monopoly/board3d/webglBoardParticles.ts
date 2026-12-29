import { type Vec3, vec3CubicBezier } from '@/lib/about/math3d';
import {
  formatVndK,
  getGroupTileIndices,
} from '@/lib/minigame/monopoly/boardData';
import type {
  ColorGroup,
  GameEvent,
  GameSpeed,
  MonopolyGameState,
  PropertyState,
} from '@/lib/minigame/monopoly/types';

import {
  createInitialFlyingCard,
  createInitialJailBars,
  createParticlePool,
  createRingPool,
  emit3DCardMoodResolution,
  emit3DCardSpotlightAmbientSparks,
  emit3DCardSpotlightBurst,
  emit3DRentWaivedFx,
  emit3DVietnamQuickWinFx,
} from './board3dCardFx';
import {
  CHANCE_DECK_POS,
  CHANCE_DECK_ROT_Y,
  CHEST_DECK_POS,
  CHEST_DECK_ROT_Y,
  computeMonopolyMap,
  getTileWorldRect,
} from './board3dTypes';
import {
  type BoardCardSpotlight,
  getGameSpeedMultiplier,
} from '../board/boardGeometry';

/* ============================================================================
 * GPU-Instanced Particle Pool & Dramatic 3D VFX Types
 * ========================================================================== */

export type ParticleKind = 'coin' | 'bezier' | 'spark' | 'confetti';

export interface ParticleSlot {
  active: boolean;
  kind: ParticleKind;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  p0: Vec3;
  p1: Vec3;
  p2: Vec3;
  p3: Vec3;
  scale: number;
  spin: number;
  spinVel: number;
  r: number;
  g: number;
  b: number;
}

export interface ShockwaveRing {
  active: boolean;
  x: number;
  z: number;
  age: number;
  life: number;
  maxRadius: number;
  r: number;
  g: number;
  b: number;
}

export interface FlyingCardFx {
  active: boolean;
  deck: 'chance' | 'community_chest';
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  opacity: number;
}

export interface JailBarsFx {
  /** 0 = seated on Tile 10, > 0 = lifted above during slam drop. */
  dropY: number;
  velY: number;
  slamming: boolean;
  hasJailedPlayers: boolean;
  visibility: number;
}

export interface ActiveCalloutFx {
  text: string;
  subText: string;
  variant: 'credit' | 'debit' | 'gold' | 'crimson' | 'monopoly' | 'shield';
  worldPos: Vec3;
  age: number;
  life: number;
}

export interface CameraEventCue {
  targetXZ: [number, number];
  zoomOffset: number;
  duration: number;
}

const GOLD_RGB: Vec3 = [0.98, 0.83, 0.28];
const EMERALD_RGB: Vec3 = [0.16, 0.85, 0.52];
const CRIMSON_RGB: Vec3 = [0.94, 0.24, 0.28];
const CONFETTI_PALETTE: readonly Vec3[] = [
  [0.98, 0.82, 0.26],
  [0.18, 0.84, 0.52],
  [0.94, 0.28, 0.34],
  [0.24, 0.68, 0.98],
  [0.96, 0.52, 0.16],
  [0.86, 0.38, 0.94],
];

/**
 * Per-instance interleaved stride for PARTICLE_VS:
 * aInstPos(3) + aInstMeta(4: scale, spin, alpha, shape) + aInstColor(3) = 10 floats.
 */
export const PARTICLE_INSTANCE_STRIDE = 10;

export class Board3DVfxController {
  readonly maxParticles: number;
  readonly instanceData: Float32Array;
  readonly rings: ShockwaveRing[] = [];
  readonly flyingCard: FlyingCardFx;
  readonly jailBars: JailBarsFx;
  readonly buildingDropAge = new Map<string, number>();

  activeParticleCount = 0;
  activeCallout: ActiveCalloutFx | null = null;
  pendingCameraCue: CameraEventCue | null = null;
  activeSpotlight: BoardCardSpotlight | null = null;

  private readonly particles: ParticleSlot[] = [];
  private cursor = 0;
  private seenEventSeqs: Set<number> | null = null;
  private prevMonopolies: Set<string> | null = null;
  private prevBuildingCounts: Record<number, number> | null = null;
  private lastSpotlightSig = '';
  private spotlightSparkCooldown = 0;
  private calloutSpeedMult = 1.0;
  private fireworkCooldown = 0;
  private readonly tmpBezier: Vec3 = [0, 0, 0];

  constructor(isLowPower: boolean) {
    this.maxParticles = isLowPower ? 160 : 360;
    this.instanceData = new Float32Array(
      this.maxParticles * PARTICLE_INSTANCE_STRIDE,
    );
    this.particles = createParticlePool(this.maxParticles);
    this.rings = createRingPool(16);
    this.flyingCard = createInitialFlyingCard();
    this.jailBars = createInitialJailBars();
  }

  private allocParticle(): ParticleSlot {
    const slot = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;
    slot.active = true;
    slot.age = 0;
    return slot;
  }

  spawnShockwave(
    x: number,
    z: number,
    color: Vec3,
    maxRadius = 1.65,
    life = 0.82,
  ): void {
    let target = this.rings.find((r) => !r.active);
    if (!target) {
      target = this.rings[0];
    }
    target.active = true;
    target.x = x;
    target.z = z;
    target.age = 0;
    target.life = life;
    target.maxRadius = maxRadius;
    target.r = color[0];
    target.g = color[1];
    target.b = color[2];
  }

  spawnCoinFountain(x: number, z: number, count = 24): void {
    for (let i = 0; i < count; i += 1) {
      const p = this.allocParticle();
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const speed = 1.2 + Math.random() * 2.1;
      p.kind = 'coin';
      p.life = 1.05 + Math.random() * 0.55;
      p.x = x + (Math.random() - 0.5) * 0.28;
      p.y = 0.22 + Math.random() * 0.12;
      p.z = z + (Math.random() - 0.5) * 0.28;
      p.vx = Math.cos(angle) * speed;
      p.vy = 3.8 + Math.random() * 2.9;
      p.vz = Math.sin(angle) * speed;
      p.scale = 0.14 + Math.random() * 0.06;
      p.spin = Math.random() * Math.PI * 2;
      p.spinVel = 7 + Math.random() * 8;
      p.r = GOLD_RGB[0];
      p.g = GOLD_RGB[1] - Math.random() * 0.08;
      p.b = GOLD_RGB[2];
    }
  }

  spawnBezierCoinBeam(
    fromXZ: [number, number],
    toXZ: [number, number],
    color: Vec3 = GOLD_RGB,
    count = 16,
  ): void {
    const midX = (fromXZ[0] + toXZ[0]) * 0.5;
    const midZ = (fromXZ[1] + toXZ[1]) * 0.5;
    const dist = Math.hypot(toXZ[0] - fromXZ[0], toXZ[1] - fromXZ[1]);
    const arcHeight = Math.max(1.4, Math.min(3.4, dist * 0.42));

    for (let i = 0; i < count; i += 1) {
      const p = this.allocParticle();
      const jitterX = (Math.random() - 0.5) * 0.45;
      const jitterZ = (Math.random() - 0.5) * 0.45;
      p.kind = 'bezier';
      // Stagger launch slightly via negative initial age
      p.age = -(i / count) * 0.26;
      p.life = 0.68 + Math.random() * 0.18;
      p.p0 = [fromXZ[0], 0.28, fromXZ[1]];
      p.p1 = [
        fromXZ[0] + (midX - fromXZ[0]) * 0.65 + jitterX,
        arcHeight,
        fromXZ[1] + (midZ - fromXZ[1]) * 0.65 + jitterZ,
      ];
      p.p2 = [
        toXZ[0] + (midX - toXZ[0]) * 0.65 - jitterX,
        arcHeight * 0.92,
        toXZ[1] + (midZ - toXZ[1]) * 0.65 - jitterZ,
      ];
      p.p3 = [toXZ[0], 0.24, toXZ[1]];
      p.x = p.p0[0];
      p.y = p.p0[1];
      p.z = p.p0[2];
      p.scale = 0.15 + Math.random() * 0.04;
      p.spin = Math.random() * Math.PI * 2;
      p.spinVel = 10 + Math.random() * 6;
      p.r = color[0];
      p.g = color[1];
      p.b = color[2];
    }
  }

  spawnSparkBurst(
    x: number,
    y: number,
    z: number,
    color: Vec3,
    count = 14,
    speedScale = 1,
  ): void {
    for (let i = 0; i < count; i += 1) {
      const p = this.allocParticle();
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 1.6) * speedScale;
      p.kind = 'spark';
      p.life = 0.48 + Math.random() * 0.36;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * spd;
      p.vy = (1.1 + Math.random() * 2.1) * speedScale;
      p.vz = Math.sin(angle) * spd;
      p.scale = 0.08 + Math.random() * 0.055;
      p.spin = Math.random() * Math.PI * 2;
      p.spinVel = 8 + Math.random() * 9;
      p.r = color[0];
      p.g = color[1];
      p.b = color[2];
    }
  }

  spawnHopDust(x: number, z: number): void {
    this.spawnSparkBurst(x, 0.08, z, [0.96, 0.87, 0.56], 5, 0.48);
  }

  spawnFireworkBurst(): void {
    const fx = (Math.random() - 0.5) * 6.8;
    const fz = (Math.random() - 0.5) * 6.8;
    const fy = 2.2 + Math.random() * 1.9;
    const count = 26;
    for (let i = 0; i < count; i += 1) {
      const p = this.allocParticle();
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const spd = 1.6 + Math.random() * 2.4;
      const col = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];
      p.kind = 'confetti';
      p.life = 1.45 + Math.random() * 0.7;
      p.x = fx;
      p.y = fy;
      p.z = fz;
      p.vx = Math.cos(theta) * Math.cos(phi) * spd;
      p.vy = Math.sin(phi) * spd + 1.4;
      p.vz = Math.sin(theta) * Math.cos(phi) * spd;
      p.scale = 0.13 + Math.random() * 0.07;
      p.spin = Math.random() * Math.PI * 2;
      p.spinVel = 6 + Math.random() * 10;
      p.r = col[0];
      p.g = col[1];
      p.b = col[2];
    }
  }

  triggerDiceLanding(isDoubles: boolean, d1: number, d2: number): void {
    this.spawnShockwave(
      0,
      0,
      isDoubles ? GOLD_RGB : [0.85, 0.78, 0.52],
      isDoubles ? 2.4 : 1.55,
      0.78,
    );
    if (isDoubles) {
      this.spawnShockwave(0, 0, [1.0, 0.94, 0.56], 3.1, 1.02);
      this.spawnSparkBurst(0, 0.32, 0, GOLD_RGB, 28, 1.45);
      this.setCallout('TUNG ĐÔI!', `${d1} + ${d2}`, 'gold', [0, 1.25, 0]);
      this.pendingCameraCue = {
        targetXZ: [0, 0],
        zoomOffset: -1.4,
        duration: 1.1,
      };
    }
  }

  triggerCardDraw(deck: 'chance' | 'community_chest'): void {
    const origin = deck === 'chance' ? CHANCE_DECK_POS : CHEST_DECK_POS;
    this.flyingCard.active = true;
    this.flyingCard.deck = deck;
    this.flyingCard.age = 0;
    this.flyingCard.life = 1.25;
    this.flyingCard.x = origin[0];
    this.flyingCard.y = 0.22;
    this.flyingCard.z = origin[2];
    this.flyingCard.rotY =
      deck === 'chance' ? CHANCE_DECK_ROT_Y : CHEST_DECK_ROT_Y;
    this.flyingCard.rotX = 0;
    this.flyingCard.rotZ = 0;
    this.flyingCard.opacity = 1;
    this.spawnSparkBurst(
      origin[0],
      0.34,
      origin[2],
      deck === 'chance' ? [0.98, 0.65, 0.22] : [0.28, 0.78, 0.98],
      14,
      0.9,
    );
  }

  triggerJailSlam(): void {
    this.jailBars.slamming = true;
    this.jailBars.dropY = 2.85;
    this.jailBars.velY = -1.2;
    this.jailBars.visibility = 1;
    const jailRect = getTileWorldRect(10);
    this.spawnShockwave(
      jailRect.centerX + 0.16,
      jailRect.centerZ - 0.16,
      CRIMSON_RGB,
      2.0,
      0.95,
    );
    this.spawnSparkBurst(
      jailRect.centerX + 0.16,
      0.3,
      jailRect.centerZ - 0.16,
      CRIMSON_RGB,
      18,
      1.1,
    );
    this.setCallout('VÀO TÙ!', 'Ô Nhà Tù', 'crimson', [
      jailRect.centerX,
      1.2,
      jailRect.centerZ,
    ]);
    this.pendingCameraCue = {
      targetXZ: [jailRect.centerX * 0.55, jailRect.centerZ * 0.55],
      zoomOffset: -1.6,
      duration: 1.5,
    };
  }

  setCallout(
    text: string,
    subText: string,
    variant: ActiveCalloutFx['variant'],
    worldPos: Vec3,
    life = 2.2,
  ): void {
    const scaledLife =
      life * Math.max(0.8, Math.min(1.22, this.calloutSpeedMult));
    this.activeCallout = {
      text,
      subText,
      variant,
      worldPos,
      age: 0,
      life: scaledLife,
    };
  }

  syncCardSpotlight(
    spotlight: BoardCardSpotlight | null | undefined,
    gameState: MonopolyGameState,
    reducedMotion: boolean,
  ): void {
    this.activeSpotlight = spotlight ?? null;
    if (!spotlight) {
      this.lastSpotlightSig = '';
      return;
    }
    if (reducedMotion) return;

    const sig = `${spotlight.deck}:${spotlight.tileIndex}:${spotlight.stage}:${spotlight.sentiment ?? ''}`;
    if (sig === this.lastSpotlightSig) return;
    this.lastSpotlightSig = sig;

    if (spotlight.stage === 'glow') {
      emit3DCardSpotlightBurst(this, spotlight);
      this.spotlightSparkCooldown = 0.2;
    } else if (spotlight.stage === 'roulette') {
      this.triggerCardDraw(spotlight.deck);
      emit3DCardSpotlightAmbientSparks(this, spotlight);
      this.spotlightSparkCooldown = 0.2;
    } else if (spotlight.stage === 'reveal') {
      const sentiment =
        spotlight.sentiment ??
        gameState.lastDrawnCard?.sentiment ??
        gameState.lastDrawnCard?.card.sentiment ??
        'neutral';
      emit3DCardMoodResolution(this, spotlight.tileIndex, sentiment);
    }
  }

  syncStateAndEvents(
    gameState: MonopolyGameState,
    recentEvents: readonly GameEvent[],
    reducedMotion: boolean,
    gameSpeed?: GameSpeed,
    deferCardFxToSpotlight = false,
  ): void {
    this.calloutSpeedMult = getGameSpeedMultiplier(gameSpeed);
    // Track jailed player presence so Tile 10 cage stays framed around inmates
    this.jailBars.hasJailedPlayers = gameState.players.some(
      (p) => !p.bankrupt && p.inJail,
    );

    // Track building upgrades for elastic drop-in spring animation
    const nextCounts: Record<number, number> = {};
    for (let i = 0; i < 40; i += 1) {
      const prop: PropertyState | undefined = gameState.properties[i];
      const count = prop ? (prop.hotel ? 5 : prop.houses) : 0;
      nextCounts[i] = count;
      if (this.prevBuildingCounts && !reducedMotion) {
        const prev = this.prevBuildingCounts[i] ?? 0;
        if (count > prev) {
          const rect = getTileWorldRect(i);
          if (count === 5) {
            this.buildingDropAge.set(`${i}:hotel`, 0.001);
            this.spawnSparkBurst(
              rect.centerX,
              0.42,
              rect.centerZ,
              GOLD_RGB,
              20,
              1.15,
            );
            this.spawnShockwave(
              rect.centerX,
              rect.centerZ,
              GOLD_RGB,
              1.55,
              0.8,
            );
          } else {
            for (let slot = prev; slot < count; slot += 1) {
              this.buildingDropAge.set(`${i}:h${slot}`, 0.001);
            }
            this.spawnSparkBurst(
              rect.centerX,
              0.28,
              rect.centerZ,
              EMERALD_RGB,
              14,
              0.9,
            );
          }
        }
      }
    }
    this.prevBuildingCounts = nextCounts;

    // Detect newly completed color-group monopolies
    const monoMap = computeMonopolyMap(gameState.properties);
    const monoKeys = new Set<string>();
    (Object.keys(monoMap) as ColorGroup[]).forEach((group) => {
      const owner = monoMap[group];
      if (owner) monoKeys.add(`${owner}:${group}`);
    });
    if (this.prevMonopolies && !reducedMotion) {
      monoKeys.forEach((key) => {
        if (!this.prevMonopolies?.has(key)) {
          const group = key.split(':')[1] as ColorGroup;
          const indices = getGroupTileIndices(group);
          const mid = indices[Math.floor(indices.length / 2)] ?? indices[0];
          const rect = getTileWorldRect(mid);
          this.spawnShockwave(rect.centerX, rect.centerZ, GOLD_RGB, 2.3, 1.05);
          this.spawnCoinFountain(rect.centerX, rect.centerZ, 18);
          this.setCallout('ĐỘC QUYỀN!', 'X2 TIỀN THUÊ', 'monopoly', [
            rect.centerX,
            1.15,
            rect.centerZ,
          ]);
        }
      });
    }
    this.prevMonopolies = monoKeys;

    // Process fresh game events without replaying historical events on mount
    if (this.seenEventSeqs === null) {
      this.seenEventSeqs = new Set(recentEvents.map((e) => e.seq));
      return;
    }

    for (const ev of recentEvents) {
      if (this.seenEventSeqs.has(ev.seq)) continue;
      this.seenEventSeqs.add(ev.seq);
      if (reducedMotion) continue;
      this.handleEvent(ev, gameState, deferCardFxToSpotlight);
    }
  }

  private getPlayerTileXZ(
    playerId: string | null | undefined,
    gameState: MonopolyGameState,
  ): [number, number] {
    if (!playerId) return [0, 0];
    const p = gameState.players.find((pl) => pl.id === playerId);
    if (!p) return [0, 0];
    const r = getTileWorldRect(p.position);
    return [r.centerX, r.centerZ];
  }

  private handleEvent(
    ev: GameEvent,
    gameState: MonopolyGameState,
    deferCardFxToSpotlight = false,
  ): void {
    const tileRect =
      typeof ev.tileIndex === 'number' ? getTileWorldRect(ev.tileIndex) : null;
    const tx = tileRect?.centerX ?? 0;
    const tz = tileRect?.centerZ ?? 0;

    switch (ev.type) {
      case 'passed_go': {
        const goRect = getTileWorldRect(0);
        this.spawnCoinFountain(goRect.centerX, goRect.centerZ, 26);
        this.spawnShockwave(
          goRect.centerX,
          goRect.centerZ,
          EMERALD_RGB,
          2.0,
          0.9,
        );
        this.setCallout(
          `+${formatVndK(ev.amount ?? 2_000)}`,
          'LƯƠNG BẮT ĐẦU',
          'credit',
          [goRect.centerX, 1.15, goRect.centerZ],
        );
        break;
      }
      case 'free_parking_won': {
        const fpRect = getTileWorldRect(20);
        this.spawnCoinFountain(fpRect.centerX, fpRect.centerZ, 34);
        this.spawnShockwave(fpRect.centerX, fpRect.centerZ, GOLD_RGB, 2.4, 1.0);
        this.setCallout(
          `+${formatVndK(ev.amount ?? 0)}`,
          'QUỸ ĐỖ XE!',
          'gold',
          [fpRect.centerX, 1.25, fpRect.centerZ],
        );
        break;
      }
      case 'rent_paid': {
        const fromXZ: [number, number] = tileRect
          ? [tx, tz]
          : this.getPlayerTileXZ(ev.actorId, gameState);
        const toXZ = this.getPlayerTileXZ(ev.targetId, gameState);
        this.spawnBezierCoinBeam(fromXZ, toXZ, GOLD_RGB, 18);
        this.spawnShockwave(
          fromXZ[0],
          fromXZ[1],
          (ev.amount ?? 0) >= 1_000 ? CRIMSON_RGB : GOLD_RGB,
          1.7,
          0.85,
        );
        this.setCallout(
          `-${formatVndK(ev.amount ?? 0)}`,
          'TIỀN THUÊ',
          'debit',
          [fromXZ[0], 1.1, fromXZ[1]],
        );
        break;
      }
      case 'tax_paid': {
        const fromXZ: [number, number] = tileRect
          ? [tx, tz]
          : this.getPlayerTileXZ(ev.actorId, gameState);
        this.spawnBezierCoinBeam(fromXZ, [0, 0], CRIMSON_RGB, 14);
        this.spawnShockwave(fromXZ[0], fromXZ[1], CRIMSON_RGB, 1.5, 0.8);
        this.setCallout(`-${formatVndK(ev.amount ?? 0)}`, 'NỘP THUẾ', 'debit', [
          fromXZ[0],
          1.1,
          fromXZ[1],
        ]);
        break;
      }
      case 'property_bought':
      case 'auction_won': {
        const fromXZ = this.getPlayerTileXZ(ev.actorId, gameState);
        this.spawnBezierCoinBeam(fromXZ, [0, 0], GOLD_RGB, 14);
        this.spawnShockwave(tx, tz, EMERALD_RGB, 1.75, 0.88);
        this.spawnSparkBurst(tx, 0.25, tz, GOLD_RGB, 16, 1.0);
        this.setCallout(
          `-${formatVndK(ev.amount ?? 0)}`,
          ev.type === 'auction_won' ? 'THẮNG ĐẤU GIÁ!' : 'ĐÃ SỞ HỮU!',
          'gold',
          [tx, 1.15, tz],
        );
        this.pendingCameraCue = {
          targetXZ: [tx * 0.45, tz * 0.45],
          zoomOffset: -1.1,
          duration: 1.2,
        };
        break;
      }
      case 'rent_waived': {
        const waivedTile =
          typeof ev.tileIndex === 'number'
            ? ev.tileIndex
            : (gameState.players.find((p) => p.id === ev.actorId)?.position ??
              0);
        emit3DRentWaivedFx(this, waivedTile);
        break;
      }
      case 'vietnam_quick_win': {
        emit3DVietnamQuickWinFx(this);
        break;
      }
      case 'card_drawn': {
        if (deferCardFxToSpotlight && gameState.phase === 'card_reveal') {
          break;
        }
        const deck =
          gameState.lastDrawnCard?.card.deck ??
          (ev.cardId?.startsWith('CC') ? 'community_chest' : 'chance');
        this.triggerCardDraw(deck);
        if (gameState.phase !== 'card_reveal') {
          const mood =
            ev.sentiment ??
            gameState.lastDrawnCard?.sentiment ??
            gameState.lastDrawnCard?.card.sentiment;
          if (mood) {
            const cardTile =
              typeof ev.tileIndex === 'number'
                ? ev.tileIndex
                : (gameState.lastDrawnCard?.tileIndex ??
                  gameState.players.find((p) => p.id === ev.actorId)
                    ?.position ??
                  (deck === 'chance' ? 7 : 2));
            emit3DCardMoodResolution(this, cardTile, mood);
          }
        }
        break;
      }
      case 'sent_to_jail': {
        this.triggerJailSlam();
        break;
      }
      case 'player_bankrupt': {
        const pos = this.getPlayerTileXZ(ev.actorId, gameState);
        this.spawnShockwave(pos[0], pos[1], CRIMSON_RGB, 2.5, 1.1);
        this.spawnSparkBurst(pos[0], 0.4, pos[1], CRIMSON_RGB, 24, 1.25);
        this.setCallout('PHÁ SẢN!', '', 'crimson', [pos[0], 1.3, pos[1]]);
        break;
      }
      case 'game_over': {
        this.spawnFireworkBurst();
        this.spawnFireworkBurst();
        break;
      }
      default:
        break;
    }
  }

  /**
   * Advances all active particles, shockwaves, building springs, flying card,
   * jail bars, and packs live GPU particle instances into `this.instanceData`.
   * Returns `true` if any VFX animation is actively running.
   */
  step(dt: number, isGameOver: boolean, reducedMotion: boolean): boolean {
    let anyActive = false;

    // Periodic rising magic sparks while card spotlight stays active
    if (
      this.activeSpotlight &&
      (this.activeSpotlight.stage === 'glow' ||
        this.activeSpotlight.stage === 'roulette') &&
      !reducedMotion
    ) {
      anyActive = true;
      this.spotlightSparkCooldown -= dt;
      if (this.spotlightSparkCooldown <= 0) {
        emit3DCardSpotlightAmbientSparks(this, this.activeSpotlight);
        this.spotlightSparkCooldown = 0.22;
      }
    }

    // Continuous celebratory fireworks during game_over
    if (isGameOver && !reducedMotion) {
      anyActive = true;
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        this.spawnFireworkBurst();
        this.fireworkCooldown = 0.72 + Math.random() * 0.55;
      }
    }

    // Step building drop-in spring timers
    this.buildingDropAge.forEach((age, key) => {
      const next = age + dt;
      if (next >= 0.78) {
        this.buildingDropAge.delete(key);
      } else {
        this.buildingDropAge.set(key, next);
        anyActive = true;
      }
    });

    // Step shockwave rings
    for (let i = 0; i < this.rings.length; i += 1) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
      } else {
        anyActive = true;
      }
    }

    // Step flying card lift-off arc
    if (this.flyingCard.active) {
      this.flyingCard.age += dt;
      const t = this.flyingCard.age / this.flyingCard.life;
      if (t >= 1) {
        this.flyingCard.active = false;
        this.flyingCard.opacity = 0;
      } else {
        anyActive = true;
        const origin =
          this.flyingCard.deck === 'chance' ? CHANCE_DECK_POS : CHEST_DECK_POS;
        const baseYaw =
          this.flyingCard.deck === 'chance'
            ? CHANCE_DECK_ROT_Y
            : CHEST_DECK_ROT_Y;
        const ease = 1 - Math.pow(1 - Math.min(1, t * 1.15), 3);
        this.flyingCard.x = origin[0] * (1 - ease * 0.78);
        this.flyingCard.z = origin[2] * (1 - ease * 0.78);
        this.flyingCard.y = 0.22 + Math.sin(t * Math.PI) * 2.15;
        this.flyingCard.rotY = baseYaw + ease * Math.PI * 1.15;
        this.flyingCard.rotX = Math.sin(t * Math.PI) * 0.55;
        this.flyingCard.rotZ = ease * Math.PI;
        this.flyingCard.opacity = t > 0.75 ? (1 - t) / 0.25 : 1;
      }
    }

    // Step Jail Bars vertical slam + metallic recoil
    if (this.jailBars.slamming) {
      anyActive = true;
      this.jailBars.velY -= 26.0 * dt;
      this.jailBars.dropY += this.jailBars.velY * dt;
      if (this.jailBars.dropY <= 0) {
        this.jailBars.dropY = 0;
        if (Math.abs(this.jailBars.velY) > 1.4) {
          this.jailBars.velY = -this.jailBars.velY * 0.34;
        } else {
          this.jailBars.velY = 0;
          this.jailBars.slamming = false;
        }
      }
    }
    const targetVis =
      this.jailBars.hasJailedPlayers || this.jailBars.slamming ? 1 : 0;
    const visDiff = targetVis - this.jailBars.visibility;
    if (Math.abs(visDiff) > 0.01) {
      this.jailBars.visibility += visDiff * Math.min(1, dt * 6);
      anyActive = true;
    } else {
      this.jailBars.visibility = targetVis;
    }

    // Step floating callout
    if (this.activeCallout) {
      this.activeCallout.age += dt;
      if (this.activeCallout.age >= this.activeCallout.life) {
        this.activeCallout = null;
      } else {
        anyActive = true;
      }
    }

    // Step GPU particle pool & pack contiguous live instance buffer
    let liveCount = 0;
    const out = this.instanceData;

    for (let i = 0; i < this.maxParticles; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      anyActive = true;
      if (p.age < 0) continue; // Staggered Bezier launch

      const t = p.age / p.life;
      p.spin += p.spinVel * dt;

      if (p.kind === 'bezier') {
        vec3CubicBezier(p.p0, p.p1, p.p2, p.p3, t, this.tmpBezier);
        p.x = this.tmpBezier[0];
        p.y = this.tmpBezier[1];
        p.z = this.tmpBezier[2];
      } else if (p.kind === 'coin') {
        p.vy -= 14.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 0.06) {
          p.y = 0.06;
          p.vy = Math.abs(p.vy) * 0.44;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }
      } else if (p.kind === 'confetti') {
        p.vy -= 4.2 * dt;
        p.vx *= 1 - Math.min(0.6, dt * 1.4);
        p.vz *= 1 - Math.min(0.6, dt * 1.4);
        p.x += (p.vx + Math.sin(p.spin) * 0.45) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + Math.cos(p.spin) * 0.45) * dt;
        if (p.y < 0.04) {
          p.y = 0.04;
          p.vy = 0;
          p.vx *= 0.5;
          p.vz *= 0.5;
        }
      } else {
        // Spark
        p.vy -= 7.2 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }

      const fadeOut = t > 0.72 ? (1 - t) / 0.28 : 1;
      const scaleFade = p.kind === 'spark' ? 1 - t * 0.65 : 1;
      const shapeId =
        p.kind === 'coin' || p.kind === 'bezier'
          ? 0
          : p.kind === 'spark'
            ? 1
            : 2;

      const base = liveCount * PARTICLE_INSTANCE_STRIDE;
      out[base] = p.x;
      out[base + 1] = p.y;
      out[base + 2] = p.z;
      out[base + 3] = p.scale * scaleFade;
      out[base + 4] = p.spin;
      out[base + 5] = fadeOut;
      out[base + 6] = shapeId;
      out[base + 7] = p.r;
      out[base + 8] = p.g;
      out[base + 9] = p.b;
      liveCount += 1;
    }

    this.activeParticleCount = liveCount;
    return anyActive;
  }

  /**
   * Computes elastic drop-in Y offset & squash/stretch for newly built structures.
   */
  evaluateBuildingDrop(key: string): {
    yOffset: number;
    scaleXZ: number;
    scaleY: number;
    glow: number;
  } {
    const age = this.buildingDropAge.get(key);
    if (age === undefined) {
      return { yOffset: 0, scaleXZ: 1, scaleY: 1, glow: 0 };
    }
    const t = Math.min(1, age / 0.78);
    // Drop from y = 1.65 in first 38%, then damped elastic landing bounce
    if (t < 0.38) {
      const f = t / 0.38;
      const yOffset = (1 - f * f) * 1.65;
      return {
        yOffset,
        scaleXZ: 0.92 + f * 0.08,
        scaleY: 1.15 - f * 0.15,
        glow: 0.9,
      };
    }
    const b = (t - 0.38) / 0.62;
    const damp = Math.exp(-b * 6.5);
    const wave = Math.sin(b * Math.PI * 3.0) * damp;
    return {
      yOffset: Math.max(0, -wave * 0.12),
      scaleXZ: 1 + wave * 0.22,
      scaleY: 1 - wave * 0.24,
      glow: (1 - b) * 0.85,
    };
  }
}
