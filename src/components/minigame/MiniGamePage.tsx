'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  claimGuestSession,
  createMonopolyGame,
  createMonopolyRoom,
  getStoredGuestToken,
  initOrFetchGuestSession,
  joinMonopolyRoom,
  startMonopolyRoom,
  TOKEN_SPECS,
  updateGuestProfile,
} from '@/lib/minigame/monopoly';
import type {
  GuestProfile,
  MonopolyGameState,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import {
  type HubTab,
  type OnlineRoomCreateConfig,
  type SoloBotLaunchConfig,
  MiniGameHub,
} from '@/components/minigame/MiniGameHub';
import { MonopolyGameShell } from '@/components/minigame/monopoly/MonopolyGameShell';

const BOT_NAMES = [
  'Tỷ Phú Bến Thành',
  'Đại Gia Hoàn Kiếm',
  'Chủ Tịch Đà Nẵng',
] as const;

export function MiniGamePage() {
  const viewer = useAuthViewer();

  const [activeTab, setActiveTab] = useState<HubTab>('lobby');
  const [guestProfile, setGuestProfile] = useState<GuestProfile | null>(null);
  const [hasClaimableGuest, setHasClaimableGuest] = useState(false);
  const [claimingGuest, setClaimingGuest] = useState(false);
  const [claimNotice, setClaimNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);

  // Active Match session state
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [activeOfflineState, setActiveOfflineState] =
    useState<MonopolyGameState | null>(null);
  const [lastSoloConfig, setLastSoloConfig] =
    useState<SoloBotLaunchConfig | null>(null);

  const deepLinkJoinedRef = useRef(false);

  // Identity Initialization: Registered User (check claimable guest token) OR Auto-provision Guest
  useEffect(() => {
    if (!viewer.mounted) return;

    if (viewer.isAuthenticated) {
      const savedGuestToken = getStoredGuestToken();
      setHasClaimableGuest(Boolean(savedGuestToken));
      return;
    }

    let cancelled = false;
    setHasClaimableGuest(false);
    void (async () => {
      const res = await initOrFetchGuestSession();
      if (!cancelled) {
        setGuestProfile(res.profile);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [viewer.isAuthenticated, viewer.mounted]);

  const handleClaimGuest = useCallback(async () => {
    if (!viewer.isAuthenticated || claimingGuest) return;
    setClaimingGuest(true);
    setErrorMessage(null);
    const res = await claimGuestSession({ authToken: viewer.token });
    if (res.claimed) {
      setHasClaimableGuest(false);
      setClaimNotice(
        res.mergedGames && res.mergedGames > 0
          ? `Đã gộp thành công ${res.mergedGames} trận đấu từ phiên Khách vào tài khoản của bạn!`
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
    if (res.error && !res.offline) {
      setErrorMessage(res.error);
    }
  }, []);

  const launchOfflineSolo = useCallback(
    (config: SoloBotLaunchConfig) => {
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
          displayName: BOT_NAMES[idx % BOT_NAMES.length],
          tokenId: remainingTokens[idx % remainingTokens.length],
          botDifficulty: config.botDifficulty,
        })),
      ];

      const localGame = createMonopolyGame({
        mode: 'solo_ai',
        botDifficulty: config.botDifficulty,
        rules: config.rules,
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
        const res = await createMonopolyRoom(
          {
            name: 'Bàn Đấu Bot AI',
            mode: 'solo_ai',
            maxPlayers: config.botCount + 1,
            botCount: config.botCount,
            botDifficulty: config.botDifficulty,
            tokenId: config.tokenId,
            rules: config.rules,
          },
          { authToken: viewer.token },
        );

        if (res.room) {
          if (res.room.gameState) {
            setActiveOfflineState(null);
            setActiveRoom(res.room);
            return;
          }
          // If backend created a waiting solo_ai room, immediately start it server-authoritatively
          const started = await startMonopolyRoom(res.room.id, {
            authToken: viewer.token,
          });
          if (started.room && started.room.gameState) {
            setActiveOfflineState(null);
            setActiveRoom(started.room);
            return;
          }
        }

        // Seamless 100%-parity local TS engine fallback if backend is offline or room didn't auto-start
        launchOfflineSolo(config);
      } finally {
        setBusyAction(null);
      }
    },
    [launchOfflineSolo, viewer.token],
  );

  const handleCreateOnlineRoom = useCallback(
    async (config: OnlineRoomCreateConfig) => {
      setBusyAction('create');
      setErrorMessage(null);
      try {
        const res = await createMonopolyRoom(
          {
            name: config.name,
            mode: config.mode,
            maxPlayers: config.maxPlayers,
            botDifficulty: config.botDifficulty,
            tokenId: config.tokenId,
            rules: config.rules,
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
    [viewer.token],
  );

  const handleJoinOnlineRoom = useCallback(
    async (code: string, tokenId: TokenId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      setBusyAction('join');
      setErrorMessage(null);
      try {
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
    [viewer.token],
  );

  // Support `?room=CODE` deep link invitation and `?tab=leaderboard|rules`
  useEffect(() => {
    if (
      !viewer.mounted ||
      deepLinkJoinedRef.current ||
      typeof window === 'undefined'
    ) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab')?.trim().toLowerCase();
    if (
      tabParam === 'leaderboard' ||
      tabParam === 'rules' ||
      tabParam === 'lobby'
    ) {
      setActiveTab(tabParam);
    }
    const roomCode = params.get('room');
    if (roomCode && roomCode.trim()) {
      deepLinkJoinedRef.current = true;
      void handleJoinOnlineRoom(roomCode.trim(), 'nonla');
    }
  }, [handleJoinOnlineRoom, viewer.mounted]);

  const handleLeaveToHub = useCallback(
    (targetTab: 'lobby' | 'leaderboard' = 'lobby') => {
      setActiveRoom(null);
      setActiveOfflineState(null);
      setActiveTab(targetTab);
      setLeaderboardRefreshKey((k) => k + 1);
    },
    [],
  );

  const handlePlayAgain = useCallback(() => {
    if (lastSoloConfig) {
      void handleStartSoloBot(lastSoloConfig);
      return;
    }
    handleLeaveToHub('lobby');
  }, [handleLeaveToHub, handleStartSoloBot, lastSoloConfig]);

  const inArena = Boolean(activeRoom || activeOfflineState);
  const viewerIdentityId = viewer.isAuthenticated
    ? viewer.userId
    : (guestProfile?.id ?? null);

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 sm:px-6 sm:py-7">
      {inArena ? (
        <MonopolyGameShell
          initialRoom={activeRoom}
          initialOfflineState={activeOfflineState}
          viewerIdentityId={viewerIdentityId}
          localPlayerFallbackId={activeOfflineState ? 'local-human' : null}
          authToken={viewer.token}
          isGuestViewer={!viewer.isAuthenticated}
          onLeaveToHub={handleLeaveToHub}
          onPlayAgain={handlePlayAgain}
        />
      ) : (
        <MiniGameHub
          activeTab={activeTab}
          onTabChange={setActiveTab}
          isAuthenticated={viewer.isAuthenticated}
          authToken={viewer.token}
          username={viewer.username}
          guestProfile={guestProfile}
          hasClaimableGuest={hasClaimableGuest}
          claimingGuest={claimingGuest}
          claimNotice={claimNotice}
          busyAction={busyAction}
          errorMessage={errorMessage}
          leaderboardRefreshKey={leaderboardRefreshKey}
          onClaimGuest={() => void handleClaimGuest()}
          onRenameGuest={handleRenameGuest}
          onStartSoloBot={(cfg) => void handleStartSoloBot(cfg)}
          onCreateOnlineRoom={(cfg) => void handleCreateOnlineRoom(cfg)}
          onJoinOnlineRoom={(code, token) =>
            void handleJoinOnlineRoom(code, token)
          }
        />
      )}
    </main>
  );
}

export default MiniGamePage;
