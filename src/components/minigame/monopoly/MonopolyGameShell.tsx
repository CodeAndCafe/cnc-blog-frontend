'use client';

import {
  BookOpen,
  Handshake,
  LogOut,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  applyMonopolyAction,
  getExpectedActorId,
  getPlayerOwnedTiles,
  getTileSpec,
  hasMonopoly,
  isMonopolySfxMuted,
  leaveMonopolyRoom,
  playMonopolySfx,
  startMonopolyRoom,
  stepBotOnce,
  stepMonopolyAi,
  submitMonopolyAction,
  subscribeMonopolyRoomStream,
  toggleMonopolySfxMuted,
} from '@/lib/minigame/monopoly';
import type {
  ActionPayload,
  DrawnCardDisplay,
  MonopolyGameState,
  RoomSnapshot,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import {
  type CameraMode,
  CardFlipOverlay,
  MonopolyBoard3D,
} from '@/components/minigame/monopoly/board';
import { JailModal } from '@/components/minigame/monopoly/JailModal';
import { MonopolyPlayerRail } from '@/components/minigame/monopoly/MonopolyPlayerRail';
import {
  MonopolyPrimaryCta,
  MonopolyTacticalPanel,
} from '@/components/minigame/monopoly/MonopolyTacticalPanel';
import { getModeLabelVi } from '@/components/minigame/monopoly/monopolyUiHelpers';
import { MonopolyWaitingLobby } from '@/components/minigame/monopoly/MonopolyWaitingLobby';
import { TitleDeedModal } from '@/components/minigame/monopoly/TitleDeedModal';

const LazyAuctionModal = lazy(() =>
  import('@/components/minigame/monopoly/AuctionModal').then((m) => ({
    default: m.AuctionModal,
  })),
);
const LazyTradeModal = lazy(() =>
  import('@/components/minigame/monopoly/TradeModal').then((m) => ({
    default: m.TradeModal,
  })),
);
const LazyLiquidationModal = lazy(() =>
  import('@/components/minigame/monopoly/LiquidationModal').then((m) => ({
    default: m.LiquidationModal,
  })),
);
const LazyVictorySummaryModal = lazy(
  () => import('@/components/minigame/monopoly/VictorySummaryModal'),
);

export type MonopolyCameraMode = CameraMode;

const CAMERA_MODE_STORAGE_KEY = 'cnc_monopoly_camera_mode';

function isValidCameraMode(value: string | null): value is MonopolyCameraMode {
  return value === '3d' || value === '2.5d' || value === '2d';
}

export interface MonopolyGameShellProps {
  initialRoom: RoomSnapshot | null;
  initialOfflineState: MonopolyGameState | null;
  viewerIdentityId?: string | null;
  localPlayerFallbackId?: string | null;
  authToken?: string;
  isGuestViewer: boolean;
  initialCameraMode?: MonopolyCameraMode;
  onCameraModePersist?: (mode: MonopolyCameraMode) => void;
  onLeaveToHub: (targetTab?: 'lobby' | 'leaderboard') => void;
  onPlayAgain: () => void;
}

export function MonopolyGameShell({
  initialRoom,
  initialOfflineState,
  viewerIdentityId,
  localPlayerFallbackId,
  authToken,
  isGuestViewer,
  initialCameraMode,
  onCameraModePersist,
  onLeaveToHub,
  onPlayAgain,
}: MonopolyGameShellProps) {
  const [room, setRoom] = useState<RoomSnapshot | null>(initialRoom);
  const [offlineState, setOfflineState] = useState<MonopolyGameState | null>(
    initialOfflineState,
  );
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(
    !initialRoom && Boolean(initialOfflineState),
  );
  const [startingRoom, setStartingRoom] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Board presentation state (default '2.5d' for 0ms SSR/CLS parity, restored on mount)
  const [cameraMode, setCameraMode] = useState<MonopolyCameraMode>(
    initialCameraMode ?? '2.5d',
  );
  const [muted, setMuted] = useState<boolean>(() => isMonopolySfxMuted());
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isRollingDice, setIsRollingDice] = useState(false);
  const [diceRollNonce, setDiceRollNonce] = useState(0);

  // Modals state
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [deedModalOpen, setDeedModalOpen] = useState(false);
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [jailModalDismissedKey, setJailModalDismissedKey] = useState<
    string | null
  >(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);
  const [activeCardOverlay, setActiveCardOverlay] =
    useState<DrawnCardDisplay | null>(null);

  const lastSoundSeqRef = useRef<number>(0);
  const lastCardSeqRef = useRef<number>(0);
  const lastLocalRollAtRef = useRef<number>(0);
  const rollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doublesSfxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiBusyRef = useRef<boolean>(false);

  // Restore persisted camera preference cleanly on client mount
  useEffect(() => {
    if (initialCameraMode) {
      setCameraMode(initialCameraMode);
      return;
    }
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(CAMERA_MODE_STORAGE_KEY);
      if (isValidCameraMode(saved)) {
        setCameraMode(saved);
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
  }, [initialCameraMode]);

  useEffect(() => {
    setRoom(initialRoom);
    setOfflineState(initialOfflineState);
    setIsOfflineMode(!initialRoom && Boolean(initialOfflineState));
    setSelectedTileId(null);
    setDeedModalOpen(false);
    setTradeModalOpen(false);
    setVictoryDismissed(false);
    setActiveCardOverlay(null);
    lastSoundSeqRef.current = 0;
    lastCardSeqRef.current = 0;
    lastLocalRollAtRef.current = 0;
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [initialRoom, initialOfflineState]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) clearTimeout(rollTimerRef.current);
      if (doublesSfxTimerRef.current) clearTimeout(doublesSfxTimerRef.current);
    };
  }, []);

  const gameState: MonopolyGameState | null = isOfflineMode
    ? offlineState
    : (room?.gameState ?? offlineState);

  const localPlayerId = useMemo(() => {
    const players = gameState?.players ?? room?.players ?? [];
    if (viewerIdentityId) {
      const byIdentity = players.find(
        (p) => p.playerId === viewerIdentityId || p.id === viewerIdentityId,
      );
      if (byIdentity) return byIdentity.id;
    }
    if (localPlayerFallbackId) {
      const byFallback = players.find((p) => p.id === localPlayerFallbackId);
      if (byFallback) return byFallback.id;
    }
    const firstHuman = players.find((p) => p.playerType !== 'bot');
    return firstHuman?.id ?? null;
  }, [
    gameState?.players,
    localPlayerFallbackId,
    room?.players,
    viewerIdentityId,
  ]);

  const isOnlineHost = useMemo(() => {
    if (!room || !localPlayerId) return false;
    return (
      room.hostPlayerId === localPlayerId ||
      (Boolean(viewerIdentityId) && room.hostPlayerId === viewerIdentityId) ||
      room.mode === 'solo_ai'
    );
  }, [localPlayerId, room, viewerIdentityId]);

  const activeRoomId = room?.id ?? null;

  // Subscribe to SSE room updates when online
  useEffect(() => {
    if (!activeRoomId || isOfflineMode) return;
    const unsubscribe = subscribeMonopolyRoomStream(activeRoomId, {
      authToken,
      onRoomUpdate: (nextRoom) => {
        setRoom((prev) => {
          if (!prev) return nextRoom;
          if (
            nextRoom.version < prev.version &&
            nextRoom.status === prev.status
          ) {
            return prev;
          }
          return nextRoom;
        });
      },
    });
    return () => unsubscribe();
  }, [activeRoomId, authToken, isOfflineMode]);

  const triggerDiceRoll = useCallback(() => {
    setDiceRollNonce((n) => n + 1);
    setIsRollingDice(true);
    if (rollTimerRef.current) clearTimeout(rollTimerRef.current);
    rollTimerRef.current = setTimeout(() => {
      setIsRollingDice(false);
    }, 680);
  }, []);

  // Process newly arrived game events (local, Bot AI, and remote PvP over SSE)
  useEffect(() => {
    if (!gameState) return;
    const events = gameState.events;
    if (events.length === 0) return;

    const latestSeq = events[events.length - 1].seq;
    if (lastSoundSeqRef.current === 0) {
      lastSoundSeqRef.current = latestSeq;
      return;
    }

    const freshEvents = events.filter((ev) => ev.seq > lastSoundSeqRef.current);
    if (freshEvents.length === 0) return;
    lastSoundSeqRef.current = latestSeq;

    for (const ev of freshEvents) {
      switch (ev.type) {
        case 'dice_rolled': {
          const isRecentLocalEcho =
            Boolean(localPlayerId) &&
            ev.actorId === localPlayerId &&
            Date.now() - lastLocalRollAtRef.current < 1500;
          if (!isRecentLocalEcho) {
            triggerDiceRoll();
            playMonopolySfx('dice_roll');
          }
          if (ev.dice && ev.dice[0] === ev.dice[1]) {
            if (doublesSfxTimerRef.current) {
              clearTimeout(doublesSfxTimerRef.current);
            }
            doublesSfxTimerRef.current = setTimeout(() => {
              playMonopolySfx('doubles_spark');
            }, 420);
          }
          break;
        }
        case 'passed_go':
        case 'free_parking_won':
          playMonopolySfx('go_jackpot');
          break;
        case 'property_bought': {
          const tile =
            typeof ev.tileIndex === 'number' ? getTileSpec(ev.tileIndex) : null;
          const completedMonopoly = Boolean(
            ev.actorId &&
              tile?.colorGroup &&
              hasMonopoly(gameState, ev.actorId, tile.colorGroup),
          );
          playMonopolySfx(
            completedMonopoly ? 'monopoly_fanfare' : 'cash_register',
          );
          break;
        }
        case 'rent_paid':
        case 'debt_paid':
          playMonopolySfx('cash_register');
          break;
        case 'auction_started':
        case 'auction_won':
          playMonopolySfx('auction_gavel');
          break;
        case 'card_drawn':
          playMonopolySfx('card_swoosh');
          if (gameState.lastDrawnCard && ev.seq > lastCardSeqRef.current) {
            lastCardSeqRef.current = ev.seq;
            setActiveCardOverlay(gameState.lastDrawnCard);
          }
          break;
        case 'sent_to_jail':
          playMonopolySfx('jail_clang');
          break;
        case 'house_built': {
          const builtHotel =
            typeof ev.tileIndex === 'number' &&
            Boolean(gameState.properties[ev.tileIndex]?.hotel);
          playMonopolySfx(builtHotel ? 'hotel_upgrade' : 'build_thud');
          break;
        }
        case 'house_sold':
          playMonopolySfx('build_thud');
          break;
        case 'player_bankrupt':
          playMonopolySfx('bankrupt_drop');
          break;
        case 'game_over':
          playMonopolySfx('victory_fanfare');
          break;
        default:
          break;
      }
    }
  }, [gameState, localPlayerId, triggerDiceRoll]);

  // Auto-dismiss Bot/opponent CardFlipOverlay (never depend on gameState.phase,
  // or 820ms bot phase transitions starve and reset the 1400ms dismiss timer!)
  useEffect(() => {
    if (!activeCardOverlay) return;
    if (activeCardOverlay.playerId === localPlayerId) return;

    const timer = setTimeout(() => {
      setActiveCardOverlay(null);
    }, 1400);
    return () => clearTimeout(timer);
  }, [activeCardOverlay, localPlayerId]);

  // Dual-Mode Action Dispatcher (Online REST -> seamless Offline Engine fallback)
  const dispatchAction = useCallback(
    async (action: ActionPayload) => {
      if (!gameState || !localPlayerId || submitting) return;
      setActionError(null);
      setSubmitting(true);

      if (action.type === 'roll_dice' || action.type === 'roll_jail_doubles') {
        lastLocalRollAtRef.current = Date.now();
        triggerDiceRoll();
        playMonopolySfx('dice_roll');
      } else {
        playMonopolySfx('ui_click');
      }

      try {
        if (!isOfflineMode && room) {
          const res = await submitMonopolyAction(room.id, action, {
            authToken,
          });
          if (res.room) {
            setRoom(res.room);
            return;
          }
          if (res.offline) {
            const nextLocal = applyMonopolyAction(
              gameState,
              localPlayerId,
              action,
            );
            setIsOfflineMode(true);
            setOfflineState(nextLocal);
            return;
          }
          if (res.error) {
            setActionError(res.error);
          }
          return;
        }

        const nextLocal = applyMonopolyAction(gameState, localPlayerId, action);
        setOfflineState(nextLocal);
      } catch (err: unknown) {
        setActionError(
          err instanceof Error
            ? err.message
            : 'Không thể thực hiện hành động này.',
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      authToken,
      gameState,
      isOfflineMode,
      localPlayerId,
      room,
      submitting,
      triggerDiceRoll,
    ],
  );

  // Smooth Paced Bot AI Runner (~820ms-1050ms)
  useEffect(() => {
    if (
      !gameState ||
      gameState.phase === 'game_over' ||
      gameState.phase === 'lobby' ||
      submitting
    ) {
      return;
    }

    const expectedActorId = getExpectedActorId(gameState);
    const expectedActor = gameState.players.find(
      (p) => p.id === expectedActorId,
    );
    if (!expectedActor || expectedActor.playerType !== 'bot') {
      return;
    }
    if (!isOfflineMode && room && !isOnlineHost) {
      return;
    }

    const delayMs =
      gameState.phase === 'card_reveal' || gameState.phase === 'auction'
        ? 1050
        : 820;

    const timer = setTimeout(() => {
      if (aiBusyRef.current) return;
      aiBusyRef.current = true;

      const runStep = async () => {
        try {
          if (!isOfflineMode && room) {
            const res = await stepMonopolyAi(room.id, { authToken });
            if (res.room) {
              setRoom(res.room);
              return;
            }
            if (res.offline) {
              const stepped = stepBotOnce(gameState);
              if (stepped) {
                setIsOfflineMode(true);
                setOfflineState(stepped.state);
              }
            }
            return;
          }

          const stepped = stepBotOnce(gameState);
          if (stepped) {
            setOfflineState(stepped.state);
          }
        } finally {
          aiBusyRef.current = false;
        }
      };

      void runStep();
    }, delayMs);

    return () => clearTimeout(timer);
  }, [authToken, gameState, isOfflineMode, isOnlineHost, room, submitting]);

  // Derived memoized arena state (all hooks before early returns)
  const gameEvents = gameState?.events;
  const recentEvents = useMemo(
    () => (gameEvents ? gameEvents.slice(-12) : []),
    [gameEvents],
  );

  const {
    currentPlayer,
    expectedActorId,
    expectedActor,
    localPlayer,
    buyTile,
  } = useMemo(() => {
    if (!gameState) {
      return {
        currentPlayer: undefined,
        expectedActorId: null as string | null,
        expectedActor: undefined,
        localPlayer: undefined,
        buyTile: null,
      };
    }
    const actorId = getExpectedActorId(gameState);
    return {
      currentPlayer: gameState.players[gameState.currentPlayerIndex],
      expectedActorId: actorId,
      expectedActor: actorId
        ? gameState.players.find((p) => p.id === actorId)
        : undefined,
      localPlayer: localPlayerId
        ? gameState.players.find((p) => p.id === localPlayerId)
        : undefined,
      buyTile:
        gameState.phase === 'buy_decision' &&
        gameState.pendingBuyTileIndex !== null
          ? getTileSpec(gameState.pendingBuyTileIndex)
          : null,
    };
  }, [gameState, localPlayerId]);

  const isMyTurn = Boolean(
    localPlayerId && currentPlayer?.id === localPlayerId,
  );
  const isMyExpectedAction = Boolean(
    localPlayerId && expectedActorId === localPlayerId,
  );
  const canRollNow = Boolean(
    gameState &&
      isMyExpectedAction &&
      gameState.phase === 'pre_roll' &&
      !submitting,
  );

  // Stabilized callbacks to prevent child re-render storms
  const handleCameraModeChange = useCallback(
    (nextMode: MonopolyCameraMode) => {
      setCameraMode(nextMode);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(CAMERA_MODE_STORAGE_KEY, nextMode);
        } catch {
          // Ignore storage write errors
        }
      }
      onCameraModePersist?.(nextMode);
    },
    [onCameraModePersist],
  );

  const handleAction = useCallback(
    (action: ActionPayload) => {
      void dispatchAction(action);
    },
    [dispatchAction],
  );

  const handleQuickRoll = useCallback(() => {
    if (canRollNow) void dispatchAction({ type: 'roll_dice' });
  }, [canRollNow, dispatchAction]);

  const handleSelectTile = useCallback((tileId: number) => {
    setSelectedTileId(tileId);
    setDeedModalOpen(true);
  }, []);

  const openMyFirstDeed = useCallback(() => {
    if (gameState && localPlayerId) {
      const owned = getPlayerOwnedTiles(gameState, localPlayerId);
      if (owned.length > 0) {
        setSelectedTileId(owned[0]);
        setDeedModalOpen(true);
        return;
      }
    }
    setSelectedTileId(localPlayer?.position ?? 1);
    setDeedModalOpen(true);
  }, [gameState, localPlayer?.position, localPlayerId]);

  const handleStartWaitingRoom = useCallback(async () => {
    if (!room || startingRoom) return;
    setStartingRoom(true);
    setActionError(null);
    const res = await startMonopolyRoom(room.id, { authToken });
    if (res.room) setRoom(res.room);
    else if (res.error) setActionError(res.error);
    setStartingRoom(false);
  }, [authToken, room, startingRoom]);

  const handleLeave = useCallback(async () => {
    if (room && !isOfflineMode) {
      void leaveMonopolyRoom(room.id, { authToken });
    }
    onLeaveToHub('lobby');
  }, [authToken, isOfflineMode, onLeaveToHub, room]);

  const handleToggleMute = useCallback(
    () => setMuted(toggleMonopolySfxMuted()),
    [],
  );
  const handleOpenJail = useCallback(() => setJailModalDismissedKey(null), []);
  const handleOpenLiquidation = useCallback(() => setTradeModalOpen(false), []);
  const handleOpenVictory = useCallback(() => setVictoryDismissed(false), []);
  const handleCloseVictory = useCallback(() => setVictoryDismissed(true), []);
  const handleDismissCardOverlay = useCallback(
    () => setActiveCardOverlay(null),
    [],
  );
  const handleOpenTrade = useCallback(() => setTradeModalOpen(true), []);
  const handleCloseTrade = useCallback(() => setTradeModalOpen(false), []);
  const handleCloseDeed = useCallback(() => setDeedModalOpen(false), []);
  const handleGoLeaderboard = useCallback(
    () => onLeaveToHub('leaderboard'),
    [onLeaveToHub],
  );
  const handleDismissBoardCardOverlay = useCallback(() => {
    setActiveCardOverlay(null);
    if (gameState?.phase === 'card_reveal' && isMyExpectedAction) {
      void dispatchAction({ type: 'acknowledge_card' });
    }
  }, [dispatchAction, gameState?.phase, isMyExpectedAction]);

  const jailTurnKey =
    gameState && localPlayer
      ? `${gameState.turnNumber}-${localPlayer.jailTurns}`
      : null;

  const handleCloseJail = useCallback(
    () => setJailModalDismissedKey(jailTurnKey),
    [jailTurnKey],
  );

  // Online Waiting Lobby State
  if (
    room &&
    (room.status === 'waiting' || !gameState || gameState.phase === 'lobby')
  ) {
    return (
      <div className="space-y-4">
        {actionError ? (
          <div
            role="alert"
            className="mx-auto max-w-4xl rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-800 dark:text-rose-200"
          >
            {actionError}
          </div>
        ) : null}
        <MonopolyWaitingLobby
          room={room}
          localPlayerId={localPlayerId}
          starting={startingRoom}
          onStartGame={() => void handleStartWaitingRoom()}
          onLeaveRoom={() => void handleLeave()}
        />
      </div>
    );
  }

  if (!gameState) {
    return null;
  }

  const canManageAssets = Boolean(
    localPlayer &&
      !localPlayer.bankrupt &&
      gameState.phase !== 'auction' &&
      gameState.phase !== 'game_over' &&
      (isMyTurn ||
        (gameState.phase === 'debt_resolution' &&
          gameState.pendingDebt?.debtorId === localPlayer.id)),
  );

  const hasLocalDebt = Boolean(
    localPlayerId &&
      gameState.pendingDebt &&
      gameState.pendingDebt.debtorId === localPlayerId,
  );
  const hasLocalMortgageTransfer = Boolean(
    localPlayerId &&
      gameState.pendingMortgageTransfers.some(
        (t) => t.playerId === localPlayerId,
      ),
  );
  const hasIncomingTrade = Boolean(
    localPlayerId &&
      gameState.activeTrade &&
      gameState.activeTrade.status === 'pending' &&
      gameState.activeTrade.toPlayerId === localPlayerId,
  );

  const showJailModal =
    gameState.phase === 'jail_decision' &&
    isMyExpectedAction &&
    jailModalDismissedKey !== jailTurnKey;

  const showAuctionModal =
    gameState.phase === 'auction' && gameState.activeAuction !== null;
  const showLiquidationModal =
    !tradeModalOpen && (hasLocalDebt || hasLocalMortgageTransfer);
  const showTradeModal = tradeModalOpen || hasIncomingTrade;
  const showVictoryModal = gameState.phase === 'game_over' && !victoryDismissed;

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      {/* Top Arena Command Strip */}
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 shadow-sm sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/15 px-2.5 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-200">
            Vòng {gameState.roundNumber} · Lượt {gameState.turnNumber}
          </span>
          <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
            {getModeLabelVi(gameState.mode, gameState.botDifficulty)}
          </span>
          <span
            className={cn(
              'rounded-lg px-2.5 py-1 text-xs font-bold',
              gameState.ruleMode === 'official'
                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                : 'bg-slate-500/15 text-[var(--ink-secondary)]',
            )}
          >
            {gameState.ruleMode === 'official' ? 'Luật Chuẩn' : 'Giao Hữu'}
          </span>
          {isOfflineMode ? (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-800 dark:text-amber-200">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Ngoại tuyến
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] transition hover:border-amber-500/50"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-500" aria-hidden="true" />
            ) : (
              <Volume2
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleLeave()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Rời Phòng
          </button>
        </div>
      </header>

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200"
        >
          {actionError}
        </div>
      ) : null}

      {/* Desktop 3-Zone Luxury Layout / Mobile Stacked Layout */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <MonopolyPlayerRail
          gameState={gameState}
          currentPlayerId={currentPlayer?.id ?? null}
          localPlayerId={localPlayerId}
          onSelectTile={handleSelectTile}
        />

        {/* Center Stage: Collector 3D / 2.5D / 2D Tabletop Board */}
        <section
          aria-label="Bàn cờ Ai Là Tỷ Phú?"
          className="order-1 lg:order-2 lg:col-span-6"
        >
          <div className="mx-auto aspect-square w-full max-w-[720px]">
            <MonopolyBoard3D
              gameState={gameState}
              activePlayerId={currentPlayer?.id ?? null}
              localPlayerId={localPlayerId}
              selectedTileId={selectedTileId}
              onSelectTile={handleSelectTile}
              recentEvents={recentEvents}
              isRollingDice={isRollingDice}
              diceRollNonce={diceRollNonce}
              cameraMode={cameraMode}
              onCameraModeChange={handleCameraModeChange}
              onQuickRoll={handleQuickRoll}
              canRoll={canRollNow}
              reducedMotion={reducedMotion}
            />
          </div>
        </section>

        <MonopolyTacticalPanel
          gameState={gameState}
          localPlayer={localPlayer}
          currentPlayer={currentPlayer}
          expectedActor={expectedActor}
          isMyExpectedAction={isMyExpectedAction}
          buyTile={buyTile}
          hasLocalDebt={hasLocalDebt}
          hasLocalMortgageTransfer={hasLocalMortgageTransfer}
          submitting={submitting}
          onAction={handleAction}
          onOpenJail={handleOpenJail}
          onOpenLiquidation={handleOpenLiquidation}
          onOpenVictory={handleOpenVictory}
          onDismissCardOverlay={handleDismissCardOverlay}
          onSelectTile={handleSelectTile}
          onOpenTrade={handleOpenTrade}
          onOpenMyDeeds={openMyFirstDeed}
        />
      </div>

      {/* Mobile Sticky Bottom Action Bar (<= 1024px) */}
      <div className="bg-[var(--surface-card)]/95 fixed inset-x-0 bottom-0 z-40 border-t border-amber-500/40 p-3 shadow-2xl backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <MonopolyPrimaryCta
              gameState={gameState}
              localPlayer={localPlayer}
              currentPlayer={currentPlayer}
              expectedActor={expectedActor}
              isMyExpectedAction={isMyExpectedAction}
              buyTile={buyTile}
              hasLocalDebt={hasLocalDebt}
              hasLocalMortgageTransfer={hasLocalMortgageTransfer}
              submitting={submitting}
              compact
              onAction={handleAction}
              onOpenJail={handleOpenJail}
              onOpenLiquidation={handleOpenLiquidation}
              onOpenVictory={handleOpenVictory}
              onDismissCardOverlay={handleDismissCardOverlay}
            />
          </div>
          <button
            type="button"
            disabled={!localPlayer || localPlayer.bankrupt}
            onClick={handleOpenTrade}
            aria-label="Mở Giao Dịch"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-sky-600"
          >
            <Handshake className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={openMyFirstDeed}
            aria-label="Quản Lý Sổ Đỏ"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-amber-600"
          >
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 3D Card Flip Overlay */}
      <CardFlipOverlay
        card={activeCardOverlay}
        onDismiss={handleDismissBoardCardOverlay}
      />

      {/* Conditionally Mounted Collector Modals (0 hooks & 0 DOM nodes when closed) */}
      {deedModalOpen ? (
        <TitleDeedModal
          open={deedModalOpen}
          tileIndex={selectedTileId}
          gameState={gameState}
          localPlayerId={localPlayerId}
          canManageAssets={canManageAssets}
          submitting={submitting}
          onSelectTile={setSelectedTileId}
          onAction={handleAction}
          onClose={handleCloseDeed}
        />
      ) : null}

      {showJailModal ? (
        <JailModal
          open={showJailModal}
          gameState={gameState}
          localPlayerId={localPlayerId}
          submitting={submitting}
          onAction={handleAction}
          onClose={handleCloseJail}
        />
      ) : null}

      {showAuctionModal ? (
        <Suspense fallback={null}>
          <LazyAuctionModal
            open={showAuctionModal}
            gameState={gameState}
            localPlayerId={localPlayerId}
            submitting={submitting}
            onAction={handleAction}
          />
        </Suspense>
      ) : null}

      {showTradeModal ? (
        <Suspense fallback={null}>
          <LazyTradeModal
            open={showTradeModal}
            gameState={gameState}
            localPlayerId={localPlayerId}
            submitting={submitting}
            onAction={handleAction}
            onClose={handleCloseTrade}
          />
        </Suspense>
      ) : null}

      {showLiquidationModal ? (
        <Suspense fallback={null}>
          <LazyLiquidationModal
            open={showLiquidationModal}
            gameState={gameState}
            localPlayerId={localPlayerId}
            submitting={submitting}
            onAction={handleAction}
            onOpenTrade={handleOpenTrade}
          />
        </Suspense>
      ) : null}

      {showVictoryModal ? (
        <Suspense fallback={null}>
          <LazyVictorySummaryModal
            open={showVictoryModal}
            gameState={gameState}
            localPlayerId={localPlayerId}
            isGuestViewer={isGuestViewer}
            onPlayAgain={onPlayAgain}
            onGoLeaderboard={handleGoLeaderboard}
            onClose={handleCloseVictory}
          />
        </Suspense>
      ) : null}
    </div>
  );
}

export default MonopolyGameShell;
