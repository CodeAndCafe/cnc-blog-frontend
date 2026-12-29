'use client';

import React, { useEffect, useRef } from 'react';

import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import { playGunnySfx, playWeaponFireSfx } from '@/lib/minigame/gunny/soundFx';
import { buildMapTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyGameState,
  GunnyShotReplay,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

import {
  gunnyImageCache,
  renderAbyssMist,
  renderActor,
  renderBackdrop,
  renderCrystalWalls,
  renderProjectile,
  TerrainCanvasSurface,
} from '@/components/minigame/gunny/GunnyCanvasRenderer';
import { GunnyParticleSystem } from '@/components/minigame/gunny/GunnyParticles';

export interface GunnyCanvasProps {
  gameState: GunnyGameState;
  myActorId: string;
  aimAngle: number;
  aimPower: number;
  isCharging: boolean;
  overviewMode: boolean;
  onReplayPlayingChange?: (playing: boolean) => void;
}

interface ReplayPlaybackRuntime {
  replay: GunnyShotReplay;
  elapsedMs: number;
  launchedSet: Set<number>;
  impactedSet: Set<number>;
  bossEventsTriggered: boolean;
  preActorPos: Map<string, { x: number; y: number }>;
  finishedAtMs: number | null;
}

export function GunnyCanvas({
  gameState,
  myActorId,
  aimAngle,
  aimPower,
  isCharging,
  overviewMode,
  onReplayPlayingChange,
}: GunnyCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef(gameState);
  const propsRef = useRef({
    myActorId,
    aimAngle,
    aimPower,
    isCharging,
    overviewMode,
    onReplayPlayingChange,
  });
  propsRef.current = {
    myActorId,
    aimAngle,
    aimPower,
    isCharging,
    overviewMode,
    onReplayPlayingChange,
  };

  const particlesRef = useRef<GunnyParticleSystem | null>(null);
  const surfaceRef = useRef<TerrainCanvasSurface | null>(null);
  const lastTerrainKeyRef = useRef<string>('');
  const lastReplaySeqRef = useRef<number>(gameState.lastShotReplay?.seq ?? 0);
  const playbackRef = useRef<ReplayPlaybackRuntime | null>(null);

  // Camera & Juice runtime
  const camRef = useRef({
    x: 520,
    y: 480,
    zoom: 1,
    shake: 0,
    hitStopSec: 0,
    userDragOffsetX: 0,
    userDragOffsetY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragBaseX: 0,
    dragBaseY: 0,
  });

  // Sync terrain surface & detect new replays whenever gameState changes
  useEffect(() => {
    const prev = stateRef.current;
    stateRef.current = gameState;

    gunnyImageCache.preloadAll(gameState.mapId);
    if (!particlesRef.current) {
      particlesRef.current = new GunnyParticleSystem();
    }

    const replay = gameState.lastShotReplay;
    const isNewReplay =
      replay !== null && replay.seq > lastReplaySeqRef.current;

    const mapChanged =
      !surfaceRef.current ||
      lastTerrainKeyRef.current !==
        `${gameState.matchId}:${gameState.mapId}`;

    if (mapChanged) {
      lastTerrainKeyRef.current = `${gameState.matchId}:${gameState.mapId}`;
      const baseTerrain = buildMapTerrain(gameState.mapId);
      const nextSurface = new TerrainCanvasSurface(baseTerrain);
      nextSurface.syncCraters(gameState.craters);
      surfaceRef.current = nextSurface;
      lastReplaySeqRef.current = replay?.seq ?? 0;
      playbackRef.current = null;
      return;
    }

    if (isNewReplay && replay) {
      lastReplaySeqRef.current = replay.seq;
      // Sync base un-cratered map + prior craters so each projectile carves its charred crater AT IMPACT FRAME!
      const dugCountInReplay = replay.projectiles.filter(
        (p) => p.impact.dug && p.impact.craterRadius > 0,
      ).length;
      const priorCraters =
        dugCountInReplay > 0
          ? gameState.craters.slice(
              0,
              Math.max(0, gameState.craters.length - dugCountInReplay),
            )
          : gameState.craters;
      surfaceRef.current?.syncCraters(priorCraters);

      const preActorPos = new Map<string, { x: number; y: number }>();
      for (const a of prev.actors) {
        preActorPos.set(a.id, { x: a.x, y: a.y });
      }

      playbackRef.current = {
        replay,
        elapsedMs: 0,
        launchedSet: new Set(),
        impactedSet: new Set(),
        bossEventsTriggered: false,
        preActorPos,
        finishedAtMs: null,
      };
      camRef.current.userDragOffsetX = 0;
      camRef.current.userDragOffsetY = 0;

      if (replay.isPow) {
        const w = GUNNY_WEAPONS[replay.weaponId];
        particlesRef.current.triggerPowBanner(
          'POW!!',
          `${replay.shooterName}: ${w.powName}`,
          w.accentColor,
        );
        playGunnySfx('pow_roar');
      }
      propsRef.current.onReplayPlayingChange?.(true);
    } else if (!playbackRef.current) {
      // No active replay: preserve pristine grass crust + charred crater rims
      surfaceRef.current?.syncCraters(gameState.craters);
    }
  }, [gameState]);

  // Pointer drag camera scouting
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onDown = (ev: PointerEvent) => {
      if (playbackRef.current) return;
      camRef.current.dragging = true;
      camRef.current.dragStartX = ev.clientX;
      camRef.current.dragStartY = ev.clientY;
      camRef.current.dragBaseX = camRef.current.userDragOffsetX;
      camRef.current.dragBaseY = camRef.current.userDragOffsetY;
      canvas.setPointerCapture(ev.pointerId);
    };
    const onMove = (ev: PointerEvent) => {
      if (!camRef.current.dragging) return;
      const dx = (ev.clientX - camRef.current.dragStartX) / Math.max(0.5, camRef.current.zoom);
      const dy = (ev.clientY - camRef.current.dragStartY) / Math.max(0.5, camRef.current.zoom);
      camRef.current.userDragOffsetX = Math.max(
        -750,
        Math.min(750, camRef.current.dragBaseX - dx),
      );
      camRef.current.userDragOffsetY = Math.max(
        -260,
        Math.min(260, camRef.current.dragBaseY - dy),
      );
    };
    const onUp = () => {
      camRef.current.dragging = false;
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, []);

  // Reset user pan when active actor changes
  useEffect(() => {
    camRef.current.userDragOffsetX = 0;
    camRef.current.userDragOffsetY = 0;
  }, [gameState.activeActorId, gameState.turnNumber]);

  // 60 FPS Render & Replay Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let viewW = 960;
    let viewH = 540;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(320, Math.round(rect.width));
      viewH = Math.max(220, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const frame = (ts: number) => {
      rafId = requestAnimationFrame(frame);
      const rawDt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
      lastTs = ts;
      const timeSec = ts / 1000;

      const state = stateRef.current;
      const mapSpec = GUNNY_MAPS[state.mapId];
      const particles = particlesRef.current;
      const surface = surfaceRef.current;
      const cam = camRef.current;
      const curProps = propsRef.current;

      // Hit-stop freeze frame decay
      let simDt = rawDt;
      if (cam.hitStopSec > 0) {
        cam.hitStopSec = Math.max(0, cam.hitStopSec - rawDt);
        simDt = rawDt * 0.08;
      }

      if (particles) {
        particles.update(simDt, mapSpec, state.wind);
      }

      // Advance replay playback if active
      let followX: number | null = null;
      let followY: number | null = null;
      const activeBalls: Array<{
        x: number;
        y: number;
        vx: number;
        vy: number;
        style: GunnyShotReplay['projectiles'][number]['ballStyle'];
        weaponId: GunnyShotReplay['weaponId'];
      }> = [];

      const pb = playbackRef.current;
      if (pb) {
        pb.elapsedMs += simDt * 1000;
        const { replay } = pb;

        // Trigger Boss events at start of boss turn
        if (!pb.bossEventsTriggered && replay.bossEvents && replay.bossEvents.length > 0) {
          pb.bossEventsTriggered = true;
          for (const ev of replay.bossEvents) {
            if (ev.kind === 'rage_charge') {
              particles?.triggerBossBanner('CẢNH BÁO BOSS!', ev.label, '#dc2626');
              playGunnySfx('boss_warning');
              cam.shake = Math.max(cam.shake, 14);
            } else if (ev.kind === 'rage_interrupt') {
              particles?.triggerBossBanner('NGẮT CHIÊU THÀNH CÔNG!', ev.label, '#10b981');
              playGunnySfx('crit_boom');
              cam.shake = Math.max(cam.shake, 12);
            } else if (ev.kind === 'rage_wipe' || ev.kind === 'shatter' || ev.kind === 'quake') {
              particles?.triggerBossBanner('KỸ NĂNG BOSS!', ev.label, '#ea580c');
              playGunnySfx('explosion_heavy');
              cam.shake = Math.max(cam.shake, 18);
            } else if (ev.kind === 'heal' && ev.x !== undefined && ev.y !== undefined) {
              particles?.spawnHealAura(ev.x, ev.y);
              playGunnySfx('heal_chime');
              particles?.spawnPopup(ev.x, ev.y - 30, `+${Math.abs(ev.damage ?? 280)} HP`, '#34d399');
            } else if (ev.kind === 'bombling_explode' && ev.x !== undefined && ev.y !== undefined) {
              particles?.spawnExplosion(ev.x, ev.y, 44, 'pow', mapSpec.palette.soilMid);
              playGunnySfx('explosion_heavy');
              cam.shake = Math.max(cam.shake, 14);
            } else if (ev.kind === 'sweep') {
              particles?.triggerBossBanner('QUÉT LỬA!', ev.label, '#ea580c');
              playGunnySfx('fire_dragon');
              cam.shake = Math.max(cam.shake, 12);
            } else {
              particles?.triggerBossBanner(replay.shooterName, ev.label, '#ca8a04');
              playGunnySfx('boss_warning');
            }
          }
        }

        const powLeadMs = replay.isPow ? 420 : 0;
        let allImpacted = true;

        for (const proj of replay.projectiles) {
          const localMs = pb.elapsedMs - powLeadMs - proj.delayMs;
          if (localMs < 0) {
            allImpacted = false;
            continue;
          }

          if (!pb.launchedSet.has(proj.index)) {
            pb.launchedSet.add(proj.index);
            if (proj.ballStyle === 'fly') playGunnySfx('fire_fly');
            else if (proj.ballStyle === 'frost') playGunnySfx('fire_frost');
            else playWeaponFireSfx(replay.weaponId);
          }

          const pts = proj.points;
          const maxT = pts.length > 0 ? pts[pts.length - 1].t * 1000 : 0;

          if (localMs < maxT && pts.length >= 2) {
            allImpacted = false;
            const sec = localMs / 1000;
            const stepF = sec / GUNNY_WORLD.DT;
            const i0 = Math.min(pts.length - 2, Math.max(0, Math.floor(stepF)));
            const i1 = i0 + 1;
            const frac = Math.max(0, Math.min(1, stepF - i0));
            const bx = pts[i0].x + (pts[i1].x - pts[i0].x) * frac;
            const by = pts[i0].y + (pts[i1].y - pts[i0].y) * frac;
            const vx = (pts[i1].x - pts[i0].x) / GUNNY_WORLD.DT;
            const vy = (pts[i1].y - pts[i0].y) / GUNNY_WORLD.DT;

            activeBalls.push({
              x: bx,
              y: by,
              vx,
              vy,
              style: proj.ballStyle,
              weaponId: replay.weaponId,
            });
            followX = bx;
            followY = by;

            if (Math.random() < 0.85) {
              particles?.spawnTrail(
                bx,
                by,
                proj.ballStyle,
                GUNNY_WEAPONS[replay.weaponId].trailColor,
              );
            }
          } else if (!pb.impactedSet.has(proj.index)) {
            pb.impactedSet.add(proj.index);
            const imp = proj.impact;

            if (imp.hitType !== 'out_of_bounds') {
              if (imp.dug && imp.craterRadius > 0) {
                surface?.carveCraterVisual(imp.x, imp.y, imp.craterRadius);
              }
              if (proj.ballStyle === 'frost') {
                particles?.spawnExplosion(imp.x, imp.y, 44, 'frost');
                playGunnySfx('ice_shatter');
              } else if (proj.ballStyle === 'fly') {
                particles?.spawnHealAura(imp.x, imp.y);
                playGunnySfx('item_use');
              } else {
                particles?.spawnExplosion(
                  imp.x,
                  imp.y,
                  Math.max(28, imp.craterRadius || 36),
                  proj.ballStyle,
                  mapSpec.palette.soilMid,
                );
                if (replay.weaponId === 'samset' && proj.ballStyle === 'pow') {
                  particles?.spawnLightningStrike(imp.x, imp.y);
                }
                const anyCrit = imp.hits.some((h) => h.isCrit);
                playGunnySfx(
                  anyCrit
                    ? 'crit_boom'
                    : replay.isPow
                      ? 'explosion_heavy'
                      : 'explosion_crater',
                );
                cam.shake = Math.max(
                  cam.shake,
                  replay.isPow ? 18 : anyCrit ? 15 : 9,
                );
                if (anyCrit || replay.isPow) {
                  cam.hitStopSec = 0.055;
                }
              }

              // Spawn crisp floating combat popups
              for (const h of imp.hits) {
                const targetPos = pb.preActorPos.get(h.targetId);
                const px = targetPos?.x ?? h.newX;
                const py = (targetPos?.y ?? h.newY) - 48;
                pb.preActorPos.set(h.targetId, { x: h.newX, y: h.newY });

                if (h.abyssKo) {
                  particles?.spawnPopup(px, py - 10, 'ĐÀO HỐ KO!', '#fde047', {
                    scale: 1.25,
                    subtext: 'RƠI VỰC THẲM!',
                    stroke: '#7f1d1d',
                  });
                  playGunnySfx('abyss_ko');
                  cam.shake = Math.max(cam.shake, 18);
                } else if (h.thawed) {
                  particles?.spawnPopup(px, py, 'PHÁ BĂNG!', '#67e8f9', {
                    scale: 1.1,
                  });
                  playGunnySfx('ice_shatter');
                } else if (h.froze && h.damage === 0) {
                  particles?.spawnPopup(px, py, 'ĐÓNG BĂNG!', '#38bdf8', {
                    scale: 1.12,
                  });
                } else if (h.damage > 0) {
                  particles?.spawnPopup(
                    px,
                    py,
                    `-${h.damage}`,
                    h.weakPointHit
                      ? '#fde047'
                      : h.isCrit
                        ? '#facc15'
                        : '#ffffff',
                    {
                      scale: h.isCrit || h.weakPointHit ? 1.28 : 1.0,
                      subtext: h.weakPointHit
                        ? 'ĐIỂM YẾU!'
                        : h.isCrit
                          ? 'BẠO KÍCH!'
                          : h.burned
                            ? 'THIÊU ĐỐT!'
                            : undefined,
                      stroke: h.isCrit ? '#991b1b' : '#0f172a',
                    },
                  );
                }
              }

              // Update shooter position immediately if Fly landed
              if (proj.ballStyle === 'fly') {
                const shooterNow = state.actors.find(
                  (a) => a.id === replay.shooterId,
                );
                if (shooterNow) {
                  pb.preActorPos.set(shooterNow.id, {
                    x: shooterNow.x,
                    y: shooterNow.y,
                  });
                }
              }
            }
          }
        }

        if (allImpacted) {
          if (pb.finishedAtMs === null) {
            pb.finishedAtMs = pb.elapsedMs;
          }
          const settleDelay =
            replay.projectiles.length === 0 ? 780 : 620;
          if (pb.elapsedMs - pb.finishedAtMs >= settleDelay) {
            playbackRef.current = null;
            // Final sync preserving scorched crater rims (never regrowing grass inside craters)
            surfaceRef.current?.syncCraters(state.craters);
            curProps.onReplayPlayingChange?.(false);
          }
        }
      }

      // Compute target camera framing
      const fitZoom = Math.min(
        viewW / GUNNY_WORLD.WORLD_WIDTH,
        viewH / GUNNY_WORLD.WORLD_HEIGHT,
      );
      const tacticalZoom = Math.max(fitZoom, Math.min(1.05, fitZoom * 1.42));
      let targetZoom = curProps.overviewMode ? fitZoom : tacticalZoom;

      if (particles?.powBanner) {
        targetZoom = Math.min(1.26, tacticalZoom * 1.18);
      }

      const activeActor =
        state.actors.find((a) => a.id === state.activeActorId) ??
        state.actors[0];
      let targetX = curProps.overviewMode
        ? GUNNY_WORLD.WORLD_WIDTH / 2
        : (activeActor?.x ?? 800) + cam.userDragOffsetX;
      let targetY = curProps.overviewMode
        ? GUNNY_WORLD.WORLD_HEIGHT / 2
        : (activeActor?.y ?? 480) - 65 + cam.userDragOffsetY;

      if (followX !== null && followY !== null && !curProps.overviewMode) {
        targetX = followX;
        targetY = followY;
      }

      // Spring smooth lerp
      const camLerp = 1 - Math.exp(-7.5 * rawDt);
      cam.zoom += (targetZoom - cam.zoom) * camLerp;

      // Clamp camera inside world bounds
      const halfVisW = viewW / (2 * cam.zoom);
      const halfVisH = viewH / (2 * cam.zoom);
      if (halfVisW * 2 >= GUNNY_WORLD.WORLD_WIDTH) {
        targetX = GUNNY_WORLD.WORLD_WIDTH / 2;
      } else {
        targetX = Math.max(
          halfVisW,
          Math.min(GUNNY_WORLD.WORLD_WIDTH - halfVisW, targetX),
        );
      }
      if (halfVisH * 2 >= GUNNY_WORLD.WORLD_HEIGHT) {
        targetY = GUNNY_WORLD.WORLD_HEIGHT / 2;
      } else {
        targetY = Math.max(
          halfVisH,
          Math.min(GUNNY_WORLD.WORLD_HEIGHT - halfVisH, targetY),
        );
      }

      cam.x += (targetX - cam.x) * camLerp;
      cam.y += (targetY - cam.y) * camLerp;

      // Screen shake decay
      let shakeX = 0;
      let shakeY = 0;
      if (cam.shake > 0.2) {
        shakeX = (Math.random() - 0.5) * cam.shake * 2;
        shakeY = (Math.random() - 0.5) * cam.shake * 2;
        cam.shake *= Math.exp(-9 * rawDt);
      } else {
        cam.shake = 0;
      }

      // === RENDER SCENE ===
      ctx.clearRect(0, 0, viewW, viewH);
      renderBackdrop(ctx, mapSpec, cam.x, cam.y, viewW, viewH, timeSec);

      ctx.save();
      ctx.translate(viewW / 2 + shakeX, viewH / 2 + shakeY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // Ambient drifting particles
      particles?.renderAmbient(ctx, mapSpec);

      // Mathias Flame Sweep telegraph overlay when Mathias is active or warning
      const mathias = state.actors.find(
        (a) => a.bossId === 'mathias' && a.alive,
      );
      if (mathias && (mathias.bossCycleIndex ?? 0) % 5 === 0) {
        const sweepSide = (mathias.bossCycleIndex ?? 0) % 10 === 0 ? -1 : 1;
        ctx.save();
        ctx.fillStyle = `rgba(239, 68, 68, ${0.07 + Math.sin(timeSec * 5) * 0.04})`;
        ctx.fillRect(
          sweepSide === -1 ? 0 : 640,
          0,
          sweepSide === -1 ? 640 : 960,
          GUNNY_WORLD.WORLD_HEIGHT,
        );
        ctx.restore();
      }

      // Destructible Fore Terrain & Indestructible Bedrock
      if (surface) {
        ctx.drawImage(surface.foreCanvas, 0, 0);
        ctx.drawImage(surface.bedrockCanvas, 0, 0);
      }

      // Abyss mist / volcano magma glow at bottom edge
      renderAbyssMist(ctx, state.mapId, timeSec);

      // Destructible Crystal Walls (Gulu King)
      renderCrystalWalls(ctx, state.crystalWalls, timeSec);

      // Actors (players, bots, bosses, minions)
      const meActor = state.actors.find((a) => a.id === curProps.myActorId);
      const myTeam: 1 | 2 = meActor?.team ?? 1;

      for (const actor of state.actors) {
        const pos = pb?.preActorPos.get(actor.id);
        const renderX = pos ? pos.x : actor.x;
        const renderY = pos ? pos.y : actor.y;
        const isAct = !pb && actor.id === state.activeActorId;
        renderActor(ctx, actor, {
          x: renderX,
          y: renderY,
          isActive: isAct,
          isMine: actor.id === curProps.myActorId,
          myTeam,
          aimAngle:
            isAct && actor.id === curProps.myActorId
              ? curProps.aimAngle
              : actor.angle,
          aimPower: curProps.aimPower,
          isCharging: isAct && curProps.isCharging,
          timeSec,
        });
      }

      // Flying projectiles
      for (const b of activeBalls) {
        renderProjectile(
          ctx,
          b.x,
          b.y,
          b.vx,
          b.vy,
          b.style,
          b.weaponId,
          timeSec,
        );
      }

      // World particles, lightning & floating combat popups
      particles?.renderWorldEffects(ctx);
      ctx.restore();

      // Screen-space dramatic POW / Boss banners
      particles?.renderScreenBanners(ctx, viewW, viewH);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className='gn-canvas-stage'
      aria-label='Gunny II Battle Arena Canvas'
    >
      <canvas ref={canvasRef} className='gn-canvas-el' />
      <div className='gn-canvas-hint'>
        Kéo màn hình để quan sát bản đồ
      </div>
    </div>
  );
}
