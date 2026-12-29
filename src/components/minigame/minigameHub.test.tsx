import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { GUNNY_BOSS_LIST, GUNNY_MAP_LIST } from '@/lib/minigame/gunny/maps';
import type { GunnyRoomSnapshot } from '@/lib/minigame/gunny/types';
import {
  GUNNY_AVATAR_LIST,
  GUNNY_ITEM_LIST,
  GUNNY_WEAPON_LIST,
} from '@/lib/minigame/gunny/weapons';
import {
  buildMiniGameShareUrl,
  MINIGAME_BY_SLUG,
  MINIGAME_CATALOG,
  resolveMiniGameSearch,
} from '@/lib/minigame/registry';

import { GunnyHubView } from '@/components/minigame/gunny/GunnyHubView';
import { GunnyLeaderboardPanel } from '@/components/minigame/gunny/GunnyLeaderboardPanel';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import { MiniGameHub } from '@/components/minigame/MiniGameHub';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';

function flattenKeys(
  obj: Record<string, unknown>,
  prefix = '',
  out: string[] = [],
): string[] {
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenKeys(v as Record<string, unknown>, next, out);
    } else {
      out.push(next);
    }
  }
  return out.sort();
}

const OWNED_NON_TEST_FILES = [
  'src/lib/minigame/registry.ts',
  'src/routes/mini-game.tsx',
  'src/components/minigame/ArcadeHeaderBar.tsx',
  'src/components/minigame/MiniGamePage.tsx',
  'src/components/minigame/MiniGameHub.tsx',
  'src/components/minigame/LeaderboardPanel.tsx',
  'src/components/minigame/RulesEncyclopedia.tsx',
  'src/components/minigame/gunny/GunnyArmorySection.tsx',
  'src/components/minigame/gunny/GunnyHubView.tsx',
  'src/components/minigame/gunny/GunnyLeaderboardPanel.tsx',
  'src/components/minigame/gunny/GunnyRulesSection.tsx',
  'src/components/minigame/gunny/GunnyWaitingLobby.tsx',
] as const;

describe('Multi-Game Arcade Hub Registry, Routing & URL Backward Compatibility', () => {
  it('registers both Monopoly and Gunny II with bespoke banner & trophy assets', () => {
    assert.equal(MINIGAME_CATALOG.length, 2);
    assert.equal(
      MINIGAME_BY_SLUG.monopoly.heroBanner,
      '/minigames/monopoly/hero-banner.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.gunny.heroBanner,
      '/minigames/gunny/hero-banner.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.gunny.trophyIcon,
      '/minigames/gunny/trophy.webp',
    );
    assert.equal(MINIGAME_BY_SLUG.monopoly.liveBadgeVi, '3D / 2.5D');
    assert.equal(MINIGAME_BY_SLUG.gunny.liveBadgeVi, 'Bắn Tọa Độ HD');
  });

  it('resolves search params with strict backward compatibility for Monopoly ?room=CODE', () => {
    assert.deepEqual(resolveMiniGameSearch({}), {
      game: 'monopoly',
      room: undefined,
      tab: undefined,
    });
    assert.deepEqual(resolveMiniGameSearch({ room: 'vn8824' }), {
      game: 'monopoly',
      room: 'VN8824',
      tab: undefined,
    });
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'gunny',
        room: 'gn4821',
        tab: 'leaderboard',
      }),
      {
        game: 'gunny',
        room: 'GN4821',
        tab: 'leaderboard',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({ game: 'unknown', tab: 'invalid' }),
      {
        game: 'monopoly',
        room: undefined,
        tab: undefined,
      },
    );

    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'monopoly', 'vn1234'),
      'https://codeandcafe.com/mini-game?room=VN1234',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'gunny', 'gn9988'),
      'https://codeandcafe.com/mini-game?game=gunny&room=GN9988',
    );
  });
});

