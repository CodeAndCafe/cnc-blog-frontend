'use client';

import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  claimGuestSession,
  createMonopolyRoom,
  initOrFetchGuestSession,
  joinMonopolyRoom,
  startMonopolyRoom,
  updateGuestProfile,
} from '@/lib/minigame/monopoly/api';
import { DEFAULT_GAME_RULES } from '@/lib/minigame/monopoly/boardData';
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
  ArcadeGameSwitcher,
  ArcadeNoticeBanners,
  buildOfflineMonopolyPlayers,
  CAMERA_MODE_STORAGE_KEY,
  GunnyArenaSkeleton,
  isValidCameraMode,
  KittensArenaSkeleton,
  MonopolyArenaSkeleton,
  MonopolyCameraRibbon,
  SharedIdentityBar,
  syncMiniGameUrlSearch,
  UnoArenaSkeleton,
} from '@/components/minigame/ArcadeHeaderBar';
import { GunnyHubView } from '@/components/minigame/gunny/GunnyHubView';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import { useGunnySession } from '@/components/minigame/gunny/useGunnySession';
import { KittensHubView } from '@/components/minigame/kittens/KittensHubView';
import { KittensWaitingLobby } from '@/components/minigame/kittens/KittensWaitingLobby';
import { useKittensSession } from '@/components/minigame/kittens/useKittensSession';
import {
  type HubTab,
  type OnlineRoomCreateConfig,
  type SoloBotLaunchConfig,
  MiniGameHub,
} from '@/components/minigame/MiniGameHub';
import type { MonopolyCameraMode } from '@/components/minigame/monopoly/MonopolyGameShell';
import { UnoHubView } from '@/components/minigame/uno/UnoHubView';
import { UnoWaitingLobby } from '@/components/minigame/uno/UnoWaitingLobby';
import { useUnoSession } from '@/components/minigame/uno/useUnoSession';

const LazyMonopolyGameShell = lazy(
  () => import('@/components/minigame/monopoly/MonopolyGameShell'),
);

const LazyGunnyGameShell = lazy(
  () => import('@/components/minigame/gunny/GunnyGameShell'),
);

const LazyUnoGameShell = lazy(
  () => import('@/components/minigame/uno/UnoGameShell'),
);

