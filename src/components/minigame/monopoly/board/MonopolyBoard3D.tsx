import React, { useCallback, useMemo, useRef, useState } from 'react';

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
  ColorGroup,
  GameEvent,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';

import {
  BOARD_MEDIA,
  getPlayerAccentColor,
  TILE_GRID_SLOTS,
} from './boardGeometry';
import { BoardTileCell } from './BoardTileCell';
import { BoardTokenLayer } from './BoardTokenLayer';
import { Dice3DCanvas } from './Dice3DCanvas';
import { FloatingFxLayer } from './FloatingFxLayer';

export interface MonopolyBoard3DProps {
  gameState: MonopolyGameState;
  activePlayerId?: string | null;
  localPlayerId?: string | null;
  selectedTileId: number | null;
  onSelectTile: (tileId: number) => void;
  recentEvents: GameEvent[];
  isRollingDice?: boolean;
  diceOverride?: [number, number] | null;
  cameraMode: '2.5d' | '2d';
  onCameraModeChange?: (mode: '2.5d' | '2d') => void;
  onQuickRoll?: () => void;
  canRoll?: boolean;
  reducedMotion?: boolean;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 1.9;
const ZOOM_STEP = 0.25;

export const MonopolyBoard3D: React.FC<MonopolyBoard3DProps> = ({
  gameState,
  activePlayerId,
  localPlayerId,
  selectedTileId,
  onSelectTile,
  recentEvents,
  isRollingDice = false,
  diceOverride = null,
  cameraMode,
  onCameraModeChange,
  onQuickRoll,
  canRoll = false,
  reducedMotion = false,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [centerImgFailed, setCenterImgFailed] = useState(false);
  const [chanceImgFailed, setChanceImgFailed] = useState(false);
  const [chestImgFailed, setChestImgFailed] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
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

  // Lookup maps for owner colors, names, and completed monopolies
  const { ownerColorById, ownerNameById, monopolyGroupOwners } = useMemo(() => {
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

  const activeDrawnDeck = gameState.lastDrawnCard?.card.deck ?? null;
  const lowHouses = gameState.bankHousesRemaining <= 4;
  const lowHotels = gameState.bankHotelsRemaining <= 2;
  const showFreeParkingPot =
    gameState.rules.freeParkingPot || gameState.freeParkingPot > 0;

  // Online server omits hidden deck order (`json:"-"`), so fallback to 16 minus held GOOJF cards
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
    const chestFallback = Math.max(1, COMMUNITY_CHEST_CARDS.length - heldChest);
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

  const clampPan = useCallback((nx: number, ny: number, targetZoom: number) => {
    if (targetZoom <= 1.01) return { x: 0, y: 0 };
    const limit = ((targetZoom - 1) / targetZoom) * 42;
    return {
      x: Math.max(-limit, Math.min(limit, nx)),
      y: Math.max(-limit, Math.min(limit, ny)),
    };
  }, []);

  const handleZoomIn = () => {
    setZoom((prev) => {
      const next = Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2)));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handleZoomOut = () => {
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2)));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1.01) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dxPct = ((e.clientX - dragRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragRef.current.startY) / rect.height) * 100;
    setPan(
      clampPan(
        dragRef.current.origX + dxPct,
        dragRef.current.origY + dyPct,
        zoom,
      ),
    );
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const effectiveCamera = reducedMotion ? '2d' : cameraMode;

  return (
    <section
      className={`mg-board-shell ${
        effectiveCamera === '2.5d'
          ? 'mg-board-shell--25d'
          : 'mg-board-shell--2d'
      }`}
      aria-label="Bàn cờ Tỷ Phú Việt Nam 40 ô"
    >
      {/* Ergonomic Camera & Zoom Control Bar (>= 44x44px touch targets) */}
      <div className="mg-board-controls">
        <div
          className="mg-camera-toggle"
          role="group"
          aria-label="Góc nhìn bàn cờ"
        >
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
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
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
      </div>

      {/* Aspect-ratio 1:1 Viewport (CLS = 0.0000) */}
      <div
        className={`mg-board-viewport ${
          zoom > 1.01 ? 'mg-board-viewport--pannable' : ''
        } ${isDragging ? 'mg-board-viewport--dragging' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div
          className="mg-board-camera-rig"
          style={{
            transform: `translate3d(${pan.x.toFixed(2)}%, ${pan.y.toFixed(
              2,
            )}%, 0) scale(${zoom.toFixed(2)})`,
          }}
        >
          <div className="mg-board-perspective-plane">
            {/* Sculpted Mahogany & Antique-Gold Outer Frame */}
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

              {/* True 11x11 Monopoly Grid */}
              <div className="mg-board-grid">
                {/* 40 Perimeter Tiles */}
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

                  return (
                    <BoardTileCell
                      key={tile.index}
                      tile={tile}
                      slot={slot}
                      property={prop}
                      ownerColor={ownerColor}
                      ownerName={ownerName}
                      hasMonopoly={tileHasMonopoly}
                      isSelected={selectedTileId === tile.index}
                      isActiveLanding={isActiveLanding}
                      isPendingBuy={isPendingBuy}
                      freeParkingPot={gameState.freeParkingPot}
                      showFreeParkingPot={showFreeParkingPot}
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
                  <div className="mg-center-vignette" aria-hidden="true" />

                  {/* Top Luxury Emblem & Live Bank Supply Pills */}
                  <div className="mg-center-top-bar">
                    <div className="mg-emblem-plaque">
                      <span className="mg-emblem-title">AI LÀ TỶ PHÚ?</span>
                      <span className="mg-emblem-sub">
                        Cờ Tỷ Phú Việt Nam · Lượt {gameState.turnNumber}
                      </span>
                    </div>

                    <div className="mg-center-pills">
                      <span
                        className={`mg-bank-pill ${
                          lowHouses || lowHotels ? 'mg-bank-pill--low' : ''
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
                          Quỹ Đỗ Xe: {formatVndK(gameState.freeParkingPot)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Upper-Left 3D Stacked Deck: Co Hoi (Chance) */}
                  <div
                    className={`mg-deck-stack mg-deck-stack--chance ${
                      activeDrawnDeck === 'chance'
                        ? 'mg-deck-stack--drawing'
                        : ''
                    }`}
                    aria-label={`Chồng bài Cơ Hội, còn ${chanceDeckCount} lá`}
                  >
                    <span
                      className="mg-deck-layer mg-deck-layer--2"
                      aria-hidden="true"
                    />
                    <span
                      className="mg-deck-layer mg-deck-layer--1"
                      aria-hidden="true"
                    />
                    <div className="mg-deck-top-card">
                      {chanceImgFailed ? (
                        <span className="mg-deck-fallback">?</span>
                      ) : (
                        <img
                          src={BOARD_MEDIA.deckChance}
                          alt="Chồng bài Cơ Hội"
                          width={120}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="mg-deck-img"
                          onError={() => setChanceImgFailed(true)}
                        />
                      )}
                      <span className="mg-deck-badge">
                        CƠ HỘI ({chanceDeckCount})
                      </span>
                    </div>
                  </div>

                  {/* Central Gilded Medallion & 3D Dice Rolling Tray */}
                  <div className="mg-center-dice-hub">
                    <div
                      className={`mg-dice-medallion ${
                        canRoll ? 'mg-dice-medallion--ready' : ''
                      }`}
                    >
                      <Dice3DCanvas
                        dice={displayedDice}
                        rolling={isRollingDice}
                        isDoubles={isDoubles}
                        size="md"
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
                          {isRollingDice ? 'Đang tung...' : 'Tung Xúc Xắc'}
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

                  {/* Lower-Right 3D Stacked Deck: Khi Van (Community Chest) */}
                  <div
                    className={`mg-deck-stack mg-deck-stack--chest ${
                      activeDrawnDeck === 'community_chest'
                        ? 'mg-deck-stack--drawing'
                        : ''
                    }`}
                    aria-label={`Chồng bài Khí Vận, còn ${communityDeckCount} lá`}
                  >
                    <span
                      className="mg-deck-layer mg-deck-layer--2"
                      aria-hidden="true"
                    />
                    <span
                      className="mg-deck-layer mg-deck-layer--1"
                      aria-hidden="true"
                    />
                    <div className="mg-deck-top-card">
                      {chestImgFailed ? (
                        <span className="mg-deck-fallback">★</span>
                      ) : (
                        <img
                          src={BOARD_MEDIA.deckChest}
                          alt="Chồng bài Khí Vận"
                          width={120}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="mg-deck-img"
                          onError={() => setChestImgFailed(true)}
                        />
                      )}
                      <span className="mg-deck-badge">
                        KHÍ VẬN ({communityDeckCount})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Animated Parabolic Hopping Player Tokens */}
                <BoardTokenLayer
                  players={gameState.players}
                  activePlayerId={resolvedActivePlayerId}
                  localPlayerId={localPlayerId}
                  reducedMotion={reducedMotion}
                />

                {/* Event-Driven Floating Coin / Rent / Doubles / Monopoly FX */}
                <FloatingFxLayer
                  gameState={gameState}
                  recentEvents={recentEvents}
                  reducedMotion={reducedMotion}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
