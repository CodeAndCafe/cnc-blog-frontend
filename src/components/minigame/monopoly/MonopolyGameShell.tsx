'use client';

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
  GameEvent,
  GameSpeed,
  MonopolyGameState,
  PlayerState,
  RoomSnapshot,
} from '@/lib/minigame/monopoly/types';

import {
  type BoardCardSpotlight,
  type CameraMode,
  CardFlipOverlay,
  getGameSpeedMultiplier,
  getTokenFinalLandingPauseMs,
  getTokenHopStepMs,
  MonopolyBoard3D,
} from '@/components/minigame/monopoly/board';
import { JailEntryConfirmModal } from '@/components/minigame/monopoly/JailEntryConfirmModal';
import { JailModal } from '@/components/minigame/monopoly/JailModal';
import { MonopolyPlayerRail } from '@/components/minigame/monopoly/MonopolyPlayerRail';
import {
  type ArenaModalTarget,
  MonopolyArenaHeader,
  MonopolyMobileActionBar,
  MonopolyTacticalPanel,
  MonopolyWaitingView,
  playMonopolyEventSfx,
} from '@/components/minigame/monopoly/MonopolyTacticalPanel';
import { TaxChoiceModal } from '@/components/minigame/monopoly/TaxChoiceModal';
import { TitleDeedModal } from '@/components/minigame/monopoly/TitleDeedModal';

const LazyAuctionModal = lazy(() =>
  import('./AuctionModal').then((m) => ({ default: m.AuctionModal })),
);
const LazyTradeModal = lazy(() =>
  import('./TradeModal').then((m) => ({ default: m.TradeModal })),
);
const LazyLiquidationModal = lazy(() =>
  import('./LiquidationModal').then((m) => ({ default: m.LiquidationModal })),
);
const LazyVictorySummaryModal = lazy(() => import('./VictorySummaryModal'));

export type MonopolyCameraMode = CameraMode;
type CardFlowStage =
  | 'idle'
  | 'scheduled'
  | 'glow'
  | 'roulette'
  | 'reveal_hold'
  | 'awaiting_human';

const CARD_TIMERS = ['cardStart', 'cardGlow', 'cardSafety', 'botCardHold'];
const CAMERA_KEY = 'cnc_monopoly_camera_mode';
const SPEED_KEY = 'cnc_monopoly_game_speed';
const BOT_DELAY: Record<GameSpeed, number> = {
  relaxed: 2000,
  normal: 1480,
  fast: 820,
};
const IDLE_CARD_FLOW = {
  stage: 'idle' as CardFlowStage,
  spotlight: null as BoardCardSpotlight | null,
  overlay: null as DrawnCardDisplay | null,
};
const INITIAL_DISMISSED = {
  jail: null as string | null,
  jailEntry: null as string | null,
  tax: null as string | null,
  victory: false,
};
const INITIAL_CHOREO_RUNTIME = {
  lastSoundSeq: 0,
  lastCardSeq: 0,
  lastLocalRollAt: 0,
  diceEndAt: 0,
  busyUntil: 0,
  activeCard: null as DrawnCardDisplay | null,
  botCardReady: false,
  lastJailConfirmSfxKey: null as string | null,
  prevPositions: {} as Record<string, number>,
};

const scaledMs = (base: number, s: GameSpeed, rm: boolean, rmVal: number) =>
  rm ? rmVal : Math.round(base * getGameSpeedMultiplier(s));

const writeStorage = (key: string, val: string) => {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // Ignore storage restrictions
  }
};