describe('Gunny II & Monopoly Hub SSR Rendering Verification', () => {
  it('renders GunnyHubView with all 8 weapons, 4 avatars, 5 arenas, and 3 Boss Raids', () => {
    const html = renderToStaticMarkup(
      React.createElement(GunnyHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedWeapon: 'ronglua',
        selectedAvatar: 'knight',
        onSelectWeapon: () => undefined,
        onSelectAvatar: () => undefined,
        onLaunchSolo: () => undefined,
        onLaunchBoss: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('/minigames/gunny/hero-banner.webp'));
    for (const wpn of GUNNY_WEAPON_LIST) {
      assert.ok(html.includes(wpn.nameVi), `missing weapon ${wpn.nameVi}`);
      assert.ok(
        html.includes(wpn.spriteUrl),
        `missing sprite ${wpn.spriteUrl}`,
      );
    }
    for (const av of GUNNY_AVATAR_LIST) {
      assert.ok(html.includes(av.nameVi), `missing avatar ${av.nameVi}`);
    }
    for (const map of GUNNY_MAP_LIST) {
      assert.ok(html.includes(map.nameVi), `missing map ${map.nameVi}`);
      assert.ok(
        html.includes(map.backdropUrl),
        `missing backdrop ${map.backdropUrl}`,
      );
    }
    for (const boss of GUNNY_BOSS_LIST) {
      assert.ok(html.includes(boss.nameVi), `missing boss ${boss.nameVi}`);
      assert.ok(
        html.includes(boss.spriteUrl),
        `missing boss art ${boss.spriteUrl}`,
      );
    }
    assert.ok(html.includes('Hỏa Long Nộ Hống'));
    assert.ok(html.includes('Phòng Online PvP'));
  });

  it('renders GunnyLeaderboardPanel with filters, sort tabs, trophy art, and non-overlapping rank summary', () => {
    const html = renderToStaticMarkup(
      React.createElement(GunnyLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );

    assert.ok(html.includes('/minigames/gunny/trophy.webp'));
    assert.ok(html.includes('Tất cả'));
    assert.ok(html.includes('Thành viên'));
    assert.ok(html.includes('Khách'));
    assert.ok(html.includes('ELO'));
    assert.ok(html.includes('Diệt Boss'));
    assert.ok(html.includes('Đào Hố KO'));
    assert.ok(html.includes('Thứ hạng Gunny của bạn'));
  });

  it('renders GunnyWaitingLobby with team slots, room code, loadout controls, and host start CTA', () => {
    const mockRoom: GunnyRoomSnapshot = {
      id: 'room-1',
      roomCode: 'GN7788',
      status: 'waiting',
      mode: 'online_pvp',
      mapId: 'bridge',
      maxPlayers: 4,
      botDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      players: [
        {
          id: 'p1',
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostGunner',
          team: 1,
          weaponId: 'lugach',
          avatarId: 'knight',
          isHost: true,
          isBot: false,
          ready: true,
          connected: true,
        },
        {
          id: 'p2',
          playerType: 'guest',
          playerId: 'g2',
          displayName: 'GuestSniper',
          team: 2,
          weaponId: 'samset',
          avatarId: 'cyber',
          isHost: false,
          isBot: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const html = renderToStaticMarkup(
      React.createElement(GunnyWaitingLobby, {
        room: mockRoom,
        myActorId: 'p1',
        starting: false,
        updatingLoadout: false,
        onUpdateLoadout: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('GN7788'));
    assert.ok(html.includes('HostGunner'));
    assert.ok(html.includes('GuestSniper'));
    assert.ok(html.includes('Đội Xanh (Team 1)'));
    assert.ok(html.includes('Đội Đỏ (Team 2)'));
    assert.ok(html.includes('Bắt Đầu Bắn Ngay'));
  });

  it('renders both Monopoly 40-Tile Rules and Gunny II Field Manual (all 16 items & 3 bosses)', () => {
    const monopolyHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'monopoly' }),
    );
    assert.ok(monopolyHtml.includes('15 Điều Luật Chuẩn Xếp Hạng'));
    assert.ok(monopolyHtml.includes('Bản Đồ 40 Ô Danh Thắng Việt Nam'));

    const gunnyHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'gunny' }),
    );
    assert.ok(gunnyHtml.includes('Cẩm Nang Gunny II HD'));
    assert.ok(gunnyHtml.includes('Thứ Tự Lượt CTB Delay'));
    assert.ok(gunnyHtml.includes('Kỹ Thuật Đào Hố'));
    for (const item of GUNNY_ITEM_LIST) {
      assert.ok(gunnyHtml.includes(item.nameVi), `missing item ${item.nameVi}`);
    }
    for (const boss of GUNNY_BOSS_LIST) {
      assert.ok(gunnyHtml.includes(boss.nameVi), `missing boss ${boss.nameVi}`);
    }
  });

  it('keeps Monopoly MiniGameHub rendering cleanly without regressions', () => {
    const html = renderToStaticMarkup(
      React.createElement(MiniGameHub, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        onStartSoloBot: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(html.includes('Ai Là Tỷ Phú?'));
    assert.ok(html.includes('Chơi Ngay với Bot AI'));
    assert.ok(html.includes('Phòng Online (Bạn Bè &amp; Khách)'));
  });
});

describe('i18n Parity & Code Quality Invariants', () => {
  it('enforces 100% key parity across vi/en/ja for minigame.*, hub.*, and gunny.*', () => {
    const vi = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'src/locales/vi.json'),
        'utf8',
      ),
    ) as { minigame: Record<string, unknown> };
    const en = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'src/locales/en.json'),
        'utf8',
      ),
    ) as { minigame: Record<string, unknown> };
    const ja = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'src/locales/ja.json'),
        'utf8',
      ),
    ) as { minigame: Record<string, unknown> };

    const viKeys = flattenKeys(vi.minigame);
    const enKeys = flattenKeys(en.minigame);
    const jaKeys = flattenKeys(ja.minigame);

    assert.deepEqual(
      enKeys,
      viKeys,
      'en.json minigame keys must match vi.json',
    );
    assert.deepEqual(
      jaKeys,
      viKeys,
      'ja.json minigame keys must match vi.json',
    );

    // Verify new multi-game hub & Gunny namespaces exist
    assert.ok(viKeys.some((k) => k.startsWith('hub.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.armory.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.lobby.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.rules.')));

    // Verify existing Monopoly keys remain intact
    for (const legacyKey of [
      'title',
      'subtitle',
      'tabs.lobby',
      'modes.soloTitle',
      'hud.rollDice',
      'modals.titleDeed',
      'leaderboard.title',
    ]) {
      assert.ok(viKeys.includes(legacyKey), `legacy key missing: ${legacyKey}`);
    }
  });

  it('enforces <= 900 lines per owned non-test file, lazy shells, and zero em/en-dashes', () => {
    for (const rel of OWNED_NON_TEST_FILES) {
      const fullPath = path.resolve(process.cwd(), rel);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const lineCount = raw.split(/\r?\n/).length;
      assert.ok(
        lineCount <= 900,
        `${rel} has ${lineCount} lines (must be <= 900)`,
      );
      assert.equal(
        raw.includes('\u2014') || raw.includes('\u2013'),
        false,
        `${rel} must not contain Unicode em-dash or en-dash`,
      );
    }

    for (const loc of ['vi', 'en', 'ja']) {
      const raw = fs.readFileSync(
        path.resolve(process.cwd(), `src/locales/${loc}.json`),
        'utf8',
      );
      assert.equal(
        raw.includes('\u2014') || raw.includes('\u2013'),
        false,
        `src/locales/${loc}.json must not contain Unicode em-dash or en-dash`,
      );
    }

    const pageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/minigame/MiniGamePage.tsx'),
      'utf8',
    );
    assert.ok(
      pageSrc.includes("import('@/components/minigame/gunny/GunnyGameShell')"),
      'MiniGamePage must lazy-load GunnyGameShell',
    );
    assert.ok(
      pageSrc.includes(
        "import('@/components/minigame/monopoly/MonopolyGameShell')",
      ),
      'MiniGamePage must lazy-load MonopolyGameShell',
    );
    assert.ok(
      pageSrc.includes('onExit={handleCloseGunnyShell}'),
      'LazyGunnyGameShell onExit must not duplicate leaveGunnyRoom()',
    );
    assert.ok(
      pageSrc.includes('await ensureGuestReady();'),
      'Deep-link & room join/create flows must bootstrap guest session first',
    );
    assert.ok(
      pageSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'SSE onRoomUpdate must preserve local prev.myActorId over broadcast payload',
    );

    const headerSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/ArcadeHeaderBar.tsx',
      ),
      'utf8',
    );
    assert.ok(
      headerSrc.includes('absolute inset-0 h-full w-full object-cover'),
      'ArcadeGameSwitcher banner must use absolute positioning for zero CLS',
    );
  });
});
