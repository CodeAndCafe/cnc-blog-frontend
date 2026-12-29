'use client';

import React, { memo, useState } from 'react';

import { canUseItem } from '@/lib/minigame/gunny/items';
import type { GunnyActorState, ItemId } from '@/lib/minigame/gunny/types';
import {
  GUNNY_COMBO_ITEMS,
  GUNNY_UTILITY_ITEMS,
} from '@/lib/minigame/gunny/weapons';

export interface GunnyItemBarProps {
  actor: GunnyActorState | null;
  canAct: boolean;
  onUseItem: (itemId: ItemId) => void;
}

export const GunnyItemBar = memo(function GunnyItemBar({
  actor,
  canAct,
  onUseItem,
}: GunnyItemBarProps) {
  const [mobileTab, setMobileTab] = useState<'combo' | 'utility'>('combo');
  const isSealed = (actor?.statuses.sealTurns ?? 0) > 0;

  const renderItemBtn = (item: (typeof GUNNY_COMBO_ITEMS)[number]) => {
    const check = actor
      ? canUseItem(actor, item.id)
      : { ok: false, reason: 'Chưa sẵn sàng' };
    const disabled = !canAct || !check.ok;
    const usedCount =
      actor?.turnBuffs.usedItems.filter((id) => id === item.id).length ?? 0;
    const isActiveMode =
      (item.id === 'fly' && actor?.turnBuffs.ballMode === 'fly') ||
      (item.id === 'frost' && actor?.turnBuffs.ballMode === 'frost') ||
      (item.id === 'guide' && actor?.turnBuffs.controlBall) ||
      (item.id === 'pierce' && actor?.turnBuffs.ignoreArmor) ||
      usedCount > 0;

    let badge = '';
    if (item.id === 'fly') {
      badge =
        (actor?.flyCooldown ?? 0) > 0 ? `CD ${actor?.flyCooldown}` : '∞';
    } else if (item.category === 'utility') {
      badge = `x${actor?.itemCharges[item.id] ?? 0}`;
    } else if (usedCount > 0) {
      badge = `x${usedCount}`;
    }

    return (
      <button
        key={item.id}
        type='button'
        className={`gn-item-btn ${isActiveMode ? 'gn-item-btn--active' : ''} ${
          item.category === 'utility' ? 'gn-item-btn--util' : ''
        }`}
        style={{ '--gn-item-accent': item.accentColor } as React.CSSProperties}
        disabled={disabled}
        title={`${item.nameVi} [${item.hotkey}] - Thể lực: ${item.energyCost}, Delay: +${item.delayCost}. ${item.descVi}${
          !check.ok && check.reason ? ` (${check.reason})` : ''
        }`}
        onClick={() => onUseItem(item.id)}
      >
        <span className='gn-item-key'>{item.hotkey}</span>
        <span className='gn-item-label'>{item.shortLabel}</span>
        <span className='gn-item-meta'>
          {item.energyCost > 0 ? `${item.energyCost}E` : '0E'}
        </span>
        {badge ? <span className='gn-item-badge'>{badge}</span> : null}
      </button>
    );
  };

  return (
    <div className='gn-itembar'>
      <div className='gn-itembar-mobile-tabs'>
        <button
          type='button'
          className={`gn-item-tab ${mobileTab === 'combo' ? 'is-active' : ''}`}
          onClick={() => setMobileTab('combo')}
        >
          Combo (1-8)
        </button>
        <button
          type='button'
          className={`gn-item-tab ${mobileTab === 'utility' ? 'is-active' : ''}`}
          onClick={() => setMobileTab('utility')}
        >
          Chiến Thuật (Bay / Băng / Hồi)
        </button>
        {isSealed ? (
          <span className='gn-seal-pill'>Đang bị Phong Ấn!</span>
        ) : null}
      </div>

      <div
        className={`gn-item-row gn-item-row--combo ${
          mobileTab === 'combo' ? 'is-mobile-visible' : ''
        }`}
      >
        {GUNNY_COMBO_ITEMS.map(renderItemBtn)}
      </div>

      <div
        className={`gn-item-row gn-item-row--util ${
          mobileTab === 'utility' ? 'is-mobile-visible' : ''
        }`}
      >
        {GUNNY_UTILITY_ITEMS.map(renderItemBtn)}
      </div>
    </div>
  );
});
