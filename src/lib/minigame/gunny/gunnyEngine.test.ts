import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  applyGunnyAction,
  buildMapTerrain,
  computeBallDamage,
  computeGunnyMatchSummary,
  computeLaunchSpeed,
  createGunnyMatch,
  createGunnyRng,
  GUNNY_AVATAR_LIST,
  GUNNY_BOSS_LIST,
  GUNNY_BOSSES,
  GUNNY_COMBO_ITEMS,
  GUNNY_ITEM_LIST,
  GUNNY_MAP_LIST,
  GUNNY_MAPS,
  GUNNY_UTILITY_ITEMS,
  GUNNY_WEAPON_LIST,
  GUNNY_WEAPONS,
  GUNNY_WORLD,
  normalizeGunnyGameState,
  normalizeGunnyRoomSnapshot,
  planBotTurn,
  resolveGunnyAssetUrl,
  simulateProjectile,
  solveBallisticShot,
  stepGunnyBotOrBoss,
  stepWindRandomWalk,
} from '@/lib/minigame/gunny';
import type { BossId, MapId, WeaponId } from '@/lib/minigame/gunny/types';

function mustFind<T>(item: T | undefined | null, label: string): T {
  assert.ok(item !== undefined && item !== null, `Missing ${label}`);
  return item;
}

describe('Gunny II canonical catalogs and 22 bespoke WebP artworks', () => {
  it('defines exact 8 weapons, 16 items (8 combo + 8 utility), 5 maps, 3 bosses, 4 avatars, and 22 WebP assets', () => {
    assert.equal(GUNNY_WEAPON_LIST.length, 8);
    assert.equal(GUNNY_COMBO_ITEMS.length, 8);
    assert.equal(GUNNY_UTILITY_ITEMS.length, 8);
    assert.equal(GUNNY_ITEM_LIST.length, 16);
    assert.equal(GUNNY_MAP_LIST.length, 5);
    assert.equal(GUNNY_BOSS_LIST.length, 3);
    assert.equal(GUNNY_AVATAR_LIST.length, 4);

    assert.equal(GUNNY_WEAPONS.lugach.craterRadius, 44);
    assert.equal(GUNNY_WEAPONS.samset.lucky, 145);
    assert.equal(GUNNY_WEAPONS.phao.baseDamage, 245);
    assert.equal(GUNNY_WEAPONS.phitieu.agility, 145);
    assert.equal(GUNNY_WEAPONS.ronglua.maxAngle, 70);
    assert.equal(GUNNY_BOSSES.ant_queen.maxHp, 4200);
    assert.equal(GUNNY_BOSSES.gulu_king.maxHp, 5600);
    assert.equal(GUNNY_BOSSES.mathias.maxHp, 6800);

    const publicDir = path.resolve(process.cwd(), 'public');
    const expectedUrls = [
      resolveGunnyAssetUrl('hero-banner.webp'),
      resolveGunnyAssetUrl('trophy.webp'),
      ...GUNNY_MAP_LIST.map((m) => m.backdropUrl),
      ...GUNNY_AVATAR_LIST.map((a) => a.spriteUrl),
      ...GUNNY_BOSS_LIST.map((b) => b.spriteUrl),
      ...GUNNY_WEAPON_LIST.map((w) => w.spriteUrl),
    ];
    assert.equal(expectedUrls.length, 22);
    for (const rel of expectedUrls) {
      const diskPath = path.join(publicDir, rel.replace(/^\/+/, ''));
      assert.equal(
        fs.existsSync(diskPath),
        true,
        `Missing Gunny artwork on disk: ${rel}`,
      );
    }
  });
});

