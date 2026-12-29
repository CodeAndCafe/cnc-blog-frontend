'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import '@/styles/minigame-gunny.css';

import {
  leaveGunnyRoom,
  openGunnyRoomStream,
  stepGunnyAI,
  submitGunnyAction,
} from '@/lib/minigame/gunny/api';
import {
  applyGunnyAction,
  computeGunnyMatchSummary,
  createGunnyMatch,
  stepGunnyBotOrBoss,
} from '@/lib/minigame/gunny/engine';
import {
  isGunnySfxMuted,
  playGunnySfx,
  toggleGunnySfxMuted,
} from '@/lib/minigame/gunny/soundFx';
import type {
  AvatarId,
  BossId,
  GunnyAction,
  GunnyGameState,
  GunnyMatchFinishSummary,
  ItemId,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

import { GunnyArmoryModal } from '@/components/minigame/gunny/GunnyArmoryModal';
import { GunnyCanvas } from '@/components/minigame/gunny/GunnyCanvas';
import {
  GunnyBottomConsole,
  GunnyTopBar,
} from '@/components/minigame/gunny/GunnyHud';
import { GunnyRulesModal } from '@/components/minigame/gunny/GunnyRulesModal';
import { GunnyVictoryModal } from '@/components/minigame/gunny/GunnyVictoryModal';

export interface GunnyGameShellProps {
  mode: 'solo_pvp' | 'boss_raid' | 'online_pvp';
  initialState?: GunnyGameState;
  roomId?: string;
  roomCode?: string;
  myPlayerId?: string;
  mapId: MapId;
  bossId?: BossId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  teamSize?: 1 | 2;
  botDifficulty?: 'easy' | 'medium' | 'hard';
  playerName: string;
  isGuest: boolean;
  onExit: () => void;
  onMatchFinished?: (summary: GunnyMatchFinishSummary) => void;
}

const HOTKEY_ITEM_MAP: Record<string, ItemId> = {
  Digit1: 'add_two',
  Digit2: 'add_one',
  Digit3: 'triple',
  Digit4: 'dmg_50',
  Digit5: 'dmg_40',
  Digit6: 'dmg_30',
  Digit7: 'dmg_20',
  Digit8: 'dmg_10',
  KeyF: 'fly',
  KeyG: 'frost',
  KeyH: 'heal',
  KeyR: 'hide',
  KeyT: 'guide',
  KeyX: 'pierce',
  KeyC: 'no_hole',
  KeyV: 'vane',
};

export function GunnyGameShell(props: GunnyGameShellProps) {
  const {
    mode,
    initialState,
    roomId,
    roomCode,
    myPlayerId,
    mapId,
    bossId,
    weaponId,
    avatarId,
    teamSize = 1,
    botDifficulty = 'medium',
    playerName,
    isGuest,
    onExit,
    onMatchFinished,
  } = props;

  const isOnlineBacked = Boolean(roomId);
  const [isOffline, setIsOffline] = useState<boolean>(!isOnlineBacked);
  const [gameState, setGameState] = useState<GunnyGameState>(
    () =>
      initialState ??
      createGunnyMatch({
        mode,
        mapId,
        bossId,
        playerName,
        playerId: myPlayerId || 'player_1',
        isGuest,
        weaponId,
        avatarId,
        teamSize,
        botDifficulty,
      }),
  );

  const myActorId = useMemo(() => {
    if (myPlayerId && gameState.actors.some((a) => a.id === myPlayerId)) {
      return myPlayerId;
    }
    const human = gameState.actors.find((a) => a.team === 1 && !a.isBot);
    return human?.id ?? gameState.actors[0]?.id ?? 'player_1';
  }, [gameState.actors, myPlayerId]);

  const myActor = useMemo(
    () => gameState.actors.find((a) => a.id === myActorId) ?? null,
    [gameState.actors, myActorId],
  );
  const activeActor = useMemo(
    () => gameState.actors.find((a) => a.id === gameState.activeActorId) ?? null,
    [gameState.actors, gameState.activeActorId],
  );
  const isMyTurn =
    gameState.phase === 'aiming' && gameState.activeActorId === myActorId;

  const [isReplayPlaying, setIsReplayPlaying] = useState(false);
  const [aimAngle, setAimAngle] = useState<number>(() => {
    const w = GUNNY_WEAPONS[weaponId];
    return Math.round((w.minAngle + w.maxAngle) / 2);
  });
  const [aimPower, setAimPower] = useState<number>(0);
  const [isCharging, setIsCharging] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => isGunnySfxMuted());
  const [overviewMode, setOverviewMode] = useState<boolean>(false);
  const [armoryOpen, setArmoryOpen] = useState<boolean>(false);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [windPulse, setWindPulse] = useState<boolean>(false);
  const [turnRemainingSec, setTurnRemainingSec] = useState<number>(20);
  const [victorySummary, setVictorySummary] =
    useState<GunnyMatchFinishSummary | null>(null);

  const busyActionRef = useRef(false);
  const finishedReportedRef = useRef<string | null>(null);
  const chargeRef = useRef({
    active: false,
    power: 0,
    dir: 1 as 1 | -1,
    lastTs: 0,
    lastTickStep: -1,
    rafId: 0,
  });
  const turnStartMsRef = useRef<number>(Date.now());
  const prevWindRef = useRef<number>(gameState.windTenths);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Pulse wind gauge & play subtle wind cue when wind changes
  useEffect(() => {
    if (gameState.windTenths !== prevWindRef.current) {
      prevWindRef.current = gameState.windTenths;
      setWindPulse(true);
      playGunnySfx('wind_shift');
      const t = setTimeout(() => setWindPulse(false), 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [gameState.windTenths]);

  // Clamp angle whenever myActor's weapon changes
  useEffect(() => {
    if (!myActor) return;
    const w = GUNNY_WEAPONS[myActor.weaponId];
    setAimAngle((prev) => Math.max(w.minAngle, Math.min(w.maxAngle, prev)));
  }, [myActor]);

  // Subscribe to online room SSE when roomId is present
  useEffect(() => {
    if (!roomId || isOffline) return;
    const unsubscribe = openGunnyRoomStream(roomId, {
      onRoomUpdate: (room) => {
        if (room.gameState) {
          setGameState(room.gameState);
        }
      },
      onError: (msg) => {
        showToast(msg);
      },
    });
    return unsubscribe;
  }, [roomId, isOffline, showToast]);

  // Dispatch player action (Online REST with seamless Solo Offline fallback)
  const dispatchAction = useCallback(
    async (action: GunnyAction) => {
      if (busyActionRef.current) return;
      if (gameState.phase !== 'aiming') return;

      if (roomId && !isOffline) {
        busyActionRef.current = true;
        try {
          const res = await submitGunnyAction(roomId, action);
          if (res.room?.gameState) {
            setGameState(res.room.gameState);
          } else if (res.offline && mode !== 'online_pvp') {
            setIsOffline(true);
            showToast('Mất kết nối máy chủ, chuyển sang đấu Offline mượt mà!');
            setGameState((prev) => {
              const local = applyGunnyAction(prev, action, myActorId);
              if (!local.ok && local.error) showToast(local.error);
              return local.state;
            });
          } else if (res.error) {
            showToast(res.error);
          }
        } finally {
          busyActionRef.current = false;
        }
        return;
      }

      setGameState((prev) => {
        const res = applyGunnyAction(prev, action, myActorId);
        if (!res.ok && res.error) {
          showToast(res.error);
        }
        return res.state;
      });
    },
    [gameState.phase, isOffline, mode, myActorId, roomId, showToast],
  );

  // Stop charging & fire
  const stopChargeAndFire = useCallback(() => {
    const ch = chargeRef.current;
    if (!ch.active) return;
    ch.active = false;
    cancelAnimationFrame(ch.rafId);
    setIsCharging(false);
    const power = Math.max(4, Math.min(100, Math.round(ch.power)));
    const elapsedSec = Math.round((Date.now() - turnStartMsRef.current) / 1000);
    setAimPower(power);
    void dispatchAction({
      type: 'fire',
      angle: aimAngle,
      power,
      facing: myActor?.facing ?? 1,
      turnSecondsUsed: elapsedSec,
    });
  }, [aimAngle, dispatchAction, myActor?.facing]);

  // Start charging smoothly at 60 FPS
  const startCharge = useCallback(() => {
    if (!isMyTurn || isReplayPlaying || gameState.phase !== 'aiming') return;
    const ch = chargeRef.current;
    if (ch.active) return;
    ch.active = true;
    ch.power = 2;
    ch.dir = 1;
    ch.lastTs = performance.now();
    ch.lastTickStep = -1;
    setIsCharging(true);
    setAimPower(2);

    const tick = (now: number) => {
      if (!ch.active) return;
      const dt = Math.min(0.05, Math.max(0.004, (now - ch.lastTs) / 1000));
      ch.lastTs = now;
      ch.power += ch.dir * 72 * dt;
      if (ch.power >= 100) {
        ch.power = 100;
        ch.dir = -1;
      } else if (ch.power <= 1) {
        ch.power = 1;
        ch.dir = 1;
      }
      setAimPower(ch.power);
      const stepBucket = Math.floor(ch.power / 7);
      if (stepBucket !== ch.lastTickStep) {
        ch.lastTickStep = stepBucket;
        playGunnySfx('charge_tick', { progress: ch.power / 100 });
      }
      ch.rafId = requestAnimationFrame(tick);
    };
    ch.rafId = requestAnimationFrame(tick);
  }, [gameState.phase, isMyTurn, isReplayPlaying]);

  useEffect(() => {
    const ch = chargeRef.current;
    return () => {
      ch.active = false;
      cancelAnimationFrame(ch.rafId);
    };
  }, []);

  const handleWalk = useCallback(
    (direction: -1 | 1) => {
      if (!isMyTurn || isReplayPlaying) return;
      playGunnySfx('walk_step');
      void dispatchAction({ type: 'move', direction, steps: 6 });
    },
    [dispatchAction, isMyTurn, isReplayPlaying],
  );

  const handleAdjustAngle = useCallback(
    (delta: number) => {
      if (!myActor || !isMyTurn || isReplayPlaying) return;
      const w = GUNNY_WEAPONS[myActor.weaponId];
      setAimAngle((prev) =>
        Math.max(w.minAngle, Math.min(w.maxAngle, prev + delta)),
      );
    },
    [isMyTurn, isReplayPlaying, myActor],
  );

  const handleUseItem = useCallback(
    (itemId: ItemId) => {
      if (!isMyTurn || isReplayPlaying) return;
      playGunnySfx(itemId === 'heal' ? 'heal_chime' : 'item_use');
      void dispatchAction({ type: 'use_item', itemId });
    },
    [dispatchAction, isMyTurn, isReplayPlaying],
  );

  const handleTogglePow = useCallback(() => {
    if (!isMyTurn || isReplayPlaying) return;
    playGunnySfx('pow_roar');
    void dispatchAction({ type: 'toggle_pow' });
  }, [dispatchAction, isMyTurn, isReplayPlaying]);

  const handleSkipTurn = useCallback(() => {
    if (!isMyTurn || isReplayPlaying) return;
    playGunnySfx('ui_click');
    const elapsedSec = Math.round((Date.now() - turnStartMsRef.current) / 1000);
    void dispatchAction({ type: 'skip', turnSecondsUsed: elapsedSec });
  }, [dispatchAction, isMyTurn, isReplayPlaying]);

  // Desktop keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (armoryOpen || rulesOpen || victorySummary) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'KeyM') {
        const next = toggleGunnySfxMuted();
        setMuted(next);
        return;
      }
      if (!isMyTurn || isReplayPlaying) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) startCharge();
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        handleAdjustAngle(1);
        return;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        handleAdjustAngle(-1);
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        handleWalk(-1);
        return;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        handleWalk(1);
        return;
      }
      if (e.code === 'KeyB') {
        e.preventDefault();
        handleTogglePow();
        return;
      }
      if (e.code === 'KeyP') {
        e.preventDefault();
        handleSkipTurn();
        return;
      }
      const mappedItem = HOTKEY_ITEM_MAP[e.code];
      if (mappedItem && !e.repeat) {
        e.preventDefault();
        handleUseItem(mappedItem);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && chargeRef.current.active) {
        e.preventDefault();
        stopChargeAndFire();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    armoryOpen,
    handleAdjustAngle,
    handleSkipTurn,
    handleTogglePow,
    handleUseItem,
    handleWalk,
    isMyTurn,
    isReplayPlaying,
    rulesOpen,
    startCharge,
    stopChargeAndFire,
    victorySummary,
  ]);

  // Turn countdown timer (resets each turn, pauses during shot replay)
  useEffect(() => {
    turnStartMsRef.current = Date.now();
    setTurnRemainingSec(gameState.turnTimeLimitSec || 20);
  }, [gameState.turnNumber, gameState.activeActorId, gameState.turnTimeLimitSec]);

  useEffect(() => {
    if (gameState.phase !== 'aiming' || isReplayPlaying) return;
    const timer = setInterval(() => {
      setTurnRemainingSec((prev) => {
        if (prev <= 1) {
          if (isMyTurn && isOffline && !chargeRef.current.active) {
            void dispatchAction({ type: 'skip', turnSecondsUsed: 20 });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [dispatchAction, gameState.phase, isMyTurn, isOffline, isReplayPlaying]);

  // Bot & Boss automatic turn execution after replay finishes
  useEffect(() => {
    if (gameState.phase !== 'aiming' || isReplayPlaying) return;
    if (!activeActor || !activeActor.isBot) return;

    const timer = setTimeout(async () => {
      if (roomId && !isOffline) {
        const res = await stepGunnyAI(roomId);
        if (res.room?.gameState) {
          setGameState(res.room.gameState);
          return;
        }
        if (res.offline && mode !== 'online_pvp') {
          setIsOffline(true);
        } else {
          return;
        }
      }
      setGameState((prev) => stepGunnyBotOrBoss(prev).state);
    }, 680);

    return () => clearTimeout(timer);
  }, [activeActor, gameState.phase, gameState.turnNumber, isOffline, isReplayPlaying, mode, roomId]);

  // Show Victory Modal & report match summary once final replay completes
  useEffect(() => {
    if (gameState.phase !== 'finished' || isReplayPlaying) return;
    if (finishedReportedRef.current === gameState.matchId) return;
    finishedReportedRef.current = gameState.matchId;

    const summary = computeGunnyMatchSummary(gameState, myActorId, isOffline);
    setVictorySummary(summary);
    playGunnySfx(summary.won ? 'victory_fanfare' : 'defeat_horn');
    onMatchFinished?.(summary);
  }, [gameState, isOffline, isReplayPlaying, myActorId, onMatchFinished]);

  const handlePlayAgain = useCallback(() => {
    if (roomId && !isOffline && mode === 'online_pvp') {
      onExit();
      return;
    }
    finishedReportedRef.current = null;
    setVictorySummary(null);
    setAimPower(0);
    setGameState(
      createGunnyMatch({
        mode: mode === 'online_pvp' ? 'solo_pvp' : mode,
        mapId,
        bossId,
        playerName,
        playerId: myPlayerId || 'player_1',
        isGuest,
        weaponId,
        avatarId,
        teamSize,
        botDifficulty,
      }),
    );
  }, [
    avatarId,
    bossId,
    botDifficulty,
    isGuest,
    isOffline,
    mapId,
    mode,
    myPlayerId,
    onExit,
    playerName,
    roomId,
    teamSize,
    weaponId,
  ]);

  const handleExit = useCallback(() => {
    if (roomId && !isOffline) {
      void leaveGunnyRoom(roomId);
    }
    onExit();
  }, [isOffline, onExit, roomId]);

  return (
    <div className='gn-shell'>
      <GunnyTopBar
        gameState={gameState}
        turnRemainingSec={turnRemainingSec}
        isOffline={isOffline}
        roomCode={roomCode}
        muted={muted}
        overviewMode={overviewMode}
        windChangedPulse={windPulse}
        onToggleMute={() => setMuted(toggleGunnySfxMuted())}
        onToggleOverview={() => setOverviewMode((v) => !v)}
        onOpenArmory={() => setArmoryOpen(true)}
        onOpenRules={() => setRulesOpen(true)}
        onExit={handleExit}
      />

      <div className='gn-stage-wrap'>
        <GunnyCanvas
          gameState={gameState}
          myActorId={myActorId}
          aimAngle={aimAngle}
          aimPower={aimPower}
          isCharging={isCharging}
          overviewMode={overviewMode}
          onReplayPlayingChange={setIsReplayPlaying}
        />
        {toastMsg ? (
          <div className='gn-toast' role='status'>
            {toastMsg}
          </div>
        ) : null}
      </div>

      <GunnyBottomConsole
        gameState={gameState}
        myActor={myActor}
        activeActor={activeActor}
        isMyTurn={isMyTurn}
        isReplayPlaying={isReplayPlaying}
        aimAngle={aimAngle}
        aimPower={aimPower}
        isCharging={isCharging}
        onWalk={handleWalk}
        onAdjustAngle={handleAdjustAngle}
        onStartCharge={startCharge}
        onReleaseFire={stopChargeAndFire}
        onUseItem={handleUseItem}
        onTogglePow={handleTogglePow}
        onSkipTurn={handleSkipTurn}
      />

      <GunnyArmoryModal
        open={armoryOpen}
        equippedWeaponId={myActor?.weaponId ?? weaponId}
        onClose={() => setArmoryOpen(false)}
      />

      <GunnyRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      <GunnyVictoryModal
        open={Boolean(victorySummary)}
        summary={victorySummary}
        onPlayAgain={handlePlayAgain}
        onBackToHub={handleExit}
      />
    </div>
  );
}

export default GunnyGameShell;
