import { pushBattleLog } from '@/lib/minigame/gunny/combat';
import type {
  GunnyActorState,
  GunnyGameState,
  GunnyTurnBuffs,
  ItemId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_ITEMS } from '@/lib/minigame/gunny/weapons';

export function createDefaultTurnBuffs(): GunnyTurnBuffs {
  return {
    shootCount: 1,
    ballCount: 1,
    damagePlus: 1,
    shootMinus: 1,
    controlBall: false,
    ignoreArmor: false,
    ballMode: 'normal',
    usedItems: [],
    usedItemDelay: 0,
  };
}

export function canUseItem(
  actor: GunnyActorState,
  itemId: ItemId,
): { ok: boolean; reason?: string } {
  const spec = GUNNY_ITEMS[itemId];
  if (!spec) return { ok: false, reason: 'Đạo cụ không tồn tại' };
  if (!actor.alive) return { ok: false, reason: 'Nhân vật đã bị hạ gục' };
  if (actor.statuses.frozenTurns > 0) {
    return { ok: false, reason: 'Đang bị đóng băng' };
  }
  if (actor.statuses.sealTurns > 0) {
    return { ok: false, reason: 'Đang bị Phong Ấn đạo cụ!' };
  }
  if (actor.energy < spec.energyCost) {
    return { ok: false, reason: `Không đủ Thể Lực (${spec.energyCost})` };
  }

  if (itemId === 'fly') {
    if (actor.flyCooldown > 0) {
      return {
        ok: false,
        reason: `Bay đang hồi chiêu (${actor.flyCooldown} lượt)`,
      };
    }
    if (actor.turnBuffs.ballMode === 'fly') {
      return { ok: false, reason: 'Đã kích hoạt Máy Bay Giấy' };
    }
    return { ok: true };
  }

  if (spec.category === 'utility') {
    const charges = actor.itemCharges[itemId] ?? 0;
    if (charges <= 0) {
      return { ok: false, reason: 'Đã hết lượt dùng đạo cụ này' };
    }
    if (
      itemId === 'frost' &&
      actor.turnBuffs.ballMode === 'frost'
    ) {
      return { ok: false, reason: 'Đạn Băng đã được nạp' };
    }
    if (itemId === 'guide' && actor.turnBuffs.controlBall) {
      return { ok: false, reason: 'Dẫn Đường đã kích hoạt' };
    }
    if (itemId === 'pierce' && actor.turnBuffs.ignoreArmor) {
      return { ok: false, reason: 'Xuyên Giáp đã kích hoạt' };
    }
  } else {
    // Combo items cannot stack with fly or frost special projectiles
    if (
      actor.turnBuffs.ballMode === 'fly' ||
      actor.turnBuffs.ballMode === 'frost'
    ) {
      return {
        ok: false,
        reason: 'Không thể kết hợp cùng Đạn Băng hoặc Bay',
      };
    }
    if (itemId === 'triple') {
      if (actor.powActive) {
        return { ok: false, reason: 'Không dùng x3 khi bật POW' };
      }
      if (actor.turnBuffs.ballCount >= 3) {
        return { ok: false, reason: 'Đã kích hoạt Chùm 3 Tia' };
      }
    }
  }

  return { ok: true };
}

