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

export function normalizeClipboardFile(file: File, index: number): File {
  if (file.name && file.name.trim()) return file;
  const ext = (file.type || 'image/png').split('/')[1] || 'png';
  return new File([file], `pasted-image-${Date.now()}-${index}.${ext}`, {
    type: file.type || 'image/png',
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
