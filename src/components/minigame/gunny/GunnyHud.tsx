'use client';

import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Flame,
  LogOut,
  SkipForward,
  Swords,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import React, { memo, useMemo } from 'react';

import { GUNNY_BOSSES, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyMatchController } from '@/lib/minigame/gunny/matchController';
import type {
  GunnyActorState,
  GunnyGameState,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

import { GunnyItemBar } from '@/components/minigame/gunny/GunnyItemBar';
import {
  AngleDial,
  EnergyMeter,
  FireButton,
  PowerMeter,
  TurnTimer,
} from '@/components/minigame/gunny/GunnyMeters';

const GUNNY_DEFAULT_ENERGY = 240;

export interface GunnyTopBarProps {
  gameState: GunnyGameState;
  turnStartedAtMs: number;
  timerPaused: boolean;
  isOffline: boolean;
  roomCode?: string;
  muted: boolean;
  overviewMode: boolean;
  windChangedPulse: boolean;
  onToggleMute: () => void;
  onToggleOverview: () => void;
  onOpenArmory: () => void;
  onOpenRules: () => void;
  onExit: () => void;
}

export const GunnyTopBar = memo(function GunnyTopBar({
  gameState,
  turnStartedAtMs,
  timerPaused,
  isOffline,
  roomCode,
  muted,
  overviewMode,
  windChangedPulse,
  onToggleMute,
  onToggleOverview,
  onOpenArmory,
  onOpenRules,
  onExit,
}: GunnyTopBarProps) {
  const mapSpec = GUNNY_MAPS[gameState.mapId];
  const bossActor = useMemo(
    () => gameState.actors.find((a) => a.playerType === 'boss'),
    [gameState.actors],
  );
  const bossSpec = bossActor?.bossId ? GUNNY_BOSSES[bossActor.bossId] : null;

  const turnOrder = useMemo(
    () =>
      [...gameState.actors]
        .filter((a) => a.alive)
        .sort((a, b) => a.delay - b.delay)
        .slice(0, 6),
    [gameState.actors],
  );

  const windAbs = Math.abs(gameState.wind);
  const windDir =
    gameState.wind > 0.05 ? 'right' : gameState.wind < -0.05 ? 'left' : 'calm';
  const windSeverity =
    windAbs >= 2.6 ? 'strong' : windAbs >= 1.2 ? 'medium' : 'calm';

  return (
    <header className='gn-topbar'>
      <div className='gn-topbar-row'>
        {/* Left: Arena Badge & Mode */}
        <div className='gn-arena-badge'>
          <span className='gn-arena-title'>{mapSpec.nameVi}</span>
          <span className='gn-arena-meta'>
            Vòng {gameState.roundNumber}
            {roomCode ? ` • Phòng ${roomCode}` : ''}
            {isOffline ? ' • Offline AI' : ' • Trực Tuyến'}
          </span>
        </div>

        {/* Center: Classic Gunny II Wind Gauge */}
        <div
          className={`gn-wind-gauge gn-wind-gauge--${windSeverity} ${
            windChangedPulse ? 'gn-wind-gauge--pulse' : ''
          }`}
          title='Gió ảnh hưởng trực tiếp tới quỹ đạo đạn (-4.0 đến +4.0)'
        >
          <span className='gn-wind-arrow gn-wind-arrow--left'>
            {windDir === 'left' ? '◄◄' : '·'}
          </span>
          <div className='gn-wind-center'>
            <Wind className='h-3.5 w-3.5' />
            <span className='gn-wind-val'>{windAbs.toFixed(1)}</span>
          </div>
          <span className='gn-wind-arrow gn-wind-arrow--right'>
            {windDir === 'right' ? '►►' : '·'}
          </span>
        </div>

        {/* Right: Utility Controls */}
        <div className='gn-topbar-actions'>
          <TurnTimer
            startedAtMs={turnStartedAtMs}
            limitSec={gameState.turnTimeLimitSec || 20}
            paused={timerPaused}
          />
          <button
            type='button'
            className={`gn-icon-btn ${overviewMode ? 'is-active' : ''}`}
            onClick={onToggleOverview}
            title={overviewMode ? 'Chế độ Cận Cảnh' : 'Xem Toàn Bản Đồ'}
            aria-label='Đổi góc nhìn camera'
          >
            <Eye className='h-4 w-4' />
          </button>
          <button
            type='button'
            className='gn-icon-btn'
            onClick={onOpenArmory}
            title='Kho Vũ Khí & Thông Số'
            aria-label='Mở kho vũ khí'
          >
            <Swords className='h-4 w-4' />
          </button>
          <button
            type='button'
            className='gn-icon-btn'
            onClick={onOpenRules}
            title='Hướng Dẫn & Luật Chơi'
            aria-label='Mở luật chơi'
          >
            <BookOpen className='h-4 w-4' />
          </button>
          <button
            type='button'
            className='gn-icon-btn'
            onClick={onToggleMute}
            title={muted ? 'Bật Âm Thanh' : 'Tắt Âm Thanh'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? (
              <VolumeX className='h-4 w-4' />
            ) : (
              <Volume2 className='h-4 w-4' />
            )}
          </button>
          <button
            type='button'
            className='gn-icon-btn gn-icon-btn--danger'
            onClick={onExit}
            title='Thoát Trận Đấu'
            aria-label='Thoát trận đấu'
          >
            <LogOut className='h-4 w-4' />
          </button>
        </div>
      </div>

      {/* CTB Turn Order Timeline Strip */}
      <div className='gn-ctb-strip'>
        <span className='gn-ctb-label'>Lượt:</span>
        <div className='gn-ctb-list'>
          {turnOrder.map((actor, idx) => {
            const isActive = actor.id === gameState.activeActorId;
            return (
              <div
                key={actor.id}
                className={`gn-ctb-chip gn-ctb-chip--team${actor.team} ${
                  isActive ? 'is-active' : ''
                }`}
              >
                <span className='gn-ctb-order'>{idx + 1}</span>
                <span className='gn-ctb-name'>{actor.displayName}</span>
                <span className='gn-ctb-hp'>
                  {Math.ceil((actor.hp / Math.max(1, actor.maxHp)) * 100)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Boss Raid Health Bar & Mechanic Alert Banner */}
      {bossActor && bossSpec ? (
        <div className='gn-boss-bar'>
          <div className='gn-boss-bar-head'>
            <span className='gn-boss-name'>
              BOSS: {bossActor.displayName} ({bossSpec.titleVi})
            </span>
            <span className='gn-boss-hp-num'>
              {bossActor.hp.toLocaleString('vi-VN')} /{' '}
              {bossActor.maxHp.toLocaleString('vi-VN')} HP
            </span>
          </div>
          <div className='gn-boss-hp-track'>
            <div
              className='gn-boss-hp-fill'
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, (bossActor.hp / Math.max(1, bossActor.maxHp)) * 100),
                )}%`,
              }}
            />
          </div>
          {gameState.bossBannerAlert ? (
            <div className='gn-boss-alert'>{gameState.bossBannerAlert}</div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
});

export interface GunnyBottomConsoleProps {
  controller: GunnyMatchController;
  gameState: GunnyGameState;
  myActor: GunnyActorState | null;
  activeActor: GunnyActorState | null;
  isMyTurn: boolean;
  isReplayPlaying: boolean;
  canAct: boolean;
}

/** Hold-to-repeat button: works the same for mouse, touch and pen. */
function HoldButton({
  disabled,
  label,
  hint,
  onHold,
  onRelease,
  children,
}: {
  disabled: boolean;
  label: string;
  hint: string;
  onHold: () => void;
  onRelease: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type='button'
      className='gn-ctrl-btn'
      disabled={disabled}
      aria-label={label}
      title={hint}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        onHold();
      }}
      onPointerUp={onRelease}
      onPointerCancel={onRelease}
      onLostPointerCapture={onRelease}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // Keyboard and assistive activation arrives without a pointer.
        if (e.detail !== 0) return;
        onHold();
        onRelease();
      }}
    >
      {children}
    </button>
  );
}

export const GunnyBottomConsole = memo(function GunnyBottomConsole({
  controller,
  gameState,
  myActor,
  activeActor,
  isMyTurn,
  isReplayPlaying,
  canAct,
}: GunnyBottomConsoleProps) {
  const { aim, walker } = controller;
  const weapon = myActor ? GUNNY_WEAPONS[myActor.weaponId] : GUNNY_WEAPONS.luudan;
  const danderPct = myActor
    ? Math.min(100, (myActor.dander / GUNNY_WORLD.MAX_DANDER) * 100)
    : 0;
  const powReady = (myActor?.dander ?? 0) >= GUNNY_WORLD.MAX_DANDER;
  const lastLog =
    gameState.battleLog.length > 0
      ? gameState.battleLog[gameState.battleLog.length - 1]
      : null;

  const activeBuffSummary = useMemo(() => {
    if (!myActor) return [];
    const tags: string[] = [];
    if (myActor.powActive) tags.push('POW');
    if (myActor.turnBuffs.ballMode === 'fly') tags.push('BAY');
    if (myActor.turnBuffs.ballMode === 'frost') tags.push('ĐẠN BĂNG');
    if (myActor.turnBuffs.shootCount > 1) {
      tags.push(`x${myActor.turnBuffs.shootCount} LOẠT`);
    }
    if (myActor.turnBuffs.ballCount > 1) tags.push('CHÙM 3');
    if (myActor.turnBuffs.damagePlus > 1.01) {
      tags.push(`+${Math.round((myActor.turnBuffs.damagePlus - 1) * 100)}%`);
    }
    if (myActor.turnBuffs.controlBall) tags.push('DẪN ĐƯỜNG');
    if (myActor.turnBuffs.ignoreArmor) tags.push('XUYÊN GIÁP');
    return tags;
  }, [myActor]);

  return (
    <section className='gn-console' aria-label='Bảng điều khiển pháo thủ'>
      {/* Status & Last Battle Log Strip */}
      <div className='gn-console-ticker'>
        <span className='gn-turn-indicator'>
          {isReplayPlaying
            ? 'Đang bay đạn...'
            : isMyTurn
              ? 'LƯỢT CỦA BẠN!'
              : `Đang chờ ${activeActor?.displayName ?? 'đối thủ'}...`}
        </span>
        {activeBuffSummary.length > 0 ? (
          <div className='gn-buff-pills'>
            {activeBuffSummary.map((tag) => (
              <span key={tag} className='gn-buff-pill'>
                {tag}
              </span>
            ))}
          </div>
        ) : null}
        {lastLog ? (
          <span className='gn-log-latest' title={lastLog.text}>
            {lastLog.text}
          </span>
        ) : null}
      </div>

      {/* Item & Utility Skill Bar */}
      <GunnyItemBar
        actor={myActor}
        canAct={canAct}
        onUseItem={controller.useItem}
      />

      {/* Main Artillery Cockpit */}
      <div className='gn-cockpit'>
        {/* Left: Move + Angle Dial */}
        <div className='gn-cockpit-cluster'>
          <AngleDial
            aim={aim}
            minAngle={weapon.minAngle}
            maxAngle={weapon.maxAngle}
          />

          <div className='gn-dpad'>
            <HoldButton
              disabled={!canAct}
              label='Tăng góc bắn'
              hint='Tăng góc (Mũi tên Lên / W)'
              onHold={() => aim.holdAngle(1, performance.now())}
              onRelease={() => aim.holdAngle(0, performance.now())}
            >
              <ChevronUp className='h-5 w-5' />
            </HoldButton>
            <div className='gn-dpad-mid'>
              <HoldButton
                disabled={!canAct}
                label='Di chuyển trái'
                hint='Di chuyển trái (A / Mũi tên Trái)'
                onHold={() => controller.holdWalk(-1)}
                onRelease={() => controller.releaseWalk(-1)}
              >
                <ChevronLeft className='h-5 w-5' />
              </HoldButton>
              <HoldButton
                disabled={!canAct}
                label='Di chuyển phải'
                hint='Di chuyển phải (D / Mũi tên Phải)'
                onHold={() => controller.holdWalk(1)}
                onRelease={() => controller.releaseWalk(1)}
              >
                <ChevronRight className='h-5 w-5' />
              </HoldButton>
            </div>
            <HoldButton
              disabled={!canAct}
              label='Giảm góc bắn'
              hint='Giảm góc (Mũi tên Xuống / S)'
              onHold={() => aim.holdAngle(-1, performance.now())}
              onRelease={() => aim.holdAngle(0, performance.now())}
            >
              <ChevronDown className='h-5 w-5' />
            </HoldButton>
          </div>
        </div>

        {/* Center: Iconic Graduated Power Gauge + Energy Bar */}
        <div className='gn-gauges'>
          <PowerMeter aim={aim} lastPower={myActor?.lastPower ?? null} />
          <EnergyMeter
            walker={walker}
            maxEnergy={myActor?.maxEnergy ?? GUNNY_DEFAULT_ENERGY}
          />
        </div>

        {/* Right: POW Rage Orb + Hold-to-Fire BẮN + Skip */}
        <div className='gn-fire-cluster'>
          <button
            type='button'
            className={`gn-pow-orb ${powReady ? 'is-ready' : ''} ${
              myActor?.powActive ? 'is-active' : ''
            }`}
            disabled={!canAct || (!powReady && !myActor?.powActive)}
            onClick={controller.togglePow}
            title={`Nộ khí POW (${myActor?.dander ?? 0}/200) - Phím B`}
          >
            <span
              className='gn-pow-fill'
              style={{ height: `${danderPct}%` }}
            />
            <span className='gn-pow-text'>
              <Flame className='h-4 w-4' />
              <span>POW</span>
              <small>{myActor?.dander ?? 0}</small>
            </span>
          </button>

          <FireButton aim={aim} canAct={canAct} />

          <button
            type='button'
            className='gn-skip-btn'
            disabled={!canAct}
            onClick={controller.skipTurn}
            title='Bỏ lượt (+40 Nộ, chỉ +100 Delay) - Phím P'
          >
            <SkipForward className='h-4 w-4' />
            <span>Bỏ (P)</span>
          </button>
        </div>
      </div>
    </section>
  );
});
