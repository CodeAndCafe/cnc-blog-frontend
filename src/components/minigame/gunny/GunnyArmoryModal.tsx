'use client';

import { Flame, Shield, Sparkles, Swords, X } from 'lucide-react';
import React from 'react';

import type { WeaponId } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPON_LIST } from '@/lib/minigame/gunny/weapons';

export interface GunnyArmoryModalProps {
  open: boolean;
  equippedWeaponId: WeaponId;
  onClose: () => void;
}

export function GunnyArmoryModal({
  open,
  equippedWeaponId,
  onClose,
}: GunnyArmoryModalProps) {
  if (!open) return null;

  return (
    <div
      className='gn-modal-backdrop'
      role='dialog'
      aria-modal='true'
      aria-label='Kho Vũ Khí Gunny II'
      onClick={onClose}
    >
      <div className='gn-modal-card gn-modal-card--wide' onClick={(e) => e.stopPropagation()}>
        <div className='gn-modal-head'>
          <div className='gn-modal-title-wrap'>
            <Swords className='h-5 w-5 text-amber-400' />
            <h3>Kho Vũ Khí Huyền Thoại (8 Vũ Khí)</h3>
          </div>
          <button
            type='button'
            className='gn-modal-close'
            onClick={onClose}
            aria-label='Đóng'
          >
            <X className='h-5 w-5' />
          </button>
        </div>

        <div className='gn-armory-grid'>
          {GUNNY_WEAPON_LIST.map((w) => {
            const isEquipped = w.id === equippedWeaponId;
            return (
              <div
                key={w.id}
                className={`gn-weapon-card ${isEquipped ? 'is-equipped' : ''}`}
                style={{ '--gn-w-accent': w.accentColor } as React.CSSProperties}
              >
                <div className='gn-weapon-card-top'>
                  <img
                    src={w.spriteUrl}
                    alt={w.nameVi}
                    className='gn-weapon-thumb'
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <div>
                    <div className='gn-weapon-name'>
                      {w.nameVi}
                      {isEquipped ? (
                        <span className='gn-equipped-tag'>Đang trang bị</span>
                      ) : null}
                    </div>
                    <p className='gn-weapon-tagline'>{w.taglineVi}</p>
                    <div className='gn-weapon-chips'>
                      <span>Góc {w.minAngle}-{w.maxAngle}°</span>
                      <span>Đào hố {w.craterRadius}px</span>
                      <span>Delay {w.delay}</span>
                    </div>
                  </div>
                </div>

                <div className='gn-stat-bars'>
                  <div className='gn-stat-row'>
                    <span>Sát thương</span>
                    <div className='gn-stat-track'>
                      <div style={{ width: `${(w.baseDamage / 260) * 100}%` }} />
                    </div>
                    <strong>{w.baseDamage}</strong>
                  </div>
                  <div className='gn-stat-row'>
                    <span>Công / Thủ</span>
                    <div className='gn-stat-track'>
                      <div style={{ width: `${((w.attack + w.defence) / 240) * 100}%` }} />
                    </div>
                    <strong>
                      +{w.attack}/+{w.defence}
                    </strong>
                  </div>
                  <div className='gn-stat-row'>
                    <span>Nhanh / May</span>
                    <div className='gn-stat-track'>
                      <div style={{ width: `${((w.agility + w.lucky) / 250) * 100}%` }} />
                    </div>
                    <strong>
                      +{w.agility}/+{w.lucky}
                    </strong>
                  </div>
                </div>

                <div className='gn-pow-box'>
                  <Flame className='h-4 w-4 shrink-0 text-amber-400' />
                  <div>
                    <strong>POW: {w.powName}</strong>
                    <p>{w.powDescVi}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className='gn-modal-foot'>
          <span className='gn-modal-note'>
            <Shield className='h-4 w-4 inline mr-1' />
            Mẹo: Nhanh Nhẹn càng cao hồi lượt & Thể Lực càng nhiều; May Mắn tăng Xuyên Thủ & Bạo Kích!
          </span>
          <button type='button' className='gn-btn-primary' onClick={onClose}>
            <Sparkles className='h-4 w-4' /> Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
