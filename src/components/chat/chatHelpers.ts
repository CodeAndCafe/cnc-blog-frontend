import {
  findStickerByViLabel,
  getLocalizedStickerLabel,
} from '@/lib/chat-stickers';

import type { ChatTranslateFn } from './chatCoreHelpers';

export * from './chatCoreHelpers';

export function formatConversationLastMessagePreview(
  rawPreview: string | undefined,
  t: ChatTranslateFn,
  lang = 'vi',
): string {
  const trimmed = (rawPreview || '').trim();
  if (!trimmed) {
    return t('chat.startConversationPreview');
  }

  if (trimmed === '[Sticker]' || trimmed.toLowerCase() === 'sticker') {
    return t('chat.stickerPreview');
  }

  const stickerPrefixMatch = /^(?:Nhãn dán|Sticker|スタンプ)\s*:\s*(.+)$/i.exec(
    trimmed,
  );
  if (stickerPrefixMatch) {
    const rawLabel = stickerPrefixMatch[1].trim();
    if (!rawLabel) {
      return t('chat.stickerPreview');
    }
    const matchedSticker = findStickerByViLabel(rawLabel);
    const localizedLabel = matchedSticker
      ? getLocalizedStickerLabel(matchedSticker, lang)
      : rawLabel;
    return t('chat.stickerPreviewWithLabel', { label: localizedLabel });
  }

  return trimmed;
}
