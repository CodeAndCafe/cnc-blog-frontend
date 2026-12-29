'use client';

import {
  BookOpen,
  LogOut,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import '@/styles/minigame-uno.css';

import { useTranslation } from '@/lib/i18n/engine';
import { stepUnoAiTurn } from '@/lib/minigame/uno/aiBot';
import {
  leaveUnoRoom,
  sendUnoAction,
  stepUnoAi,
  subscribeUnoRoomStream,
} from '@/lib/minigame/uno/api';
import { UNO_MODES } from '@/lib/minigame/uno/decks';
import {
  applyUnoAction,
  createUnoMatch,
  getJumpInCardIds,
  getPlayableCardIds,
} from '@/lib/minigame/uno/engine';
import {
  isUnoSfxMuted,
  playUnoSfx,
  toggleUnoSfxMuted,
} from '@/lib/minigame/uno/soundFx';
import type {
  UnoActionPayload,
  UnoActiveColor,
  UnoCard,
  UnoChallengeResult,
  UnoEmoteId,
  UnoLocalLaunchConfig,
  UnoMatchState,
  UnoSortMode,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

import {
  UnoBluffProofBanner,
  UnoChallengeModal,
  UnoColorPickerModal,
  UnoDrawnDecisionBar,
  UnoInMatchRulesDrawer,
  UnoScoreboardModal,
  UnoSwapTargetModal,
} from '@/components/minigame/uno/UnoModals';
import { UnoTableStage } from '@/components/minigame/uno/UnoTableStage';

export interface UnoGameShellProps {
  initialState?: UnoMatchState;
  localConfig?: UnoLocalLaunchConfig;
  roomId?: string;
  roomCode?: string;
  isSoloAiRoom?: boolean;
  myPlayerId?: string;
  authToken?: string;
  onExit: () => void;
  onMatchFinished?: () => void;
}

export function UnoGameShell({
  initialState,
  localConfig,
  roomId,
  roomCode,
  isSoloAiRoom = false,
  myPlayerId,
  authToken,
  onExit,
  onMatchFinished,
}: UnoGameShellProps) {
  const { t } = useTranslation();

  const isOnlineBacked = Boolean(roomId);
  const [isOffline, setIsOffline] = useState<boolean>(!isOnlineBacked);
  const [matchState, setMatchState] = useState<UnoMatchState>(() => {
    if (initialState) return initialState;
    return createUnoMatch(
      localConfig ?? {
        mode: 'classic',
        playerCount: 4,
        aiDifficulty: 'medium',
        tableTheme: 'emerald',
        avatarId: 'fox',
        playerName: 'Bài Thủ',
        targetScore: 0,
        turnTimeoutSec: 20,
      },
    );
  });

  const myActorId = useMemo(() => {
    if (myPlayerId && matchState.players.some((p) => p.id === myPlayerId)) {
      return myPlayerId;
    }
    const human = matchState.players.find((p) => !p.isAi);
    return human?.id ?? matchState.players[0]?.id ?? 'p1';
  }, [matchState.players, myPlayerId]);

  const [sortMode, setSortMode] = useState<UnoSortMode>('color');
  const [muted, setMuted] = useState<boolean>(() => isUnoSfxMuted());
  const [rulesOpen, setRulesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [proofBanner, setProofBanner] = useState<UnoChallengeResult | null>(
    null,
  );
  const [turnRemainingSec, setTurnRemainingSec] = useState<number>(
    matchState.rules.turnTimeoutSec || 20,
  );

  const busyRef = useRef(false);
  const prevCalloutSeqRef = useRef(matchState.lastCallout?.seq ?? 0);
  const prevChallengeSeqRef = useRef(matchState.lastChallengeResult?.seq ?? 0);
  const prevRoundRef = useRef(matchState.roundNumber);
  const prevPhaseRef = useRef(matchState.phase);
  const finishedReportedRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  // Initial riffle sound & scroll arena cleanly into view (especially on 390px mobile)
  useEffect(() => {
    playUnoSfx('deal_riffle');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  // Subscribe to online SSE stream when roomId is present
  useEffect(() => {
    if (!roomId || isOffline) return;
    return subscribeUnoRoomStream(roomId, {
      authToken,
      onRoomUpdate: (room) => {
        if (room.gameState) {
          setMatchState(room.gameState);
        }
      },
      onError: (msg) => {
        showToast(msg);
      },
    });
  }, [authToken, isOffline, roomId, showToast]);

  // Sound FX & Bluff Proof sync from state transitions
  useEffect(() => {
    if (matchState.roundNumber !== prevRoundRef.current) {
      prevRoundRef.current = matchState.roundNumber;
      playUnoSfx('deal_riffle');
    }

    const ch = matchState.lastChallengeResult;
    if (ch && ch.seq !== prevChallengeSeqRef.current) {
      prevChallengeSeqRef.current = ch.seq;
      setProofBanner(ch);
      playUnoSfx('challenge_gavel');
    }

    const callout = matchState.lastCallout;
    if (callout && callout.seq !== prevCalloutSeqRef.current) {
      prevCalloutSeqRef.current = callout.seq;
      switch (callout.kind) {
        case 'uno':
          playUnoSfx('uno_trumpet');
          break;
        case 'catch':
          playUnoSfx('uno_catch');
          break;
        case 'mercy':
          playUnoSfx('mercy_ko');
          break;
        case 'swap':
          playUnoSfx('swap_whoosh');
          break;
        case 'stack':
          playUnoSfx('stack_powerup', {
            stackCount: matchState.pendingDrawCount || 4,
          });
          break;
        case 'action':
          playUnoSfx(
            callout.label.includes('REV') ? 'reverse_whoosh' : 'skip_buzz',
          );
          break;
        case 'draw':
          playUnoSfx('card_flick');
          break;
        default:
          playUnoSfx('card_slap');
          break;
      }
    }

    if (
      matchState.phase !== prevPhaseRef.current &&
      (matchState.phase === 'round_over' || matchState.phase === 'match_over')
    ) {
      const winnerId =
        matchState.phase === 'match_over'
          ? matchState.matchWinnerId
          : matchState.roundWinnerId;
      playUnoSfx(winnerId === myActorId ? 'victory_fanfare' : 'defeat_horn');

      if (
        matchState.phase === 'match_over' &&
        finishedReportedRef.current !== matchState.matchId
      ) {
        finishedReportedRef.current = matchState.matchId;
        onMatchFinished?.();
      }
    }
    prevPhaseRef.current = matchState.phase;
  }, [
    matchState.lastCallout,
    matchState.lastChallengeResult,
    matchState.matchId,
    matchState.matchWinnerId,
    matchState.pendingDrawCount,
    matchState.phase,
    matchState.roundNumber,
    matchState.roundWinnerId,
    myActorId,
    onMatchFinished,
  ]);

  // Auto-dismiss bluff proof banner after 5.5s
  useEffect(() => {
    if (!proofBanner) return;
    const timer = setTimeout(() => setProofBanner(null), 5500);
    return () => clearTimeout(timer);
  }, [proofBanner]);

  // Dispatch action (online REST with offline fallback for solo rooms)
  const dispatchAction = useCallback(
    async (payload: UnoActionPayload) => {
      if (busyRef.current && payload.action !== 'send_emote') return;

      if (roomId && !isOffline) {
        busyRef.current = true;
        setBusy(true);
        try {
          const res = await sendUnoAction(roomId, payload, { authToken });
          if (res.room?.gameState) {
            setMatchState(res.room.gameState);
          } else if (res.offline && isSoloAiRoom) {
            setIsOffline(true);
            showToast('Mất kết nối máy chủ, chuyển sang đấu Offline mượt mà!');
            setMatchState(
              (prev) => applyUnoAction(prev, myActorId, payload).state,
            );
          } else if (res.error) {
            showToast(res.error);
          }
        } finally {
          busyRef.current = false;
          setBusy(false);
        }
        return;
      }

      setMatchState((prev) => {
        const res = applyUnoAction(prev, myActorId, payload);
        if (!res.ok && res.error) {
          showToast(res.error);
        }
        return res.state;
      });
    },
    [authToken, isOffline, isSoloAiRoom, myActorId, roomId, showToast],
  );

  // Playable & Jump-In sets for my hand
  const playableCardIds = useMemo(
    () => new Set(getPlayableCardIds(matchState, myActorId)),
    [matchState, myActorId],
  );
  const jumpInCardIds = useMemo(
    () => new Set(getJumpInCardIds(matchState, myActorId)),
    [matchState, myActorId],
  );

  const myPlayer = useMemo(
    () => matchState.players.find((p) => p.id === myActorId) ?? null,
    [matchState.players, myActorId],
  );
  const currentActor = useMemo(
    () =>
      matchState.players.find((p) => p.id === matchState.currentPlayerId) ??
      null,
    [matchState.currentPlayerId, matchState.players],
  );

  const stackableWild4CardId = useMemo(() => {
    if (
      matchState.phase !== 'awaiting_challenge' ||
      matchState.pendingChallenge?.challengerId !== myActorId
    ) {
      return null;
    }
    const found = myPlayer?.hand.find(
      (c) =>
        playableCardIds.has(c.id) &&
        (c.code === 'WD4' ||
          c.code === 'WRD4' ||
          c.code === 'WD6' ||
          c.code === 'WD10'),
    );
    return found?.id ?? null;
  }, [
    matchState.pendingChallenge?.challengerId,
    matchState.phase,
    myActorId,
    myPlayer?.hand,
    playableCardIds,
  ]);

  const drawnDecisionCard = useMemo(() => {
    if (
      matchState.phase !== 'awaiting_drawn_decision' ||
      matchState.currentPlayerId !== myActorId ||
      !matchState.pendingDrawnCardId
    ) {
      return null;
    }
    return (
      myPlayer?.hand.find((c) => c.id === matchState.pendingDrawnCardId) ?? null
    );
  }, [
    matchState.currentPlayerId,
    matchState.pendingDrawnCardId,
    matchState.phase,
    myActorId,
    myPlayer?.hand,
  ]);

  const showColorPicker =
    matchState.phase === 'awaiting_color' &&
    (matchState.pendingWild
      ? matchState.pendingWild.actorId === myActorId
      : matchState.currentPlayerId === myActorId);

  // Automatic AI Pacing Loop (both Local Offline and Online AI seats)
  useEffect(() => {
    if (
      matchState.phase === 'round_over' ||
      matchState.phase === 'match_over'
    ) {
      return;
    }
    const isAiTurn = Boolean(currentActor && currentActor.isAi);
    const hasAiChallenge =
      matchState.phase === 'awaiting_challenge' &&
      Boolean(
        matchState.players.find(
          (p) => p.id === matchState.pendingChallenge?.challengerId && p.isAi,
        ),
      );
    const hasVulnerableTargetForAi =
      isOffline &&
      matchState.players.some(
        (p) => !p.eliminated && p.unoVulnerable && p.id !== currentActor?.id,
      );

    if (!isAiTurn && !hasAiChallenge && !hasVulnerableTargetForAi) return;

    const timer = setTimeout(async () => {
      if (roomId && !isOffline) {
        const res = await stepUnoAi(roomId, { authToken });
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
        const step = stepUnoAiTurn(prev);
        return step.acted ? step.state : prev;
      });
    }, 780);

    return () => clearTimeout(timer);
  }, [
    authToken,
    currentActor,
    isOffline,
    isSoloAiRoom,
    matchState.discardVersion,
    matchState.pendingChallenge?.challengerId,
    matchState.phase,
    matchState.players,
    matchState.turnNumber,
    roomId,
  ]);

  // Turn countdown timer
  const turnLimitSec = matchState.rules.turnTimeoutSec || 20;
  useEffect(() => {
    setTurnRemainingSec(turnLimitSec);
  }, [
    matchState.turnNumber,
    matchState.currentPlayerId,
    matchState.phase,
    turnLimitSec,
  ]);

  useEffect(() => {
    if (
      matchState.phase === 'round_over' ||
      matchState.phase === 'match_over'
    ) {
      return;
    }
    const timer = setInterval(() => {
      setTurnRemainingSec((prev) => {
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

      if (showColorPicker) {
        const map: Record<string, UnoActiveColor> = {
          Digit1: 'R',
          KeyR: 'R',
          Digit2: 'B',
          KeyB: 'B',
          Digit3: 'Y',
          KeyY: 'Y',
          Digit4: 'G',
          KeyG: 'G',
        };
        const chosen = map[e.code];
        if (chosen) {
          e.preventDefault();
          void dispatchAction({ action: 'select_color', chosenColor: chosen });
        }
        return;
      }

      if (e.code === 'Escape' && rulesOpen) {
        setRulesOpen(false);
        return;
      }
      if (e.code === 'KeyM') {
        setMuted(toggleUnoSfxMuted());
        return;
      }
      if (e.code === 'KeyS') {
        playUnoSfx('ui_click');
        setSortMode((m) => (m === 'color' ? 'value' : 'color'));
        return;
      }
      if (e.code === 'KeyU') {
        void dispatchAction({ action: 'call_uno' });
        return;
      }
      if (
        e.code === 'KeyD' &&
        matchState.currentPlayerId === myActorId &&
        matchState.phase === 'waiting_turn'
      ) {
        void dispatchAction({ action: 'draw_card' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    dispatchAction,
    matchState.currentPlayerId,
    matchState.phase,
    myActorId,
    rulesOpen,
    showColorPicker,
  ]);

  const handlePlayCard = useCallback(
    (card: UnoCard) => {
      playUnoSfx('card_slap');
      void dispatchAction({ action: 'play_card', cardId: card.id });
    },
    [dispatchAction],
  );

  const handleJumpInCard = useCallback(
    (card: UnoCard) => {
      playUnoSfx('card_slap');
      void dispatchAction({
        action: 'jump_in',
        cardId: card.id,
        expectedDiscardVersion: matchState.discardVersion,
      });
    },
    [dispatchAction, matchState.discardVersion],
  );

  const handleDrawCard = useCallback(() => {
    playUnoSfx('card_flick');
    void dispatchAction({ action: 'draw_card' });
  }, [dispatchAction]);

  const handleSendEmote = useCallback(
    (emoteId: UnoEmoteId) => {
      playUnoSfx('ui_click');
      void dispatchAction({ action: 'send_emote', emoteId });
    },
    [dispatchAction],
  );

  const handlePlayAgainLocal = useCallback(() => {
    finishedReportedRef.current = null;
    setProofBanner(null);
    playUnoSfx('deal_riffle');
    setMatchState(
      createUnoMatch(
        localConfig ?? {
          mode: matchState.mode,
          rules: matchState.rules,
          playerCount: Math.max(2, Math.min(4, matchState.players.length)) as
            | 2
            | 3
            | 4,
          aiDifficulty:
            matchState.players.find((p) => p.isAi)?.aiDifficulty ?? 'medium',
          tableTheme: matchState.tableTheme,
          avatarId: myPlayer?.avatarId ?? 'fox',
          playerName: myPlayer?.displayName ?? 'Bài Thủ',
          targetScore: matchState.rules.targetScore as 0 | 200 | 500,
          turnTimeoutSec: matchState.rules.turnTimeoutSec as 15 | 20 | 30,
        },
      ),
    );
  }, [
    localConfig,
    matchState.mode,
    matchState.players,
    matchState.rules,
    matchState.tableTheme,
    myPlayer?.avatarId,
    myPlayer?.displayName,
  ]);

  // Never call POST /leave after a finished match (avoids 404); parent handleCloseUnoShell never calls leave either!
  const handleExit = useCallback(() => {
    if (roomId && !isOffline && matchState.phase !== 'match_over') {
      void leaveUnoRoom(roomId, { authToken });
    }
    onExit();
  }, [authToken, isOffline, matchState.phase, onExit, roomId]);

  const modeSpec = UNO_MODES[matchState.mode] ?? UNO_MODES.classic;

  return (
    <div className="uno-shell">
      {/* Compact Studio-HD Top Bar */}
      <header className="uno-topbar">
        <div className="uno-topbar-left">
          <span
            className="uno-mode-pill"
            style={{ backgroundColor: modeSpec.accentColor }}
          >
            {modeSpec.nameVi}
          </span>
          {roomCode ? (
            <span className="font-mono uno-meta-pill">#{roomCode}</span>
          ) : null}
          <span className="uno-meta-pill">
            <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Ván {matchState.roundNumber}
            {matchState.rules.targetScore > 0
              ? ` · ${myPlayer?.score ?? 0}/${matchState.rules.targetScore}`
              : ''}
          </span>
          <span
            className="uno-meta-pill hidden sm:inline-flex"
            title={isOffline ? 'Chơi Offline' : 'Kết nối Online'}
          >
            {isOffline ? (
              <WifiOff
                className="h-3.5 w-3.5 text-amber-400"
                aria-hidden="true"
              />
            ) : (
              <Wifi
                className="h-3.5 w-3.5 text-emerald-400"
                aria-hidden="true"
              />
            )}
            <span>{isOffline ? 'Offline' : 'Online'}</span>
          </span>
        </div>

        <div className="uno-topbar-right">
          <span
            className={cn(
              'uno-timer-pill',
              turnRemainingSec <= 5 && 'uno-timer-pill--urgent',
            )}
            title="Thời gian còn lại của lượt"
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{turnRemainingSec}s</span>
          </span>

          <button
            type="button"
            onClick={() => setMuted(toggleUnoSfxMuted())}
            aria-label={
              muted
                ? t('minigame.uno.hud.soundOff', 'Tắt âm thanh')
                : t('minigame.uno.hud.soundOn', 'Bật âm thanh')
            }
            className="uno-top-btn"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            aria-label={t('minigame.uno.hud.rulesBtn', 'Luật Chơi')}
            className="uno-top-btn"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">
              {t('minigame.uno.hud.rulesBtn', 'Luật')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="uno-top-btn uno-top-btn--danger"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">
              {t('minigame.uno.hud.leaveMatch', 'Rời Bàn')}
            </span>
          </button>
        </div>
      </header>

      {/* Main 60fps Studio-HD Interactive Card Table */}
      <div className="uno-stage-wrapper">
        <UnoTableStage
          state={matchState}
          myActorId={myActorId}
          playableCardIds={playableCardIds}
          jumpInCardIds={jumpInCardIds}
          sortMode={sortMode}
          turnRemainingSec={turnRemainingSec}
          turnLimitSec={turnLimitSec}
          busy={busy}
          onPlayCard={handlePlayCard}
          onJumpInCard={handleJumpInCard}
          onDrawCard={handleDrawCard}
          onCallUno={() => void dispatchAction({ action: 'call_uno' })}
          onCatchUno={(targetPlayerId) =>
            void dispatchAction({ action: 'catch_uno', targetPlayerId })
          }
          onToggleSort={() => {
            playUnoSfx('ui_click');
            setSortMode((m) => (m === 'color' ? 'value' : 'color'));
          }}
          onSendEmote={handleSendEmote}
        />

        {toastMsg ? (
          <div className="uno-toast" role="status">
            {toastMsg}
          </div>
        ) : null}

        <UnoBluffProofBanner
          result={proofBanner}
          players={matchState.players}
          onDismiss={() => setProofBanner(null)}
        />

        <UnoDrawnDecisionBar
          drawnCard={drawnDecisionCard}
          onPlayDrawn={() => void dispatchAction({ action: 'play_drawn_card' })}
          onKeepAndPass={() => void dispatchAction({ action: 'keep_and_pass' })}
        />
      </div>

      {/* Interactive Modals */}
      <UnoColorPickerModal
        open={showColorPicker}
        onSelectColor={(chosenColor) => {
          playUnoSfx('ui_click');
          void dispatchAction({ action: 'select_color', chosenColor });
        }}
      />

      <UnoChallengeModal
        state={matchState}
        myActorId={myActorId}
        stackableWild4CardId={stackableWild4CardId}
        onChallenge={() => void dispatchAction({ action: 'challenge_wild4' })}
        onAccept={() => void dispatchAction({ action: 'accept_draw4' })}
        onStackWild4={(cardId) =>
          void dispatchAction({ action: 'play_card', cardId })
        }
      />

      <UnoSwapTargetModal
        state={matchState}
        myActorId={myActorId}
        onSelectTarget={(swapTargetId) => {
          playUnoSfx('swap_whoosh');
          void dispatchAction({ action: 'select_swap_target', swapTargetId });
        }}
      />

      <UnoScoreboardModal
        state={matchState}
        myActorId={myActorId}
        isOnline={Boolean(roomId && !isOffline && !isSoloAiRoom)}
        onNextRound={() => void dispatchAction({ action: 'next_round' })}
        onPlayAgain={handlePlayAgainLocal}
        onBackToHub={handleExit}
      />

      <UnoInMatchRulesDrawer
        open={rulesOpen}
        state={matchState}
        onClose={() => setRulesOpen(false)}
      />
    </div>
  );
}

export default UnoGameShell;
