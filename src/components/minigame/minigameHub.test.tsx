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
  type KittensRoomSnapshot,
  KITTENS_AVATAR_LIST,
  KITTENS_MODE_LIST,
  KITTENS_POSTER_URL,
  KITTENS_TABLE_THEME_LIST,
} from '@/lib/minigame/kittens';
import {
  buildMiniGameShareUrl,
  MINIGAME_BY_SLUG,
  MINIGAME_CATALOG,
  resolveMiniGameSearch,
} from '@/lib/minigame/registry';
import {
  getDefaultUnoRules,
  UNO_AVATAR_LIST,
  UNO_MODE_LIST,
  UNO_POSTER_URL,
  UNO_TABLE_THEME_LIST,
} from '@/lib/minigame/uno/decks';
import type { UnoRoomSnapshot } from '@/lib/minigame/uno/types';

import { GunnyHubView } from '@/components/minigame/gunny/GunnyHubView';
import { GunnyLeaderboardPanel } from '@/components/minigame/gunny/GunnyLeaderboardPanel';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import { KittensHubView } from '@/components/minigame/kittens/KittensHubView';
import { KittensLeaderboardPanel } from '@/components/minigame/kittens/KittensLeaderboardPanel';
import { KittensWaitingLobby } from '@/components/minigame/kittens/KittensWaitingLobby';
import { MiniGameHub } from '@/components/minigame/MiniGameHub';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';
import { UnoHubView } from '@/components/minigame/uno/UnoHubView';
import { UnoLeaderboardPanel } from '@/components/minigame/uno/UnoLeaderboardPanel';
import { UnoWaitingLobby } from '@/components/minigame/uno/UnoWaitingLobby';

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
  'src/components/minigame/gunny/useGunnySession.ts',
  'src/components/minigame/kittens/useKittensSession.ts',
  'src/components/minigame/kittens/KittensHubCustomizeSection.tsx',
  'src/components/minigame/kittens/KittensHubView.tsx',
  'src/components/minigame/kittens/KittensWaitingLobby.tsx',
  'src/components/minigame/kittens/KittensLeaderboardPanel.tsx',
  'src/components/minigame/kittens/KittensRulesSection.tsx',
  'src/components/minigame/kittens/KittensCardFace.tsx',
  'src/components/minigame/kittens/KittensOpponentSeat.tsx',
  'src/components/minigame/kittens/KittensArenaOverlays.tsx',
  'src/components/minigame/kittens/KittensTableStage.tsx',
  'src/components/minigame/kittens/KittensEndModals.tsx',
  'src/components/minigame/kittens/KittensModals.tsx',
  'src/components/minigame/kittens/useKittensArenaEffects.ts',
  'src/components/minigame/kittens/KittensGameShell.tsx',
  'src/components/minigame/kittens/kittens-table.css',
  'src/components/minigame/kittens/kittens-cards.css',
  'src/components/minigame/kittens/kittens-modals.css',
  'src/styles/minigame-kittens.css',
  'src/components/minigame/uno/useUnoSession.ts',
  'src/components/minigame/uno/UnoHubCustomizeSection.tsx',
  'src/components/minigame/uno/UnoHubView.tsx',
  'src/components/minigame/uno/UnoWaitingLobby.tsx',
  'src/components/minigame/uno/UnoLeaderboardPanel.tsx',
  'src/components/minigame/uno/UnoRulesSection.tsx',
  'src/components/minigame/uno/UnoCardFace.tsx',
  'src/components/minigame/uno/UnoOpponentSeat.tsx',
  'src/components/minigame/uno/UnoTableStage.tsx',
  'src/components/minigame/uno/UnoModals.tsx',
  'src/components/minigame/uno/UnoGameShell.tsx',
  'src/components/minigame/uno/uno-table.css',
  'src/components/minigame/uno/uno-cards.css',
  'src/components/minigame/uno/uno-modals.css',
  'src/styles/minigame-uno.css',
] as const;

