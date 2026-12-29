import type { IChatSticker } from '@/types/model/chat';

export const STICKER_CDN_ROOT = 'https://s3.codeandcafe.com/cnc-blog/stickers';

export function makeSticker(
  packId: string,
  id: string,
  vi: string,
  en: string,
  ja: string,
  keywords: string[],
): IChatSticker {
  return {
    id,
    packId,
    url: `${STICKER_CDN_ROOT}/${packId}/${id}.webp`,
    label: { vi, en, ja },
    keywords,
    width: 512,
    height: 512,
  };
}
