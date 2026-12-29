import type {
  IChatConversation,
  IChatMessage,
  IChatReplyAttachmentPreview,
  IChatReplyPreview,
  IChatSticker,
  IChatUserDirectory,
} from '@/types/model/chat';

export const SWIPE_QUOTE_THRESHOLD_PX = 52;
export const SWIPE_QUOTE_MAX_OFFSET_PX = 76;
export const SWIPE_LEFT_EDGE_GUARD_PX = 24;

/**
 * Protects iOS Safari / Android edge back-navigation gestures from accidentally
 * triggering swipe-to-quote when a touch begins within 24px of the left viewport edge.
 */
export function shouldAllowSwipeToQuote(startX: number): boolean {
  return Number.isFinite(startX) && startX >= SWIPE_LEFT_EDGE_GUARD_PX;
}

const PREVIEWABLE_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const PREVIEWABLE_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
  'video/x-m4v',
  'video/3gpp',
  'video/x-matroska',
]);

const PREVIEWABLE_IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
]);

const PREVIEWABLE_VIDEO_EXTENSIONS = new Set([
  'mp4',
  'webm',
  'mov',
  'm4v',
  'ogv',
  '3gp',
  'mkv',
]);

function normalizeFileMime(mimeType?: string | null): string {
  return (mimeType || '').split(';')[0].trim().toLowerCase();
}

function extractFileExt(fileName?: string | null): string {
  const trimmed = (fileName || '').trim();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return '';
  return trimmed.slice(dotIdx + 1).toLowerCase();
}

export function isPreviewableChatImageFile(
  file: Pick<File, 'type' | 'name'>,
): boolean {
  const mime = normalizeFileMime(file.type);
  if (mime === 'image/svg+xml') return false;
  if (PREVIEWABLE_IMAGE_MIMES.has(mime)) return true;
  if (!mime || mime === 'application/octet-stream') {
    return PREVIEWABLE_IMAGE_EXTENSIONS.has(extractFileExt(file.name));
  }
  return false;
}

export function isPreviewableChatVideoFile(
  file: Pick<File, 'type' | 'name'>,
): boolean {
  const mime = normalizeFileMime(file.type);
  if (PREVIEWABLE_VIDEO_MIMES.has(mime) || mime.startsWith('video/')) {
    return true;
  }
  if (!mime || mime === 'application/octet-stream') {
    return PREVIEWABLE_VIDEO_EXTENSIONS.has(extractFileExt(file.name));
  }
  return false;
}

export type ReplyPreviewSummaryKind =
  | 'text'
  | 'sticker'
  | 'image'
  | 'video'
  | 'file'
  | 'post'
  | 'fallback';

export interface ReplyPreviewSummary {
  kind: ReplyPreviewSummaryKind;
  text: string;
}

export type QuoteTranslateFn = (
  key: string,
  options?: Record<string, unknown>,
) => string;

function getLocalizedStickerText(
  sticker: Pick<IChatSticker, 'id' | 'label'>,
  lang = 'vi',
): string {
  const normalized = (lang || 'vi').toLowerCase();
  if (normalized.startsWith('ja')) {
    return (
      sticker.label?.ja || sticker.label?.en || sticker.label?.vi || sticker.id
    );
  }
  if (normalized.startsWith('en')) {
    return (
      sticker.label?.en || sticker.label?.vi || sticker.label?.ja || sticker.id
    );
  }
  return (
    sticker.label?.vi || sticker.label?.en || sticker.label?.ja || sticker.id
  );
}

/**
 * Computes smooth swipe-right visual offset for Teams-style swipe-to-quote.
 * Moves 1:1 up to the trigger threshold (52px), then applies soft rubber-band
 * resistance capped at 76px so the bubble never stretches off-screen.
 */
export function computeSwipeQuoteOffset(rawDeltaX: number): number {
  if (!Number.isFinite(rawDeltaX) || rawDeltaX <= 0) return 0;
  if (rawDeltaX <= SWIPE_QUOTE_THRESHOLD_PX) {
    return rawDeltaX;
  }
  const extra = (rawDeltaX - SWIPE_QUOTE_THRESHOLD_PX) * 0.35;
  return Math.min(SWIPE_QUOTE_MAX_OFFSET_PX, SWIPE_QUOTE_THRESHOLD_PX + extra);
}