describe('Multi-Game Arcade Hub Registry, Routing & URL Backward Compatibility', () => {
  it('registers Monopoly, Gunny II, UNO Studio-HD, and Exploding Kittens HD with bespoke banner & trophy assets', () => {
    assert.equal(MINIGAME_CATALOG.length, 4);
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
    assert.equal(
      MINIGAME_BY_SLUG.uno.heroBanner,
      '/minigames/uno/poster_uno_studio_hd.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.uno.trophyIcon,
      '/minigames/uno/emblem_uno_crown_callout.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.kittens.heroBanner,
      '/minigames/kittens/poster_kittens_studio_hd.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.kittens.trophyIcon,
      '/minigames/kittens/art_exploding_kitten.webp',
    );
    assert.equal(MINIGAME_BY_SLUG.monopoly.liveBadgeVi, '3D / 2.5D');
    assert.equal(MINIGAME_BY_SLUG.gunny.liveBadgeVi, 'Bắn Tọa Độ HD');
    assert.equal(MINIGAME_BY_SLUG.uno.liveBadgeVi, 'Studio-HD');
    assert.equal(MINIGAME_BY_SLUG.kittens.liveBadgeVi, 'Mèo Nổ HD');
  });

  it('resolves search params with strict backward compatibility for Monopoly, Gunny, UNO, and Kittens', () => {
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
      resolveMiniGameSearch({
        game: 'uno',
        room: 'un7788',
        tab: 'rules',
      }),
      {
        game: 'uno',
        room: 'UN7788',
        tab: 'rules',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'kittens',
        room: 'ek4821',
        tab: 'rules',
      }),
      {
        game: 'kittens',
        room: 'EK4821',
        tab: 'rules',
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
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'uno', 'un5522'),
      'https://codeandcafe.com/mini-game?game=uno&room=UN5522',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'kittens', 'ek5522'),
      'https://codeandcafe.com/mini-game?game=kittens&room=EK5522',
    );
  });
});

