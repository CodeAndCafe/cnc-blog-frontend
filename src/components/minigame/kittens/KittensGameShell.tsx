'use client';

import {
  Bomb,
  BookOpen,
  Flame,
  LogOut,
  Timer,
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

import '@/styles/minigame-kittens.css';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensActionPayload,
  type KittensCard,
  type KittensCardCode,
  type KittensComboKind,
  type KittensEmoteId,
  type KittensLocalLaunchConfig,
  type KittensMatchState,
  applyKittensAction,
  canActorPassNope,
  canActorPlayNope,
  createKittensMatch,
  detectValidCombo,
  getKittensCardSpec,
  getPickableDiscardCards,
  getPlayableSingleCardIds,
  getValidTargetPlayers,
  isKittensSfxMuted,
  KITTENS_MODES,
  leaveKittensRoom,
  playKittensSfx,
  sendKittensAction,
  subscribeKittensRoomStream,
  toggleKittensSfxMuted,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

import {
  KittensDeckPlacementModal,
  KittensDiscardModal,
  KittensFavorGiveModal,
  KittensFutureModal,
  KittensInMatchRulesDrawer,
  KittensScoreboardModal,
  KittensTargetPickerModal,
  KittensTripleCodeModal,
} from '@/components/minigame/kittens/KittensModals';
import { KittensTableStage } from '@/components/minigame/kittens/KittensTableStage';
import { useKittensArenaEffects } from '@/components/minigame/kittens/useKittensArenaEffects';

export interface KittensGameShellProps {
  initialState?: KittensMatchState;
  localConfig?: KittensLocalLaunchConfig;
  roomId?: string;
  roomCode?: string;
  isSoloAiRoom?: boolean;
  myPlayerId?: string;
  authToken?: string;
  onExit: () => void;
  onMatchFinished?: () => void;
}

type PendingIntent =
  | { kind: 'single_target'; card: KittensCard }
  | { kind: 'combo_target'; comboKind: 'pair' | 'triple'; cardIds: string[] }
  | {
      kind: 'combo_triple_code';
      cardIds: string[];
      targetPlayerId: string;
      targetName: string;
    }
  | { kind: 'combo_five_discard'; cardIds: string[] };

export function KittensGameShell({
  initialState,
  localConfig,
  roomId,
  roomCode,
  isSoloAiRoom = false,
  myPlayerId,
  authToken,
  onExit,
  onMatchFinished,
}: KittensGameShellProps) {
  const { t } = useTranslation();

  const isOnlineBacked = Boolean(roomId);
  const [isOffline, setIsOffline] = useState<boolean>(!isOnlineBacked);
  const [matchState, setMatchState] = useState<KittensMatchState>(() => {
    if (initialState) return initialState;
    return createKittensMatch(
      localConfig ?? {
        mode: 'classic',
        playerCount: 4,
        aiDifficulty: 'medium',
        tableTheme: 'cat_cafe',
        avatarId: 'bomber',
        playerName: 'Mèo Thủ',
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

  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [pendingIntent, setPendingIntent] = useState<PendingIntent | null>(
    null,
  );
  const [discardViewerOpen, setDiscardViewerOpen] = useState(false);
  const [handSorted, setHandSorted] = useState(true);
  const [muted, setMuted] = useState<boolean>(() => isKittensSfxMuted());
  const [rulesOpen, setRulesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const busyRef = useRef(false);

  const showToast = useCallback((msg: string) => setToastMsg(msg), []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  // Initial riffle sound & scroll arena cleanly into view (prevents 390px mobile clipping)
  useEffect(() => {
    playKittensSfx('shuffle_riffle');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  // Online SSE stream subscription
  useEffect(() => {
    if (!roomId || isOffline) return;
    return subscribeKittensRoomStream(roomId, {
      authToken,
      onRoomUpdate: (room) => {
        if (room.gameState) setMatchState(room.gameState);
      },
      onError: (msg) => showToast(msg),
    });
  }, [authToken, isOffline, roomId, showToast]);

  const myPlayer = useMemo(
    () => matchState.players.find((p) => p.id === myActorId) ?? null,
    [matchState.players, myActorId],
  );

  useEffect(() => {
    const handIds = new Set((myPlayer?.hand ?? []).map((c) => c.id));
    setSelectedCardIds((prev) => {
      const next = prev.filter((id) => handIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [myPlayer?.hand]);

  useEffect(() => {
    if (matchState.phase !== 'waiting_turn') {
      setSelectedCardIds([]);
      setPendingIntent(null);
    }
  }, [matchState.phase]);

  const dispatchAction = useCallback(
    async (payload: KittensActionPayload) => {
      if (busyRef.current && payload.action !== 'send_emote') return;

      if (roomId && !isOffline) {
        busyRef.current = true;
        setBusy(true);
        try {
          const res = await sendKittensAction(roomId, payload, { authToken });
          if (res.room?.gameState) {
            setMatchState(res.room.gameState);
          } else if (res.offline && isSoloAiRoom) {
            setIsOffline(true);
            showToast('Mất kết nối máy chủ, chuyển sang đấu Offline mượt mà!');
            setMatchState(
              (prev) => applyKittensAction(prev, myActorId, payload).state,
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
        const res = applyKittensAction(prev, myActorId, payload);
        if (!res.ok && res.error) showToast(res.error);
        return res.state;
      });
    },
    [authToken, isOffline, isSoloAiRoom, myActorId, roomId, showToast],
  );

  const playableSingleIds = useMemo(
    () => new Set(getPlayableSingleCardIds(matchState, myActorId)),
    [matchState, myActorId],
  );

  const selectedCards = useMemo(() => {
    const idSet = new Set(selectedCardIds);
    return (myPlayer?.hand ?? []).filter((c) => idSet.has(c.id));
  }, [myPlayer?.hand, selectedCardIds]);

  const detectedCombo: KittensComboKind | null = useMemo(
    () => (myPlayer?.isBlind ? null : detectValidCombo(selectedCards)),
    [myPlayer?.isBlind, selectedCards],
  );

  const canPlayNope = useMemo(
    () => canActorPlayNope(matchState, myActorId),
    [matchState, myActorId],
  );
  const canPassNope = useMemo(
    () => canActorPassNope(matchState, myActorId),
    [matchState, myActorId],
  );
  const hasPassedNope = Boolean(
    matchState.pendingAction?.passedActorIds.includes(myActorId),
  );

  const handleDrawCard = useCallback(() => {
    setSelectedCardIds([]);
    playKittensSfx('card_flick');
    void dispatchAction({ action: 'draw_card' });
  }, [dispatchAction]);

  const handlePlayNope = useCallback(() => {
    playKittensSfx('nope_horn');
    void dispatchAction({ action: 'play_nope' });
  }, [dispatchAction]);

  const handlePassNope = useCallback(() => {
    playKittensSfx('ui_click');
    void dispatchAction({ action: 'pass_nope' });
  }, [dispatchAction]);

  const handleToggleSort = useCallback(() => {
    playKittensSfx('ui_click');
    setHandSorted((s) => !s);
  }, []);

  const handleEscape = useCallback(() => {
    if (rulesOpen) setRulesOpen(false);
    else if (discardViewerOpen) setDiscardViewerOpen(false);
    else if (pendingIntent) setPendingIntent(null);
    else if (selectedCardIds.length > 0) setSelectedCardIds([]);
  }, [discardViewerOpen, pendingIntent, rulesOpen, selectedCardIds.length]);

  const {
    turnLimitSec,
    turnRemainingSec,
    nopeRemainingMs,
    resetFinishedReport,
  } = useKittensArenaEffects({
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
    onDrawCard: handleDrawCard,
    onPlayNope: handlePlayNope,
    onPassNope: handlePassNope,
    onToggleSort: handleToggleSort,
    onToggleMute: setMuted,
    onEscape: handleEscape,
  });

  const executePlaySingleCard = useCallback(
    (card: KittensCard) => {
      if (myPlayer?.isBlind) {
        setSelectedCardIds([]);
        playKittensSfx('card_flick');
        void dispatchAction({ action: 'play_card', cardId: card.id });
        return;
      }
      const spec = getKittensCardSpec(card.code);
      if (spec.requiresTarget) {
        const targets = getValidTargetPlayers(
          matchState,
          myActorId,
          card.code === 'favor',
        );
        if (targets.length === 0) {
          showToast('Không có đối thủ hợp lệ cho lá bài này!');
          return;
        }
        if (targets.length === 1) {
          setSelectedCardIds([]);
          playKittensSfx('card_flick');
          void dispatchAction({
            action: 'play_card',
            cardId: card.id,
            targetPlayerId: targets[0].id,
          });
          return;
        }
        setPendingIntent({ kind: 'single_target', card });
        return;
      }
      setSelectedCardIds([]);
      playKittensSfx('card_flick');
      void dispatchAction({ action: 'play_card', cardId: card.id });
    },
    [dispatchAction, matchState, myActorId, myPlayer?.isBlind, showToast],
  );

  const handleToggleCardSelect = useCallback(
    (card: KittensCard) => {
      playKittensSfx('ui_click');
      if (myPlayer?.isBlind) {
        setSelectedCardIds((prev) =>
          prev.length === 1 && prev[0] === card.id ? [] : [card.id],
        );
        return;
      }
      setSelectedCardIds((prev) =>
        prev.includes(card.id)
          ? prev.filter((id) => id !== card.id)
          : prev.length >= 5
            ? prev
            : [...prev, card.id],
      );
    },
    [myPlayer?.isBlind],
  );

  const handlePlaySelectedSingle = useCallback(() => {
    if (selectedCards.length !== 1) return;
    executePlaySingleCard(selectedCards[0]);
  }, [executePlaySingleCard, selectedCards]);

  const handlePlaySelectedCombo = useCallback(() => {
    if (!detectedCombo) return;
    const cardIds = selectedCards.map((c) => c.id);
    if (detectedCombo === 'five') {
      if (getPickableDiscardCards(matchState).length === 0) {
        showToast('Chồng bỏ chưa có lá bài an toàn nào để hồi sinh!');
        return;
      }
      setPendingIntent({ kind: 'combo_five_discard', cardIds });
      return;
    }

    const targets = getValidTargetPlayers(
      matchState,
      myActorId,
      detectedCombo === 'pair',
    );
    if (targets.length === 0) {
      showToast('Không có đối thủ hợp lệ để tung Combo!');
      return;
    }
    if (targets.length === 1 && detectedCombo === 'pair') {
      setSelectedCardIds([]);
      playKittensSfx('cat_meow');
      void dispatchAction({
        action: 'play_combo',
        comboKind: 'pair',
        cardIds,
        targetPlayerId: targets[0].id,
      });
      return;
    }
    setPendingIntent({
      kind: 'combo_target',
      comboKind: detectedCombo,
      cardIds,
    });
  }, [
    detectedCombo,
    dispatchAction,
    matchState,
    myActorId,
    selectedCards,
    showToast,
  ]);

  const handleSendEmote = useCallback(
    (emoteId: KittensEmoteId) => {
      playKittensSfx('ui_click');
      void dispatchAction({ action: 'send_emote', emoteId });
    },
    [dispatchAction],
  );

  const handlePlayAgainLocal = useCallback(() => {
    resetFinishedReport();
    setSelectedCardIds([]);
    setPendingIntent(null);
    playKittensSfx('shuffle_riffle');
    setMatchState(
      createKittensMatch(
        localConfig ?? {
          mode: matchState.mode,
          playerCount: Math.max(2, Math.min(5, matchState.players.length)) as
            | 2
            | 3
            | 4
            | 5,
          aiDifficulty:
            matchState.players.find((p) => p.isAi)?.aiDifficulty ?? 'medium',
          tableTheme: matchState.tableTheme,
          avatarId: myPlayer?.avatarId ?? 'bomber',
          playerName: myPlayer?.displayName ?? 'Mèo Thủ',
          turnTimeoutSec: matchState.rules.turnTimeoutSec as 15 | 20 | 30,
        },
      ),
    );
  }, [
    localConfig,
    matchState.mode,
    matchState.players,
    matchState.rules.turnTimeoutSec,
    matchState.tableTheme,
    myPlayer?.avatarId,
    myPlayer?.displayName,
    resetFinishedReport,
  ]);

  // Never call POST /leave after a finished match (avoids 404); parent handleCloseKittensShell never calls leave either!
  const handleExit = useCallback(() => {
    if (roomId && !isOffline && matchState.phase !== 'match_over') {
      void leaveKittensRoom(roomId, { authToken });
    }
    onExit();
  }, [authToken, isOffline, matchState.phase, onExit, roomId]);

  const effectivePendingActorId =
    matchState.pendingActorId ?? matchState.currentPlayerId;
  const placementVariant: 'defuse' | 'imploding' | 'bury' | null =
    effectivePendingActorId !== myActorId
      ? null
      : matchState.phase === 'awaiting_defuse_place'
        ? 'defuse'
        : matchState.phase === 'awaiting_imploding_place'
          ? 'imploding'
          : matchState.phase === 'awaiting_bury_place'
            ? 'bury'
            : null;

  const isAlterFutureModal =
    matchState.phase === 'awaiting_alter_future' &&
    effectivePendingActorId === myActorId &&
    matchState.privatePeekCards.length > 0;
  const isSeeFutureModal =
    matchState.phase === 'waiting_turn' &&
    matchState.privatePeekCards.length > 0 &&
    (!matchState.peekOwnerId || matchState.peekOwnerId === myActorId);
  const showFutureModal = isAlterFutureModal || isSeeFutureModal;

  const showFavorGiveModal =
    matchState.phase === 'awaiting_favor_give' &&
    matchState.pendingTargetId === myActorId;
  const favorRequesterName =
    matchState.players.find((p) => p.id === matchState.pendingActorId)
      ?.displayName ?? 'Đối thủ';

  const targetPickerTargets = useMemo(() => {
    if (!pendingIntent) return [];
    if (pendingIntent.kind === 'single_target') {
      return getValidTargetPlayers(
        matchState,
        myActorId,
        pendingIntent.card.code === 'favor',
      );
    }
    if (pendingIntent.kind === 'combo_target') {
      return getValidTargetPlayers(
        matchState,
        myActorId,
        pendingIntent.comboKind === 'pair',
      );
    }
    return [];
  }, [matchState, myActorId, pendingIntent]);

  const modeSpec = KITTENS_MODES[matchState.mode] ?? KITTENS_MODES.classic;

  return (
    <div className="ek-shell">
      <header className="ek-topbar">
        <div className="ek-topbar-left">
          <span
            className="ek-mode-pill"
            style={{ backgroundColor: modeSpec.accentColor }}
          >
            {modeSpec.nameVi}
          </span>
          {roomCode ? (
            <span className="font-mono ek-meta-pill">#{roomCode}</span>
          ) : null}
          <span className="ek-meta-pill">
            <Flame className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
            Lượt {matchState.turnNumber}
            {matchState.turnsRemaining > 1
              ? ` · x${matchState.turnsRemaining}`
              : ''}
          </span>
          <span className="ek-meta-pill">
            <Bomb className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
            <span>{matchState.bombChancePct}%</span>
          </span>
          <span
            className="ek-meta-pill hidden sm:inline-flex"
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

        <div className="ek-topbar-right">
          <span
            className={cn(
              'ek-timer-pill',
              turnRemainingSec <= 5 && 'ek-timer-pill--urgent',
            )}
            title="Thời gian còn lại của lượt"
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{turnRemainingSec}s</span>
          </span>

          <button
            type="button"
            onClick={() => setMuted(toggleKittensSfxMuted())}
            aria-label={
              muted
                ? t('minigame.kittens.hud.soundOff', 'Tắt âm thanh')
                : t('minigame.kittens.hud.soundOn', 'Bật âm thanh')
            }
            className="ek-top-btn"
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
            aria-label="Luật chơi Mèo Nổ"
            className="ek-top-btn"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">Luật</span>
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="ek-top-btn ek-top-btn--danger"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">
              {t('minigame.kittens.hud.leaveMatchBtn', 'Thoát Bàn')}
            </span>
          </button>
        </div>
      </header>

      <div className="ek-stage-wrapper">
        <KittensTableStage
          state={matchState}
          myActorId={myActorId}
          playableSingleIds={playableSingleIds}
          selectedCardIds={selectedCardIds}
          detectedCombo={detectedCombo}
          canPlayNope={canPlayNope}
          canPassNope={canPassNope}
          hasPassedNope={hasPassedNope}
          nopeRemainingMs={nopeRemainingMs}
          handSorted={handSorted}
          turnRemainingSec={turnRemainingSec}
          turnLimitSec={turnLimitSec}
          busy={busy}
          onToggleCardSelect={handleToggleCardSelect}
          onQuickPlayCard={executePlaySingleCard}
          onPlaySelectedSingle={handlePlaySelectedSingle}
          onPlaySelectedCombo={handlePlaySelectedCombo}
          onClearSelection={() => setSelectedCardIds([])}
          onDrawCard={handleDrawCard}
          onPlayNope={handlePlayNope}
          onPassNope={handlePassNope}
          onOpenDiscardHistory={() => setDiscardViewerOpen(true)}
          onToggleSort={handleToggleSort}
          onSendEmote={handleSendEmote}
        />

        {toastMsg ? (
          <div className="ek-toast" role="status">
            {toastMsg}
          </div>
        ) : null}
      </div>

      <KittensDeckPlacementModal
        variant={placementVariant}
        drawPileCount={matchState.drawPileCount}
        previewCard={
          placementVariant === 'bury'
            ? matchState.pendingBuryCard
            : matchState.pendingBombCard
        }
        onConfirm={(insertIndex) => {
          const action =
            placementVariant === 'defuse'
              ? 'place_bomb'
              : placementVariant === 'imploding'
                ? 'place_imploding'
                : 'place_bury';
          playKittensSfx('defuse_laser');
          void dispatchAction({ action, insertIndex });
        }}
      />

      <KittensFutureModal
        cards={showFutureModal ? matchState.privatePeekCards : []}
        editable={isAlterFutureModal}
        onConfirmOrder={(orderedCardIds) => {
          playKittensSfx('future_shimmer');
          void dispatchAction({
            action: 'commit_alter_future',
            orderedCardIds,
          });
        }}
        onDismiss={() => {
          playKittensSfx('ui_click');
          void dispatchAction({ action: 'dismiss_peek' });
        }}
      />

      <KittensFavorGiveModal
        open={showFavorGiveModal}
        requesterName={favorRequesterName}
        hand={myPlayer?.hand ?? []}
        onGiveCard={(cardId) => {
          playKittensSfx('card_flick');
          void dispatchAction({ action: 'give_favor_card', cardId });
        }}
      />

      <KittensTargetPickerModal
        open={
          pendingIntent?.kind === 'single_target' ||
          pendingIntent?.kind === 'combo_target'
        }
        title={
          pendingIntent?.kind === 'single_target'
            ? `Chọn Mục Tiêu Cho ${getKittensCardSpec(pendingIntent.card.code).nameVi}`
            : pendingIntent?.kind === 'combo_target'
              ? pendingIntent.comboKind === 'pair'
                ? 'Combo 2 Lá: Chọn Đối Thủ Cướp Ngẫu Nhiên'
                : 'Combo 3 Lá: Chọn Đối Thủ Để Đòi Bài'
              : 'Chọn Đối Thủ'
        }
        subtitle="Chọn 1 người chơi còn sống trên bàn để áp dụng hiệu ứng:"
        targets={targetPickerTargets}
        onSelectTarget={(targetPlayerId) => {
          if (!pendingIntent) return;
          if (pendingIntent.kind === 'single_target') {
            const cardId = pendingIntent.card.id;
            setPendingIntent(null);
            setSelectedCardIds([]);
            playKittensSfx('card_flick');
            void dispatchAction({
              action: 'play_card',
              cardId,
              targetPlayerId,
            });
            return;
          }
          if (pendingIntent.kind === 'combo_target') {
            if (pendingIntent.comboKind === 'pair') {
              const cardIds = pendingIntent.cardIds;
              setPendingIntent(null);
              setSelectedCardIds([]);
              playKittensSfx('cat_meow');
              void dispatchAction({
                action: 'play_combo',
                comboKind: 'pair',
                cardIds,
                targetPlayerId,
              });
              return;
            }
            const targetPlayer = matchState.players.find(
              (p) => p.id === targetPlayerId,
            );
            setPendingIntent({
              kind: 'combo_triple_code',
              cardIds: pendingIntent.cardIds,
              targetPlayerId,
              targetName: targetPlayer?.displayName ?? 'Đối thủ',
            });
          }
        }}
        onCancel={() => setPendingIntent(null)}
      />

      <KittensTripleCodeModal
        open={pendingIntent?.kind === 'combo_triple_code'}
        mode={matchState.mode}
        targetName={
          pendingIntent?.kind === 'combo_triple_code'
            ? pendingIntent.targetName
            : ''
        }
        onSelectCode={(requestedCode: KittensCardCode) => {
          if (pendingIntent?.kind !== 'combo_triple_code') return;
          const { cardIds, targetPlayerId } = pendingIntent;
          setPendingIntent(null);
          setSelectedCardIds([]);
          playKittensSfx('cat_meow');
          void dispatchAction({
            action: 'play_combo',
            comboKind: 'triple',
            cardIds,
            targetPlayerId,
            requestedCode,
          });
        }}
        onCancel={() => setPendingIntent(null)}
      />

      <KittensDiscardModal
        open={discardViewerOpen || pendingIntent?.kind === 'combo_five_discard'}
        pickMode={pendingIntent?.kind === 'combo_five_discard'}
        state={matchState}
        onPickCard={(discardCardId) => {
          if (pendingIntent?.kind !== 'combo_five_discard') return;
          const { cardIds } = pendingIntent;
          setPendingIntent(null);
          setSelectedCardIds([]);
          playKittensSfx('cat_meow');
          void dispatchAction({
            action: 'play_combo',
            comboKind: 'five',
            cardIds,
            discardCardId,
          });
        }}
        onClose={() => {
          setDiscardViewerOpen(false);
          if (pendingIntent?.kind === 'combo_five_discard') {
            setPendingIntent(null);
          }
        }}
      />

      <KittensScoreboardModal
        state={matchState}
        myActorId={myActorId}
        isOnline={Boolean(roomId && !isOffline && !isSoloAiRoom)}
        onPlayAgain={handlePlayAgainLocal}
        onBackToHub={handleExit}
      />

      <KittensInMatchRulesDrawer
        open={rulesOpen}
        state={matchState}
        onClose={() => setRulesOpen(false)}
      />
    </div>
  );
}

export default KittensGameShell;