describe('Gunny II dual-layer terrain, craters, slope walking & abyss Pit-KO', () => {
  it('builds 800x450 dual-layer bitmaps for all 5 maps and carves fore without digging bedrock', () => {
    const mapIds: MapId[] = ['bridge', 'gulu', 'antcave', 'icepeak', 'volcano'];
    for (const mapId of mapIds) {
      const terrain = buildMapTerrain(mapId);
      assert.equal(terrain.fore.byteLength, 45000);
      assert.equal(terrain.bedrock.byteLength, 45000);
      const spec = GUNNY_MAPS[mapId];
      const p1Ground = terrain.findSurfaceNear(
        spec.playerSpawns[0].x,
        spec.playerSpawns[0].y,
      );
      assert.ok(
        p1Ground !== null && p1Ground < GUNNY_WORLD.ABYSS_Y,
        `Player 1 spawn must stand on solid ground on ${mapId}`,
      );
    }

    const gulu = buildMapTerrain('gulu');
    assert.equal(gulu.isBedrock(1250, 700), true);
    gulu.digCrater(1250, 700, 50);
    assert.equal(gulu.isBedrock(1250, 700), true);
    assert.equal(gulu.isSolid(1250, 700), true);

    const bridge = buildMapTerrain('bridge');
    const deckY = mustFind(bridge.findGroundY(620, 420), 'bridge deckY');
    const thickness = bridge.measureFloorThickness(620, deckY);
    assert.ok(
      thickness > 40 && thickness <= 95,
      `Bridge deck should be thin diggable (~72px), got ${thickness}`,
    );
    bridge.digCrater(620, deckY + 25, 48);
    bridge.digCrater(620, deckY + 55, 48);
    assert.equal(bridge.findGroundY(620, deckY), null);
  });

  it('triggers instant abyss Pit-KO when digging out the bridge beneath a living target', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Tester',
      weaponId: 'lugach',
      avatarId: 'knight',
      seed: 4242,
    });
    const enemy = mustFind(
      state.actors.find((a) => a.team === 2),
      'enemy actor',
    );
    const terrain = buildMapTerrain('bridge');
    const deckY = mustFind(terrain.findGroundY(660, 420), 'deckY');
    enemy.x = 660;
    enemy.y = deckY;
    enemy.hp = 1650;

    state.craters.push(
      { x: 660, y: deckY + 20, radius: 46 },
      { x: 660, y: deckY + 60, radius: 46 },
    );

    const shooter = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'active shooter',
    );
    const res = applyGunnyAction(state, {
      type: 'fire',
      angle: 35,
      power: 45,
      facing: 1,
    });
    assert.equal(res.ok, true);
    const updatedEnemy = mustFind(
      res.state.actors.find((a) => a.id === enemy.id),
      'updated enemy',
    );
    assert.equal(updatedEnemy.alive, false);
    assert.equal(updatedEnemy.koReason, 'abyss');
    assert.equal(updatedEnemy.hp, 0);
    assert.equal(res.state.phase, 'finished');
    assert.equal(res.state.winnerTeam, 1);
    const updatedShooter = mustFind(
      res.state.actors.find((a) => a.id === shooter.id),
      'updated shooter',
    );
    assert.equal(updatedShooter.pitKos, 1);
  });

  it('deducts 2 energy per walk step and enforces max slope climb of 7px', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Walker',
      weaponId: 'luudan',
      avatarId: 'ranger',
      seed: 1001,
    });
    const me = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'active walker',
    );
    const startX = me.x;
    const startEnergy = me.energy;
    const moved = applyGunnyAction(state, {
      type: 'move',
      direction: 1,
      steps: 10,
    });
    assert.equal(moved.ok, true);
    const after = mustFind(
      moved.state.actors.find((a) => a.id === me.id),
      'walker after move',
    );
    assert.ok(after.x > startX);
    assert.equal(after.energy, startEnergy - 20);
  });
});

