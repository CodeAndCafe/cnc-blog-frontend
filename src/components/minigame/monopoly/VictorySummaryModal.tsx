'use client';

import { Link } from '@tanstack/react-router';
import {
  Award,
  Crown,
  LogIn,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import React, { memo, useEffect, useMemo, useRef } from 'react';

import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import { computeFinalStandings } from '@/lib/minigame/monopoly/scoring';
import type {
  MonopolyGameState,
  PlayerState,
} from '@/lib/minigame/monopoly/types';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board/TokenAvatar';
import { CollectorDialogShell } from '@/components/minigame/monopoly/CollectorDialogShell';
import {
  getModeLabelVi,
  getPlayerColor,
} from '@/components/minigame/monopoly/monopolyUiHelpers';

export interface VictorySummaryModalProps {
  open: boolean;
  gameState: MonopolyGameState;
  localPlayerId: string | null;
  isGuestViewer: boolean;
  onPlayAgain: () => void;
  onGoLeaderboard: () => void;
  onClose: () => void;
}

interface CelebrationParticle {
  kind: 'confetti' | 'spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  spin: number;
  phase: number;
}

const CELEBRATION_PALETTE = [
  '#FDE047',
  '#F59E0B',
  '#34D399',
  '#10B981',
  '#FBBF24',
  '#F97316',
  '#FEF08A',
] as const;

const VictoryFireworksCanvas = memo(function VictoryFireworksCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      const nextDpr = Math.min(
        window.devicePixelRatio || 1,
        nextW < 640 ? 1 : 1.5,
      );
      if (nextW === width && nextH === height && nextDpr === dpr) return;
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };

    syncCanvasSize();

    const drawStaticGlow = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < 24; i += 1) {
        const px = (((i * 73) % 94) + 3) * 0.01 * width;
        const py = (((i * 41) % 80) + 10) * 0.01 * height;
        ctx.fillStyle = CELEBRATION_PALETTE[i % CELEBRATION_PALETTE.length];
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(px, py, 2.2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    if (reducedMotion) {
      drawStaticGlow();
      const ro =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              syncCanvasSize();
              drawStaticGlow();
            })
          : null;
      ro?.observe(canvas);
      return () => ro?.disconnect();
    }

    const particles: CelebrationParticle[] = [];
    const MAX_PARTICLES = 96;

    const spawnFireworkBurst = (originX: number, originY: number) => {
      const burstCount = 18;
      for (let i = 0; i < burstCount; i += 1) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const angle =
          (Math.PI * 2 * i) / burstCount + (Math.random() - 0.5) * 0.2;
        const speed = 42 + Math.random() * 88;
        particles.push({
          kind: 'spark',
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 14,
          size: 1.8 + Math.random() * 2.2,
          color:
            CELEBRATION_PALETTE[
              Math.floor(Math.random() * CELEBRATION_PALETTE.length)
            ],
          alpha: 1,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.55,
          spin: 0,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const spawnConfettiRibbon = (randomY: boolean) => {
      if (particles.length >= MAX_PARTICLES) return;
      particles.push({
        kind: 'confetti',
        x: Math.random() * Math.max(width, 200),
        y: randomY ? Math.random() * Math.max(height, 140) : -8,
        vx: (Math.random() - 0.5) * 28,
        vy: 28 + Math.random() * 44,
        size: 4 + Math.random() * 4,
        color:
          CELEBRATION_PALETTE[
            Math.floor(Math.random() * CELEBRATION_PALETTE.length)
          ],
        alpha: 0.9,
        life: 0,
        maxLife: 3.2 + Math.random() * 2.4,
        spin: 3.5 + Math.random() * 4.5,
        phase: Math.random() * Math.PI * 2,
      });
    };

    // Initial golden burst & confetti shower
    for (let i = 0; i < 32; i += 1) {
      spawnConfettiRibbon(true);
    }
    spawnFireworkBurst(width * 0.24, height * 0.36);
    spawnFireworkBurst(width * 0.78, height * 0.32);

    let rafId = 0;
    let lastTs = performance.now();
    let burstTimer = 0.65;
    let paused = typeof document !== 'undefined' && document.hidden;

    const tick = (now: number) => {
      if (paused) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      burstTimer -= dt;
      if (burstTimer <= 0) {
        burstTimer = 1.15 + Math.random() * 0.75;
        spawnFireworkBurst(
          width * (0.14 + Math.random() * 0.72),
          height * (0.18 + Math.random() * 0.42),
        );
      }

      if (particles.length < 44 && Math.random() < 0.45) {
        spawnConfettiRibbon(false);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.y > height + 14) {
          particles.splice(i, 1);
          continue;
        }

        const progress = p.life / p.maxLife;
        if (p.kind === 'spark') {
          p.vy += 88 * dt;
          p.vx *= 0.975;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const alpha = Math.max(0, (1 - progress) * p.alpha);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - progress * 0.45), 0, Math.PI * 2);
          ctx.fill();
        } else {
          p.phase += p.spin * dt;
          p.x += (p.vx + Math.sin(p.phase) * 18) * dt;
          p.y += p.vy * dt;
          const alpha = Math.max(
            0,
            (1 - Math.max(0, progress - 0.72) / 0.28) * p.alpha,
          );
          const scaleY = Math.max(0.22, Math.abs(Math.cos(p.phase)));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.phase * 0.6) * 0.55);
          ctx.fillStyle = p.color;
          ctx.fillRect(
            -p.size * 0.5,
            -p.size * 0.28 * scaleY,
            p.size,
            p.size * 0.56 * scaleY,
          );
          ctx.restore();
        }
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      paused = document.hidden;
      if (!paused && rafId === 0) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      } else if (paused && rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncCanvasSize())
        : null;
    ro?.observe(canvas);

    if (!paused) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      ro?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
});