describe('Gunny II, UNO Studio-HD & Monopoly Hub SSR Rendering Verification', () => {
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

  it('renders UnoHubView with all 3 modes, 6 chibi avatars, 4 luxury felts, and Studio-HD poster', () => {
    const html = renderToStaticMarkup(
      React.createElement(UnoHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedAvatar: 'fox',
        selectedTheme: 'emerald',
        onSelectAvatar: () => undefined,
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );

    assert.ok(html.includes(UNO_POSTER_URL));
    for (const mode of UNO_MODE_LIST) {
      assert.ok(html.includes(mode.nameVi), `missing UNO mode ${mode.nameVi}`);
    }
    for (const av of UNO_AVATAR_LIST) {
      assert.ok(html.includes(av.nameVi), `missing UNO avatar ${av.nameVi}`);
      assert.ok(
        html.includes(av.imageUrl),
        `missing UNO avatar img ${av.imageUrl}`,
      );
    }
    for (const theme of UNO_TABLE_THEME_LIST) {
      assert.ok(
        html.includes(theme.nameVi),
        `missing UNO felt ${theme.nameVi}`,
      );
      assert.ok(
        html.includes(theme.feltUrl),
        `missing UNO felt img ${theme.feltUrl}`,
      );
    }
    assert.ok(html.includes('Đấu Ngay với Bot AI'));
    assert.ok(html.includes('Phòng Online Bạn Bè &amp; Khách'));
  });

  it('renders KittensHubView with all 3 modes, 6 chibi cat avatars, 3 luxury felts, and Studio-HD poster', () => {
    const html = renderToStaticMarkup(
      React.createElement(KittensHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedAvatar: 'bomber',
        selectedTheme: 'cat_cafe',
        onSelectAvatar: () => undefined,
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );

    assert.ok(html.includes(KITTENS_POSTER_URL));
    for (const mode of KITTENS_MODE_LIST) {
      assert.ok(
        html.includes(mode.nameVi),
        `missing Kittens mode ${mode.nameVi}`,
      );
    }
    for (const av of KITTENS_AVATAR_LIST) {
      assert.ok(
        html.includes(av.nameVi),
        `missing Kittens avatar ${av.nameVi}`,
      );
      assert.ok(
        html.includes(av.imageUrl),
        `missing Kittens avatar img ${av.imageUrl}`,
      );
    }
    for (const theme of KITTENS_TABLE_THEME_LIST) {
      assert.ok(
        html.includes(theme.nameVi),
        `missing Kittens felt ${theme.nameVi}`,
      );
      assert.ok(
        html.includes(theme.feltUrl),
        `missing Kittens felt img ${theme.feltUrl}`,
      );
    }
    assert.ok(html.includes('Đấu Nhanh Solo vs Bot AI'));
    assert.ok(html.includes('Phòng Đấu Online (2-5 Người)'));
  });

  it('renders KittensWaitingLobby with room code, seats, AI-fill indicator, and host start CTA', () => {
    const mockKittensRoom: KittensRoomSnapshot = {
      id: 'kittens-room-1',
      roomCode: 'EK4821',
      status: 'waiting',
      mode: 'chaos',
      tableTheme: 'bomb_bunker',
      maxPlayers: 5,
      aiDifficulty: 'hard',
      turnTimeoutSec: 20,
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      version: 1,
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostCatBomber',
          avatarId: 'bomber',
          isHost: true,
          isAi: false,
          ready: true,
          connected: true,
        },
        {
          id: 'p2',
          seatIndex: 1,
          playerType: 'guest',
          playerId: 'g2',
          displayName: 'GuestNinjaCat',
          avatarId: 'ninja',
          isHost: false,
          isAi: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const html = renderToStaticMarkup(
      React.createElement(KittensWaitingLobby, {
        room: mockKittensRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('EK4821'));
    assert.ok(html.includes('HostCatBomber'));
    assert.ok(html.includes('GuestNinjaCat'));
    assert.ok(html.includes('Bắt Đầu Trận Đấu'));
    assert.ok(html.includes('/minigames/kittens/table_bomb_bunker.webp'));
  });

  it('renders KittensLeaderboardPanel with mode filters, bomb emblem, rank card, and match history', () => {
    const html = renderToStaticMarkup(
      React.createElement(KittensLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );

    assert.ok(html.includes('/minigames/kittens/art_exploding_kitten.webp'));
    assert.ok(html.includes('Mọi chế độ'));
    assert.ok(html.includes('Classic'));
    assert.ok(html.includes('Imploding'));
    assert.ok(html.includes('Chaos Pro'));
    assert.ok(html.includes('Thứ hạng Mèo Nổ của bạn'));
    assert.ok(html.includes('Lịch Sử Trận Đấu Gần Đây'));
  });

  it('renders UnoWaitingLobby with room code, seats, AI-fill indicator, and host start CTA', () => {
    const mockUnoRoom: UnoRoomSnapshot = {
      id: 'uno-room-1',
      roomCode: 'UN7788',
      status: 'waiting',
      mode: 'party',
      rules: getDefaultUnoRules('party'),
      tableTheme: 'arcade',
      maxPlayers: 4,
      aiDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      version: 1,
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostCardMaster',
          avatarId: 'fox',
          isHost: true,
          isAi: false,
          ready: true,
          connected: true,
        },
        {
          id: 'p2',
          seatIndex: 1,
          playerType: 'guest',
          playerId: 'g2',
          displayName: 'GuestShiba',
          avatarId: 'shiba',
          isHost: false,
          isAi: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const html = renderToStaticMarkup(
      React.createElement(UnoWaitingLobby, {
        room: mockUnoRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('UN7788'));
    assert.ok(html.includes('HostCardMaster'));
    assert.ok(html.includes('GuestShiba'));
    assert.ok(html.includes('Chia Bài Bắt Đầu'));
    assert.ok(html.includes('/minigames/uno/felt_party_arcade.webp'));
  });

  it('renders UnoLeaderboardPanel with mode filters, crown emblem, rank card, and match history', () => {
    const html = renderToStaticMarkup(
      React.createElement(UnoLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );

    assert.ok(html.includes('/minigames/uno/emblem_uno_crown_callout.webp'));
    assert.ok(html.includes('Mọi chế độ'));
    assert.ok(html.includes('Classic'));
    assert.ok(html.includes('Party'));
    assert.ok(html.includes('No Mercy'));
    assert.ok(html.includes('Thứ hạng UNO của bạn'));
    assert.ok(html.includes('Lịch Sử Trận Đấu Gần Đây'));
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

  it('renders Monopoly 40-Tile Rules, Gunny II Field Manual, and UNO Studio-HD Rules Encyclopedia', () => {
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

    const unoHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'uno' }),
    );
    assert.ok(unoHtml.includes('Cẩm Nang UNO Studio-HD'));
    assert.ok(unoHtml.includes('1. Classic Chuẩn Mattel (108 Lá)'));
    assert.ok(unoHtml.includes('2. Party Luật Nhà (7 Công Tắc Tùy Biến)'));
    assert.ok(unoHtml.includes('3. No Mercy Hỗn Chiến'));
    assert.ok(unoHtml.includes('4. Luật Thách Thức Wild +4 (+4 vs +6)'));
    assert.ok(unoHtml.includes('7. Hệ Thống Xếp Hạng ELO Đa Người Chơi'));

    const kittensHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'kittens' }),
    );
    assert.ok(kittensHtml.includes('Cẩm Nang Mèo Nổ Đại Chiến HD'));
    assert.ok(kittensHtml.includes('Bách Khoa Toàn Thư 25 Lá Bài Mèo Nổ'));
    assert.ok(kittensHtml.includes('Chuỗi Chặn NOPE'));
    assert.ok(kittensHtml.includes('Ba Combo Đặc Biệt'));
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
  it('enforces 100% key parity across vi/en/ja for minigame.*, hub.*, gunny.*, and uno.*', () => {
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

    assert.ok(viKeys.some((k) => k.startsWith('hub.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.armory.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.lobby.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.rules.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.rulesToggles.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.hud.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.modals.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.rules.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.cards.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.hud.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.modals.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.rules.')));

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
      pageSrc.includes("import('@/components/minigame/uno/UnoGameShell')"),
      'MiniGamePage must lazy-load UnoGameShell',
    );
    assert.ok(
      pageSrc.includes(
        "import('@/components/minigame/kittens/KittensGameShell')",
      ),
      'MiniGamePage must lazy-load KittensGameShell',
    );
    assert.ok(
      pageSrc.includes('onExit={gunny.handleCloseGunnyShell}'),
      'LazyGunnyGameShell onExit must not duplicate leaveGunnyRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={uno.handleCloseUnoShell}'),
      'LazyUnoGameShell onExit must not duplicate leaveUnoRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={kittens.handleCloseKittensShell}'),
      'LazyKittensGameShell onExit must not duplicate leaveKittensRoom()',
    );
    assert.ok(
      pageSrc.includes('await ensureGuestReady();'),
      'Deep-link & room join/create flows must bootstrap guest session first',
    );

    assert.ok(
      pageSrc.includes('urlInitializedRef.current'),
      'MiniGamePage URL initialization effect must run once without snapping back sub-tabs',
    );

    const gunnyHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/gunny/useGunnySession.ts',
      ),
      'utf8',
    );
    assert.ok(
      gunnyHookSrc.includes('await ensureGuestReady();'),
      'useGunnySession must bootstrap guest session before join/create',
    );
    assert.ok(
      gunnyHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useGunnySession SSE handler must preserve local prev.myActorId',
    );

    const kittensHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/kittens/useKittensSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      kittensHookSrc.includes('await ensureGuestReady();'),
      'useKittensSession must bootstrap guest session before join/create',
    );
    assert.ok(
      kittensHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useKittensSession SSE handler must preserve local prev.myActorId',
    );

    const unoShellSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/uno/UnoGameShell.tsx',
      ),
      'utf8',
    );
    assert.ok(
      unoShellSrc.includes('matchState.currentPlayerId === myActorId'),
      'UnoGameShell must fall back to currentPlayerId when backend omits pendingWild on awaiting_color',
    );

    const unoHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/uno/useUnoSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      unoHookSrc.includes('await ensureGuestReady();'),
      'useUnoSession must bootstrap guest session before join/create',
    );
    assert.ok(
      unoHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useUnoSession SSE handler must preserve local prev.myActorId',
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
