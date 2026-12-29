'use client';

import { Box, Layers, LayoutGrid, Sparkles } from 'lucide-react';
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
import { TOKEN_SPECS } from '@/lib/minigame/monopoly/boardData';
import { getStoredGuestToken } from '@/lib/minigame/monopoly/guestSession';
import type {
  GuestProfile,
  MonopolyGameState,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';
import { useAuthViewer } from '@/hooks/useAuthViewer';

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

const CAMERA_MODE_STORAGE_KEY = 'cnc_monopoly_camera_mode';

const BOT_NAMES = [
  'Tỷ Phú Bến Thành',
  'Đại Gia Hoàn Kiếm',
  'Chủ Tịch Đà Nẵng',
] as const;

const CAMERA_LAUNCH_OPTIONS: ReadonlyArray<{
  mode: MonopolyCameraMode;
  label: string;
  badge?: string;
  icon: '3d' | '2.5d' | '2d';
}> = [
  { mode: '3d', label: '3D Thực Tế', badge: 'MỚI', icon: '3d' },
  { mode: '2.5d', label: '2.5D Nghiêng', icon: '2.5d' },
  { mode: '2d', label: '2D Vuông Góc', icon: '2d' },
];

function isValidCameraMode(value: string | null): value is MonopolyCameraMode {
  return value === '3d' || value === '2.5d' || value === '2d';
}

function MonopolyArenaSkeleton() {
  return (
    <section
      aria-label="Đang tải bàn đấu Ai Là Tỷ Phú?"
      className="space-y-4 pb-24 lg:pb-6"
    >
      {/* Top Arena Command Strip Skeleton */}
      <div className="flex min-h-[64px] items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-6 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-6 w-32 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-6 w-20 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-11 w-11 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
          <div className="h-11 w-28 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
        </div>
      </div>

      {/* Desktop 3-Zone Luxury Grid Skeleton (CLS = 0.0000) */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left Player Rail */}
        <div className="order-2 space-y-2.5 lg:order-1 lg:col-span-3">
          <div className="h-4 w-36 animate-pulse rounded bg-[var(--surface-elevated)]" />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-[132px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
              />
            ))}
          </div>
        </div>

        {/* Center 1:1 Collector Tabletop Placeholder */}
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div className="mx-auto aspect-square w-full max-w-[720px] rounded-3xl border-2 border-amber-500/35 bg-gradient-to-br from-emerald-950/90 via-emerald-900/80 to-slate-950/90 p-4 shadow-xl">
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border border-amber-400/25 bg-slate-950/35 text-center">
              <Sparkles
                className="h-8 w-8 animate-pulse text-amber-300"
                aria-hidden="true"
              />
              <p className="text-sm font-extrabold tracking-wide text-amber-200">
                Đang chuẩn bị bàn cờ Tỷ Phú Việt Nam...
              </p>
              <p className="text-xs text-emerald-200/80">
                Khởi tạo 40 ô danh thắng & bộ xúc xắc 3D
              </p>
            </div>
          </div>
        </div>

        {/* Right Tactical Panel */}
        <div className="order-3 space-y-4 lg:col-span-3">
          <div className="h-[224px] animate-pulse rounded-2xl border-2 border-amber-500/25 bg-[var(--surface-card)]" />
          <div className="h-[340px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        </div>
      </div>
    </section>
  );
}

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

  // Camera preference defaults to '2.5d' for zero-wait SSR parity, restored on client mount
  const [preferredCameraMode, setPreferredCameraMode] =
    useState<MonopolyCameraMode>('2.5d');

  // Active Match session state
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [activeOfflineState, setActiveOfflineState] =
    useState<MonopolyGameState | null>(null);
  const [lastSoloConfig, setLastSoloConfig] =
    useState<SoloBotLaunchConfig | null>(null);

  const deepLinkJoinedRef = useRef(false);

  // Restore saved camera preference cleanly after hydration (zero CLS)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(CAMERA_MODE_STORAGE_KEY);
      if (isValidCameraMode(saved)) {
        setPreferredCameraMode(saved);
      }
    } catch {
      // Ignore storage access errors in private browsing modes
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
        await launchOfflineSolo(config);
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
            onLeaveToHub={handleLeaveToHub}
            onPlayAgain={handlePlayAgain}
          />
        </Suspense>
      ) : (
        <div className="space-y-4">
          {/* Quick-Launch Camera Mode Ribbon (>= 44x44px touch targets, CLS = 0.0000) */}
          <div className="flex min-h-[56px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-[var(--surface-card)] px-3.5 py-2 shadow-sm sm:px-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-primary)]">
              <Sparkles
                className="h-4 w-4 shrink-0 text-amber-500"
                aria-hidden="true"
              />
              <span>Góc nhìn bàn cờ khi vào trận:</span>
            </div>
            <div
              role="group"
              aria-label="Chọn góc nhìn bàn cờ mặc định"
              className="flex flex-wrap items-center gap-1.5"
            >
              {CAMERA_LAUNCH_OPTIONS.map((opt) => {
                const active = preferredCameraMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectCameraMode(opt.mode)}
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                      active
                        ? opt.mode === '3d'
                          ? 'border-amber-400 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                          : 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-amber-500/50',
                    )}
                  >
                    {opt.icon === '3d' ? (
                      <Box className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : opt.icon === '2.5d' ? (
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{opt.label}</span>
                    {opt.badge ? (
                      <span
                        className={cn(
                          'rounded px-1 py-px text-[9px] font-black tracking-wide',
                          active
                            ? 'bg-slate-950/20 text-slate-950'
                            : 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
                        )}
                      >
                        {opt.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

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
        </div>
      )}
    </main>
  );
}

export default MiniGamePage;
