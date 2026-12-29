import { CAPYBARA_STICKER_PACK } from '@/lib/stickers/capybaraPack';
import { CAT_MEME_STICKER_PACK } from '@/lib/stickers/catMemePack';
import { FAT_DRAGON_STICKER_PACK } from '@/lib/stickers/fatDragonPack';
import { FAT_TIGER_STICKER_PACK } from '@/lib/stickers/fatTigerPack';
import { HUSKY_STICKER_PACK } from '@/lib/stickers/huskyPack';

import type { IChatStickerPack } from '@/types/model/chat';

export const FALLBACK_STICKER_PACKS: readonly IChatStickerPack[] = [
  CAPYBARA_STICKER_PACK,
  CAT_MEME_STICKER_PACK,
  HUSKY_STICKER_PACK,
  FAT_TIGER_STICKER_PACK,
  FAT_DRAGON_STICKER_PACK,
];