const LazyKittensGameShell = lazy(
  () => import('@/components/minigame/kittens/KittensGameShell'),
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

  const urlInitializedRef = useRef(false);
  const deepLinkJoinedRef = useRef(false);
  const guestInitPromiseRef = useRef<Promise<GuestProfile | null> | null>(null);

  const bumpLeaderboard = useCallback(
    () => setLeaderboardRefreshKey((k) => k + 1),
    [],
  );

  const runBusy = useCallback(async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    setErrorMessage(null);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  }, []);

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

  const viewerIdentityId = viewer.isAuthenticated
    ? viewer.userId
    : (guestProfile?.id ?? null);

  // Extracted session hooks (keeps MiniGamePage clean and compact across all 4 games)
  const gunny = useGunnySession({
    authToken: viewer.token,
    viewerIdentityId,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  const uno = useUnoSession({
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    viewerIdentityId,
    guestProfile,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  const kittens = useKittensSession({
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    viewerIdentityId,
    guestProfile,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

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

  // Identity Initialization (shared across Monopoly, Gunny II, UNO HD & Mèo Nổ HD)
  useEffect(() => {
    if (!viewer.mounted) return;
    if (viewer.isAuthenticated) {
      setHasClaimableGuest(Boolean(getStoredGuestToken()));
      return;
    }
    setHasClaimableGuest(false);
    void ensureGuestReady();
  }, [ensureGuestReady, viewer.isAuthenticated, viewer.mounted]);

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
          ? `Đã gộp thành công ${res.mergedGames} trận đấu Khách (Tỷ Phú, Gunny II, UNO HD & Mèo Nổ HD) vào tài khoản!`
          : 'Đã gộp thành tích Khách vào tài khoản chính thức của bạn!',
      );
      bumpLeaderboard();
    } else if (res.error) {
      setErrorMessage(`Không thể gộp phiên Khách: ${res.error}`);
    }
    setClaimingGuest(false);
  }, [bumpLeaderboard, claimingGuest, viewer.isAuthenticated, viewer.token]);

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
      const localGame = createMonopolyGame({
        mode: 'solo_ai',
        botDifficulty: config.botDifficulty,
        rules: { ...DEFAULT_GAME_RULES, ...config.rules },
        players: buildOfflineMonopolyPlayers({
          isAuthenticated: viewer.isAuthenticated,
          username: viewer.username,
          userId: viewer.userId,
          guestProfile,
          tokenId: config.tokenId,
          botCount: config.botCount,
          botDifficulty: config.botDifficulty,
        }),
      });
      setActiveRoom(null);
      setActiveOfflineState(localGame);
    },
    [guestProfile, viewer.isAuthenticated, viewer.userId, viewer.username],
  );

  const handleStartSoloBot = useCallback(
    (config: SoloBotLaunchConfig) => {
      setLastSoloConfig(config);
      return runBusy('solo', async () => {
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
      });
    },
    [ensureGuestReady, launchOfflineMonopolySolo, runBusy, viewer.token],
  );

  const handleCreateOnlineRoom = useCallback(
    (config: OnlineRoomCreateConfig) =>
      runBusy('create', async () => {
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
      }),
    [ensureGuestReady, runBusy, viewer.token],
  );

  const handleJoinOnlineRoom = useCallback(
    (code: string, tokenId: TokenId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return Promise.resolve();
      return runBusy('join', async () => {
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
      });
    },
    [ensureGuestReady, runBusy, viewer.token],
  );

  const { gunnyAvatar, gunnyWeapon, handleJoinGunnyOnline } = gunny;
  const { handleJoinUnoOnline } = uno;
  const { handleJoinKittensOnline } = kittens;

  // URL Deep-Link Initialization (`?game=kittens|uno|gunny|monopoly`, `?room=CODE`, `?tab=...`)
  useEffect(() => {
    if (
      !viewer.mounted ||
      urlInitializedRef.current ||
      typeof window === 'undefined'
    ) {
      return;
    }
    urlInitializedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const normalized = resolveMiniGameSearch({
      game: initialGame ?? params.get('game') ?? undefined,
      room: initialRoom ?? params.get('room') ?? undefined,
      tab: initialTab ?? params.get('tab') ?? undefined,
    });
    setActiveGame(normalized.game);
    if (normalized.tab) setActiveTab(normalized.tab);
    if (normalized.room && !deepLinkJoinedRef.current) {
      deepLinkJoinedRef.current = true;
      if (normalized.game === 'gunny') {
        void handleJoinGunnyOnline(normalized.room, gunnyWeapon, gunnyAvatar);
      } else if (normalized.game === 'uno') {
        void handleJoinUnoOnline(normalized.room);
      } else if (normalized.game === 'kittens') {
        void handleJoinKittensOnline(normalized.room);
      } else {
        void handleJoinOnlineRoom(normalized.room, 'nonla');
      }
    }
  }, [
    gunnyAvatar,
    gunnyWeapon,
    handleJoinGunnyOnline,
    handleJoinKittensOnline,
    handleJoinOnlineRoom,
    handleJoinUnoOnline,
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
      bumpLeaderboard();
    },
    [bumpLeaderboard],
  );

  const handleMonopolyPlayAgain = useCallback(() => {
    if (lastSoloConfig) {
      void handleStartSoloBot(lastSoloConfig);
      return;
    }
    handleLeaveMonopolyToHub('lobby');
  }, [handleLeaveMonopolyToHub, handleStartSoloBot, lastSoloConfig]);

  const inMonopolyArena = Boolean(activeRoom || activeOfflineState);
  const resolvedPlayerName = viewer.isAuthenticated
    ? viewer.username || 'Thành viên'
    : guestProfile?.displayName || 'Xạ Thủ Khách';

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
      ) : gunny.inGunnyWaitingLobby && gunny.activeGunnyRoom ? (
        <GunnyWaitingLobby
          room={gunny.activeGunnyRoom}
          myActorId={gunny.gunnyRoomMyActorId}
          starting={busyAction === 'gunny_start'}
          updatingLoadout={gunny.updatingGunnyLoadout}
          onUpdateLoadout={(patch) =>
            void gunny.handleUpdateGunnyLobbyLoadout(patch)
          }
          onStartMatch={() => void gunny.handleStartGunnyLobbyMatch()}
          onLeaveRoom={() => void gunny.handleLeaveGunnyLobby()}
        />
      ) : gunny.inGunnyArena ? (
        <Suspense fallback={<GunnyArenaSkeleton />}>
          <LazyGunnyGameShell
            mode={
              gunny.activeGunnyRoom?.mode ??
              gunny.activeGunnyLocal?.mode ??
              'solo_pvp'
            }
            initialState={gunny.activeGunnyRoom?.gameState ?? undefined}
            roomId={gunny.activeGunnyRoom?.id}
            roomCode={gunny.activeGunnyRoom?.roomCode}
            myPlayerId={gunny.gunnyRoomMyActorId ?? undefined}
            mapId={
              gunny.activeGunnyRoom?.mapId ??
              gunny.activeGunnyLocal?.mapId ??
              'bridge'
            }
            bossId={
              gunny.activeGunnyRoom?.bossId ?? gunny.activeGunnyLocal?.bossId
            }
            weaponId={
              gunny.gunnyRoomMyPlayer?.weaponId ??
              gunny.activeGunnyLocal?.weaponId ??
              gunny.gunnyWeapon
            }
            avatarId={
              gunny.gunnyRoomMyPlayer?.avatarId ??
              gunny.activeGunnyLocal?.avatarId ??
              gunny.gunnyAvatar
            }
            teamSize={gunny.gunnyTeamSize}
            botDifficulty={
              gunny.activeGunnyRoom?.botDifficulty ??
              gunny.activeGunnyLocal?.botDifficulty ??
              'medium'
            }
            playerName={resolvedPlayerName}
            isGuest={!viewer.isAuthenticated}
            onExit={gunny.handleCloseGunnyShell}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : uno.inUnoWaitingLobby && uno.activeUnoRoom ? (
        <UnoWaitingLobby
          room={uno.activeUnoRoom}
          myActorId={uno.unoRoomMyActorId}
          starting={busyAction === 'uno_start'}
          updatingConfig={uno.updatingUnoConfig}
          onUpdateConfig={(patch) => void uno.handleUpdateUnoLobbyConfig(patch)}
          onStartMatch={() => void uno.handleStartUnoLobbyMatch()}
          onLeaveRoom={() => void uno.handleLeaveUnoLobby()}
        />
      ) : uno.inUnoArena ? (
        <Suspense fallback={<UnoArenaSkeleton />}>
          <LazyUnoGameShell
            initialState={uno.activeUnoRoom?.gameState ?? undefined}
            localConfig={uno.activeUnoLocal ?? undefined}
            roomId={uno.activeUnoRoom?.id}
            roomCode={uno.activeUnoRoom?.roomCode}
            isSoloAiRoom={uno.isSoloAiRoom}
            myPlayerId={uno.unoRoomMyActorId ?? undefined}
            authToken={viewer.token}
            onExit={uno.handleCloseUnoShell}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : kittens.inKittensWaitingLobby && kittens.activeKittensRoom ? (
        <KittensWaitingLobby
          room={kittens.activeKittensRoom}
          myActorId={kittens.kittensRoomMyActorId}
          starting={busyAction === 'kittens_start'}
          updatingConfig={kittens.updatingKittensConfig}
          onUpdateConfig={(patch) =>
            void kittens.handleUpdateKittensLobbyConfig(patch)
          }
          onStartMatch={() => void kittens.handleStartKittensLobbyMatch()}
          onLeaveRoom={() => void kittens.handleLeaveKittensLobby()}
        />
      ) : kittens.inKittensArena ? (
        <Suspense fallback={<KittensArenaSkeleton />}>
          <LazyKittensGameShell
            initialState={kittens.activeKittensRoom?.gameState ?? undefined}
            localConfig={kittens.activeKittensLocal ?? undefined}
            roomId={kittens.activeKittensRoom?.id}
            roomCode={kittens.activeKittensRoom?.roomCode}
            isSoloAiRoom={kittens.isSoloAiRoom}
            myPlayerId={kittens.kittensRoomMyActorId ?? undefined}
            authToken={viewer.token}
            onExit={kittens.handleCloseKittensShell}
            onMatchFinished={bumpLeaderboard}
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

          <ArcadeNoticeBanners
            claimNotice={claimNotice}
            errorMessage={errorMessage}
            onClearError={() => setErrorMessage(null)}
          />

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
              selectedWeapon={gunny.gunnyWeapon}
              selectedAvatar={gunny.gunnyAvatar}
              onSelectWeapon={gunny.setGunnyWeapon}
              onSelectAvatar={gunny.setGunnyAvatar}
              onLaunchSolo={(cfg) => void gunny.handleLaunchGunnySolo(cfg)}
              onLaunchBoss={(cfg) => void gunny.handleLaunchGunnyBoss(cfg)}
              onCreateOnlineRoom={(cfg) =>
                void gunny.handleCreateGunnyOnline(cfg)
              }
              onJoinOnlineRoom={(code, wpn, av) =>
                void gunny.handleJoinGunnyOnline(code, wpn, av)
              }
            />
          ) : activeGame === 'uno' ? (
            <UnoHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedAvatar={uno.unoAvatar}
              selectedTheme={uno.unoTheme}
              onSelectAvatar={uno.setUnoAvatar}
              onSelectTheme={uno.setUnoTheme}
              onLaunchSolo={(cfg) => void uno.handleLaunchUnoSolo(cfg)}
              onCreateOnlineRoom={(cfg) => void uno.handleCreateUnoOnline(cfg)}
              onJoinOnlineRoom={(code, av) =>
                void uno.handleJoinUnoOnline(code, av)
              }
            />
          ) : activeGame === 'kittens' ? (
            <KittensHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedAvatar={kittens.kittensAvatar}
              selectedTheme={kittens.kittensTheme}
              onSelectAvatar={kittens.setKittensAvatar}
              onSelectTheme={kittens.setKittensTheme}
              onLaunchSolo={(cfg) => void kittens.handleLaunchKittensSolo(cfg)}
              onCreateOnlineRoom={(cfg) =>
                void kittens.handleCreateKittensOnline(cfg)
              }
              onJoinOnlineRoom={(code, av) =>
                void kittens.handleJoinKittensOnline(code, av)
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
