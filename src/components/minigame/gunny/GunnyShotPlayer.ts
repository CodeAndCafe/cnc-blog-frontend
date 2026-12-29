import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type {
  GunnyMatchController,
  GunnyPlayback,
} from '@/lib/minigame/gunny/matchController';
import { launchPositionOf } from '@/lib/minigame/gunny/prediction';
import { playGunnySfx, playWeaponFireSfx } from '@/lib/minigame/gunny/soundFx';
import type {
  GunnyActorState,
  GunnyBossEvent,
  GunnyCrystalWall,
  GunnyGameState,
  GunnyProjectileReplay,
  GunnyShotHit,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

import type { GunnyParticleSystem } from '@/components/minigame/gunny/GunnyParticles';
import type { TerrainCanvasSurface } from '@/components/minigame/gunny/GunnyTerrainSurface';

const POW_LEAD_MS = 420;
const WALK_IN_PX_PER_SEC = 240;
const MAX_WALK_IN_MS = 900;
/** Time to slide a predicted shell onto the server's flight path. */
const EASE_MS = 140;

export interface GunnyFlyingBall {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  style: GunnyProjectileReplay['ballStyle'];
  weaponId: WeaponId;
}

/** Camera kick requested by the shot; the stage owns the camera. */
export interface GunnyJuice {
  shake: number;
  hitStopSec: number;
}

const flightMs = (p: GunnyProjectileReplay): number =>
  p.points.length > 1 ? p.points[p.points.length - 1].t * 1000 : 0;

/**
 * Plays one shot. Until each shell lands, the arena keeps showing the actors
 * as they were before it, so nobody loses health ahead of the explosion.
 */
export class GunnyShotPlayer {
  public actors: GunnyActorState[];
  public walls: readonly GunnyCrystalWall[];
  public readonly balls: GunnyFlyingBall[] = [];
  /** Actors moved by a paper plane: they appear there, they do not walk. */
  public readonly jumped = new Set<string>();

  private elapsedMs = 0;
  private walkInMs = 0;
  private readonly launched = new Set<number>();
  private readonly landed = new Set<number>();
  private readonly lastDrawn = new Map<number, { x: number; y: number }>();
  private readonly ease = new Map<number, { dx: number; dy: number }>();
  private easeLeftMs = 0;
  private confirmed = false;
  private bossEventsShown = false;
  private finishedAtMs: number | null = null;

  constructor(
    public readonly playback: GunnyPlayback,
    private readonly controller: GunnyMatchController,
    private readonly particles: GunnyParticleSystem,
    private readonly surface: TerrainCanvasSurface,
    private readonly juice: GunnyJuice,
  ) {
    const { replay, pre } = playback;
    this.actors = pre.actors;
    this.walls = pre.crystalWalls;
    this.placeShooter();
    if (playback.post) this.confirm(playback.post);
    if (replay.isPow) {
      const w = GUNNY_WEAPONS[replay.weaponId];
      particles.triggerPowBanner(
        'POW!!',
        `${replay.shooterName}: ${w.powName}`,
        w.accentColor,
      );
      playGunnySfx('pow_roar');
    }
  }

  /** The shell the camera should follow. */
  public get focus(): GunnyFlyingBall | null {
    return this.balls.length > 0 ? this.balls[this.balls.length - 1] : null;
  }

  public update(dtMs: number): void {
    const { playback } = this;
    if (playback.post && !this.confirmed) this.confirm(playback.post);
    this.elapsedMs += dtMs;
    this.easeLeftMs = Math.max(0, this.easeLeftMs - dtMs);
    if (this.confirmed && !this.bossEventsShown) this.showBossEvents();

    const { replay } = playback;
    const leadMs = this.walkInMs + (replay.isPow ? POW_LEAD_MS : 0);
    if (!this.confirmed) {
      // Only the server knows what a landing does: wait at the first one.
      let firstLanding = Infinity;
      for (const p of replay.projectiles) {
        firstLanding = Math.min(firstLanding, leadMs + p.delayMs + flightMs(p));
      }
      this.elapsedMs = Math.min(this.elapsedMs, firstLanding - 1);
    }

    this.balls.length = 0;
    let allLanded = this.confirmed;
    for (const proj of replay.projectiles) {
      const localMs = this.elapsedMs - leadMs - proj.delayMs;
      if (localMs < 0) {
        allLanded = false;
        continue;
      }
      if (!this.launched.has(proj.index)) this.launch(proj);
      if (localMs < flightMs(proj)) {
        allLanded = false;
        this.fly(proj, localMs / 1000);
      } else if (!this.landed.has(proj.index)) {
        this.landed.add(proj.index);
        this.land(proj);
      }
    }

    if (!allLanded) return;
    this.finishedAtMs ??= this.elapsedMs;
    const settleMs = replay.projectiles.length === 0 ? 780 : 620;
    if (this.elapsedMs - this.finishedAtMs >= settleMs) {
      this.controller.finishPlayback(playback.id);
    }
  }

  private confirm(post: GunnyGameState): void {
    this.confirmed = true;
    const { replay } = this.playback;
    // Holes of this very shot are carved one by one as the shells land.
    const ownHoles = replay.projectiles.filter(
      (p) => p.impact.dug && p.impact.craterRadius > 0,
    ).length;
    this.surface.syncCraters(
      post.craters.slice(0, Math.max(0, post.craters.length - ownHoles)),
    );

    if (this.lastDrawn.size === 0) return;
    const leadMs = this.walkInMs + (replay.isPow ? POW_LEAD_MS : 0);
    for (const proj of replay.projectiles) {
      const from = this.lastDrawn.get(proj.index);
      const localMs = this.elapsedMs - leadMs - proj.delayMs;
      if (!from || localMs < 0) continue;
      const to = this.sampleFlight(proj, localMs / 1000);
      this.ease.set(proj.index, { dx: from.x - to.x, dy: from.y - to.y });
    }
    this.easeLeftMs = EASE_MS;
  }

  /** Bots walk and shoot in one step: let them be seen walking there. */
  private placeShooter(): void {
    const { replay } = this.playback;
    const shooter = this.actors.find((a) => a.id === replay.shooterId);
    if (
      !shooter ||
      shooter.playerType === 'boss' ||
      shooter.playerType === 'minion'
    ) {
      return;
    }
    const spot = launchPositionOf(replay);
    if (!spot) return;
    const dx = spot.x - shooter.x;
    const walks = Math.abs(dx) > 3 && Math.abs(dx) < 400;
    if (walks) {
      this.walkInMs = Math.min(
        MAX_WALK_IN_MS,
        (Math.abs(dx) / WALK_IN_PX_PER_SEC) * 1000,
      );
    }
    this.patchActor(shooter.id, {
      x: spot.x,
      y: spot.y,
      facing: walks ? (dx < 0 ? -1 : 1) : replay.facing,
      angle: replay.angle,
    });
  }

  private patchActor(id: string, patch: Partial<GunnyActorState>): void {
    this.actors = this.actors.map((a) =>
      a.id === id ? { ...a, ...patch } : a,
    );
  }

  private launch(proj: GunnyProjectileReplay): void {
    this.launched.add(proj.index);
    const { replay } = this.playback;
    if (this.launched.size === 1) {
      this.patchActor(replay.shooterId, { facing: replay.facing });
    }
    if (proj.ballStyle === 'fly') playGunnySfx('fire_fly');
    else if (proj.ballStyle === 'frost') playGunnySfx('fire_frost');
    else playWeaponFireSfx(replay.weaponId);
  }

  private sampleFlight(
    proj: GunnyProjectileReplay,
    sec: number,
  ): { x: number; y: number; vx: number; vy: number } {
    const pts = proj.points;
    if (pts.length < 2) {
      return { x: proj.impact.x, y: proj.impact.y, vx: 1, vy: 0 };
    }
    const at = sec / GUNNY_WORLD.DT;
    const i = Math.min(pts.length - 2, Math.max(0, Math.floor(at)));
    const a = pts[i];
    const b = pts[i + 1];
    const f = Math.max(0, Math.min(1, at - i));
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      vx: (b.x - a.x) / GUNNY_WORLD.DT,
      vy: (b.y - a.y) / GUNNY_WORLD.DT,
    };
  }

  private fly(proj: GunnyProjectileReplay, sec: number): void {
    const { replay } = this.playback;
    const s = this.sampleFlight(proj, sec);
    const shift = this.ease.get(proj.index);
    if (shift && this.easeLeftMs > 0) {
      const k = this.easeLeftMs / EASE_MS;
      s.x += shift.dx * k;
      s.y += shift.dy * k;
    }
    this.lastDrawn.set(proj.index, { x: s.x, y: s.y });
    this.balls.push({
      index: proj.index,
      ...s,
      style: proj.ballStyle,
      weaponId: replay.weaponId,
    });
    if (Math.random() < 0.85) {
      this.particles.spawnTrail(
        s.x,
        s.y,
        proj.ballStyle,
        GUNNY_WEAPONS[replay.weaponId].trailColor,
      );
    }
  }

  private kick(shake: number, hitStopSec = 0): void {
    this.juice.shake = Math.max(this.juice.shake, shake);
    this.juice.hitStopSec = Math.max(this.juice.hitStopSec, hitStopSec);
  }

  private land(proj: GunnyProjectileReplay): void {
    const { replay, post, pre } = this.playback;
    const { impact, ballStyle } = proj;
    if (impact.hitType === 'out_of_bounds') return;

    const soil = GUNNY_MAPS[pre.mapId].palette.soilMid;
    if (impact.dug && impact.craterRadius > 0) {
      this.surface.carveCrater({
        x: Math.round(impact.x),
        y: Math.round(impact.y),
        radius: impact.craterRadius,
      });
    }
    if (impact.hitType === 'wall' && post) this.walls = post.crystalWalls;

    if (ballStyle === 'frost') {
      this.particles.spawnExplosion(impact.x, impact.y, 44, 'frost');
      playGunnySfx('ice_shatter');
    } else if (ballStyle === 'fly') {
      this.particles.spawnHealAura(impact.x, impact.y);
      playGunnySfx('item_use');
      const landedAt = post?.actors.find((a) => a.id === replay.shooterId);
      if (landedAt) {
        this.jumped.add(replay.shooterId);
        this.patchActor(replay.shooterId, { x: landedAt.x, y: landedAt.y });
      }
    } else {
      this.particles.spawnExplosion(
        impact.x,
        impact.y,
        Math.max(28, impact.craterRadius || 36),
        ballStyle,
        soil,
      );
      if (replay.weaponId === 'samset' && ballStyle === 'pow') {
        this.particles.spawnLightningStrike(impact.x, impact.y);
      }
      const crit = impact.hits.some((h) => h.isCrit);
      playGunnySfx(
        crit
          ? 'crit_boom'
          : replay.isPow
            ? 'explosion_heavy'
            : 'explosion_crater',
      );
      this.kick(
        replay.isPow ? 18 : crit ? 15 : 9,
        crit || replay.isPow ? 0.055 : 0,
      );
    }
    for (const hit of impact.hits) this.applyHit(hit, post);
  }

  private applyHit(hit: GunnyShotHit, post: GunnyGameState | null): void {
    const before = this.actors.find((a) => a.id === hit.targetId);
    const x = before?.x ?? hit.newX;
    const y = (before?.y ?? hit.newY) - 48;
    const after = post?.actors.find((a) => a.id === hit.targetId);
    if (before) {
      this.patchActor(hit.targetId, {
        x: hit.newX,
        y: hit.newY,
        hp: hit.newHp,
        // Someone falling into the abyss stays visible until out of sight.
        alive: hit.abyssKo ? true : hit.newHp > 0,
        statuses: after?.statuses ?? before.statuses,
      });
    }
    this.announceHit(hit, x, y);
  }

  private announceHit(hit: GunnyShotHit, x: number, y: number): void {
    const { particles } = this;
    if (hit.abyssKo) {
      particles.spawnPopup(x, y - 10, 'ĐÀO HỐ KO!', '#fde047', {
        scale: 1.25,
        subtext: 'RƠI VỰC THẲM!',
        stroke: '#7f1d1d',
      });
      playGunnySfx('abyss_ko');
      this.kick(18);
    } else if (hit.thawed) {
      particles.spawnPopup(x, y, 'PHÁ BĂNG!', '#67e8f9', { scale: 1.1 });
      playGunnySfx('ice_shatter');
    } else if (hit.froze && hit.damage === 0) {
      particles.spawnPopup(x, y, 'ĐÓNG BĂNG!', '#38bdf8', { scale: 1.12 });
    } else if (hit.damage > 0) {
      particles.spawnPopup(
        x,
        y,
        `-${hit.damage}`,
        hit.weakPointHit ? '#fde047' : hit.isCrit ? '#facc15' : '#ffffff',
        {
          scale: hit.isCrit || hit.weakPointHit ? 1.28 : 1.0,
          subtext: hit.weakPointHit
            ? 'ĐIỂM YẾU!'
            : hit.isCrit
              ? 'BẠO KÍCH!'
              : hit.burned
                ? 'THIÊU ĐỐT!'
                : undefined,
          stroke: hit.isCrit ? '#991b1b' : '#0f172a',
        },
      );
    }
  }

  private showBossEvents(): void {
    this.bossEventsShown = true;
    const { replay, post } = this.playback;
    if (!replay.bossEvents || replay.bossEvents.length === 0 || !post) return;
    this.walls = post.crystalWalls;
    // Freshly summoned minions join the picture.
    const known = new Set(this.actors.map((a) => a.id));
    const joined = post.actors.filter((a) => !known.has(a.id));
    if (joined.length > 0) this.actors = [...this.actors, ...joined];
    for (const event of replay.bossEvents) this.showBossEvent(event);
  }

  private showBossEvent(ev: GunnyBossEvent): void {
    const { particles } = this;
    const soil = GUNNY_MAPS[this.playback.pre.mapId].palette.soilMid;
    const placed = ev.x !== undefined && ev.y !== undefined;
    const x = ev.x ?? 0;
    const y = ev.y ?? 0;
    if (ev.kind === 'rage_charge') {
      particles.triggerBossBanner('CẢNH BÁO BOSS!', ev.label, '#dc2626');
      playGunnySfx('boss_warning');
      this.kick(14);
    } else if (ev.kind === 'rage_interrupt') {
      particles.triggerBossBanner(
        'NGẮT CHIÊU THÀNH CÔNG!',
        ev.label,
        '#10b981',
      );
      playGunnySfx('crit_boom');
      this.kick(12);
    } else if (
      ev.kind === 'rage_wipe' ||
      ev.kind === 'shatter' ||
      ev.kind === 'quake'
    ) {
      particles.triggerBossBanner('KỸ NĂNG BOSS!', ev.label, '#ea580c');
      playGunnySfx('explosion_heavy');
      this.kick(18);
    } else if (ev.kind === 'heal' && placed) {
      particles.spawnHealAura(x, y);
      playGunnySfx('heal_chime');
      particles.spawnPopup(
        x,
        y - 30,
        `+${Math.abs(ev.damage ?? 280)} HP`,
        '#34d399',
      );
    } else if (ev.kind === 'bombling_explode' && placed) {
      particles.spawnExplosion(x, y, 44, 'pow', soil);
      playGunnySfx('explosion_heavy');
      this.kick(14);
    } else if (ev.kind === 'sweep') {
      particles.triggerBossBanner('QUÉT LỬA!', ev.label, '#ea580c');
      playGunnySfx('fire_dragon');
      this.kick(12);
    } else {
      particles.triggerBossBanner(
        this.playback.replay.shooterName,
        ev.label,
        '#ca8a04',
      );
      playGunnySfx('boss_warning');
    }
  }
}
