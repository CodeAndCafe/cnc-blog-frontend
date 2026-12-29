'use client';

import { useEffect, useRef, useState } from 'react';

import {
  type KittensActionPayload,
  type KittensMatchState,
  playKittensSfx,
  stepKittensAi,
  stepKittensAiTurn,
  toggleKittensSfxMuted,
} from '@/lib/minigame/kittens';

export interface UseKittensArenaEffectsOptions {
  matchState: KittensMatchState;
  setMatchState: React.Dispatch<React.SetStateAction<KittensMatchState>>;
  myActorId: string;
  roomId?: string;
  authToken?: string;
  isOffline: boolean;
  setIsOffline: React.Dispatch<React.SetStateAction<boolean>>;
  isSoloAiRoom: boolean;
  busy: boolean;
  canPlayNope: boolean;
  canPassNope: boolean;
  dispatchAction: (payload: KittensActionPayload) => Promise<void>;
  onMatchFinished?: () => void;
  onDrawCard: () => void;
  onPlayNope: () => void;
  onPassNope: () => void;
  onToggleSort: () => void;
  onToggleMute: (nextMuted: boolean) => void;
  onEscape: () => void;
}

export function useKittensArenaEffects({
  matchState,
  setMatchState,
  myActorId,
  roomId,
  authToken,
  isOffline,
  setIsOffline,
  isSoloAiRoom,
  busy,
  canPlayNope,
  canPassNope,
  dispatchAction,
  onMatchFinished,
  onDrawCard,
  onPlayNope,
  onPassNope,
  onToggleSort,
  onToggleMute,
  onEscape,
}: UseKittensArenaEffectsOptions) {
  const turnLimitSec = matchState.rules.turnTimeoutSec || 20;
  const [turnRemainingSec, setTurnRemainingSec] =
    useState<number>(turnLimitSec);
  const [nopeRemainingMs, setNopeRemainingMs] = useState<number>(
    matchState.rules.nopeWindowMs || 4_000,
  );

  const prevCalloutSeqRef = useRef(matchState.lastCallout?.seq ?? 0);
  const prevPhaseRef = useRef(matchState.phase);
  const finishedReportedRef = useRef<string | null>(null);
  const nopeResolveKeyRef = useRef<string | null>(null);

  // Sound FX & match-over callback sync
  useEffect(() => {
    const callout = matchState.lastCallout;
    if (callout && callout.seq !== prevCalloutSeqRef.current) {
      prevCalloutSeqRef.current = callout.seq;
      switch (callout.kind) {
        case 'nope':
        case 'noped':
          playKittensSfx('nope_horn', {
            intensity: Math.max(1, matchState.pendingAction?.nopeCount ?? 1),
          });
          break;
        case 'yup':
          playKittensSfx('yup_chime', {
            intensity: Math.max(1, matchState.pendingAction?.nopeCount ?? 2),
          });
          break;
        case 'defuse':
        case 'defused':
          playKittensSfx('defuse_laser');
          break;
        case 'explode':
        case 'kaboom':
        case 'catomic':
        case 'catomic_bomb':
          playKittensSfx('nuclear_boom');
          break;
        case 'implode':
        case 'imploded':
        case 'imploding_armed':
          playKittensSfx('implosion_vortex');
          break;
        case 'future':
        case 'see_future':
        case 'alter_future':
          playKittensSfx('future_shimmer');
          break;
        case 'shuffle':
          playKittensSfx('shuffle_riffle');
          break;
        case 'combo':
        case 'pair':
        case 'triple':
        case 'five':
          playKittensSfx('cat_meow');
          break;
        default:
          playKittensSfx('card_flick');
          break;
      }
    }

    if (
      matchState.phase !== prevPhaseRef.current &&
      matchState.phase === 'match_over'
    ) {
      playKittensSfx(
        matchState.winnerId === myActorId ? 'victory_fanfare' : 'defeat_horn',
      );
      if (finishedReportedRef.current !== matchState.matchId) {
        finishedReportedRef.current = matchState.matchId;
        onMatchFinished?.();
      }
    }
    prevPhaseRef.current = matchState.phase;
  }, [
    matchState.lastCallout,
    matchState.matchId,
    matchState.pendingAction?.nopeCount,
    matchState.phase,
    matchState.winnerId,
    myActorId,
    onMatchFinished,
  ]);

  // Smooth Nope countdown & auto-resolution
  useEffect(() => {
    if (matchState.phase !== 'nope_window' || !matchState.pendingAction) {
      nopeResolveKeyRef.current = null;
      return;
    }
    const deadlineMs = matchState.pendingAction.deadlineMs;
    const stackKey = `${matchState.pendingAction.id}_${matchState.pendingAction.nopeCount}`;

    const tick = () => {
      const rem = Math.max(0, deadlineMs - Date.now());
      setNopeRemainingMs(rem);
      if (rem === 0 && nopeResolveKeyRef.current !== stackKey) {
        nopeResolveKeyRef.current = stackKey;
        void dispatchAction({ action: 'resolve_nope' });
      }
    };

    tick();
    const interval = setInterval(tick, 100);
    return () => clearInterval(interval);
  }, [dispatchAction, matchState.pendingAction, matchState.phase]);

  // Automatic AI Pacing Loop (Local Offline + Online AI seats)
  useEffect(() => {
    if (matchState.phase === 'match_over') return;

    const currentActor = matchState.players.find(
      (p) => p.id === matchState.currentPlayerId,
    );
    const pendingActor = matchState.players.find(
      (p) => p.id === (matchState.pendingActorId ?? matchState.currentPlayerId),
    );
    const pendingTarget = matchState.players.find(
      (p) => p.id === matchState.pendingTargetId,
    );

    const aiNeedsToAct =
      (matchState.phase === 'waiting_turn' && Boolean(currentActor?.isAi)) ||
      (matchState.phase === 'awaiting_favor_give' &&
        Boolean(pendingTarget?.isAi)) ||
      ((matchState.phase === 'awaiting_defuse_place' ||
        matchState.phase === 'awaiting_imploding_place' ||
        matchState.phase === 'awaiting_alter_future' ||
        matchState.phase === 'awaiting_bury_place') &&
        Boolean(pendingActor?.isAi)) ||
      (matchState.phase === 'nope_window' &&
        Boolean(
          matchState.pendingAction &&
            matchState.players.some(
              (p) =>
                p.alive &&
                p.isAi &&
                p.id !== matchState.pendingAction?.lastInterrupterId &&
                !matchState.pendingAction?.passedActorIds.includes(p.id),
            ),
        ));

    if (!aiNeedsToAct) return;

    const delayMs = matchState.phase === 'nope_window' ? 620 : 820;
    const timer = setTimeout(async () => {
      if (roomId && !isOffline) {
        const res = await stepKittensAi(roomId, { authToken });
        if (res.room?.gameState) {
          setMatchState(res.room.gameState);
          return;
        }
        if (res.offline && isSoloAiRoom) {
          setIsOffline(true);
        } else {
          return;
        }
      }
      setMatchState((prev) => {
        const step = stepKittensAiTurn(prev);
        return step.acted ? step.state : prev;
      });
    }, delayMs);

    return () => clearTimeout(timer);
  }, [
    authToken,
    isOffline,
    isSoloAiRoom,
    matchState.currentPlayerId,
    matchState.discardCount,
    matchState.pendingAction,
    matchState.pendingActorId,
    matchState.pendingTargetId,
    matchState.phase,
    matchState.players,
    matchState.turnNumber,
    matchState.turnsRemaining,
    roomId,
    setIsOffline,
    setMatchState,
  ]);

  // Turn countdown timer with urgent fuse tick audio
  useEffect(() => {
    setTurnRemainingSec(turnLimitSec);
  }, [
    matchState.turnNumber,
    matchState.turnsRemaining,
    matchState.currentPlayerId,
    matchState.phase,
    turnLimitSec,
  ]);

  useEffect(() => {
    if (
      matchState.phase === 'match_over' ||
      matchState.phase === 'nope_window'
    ) {
      return;
    }
    const timer = setInterval(() => {
      setTurnRemainingSec((prev) => {
        if (prev <= 4 && prev > 1 && matchState.currentPlayerId === myActorId) {
          playKittensSfx('fuse_tick', { intensity: 5 - prev });
        }
        if (prev <= 1) {
          if (
            isOffline &&
            matchState.currentPlayerId === myActorId &&
            matchState.phase === 'waiting_turn'
          ) {
            void dispatchAction({ action: 'draw_card' });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [
    dispatchAction,
    isOffline,
    matchState.currentPlayerId,
    matchState.phase,
    myActorId,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Escape') {
        onEscape();
        return;
      }
      if (e.code === 'KeyM') {
        onToggleMute(toggleKittensSfxMuted());
        return;
      }
      if (e.code === 'KeyS') {
        onToggleSort();
        return;
      }
      if (e.code === 'KeyN' && canPlayNope && !busy) {
        onPlayNope();
        return;
      }
      if (e.code === 'KeyP' && canPassNope && !busy) {
        onPassNope();
        return;
      }
      if (
        e.code === 'KeyD' &&
        matchState.currentPlayerId === myActorId &&
        matchState.phase === 'waiting_turn' &&
        !busy
      ) {
        onDrawCard();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    busy,
    canPassNope,
    canPlayNope,
    matchState.currentPlayerId,
    matchState.phase,
    myActorId,
    onDrawCard,
    onEscape,
    onPassNope,
    onPlayNope,
    onToggleMute,
    onToggleSort,
  ]);

  return {
    turnLimitSec,
    turnRemainingSec,
    nopeRemainingMs,
    resetFinishedReport: () => {
      finishedReportedRef.current = null;
    },
  };
}