export function applyUseItem(
  state: GunnyGameState,
  actor: GunnyActorState,
  itemId: ItemId,
): { ok: boolean; reason?: string } {
  const check = canUseItem(actor, itemId);
  if (!check.ok) return check;

  const spec = GUNNY_ITEMS[itemId];
  actor.energy = Math.max(0, actor.energy - spec.energyCost);
  actor.turnBuffs.usedItemDelay += spec.delayCost;
  actor.turnBuffs.usedItems.push(itemId);

  if (spec.category === 'utility' && itemId !== 'fly') {
    actor.itemCharges[itemId] = Math.max(
      0,
      (actor.itemCharges[itemId] ?? 0) - 1,
    );
  }

  switch (itemId) {
    case 'add_two':
      actor.turnBuffs.shootCount = Math.min(5, actor.turnBuffs.shootCount + 2);
      actor.turnBuffs.shootMinus *= 0.6;
      break;
    case 'add_one':
      actor.turnBuffs.shootCount = Math.min(5, actor.turnBuffs.shootCount + 1);
      actor.turnBuffs.shootMinus *= 0.9;
      break;
    case 'triple':
      actor.turnBuffs.ballCount = 3;
      actor.turnBuffs.damagePlus *= 0.5;
      break;
    case 'dmg_50':
      actor.turnBuffs.damagePlus += 0.5;
      break;
    case 'dmg_40':
      actor.turnBuffs.damagePlus += 0.4;
      break;
    case 'dmg_30':
      actor.turnBuffs.damagePlus += 0.3;
      break;
    case 'dmg_20':
      actor.turnBuffs.damagePlus += 0.2;
      break;
    case 'dmg_10':
      actor.turnBuffs.damagePlus += 0.1;
      break;
    case 'fly':
      actor.powActive = false;
      actor.turnBuffs.ballMode = 'fly';
      actor.turnBuffs.shootCount = 1;
      actor.turnBuffs.ballCount = 1;
      actor.flyCooldown = spec.cooldownTurns ?? 2;
      break;
    case 'frost':
      actor.powActive = false;
      actor.turnBuffs.ballMode = 'frost';
      actor.turnBuffs.shootCount = 1;
      actor.turnBuffs.ballCount = 1;
      break;
    case 'heal': {
      const nearbyAllies = state.actors.filter(
        (a) =>
          a.alive &&
          a.team === actor.team &&
          a.id !== actor.id &&
          Math.hypot(a.x - actor.x, a.y - actor.y) <= 280,
      );
      if (nearbyAllies.length > 0) {
        actor.hp = Math.min(actor.maxHp, actor.hp + 280);
        for (const ally of nearbyAllies) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 280);
        }
        pushBattleLog(
          state,
          'item',
          `${actor.displayName} dùng Thiên Sứ Hồi Máu (+280 HP cho đồng đội gần)!`,
          actor.id,
        );
      } else {
        actor.hp = Math.min(actor.maxHp, actor.hp + 380);
        pushBattleLog(
          state,
          'item',
          `${actor.displayName} dùng Thiên Sứ Hồi Máu (+380 HP)!`,
          actor.id,
        );
      }
      return { ok: true };
    }
    case 'hide':
      actor.statuses.hideTurns = Math.max(actor.statuses.hideTurns, 2);
      pushBattleLog(
        state,
        'item',
        `${actor.displayName} kích hoạt Tàng Hình (2 lượt)!`,
        actor.id,
      );
      return { ok: true };
    case 'guide':
      actor.turnBuffs.controlBall = true;
      actor.turnBuffs.shootMinus *= 0.55;
      break;
    case 'pierce':
      actor.turnBuffs.ignoreArmor = true;
      break;
    case 'no_hole':
      actor.statuses.noHoleTurns = Math.max(actor.statuses.noHoleTurns, 2);
      pushBattleLog(
        state,
        'item',
        `${actor.displayName} dựng Khiên Miễn Hố (2 lượt)!`,
        actor.id,
      );
      return { ok: true };
    case 'vane':
      state.windTenths = -state.windTenths;
      state.nextWindTenths = -state.nextWindTenths;
      state.wind = state.windTenths / 10;
      pushBattleLog(
        state,
        'item',
        `${actor.displayName} Đổi Gió -> ${state.wind >= 0 ? '+' : ''}${state.wind.toFixed(1)}!`,
        actor.id,
      );
      return { ok: true };
  }

  pushBattleLog(
    state,
    'item',
    `${actor.displayName} dùng ${spec.nameVi} (${spec.shortLabel})!`,
    actor.id,
  );
  return { ok: true };
}

export function toggleActorPow(
  state: GunnyGameState,
  actor: GunnyActorState,
): { ok: boolean; reason?: string } {
  if (!actor.alive) return { ok: false, reason: 'Nhân vật đã bị hạ gục' };
  if (actor.statuses.frozenTurns > 0) {
    return { ok: false, reason: 'Đang bị đóng băng' };
  }
  if (actor.powActive) {
    actor.powActive = false;
    if (actor.turnBuffs.ballMode === 'pow') {
      actor.turnBuffs.ballMode = 'normal';
    }
    return { ok: true };
  }
  if (actor.dander < GUNNY_WORLD.MAX_DANDER) {
    return { ok: false, reason: 'Cần đủ 200 Nộ để kích hoạt POW!' };
  }
  if (
    actor.turnBuffs.ballMode === 'fly' ||
    actor.turnBuffs.ballMode === 'frost'
  ) {
    return {
      ok: false,
      reason: 'Không thể bật POW cùng Bay hoặc Đạn Băng',
    };
  }
  actor.powActive = true;
  actor.turnBuffs.ballMode = 'pow';
  actor.turnBuffs.ballCount = 1;
  pushBattleLog(
    state,
    'item',
    `${actor.displayName} BÙNG NỔ NỘ KHÍ POW!`,
    actor.id,
  );
  return { ok: true };
}