export const VictorySummaryModal = memo(function VictorySummaryModal({
  open,
  gameState,
  localPlayerId,
  isGuestViewer,
  onPlayAgain,
  onGoLeaderboard,
  onClose,
}: VictorySummaryModalProps) {
  const playerById = useMemo(() => {
    const map = new Map<string, PlayerState>();
    for (const p of gameState.players) {
      map.set(p.id, p);
    }
    return map;
  }, [gameState.players]);

  const standings = useMemo(
    () =>
      gameState.standings.length > 0
        ? gameState.standings
        : computeFinalStandings(gameState),
    [gameState],
  );

  if (!open || gameState.phase !== 'game_over') {
    return null;
  }

  const winner = standings[0];
  const localStanding = standings.find((s) => s.playerId === localPlayerId);
  const localWon = Boolean(localStanding && localStanding.placement === 1);

  return (
    <CollectorDialogShell
      open={open}
      onClose={onClose}
      title={localWon ? 'Chúc Mừng! Bạn Là Tỷ Phú!' : 'Tổng Kết Ván Đấu'}
      subtitle={`${getModeLabelVi(gameState.mode, gameState.botDifficulty)} · ${
        gameState.ruleMode === 'official'
          ? 'Luật Chuẩn Xếp Hạng'
          : 'Luật Nhà Giao Hữu'
      } · ${gameState.turnNumber} lượt`}
      accentColor="#D97706"
      size="lg"
      badge={
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          HOÀN TẤT TRẬN ĐẤU
        </span>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onGoLeaderboard}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 text-sm font-bold text-amber-800 transition hover:bg-amber-500/20 dark:text-amber-200"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Về Bảng Xếp Hạng
          </button>

          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Chơi Ván Mới
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Winner Hero Banner with DPR-capped Canvas2D Fireworks & Golden Confetti */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 p-5 text-white shadow-lg">
          <VictoryFireworksCanvas />

          <div className="relative z-10 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <img
              src="/minigames/monopoly/trophy-gold.webp"
              alt="Cúp Vàng Tỷ Phú"
              width={96}
              height={96}
              className="h-24 w-24 shrink-0 rounded-2xl border border-amber-400/40 bg-slate-950/40 object-contain p-1.5 shadow-md"
            />
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Crown className="h-4 w-4" aria-hidden="true" />
                Nhà Vô Địch Ván Đấu
              </p>
              <h3 className="mt-1 truncate text-2xl font-black tracking-tight">
                {winner?.displayName ?? 'Tỷ Phú Việt Nam'}
              </h3>
              {winner ? (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className="font-mono rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold text-amber-200">
                    Tài sản ròng: {formatVndK(winner.netWorth)}
                  </span>
                  <span className="font-mono rounded-lg bg-emerald-500/25 px-2.5 py-1 text-xs font-bold text-emerald-200">
                    Điểm xếp hạng: {winner.score.toLocaleString('vi-VN')}
                  </span>
                </div>
              ) : null}
            </div>

            {localStanding ? (
              <div className="shrink-0 rounded-xl border border-amber-400/40 bg-slate-950/55 px-4 py-3 text-center backdrop-blur-sm">
                <p className="text-[11px] uppercase tracking-wider text-emerald-200">
                  Kết Quả Của Bạn
                </p>
                <p className="mt-0.5 text-lg font-black text-amber-300">
                  Hạng #{localStanding.placement}
                </p>
                <p
                  className={cn(
                    'font-mono mt-0.5 inline-flex items-center gap-1 text-xs font-extrabold',
                    localStanding.eloDelta >= 0
                      ? 'text-emerald-300'
                      : 'text-rose-300',
                  )}
                >
                  {localStanding.eloDelta >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {localStanding.eloDelta >= 0
                    ? `+${localStanding.eloDelta}`
                    : localStanding.eloDelta}{' '}
                  ELO
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Ranked Standings Breakdown */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Bảng Tổng Sắp & Phân Tích Tài Sản
          </h4>
          <div className="space-y-2">
            {standings.map((entry) => {
              const player = playerById.get(entry.playerId);
              const assetValue = Math.max(0, entry.netWorth - entry.finalCash);
              const isLocal = entry.playerId === localPlayerId;
              return (
                <div
                  key={entry.playerId}
                  className={cn(
                    'flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between',
                    isLocal
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'font-mono flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-black',
                        entry.placement === 1
                          ? 'bg-amber-400 text-slate-950'
                          : entry.placement === 2
                            ? 'bg-slate-300 text-slate-900'
                            : entry.placement === 3
                              ? 'bg-orange-400/80 text-slate-950'
                              : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                      )}
                    >
                      #{entry.placement}
                    </span>

                    <TokenAvatar
                      tokenId={entry.tokenId}
                      playerColor={getPlayerColor(
                        player?.seatIndex ?? entry.placement - 1,
                      )}
                      size={36}
                      label={entry.displayName}
                    />

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[var(--ink-primary)]">
                          {entry.displayName}
                          {isLocal ? ' (Bạn)' : ''}
                        </p>
                        <span className="rounded-md bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                          {entry.playerType === 'user'
                            ? 'Thành viên'
                            : entry.playerType === 'guest'
                              ? 'Khách'
                              : 'Bot AI'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                        Tiền mặt: {formatVndK(entry.finalCash)} · Đất & Nhà:{' '}
                        {formatVndK(assetValue)} · {entry.propertiesOwned} ô ·{' '}
                        {entry.monopoliesCount} bộ màu
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-2 sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] uppercase text-[var(--ink-muted)]">
                        Tài sản ròng
                      </p>
                      <p className="font-mono text-sm font-extrabold text-[var(--ink-primary)]">
                        {formatVndK(entry.netWorth)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase text-[var(--ink-muted)]">
                        Điểm / ELO
                      </p>
                      <p className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                        {entry.score.toLocaleString('vi-VN')}
                        {entry.playerType !== 'bot' ? (
                          <span
                            className={cn(
                              'ml-1.5 text-xs',
                              entry.eloDelta >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400',
                            )}
                          >
                            (
                            {entry.eloDelta >= 0
                              ? `+${entry.eloDelta}`
                              : entry.eloDelta}
                            )
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Guest Claim CTA */}
        {isGuestViewer ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Sparkles
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300"
                aria-hidden="true"
              />
              <div className="text-xs">
                <p className="font-bold text-[var(--ink-primary)]">
                  Lưu vĩnh viễn thành tích & điểm ELO của bạn!
                </p>
                <p className="mt-0.5 text-[var(--ink-secondary)]">
                  Đăng nhập tài khoản Code & Cafe để gộp toàn bộ chiến thắng từ
                  phiên Khách vào hồ sơ chính thức.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              search={{ redirect: '/mini-game' }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Đăng Nhập Lưu Điểm
            </Link>
          </div>
        ) : null}
      </div>
    </CollectorDialogShell>
  );
});

export default VictorySummaryModal;
