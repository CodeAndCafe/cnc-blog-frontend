'use client';

import { Check, X } from 'lucide-react';
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  createGunnyRoom,
  joinGunnyRoom,
  leaveGunnyRoom,
  openGunnyRoomStream,
  startGunnyRoom,
  updateGunnyLoadout,
} from '@/lib/minigame/gunny/api';
import type {
  AvatarId,
  BossId,
  GunnyRoomSnapshot,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import {
  claimGuestSession,
  createMonopolyRoom,
  initOrFetchGuestSession,
  joinMonopolyRoom,
  startMonopolyRoom,
  updateGuestProfile,
} from '@/lib/minigame/monopoly/api';
import {
  DEFAULT_GAME_RULES,
  TOKEN_SPECS,
} from '@/lib/minigame/monopoly/boardData';
import { getStoredGuestToken } from '@/lib/minigame/monopoly/guestSession';
import type {
  GuestProfile,
  MonopolyGameState,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import {
  type MiniGameSlug,
  resolveMiniGameSearch,
} from '@/lib/minigame/registry';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import {
  type GunnyLocalLaunchState,
  ArcadeGameSwitcher,
  CAMERA_MODE_STORAGE_KEY,
  GunnyArenaSkeleton,
  isValidCameraMode,
  MONOPOLY_BOT_NAMES,
  MonopolyArenaSkeleton,
  MonopolyCameraRibbon,
  resolveGunnyTeamSize,
  SharedIdentityBar,
  syncMiniGameUrlSearch,
} from '@/components/minigame/ArcadeHeaderBar';
import {
  type GunnyBossLaunchConfig,
  type GunnyOnlineCreateConfig,
  type GunnySoloLaunchConfig,
  GunnyHubView,
} from '@/components/minigame/gunny/GunnyHubView';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import {
  type HubTab,
  type OnlineRoomCreateConfig,
  type SoloBotLaunchConfig,
  MiniGameHub,
} from '@/components/minigame/MiniGameHub';
import type { MonopolyCameraMode } from '@/components/minigame/monopoly/MonopolyGameShell';

const LazyMonopolyGameShell = lazy(
  () => import('@/components/minigame/monopoly/MonopolyGameShell'),
);

const LazyGunnyGameShell = lazy(
  () => import('@/components/minigame/gunny/GunnyGameShell'),
);

export interface MiniGamePageProps {
  initialGame?: MiniGameSlug;
  initialTab?: HubTab;
  initialRoom?: string;
}

export function MiniGamePage({
  initialGame,
  initialTab,
  initialRoom,
}: MiniGamePageProps) {
  const viewer = useAuthViewer();

  const [activeGame, setActiveGame] = useState<MiniGameSlug>(
    initialGame ?? 'monopoly',
  );
  const [activeTab, setActiveTab] = useState<HubTab>(initialTab ?? 'lobby');
  const [guestProfile, setGuestProfile] = useState<GuestProfile | null>(null);
  const [hasClaimableGuest, setHasClaimableGuest] = useState(false);
  const [claimingGuest, setClaimingGuest] = useState(false);
  const [claimNotice, setClaimNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);

  // Monopoly session state
  const [preferredCameraMode, setPreferredCameraMode] =
    useState<MonopolyCameraMode>('2.5d');
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [activeOfflineState, setActiveOfflineState] =
    useState<MonopolyGameState | null>(null);
  const [lastSoloConfig, setLastSoloConfig] =
    useState<SoloBotLaunchConfig | null>(null);

  // Gunny loadout & session state
  const [gunnyWeapon, setGunnyWeapon] = useState<WeaponId>('luudan');
  const [gunnyAvatar, setGunnyAvatar] = useState<AvatarId>('knight');
  const [activeGunnyRoom, setActiveGunnyRoom] =
    useState<GunnyRoomSnapshot | null>(null);
  const [activeGunnyLocal, setActiveGunnyLocal] =
    useState<GunnyLocalLaunchState | null>(null);
  const [updatingGunnyLoadout, setUpdatingGunnyLoadout] = useState(false);

  const deepLinkJoinedRef = useRef(false);
  const guestInitPromiseRef = useRef<Promise<GuestProfile | null> | null>(null);

  const ensureGuestReady =
    useCallback(async (): Promise<GuestProfile | null> => {
      if (viewer.isAuthenticated) return null;
      if (getStoredGuestToken() && guestProfile) return guestProfile;
      if (!guestInitPromiseRef.current) {
        guestInitPromiseRef.current = initOrFetchGuestSession()
          .then((res) => {
            setGuestProfile(res.profile);
            return res.profile;
          })
          .finally(() => {
            guestInitPromiseRef.current = null;
          });
      }
      return guestInitPromiseRef.current;
    }, [guestProfile, viewer.isAuthenticated]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(CAMERA_MODE_STORAGE_KEY);
      if (isValidCameraMode(saved)) setPreferredCameraMode(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSelectCameraMode = useCallback((mode: MonopolyCameraMode) => {
    setPreferredCameraMode(mode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CAMERA_MODE_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write failures
      }
    }
  }, []);

  // Identity Initialization (shared across Monopoly & Gunny II)
  useEffect(() => {
    if (!viewer.mounted) return;
    if (viewer.isAuthenticated) {
      setHasClaimableGuest(Boolean(getStoredGuestToken()));
      return;
    }
    setHasClaimableGuest(false);
    void ensureGuestReady();
  }, [ensureGuestReady, viewer.isAuthenticated, viewer.mounted]);

  const waitingGunnyRoomId =
    activeGunnyRoom && activeGunnyRoom.status === 'waiting'
      ? activeGunnyRoom.id
      : null;

  // Live SSE sync while inside Gunny Waiting Lobby
  useEffect(() => {
    if (!waitingGunnyRoomId) return;
    return openGunnyRoomStream(waitingGunnyRoomId, {
      authToken: viewer.token,
      onRoomUpdate: (updated) => {
        setActiveGunnyRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
    });
  }, [waitingGunnyRoomId, viewer.token]);

  const handleSwitchGame = useCallback(
    (slug: MiniGameSlug) => {
      setActiveGame(slug);
      setErrorMessage(null);
      syncMiniGameUrlSearch(slug, activeTab);
    },
    [activeTab],
  );

  const handleTabChange = useCallback(
    (tab: HubTab) => {
      setActiveTab(tab);
      syncMiniGameUrlSearch(activeGame, tab);
    },
    [activeGame],
  );

  const handleClaimGuest = useCallback(async () => {
    if (!viewer.isAuthenticated || claimingGuest) return;
    setClaimingGuest(true);
    setErrorMessage(null);
    const res = await claimGuestSession({ authToken: viewer.token });
    if (res.claimed) {
      setHasClaimableGuest(false);
      setClaimNotice(
        res.mergedGames && res.mergedGames > 0
          ? `Đã gộp thành công ${res.mergedGames} trận đấu Khách (Cờ Tỷ Phú & Gunny II) vào tài khoản!`
          : 'Đã gộp thành tích Khách vào tài khoản chính thức của bạn!',
      );
      setLeaderboardRefreshKey((k) => k + 1);
    } else if (res.error) {
      setErrorMessage(`Không thể gộp phiên Khách: ${res.error}`);
    }
    setClaimingGuest(false);
  }, [claimingGuest, viewer.isAuthenticated, viewer.token]);

  const handleRenameGuest = useCallback(async (newName: string) => {
    setErrorMessage(null);
    const res = await updateGuestProfile(newName);
    setGuestProfile(res.profile);
    if (res.error && !res.offline) setErrorMessage(res.error);
  }, []);

  // --- MONOPOLY LAUNCH HANDLERS ---
  const launchOfflineMonopolySolo = useCallback(
    async (config: SoloBotLaunchConfig) => {
      const { createMonopolyGame } = await import(
        '@/lib/minigame/monopoly/engine'
      );
      const humanDisplayName = viewer.isAuthenticated
        ? viewer.username || 'Thành viên'
        : guestProfile?.displayName || 'Khách Tỷ Phú';
      const remainingTokens = TOKEN_SPECS.map((t) => t.id).filter(
        (id) => id !== config.tokenId,
      );
      const players = [
        {
          id: 'local-human',
          playerType: viewer.isAuthenticated
            ? ('user' as const)
            : ('guest' as const),
          playerId: viewer.isAuthenticated
            ? viewer.userId
            : (guestProfile?.id ?? null),
          displayName: humanDisplayName,
          username: viewer.isAuthenticated ? viewer.username : null,
          tokenId: config.tokenId,
        },
        ...Array.from({ length: config.botCount }).map((_, idx) => ({
          id: `bot-${idx + 1}`,
          playerType: 'bot' as const,
          displayName: MONOPOLY_BOT_NAMES[idx % MONOPOLY_BOT_NAMES.length],
          tokenId: remainingTokens[idx % remainingTokens.length],
          botDifficulty: config.botDifficulty,
        })),
      ];
      const localGame = createMonopolyGame({
        mode: 'solo_ai',
        botDifficulty: config.botDifficulty,
        rules: { ...DEFAULT_GAME_RULES, ...config.rules },
        players,
      });
      setActiveRoom(null);
      setActiveOfflineState(localGame);
    },
    [
      guestProfile?.displayName,
      guestProfile?.id,
      viewer.isAuthenticated,
      viewer.userId,
      viewer.username,
    ],
  );

  const handleStartSoloBot = useCallback(
    async (config: SoloBotLaunchConfig) => {
      setBusyAction('solo');
      setErrorMessage(null);
      setLastSoloConfig(config);
      try {
        await ensureGuestReady();
        const res = await createMonopolyRoom(
          {
            name: 'Bàn Đấu Bot AI',
            mode: 'solo_ai',
            maxPlayers: config.botCount + 1,
            botCount: config.botCount,
            botDifficulty: config.botDifficulty,
            tokenId: config.tokenId,
            rules: { ...DEFAULT_GAME_RULES, ...config.rules },
          },
          { authToken: viewer.token },
        );
        if (res.room) {
          if (res.room.gameState) {
            setActiveOfflineState(null);
            setActiveRoom(res.room);
            return;
          }
          const started = await startMonopolyRoom(res.room.id, {
            authToken: viewer.token,
          });
          if (started.room && started.room.gameState) {
            setActiveOfflineState(null);
            setActiveRoom(started.room);
            return;
          }
        }
        await launchOfflineMonopolySolo(config);
      } finally {
        setBusyAction(null);
      }
    },
    [ensureGuestReady, launchOfflineMonopolySolo, viewer.token],
  );

  const handleCreateOnlineRoom = useCallback(
    async (config: OnlineRoomCreateConfig) => {
      setBusyAction('create');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await createMonopolyRoom(
          {
            name: config.name,
            mode: config.mode,
            maxPlayers: config.maxPlayers,
            botDifficulty: config.botDifficulty,
            tokenId: config.tokenId,
            rules: { ...DEFAULT_GAME_RULES, ...config.rules },
            isPrivate: config.isPrivate,
          },
          { authToken: viewer.token },
        );
        if (res.room) {
          setActiveOfflineState(null);
          setActiveRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online hiện chưa sẵn sàng. Bạn có thể chọn "Chơi Ngay với Bot AI" ở bên trái!'
            : res.error || 'Không thể tạo phòng Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [ensureGuestReady, viewer.token],
  );

  const handleJoinOnlineRoom = useCallback(
    async (code: string, tokenId: TokenId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      setBusyAction('join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinMonopolyRoom(
          cleanCode,
          { tokenId },
          { authToken: viewer.token },
        );
        if (res.room) {
          setActiveOfflineState(null);
          setActiveRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online.'
            : res.error || `Không tìm thấy phòng với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [ensureGuestReady, viewer.token],
  );

  // --- GUNNY II LAUNCH HANDLERS ---
  const launchGunnyWithFallback = useCallback(
    async (
      busyKey: 'gunny_solo' | 'gunny_boss',
      localCfg: GunnyLocalLaunchState,
      maxPlayers: number,
    ) => {
      setBusyAction(busyKey);
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await createGunnyRoom(
          {
            mode: localCfg.mode,
            mapId: localCfg.mapId,
            bossId: localCfg.bossId,
            maxPlayers,
            botDifficulty: localCfg.botDifficulty,
            weaponId: localCfg.weaponId,
            avatarId: localCfg.avatarId,
          },
          { authToken: viewer.token },
        );
        if (res.room) {
          if (res.room.gameState) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom(res.room);
            return;
          }
          const started = await startGunnyRoom(res.room.id, {
            authToken: viewer.token,
          });
          if (started.room && started.room.gameState) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom({
              ...started.room,
              myActorId: res.room.myActorId ?? started.room.myActorId,
            });
            return;
          }
        }
        setActiveGunnyRoom(null);
        setActiveGunnyLocal(localCfg);
      } finally {
        setBusyAction(null);
      }
    },
    [ensureGuestReady, viewer.token],
  );

  const handleLaunchGunnySolo = useCallback(
    (config: GunnySoloLaunchConfig) =>
      launchGunnyWithFallback(
        'gunny_solo',
        {
          mode: 'solo_pvp',
          mapId: config.mapId,
          weaponId: config.weaponId,
          avatarId: config.avatarId,
          teamSize: config.teamSize,
          botDifficulty: config.botDifficulty,
        },
        config.teamSize * 2,
      ),
    [launchGunnyWithFallback],
  );

  const handleLaunchGunnyBoss = useCallback(
    async (config: GunnyBossLaunchConfig) => {
      if (config.partyMode === 'online_coop') {
        setBusyAction('gunny_boss');
        setErrorMessage(null);
        try {
          await ensureGuestReady();
          const res = await createGunnyRoom(
            {
              mode: 'boss_raid',
              mapId: config.mapId,
              bossId: config.bossId,
              maxPlayers: 2,
              botDifficulty: config.botDifficulty,
              weaponId: config.weaponId,
              avatarId: config.avatarId,
              isPrivate: false,
            },
            { authToken: viewer.token },
          );
          if (res.room) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom(res.room);
            return;
          }
          setErrorMessage(
            res.offline
              ? 'Máy chủ phòng Online chưa sẵn sàng. Bạn có thể chọn "Co-op + Bot AI" để săn Boss ngay!'
              : res.error || 'Không thể tạo phòng Co-op Boss lúc này.',
          );
        } finally {
          setBusyAction(null);
        }
        return;
      }

      const teamSize: 1 | 2 = config.partyMode === 'solo' ? 1 : 2;
      await launchGunnyWithFallback(
        'gunny_boss',
        {
          mode: 'boss_raid',
          mapId: config.mapId,
          bossId: config.bossId,
          weaponId: config.weaponId,
          avatarId: config.avatarId,
          teamSize,
          botDifficulty: config.botDifficulty,
        },
        teamSize,
      );
    },
    [ensureGuestReady, launchGunnyWithFallback, viewer.token],
  );

  const handleCreateGunnyOnline = useCallback(
    async (config: GunnyOnlineCreateConfig) => {
      setBusyAction('gunny_create');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await createGunnyRoom(config, { authToken: viewer.token });
        if (res.room) {
          setActiveGunnyLocal(null);
          setActiveGunnyRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online Gunny chưa sẵn sàng. Hãy thử chế độ Solo vs AI hoặc Phó Bản Boss!'
            : res.error || 'Không thể tạo phòng Gunny Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [ensureGuestReady, viewer.token],
  );

  const handleJoinGunnyOnline = useCallback(
    async (code: string, weaponId: WeaponId, avatarId: AvatarId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      setBusyAction('gunny_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinGunnyRoom(
          cleanCode,
          { weaponId, avatarId },
          { authToken: viewer.token },
        );
        if (res.room) {
          setActiveGunnyLocal(null);
          setActiveGunnyRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Gunny.'
            : res.error || `Không tìm thấy phòng Gunny với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [ensureGuestReady, viewer.token],
  );

  const handleUpdateGunnyLobbyLoadout = useCallback(
    async (patch: {
      weaponId?: WeaponId;
      avatarId?: AvatarId;
      mapId?: MapId;
      bossId?: BossId;
      team?: 1 | 2;
    }) => {
      if (!activeGunnyRoom) return;
      if (patch.weaponId) setGunnyWeapon(patch.weaponId);
      if (patch.avatarId) setGunnyAvatar(patch.avatarId);
      setUpdatingGunnyLoadout(true);
      const res = await updateGunnyLoadout(activeGunnyRoom.id, patch, {
        authToken: viewer.token,
      });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveGunnyRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingGunnyLoadout(false);
    },
    [activeGunnyRoom, viewer.token],
  );

  const handleStartGunnyLobbyMatch = useCallback(async () => {
    if (!activeGunnyRoom) return;
    setBusyAction('gunny_start');
    setErrorMessage(null);
    const res = await startGunnyRoom(activeGunnyRoom.id, {
      authToken: viewer.token,
    });
    const updatedRoom = res.room;
    if (updatedRoom) {
      setActiveGunnyRoom((prev) => ({
        ...updatedRoom,
        myActorId: prev?.myActorId ?? updatedRoom.myActorId,
      }));
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeGunnyRoom, viewer.token]);

  const handleCloseGunnyShell = useCallback(() => {
    // GunnyGameShell already dispatches leaveGunnyRoom() for online rooms on exit.
    setActiveGunnyRoom(null);
    setActiveGunnyLocal(null);
    setLeaderboardRefreshKey((k) => k + 1);
  }, []);

  const handleLeaveGunnyLobby = useCallback(async () => {
    if (activeGunnyRoom) {
      await leaveGunnyRoom(activeGunnyRoom.id, { authToken: viewer.token });
    }
    setActiveGunnyRoom(null);
    setActiveGunnyLocal(null);
    setLeaderboardRefreshKey((k) => k + 1);
  }, [activeGunnyRoom, viewer.token]);

  // URL Deep-Link Initialization (`?game=gunny|monopoly`, `?room=CODE`, `?tab=...`)
  useEffect(() => {
    if (
      !viewer.mounted ||
      deepLinkJoinedRef.current ||
      typeof window === 'undefined'
    ) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const normalized = resolveMiniGameSearch({
      game: initialGame ?? params.get('game') ?? undefined,
      room: initialRoom ?? params.get('room') ?? undefined,
      tab: initialTab ?? params.get('tab') ?? undefined,
    });
    setActiveGame(normalized.game);
    if (normalized.tab) setActiveTab(normalized.tab);
    if (normalized.room) {
      deepLinkJoinedRef.current = true;
      if (normalized.game === 'gunny') {
        void handleJoinGunnyOnline(normalized.room, gunnyWeapon, gunnyAvatar);
      } else {
        void handleJoinOnlineRoom(normalized.room, 'nonla');
      }
    }
  }, [
    gunnyAvatar,
    gunnyWeapon,
    handleJoinGunnyOnline,
    handleJoinOnlineRoom,
    initialGame,
    initialRoom,
    initialTab,
    viewer.mounted,
  ]);

  const handleLeaveMonopolyToHub = useCallback(
    (targetTab: 'lobby' | 'leaderboard' = 'lobby') => {
      setActiveRoom(null);
      setActiveOfflineState(null);
      setActiveTab(targetTab);
      setLeaderboardRefreshKey((k) => k + 1);
    },
    [],
  );

  const handleMonopolyPlayAgain = useCallback(() => {
    if (lastSoloConfig) {
      void handleStartSoloBot(lastSoloConfig);
      return;
    }
    handleLeaveMonopolyToHub('lobby');
  }, [handleLeaveMonopolyToHub, handleStartSoloBot, lastSoloConfig]);

  const inMonopolyArena = Boolean(activeRoom || activeOfflineState);
  const inGunnyWaitingLobby = Boolean(
    activeGunnyRoom &&
      activeGunnyRoom.status === 'waiting' &&
      !activeGunnyRoom.gameState,
  );
  const inGunnyArena = Boolean(
    activeGunnyLocal || (activeGunnyRoom && activeGunnyRoom.gameState),
  );
  const viewerIdentityId = viewer.isAuthenticated
    ? viewer.userId
    : (guestProfile?.id ?? null);
  const resolvedPlayerName = viewer.isAuthenticated
    ? viewer.username || 'Thành viên'
    : guestProfile?.displayName || 'Xạ Thủ Khách';

  const gunnyRoomMyActorId = activeGunnyRoom
    ? (activeGunnyRoom.myActorId ??
      activeGunnyRoom.players.find(
        (p) => p.playerId && p.playerId === viewerIdentityId,
      )?.id ??
      activeGunnyRoom.hostActorId)
    : null;
  const gunnyRoomMyPlayer = activeGunnyRoom
    ? activeGunnyRoom.players.find((p) => p.id === gunnyRoomMyActorId)
    : null;

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 sm:px-6 sm:py-7">
      {inMonopolyArena ? (
        <Suspense fallback={<MonopolyArenaSkeleton />}>
          <LazyMonopolyGameShell
            initialRoom={activeRoom}
            initialOfflineState={activeOfflineState}
            viewerIdentityId={viewerIdentityId}
            localPlayerFallbackId={activeOfflineState ? 'local-human' : null}
            authToken={viewer.token}
            isGuestViewer={!viewer.isAuthenticated}
            initialCameraMode={preferredCameraMode}
            onCameraModePersist={handleSelectCameraMode}
            onLeaveToHub={handleLeaveMonopolyToHub}
            onPlayAgain={handleMonopolyPlayAgain}
          />
        </Suspense>
      ) : inGunnyWaitingLobby && activeGunnyRoom ? (
        <GunnyWaitingLobby
          room={activeGunnyRoom}
          myActorId={gunnyRoomMyActorId}
          starting={busyAction === 'gunny_start'}
          updatingLoadout={updatingGunnyLoadout}
          onUpdateLoadout={(patch) => void handleUpdateGunnyLobbyLoadout(patch)}
          onStartMatch={() => void handleStartGunnyLobbyMatch()}
          onLeaveRoom={() => void handleLeaveGunnyLobby()}
        />
      ) : inGunnyArena ? (
        <Suspense fallback={<GunnyArenaSkeleton />}>
          <LazyGunnyGameShell
            mode={activeGunnyRoom?.mode ?? activeGunnyLocal?.mode ?? 'solo_pvp'}
            initialState={activeGunnyRoom?.gameState ?? undefined}
            roomId={activeGunnyRoom?.id}
            roomCode={activeGunnyRoom?.roomCode}
            myPlayerId={gunnyRoomMyActorId ?? undefined}
            mapId={
              activeGunnyRoom?.mapId ?? activeGunnyLocal?.mapId ?? 'bridge'
            }
            bossId={activeGunnyRoom?.bossId ?? activeGunnyLocal?.bossId}
            weaponId={
              gunnyRoomMyPlayer?.weaponId ??
              activeGunnyLocal?.weaponId ??
              gunnyWeapon
            }
            avatarId={
              gunnyRoomMyPlayer?.avatarId ??
              activeGunnyLocal?.avatarId ??
              gunnyAvatar
            }
            teamSize={resolveGunnyTeamSize(activeGunnyRoom, activeGunnyLocal)}
            botDifficulty={
              activeGunnyRoom?.botDifficulty ??
              activeGunnyLocal?.botDifficulty ??
              'medium'
            }
            playerName={resolvedPlayerName}
            isGuest={!viewer.isAuthenticated}
            onExit={handleCloseGunnyShell}
            onMatchFinished={() => setLeaderboardRefreshKey((k) => k + 1)}
          />
        </Suspense>
      ) : (
        <div className="space-y-5">
          <SharedIdentityBar
            activeGame={activeGame}
            isAuthenticated={viewer.isAuthenticated}
            username={viewer.username}
            guestProfile={guestProfile}
            hasClaimableGuest={hasClaimableGuest}
            claimingGuest={claimingGuest}
            onClaimGuest={() => void handleClaimGuest()}
            onRenameGuest={handleRenameGuest}
          />

          {claimNotice ? (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/45 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{claimNotice}</span>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-800 dark:text-rose-200"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                aria-label="Đóng thông báo lỗi"
                onClick={() => setErrorMessage(null)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-rose-500/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <ArcadeGameSwitcher
            activeGame={activeGame}
            onSwitchGame={handleSwitchGame}
          />

          {activeGame === 'gunny' ? (
            <GunnyHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedWeapon={gunnyWeapon}
              selectedAvatar={gunnyAvatar}
              onSelectWeapon={setGunnyWeapon}
              onSelectAvatar={setGunnyAvatar}
              onLaunchSolo={(cfg) => void handleLaunchGunnySolo(cfg)}
              onLaunchBoss={(cfg) => void handleLaunchGunnyBoss(cfg)}
              onCreateOnlineRoom={(cfg) => void handleCreateGunnyOnline(cfg)}
              onJoinOnlineRoom={(code, wpn, av) =>
                void handleJoinGunnyOnline(code, wpn, av)
              }
            />
          ) : (
            <div className="space-y-4">
              <MonopolyCameraRibbon
                preferredCameraMode={preferredCameraMode}
                onSelectCameraMode={handleSelectCameraMode}
              />
              <MiniGameHub
                activeTab={activeTab}
                onTabChange={handleTabChange}
                isAuthenticated={viewer.isAuthenticated}
                authToken={viewer.token}
                username={viewer.username}
                guestProfile={guestProfile}
                busyAction={busyAction}
                leaderboardRefreshKey={leaderboardRefreshKey}
                onStartSoloBot={(cfg) => void handleStartSoloBot(cfg)}
                onCreateOnlineRoom={(cfg) => void handleCreateOnlineRoom(cfg)}
                onJoinOnlineRoom={(code, token) =>
                  void handleJoinOnlineRoom(code, token)
                }
              />
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default MiniGamePage;