export function buildChatReplyPreview(
  msg: IChatMessage,
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null,
): IChatReplyPreview {
  const member =
    conversation?.kind === 'group' && msg.sender?.id
      ? (conversation.members || []).find((m) => m.id === msg.sender.id)
      : undefined;

  const sender: IChatUserDirectory = member
    ? {
        ...msg.sender,
        fullName: member.fullName || msg.sender.fullName,
        avatarUrl: member.avatarUrl || msg.sender.avatarUrl,
        nickname: member.nickname ?? msg.sender.nickname ?? null,
      }
    : { ...msg.sender };

  const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];
  const first = attachments[0];
  const firstAttachment: IChatReplyAttachmentPreview | null = first
    ? {
        id: first.id,
        fileName: first.fileName,
        mimeType: first.mimeType,
        kind: first.kind,
        downloadUrl: first.downloadUrl,
      }
    : null;

  return {
    id: msg.id,
    sender,
    content: msg.content || '',
    createdAt: msg.createdAt,
    ...(msg.sticker ? { sticker: msg.sticker } : {}),
    ...(msg.sharedPost?.title
      ? { sharedPostTitle: msg.sharedPost.title }
      : {}),
    ...(attachments.length > 0 ? { attachmentCount: attachments.length } : {}),
    ...(firstAttachment ? { firstAttachment } : {}),
  };
}

export function resolveReplySenderDisplayName(
  replyTo: Pick<IChatReplyPreview, 'sender'>,
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null,
  fallback = '',
): string {
  const sender = replyTo.sender;
  if (conversation?.kind === 'group') {
    const member = sender?.id
      ? (conversation.members || []).find((m) => m.id === sender.id)
      : undefined;
    if (member) {
      const liveNickname = (member.nickname || '').trim();
      if (liveNickname) return liveNickname;
      return (
        (member.fullName || '').trim() ||
        (sender?.fullName || '').trim() ||
        (member.username || '').trim() ||
        (sender?.username || '').trim() ||
        fallback
      );
    }
    return (
      (sender?.nickname || '').trim() ||
      (sender?.fullName || '').trim() ||
      (sender?.username || '').trim() ||
      fallback
    );
  }
  return (
    (sender?.fullName || '').trim() ||
    (sender?.username || '').trim() ||
    fallback
  );
}

export function getReplyPreviewSummary(
  replyTo: IChatReplyPreview,
  t: QuoteTranslateFn,
  lang = 'vi',
): ReplyPreviewSummary {
  const text = (replyTo.content || '').trim();
  if (text) {
    return { kind: 'text', text };
  }

  if (replyTo.sticker) {
    const label = getLocalizedStickerText(replyTo.sticker, lang);
    return {
      kind: 'sticker',
      text: label
        ? t('chat.stickerPreviewWithLabel', { label })
        : t('chat.stickerPreview'),
    };
  }

  const firstAtt = replyTo.firstAttachment;
  const count = Math.max(replyTo.attachmentCount || 0, firstAtt ? 1 : 0);

  if (firstAtt) {
    const mime = (firstAtt.mimeType || '').split(';')[0].trim().toLowerCase();
    const isVideo = firstAtt.kind === 'video' || mime.startsWith('video/');
    const isImage =
      !isVideo &&
      mime !== 'image/svg+xml' &&
      (firstAtt.kind === 'image' || mime.startsWith('image/'));

    if (isVideo) {
      return {
        kind: 'video',
        text:
          count > 1
            ? t('chat.quotedVideosCount', { count })
            : t('chat.quotedVideoLabel'),
      };
    }

    if (isImage) {
      return {
        kind: 'image',
        text:
          count > 1
            ? t('chat.quotedPhotosCount', { count })
            : t('chat.quotedPhotoLabel'),
      };
    }

    return {
      kind: 'file',
      text:
        count > 1
          ? `${firstAtt.fileName || t('chat.quotedFileLabel')} (+${count - 1})`
          : firstAtt.fileName || t('chat.quotedFileLabel'),
    };
  }

  if (count > 0) {
    return {
      kind: 'file',
      text:
        count > 1
          ? t('chat.quotedFilesCount', { count })
          : t('chat.quotedFileLabel'),
    };
  }

  const postTitle = (replyTo.sharedPostTitle || '').trim();
  if (postTitle) {
    return {
      kind: 'post',
      text: postTitle,
    };
  }

  return {
    kind: 'fallback',
    text: t('chat.quotedMessageFallback'),
  };
}

export function escapeAttributeSelectorValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}
