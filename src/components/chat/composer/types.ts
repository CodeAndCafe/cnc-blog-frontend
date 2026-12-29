import type {
  IChatConversation,
  IChatReplyPreview,
  IChatSticker,
  ISendChatMessageResponse,
  ISendChatReplyOptions,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

export interface ChatComposerHandle {
  addFiles: (files: File[]) => void;
  setQuote: (replyPreview: IChatReplyPreview) => void;
  clearQuote: () => void;
  focus: () => void;
}

export interface ChatComposerProps {
  conversationId: string | null;
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null;
  compact?: boolean;
  sendMessage: (
    conversationId: string,
    content: string,
    sharedPostRef?: string,
    opts?: ISendChatReplyOptions,
  ) => Promise<ISendChatMessageResponse | null>;
  sendStickerMessage: (
    conversationId: string,
    stickerOrPackId: IChatSticker | string,
    stickerId?: string,
    opts?: ISendChatReplyOptions,
  ) => Promise<ISendChatMessageResponse | null>;
  sendAttachmentsMessage: (
    conversationId: string,
    files: File[],
    opts?: {
      content?: string;
      replyToMessageId?: string | null;
      replyTo?: IChatReplyPreview | null;
      onUploadProgress?: (percent: number) => void;
      signal?: AbortSignal;
    },
  ) => Promise<IUploadChatAttachmentsResponse | null>;
  onFocus: () => void;
  onBeforeSend: () => void;
  onTrayOpen: () => void;
  onTrayOpenChange?: (open: boolean) => void;
  isKeyboardOverlay: boolean;
  mobileViewportHeight: number | null;
  isDesktop: boolean;
}

export interface IPendingCaretRequest {
  conversationId: string;
  start: number;
  end: number;
  focus: boolean;
  scrollToEnd: boolean;
  inputMode?: 'none' | null;
}

const MIME_EXT_OVERRIDES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/svg+xml': 'svg',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
  'video/x-m4v': 'm4v',
  'video/3gpp': '3gp',
  'audio/mpeg': 'mp3',
  'text/plain': 'txt',
  'application/pdf': 'pdf',
  'application/zip': 'zip',
  'application/octet-stream': 'bin',
};

function resolveClipboardPrefixAndExt(rawMime: string): {
  prefix: string;
  ext: string;
  mime: string;
} {
  const mime = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (!mime) {
    return {
      prefix: 'pasted-file',
      ext: 'bin',
      mime: 'application/octet-stream',
    };
  }

  const mappedExt = MIME_EXT_OVERRIDES[mime];
  const rawSubtype = (mime.split('/')[1] || '').replace(/[^a-z0-9]/gi, '');
  const ext = mappedExt || rawSubtype || 'bin';

  if (mime.startsWith('image/')) {
    return { prefix: 'pasted-image', ext, mime };
  }
  if (mime.startsWith('video/')) {
    return { prefix: 'pasted-video', ext, mime };
  }
  if (mime.startsWith('audio/')) {
    return { prefix: 'pasted-audio', ext, mime };
  }
  return { prefix: 'pasted-file', ext, mime };
}

export function normalizeClipboardFile(file: File, index: number): File {
  if (file.name && file.name.trim()) return file;
  const { prefix, ext, mime } = resolveClipboardPrefixAndExt(file.type);
  return new File([file], `${prefix}-${Date.now()}-${index}.${ext}`, {
    type: mime,
  });
}

export function extractClipboardFiles(clipboard: DataTransfer): File[] {
  const pastedFiles: File[] = [];
  if (clipboard.items && clipboard.items.length > 0) {
    for (let i = 0; i < clipboard.items.length; i += 1) {
      const item = clipboard.items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) {
          pastedFiles.push(normalizeClipboardFile(file, i));
        }
      }
    }
  } else if (clipboard.files && clipboard.files.length > 0) {
    for (let i = 0; i < clipboard.files.length; i += 1) {
      pastedFiles.push(normalizeClipboardFile(clipboard.files[i], i));
    }
  }
  return pastedFiles;
}
