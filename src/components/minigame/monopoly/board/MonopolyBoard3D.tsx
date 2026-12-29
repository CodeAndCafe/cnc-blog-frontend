import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  BOARD_TILES,
  CHANCE_CARDS,
  COLOR_GROUP_ORDER,
  COMMUNITY_CHEST_CARDS,
  formatVndK,
  getGroupTileIndices,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import type {
  CardDeckType,
  ColorGroup,
  GameEvent,
  GameSpeed,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';

import { BoardFxCanvas } from './BoardFxCanvas';
import {
  type BoardCardSpotlight,
  type CameraMode,
  BOARD_MEDIA,
  getGameSpeedMultiplier,
  getPlayerAccentColor,
  TILE_GRID_SLOTS,
} from './boardGeometry';
import { BoardTileCell } from './BoardTileCell';
import { BoardTokenLayer } from './BoardTokenLayer';
import { Dice3DCanvas } from './Dice3DCanvas';
import { FloatingFxLayer } from './FloatingFxLayer';
import {
  Board3DErrorBoundary,
  Board3DSkeleton,
  StackedCardDeck,
} from './MonopolyBoardChrome';

const LazyMonopolyBoardWebGL3D = React.lazy(() => import('../board3d'));

export interface MonopolyBoard3DProps {
  gameState: MonopolyGameState;
  activePlayerId?: string | null;
  localPlayerId?: string | null;
  selectedTileId: number | null;
  onSelectTile: (tileId: number) => void;
  recentEvents: GameEvent[];
  isRollingDice?: boolean;
  diceOverride?: [number, number] | null;
  diceRollNonce?: number;
  cameraMode: CameraMode;
  onCameraModeChange?: (mode: CameraMode) => void;
  onQuickRoll?: () => void;
  canRoll?: boolean;
  gameSpeed?: GameSpeed;
  cardSpotlight?: BoardCardSpotlight | null;
  reducedMotion?: boolean;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 1.9;
const ZOOM_STEP = 0.25;
const DRAG_THRESHOLD_PX = 6;
const DECK_DRAW_ANIM_MS = 1650;

function inferCardDeckFromEvent(
  ev: GameEvent,
  fallbackDeck: CardDeckType | null,
): CardDeckType | null {
  if (ev.cardId) {
    if (ev.cardId.startsWith('CH')) return 'chance';
    if (ev.cardId.startsWith('CC')) return 'community_chest';
  }
  return fallbackDeck;
}

export const MonopolyBoard3D: React.FC<MonopolyBoard3DProps> = React.memo(
  ({
    gameState,
    activePlayerId,
    localPlayerId,
    selectedTileId,
    onSelectTile,
    recentEvents,
    isRollingDice = false,
    diceOverride = null,
    diceRollNonce,
    cameraMode,
    onCameraModeChange,
    onQuickRoll,
    canRoll = false,
    gameSpeed = 'normal',
    cardSpotlight,
    reducedMotion = false,
  }) => {
    const isSpotlightControlled = cardSpotlight !== undefined;
    const [zoom, setZoom] = useState(1);
    const [hasPanOffset, setHasPanOffset] = useState(false);
    const [centerImgFailed, setCenterImgFailed] = useState(false);
    const [drawingDeck, setDrawingDeck] = useState<CardDeckType | null>(null);
    const [autoSpotlight, setAutoSpotlight] =
      useState<BoardCardSpotlight | null>(null);

    const viewportRef = useRef<HTMLDivElement | null>(null);
    const cameraRigRef = useRef<HTMLDivElement | null>(null);
    const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const zoomRef = useRef<number>(1);
    const didDragRef = useRef<boolean>(false);
    const seenCardSeqRef = useRef<number | null>(null);
    const deckTimerRef = useRef<number | null>(null);

    const dragRef = useRef<{
      tracking: boolean;
      dragging: boolean;
      pointerId: number;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    }>({
      tracking: false,
      dragging: false,
      pointerId: -1,
      startX: 0,
      startY: 0,
      origX: 0,
      origY: 0,
    });

    const resolvedActivePlayerId =
      activePlayerId ??
      gameState.players[gameState.currentPlayerIndex]?.id ??
      null;

    const activePlayer = useMemo(
      () => gameState.players.find((p) => p.id === resolvedActivePlayerId),
      [gameState.players, resolvedActivePlayerId],
    );

    // Fix stuck deck-draw bug: lift & glow deck ONLY on fresh `card_drawn` for ~1.1s
    useEffect(() => {
      if (seenCardSeqRef.current === null) {
        const latest =
          recentEvents.length > 0
            ? recentEvents[recentEvents.length - 1].seq
            : 0;
        seenCardSeqRef.current = latest;
        return;
      }

      let newestCardEv: GameEvent | null = null;
      for (const ev of recentEvents) {
        if (ev.seq > seenCardSeqRef.current) {
          seenCardSeqRef.current = ev.seq;
          if (ev.type === 'card_drawn') {
            newestCardEv = ev;
          }
        }
      }

      if (!newestCardEv) return;

      // When parent controls `cardSpotlight` (even while `null` during dice/hop),
      // obey it strictly so tile & deck NEVER glow prematurely before settle!
      if (isSpotlightControlled) {
        return;
      }

      const deck = inferCardDeckFromEvent(
        newestCardEv,
        gameState.lastDrawnCard?.card.deck ?? null,
      );
      if (!deck) return;

      setDrawingDeck(deck);
      const fallbackTile =
        typeof newestCardEv.tileIndex === 'number'
          ? newestCardEv.tileIndex
          : (gameState.lastDrawnCard?.tileIndex ??
            gameState.players.find((p) => p.id === newestCardEv?.actorId)
              ?.position ??
            (deck === 'chance' ? 7 : 2));
      setAutoSpotlight({
        deck,
        tileIndex: fallbackTile,
        stage: 'glow',
        sentiment:
          newestCardEv.sentiment ??
          gameState.lastDrawnCard?.sentiment ??
          gameState.lastDrawnCard?.card.sentiment,
      });

      if (deckTimerRef.current !== null) {
        window.clearTimeout(deckTimerRef.current);
      }
      const holdMs = Math.round(
        DECK_DRAW_ANIM_MS * getGameSpeedMultiplier(gameSpeed),
      );
      deckTimerRef.current = window.setTimeout(() => {
        deckTimerRef.current = null;
        setDrawingDeck(null);
        setAutoSpotlight(null);
      }, holdMs);
    }, [
      gameSpeed,
      gameState.lastDrawnCard?.card.deck,
      gameState.lastDrawnCard?.card.sentiment,
      gameState.lastDrawnCard?.sentiment,
      gameState.lastDrawnCard?.tileIndex,
      gameState.players,
      isSpotlightControlled,
      recentEvents,
    ]);

    const effectiveSpotlight = isSpotlightControlled
      ? cardSpotlight
      : autoSpotlight;
    const forwardedSpotlight = isSpotlightControlled
      ? cardSpotlight
      : (autoSpotlight ?? undefined);

    useEffect(() => {
      return () => {
        if (deckTimerRef.current !== null) {
          window.clearTimeout(deckTimerRef.current);
        }
      };
    }, []);

    // Lookup maps for owner colors, names, and completed monopolies
    const { ownerColorById, ownerNameById, monopolyGroupOwners } =
      useMemo(() => {
        const colorMap: Record<string, string> = {};
        const nameMap: Record<string, string> = {};
        gameState.players.forEach((player, idx) => {
          colorMap[player.id] = getPlayerAccentColor(player, idx);
          nameMap[player.id] = player.displayName;
        });

        const monoMap: Partial<Record<ColorGroup, string>> = {};
        for (const group of COLOR_GROUP_ORDER) {
          const indices = getGroupTileIndices(group);
          const firstOwner = gameState.properties[indices[0]]?.ownerId;
          if (!firstOwner) continue;
          let complete = true;
          for (const idx of indices) {
            if (gameState.properties[idx]?.ownerId !== firstOwner) {
              complete = false;
              break;
            }
          }
          if (complete) {
            monoMap[group] = firstOwner;
          }
        }

        return {
          ownerColorById: colorMap,
          ownerNameById: nameMap,
          monopolyGroupOwners: monoMap,
        };
      }, [gameState.players, gameState.properties]);

    const displayedDice: [number, number] = diceOverride ??
      gameState.lastDice ?? [3, 5];
    const isDoubles =
      Boolean(diceOverride && diceOverride[0] === diceOverride[1]) ||
      (!diceOverride &&
        Boolean(gameState.lastDice) &&
        gameState.lastDiceWasDoubles);
    const diceTotal = displayedDice[0] + displayedDice[1];

    const lowHouses = gameState.bankHousesRemaining <= 4;
    const lowHotels = gameState.bankHotelsRemaining <= 2;
    const showFreeParkingPot =
      gameState.rules.freeParkingPot || gameState.freeParkingPot > 0;

    // Online server omits hidden deck order (`json:"-"`), fallback to 16 minus held GOOJF
    const { chanceDeckCount, communityDeckCount } = useMemo(() => {
      let heldChance = 0;
      let heldChest = 0;
      for (const player of gameState.players) {
        for (const origin of player.goojfCards) {
          if (origin === 'chance') heldChance += 1;
          else if (origin === 'community_chest') heldChest += 1;
        }
      }
      const chanceFallback = Math.max(1, CHANCE_CARDS.length - heldChance);
      const chestFallback = Math.max(
        1,
        COMMUNITY_CHEST_CARDS.length - heldChest,
      );
      return {
        chanceDeckCount:
          gameState.chanceDeck.length > 0
            ? gameState.chanceDeck.length
            : chanceFallback,
        communityDeckCount:
          gameState.communityDeck.length > 0
            ? gameState.communityDeck.length
            : chestFallback,
      };
    }, [
      gameState.players,
      gameState.chanceDeck.length,
      gameState.communityDeck.length,
    ]);

    const clampPan = useCallback(
      (nx: number, ny: number, targetZoom: number) => {
        if (targetZoom <= 1.01) return { x: 0, y: 0 };
        const limit = ((targetZoom - 1) / targetZoom) * 42;
        return {
          x: Math.max(-limit, Math.min(limit, nx)),
          y: Math.max(-limit, Math.min(limit, ny)),
        };
      },
      [],
    );

    const applyCameraRigTransform = useCallback(
      (px: number, py: number, z: number) => {
        const rig = cameraRigRef.current;
        if (!rig) return;
        rig.style.transform = `translate3d(${px.toFixed(2)}%, ${py.toFixed(2)}%, 0) scale(${z.toFixed(2)})`;
      },
      [],
    );

    // Sync camera rig DOM transform when switching back from 3D mode or after zoom change
    useEffect(() => {
      if (cameraMode !== '3d') {
        applyCameraRigTransform(
          panRef.current.x,
          panRef.current.y,
          zoomRef.current,
        );
      }
    }, [cameraMode, zoom, applyCameraRigTransform]);

    const handleZoomIn = useCallback(() => {
      const next = Math.min(
        MAX_ZOOM,
        Number((zoomRef.current + ZOOM_STEP).toFixed(2)),
      );
      zoomRef.current = next;
      const clamped = clampPan(panRef.current.x, panRef.current.y, next);
      panRef.current = clamped;
      applyCameraRigTransform(clamped.x, clamped.y, next);
      setZoom(next);
      setHasPanOffset(Math.abs(clamped.x) > 0.05 || Math.abs(clamped.y) > 0.05);
    }, [applyCameraRigTransform, clampPan]);

    const handleZoomOut = useCallback(() => {
      const next = Math.max(
        MIN_ZOOM,
        Number((zoomRef.current - ZOOM_STEP).toFixed(2)),
      );
      zoomRef.current = next;
      const clamped = clampPan(panRef.current.x, panRef.current.y, next);
      panRef.current = clamped;
      applyCameraRigTransform(clamped.x, clamped.y, next);
      setZoom(next);
      setHasPanOffset(Math.abs(clamped.x) > 0.05 || Math.abs(clamped.y) > 0.05);
    }, [applyCameraRigTransform, clampPan]);

    const handleResetView = useCallback(() => {
      zoomRef.current = 1;
      panRef.current = { x: 0, y: 0 };
      applyCameraRigTransform(0, 0, 1);
      setZoom(1);
      setHasPanOffset(false);
    }, [applyCameraRigTransform]);

    const handlePointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (zoomRef.current <= 1.01) return;
        const targetEl = e.target as HTMLElement;
        if (
          targetEl.closest(
            '.mg-quick-roll-btn, .mg-dice-hit-btn, .mg-ctrl-btn, .mg-ctrl-icon-btn, .mg-ctrl-zoom-readout',
          )
        ) {
          return;
        }
        didDragRef.current = false;
        dragRef.current = {
          tracking: true,
          dragging: false,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origX: panRef.current.x,
          origY: panRef.current.y,
        };
      },
      [],
    );

    // ZERO React setState calls during pointermove! Direct GPU transform update only.
    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const d = dragRef.current;
        if (!d.tracking) return;
        const dxPx = e.clientX - d.startX;
        const dyPx = e.clientY - d.startY;

        if (!d.dragging) {
          if (Math.hypot(dxPx, dyPx) < DRAG_THRESHOLD_PX) return;
          d.dragging = true;
          didDragRef.current = true;
          viewportRef.current?.classList.add('mg-board-viewport--dragging');
          if (!e.currentTarget.hasPointerCapture(d.pointerId)) {
            e.currentTarget.setPointerCapture(d.pointerId);
          }
        }

        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const dxPct = (dxPx / rect.width) * 100;
        const dyPct = (dyPx / rect.height) * 100;
        const nextPan = clampPan(
          d.origX + dxPct,
          d.origY + dyPct,
          zoomRef.current,
        );
        panRef.current = nextPan;
        applyCameraRigTransform(nextPan.x, nextPan.y, zoomRef.current);
      },
      [applyCameraRigTransform, clampPan],
    );

    const handlePointerEnd = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const d = dragRef.current;
        if (!d.tracking) return;
        const wasDragging = d.dragging;
        d.tracking = false;
        d.dragging = false;

        if (wasDragging) {
          viewportRef.current?.classList.remove('mg-board-viewport--dragging');
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          const isOffset =
            Math.abs(panRef.current.x) > 0.05 ||
            Math.abs(panRef.current.y) > 0.05;
          setHasPanOffset((prev) => (prev === isOffset ? prev : isOffset));
        }
      },
      [],
    );

    const handleClickCapture = useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (didDragRef.current) {
          e.stopPropagation();
          e.preventDefault();
          didDragRef.current = false;
        }
      },
      [],
    );

    const handleSwitchTo25d = useCallback(() => {
      onCameraModeChange?.('2.5d');
    }, [onCameraModeChange]);

    const is3dMode = cameraMode === '3d';
    const effective2dCamera = reducedMotion ? '2d' : cameraMode;

    const shellModeClass = is3dMode
      ? 'mg-board-shell--3d'
      : effective2dCamera === '2.5d'
        ? 'mg-board-shell--25d'
        : 'mg-board-shell--2d';

    return (
      <section
        className={`mg-board-shell ${shellModeClass}`}
        aria-label="Bàn cờ Tỷ Phú Việt Nam 40 ô"
      >
        {/* Ergonomic 3-Mode Camera & View Control Bar (>= 44x44px touch targets) */}
        <div className="mg-board-controls">
          <div
            className="mg-camera-toggle"
            role="group"
            aria-label="Góc nhìn bàn cờ"
          >
            <button
              type="button"
              className={`mg-ctrl-btn ${
                cameraMode === '3d' ? 'mg-ctrl-btn--active' : ''
              }`}
              onClick={() => onCameraModeChange?.('3d')}
              aria-pressed={cameraMode === '3d'}
            >
              <span className="mg-ctrl-3d-dot" aria-hidden="true" />
              3D Thực Tế
            </button>
            <button
              type="button"
              className={`mg-ctrl-btn ${
                cameraMode === '2.5d' ? 'mg-ctrl-btn--active' : ''
              }`}
              onClick={() => onCameraModeChange?.('2.5d')}
              aria-pressed={cameraMode === '2.5d'}
            >
              2.5D Nghiêng
            </button>
            <button
              type="button"
              className={`mg-ctrl-btn ${
                cameraMode === '2d' ? 'mg-ctrl-btn--active' : ''
              }`}
              onClick={() => onCameraModeChange?.('2d')}
              aria-pressed={cameraMode === '2d'}
            >
              2D Vuông Góc
            </button>
          </div>

          {is3dMode ? null : (
            <div
              className="mg-zoom-controls"
              role="group"
              aria-label="Thu phóng bàn cờ"
            >
              <button
                type="button"
                className="mg-ctrl-icon-btn"
                onClick={handleZoomOut}
                disabled={zoom <= MIN_ZOOM}
                aria-label="Thu nhỏ bàn cờ"
              >
                -
              </button>
              <button
                type="button"
                className="mg-ctrl-zoom-readout"
                onClick={handleResetView}
                disabled={zoom === 1 && !hasPanOffset}
                aria-label="Đặt lại góc nhìn 100%"
                title="Đặt lại 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="mg-ctrl-icon-btn"
                onClick={handleZoomIn}
                disabled={zoom >= MAX_ZOOM}
                aria-label="Phóng to bàn cờ"
              >
                +
              </button>
            </div>
          )}
        </div>

        {/* Aspect-ratio 1:1 Viewport (CLS = 0.0000 across 3D / 2.5D / 2D) */}
        {is3dMode ? (
          <div className="mg-board-viewport mg-board-viewport--3d">
            <Board3DErrorBoundary onFallback25d={handleSwitchTo25d}>
              <Suspense fallback={<Board3DSkeleton />}>
                <LazyMonopolyBoardWebGL3D
                  gameState={gameState}
                  activePlayerId={resolvedActivePlayerId}
                  localPlayerId={localPlayerId}
                  selectedTileId={selectedTileId}
                  onSelectTile={onSelectTile}
                  recentEvents={recentEvents}
                  isRollingDice={isRollingDice}
                  diceOverride={diceOverride}
                  diceRollNonce={diceRollNonce}
                  onQuickRoll={onQuickRoll}
                  canRoll={canRoll}
                  gameSpeed={gameSpeed}
                  cardSpotlight={forwardedSpotlight}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            </Board3DErrorBoundary>
          </div>
        ) : (
          <div
            ref={viewportRef}
            className={`mg-board-viewport ${
              zoom > 1.01 ? 'mg-board-viewport--pannable' : ''
            }`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onClickCapture={handleClickCapture}
          >
            <div ref={cameraRigRef} className="mg-board-camera-rig">
              <div className="mg-board-perspective-plane">
                {/* Multi-Layered Sculpted Mahogany & Brushed Antique-Gold Plinth */}
                <div className="mg-board-bezel">
                  <span
                    className="mg-bezel-clasp mg-bezel-clasp--tl"
                    aria-hidden="true"
                  />
                  <span
                    className="mg-bezel-clasp mg-bezel-clasp--tr"
                    aria-hidden="true"
                  />
                  <span
                    className="mg-bezel-clasp mg-bezel-clasp--bl"
                    aria-hidden="true"
                  />
                  <span
                    className="mg-bezel-clasp mg-bezel-clasp--br"
                    aria-hidden="true"
                  />

                  <div className="mg-board-grid-stage">
                    {/* True 11x11 Monopoly Grid */}
                    <div className="mg-board-grid">
                      {/* 40 Perimeter Tiles (Primitive-Prop Isolated for 0 wasted re-renders) */}
                      {BOARD_TILES.map((tile) => {
                        const slot = TILE_GRID_SLOTS[tile.index];
                        const prop = gameState.properties[tile.index];
                        const ownerId = prop?.ownerId ?? null;
                        const ownerColor = ownerId
                          ? (ownerColorById[ownerId] ?? null)
                          : null;
                        const ownerName = ownerId
                          ? (ownerNameById[ownerId] ?? null)
                          : null;
                        const tileHasMonopoly = Boolean(
                          tile.colorGroup &&
                            ownerId &&
                            monopolyGroupOwners[tile.colorGroup] === ownerId,
                        );
                        const isActiveLanding = Boolean(
                          activePlayer &&
                            !activePlayer.bankrupt &&
                            activePlayer.position === tile.index,
                        );
                        const isPendingBuy =
                          gameState.pendingBuyTileIndex === tile.index;
                        const isSpotlightTile = Boolean(
                          effectiveSpotlight &&
                            effectiveSpotlight.tileIndex === tile.index,
                        );

                        return (
                          <BoardTileCell
                            key={tile.index}
                            tile={tile}
                            slot={slot}
                            ownerId={ownerId}
                            ownerColor={ownerColor}
                            ownerName={ownerName}
                            houses={prop?.houses ?? 0}
                            hasHotel={Boolean(prop?.hotel)}
                            mortgaged={Boolean(prop?.mortgaged)}
                            hasMonopoly={tileHasMonopoly}
                            isSelected={selectedTileId === tile.index}
                            isActiveLanding={isActiveLanding}
                            isPendingBuy={isPendingBuy}
                            cardSpotlightDeck={
                              isSpotlightTile && effectiveSpotlight
                                ? effectiveSpotlight.deck
                                : null
                            }
                            cardSpotlightStage={
                              isSpotlightTile && effectiveSpotlight
                                ? effectiveSpotlight.stage
                                : null
                            }
                            cardSpotlightSentiment={
                              isSpotlightTile && effectiveSpotlight
                                ? (effectiveSpotlight.sentiment ?? null)
                                : null
                            }
                            freeParkingPot={
                              tile.index === 20 ? gameState.freeParkingPot : 0
                            }
                            showFreeParkingPot={
                              tile.index === 20 && showFreeParkingPot
                            }
                            reducedMotion={reducedMotion}
                            onSelect={onSelectTile}
                          />
                        );
                      })}

                      {/* Center Imperial Lacquer Arena (cols 2..10, rows 2..10) */}
                      <div className="mg-center-arena">
                        {!centerImgFailed ? (
                          <img
                            src={BOARD_MEDIA.boardCenter}
                            alt="Bản đồ trung tâm Ai Là Tỷ Phú Việt Nam"
                            width={720}
                            height={720}
                            loading="eager"
                            decoding="async"
                            draggable={false}
                            className="mg-center-artwork"
                            onError={() => setCenterImgFailed(true)}
                          />
                        ) : null}
                        <div
                          className="mg-center-vignette"
                          aria-hidden="true"
                        />

                        {/* Top Luxury Emblem & Live Bank Supply Pills */}
                        <div className="mg-center-top-bar">
                          <div className="mg-emblem-plaque">
                            <span className="mg-emblem-title">
                              AI LÀ TỶ PHÚ?
                            </span>
                            <span className="mg-emblem-sub">
                              Cờ Tỷ Phú Việt Nam · Lượt {gameState.turnNumber}
                            </span>
                          </div>

                          <div className="mg-center-pills">
                            <span
                              className={`mg-bank-pill ${
                                lowHouses || lowHotels
                                  ? 'mg-bank-pill--low'
                                  : ''
                              }`}
                              title="Nguồn cung xây dựng còn lại của Ngân Hàng"
                            >
                              <span
                                className="mg-pill-dot mg-pill-dot--house"
                                aria-hidden="true"
                              />
                              <span>
                                {gameState.bankHousesRemaining}/
                                {MONOPOLY_CONSTANTS.MAX_BANK_HOUSES} Nhà
                              </span>
                              <span className="mg-pill-sep" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className="mg-pill-dot mg-pill-dot--hotel"
                                aria-hidden="true"
                              />
                              <span>
                                {gameState.bankHotelsRemaining}/
                                {MONOPOLY_CONSTANTS.MAX_BANK_HOTELS} Khách sạn
                              </span>
                            </span>

                            {showFreeParkingPot ? (
                              <span
                                className="mg-jackpot-pill"
                                title="Quỹ Đỗ Xe Miễn Phí đang tích lũy"
                              >
                                Quỹ Đỗ Xe:{' '}
                                {formatVndK(gameState.freeParkingPot)}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Upper-Left Physical 5-Layer 3D Stacked Deck: Co Hoi */}
                        <StackedCardDeck
                          variant="chance"
                          count={chanceDeckCount}
                          drawing={drawingDeck === 'chance'}
                          spotlightStage={
                            effectiveSpotlight?.deck === 'chance'
                              ? effectiveSpotlight.stage
                              : null
                          }
                          spotlightSentiment={
                            effectiveSpotlight?.deck === 'chance'
                              ? (effectiveSpotlight.sentiment ?? null)
                              : null
                          }
                          imgSrc={BOARD_MEDIA.deckChance}
                          label="Chồng bài Cơ Hội"
                          badgeText="CƠ HỘI"
                          fallbackGlyph="?"
                        />

                        {/* Central Gilded Medallion & Physics 3D Dice Tray */}
                        <div className="mg-center-dice-hub">
                          <div
                            className={`mg-dice-medallion ${
                              canRoll ? 'mg-dice-medallion--ready' : ''
                            }`}
                          >
                            <Dice3DCanvas
                              dice={displayedDice}
                              rolling={isRollingDice}
                              diceRollNonce={diceRollNonce}
                              isDoubles={isDoubles}
                              size="md"
                              gameSpeed={gameSpeed}
                              onRollClick={canRoll ? onQuickRoll : undefined}
                              disabled={!canRoll || isRollingDice}
                              reducedMotion={reducedMotion}
                            />

                            {canRoll && onQuickRoll ? (
                              <button
                                type="button"
                                className="mg-quick-roll-btn"
                                onClick={onQuickRoll}
                                disabled={isRollingDice}
                              >
                                {isRollingDice
                                  ? 'Đang tung...'
                                  : 'Tung Xúc Xắc'}
                              </button>
                            ) : (
                              <span className="mg-dice-readout-pill">
                                {isRollingDice
                                  ? 'Đang tung...'
                                  : isDoubles
                                    ? `Tung Đôi ${displayedDice[0]}-${displayedDice[1]} (${diceTotal})`
                                    : `Tổng: ${diceTotal}`}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Lower-Right Physical 5-Layer 3D Stacked Deck: Khi Van */}
                        <StackedCardDeck
                          variant="chest"
                          count={communityDeckCount}
                          drawing={drawingDeck === 'community_chest'}
                          spotlightStage={
                            effectiveSpotlight?.deck === 'community_chest'
                              ? effectiveSpotlight.stage
                              : null
                          }
                          spotlightSentiment={
                            effectiveSpotlight?.deck === 'community_chest'
                              ? (effectiveSpotlight.sentiment ?? null)
                              : null
                          }
                          imgSrc={BOARD_MEDIA.deckChest}
                          label="Chồng bài Khí Vận"
                          badgeText="KHÍ VẬN"
                          fallbackGlyph="★"
                        />
                      </div>
                    </div>

                    {/* Upright 3D Pedestal Tokens (inherits preserve-3d without grid clipping) */}
                    <BoardTokenLayer
                      players={gameState.players}
                      activePlayerId={resolvedActivePlayerId}
                      localPlayerId={localPlayerId}
                      gameSpeed={gameSpeed}
                      reducedMotion={reducedMotion}
                    />

                    {/* Unified High-FPS Canvas2D VFX Engine (0% idle CPU) */}
                    <BoardFxCanvas
                      gameState={gameState}
                      recentEvents={recentEvents}
                      gameSpeed={gameSpeed}
                      cardSpotlight={forwardedSpotlight}
                      reducedMotion={reducedMotion}
                    />

                    {/* Event-Driven Floating Coin / Rent / Doubles / Monopoly Badges */}
                    <FloatingFxLayer
                      gameState={gameState}
                      recentEvents={recentEvents}
                      gameSpeed={gameSpeed}
                      reducedMotion={reducedMotion}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    );
  },
);

MonopolyBoard3D.displayName = 'MonopolyBoard3D';