function computeMoveHopMs(
  players: readonly PlayerState[],
  prevPos: Record<string, number>,
  diceEv: GameEvent | undefined,
  moveEv: GameEvent | undefined,
  speed: GameSpeed,
  rm: boolean,
): number {
  const actorId = diceEv?.actorId ?? moveEv?.actorId;
  const moved =
    players.find((p) => p.id === actorId) ??
    players.find(
      (p) => prevPos[p.id] !== undefined && prevPos[p.id] !== p.position,
    );
  if (!moved) return 0;
  const prev = prevPos[moved.id];
  const isJailJump =
    prev !== undefined &&
    prev !== moved.position &&
    moved.inJail &&
    moved.position === 10;
  const fwd = prev !== undefined ? (moved.position - prev + 40) % 40 : 0;
  const back = prev !== undefined ? (prev - moved.position + 40) % 40 : 0;
  const diceSum = diceEv?.dice ? diceEv.dice[0] + diceEv.dice[1] : 0;
  const steps = isJailJump
    ? 1
    : prev !== undefined && prev !== moved.position
      ? !diceEv && back > 0 && back <= 4
        ? back
        : diceSum > 0 && fwd <= 12
          ? diceSum
          : Math.min(12, fwd)
      : moveEv && diceSum > 0
        ? diceSum
        : 0;
  if (steps <= 0) return 0;
  if (rm) return 120;
  return Math.min(
    scaledMs(1650, speed, false, 120),
    steps * getTokenHopStepMs(steps, isJailJump, speed) +
      getTokenFinalLandingPauseMs(speed),
  );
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
  const [room, setRoom] = useState(initialRoom);
  const [offlineState, setOfflineState] = useState(initialOfflineState);
  const [isOfflineMode, setIsOfflineMode] = useState(
    !initialRoom && Boolean(initialOfflineState),
  );
  const [startingRoom, setStartingRoom] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Presentation & speed (SSR defaults '2.5d' & 'normal' for CLS = 0.0000)
  const [cameraMode, setCameraMode] = useState<MonopolyCameraMode>(
    initialCameraMode ?? '2.5d',
  );
  const [gameSpeed, setGameSpeed] = useState<GameSpeed>('normal');
  const [muted, setMuted] = useState(() => isMonopolySfxMuted());
  const [reducedMotion, setReducedMotion] = useState(false);
  const [motion, setMotion] = useState({
    rolling: false,
    nonce: 0,
    moving: false,
  });
  const [cardFlow, setCardFlow] = useState(IDLE_CARD_FLOW);
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [openDialogs, setOpenDialogs] = useState({ deed: false, trade: false });
  const [dismissed, setDismissed] = useState(INITIAL_DISMISSED);

  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const choreoRef = useRef({
    speed: 'normal' as GameSpeed,
    reducedMotion: false,
    aiBusy: false,
    ...INITIAL_CHOREO_RUNTIME,
  });

  useEffect(() => {
    choreoRef.current.speed = gameSpeed;
    choreoRef.current.reducedMotion = reducedMotion;
  }, [gameSpeed, reducedMotion]);

  const clearTimers = useCallback((keys?: readonly string[]) => {
    for (const k of keys ?? Object.keys(timersRef.current)) {
      if (timersRef.current[k]) {
        clearTimeout(timersRef.current[k]);
        delete timersRef.current[k];
      }
    }
  }, []);

  const setTimer = useCallback(
    (key: string, fn: () => void, ms: number) => {
      clearTimers([key]);
      timersRef.current[key] = setTimeout(() => {
        delete timersRef.current[key];
        fn();
      }, ms);
    },
    [clearTimers],
  );

  useEffect(() => {
    try {
      const spd = window.localStorage.getItem(SPEED_KEY);
      if (spd === 'relaxed' || spd === 'normal' || spd === 'fast') {
        setGameSpeed(spd);
      }
      const cam = initialCameraMode ?? window.localStorage.getItem(CAMERA_KEY);
      if (cam === '3d' || cam === '2.5d' || cam === '2d') setCameraMode(cam);
    } catch {
      // Ignore storage access errors
    }
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [initialCameraMode]);

  useEffect(() => {
    clearTimers();
    setRoom(initialRoom);
    setOfflineState(initialOfflineState);
    setIsOfflineMode(!initialRoom && Boolean(initialOfflineState));
    setSelectedTileId(null);
    setOpenDialogs({ deed: false, trade: false });
    setDismissed(INITIAL_DISMISSED);
    setMotion({ rolling: false, nonce: 0, moving: false });
    setCardFlow(IDLE_CARD_FLOW);
    Object.assign(choreoRef.current, INITIAL_CHOREO_RUNTIME, {
      prevPositions: {},
    });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return () => clearTimers();
  }, [clearTimers, initialRoom, initialOfflineState]);

  const gameState = isOfflineMode
    ? offlineState
    : (room?.gameState ?? offlineState);
  const roster = gameState?.players ?? room?.players ?? [];
  const localPlayerId =
    roster.find(
      (p) =>
        viewerIdentityId &&
        (p.playerId === viewerIdentityId || p.id === viewerIdentityId),
    )?.id ??
    roster.find((p) => localPlayerFallbackId && p.id === localPlayerFallbackId)
      ?.id ??
    roster.find((p) => p.playerType !== 'bot')?.id ??
    null;
  const isOnlineHost = Boolean(
    room &&
      localPlayerId &&
      (room.hostPlayerId === localPlayerId ||
        room.hostPlayerId === viewerIdentityId ||
        room.mode === 'solo_ai'),
  );

  const activeRoomId = room?.id ?? null;
  useEffect(() => {
    if (!activeRoomId || isOfflineMode) return;
    return subscribeMonopolyRoomStream(activeRoomId, {
      authToken,
      onRoomUpdate: (next) =>
        setRoom((prev) =>
          prev && next.version < prev.version && next.status === prev.status
            ? prev
            : next,
        ),
    });
  }, [activeRoomId, authToken, isOfflineMode]);

  const triggerDiceRoll = useCallback(() => {
    const { speed, reducedMotion: rm } = choreoRef.current;
    const dMs = scaledMs(1050, speed, rm, 180);
    choreoRef.current.diceEndAt = Date.now() + dMs;
    choreoRef.current.busyUntil = Math.max(
      choreoRef.current.busyUntil,
      choreoRef.current.diceEndAt,
    );
    setMotion((p) => ({ rolling: true, nonce: p.nonce + 1, moving: true }));
    setTimer('roll', () => setMotion((p) => ({ ...p, rolling: false })), dMs);
    setTimer('move', () => setMotion((p) => ({ ...p, moving: false })), dMs);
    return dMs;
  }, [setTimer]);

  const handleCardRouletteComplete = useCallback(() => {
    clearTimers(['cardSafety']);
    const card = choreoRef.current.activeCard;
    if (!card) return;
    const isLocal = card.playerId === localPlayerId;
    setCardFlow((p) => ({
      ...p,
      stage: isLocal ? 'awaiting_human' : 'reveal_hold',
      spotlight: p.spotlight ? { ...p.spotlight, stage: 'reveal' } : null,
    }));
    if (isLocal) return;
    const { speed, reducedMotion: rm } = choreoRef.current;
    const hold = scaledMs(1650, speed, rm, 900);
    choreoRef.current.busyUntil = Math.max(
      choreoRef.current.busyUntil,
      Date.now() + hold,
    );
    setTimer(
      'botCardHold',
      () => {
        choreoRef.current.activeCard = null;
        choreoRef.current.botCardReady = true;
        setCardFlow(IDLE_CARD_FLOW);
      },
      hold,
    );
  }, [clearTimers, localPlayerId, setTimer]);

  const scheduleCardSequence = useCallback(
    (drawnCard: DrawnCardDisplay, tileIndex: number, delayMs: number) => {
      clearTimers(CARD_TIMERS);
      choreoRef.current.activeCard = drawnCard;
      choreoRef.current.botCardReady = false;
      const { speed, reducedMotion: rm } = choreoRef.current;
      const spot = {
        deck: drawnCard.card.deck,
        tileIndex,
        sentiment: drawnCard.sentiment ?? drawnCard.card.sentiment,
      };
      const gMs = scaledMs(650, speed, rm, 180);
      const runGlow = () => {
        setCardFlow({
          stage: 'glow',
          spotlight: { ...spot, stage: 'glow' },
          overlay: null,
        });
        playMonopolySfx('card_tile_glow');
        setTimer(
          'cardGlow',
          () => {
            setCardFlow({
              stage: 'roulette',
              spotlight: { ...spot, stage: 'roulette' },
              overlay: drawnCard,
            });
            playMonopolySfx('card_swoosh');
            setTimer(
              'cardSafety',
              handleCardRouletteComplete,
              scaledMs(4500, speed, rm, 900),
            );
          },
          gMs,
        );
      };
      choreoRef.current.busyUntil = Math.max(
        choreoRef.current.busyUntil,
        Date.now() + delayMs + gMs + 600,
      );
      if (delayMs > 0) {
        setCardFlow({ stage: 'scheduled', spotlight: null, overlay: null });
        setTimer('cardStart', runGlow, delayMs);
      } else runGlow();
    },
    [clearTimers, handleCardRouletteComplete, setTimer],
  );

  // Strict Turn Choreography for incoming events (local, Bot AI, remote SSE)
  useEffect(() => {
    if (!gameState) return;
    const nextPos = Object.fromEntries(
      gameState.players.map((p) => [p.id, p.position]),
    );
    if (Object.keys(choreoRef.current.prevPositions).length === 0) {
      choreoRef.current.prevPositions = nextPos;
    }
    if (gameState.events.length === 0) return;
    const latestSeq = gameState.events[gameState.events.length - 1].seq;
    if (choreoRef.current.lastSoundSeq === 0) {
      choreoRef.current.lastSoundSeq = latestSeq;
      choreoRef.current.prevPositions = nextPos;
      return;
    }
    const fresh = gameState.events.filter(
      (ev) => ev.seq > choreoRef.current.lastSoundSeq,
    );
    if (fresh.length === 0) return;
    choreoRef.current.lastSoundSeq = latestSeq;

    const { speed, reducedMotion: rm, prevPositions } = choreoRef.current;
    choreoRef.current.prevPositions = nextPos;
    const diceEv =
      fresh.find(
        (ev) =>
          (ev.type === 'dice_rolled' || ev.type === 'left_jail') &&
          Boolean(ev.dice),
      ) ?? fresh.find((ev) => ev.type === 'dice_rolled');
    const moveEv = fresh.find((ev) => ev.type === 'player_moved');
    const hopMs = computeMoveHopMs(
      gameState.players,
      prevPositions,
      diceEv,
      moveEv,
      speed,
      rm,
    );

    let settleMs = hopMs;
    if (diceEv) {
      const isEcho =
        Boolean(localPlayerId) &&
        diceEv.actorId === localPlayerId &&
        Date.now() - choreoRef.current.lastLocalRollAt < 2200;
      const remDiceMs = isEcho
        ? Math.max(120, choreoRef.current.diceEndAt - Date.now())
        : (playMonopolySfx('dice_roll'), triggerDiceRoll());
      if (diceEv.dice && diceEv.dice[0] === diceEv.dice[1]) {
        setTimer(
          'doubles',
          () => playMonopolySfx('doubles_spark'),
          Math.round(remDiceMs * 0.65),
        );
      }
      settleMs = remDiceMs + hopMs + (hopMs === 0 ? (rm ? 80 : 220) : 0);
    }

    if (settleMs > 0) {
      choreoRef.current.busyUntil = Math.max(
        choreoRef.current.busyUntil,
        Date.now() + settleMs,
      );
      setMotion((p) => ({ ...p, moving: true }));
      setTimer(
        'move',
        () => setMotion((p) => ({ ...p, moving: false })),
        settleMs,
      );
    }

    for (const ev of fresh) {
      if (ev.type === 'card_drawn') {
        const drawn = gameState.lastDrawnCard;
        if (drawn && ev.seq > choreoRef.current.lastCardSeq) {
          choreoRef.current.lastCardSeq = ev.seq;
          const actor = gameState.players.find((p) => p.id === drawn.playerId);
          const spotTile =
            drawn.tileIndex ??
            ev.tileIndex ??
            moveEv?.tileIndex ??
            actor?.position ??
            (drawn.card.deck === 'chance' ? 7 : 2);
          scheduleCardSequence(drawn, spotTile, settleMs);
        }
      } else {
        playMonopolyEventSfx(ev, gameState);
      }
    }
  }, [
    gameState,
    localPlayerId,
    scheduleCardSequence,
    setTimer,
    triggerDiceRoll,
  ]);

  const dispatchAction = useCallback(
    (action: ActionPayload) => {
      if (!gameState || !localPlayerId || submitting) return;
      setActionError(null);
      setSubmitting(true);

      const isDice =
        action.type === 'roll_dice' ||
        action.type === 'roll_jail_doubles' ||
        action.type === 'roll_utility_dice';
      if (isDice) {
        choreoRef.current.lastLocalRollAt = Date.now();
        triggerDiceRoll();
        playMonopolySfx('dice_roll');
      } else {
        playMonopolySfx('ui_click');
      }

      void (async () => {
        try {
          if (!isOfflineMode && room) {
            const res = await submitMonopolyAction(room.id, action, {
              authToken,
            });
            if (res.room) return setRoom(res.room);
            if (!res.offline) {
              if (res.error) {
                setActionError(res.error);
                if (isDice) setMotion((p) => ({ ...p, moving: false }));
              }
              return;
            }
            setIsOfflineMode(true);
          }
          setOfflineState(
            applyMonopolyAction(gameState, localPlayerId, action),
          );
        } catch (err: unknown) {
          if (isDice) setMotion((p) => ({ ...p, moving: false }));
          setActionError(
            err instanceof Error
              ? err.message
              : 'Không thể thực hiện hành động này.',
          );
        } finally {
          setSubmitting(false);
        }
      })();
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

  // Relaxed Cinematic Bot AI Runner (strictly gated on dice, hops, & card flow)
  useEffect(() => {
    if (
      !gameState ||
      gameState.phase === 'game_over' ||
      gameState.phase === 'lobby' ||
      submitting ||
      motion.moving ||
      cardFlow.stage !== 'idle'
    ) {
      return;
    }

    const expected = gameState.players.find(
      (p) => p.id === getExpectedActorId(gameState),
    );
    if (!expected || expected.playerType !== 'bot') return;
    if (!isOfflineMode && room && !isOnlineHost) return;

    const baseDelay =
      gameState.phase === 'card_reveal'
        ? choreoRef.current.botCardReady
          ? 180
          : scaledMs(1650, gameSpeed, reducedMotion, 900)
        : gameState.phase === 'auction' ||
            gameState.phase === 'jail_entry_confirm'
          ? Math.round(1400 * getGameSpeedMultiplier(gameSpeed))
          : BOT_DELAY[gameSpeed];
    const delay = Math.max(baseDelay, choreoRef.current.busyUntil - Date.now());

    const timer = setTimeout(() => {
      if (choreoRef.current.aiBusy) return;
      choreoRef.current.botCardReady = false;
      choreoRef.current.aiBusy = true;
      void (async () => {
        try {
          if (!isOfflineMode && room) {
            const res = await stepMonopolyAi(room.id, { authToken });
            if (res.room) return setRoom(res.room);
            if (!res.offline) return;
            setIsOfflineMode(true);
          }
          const stepped = stepBotOnce(gameState);
          if (stepped) setOfflineState(stepped.state);
        } finally {
          choreoRef.current.aiBusy = false;
        }
      })();
    }, delay);

    return () => clearTimeout(timer);
  }, [
    authToken,
    cardFlow.stage,
    gameSpeed,
    gameState,
    isOfflineMode,
    isOnlineHost,
    motion.moving,
    reducedMotion,
    room,
    submitting,
  ]);

  const gameEvents = gameState?.events;
  const recentEvents = useMemo(
    () => (gameEvents ? gameEvents.slice(-12) : []),
    [gameEvents],
  );
  const findPlayer = (id?: string | null) =>
    id ? gameState?.players.find((p) => p.id === id) : undefined;
  const expectedActorId = gameState ? getExpectedActorId(gameState) : null;
  const currentPlayer = gameState?.players[gameState.currentPlayerIndex];
  const expectedActor = findPlayer(expectedActorId);
  const localPlayer = findPlayer(localPlayerId);
  const buyTile =
    gameState?.phase === 'buy_decision' &&
    gameState.pendingBuyTileIndex !== null
      ? getTileSpec(gameState.pendingBuyTileIndex)
      : null;

  const isMyTurn = Boolean(
    localPlayerId && currentPlayer?.id === localPlayerId,
  );
  const isMyExpectedAction = Boolean(
    localPlayerId && expectedActorId === localPlayerId,
  );
  const isChoreographyBusy =
    motion.moving || ['scheduled', 'glow', 'roulette'].includes(cardFlow.stage);
  const canRollNow = Boolean(
    gameState?.phase === 'pre_roll' &&
      isMyExpectedAction &&
      !submitting &&
      !isChoreographyBusy,
  );
  const modalGateReady = Boolean(
    gameState && !motion.moving && cardFlow.stage === 'idle',
  );
  const pJail = gameState?.pendingJailEntry;
  const pTax = gameState?.pendingTaxChoice;
  const jailTurnKey = localPlayer
    ? `${gameState?.turnNumber}-${localPlayer.jailTurns}`
    : null;
  const jailEntryKey = pJail
    ? `${gameState?.turnNumber}-${pJail.playerId}-${pJail.source}-${pJail.cardId ?? ''}`
    : null;
  const taxChoiceKey = pTax
    ? `${gameState?.turnNumber}-${pTax.playerId}-${pTax.tileIndex}`
    : null;
  const showJailEntryConfirmModal =
    modalGateReady &&
    gameState?.phase === 'jail_entry_confirm' &&
    pJail?.playerId === localPlayerId &&
    dismissed.jailEntry !== jailEntryKey;
  const showTaxChoiceModal =
    modalGateReady &&
    gameState?.phase === 'tax_choice' &&
    pTax?.playerId === localPlayerId &&
    dismissed.tax !== taxChoiceKey;

  useEffect(() => {
    if (!showJailEntryConfirmModal || !jailEntryKey) return;
    if (choreoRef.current.lastJailConfirmSfxKey === jailEntryKey) return;
    choreoRef.current.lastJailConfirmSfxKey = jailEntryKey;
    playMonopolySfx('jail_confirm_prompt');
  }, [jailEntryKey, showJailEntryConfirmModal]);

  const handleCameraModeChange = useCallback(
    (nextMode: MonopolyCameraMode) => {
      setCameraMode(nextMode);
      writeStorage(CAMERA_KEY, nextMode);
      onCameraModePersist?.(nextMode);
    },
    [onCameraModePersist],
  );
  const handleGameSpeedChange = useCallback((nextSpeed: GameSpeed) => {
    setGameSpeed(nextSpeed);
    playMonopolySfx('ui_click');
    writeStorage(SPEED_KEY, nextSpeed);
  }, []);
  const handleQuickRoll = useCallback(() => {
    if (canRollNow) dispatchAction({ type: 'roll_dice' });
  }, [canRollNow, dispatchAction]);
  const handleSelectTile = useCallback((tileId: number) => {
    setSelectedTileId(tileId);
    setOpenDialogs((d) => ({ ...d, deed: true }));
  }, []);
  const openMyFirstDeed = useCallback(() => {
    const owned =
      gameState && localPlayerId
        ? getPlayerOwnedTiles(gameState, localPlayerId)
        : [];
    handleSelectTile(owned[0] ?? localPlayer?.position ?? 1);
  }, [gameState, handleSelectTile, localPlayer?.position, localPlayerId]);
  const handleLeave = useCallback(() => {
    if (room && !isOfflineMode) void leaveMonopolyRoom(room.id, { authToken });
    onLeaveToHub('lobby');
  }, [authToken, isOfflineMode, onLeaveToHub, room]);
  const handleOpenTrade = useCallback(
    () => setOpenDialogs((d) => ({ ...d, trade: true })),
    [],
  );
  const handleOpenModal = useCallback((target: ArenaModalTarget) => {
    if (target === 'liquidation')
      setOpenDialogs((d) => ({ ...d, trade: false }));
    else
      setDismissed((d) => ({
        ...d,
        [target]: target === 'victory' ? false : null,
      }));
  }, []);
  const handleDismissCardOverlayOnly = useCallback(() => {
    clearTimers(CARD_TIMERS);
    choreoRef.current.activeCard = null;
    setCardFlow(IDLE_CARD_FLOW);
  }, [clearTimers]);
  const handleDismissBoardCardOverlay = useCallback(() => {
    const wasOpp =
      choreoRef.current.activeCard &&
      choreoRef.current.activeCard.playerId !== localPlayerId;
    handleDismissCardOverlayOnly();
    if (wasOpp) choreoRef.current.botCardReady = true;
    if (gameState?.phase === 'card_reveal' && isMyExpectedAction) {
      dispatchAction({ type: 'acknowledge_card' });
    }
  }, [
    dispatchAction,
    gameState?.phase,
    handleDismissCardOverlayOnly,
    isMyExpectedAction,
    localPlayerId,
  ]);

  if (
    room &&
    (room.status === 'waiting' || !gameState || gameState.phase === 'lobby')
  ) {
    return (
      <MonopolyWaitingView
        room={room}
        localPlayerId={localPlayerId}
        starting={startingRoom}
        actionError={actionError}
        onStartGame={() => {
          if (startingRoom) return;
          setStartingRoom(true);
          setActionError(null);
          void startMonopolyRoom(room.id, { authToken }).then((res) => {
            if (res.room) setRoom(res.room);
            else if (res.error) setActionError(res.error);
            setStartingRoom(false);
          });
        }}
        onLeaveRoom={handleLeave}
      />
    );
  }

  if (!gameState) return null;

  const hasLocalDebt = Boolean(
    localPlayerId && gameState.pendingDebt?.debtorId === localPlayerId,
  );
  const hasLocalMortgageTransfer = Boolean(
    localPlayerId &&
      gameState.pendingMortgageTransfers.some(
        (t) => t.playerId === localPlayerId,
      ),
  );
  const canManageAssets = Boolean(
    localPlayer &&
      !localPlayer.bankrupt &&
      gameState.phase !== 'auction' &&
      gameState.phase !== 'game_over' &&
      (isMyTurn || (gameState.phase === 'debt_resolution' && hasLocalDebt)),
  );
  const showTradeModal =
    openDialogs.trade ||
    Boolean(
      localPlayerId &&
        gameState.activeTrade?.status === 'pending' &&
        gameState.activeTrade.toPlayerId === localPlayerId,
    );

  const dismiss = (patch: Partial<typeof INITIAL_DISMISSED>) =>
    setDismissed((d) => ({ ...d, ...patch }));
  const closeDialog = (key: 'deed' | 'trade') =>
    setOpenDialogs((d) => ({ ...d, [key]: false }));
  const modalCommon = {
    gameState,
    localPlayerId,
    submitting,
    onAction: dispatchAction,
  };
  const sharedCtaProps = {
    gameState,
    localPlayer,
    currentPlayer,
    expectedActor,
    isMyExpectedAction,
    buyTile,
    hasLocalDebt,
    hasLocalMortgageTransfer,
    submitting,
    isChoreographyBusy,
    onAction: dispatchAction,
    onOpenModal: handleOpenModal,
    onDismissCardOverlay: handleDismissCardOverlayOnly,
  };

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <MonopolyArenaHeader
        gameState={gameState}
        isOfflineMode={isOfflineMode}
        gameSpeed={gameSpeed}
        muted={muted}
        onGameSpeedChange={handleGameSpeedChange}
        onToggleMute={() => setMuted(toggleMonopolySfxMuted())}
        onLeave={handleLeave}
      />

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200"
        >
          {actionError}
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <MonopolyPlayerRail
          gameState={gameState}
          currentPlayerId={currentPlayer?.id ?? null}
          localPlayerId={localPlayerId}
          onSelectTile={handleSelectTile}
        />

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
              isRollingDice={motion.rolling}
              diceRollNonce={motion.nonce}
              cameraMode={cameraMode}
              onCameraModeChange={handleCameraModeChange}
              onQuickRoll={handleQuickRoll}
              canRoll={canRollNow}
              reducedMotion={reducedMotion}
              gameSpeed={gameSpeed}
              cardSpotlight={cardFlow.spotlight}
            />
          </div>
        </section>

        <MonopolyTacticalPanel
          {...sharedCtaProps}
          onSelectTile={handleSelectTile}
          onOpenTrade={handleOpenTrade}
          onOpenMyDeeds={openMyFirstDeed}
        />
      </div>

      <MonopolyMobileActionBar
        {...sharedCtaProps}
        onOpenTrade={handleOpenTrade}
        onOpenMyDeeds={openMyFirstDeed}
      />

      <CardFlipOverlay
        card={cardFlow.overlay}
        sentiment={
          cardFlow.overlay?.sentiment ?? cardFlow.overlay?.card.sentiment
        }
        isLocalPlayer={Boolean(
          cardFlow.overlay && cardFlow.overlay.playerId === localPlayerId,
        )}
        gameSpeed={gameSpeed}
        onRouletteComplete={handleCardRouletteComplete}
        onDismiss={handleDismissBoardCardOverlay}
      />

      {openDialogs.deed ? (
        <TitleDeedModal
          {...modalCommon}
          open
          tileIndex={selectedTileId}
          canManageAssets={canManageAssets}
          onSelectTile={setSelectedTileId}
          onClose={() => closeDialog('deed')}
        />
      ) : null}
      {showJailEntryConfirmModal ? (
        <JailEntryConfirmModal
          {...modalCommon}
          open
          onClose={() => dismiss({ jailEntry: jailEntryKey })}
        />
      ) : null}
      {showTaxChoiceModal ? (
        <TaxChoiceModal
          {...modalCommon}
          open
          onClose={() => dismiss({ tax: taxChoiceKey })}
        />
      ) : null}
      {gameState.phase === 'jail_decision' &&
      isMyExpectedAction &&
      dismissed.jail !== jailTurnKey ? (
        <JailModal
          {...modalCommon}
          open
          onClose={() => dismiss({ jail: jailTurnKey })}
        />
      ) : null}

      <Suspense fallback={null}>
        {gameState.phase === 'auction' && gameState.activeAuction !== null ? (
          <LazyAuctionModal {...modalCommon} open />
        ) : null}
        {showTradeModal ? (
          <LazyTradeModal
            {...modalCommon}
            open
            onClose={() => closeDialog('trade')}
          />
        ) : null}
        {modalGateReady &&
        !openDialogs.trade &&
        (hasLocalDebt || hasLocalMortgageTransfer) ? (
          <LazyLiquidationModal
            {...modalCommon}
            open
            onOpenTrade={handleOpenTrade}
          />
        ) : null}
        {gameState.phase === 'game_over' && !dismissed.victory ? (
          <LazyVictorySummaryModal
            open
            gameState={gameState}
            localPlayerId={localPlayerId}
            isGuestViewer={isGuestViewer}
            onPlayAgain={onPlayAgain}
            onGoLeaderboard={() => onLeaveToHub('leaderboard')}
            onClose={() => dismiss({ victory: true })}
          />
        ) : null}
      </Suspense>
    </div>
  );
}

export default MonopolyGameShell;