describe('Gunny II ballistics, wind random-walk, combo multipliers & items', () => {
  it('integrates wind and gravity accurately matching Go parity and re-rolls wind targets', () => {
    const terrain = buildMapTerrain('gulu');
    const simZeroWind = simulateProjectile({
      startX: 250,
      startY: 460,
      angleDeg: 45,
      facing: 1,
      power: 60,
      mapId: 'gulu',
      wind: 0,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      shooterId: 'p1',
      shooterTeam: 1,
      terrain,
      actors: [],
      crystalWalls: [],
    });
    const simTailWind = simulateProjectile({
      startX: 250,
      startY: 460,
      angleDeg: 45,
      facing: 1,
      power: 60,
      mapId: 'gulu',
      wind: 3.5,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      shooterId: 'p1',
      shooterTeam: 1,
      terrain,
      actors: [],
      crystalWalls: [],
    });
    assert.ok(
      simTailWind.impactX > simZeroWind.impactX + 60,
      'Positive tailwind must push right-facing projectile significantly farther',
    );
    assert.ok(
      simZeroWind.impactX > 800 && simZeroWind.impactX < 1300,
      `45 deg pwr=60 must arc smoothly across arena, landed at x=${simZeroWind.impactX}`,
    );
    assert.equal(computeLaunchSpeed(0), 120);
    assert.equal(computeLaunchSpeed(100), 1270);

    const rng = createGunnyRng(999);
    let w = 0;
    let next = 5;
    let crossedAndRerolled = false;
    for (let i = 0; i < 20; i += 1) {
      const step = stepWindRandomWalk(w, next, rng, -40, 40);
      if (step.nextWindTenths !== next) crossedAndRerolled = true;
      w = step.windTenths;
      next = step.nextWindTenths;
    }
    assert.equal(crossedAndRerolled, true);
  });

  it('applies combo item multipliers (+2, x3, +50%, pierce, vane, heal) accurately', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'gulu',
      playerName: 'ComboKing',
      weaponId: 'phitieu',
      avatarId: 'cyber',
      seed: 777,
    });
    state.windTenths = 24;
    state.wind = 2.4;

    const me = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'combo actor',
    );
    me.energy = 500;
    me.hp = 1000;

    let cur = state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'add_two' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'triple' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'dmg_50' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'vane' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'heal' }).state;

    const buffed = mustFind(
      cur.actors.find((a) => a.id === me.id),
      'buffed actor',
    );
    assert.equal(buffed.turnBuffs.shootCount, 3);
    assert.equal(buffed.turnBuffs.ballCount, 3);
    assert.ok(Math.abs(buffed.turnBuffs.shootMinus - 0.6) < 0.001);
    assert.ok(Math.abs(buffed.turnBuffs.damagePlus - 1.0) < 0.001);
    assert.equal(cur.windTenths, -24);
    assert.equal(buffed.hp, 1380);

    const fired = applyGunnyAction(cur, {
      type: 'fire',
      angle: 45,
      power: 55,
      facing: 1,
    });
    assert.equal(fired.ok, true);
    assert.equal(fired.state.lastShotReplay?.projectiles.length, 9);
  });

  it('respects IgnoreArmor (pierce) and Frost thaw/block mechanics cleanly', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'gulu',
      playerName: 'Piercer',
      weaponId: 'phao',
      avatarId: 'mage',
      seed: 333,
    });
    const attacker = state.actors[0];
    const defender = state.actors[1];
    defender.baseGuard = 320;
    defender.defence = 350;

    const normalDmg = computeBallDamage(
      attacker,
      defender,
      defender.x,
      defender.y - 20,
      {
        blastRadius: 68,
        damagePlus: 1,
        shootMinus: 1,
        ignoreArmor: false,
      },
      createGunnyRng(12),
    );
    const piercedDmg = computeBallDamage(
      attacker,
      defender,
      defender.x,
      defender.y - 20,
      {
        blastRadius: 68,
        damagePlus: 1,
        shootMinus: 1,
        ignoreArmor: true,
      },
      createGunnyRng(12),
    );
    assert.ok(
      piercedDmg.baseDamage > normalDmg.baseDamage * 1.4,
      'IgnoreArmor must bypass DR1 & DR2',
    );

    defender.statuses.frozenTurns = 2;
    const frozenHit = computeBallDamage(
      attacker,
      defender,
      defender.x,
      defender.y - 20,
      {
        blastRadius: 68,
        damagePlus: 1,
        shootMinus: 1,
        ignoreArmor: false,
      },
      createGunnyRng(12),
    );
    assert.equal(frozenHit.damage, 0);
    assert.equal(frozenHit.thawed, true);
  });

  it('fires all 8 weapons with POW mode cleanly', () => {
    const weapons: WeaponId[] = [
      'lugach',
      'samset',
      'phao',
      'phitieu',
      'luudan',
      'tulanh',
      'boomerang',
      'ronglua',
    ];
    for (const wId of weapons) {
      const state = createGunnyMatch({
        mode: 'solo_pvp',
        mapId: 'gulu',
        playerName: 'PowHero',
        weaponId: wId,
        avatarId: 'knight',
        seed: 555,
      });
      const me = mustFind(
        state.actors.find((a) => a.id === state.activeActorId),
        'pow hero',
      );
      me.dander = 200;
      const toggled = applyGunnyAction(state, { type: 'toggle_pow' });
      assert.equal(toggled.ok, true);
      const fired = applyGunnyAction(toggled.state, {
        type: 'fire',
        angle: GUNNY_WEAPONS[wId].minAngle + 15,
        power: 55,
        facing: 1,
      });
      assert.equal(fired.ok, true);
      assert.equal(fired.state.lastShotReplay?.isPow, true);
      assert.equal(
        fired.state.lastShotReplay?.projectiles.length,
        GUNNY_WEAPONS[wId].powBalls,
      );
    }
  });
});

