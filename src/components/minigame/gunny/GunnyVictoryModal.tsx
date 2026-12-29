'use client';

import { Award, RotateCcw, ShieldCheck, Skull, Trophy, X } from 'lucide-react';
import React from 'react';

import { GUNNY_BOSSES, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyMatchFinishSummary } from '@/lib/minigame/gunny/types';
import { resolveGunnyAssetUrl } from '@/lib/minigame/gunny/weapons';

export interface GunnyVictoryModalProps {
  open: boolean;
  summary: GunnyMatchFinishSummary | null;
  onPlayAgain: () => void;
  onBackToHub: () => void;
}

export function GunnyVictoryModal({
  open,
  summary,
  onPlayAgain,
  onBackToHub,
}: GunnyVictoryModalProps) {
  if (!open || !summary) return null;

  const mapSpec = GUNNY_MAPS[summary.mapId];
  const bossSpec = summary.bossId ? GUNNY_BOSSES[summary.bossId] : null;
  const trophyUrl = resolveGunnyAssetUrl('trophy.webp');

  return (
    <div
      className='gn-modal-backdrop'
      role='dialog'
      aria-modal='true'
      aria-label='Kết quả trận đấu Gunny II'
    >
      <div className={`gn-modal-card gn-victory-card ${summary.won ? 'is-win' : 'is-loss'}`}>
        <button
          type='button'
          className='gn-modal-close gn-victory-close'
          onClick={onBackToHub}
          aria-label='Về sảnh'
        >
          <X className='h-5 w-5' />
        </button>

        <div className='gn-victory-hero'>
          <div className='gn-trophy-wrap'>
            <img
              src={trophyUrl}
              alt='Cúp Vô Địch Gunny II'
              className='gn-trophy-img'
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <Trophy className='gn-trophy-fallback h-14 w-14 text-amber-400' />
          </div>
          <h2 className='gn-victory-title'>
            {summary.won ? 'CHIẾN THẮNG HUY HOÀNG!' : 'THẤT BẠI ĐÁNG TIẾC!'}
          </h2>
          <p className='gn-victory-sub'>
            {mapSpec.nameVi}
            {bossSpec ? ` • Boss ${bossSpec.nameVi}` : ''} • {summary.totalTurns} lượt
          </p>
          <div className='gn-victory-badges'>
            <span className='gn-vbadge gn-vbadge--mvp'>
              <Award className='h-4 w-4' /> MVP: {summary.mvpName}
            </span>
            {summary.bossCleared ? (
              <span className='gn-vbadge gn-vbadge--boss'>
                <ShieldCheck className='h-4 w-4' /> Hạ Gục Boss!
              </span>
            ) : null}
            {summary.myPitKos > 0 ? (
              <span className='gn-vbadge gn-vbadge--pit'>
                <Skull className='h-4 w-4' /> Đào Hố KO x{summary.myPitKos}
              </span>
            ) : null}
          </div>
        </div>

        <div className='gn-victory-stats'>
          <div className='gn-vstat'>
            <span>Tổng Sát Thương</span>
            <strong>{summary.myDamageDealt.toLocaleString('vi-VN')}</strong>
          </div>
          <div className='gn-vstat'>
            <span>Đòn Mạnh Nhất</span>
            <strong>{summary.myBestHit.toLocaleString('vi-VN')}</strong>
          </div>
          <div className='gn-vstat'>
            <span>Hạ Gục / Đào Hố</span>
            <strong>
              {summary.myKills} / {summary.myPitKos}
            </strong>
          </div>
          <div className='gn-vstat'>
            <span>Điểm Trận</span>
            <strong>+{summary.score.toLocaleString('vi-VN')}</strong>
          </div>
          <div className='gn-vstat'>
            <span>Biến Động ELO</span>
            <strong className={summary.eloDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {summary.eloDelta >= 0 ? `+${summary.eloDelta}` : summary.eloDelta}
              {summary.isOffline ? ' (Offline)' : ''}
            </strong>
          </div>
        </div>

        <div className='gn-victory-actions'>
          <button type='button' className='gn-btn-primary' onClick={onPlayAgain}>
            <RotateCcw className='h-4 w-4' /> Chơi Lại
          </button>
          <button type='button' className='gn-btn-secondary' onClick={onBackToHub}>
            Về Sảnh Gunny
          </button>
        </div>
      </div>
    </div>
  );
}
