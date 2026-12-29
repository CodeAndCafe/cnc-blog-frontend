import {
  COLOR_GROUP_PALETTES,
  formatVndK,
} from '@/lib/minigame/monopoly/boardData';
import type {
  BoardTileSpec,
  BotDifficulty,
  GameMode,
  GamePhase,
  RegionKey,
} from '@/lib/minigame/monopoly/types';

export const PLAYER_ACCENT_COLORS = [
  '#C81E3A', // Imperial Ruby (synced with boardGeometry PLAYER_SEAT_PALETTE)
  '#1D5FD1', // Royal Sapphire
  '#0E8A55', // Jade Emerald
  '#C97A0A', // Sovereign Amber
  '#8B2FC9', // Imperial Orchid
  '#0E7490', // Lacquer Teal
] as const;

export function getPlayerColor(seatIndex: number): string {
  const safe = Number.isFinite(seatIndex) ? Math.abs(seatIndex) : 0;
  return PLAYER_ACCENT_COLORS[safe % PLAYER_ACCENT_COLORS.length];
}

export function getTileIllustration(tile: BoardTileSpec): string {
  switch (tile.type) {
    case 'property':
      if (tile.region === 'north') {
        return '/minigames/monopoly/monument-north.webp';
      }
      if (tile.region === 'central') {
        return '/minigames/monopoly/monument-central.webp';
      }
      return '/minigames/monopoly/monument-south.webp';
    case 'railroad':
      return '/minigames/monopoly/tile-station.webp';
    case 'utility':
      return tile.index === 12
        ? '/minigames/monopoly/tile-electric.webp'
        : '/minigames/monopoly/tile-water.webp';
    case 'tax':
      return '/minigames/monopoly/tile-tax.webp';
    case 'chance':
      return '/minigames/monopoly/deck-chance.webp';
    case 'community_chest':
      return '/minigames/monopoly/deck-chest.webp';
    case 'go':
      return '/minigames/monopoly/corner-go.webp';
    case 'jail':
      return '/minigames/monopoly/corner-jail.webp';
    case 'free_parking':
      return '/minigames/monopoly/corner-parking.webp';
    case 'go_to_jail':
      return '/minigames/monopoly/corner-gotojail.webp';
    default:
      return '/minigames/monopoly/board-center.webp';
  }
}

export function getRegionLabelVi(region?: RegionKey): string {
  if (region === 'north') return 'Miền Bắc';
  if (region === 'central') return 'Miền Trung & Tây Nguyên';
  if (region === 'south') return 'Miền Nam';
  return 'Toàn Quốc';
}

export function getPhaseLabelVi(phase: GamePhase): string {
  switch (phase) {
    case 'lobby':
      return 'Phòng chờ';
    case 'roll_off':
      return 'Tung xúc xắc chọn lượt';
    case 'pre_roll':
      return 'Chuẩn bị tung xúc xắc';
    case 'jail_decision':
      return 'Đang ở Nhà Tù';
    case 'buy_decision':
      return 'Quyết định mua đất';
    case 'auction':
      return 'Đấu giá bắt buộc';
    case 'card_reveal':
      return 'Mở lá bài';
    case 'debt_resolution':
      return 'Thanh lý trả nợ';
    case 'mortgage_transfer':
      return 'Phí chuyển nhượng thế chấp 10%';
    case 'trade_pending':
      return 'Đề nghị giao dịch';
    case 'turn_end':
      return 'Quản lý & Kết thúc lượt';
    case 'game_over':
      return 'Kết thúc ván đấu';
    default:
      return 'Đang diễn ra';
  }
}

export function getDifficultyLabelVi(difficulty?: BotDifficulty): string {
  if (difficulty === 'easy') return 'Dễ';
  if (difficulty === 'hard') return 'Khó';
  return 'Trung Bình';
}

export function getModeLabelVi(
  mode: GameMode,
  difficulty?: BotDifficulty,
): string {
  if (mode === 'online_pvp') return 'Đấu Online PvP';
  if (mode === 'online_mixed') return 'Online + Bot AI';
  return `Chơi với Bot (${getDifficultyLabelVi(difficulty)})`;
}

export function getBuildDeniedReasonVi(reason?: string): string {
  switch (reason) {
    case 'not_owner':
      return 'Bạn không sở hữu ô đất này.';
    case 'no_monopoly':
      return 'Cần sở hữu đủ tất cả ô cùng màu mới được xây nhà.';
    case 'group_mortgaged':
      return 'Không thể xây nhà khi có ô trong nhóm màu đang thế chấp.';
    case 'already_hotel':
      return 'Ô đất đã nâng cấp tối đa lên Khách Sạn.';
    case 'even_build_required':
      return 'Luật Xây Đều: hãy xây cân bằng các ô ít nhà hơn trong nhóm màu trước.';
    case 'bank_no_hotels':
      return 'Ngân hàng đã hết Khách Sạn (tối đa 12 Khách Sạn toàn bàn).';
    case 'bank_no_houses':
      return 'Ngân hàng đã hết Nhà (tối đa 32 Nhà toàn bàn).';
    case 'insufficient_cash':
      return 'Số dư tiền mặt không đủ chi phí xây dựng.';
    case 'not_buildable':
      return 'Ô này không hỗ trợ xây nhà.';
    default:
      return 'Chưa đủ điều kiện xây dựng lúc này.';
  }
}

export function getSellDeniedReasonVi(reason?: string): string {
  switch (reason) {
    case 'no_buildings':
      return 'Ô này chưa có công trình để bán.';
    case 'even_sell_required':
      return 'Luật Bán Đều: cần bán từ ô đang có nhiều công trình nhất trong nhóm màu trước.';
    case 'bank_shortage_unresolved':
      return 'Ngân hàng thiếu nhà dự phòng để tách Khách Sạn theo mức này.';
    default:
      return 'Không thể bán công trình trên ô này.';
  }
}

export function getAvatarInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'TP';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function getGroupAccentColor(tile: BoardTileSpec): string {
  if (tile.colorGroup) {
    return COLOR_GROUP_PALETTES[tile.colorGroup].hex;
  }
  if (tile.type === 'railroad') return '#334155';
  if (tile.type === 'utility') return '#0D9488';
  if (tile.type === 'tax') return '#B45309';
  if (tile.type === 'chance') return '#EA580C';
  if (tile.type === 'community_chest') return '#0284C7';
  return '#047857';
}

export function getTileCategoryLabelVi(tile: BoardTileSpec): string {
  if (tile.colorGroup) {
    return COLOR_GROUP_PALETTES[tile.colorGroup].nameVi;
  }
  switch (tile.type) {
    case 'railroad':
      return 'Nhà Ga';
    case 'utility':
      return 'Công Ty Tiện Ích';
    case 'tax':
      return 'Thuế';
    case 'chance':
      return 'Cơ Hội';
    case 'community_chest':
      return 'Khí Vận';
    case 'go':
      return 'Bắt Đầu';
    case 'jail':
      return 'Nhà Tù';
    case 'free_parking':
      return 'Đỗ Xe Miễn Phí';
    case 'go_to_jail':
      return 'Vào Tù';
    default:
      return tile.code;
  }
}

export function formatSignedVndK(amountK: number): string {
  if (amountK > 0) return `+${formatVndK(amountK)}`;
  return formatVndK(amountK);
}