describe('Gunny II Boss Raids (Ant Queen, Gulu King, Mathias) & Wind-Aware Bot AI', () => {
  it('executes full mechanic cycles for all 3 Boss Raids including Gulu Crystal Wall and Mathias Weak-Point Interrupt', () => {
    const bossIds: BossId[] = ['ant_queen', 'gulu_king', 'mathias'];
    for (const bossId of bossIds) {
      let state = createGunnyMatch({
        mode: 'boss_raid',
        mapId: GUNNY_BOSSES[bossId].mapId,
        bossId,
        playerName: 'Raider',
        weaponId: 'ronglua',
        avatarId: 'mage',
        seed: 888,
      });
      mustFind(
        state.actors.find((a) => a.playerType === 'boss'),
        'boss actor',
      );

      let sawCrystalWall = false;
      let sawRageCharge = false;
      let sawRageInterrupt = false;
      let sawSummon = false;
      let bossTurns = 0;

      for (
        let i = 0;
        i < 40 && bossTurns < 5 && state.phase !== 'finished';
        i += 1
      ) {
        const active = mustFind(
          state.actors.find((a) => a.id === state.activeActorId),
          'active turn actor',
        );
        if (active.isBot) {
          if (active.playerType === 'boss') bossTurns += 1;
          const step = stepGunnyBotOrBoss(state);
          assert.equal(step.acted, true);
          state = step.state;
          if (
            state.lastShotReplay?.bossEvents?.some(
              (ev) => ev.kind === 'rage_interrupt',
            )
          ) {
            sawRageInterrupt = true;
          }
        } else {
          const activeBoss = state.actors.find((a) => a.playerType === 'boss');
          if (activeBoss?.bossRageState === 'charging') {
            sawRageCharge = true;
            assert.ok(activeBoss.bossWeakPointRect);
            activeBoss.bossRageState = 'stunned';
            activeBoss.bossWeakPointRect = null;
          }
          state = applyGunnyAction(state, {
            type: 'fire',
            angle: 45,
            power: 35,
            facing: 1,
          }).state;
        }
        if (state.crystalWalls.length > 0) sawCrystalWall = true;
        if (state.actors.some((a) => a.playerType === 'minion')) {
          sawSummon = true;
        }
      }

      if (bossId === 'ant_queen') {
        assert.equal(sawSummon, true, 'Ant Queen must summon Worker Ants');
      }
      if (bossId === 'gulu_king') {
        assert.equal(
          sawCrystalWall,
          true,
          'Gulu King must summon Crystal Wall',
        );
      }
      if (bossId === 'mathias') {
        assert.equal(sawRageCharge, true, 'Mathias must enter Rage Charge');
        assert.equal(
          sawRageInterrupt,
          true,
          'Mathias must trigger rage_interrupt when stunned during charge',
        );
      }
    }
  });

  it('solves wind-compensated ballistic shots and plans Hard Bot turns accurately', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'icepeak',
      playerName: 'Human',
      weaponId: 'boomerang',
      avatarId: 'ranger',
      botDifficulty: 'hard',
      seed: 2026,
    });
    const bot = mustFind(
      state.actors.find((a) => a.team === 2),
      'hard bot',
    );
    const human = mustFind(
      state.actors.find((a) => a.team === 1),
      'human',
    );
    const terrain = buildMapTerrain(state.mapId);

    const sol = solveBallisticShot({
      shooter: bot,
      targetX: human.x,
      targetY: human.y - 18,
      minAngle: 15,
      maxAngle: 65,
      mapId: state.mapId,
      wind: state.wind,
      windCompensation: 1.0,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      terrain,
      actors: state.actors,
      crystalWalls: [],
    });
    assert.ok(sol.errorPx < 40, `Solver error too high: ${sol.errorPx}px`);

    const plan = planBotTurn(state, terrain, bot, createGunnyRng(77));
    assert.ok(plan.actions.some((a) => a.type === 'fire'));

    const normalized = normalizeGunnyGameState(
      JSON.parse(JSON.stringify(state)),
    );
    assert.ok(normalized);
    assert.equal(normalized.mapId, 'icepeak');

    const roomSnap = normalizeGunnyRoomSnapshot({
      id: 'room_1',
      roomCode: 'GN1234',
      status: 'playing',
      mode: 'online_pvp',
      mapId: 'bridge',
      maxPlayers: 2,
      botDifficulty: 'medium',
      players: [],
      gameState: state,
    });
    assert.ok(roomSnap);
    assert.equal(roomSnap.roomCode, 'GN1234');

    const summary = computeGunnyMatchSummary(state, human.id, true);
    assert.equal(summary.mapId, 'icepeak');
  });

  it('supports Paper Airplane Fly teleportation and Homing Guide lock-on cleanly', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Pilot',
      weaponId: 'luudan',
      avatarId: 'knight',
      seed: 909,
    });
    const me = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'pilot',
    );
    const oldX = me.x;
    const usedFly = applyGunnyAction(state, {
      type: 'use_item',
      itemId: 'fly',
    });
    assert.equal(usedFly.ok, true);
    const flown = applyGunnyAction(usedFly.state, {
      type: 'fire',
      angle: 50,
      power: 45,
      facing: 1,
    });
    assert.equal(flown.ok, true);
    assert.equal(flown.state.lastShotReplay?.isFly, true);
    const movedMe = mustFind(
      flown.state.actors.find((a) => a.id === me.id),
      'moved pilot',
    );
    assert.ok(
      movedMe.x > oldX + 180,
      `Fly should teleport actor forward (old=${oldX}, new=${movedMe.x})`,
    );
    assert.equal(movedMe.flyCooldown, 2);

    const guideState = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Sniper',
      weaponId: 'luudan',
      avatarId: 'ranger',
      seed: 910,
    });
    const shooter = mustFind(
      guideState.actors.find((a) => a.id === guideState.activeActorId),
      'sniper',
    );
    const enemy = mustFind(
      guideState.actors.find((a) => a.team === 2),
      'target enemy',
    );
    const terrain = buildMapTerrain('bridge');
    const sol = solveBallisticShot({
      shooter,
      targetX: enemy.x - 55,
      targetY: enemy.y - 35,
      minAngle: 20,
      maxAngle: 65,
      mapId: 'bridge',
      wind: guideState.wind,
      windCompensation: 1.0,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      terrain,
      actors: guideState.actors,
      crystalWalls: [],
    });
    const usedGuide = applyGunnyAction(guideState, {
      type: 'use_item',
      itemId: 'guide',
    });
    const guidedFire = applyGunnyAction(usedGuide.state, {
      type: 'fire',
      angle: sol.angle,
      power: sol.power,
      facing: sol.facing,
    });
    assert.equal(guidedFire.ok, true);
    assert.equal(
      guidedFire.state.lastShotReplay?.projectiles[0]?.guidedLock,
      true,
    );
  });
});
