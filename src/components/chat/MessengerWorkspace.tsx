'use client';

import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  LogIn,
  MessageCircle,
  PanelRight,
  Paperclip,
  Phone,
  Plus,
  RotateCcw,
  Search,
  SendHorizontal,
  Smile,
  Upload,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import React, {
  forwardRef,
  startTransition,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  extractStickerRateLimit,
  isOptimisticStickerMessageId,
  STICKER_COOLDOWN_MS,
  useStickerCooldown,
} from '@/lib/chat-stickers';
import {
  useChatKeyboardHeight,
  useChatKeyboardScroll,
  useMobileVisualViewport,
} from '@/hooks/useChatKeyboardScroll';

import ActiveCallBanner from '@/components/call/ActiveCallBanner';
import ChatAttachmentComposerStrip, {
  type IPendingChatAttachment,
  isPreviewableImageFile,
  isPreviewableVideoFile,
  validateIncomingChatFiles,
} from '@/components/chat/ChatAttachmentComposerStrip';
import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';
import {
  formatConversationLastMessagePreview,
  formatDirectPresenceLabel,
  formatUnreadBadge,
  getConversationDisplayTitle,
  getConversationSubtitle,
  getGroupPresenceSubtitle,
  resolveMessageSenderDisplayName,
  resolveMessageSenderOriginalIdentity,
  resolveUserPresence,
} from '@/components/chat/chatHelpers';
import ChatInlineEmojiStickerTray from '@/components/chat/ChatInlineEmojiStickerTray';
import ChatMessageAttachments, {
  AuthenticatedImageTile,
  ChatFileCard,
  ChatMediaViewerModal,
  ChatVideoPreviewTile,
} from '@/components/chat/ChatMessageAttachments';
import {
  ChatMessageReactionBar,
  ChatMessageReactionPills,
  ChatMessageReactionScrim,
  ChatMessageReactionTriggerButton,
  useMessageReactionLongPress,
} from '@/components/chat/ChatMessageReactions';
import ChatStickerMessage from '@/components/chat/ChatStickerMessage';
import GroupAddMembersPicker from '@/components/chat/GroupAddMembersPicker';
import GroupAvatarControl from '@/components/chat/GroupAvatarControl';
import GroupMemberList from '@/components/chat/GroupMemberList';
import SharedPostCard from '@/components/chat/SharedPostCard';
import { Skeleton } from '@/components/ui/skeleton';

import { useCallActions, useCallDirectory } from '@/providers/CallProvider';
import { useChat } from '@/providers/ChatProvider';
import {
  isChatMediaAttachment,
  isChatVideoAttachment,
  searchChatUsersRequest,
} from '@/requests/chat';
import { isApiError } from '@/utils/error';
import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type {
  IChatAttachment,
  IChatSticker,
  IChatUserDirectory,
  ISendChatMessageResponse,
  ISharedPostPreview,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

type MessengerFilter = 'all' | 'unread' | 'group';

function normalizeClipboardFile(file: File, index: number): File {
  if (file.name && file.name.trim()) return file;
  const ext = (file.type || 'image/png').split('/')[1] || 'png';
  return new File([file], `pasted-image-${Date.now()}-${index}.${ext}`, {
    type: file.type || 'image/png',
  });
}

interface MessengerChatComposerHandle {
  addFiles: (files: File[]) => void;
}

interface MessengerChatComposerProps {
  conversationId: string | null;
  sendMessage: (
    conversationId: string,
    content: string,
    sharedPostRef?: string,
  ) => Promise<ISendChatMessageResponse | null>;
  sendStickerMessage: (
    conversationId: string,
    stickerOrPackId: IChatSticker | string,
    stickerId?: string,
  ) => Promise<ISendChatMessageResponse | null>;
  sendAttachmentsMessage: (
    conversationId: string,
    files: File[],
    opts?: {
      content?: string;
      onUploadProgress?: (percent: number) => void;
    },
  ) => Promise<IUploadChatAttachmentsResponse | null>;
  onFocus: () => void;
  onBeforeSend: () => void;
  onTrayOpen: () => void;
  isKeyboardOverlay: boolean;
  mobileViewportHeight: number | null;
  isDesktop: boolean;
}

const MessengerChatComposer = React.memo(
  forwardRef<MessengerChatComposerHandle, MessengerChatComposerProps>(
    function MessengerChatComposer(
      {
        conversationId,
        sendMessage,
        sendStickerMessage,
        sendAttachmentsMessage,
        onFocus,
        onBeforeSend,
        onTrayOpen,
        isKeyboardOverlay,
        mobileViewportHeight,
        isDesktop,
      },
      ref,
    ) {
      const { t } = useTranslation();
      const [draftsByConversation, setDraftsByConversation] = useState<
        Record<string, string>
      >({});
      const [pendingFilesByConversation, setPendingFilesByConversation] =
        useState<Record<string, IPendingChatAttachment[]>>({});
      const [uploadProgressByConversation, setUploadProgressByConversation] =
        useState<Record<string, number | null>>({});
      const [sendingByConversation, setSendingByConversation] = useState<
        Record<string, boolean>
      >({});
      const [sendErrorByConversation, setSendErrorByConversation] = useState<
        Record<string, string>
      >({});
      const [isEmojiTrayOpen, setIsEmojiTrayOpen] = useState(false);
      const [isTraySearchFocused, setIsTraySearchFocused] = useState(false);

      const composerRef = useRef<HTMLTextAreaElement | null>(null);
      const fileInputRef = useRef<HTMLInputElement | null>(null);
      const selectionRangeRef = useRef<{ start: number; end: number } | null>(
        null,
      );
      const draftsRef = useRef<Record<string, string>>({});
      draftsRef.current = draftsByConversation;
      const pendingFilesRef = useRef<Record<string, IPendingChatAttachment[]>>(
        {},
      );
      pendingFilesRef.current = pendingFilesByConversation;
      const sendingConversationsRef = useRef<Set<string>>(new Set());
      const {
        cooldownRemainingMs,
        cooldownTotalMs,
        isCoolingDownNow,
        startCooldown,
      } = useStickerCooldown();
      const { trayHeight } = useChatKeyboardHeight({
        isMobile: !isDesktop,
        desktopHeight: 300,
        active: Boolean(conversationId),
      });
      const objectUrlsRef = useRef<Set<string>>(new Set());
      const localIdSeqRef = useRef<number>(0);

      useEffect(() => {
        setIsEmojiTrayOpen(false);
        setIsTraySearchFocused(false);
        selectionRangeRef.current = null;
      }, [conversationId]);

      useEffect(() => {
        const urls = objectUrlsRef.current;
        return () => {
          urls.forEach((url) => URL.revokeObjectURL(url));
          urls.clear();
        };
      }, []);

      const draft = conversationId
        ? (draftsByConversation[conversationId] ?? '')
        : '';
      const pendingFiles = useMemo(
        () =>
          conversationId
            ? (pendingFilesByConversation[conversationId] ?? [])
            : [],
        [conversationId, pendingFilesByConversation],
      );
      const uploadProgress = conversationId
        ? (uploadProgressByConversation[conversationId] ?? null)
        : null;
      const isSending = conversationId
        ? Boolean(sendingByConversation[conversationId])
        : false;
      const sendError = conversationId
        ? (sendErrorByConversation[conversationId] ?? '')
        : '';

      useEffect(() => {
        const el = composerRef.current;
        if (!el) return;
        if (!draft) {
          el.style.height = '';
          return;
        }
        const rafId = window.requestAnimationFrame(() => {
          el.style.height = 'auto';
          el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
        });
        return () => window.cancelAnimationFrame(rafId);
      }, [draft, conversationId]);

      const addFiles = useCallback(
        (incoming: File[]) => {
          const targetConvId = conversationId;
          if (!targetConvId || incoming.length === 0) return;
          if (sendingConversationsRef.current.has(targetConvId)) return;

          const existing = pendingFilesRef.current[targetConvId] ?? [];
          const { accepted, error } = validateIncomingChatFiles(
            existing,
            incoming,
            t,
          );

          if (error) {
            setSendErrorByConversation((prev) => ({
              ...prev,
              [targetConvId]: error,
            }));
          } else {
            setSendErrorByConversation((prev) => {
              if (!prev[targetConvId]) return prev;
              const next = { ...prev };
              delete next[targetConvId];
              return next;
            });
          }

          if (accepted.length === 0) return;

          const nextItems: IPendingChatAttachment[] = accepted.map((file) => {
            localIdSeqRef.current += 1;
            const isImage = isPreviewableImageFile(file);
            const isVideo = isPreviewableVideoFile(file);
            let previewUrl: string | undefined;
            if ((isImage || isVideo) && typeof URL !== 'undefined') {
              previewUrl = URL.createObjectURL(file);
              objectUrlsRef.current.add(previewUrl);
            }
            return {
              localId: `pending-${Date.now()}-${localIdSeqRef.current}`,
              file,
              previewUrl,
              isImage,
              isVideo,
              status: 'pending',
            };
          });

          setPendingFilesByConversation((prev) => ({
            ...prev,
            [targetConvId]: [...(prev[targetConvId] ?? []), ...nextItems],
          }));
        },
        [conversationId, t],
      );

      useImperativeHandle(ref, () => ({ addFiles }), [addFiles]);

      const handleRemovePendingFile = useCallback(
        (localId: string) => {
          const targetConvId = conversationId;
          if (!targetConvId) return;
          if (sendingConversationsRef.current.has(targetConvId)) return;

          const current = pendingFilesRef.current[targetConvId] ?? [];
          const removed = current.find((item) => item.localId === localId);
          if (removed?.previewUrl) {
            URL.revokeObjectURL(removed.previewUrl);
            objectUrlsRef.current.delete(removed.previewUrl);
          }

          setPendingFilesByConversation((prev) => {
            const list = prev[targetConvId] ?? [];
            const filtered = list.filter((item) => item.localId !== localId);
            if (filtered.length === 0) {
              const next = { ...prev };
              delete next[targetConvId];
              return next;
            }
            return { ...prev, [targetConvId]: filtered };
          });
        },
        [conversationId],
      );

      const handleFileInputChange = (
        e: React.ChangeEvent<HTMLInputElement>,
      ) => {
        const files = e.target.files ? Array.from(e.target.files) : [];
        e.target.value = '';
        if (files.length > 0) {
          addFiles(files);
        }
      };

      const syncSelectionRange = useCallback(() => {
        const el = composerRef.current;
        if (!el) return;
        const start =
          typeof el.selectionStart === 'number'
            ? el.selectionStart
            : el.value.length;
        const end =
          typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
        selectionRangeRef.current = { start, end };
      }, []);

      const handleDraftChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        if (!conversationId) return;
        const nextVal = e.target.value;
        selectionRangeRef.current = {
          start: e.target.selectionStart ?? nextVal.length,
          end: e.target.selectionEnd ?? nextVal.length,
        };
        setDraftsByConversation((prev) => ({
          ...prev,
          [conversationId]: nextVal,
        }));
      };

      const handleToggleEmojiTray = useCallback(() => {
        if (!conversationId || isSending) return;
        if (isEmojiTrayOpen) {
          setIsEmojiTrayOpen(false);
          setIsTraySearchFocused(false);
          return;
        }
        syncSelectionRange();
        composerRef.current?.blur();
        setIsEmojiTrayOpen(true);
        onTrayOpen();
      }, [
        conversationId,
        isEmojiTrayOpen,
        isSending,
        onTrayOpen,
        syncSelectionRange,
      ]);

      const handleTextareaFocus = useCallback(() => {
        if (isEmojiTrayOpen) {
          setIsEmojiTrayOpen(false);
          setIsTraySearchFocused(false);
        }
        onFocus();
      }, [isEmojiTrayOpen, onFocus]);

      const handleInsertEmoji = useCallback(
        (emoji: string) => {
          const targetConvId = conversationId;
          if (!targetConvId) return;
          const currentText = draftsRef.current[targetConvId] ?? '';
          const savedRange = selectionRangeRef.current;
          const start = savedRange
            ? Math.max(0, Math.min(savedRange.start, currentText.length))
            : currentText.length;
          const end = savedRange
            ? Math.max(start, Math.min(savedRange.end, currentText.length))
            : start;
          const nextText = `${currentText.slice(0, start)}${emoji}${currentText.slice(end)}`;
          const nextCaret = start + emoji.length;
          selectionRangeRef.current = { start: nextCaret, end: nextCaret };

          setDraftsByConversation((prev) => ({
            ...prev,
            [targetConvId]: nextText,
          }));

          // Keep inline tray open (do not refocus textarea, which would summon soft keyboard)
          if (typeof window !== 'undefined') {
            window.requestAnimationFrame(() => {
              const inputEl = composerRef.current;
              if (!inputEl) return;
              inputEl.scrollTop = inputEl.scrollHeight;
            });
          }
        },
        [conversationId],
      );

      const handleSelectSticker = useCallback(
        async (sticker: IChatSticker) => {
          const targetConvId = conversationId;
          if (!targetConvId || isCoolingDownNow()) {
            return;
          }

          startCooldown(STICKER_COOLDOWN_MS);
          onBeforeSend();

          try {
            await sendStickerMessage(targetConvId, sticker);
          } catch (error: unknown) {
            const rateLimit = extractStickerRateLimit(error);
            if (rateLimit.isRateLimited && rateLimit.retryAfterMs > 0) {
              startCooldown(
                Math.max(STICKER_COOLDOWN_MS, rateLimit.retryAfterMs),
              );
            }
          }
        },
        [
          conversationId,
          isCoolingDownNow,
          onBeforeSend,
          sendStickerMessage,
          startCooldown,
        ],
      );

      const handleComposerPaste = useCallback(
        (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
          const clipboard = e.clipboardData;
          if (!clipboard) return;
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
          if (pastedFiles.length === 0) return;
          const plainText = clipboard.getData('text/plain');
          if (!plainText) {
            e.preventDefault();
          }
          addFiles(pastedFiles);
        },
        [addFiles],
      );

      const handleSendMessage = useCallback(async () => {
        const targetConvId = conversationId;
        if (!targetConvId) return;
        if (sendingConversationsRef.current.has(targetConvId)) return;

        const content = (draftsRef.current[targetConvId] || '').trim();
        const queuedItems = pendingFilesRef.current[targetConvId] ?? [];
        if (!content && queuedItems.length === 0) return;

        sendingConversationsRef.current.add(targetConvId);
        setSendingByConversation((prev) => ({ ...prev, [targetConvId]: true }));
        setSendErrorByConversation((prev) => {
          if (!prev[targetConvId]) return prev;
          const next = { ...prev };
          delete next[targetConvId];
          return next;
        });

        if (queuedItems.length > 0) {
          const uploadedIds = new Set(queuedItems.map((item) => item.localId));
          setPendingFilesByConversation((prev) => ({
            ...prev,
            [targetConvId]: (prev[targetConvId] ?? []).map((item) =>
              uploadedIds.has(item.localId)
                ? { ...item, status: 'uploading' }
                : item,
            ),
          }));
          setUploadProgressByConversation((prev) => ({
            ...prev,
            [targetConvId]: 0,
          }));
          onBeforeSend();

          try {
            const res = await sendAttachmentsMessage(
              targetConvId,
              queuedItems.map((item) => item.file),
              {
                content: content || undefined,
                onUploadProgress: (percent) => {
                  setUploadProgressByConversation((prev) => ({
                    ...prev,
                    [targetConvId]: percent,
                  }));
                },
              },
            );

            if (!res || !res.message) {
              setPendingFilesByConversation((prev) => ({
                ...prev,
                [targetConvId]: (prev[targetConvId] ?? []).map((item) =>
                  uploadedIds.has(item.localId)
                    ? { ...item, status: 'error' }
                    : item,
                ),
              }));
              setSendErrorByConversation((prev) => ({
                ...prev,
                [targetConvId]: t('chat.attachmentSendFailed'),
              }));
            } else {
              for (const item of queuedItems) {
                if (item.previewUrl) {
                  URL.revokeObjectURL(item.previewUrl);
                  objectUrlsRef.current.delete(item.previewUrl);
                }
              }
              setPendingFilesByConversation((prev) => {
                const remaining = (prev[targetConvId] ?? []).filter(
                  (item) => !uploadedIds.has(item.localId),
                );
                if (remaining.length === 0) {
                  const next = { ...prev };
                  delete next[targetConvId];
                  return next;
                }
                return { ...prev, [targetConvId]: remaining };
              });
              if (content) {
                setDraftsByConversation((prev) => {
                  if (!prev[targetConvId]) return prev;
                  const next = { ...prev };
                  delete next[targetConvId];
                  return next;
                });
              }
            }
          } catch (error: unknown) {
            setPendingFilesByConversation((prev) => ({
              ...prev,
              [targetConvId]: (prev[targetConvId] ?? []).map((item) =>
                uploadedIds.has(item.localId)
                  ? { ...item, status: 'error' }
                  : item,
              ),
            }));
            setSendErrorByConversation((prev) => ({
              ...prev,
              [targetConvId]:
                isApiError(error) && error.message.trim()
                  ? error.message
                  : t('chat.attachmentSendFailed'),
            }));
          } finally {
            sendingConversationsRef.current.delete(targetConvId);
            setSendingByConversation((prev) => {
              if (!prev[targetConvId]) return prev;
              const next = { ...prev };
              delete next[targetConvId];
              return next;
            });
            setUploadProgressByConversation((prev) => {
              if (!(targetConvId in prev)) return prev;
              const next = { ...prev };
              delete next[targetConvId];
              return next;
            });
          }
          return;
        }

        selectionRangeRef.current = null;
        setDraftsByConversation((prev) => {
          if (!prev[targetConvId]) return prev;
          const next = { ...prev };
          delete next[targetConvId];
          return next;
        });
        onBeforeSend();

        try {
          const res = await sendMessage(targetConvId, content);
          if (!res || !res.message) {
            setDraftsByConversation((prev) => ({
              ...prev,
              [targetConvId]: prev[targetConvId] ? prev[targetConvId] : content,
            }));
            setSendErrorByConversation((prev) => ({
              ...prev,
              [targetConvId]: t('chat.sendFailed'),
            }));
          }
        } catch (error: unknown) {
          setDraftsByConversation((prev) => ({
            ...prev,
            [targetConvId]: prev[targetConvId] ? prev[targetConvId] : content,
          }));
          setSendErrorByConversation((prev) => ({
            ...prev,
            [targetConvId]:
              isApiError(error) && error.message.trim()
                ? error.message
                : t('chat.sendFailed'),
          }));
        } finally {
          sendingConversationsRef.current.delete(targetConvId);
          setSendingByConversation((prev) => {
            if (!prev[targetConvId]) return prev;
            const next = { ...prev };
            delete next[targetConvId];
            return next;
          });
        }
      }, [
        conversationId,
        onBeforeSend,
        sendAttachmentsMessage,
        sendMessage,
        t,
      ]);

      const handleComposerKeyDown = (
        e: React.KeyboardEvent<HTMLTextAreaElement>,
      ) => {
        if (
          e.nativeEvent.isComposing ||
          (e.nativeEvent as KeyboardEvent).keyCode === 229
        ) {
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          void handleSendMessage();
        }
      };

      const canSend =
        Boolean(conversationId) &&
        !isSending &&
        (Boolean(draft.trim()) || pendingFiles.length > 0);
      const effectiveTrayHeight =
        isKeyboardOverlay && isTraySearchFocused && mobileViewportHeight
          ? Math.min(
              trayHeight,
              Math.max(156, Math.floor(mobileViewportHeight * 0.44)),
            )
          : trayHeight;

      return (
        <>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileInputChange}
            className="hidden"
          />

          <ChatAttachmentComposerStrip
            items={pendingFiles}
            uploadProgress={uploadProgress}
            isUploading={isSending && pendingFiles.length > 0}
            onRemove={handleRemovePendingFile}
            onRetry={() => void handleSendMessage()}
          />

          {sendError && (
            <div className="shrink-0 px-3 pb-1 pt-1 text-xs text-rose-500 sm:px-5">
              {sendError}
            </div>
          )}

          {/* Composer */}
          <div
            className={`flex shrink-0 items-end gap-1.5 border-t border-foreground/15 bg-[var(--color-11)] px-3 pt-2.5 sm:gap-2 sm:px-4 sm:pt-3 ${
              isKeyboardOverlay || isEmojiTrayOpen
                ? 'pb-2.5'
                : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'
            }`}
          >
            <button
              type="button"
              disabled={!conversationId || isSending}
              onClick={() => fileInputRef.current?.click()}
              title={t('chat.attachFileTitle')}
              aria-label={t('chat.attachFileAria')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Paperclip className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              disabled={!conversationId || isSending}
              onClick={handleToggleEmojiTray}
              aria-expanded={isEmojiTrayOpen}
              aria-pressed={isEmojiTrayOpen}
              title={t('chat.emojiPickerTitle')}
              aria-label={t('chat.emojiPickerAria')}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isEmojiTrayOpen
                  ? 'bg-primary/15 text-[var(--color-02)]'
                  : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-02)]'
              }`}
            >
              <Smile className="h-[18px] w-[18px]" />
            </button>

            <textarea
              ref={composerRef}
              rows={1}
              value={draft}
              onChange={handleDraftChange}
              onFocus={handleTextareaFocus}
              onBlur={syncSelectionRange}
              onSelect={syncSelectionRange}
              onKeyUp={syncSelectionRange}
              onClick={syncSelectionRange}
              onPaste={handleComposerPaste}
              onKeyDown={handleComposerKeyDown}
              placeholder={
                isDesktop
                  ? t('chat.messagePlaceholder')
                  : t('chat.dockMessagePlaceholder')
              }
              className="max-h-32 min-h-[40px] flex-1 resize-none overflow-y-auto rounded-2xl border border-border bg-muted/60 px-3.5 py-2 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] sm:px-4 sm:py-2.5 sm:text-sm"
            />

            <button
              type="button"
              disabled={!canSend}
              onClick={() => void handleSendMessage()}
              aria-label={t('chat.sendMessageAria')}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SendHorizontal className="h-4 w-4" />
              )}
            </button>
          </div>

          <ChatInlineEmojiStickerTray
            open={isEmojiTrayOpen && Boolean(conversationId)}
            height={effectiveTrayHeight}
            isKeyboardOverlay={isKeyboardOverlay}
            onClose={() => {
              setIsEmojiTrayOpen(false);
              setIsTraySearchFocused(false);
            }}
            onSelectEmoji={handleInsertEmoji}
            onSelectSticker={(sticker) => void handleSelectSticker(sticker)}
            stickerCooldownRemainingMs={cooldownRemainingMs}
            stickerCooldownTotalMs={cooldownTotalMs}
            onSearchFocusChange={setIsTraySearchFocused}
          />
        </>
      );
    },
  ),
);

export default function MessengerWorkspace() {
  const { t, i18n } = useTranslation();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const navigate = useNavigate();
  const searchStr = useLocation({ select: (location) => location.searchStr });
  const queryConversationId = useMemo(
    () => new URLSearchParams(searchStr).get('c') || '',
    [searchStr],
  );

  const { startCall } = useCallActions();
  const { isBusyStarting } = useCallDirectory();

  const {
    mounted,
    isAuthenticated,
    currentUserId,
    conversations,
    conversationsLoading,
    conversationsError,
    hasLoadedConversations,
    sessionVersion,
    totalUnread,
    isConnected,
    presenceByUserId,
    messagesByConversation,
    loadingMessagesByConversation,
    activeConversationId,
    activeConversation,
    chatNotice,
    clearChatNotice,
    setActiveConversationId,
    refreshConversations,
    loadMessages,
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    markRead,
    openDirectChat,
    createGroup,
  } = useChat();

  const [filter, setFilter] = useState<MessengerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState<IChatUserDirectory[]>(
    [],
  );
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [showInfoPane, setShowInfoPane] = useState(true);
  const [mobileShowInfo, setMobileShowInfo] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(() =>
    Boolean(queryConversationId),
  );
  const [resolvingQueryId, setResolvingQueryId] = useState<string | null>(null);
  const [queryNotice, setQueryNotice] = useState<string | null>(null);

  // "+ Tạo nhóm" modal/panel state
  const [showCreateGroupPanel, setShowCreateGroupPanel] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupUserQuery, setNewGroupUserQuery] = useState('');
  const [newGroupCandidates, setNewGroupCandidates] = useState<
    IChatUserDirectory[]
  >([]);
  const [newGroupSelectedIds, setNewGroupSelectedIds] = useState<string[]>([]);
  const [loadingNewGroupUsers, setLoadingNewGroupUsers] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [createGroupError, setCreateGroupError] = useState('');

  // "+ Thêm thành viên" group picker state
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [memberFeedback, setMemberFeedback] = useState('');

  // Attachments drag-and-drop, info media lightbox, and long-press reactions
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [infoLightboxIndex, setInfoLightboxIndex] = useState<number | null>(
    null,
  );
  const {
    activeReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
  } = useMessageReactionLongPress(activeConversationId);

  const [nowMs, setNowMs] = useState(() => Date.now());

  const composerHandleRef = useRef<MessengerChatComposerHandle | null>(null);
  const dragDepthRef = useRef<number>(0);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDesktopRef = useRef(false);
  const conversationsRef = useRef(conversations);
  const activeConversationIdRef = useRef(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const dismissingQueryRef = useRef<string | null>(null);
  const autoRetriedErrorRef = useRef(false);
  const mobileViewport = useMobileVisualViewport(!isDesktop);
  const isKeyboardOverlay = Boolean(mobileViewport?.isKeyboardOverlay);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Auto-retry loading conversations once when entering Messenger if a previous load failed
  useEffect(() => {
    if (!conversationsError) {
      autoRetriedErrorRef.current = false;
      return;
    }
    if (
      mounted &&
      isAuthenticated &&
      !conversationsLoading &&
      !autoRetriedErrorRef.current
    ) {
      autoRetriedErrorRef.current = true;
      void refreshConversations();
    }
  }, [
    mounted,
    isAuthenticated,
    conversationsError,
    conversationsLoading,
    refreshConversations,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const syncDesktop = () => {
      isDesktopRef.current = mq.matches;
      startTransition(() => {
        setIsDesktop(mq.matches);
      });
    };
    syncDesktop();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncDesktop);
      return () => mq.removeEventListener('change', syncDesktop);
    }
    mq.addListener(syncDesktop);
    return () => mq.removeListener(syncDesktop);
  }, []);

  // Only tick 60s relative-time clock while the Messenger tab is visible
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNowMs(Date.now());
    }, 60_000);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        setNowMs(Date.now());
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, []);

  // Return to conversation list on mobile when navigating back to /messenger (no ?c=)
  useEffect(() => {
    if (!queryConversationId && !isDesktop) {
      setMobileShowThread(false);
    }
  }, [queryConversationId, isDesktop]);

  // Sync ?c=<conversationId> into activeConversationId and resolve gracefully.
  // Intentionally omits activeConversationId from deps so clicking another conversation
  // never snaps back to the old ?c= value while async navigate() settles.
  useEffect(() => {
    if (!mounted || !isAuthenticated) return;

    if (!queryConversationId) {
      dismissingQueryRef.current = null;
      setResolvingQueryId(null);
      return;
    }

    if (dismissingQueryRef.current === queryConversationId) {
      return;
    }

    let cancelled = false;
    setQueryNotice(null);
    setMobileShowThread(true);

    if (activeConversationIdRef.current !== queryConversationId) {
      setActiveConversationId(queryConversationId);
    }

    const alreadyInList = conversationsRef.current.some(
      (conv) => conv.id === queryConversationId,
    );
    if (!alreadyInList) {
      setResolvingQueryId(queryConversationId);
    }

    void (async () => {
      const result = await loadMessages(queryConversationId);
      if (cancelled) return;

      setResolvingQueryId((curr) =>
        curr === queryConversationId ? null : curr,
      );

      if (result.status === 'ok' && result.conversation) {
        return;
      }

      const noticeMsg =
        result.status === 'forbidden'
          ? tRef.current('chat.forbiddenConv')
          : result.status === 'not_found'
            ? tRef.current('chat.notFoundConv')
            : tRef.current('chat.loadConvError');

      setQueryNotice(noticeMsg);
      dismissingQueryRef.current = queryConversationId;
      void navigate({
        to: '/messenger',
        search: {},
        replace: true,
        resetScroll: false,
      });

      if (!isDesktopRef.current) {
        setMobileShowThread(false);
        setActiveConversationId(null);
      } else {
        const fallbackId =
          conversationsRef.current.find((c) => c.id !== queryConversationId)
            ?.id || null;
        setActiveConversationId(fallbackId);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    mounted,
    isAuthenticated,
    queryConversationId,
    sessionVersion,
    loadMessages,
    setActiveConversationId,
    navigate,
  ]);

  // Auto-select first conversation ONLY on desktop after initial conversation list finishes loading
  useEffect(() => {
    if (
      !mounted ||
      !isAuthenticated ||
      !isDesktop ||
      !hasLoadedConversations ||
      queryConversationId ||
      activeConversationId ||
      conversations.length === 0
    ) {
      return;
    }
    const firstId = conversations[0].id;
    setActiveConversationId(firstId);
    void loadMessages(firstId);
  }, [
    mounted,
    isAuthenticated,
    isDesktop,
    hasLoadedConversations,
    queryConversationId,
    activeConversationId,
    conversations,
    setActiveConversationId,
    loadMessages,
  ]);

  // Reset add-members picker & mobile info drawer when switching conversations
  useEffect(() => {
    setShowAddMembers(false);
    setMobileShowInfo(false);
    setMemberFeedback('');
    setInfoLightboxIndex(null);
    setIsDraggingFiles(false);
    dragDepthRef.current = 0;
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, [activeConversationId]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showTempMemberFeedback = (message: string) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setMemberFeedback(message);
    feedbackTimerRef.current = setTimeout(() => {
      setMemberFeedback('');
      feedbackTimerRef.current = null;
    }, 3500);
  };

  const activeMessages = useMemo(() => {
    if (!activeConversationId) return [];
    return messagesByConversation[activeConversationId] || [];
  }, [messagesByConversation, activeConversationId]);

  const isLoadingActiveMessages = Boolean(
    activeConversationId &&
      loadingMessagesByConversation[activeConversationId] &&
      activeMessages.length === 0,
  );

  // Load messages when activeConversationId changes
  useEffect(() => {
    if (isAuthenticated && activeConversationId) {
      void loadMessages(activeConversationId);
    }
  }, [isAuthenticated, activeConversationId, loadMessages]);

  // Auto-mark-read active conversation ONLY when thread pane is visible
  useEffect(() => {
    if (
      isAuthenticated &&
      (isDesktop || mobileShowThread) &&
      activeConversationId &&
      activeConversation &&
      activeConversation.unreadCount > 0
    ) {
      void markRead(activeConversationId);
    }
  }, [
    isAuthenticated,
    isDesktop,
    mobileShowThread,
    activeConversationId,
    activeConversation,
    activeMessages.length,
    markRead,
  ]);

  const lastActiveMessage =
    activeMessages.length > 0
      ? activeMessages[activeMessages.length - 1]
      : null;
  const isLastMessageOwn = Boolean(
    (currentUserId && lastActiveMessage?.sender?.id === currentUserId) ||
      isOptimisticStickerMessageId(lastActiveMessage?.id),
  );

  const {
    containerRef: messagesContainerRef,
    handleScroll: handleMessagesScroll,
    handleComposerFocus,
    pinToBottomOnSend,
    pinToBottomOnTrayOpen,
  } = useChatKeyboardScroll({
    conversationId: activeConversationId,
    isVisible: Boolean(activeConversation) && (isDesktop || mobileShowThread),
    messageCount: activeMessages.length,
    lastMessageId:
      lastActiveMessage?.clientKey || lastActiveMessage?.id || null,
    isLastMessageOwn,
  });

  // Search directory users for starting new 1-on-1 DMs
  useEffect(() => {
    if (!isAuthenticated) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setDirectoryUsers([]);
      setSearchingUsers(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const res = await searchChatUsersRequest(trimmed, 20);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setDirectoryUsers(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setDirectoryUsers([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isAuthenticated, searchQuery, currentUserId]);

  // Search users for "+ Tạo nhóm"
  useEffect(() => {
    if (!isAuthenticated || !showCreateGroupPanel) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingNewGroupUsers(true);
      try {
        const res = await searchChatUsersRequest(newGroupUserQuery.trim(), 50);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setNewGroupCandidates(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setNewGroupCandidates([]);
      } finally {
        if (!cancelled) setLoadingNewGroupUsers(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isAuthenticated, showCreateGroupPanel, newGroupUserQuery, currentUserId]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (filter === 'group' && conv.kind !== 'group') return false;
      if (filter === 'unread' && (conv.unreadCount || 0) <= 0) return false;
      if (!q) return true;
      const title = getConversationDisplayTitle(conv, t).toLowerCase();
      const username = (conv.peerUser?.username || '').toLowerCase();
      const preview = (conv.lastMessagePreview || '').toLowerCase();
      const memberMatch = (conv.members || []).some(
        (m) =>
          (m.nickname || '').toLowerCase().includes(q) ||
          (m.fullName || '').toLowerCase().includes(q) ||
          (m.username || '').toLowerCase().includes(q),
      );
      return (
        title.includes(q) ||
        username.includes(q) ||
        preview.includes(q) ||
        memberMatch
      );
    });
  }, [conversations, filter, searchQuery, t]);

  // Shared media & files extracted from active thread messages
  const { sharedMediaInThread, sharedFilesInThread } = useMemo(() => {
    const seenIds = new Set<string>();
    const media: IChatAttachment[] = [];
    const files: IChatAttachment[] = [];
    for (let i = activeMessages.length - 1; i >= 0; i -= 1) {
      const attachments = activeMessages[i]?.attachments;
      if (!attachments || attachments.length === 0) continue;
      for (const att of attachments) {
        if (!att?.id || seenIds.has(att.id)) continue;
        seenIds.add(att.id);
        if (isChatMediaAttachment(att)) {
          media.push(att);
        } else {
          files.push(att);
        }
      }
    }
    return { sharedMediaInThread: media, sharedFilesInThread: files };
  }, [activeMessages]);

  // Shared posts extracted from active thread messages
  const sharedPostsInThread = useMemo<ISharedPostPreview[]>(() => {
    const seen = new Set<string>();
    const list: ISharedPostPreview[] = [];
    for (let i = activeMessages.length - 1; i >= 0; i -= 1) {
      const post = activeMessages[i]?.sharedPost;
      if (!post) continue;
      const key = post.id || post.slug || post.title;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(post);
    }
    return list;
  }, [activeMessages]);

  const handleBackToList = () => {
    dismissingQueryRef.current = queryConversationId || null;
    setMobileShowThread(false);
    setActiveConversationId(null);
    setResolvingQueryId(null);
    setMobileShowInfo(false);
    void navigate({
      to: '/messenger',
      search: {},
      replace: true,
      resetScroll: false,
    });
  };

  const handleSelectConversation = (conversationId: string) => {
    dismissingQueryRef.current = null;
    setQueryNotice(null);
    setActiveConversationId(conversationId);
    setMobileShowThread(true);
    void loadMessages(conversationId);
    void markRead(conversationId);
    void navigate({
      to: '/messenger',
      search: { c: conversationId },
      replace: true,
      resetScroll: false,
    });
  };

  const handleStartDirect = async (userId: string) => {
    try {
      const conv = await openDirectChat(userId, { openInDock: false });
      if (conv?.id) {
        dismissingQueryRef.current = null;
        setQueryNotice(null);
        setSearchQuery('');
        setDirectoryUsers([]);
        setMobileShowThread(true);
        void navigate({
          to: '/messenger',
          search: { c: conv.id },
          replace: true,
          resetScroll: false,
        });
      }
    } catch (error: unknown) {
      setQueryNotice(
        isApiError(error) && error.message.trim()
          ? error.message
          : t('chat.loadConvError'),
      );
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newGroupTitle.trim() ||
      newGroupSelectedIds.length === 0 ||
      creatingGroup
    ) {
      return;
    }

    setCreatingGroup(true);
    setCreateGroupError('');
    try {
      const created = await createGroup(
        newGroupTitle.trim(),
        newGroupSelectedIds,
        { openInDock: false, select: true },
      );
      if (created?.id) {
        dismissingQueryRef.current = null;
        setQueryNotice(null);
        setShowCreateGroupPanel(false);
        setNewGroupTitle('');
        setNewGroupUserQuery('');
        setNewGroupSelectedIds([]);
        setMobileShowThread(true);
        void navigate({
          to: '/messenger',
          search: { c: created.id },
          replace: true,
          resetScroll: false,
        });
      }
    } catch (error: unknown) {
      setCreateGroupError(
        isApiError(error) ? error.message : t('chat.createGroupError'),
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  useEffect(() => {
    if (!mobileShowInfo || infoLightboxIndex !== null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setMobileShowInfo(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileShowInfo, infoLightboxIndex]);

  const handleThreadDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleThreadDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleThreadDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleThreadDrop = (e: React.DragEvent<HTMLElement>) => {
    if (!activeConversation) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) {
      composerHandleRef.current?.addFiles(files);
    }
  };

  const handleOpenAddMembers = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileShowInfo(true);
    } else {
      setShowInfoPane(true);
    }
    setShowAddMembers(true);
  };

  if (!mounted) {
    return (
      <div className="flex min-h-0 w-full flex-1 items-center justify-center bg-[var(--color-11)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--color-02)]" />
      </div>
    );
  }

  // Clean auth gate when logged out (preserve ?redirect= for deep links)
  if (!isAuthenticated) {
    const redirectTarget = queryConversationId
      ? `/messenger?c=${encodeURIComponent(queryConversationId)}`
      : '/messenger';
    return (
      <main className="flex min-h-0 w-full flex-1 items-center justify-center bg-[var(--color-11)] px-4">
        <div className="w-full max-w-md rounded-2xl border border-foreground/20 bg-[var(--color-11)] p-6 text-center shadow-xl sm:p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-[var(--color-02)]">
            <MessageCircle className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-[var(--color-01)]">
            {t('chat.loginToOpenTitle')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-05)]">
            {t('chat.loginToOpenDesc')}
          </p>
          <button
            type="button"
            onClick={() =>
              void navigate({
                to: '/login',
                search: { redirect: redirectTarget },
              })
            }
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-02)] px-6 py-2.5 text-sm font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90"
          >
            <LogIn className="h-4 w-4" />
            <span>{t('chat.loginNow')}</span>
          </button>
        </div>
      </main>
    );
  }

  const peerUsername = activeConversation?.peerUser?.username || '';
  const activePeerPresence =
    activeConversation?.kind === 'direct'
      ? resolveUserPresence(activeConversation.peerUser, presenceByUserId)
      : null;
  const activePeerIsOnline = Boolean(activePeerPresence?.isOnline);
  const activeDirectPresenceLabel = formatDirectPresenceLabel(
    activePeerPresence,
    t,
    nowMs,
  );
  const activeGroupPresence =
    activeConversation?.kind === 'group'
      ? getGroupPresenceSubtitle(activeConversation, presenceByUserId, t)
      : null;
  const activeReactionMsg = activeReactionMsgId
    ? activeMessages.find((m) => m.id === activeReactionMsgId) || null
    : null;
  const activeReactionMsgIsOwn = Boolean(
    activeReactionMsg &&
      ((Boolean(currentUserId) &&
        activeReactionMsg.sender?.id === currentUserId) ||
        isOptimisticStickerMessageId(activeReactionMsg.id)),
  );
  const isThreadLoading =
    !mounted ||
    (!hasLoadedConversations && conversations.length === 0) ||
    Boolean(resolvingQueryId) ||
    (Boolean(queryConversationId) &&
      !activeConversation &&
      (conversationsLoading ||
        Boolean(loadingMessagesByConversation[queryConversationId]) ||
        (activeConversationId !== queryConversationId &&
          dismissingQueryRef.current !== queryConversationId)));

  const renderInfoPaneContent = () => {
    if (!activeConversation) return null;
    return (
      <>
        {/* Profile / Group Summary */}
        <div className="flex flex-col items-center border-b border-foreground/15 pb-5 text-center">
          {activeConversation.kind === 'group' ? (
            <GroupAvatarControl
              conversation={activeConversation}
              size="lg"
              onFeedback={showTempMemberFeedback}
            />
          ) : (
            <>
              <ChatConversationAvatar
                conversation={activeConversation}
                size="lg"
                showOnlineDot={activePeerIsOnline}
              />
              <h3 className="mt-3 text-base font-bold text-[var(--color-01)]">
                {getConversationDisplayTitle(activeConversation, t)}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--color-05)]">
                {getConversationSubtitle(activeConversation, t)}
              </p>
              {activeDirectPresenceLabel && (
                <p
                  className={`mt-1 inline-flex items-center gap-1.5 text-xs font-medium ${
                    activePeerIsOnline
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[var(--color-05)]'
                  }`}
                >
                  {activePeerIsOnline && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-emerald-500"
                    />
                  )}
                  <span>{activeDirectPresenceLabel}</span>
                </p>
              )}

              {peerUsername && (
                <Link
                  to="/$username"
                  params={{ username: peerUsername }}
                  className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                >
                  <span>
                    {t('chat.viewCvUser', { username: peerUsername })}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </>
          )}
        </div>

        {/* Group Members & "+ Thêm thành viên" */}
        {activeConversation.kind === 'group' && (
          <div className="border-b border-foreground/15 py-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
                <Users className="h-3.5 w-3.5" />
                <span>
                  {t('chat.membersHeading', {
                    count:
                      activeConversation.memberCount ||
                      activeConversation.members?.length ||
                      0,
                  })}
                </span>
              </h4>

              <button
                type="button"
                onClick={() => setShowAddMembers((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  showAddMembers
                    ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                    : 'bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
                }`}
              >
                <UserPlus className="h-3 w-3" />
                <span>{t('chat.addMembers')}</span>
              </button>
            </div>

            {memberFeedback && (
              <div
                role="status"
                className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
              >
                <span>{memberFeedback}</span>
                <button
                  type="button"
                  onClick={() => setMemberFeedback('')}
                  aria-label={t('chat.dismissNoticeAria')}
                  className="rounded-full p-0.5 hover:bg-emerald-500/15"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* Add member picker */}
            {showAddMembers && (
              <div className="mb-3">
                <GroupAddMembersPicker
                  conversation={activeConversation}
                  currentUserId={currentUserId}
                  autoFocus
                  onAdded={(_updated, addedCount) => {
                    setShowAddMembers(false);
                    showTempMemberFeedback(
                      t('chat.addedMembersFeedback', { count: addedCount }),
                    );
                  }}
                  onCancel={() => setShowAddMembers(false)}
                />
              </div>
            )}

            {/* Members list with inline nickname editor */}
            <GroupMemberList
              conversation={activeConversation}
              onFeedback={showTempMemberFeedback}
            />
          </div>
        )}

        {/* Shared Media Section */}
        <div className="border-b border-foreground/15 py-4">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
            <ImageIcon className="h-3.5 w-3.5" />
            <span>
              {t('chat.sharedMediaHeading', {
                count: sharedMediaInThread.length,
              })}
            </span>
          </h4>

          {sharedMediaInThread.length === 0 ? (
            <p className="rounded-xl border border-dashed border-foreground/20 px-3 py-4 text-center text-xs text-[var(--color-05)]">
              {t('chat.noSharedMedia')}
            </p>
          ) : (
            <div className="grid max-h-60 grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
              {sharedMediaInThread.map((mediaItem, idx) =>
                isChatVideoAttachment(mediaItem) ? (
                  <ChatVideoPreviewTile
                    key={mediaItem.id}
                    attachment={mediaItem}
                    onClick={() => setInfoLightboxIndex(idx)}
                    thumbnail
                    roundedClassName="rounded-xl"
                    className="aspect-square w-full"
                  />
                ) : (
                  <AuthenticatedImageTile
                    key={mediaItem.id}
                    attachment={mediaItem}
                    onClick={() => setInfoLightboxIndex(idx)}
                    roundedClassName="rounded-xl"
                    className="aspect-square w-full"
                  />
                ),
              )}
            </div>
          )}
        </div>

        {/* Shared Files Section */}
        <div className="border-b border-foreground/15 py-4">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
            <Paperclip className="h-3.5 w-3.5" />
            <span>
              {t('chat.sharedFilesHeading', {
                count: sharedFilesInThread.length,
              })}
            </span>
          </h4>

          {sharedFilesInThread.length === 0 ? (
            <p className="rounded-xl border border-dashed border-foreground/20 px-3 py-4 text-center text-xs text-[var(--color-05)]">
              {t('chat.noSharedFiles')}
            </p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-0.5">
              {sharedFilesInThread.map((file) => (
                <ChatFileCard key={file.id} attachment={file} compact />
              ))}
            </div>
          )}
        </div>

        {/* Shared Posts Section */}
        <div className="py-4">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
            <FileText className="h-3.5 w-3.5" />
            <span>
              {t('chat.sharedPostsHeading', {
                count: sharedPostsInThread.length,
              })}
            </span>
          </h4>

          {sharedPostsInThread.length === 0 ? (
            <p className="rounded-xl border border-dashed border-foreground/20 px-3 py-4 text-center text-xs text-[var(--color-05)]">
              {t('chat.noSharedPosts')}
            </p>
          ) : (
            <div className="space-y-2">
              {sharedPostsInThread.map((post) => {
                const thumb = resolveMediaUrl(post.image);
                const blogId = post.slug || post.id;
                return (
                  <Link
                    key={post.id || post.slug}
                    to="/blogs/$blogId"
                    params={{ blogId }}
                    className="group flex items-start gap-2.5 rounded-xl border border-foreground/15 p-2 transition-colors hover:border-[var(--color-02)]"
                  >
                    {thumb && (
                      <img
                        src={thumb}
                        alt={post.title}
                        width={64}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        className="h-12 w-16 shrink-0 rounded-lg object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold text-[var(--color-01)] group-hover:text-[var(--color-02)]">
                        {post.title}
                      </p>
                      {post.authorUsername && (
                        <p className="mt-0.5 truncate text-[10px] text-[var(--color-05)]">
                          @{post.authorUsername}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <main
      style={
        mobileViewport?.isKeyboardOverlay
          ? {
              top: `${mobileViewport.offsetTop}px`,
              height: `${mobileViewport.height}px`,
            }
          : undefined
      }
      className={
        mobileViewport?.isKeyboardOverlay
          ? 'fixed inset-x-0 z-[45] flex w-full overflow-hidden bg-[var(--color-11)] text-[var(--color-01)]'
          : 'flex min-h-0 w-full flex-1 overflow-hidden bg-[var(--color-11)] text-[var(--color-01)]'
      }
    >
      {/* LEFT PANE: Conversations & Search */}
      <aside
        className={`flex h-full w-full shrink-0 flex-col border-r border-foreground/15 bg-[var(--color-11)] min-[768px]:w-[290px] lg:w-[340px] ${
          mobileShowThread ? 'hidden min-[768px]:flex' : 'flex'
        }`}
      >
        {/* Left Header */}
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-xl font-bold tracking-tight text-[var(--color-01)]">
              {t('chat.title')}
            </h1>
            {isConnected && (
              <span
                title={t('chat.liveMessagesTitle')}
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500"
              />
            )}
            {totalUnread > 0 && (
              <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold leading-none text-white">
                {formatUnreadBadge(totalUnread)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCreateGroupPanel((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              showCreateGroupPanel
                ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                : 'border border-primary/30 bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t('chat.createGroup')}</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="px-4 py-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-05)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('chat.searchPlaceholder')}
              className="w-full rounded-full border border-foreground/20 bg-foreground/[0.06] py-2 pl-9 pr-3 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] sm:text-sm"
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 border-b border-foreground/15 px-4 pb-3">
          {(
            [
              { id: 'all', label: t('chat.all') },
              { id: 'unread', label: t('chat.unread') },
              { id: 'group', label: t('chat.groups') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                filter === tab.id
                  ? 'bg-primary/15 text-[var(--color-02)]'
                  : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {conversationsError && conversations.length > 0 && (
          <div
            role="alert"
            className="mx-3 mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
          >
            <span className="min-w-0 flex-1 break-words">
              {conversationsError}
            </span>
            <button
              type="button"
              disabled={conversationsLoading}
              onClick={() => void refreshConversations()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t('common.retry')}</span>
            </button>
          </div>
        )}

        {queryNotice && (
          <div
            role="status"
            className="mx-3 mt-2.5 flex items-start justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
          >
            <span className="min-w-0 flex-1 break-words">{queryNotice}</span>
            <button
              type="button"
              onClick={() => setQueryNotice(null)}
              aria-label={t('chat.dismissNoticeAria')}
              className="shrink-0 rounded-full p-0.5 transition-colors hover:bg-amber-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Create Group Panel */}
        {showCreateGroupPanel && (
          <form
            onSubmit={handleCreateGroup}
            className="max-h-[55%] shrink-0 space-y-2.5 overflow-y-auto border-b border-foreground/15 bg-primary/[0.05] px-4 py-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--color-01)]">
                {t('chat.createNewGroupBtn')}
              </span>
              <button
                type="button"
                onClick={() => setShowCreateGroupPanel(false)}
                aria-label={t('chat.closeCreateGroupAria')}
                className="rounded-full p-1 text-[var(--color-05)] hover:text-[var(--color-01)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <input
              type="text"
              value={newGroupTitle}
              onChange={(e) => setNewGroupTitle(e.target.value)}
              placeholder={t('chat.groupNamePlaceholder')}
              maxLength={80}
              className="w-full rounded-xl border border-foreground/25 bg-[var(--color-11)] px-3 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
            />

            <input
              type="text"
              value={newGroupUserQuery}
              onChange={(e) => setNewGroupUserQuery(e.target.value)}
              placeholder={t('chat.searchMemberPlaceholder')}
              className="w-full rounded-xl border border-foreground/25 bg-[var(--color-11)] px-3 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
            />

            <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
              {loadingNewGroupUsers ? (
                <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  <span>{t('common.loading')}</span>
                </div>
              ) : newGroupCandidates.length === 0 ? (
                <p className="py-2 text-center text-xs text-[var(--color-05)]">
                  {t('chat.noMembersFound')}
                </p>
              ) : (
                newGroupCandidates.map((user) => {
                  const checked = newGroupSelectedIds.includes(user.id);
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() =>
                        setNewGroupSelectedIds((prev) =>
                          prev.includes(user.id)
                            ? prev.filter((id) => id !== user.id)
                            : [...prev, user.id],
                        )
                      }
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${
                        checked ? 'bg-primary/15' : 'hover:bg-foreground/10'
                      }`}
                    >
                      <ChatUserAvatar
                        user={user}
                        size="xs"
                        showOnlineDot={Boolean(
                          resolveUserPresence(user, presenceByUserId)?.isOnline,
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[var(--color-01)]">
                          {user.fullName || user.username}
                        </p>
                        <p className="truncate text-[10px] text-[var(--color-05)]">
                          @{user.username}
                        </p>
                      </div>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                            : 'border-foreground/40'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {createGroupError && (
              <p className="text-xs text-rose-500">{createGroupError}</p>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[var(--color-05)]">
                {t('chat.selectedMembers', {
                  count: newGroupSelectedIds.length,
                })}
              </span>
              <button
                type="submit"
                disabled={
                  creatingGroup ||
                  !newGroupTitle.trim() ||
                  newGroupSelectedIds.length === 0
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] disabled:opacity-50"
              >
                {creatingGroup && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>{t('chat.createGroup')}</span>
              </button>
            </div>
          </form>
        )}

        {/* Scrollable Conversation & User List */}
        <div className="flex-1 overflow-y-auto p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {searchQuery.trim().length > 0 && (
            <div className="mb-2.5 border-b border-foreground/15 pb-2.5">
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                {t('chat.peopleOnSite')}
              </p>
              {searchingUsers ? (
                <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  <span>{t('chat.searching')}</span>
                </div>
              ) : directoryUsers.length === 0 ? (
                <p className="px-2 py-1.5 text-xs text-[var(--color-05)]">
                  {t('chat.noMembersFound')}
                </p>
              ) : (
                <div className="space-y-0.5">
                  {directoryUsers.map((user) => {
                    const isUserOnline = Boolean(
                      resolveUserPresence(user, presenceByUserId)?.isOnline,
                    );
                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => handleStartDirect(user.id)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-foreground/10"
                      >
                        <ChatUserAvatar
                          user={user}
                          size="sm"
                          showOnlineDot={isUserOnline}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--color-01)]">
                            {user.fullName || user.username}
                          </p>
                          <p className="truncate text-xs text-[var(--color-05)]">
                            <span>@{user.username}</span>
                            {isUserOnline && (
                              <span className="ml-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                                · {t('chat.presenceOnline')}
                              </span>
                            )}
                          </p>
                        </div>
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-02)]">
                          {t('chat.messageBtn')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(!hasLoadedConversations || conversationsLoading) &&
          conversations.length === 0 ? (
            <div className="space-y-3 p-2">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/5" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : conversationsError && conversations.length === 0 ? (
            <div role="alert" className="px-4 py-10 text-center">
              <AlertCircle className="mx-auto mb-2.5 h-9 w-9 text-rose-500/80" />
              <p className="text-sm font-semibold text-[var(--color-01)]">
                {conversationsError}
              </p>
              <button
                type="button"
                disabled={conversationsLoading}
                onClick={() => void refreshConversations()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </button>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <MessageCircle className="mx-auto mb-2.5 h-9 w-9 text-muted-foreground/40" />
              <p className="text-sm font-semibold text-[var(--color-01)]">
                {filter === 'unread'
                  ? t('chat.emptyUnread')
                  : filter === 'group'
                    ? t('chat.emptyGroups')
                    : t('chat.emptyConversations')}
              </p>
              <p className="mt-1 text-xs text-[var(--color-05)]">
                {t('chat.emptyConversationsHint')}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredConversations.map((conv) => {
                const isSelected = conv.id === activeConversationId;
                const hasUnread = (conv.unreadCount || 0) > 0;
                const peerIsOnline =
                  conv.kind === 'direct' &&
                  Boolean(
                    resolveUserPresence(conv.peerUser, presenceByUserId)
                      ?.isOnline,
                  );
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isSelected
                        ? 'bg-primary/15 ring-1 ring-primary/35'
                        : hasUnread
                          ? 'bg-primary/[0.06] hover:bg-foreground/[0.08]'
                          : 'hover:bg-foreground/[0.08]'
                    }`}
                  >
                    <ChatConversationAvatar
                      conversation={conv}
                      size="md"
                      showOnlineDot={peerIsOnline}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${
                            hasUnread
                              ? 'font-bold text-[var(--color-01)]'
                              : 'font-semibold text-[var(--color-01)]'
                          }`}
                        >
                          {getConversationDisplayTitle(conv, t)}
                        </p>
                        {conv.lastMessageAt && (
                          <time
                            dateTime={conv.lastMessageAt}
                            title={formatFullTimestamp(
                              conv.lastMessageAt,
                              activeLang,
                            )}
                            className={`shrink-0 text-[11px] ${
                              hasUnread
                                ? 'font-semibold text-[var(--color-02)]'
                                : 'text-[var(--color-05)]'
                            }`}
                          >
                            {formatRelativeTime(
                              conv.lastMessageAt,
                              activeLang,
                              nowMs,
                            )}
                          </time>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            hasUnread
                              ? 'font-medium text-[var(--color-01)]'
                              : 'text-[var(--color-05)]'
                          }`}
                        >
                          {formatConversationLastMessagePreview(
                            conv.lastMessagePreview,
                            t,
                            activeLang,
                          )}
                        </p>
                        {hasUnread && (
                          <span className="inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] px-1.5 text-[10px] font-bold leading-none text-[hsl(var(--primary-foreground))]">
                            {formatUnreadBadge(conv.unreadCount)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* CENTER PANE: Active Thread */}
      <section
        onDragEnter={handleThreadDragEnter}
        onDragOver={handleThreadDragOver}
        onDragLeave={handleThreadDragLeave}
        onDrop={handleThreadDrop}
        className={`relative min-h-0 min-w-0 flex-1 flex-col bg-[var(--color-11)] ${
          mobileShowThread ? 'flex' : 'hidden min-[768px]:flex'
        }`}
      >
        {isDraggingFiles && activeConversation && (
          <div className="bg-[var(--color-11)]/95 pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--color-02)] text-center shadow-lg">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-[var(--color-02)]">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-[var(--color-01)]">
              {t('chat.dropFilesTitle')}
            </p>
            <p className="mt-1 text-xs text-[var(--color-05)]">
              {t('chat.dropFilesHint')}
            </p>
          </div>
        )}
        {!activeConversation && isThreadLoading ? (
          <>
            {/* Thread Loading Skeleton Header with working mobile Back button */}
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-foreground/15 px-2.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={handleBackToList}
                  aria-label={t('chat.backToListAria')}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] min-[768px]:hidden"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-36 max-w-[65%]" />
                  <Skeleton className="h-3 w-24 max-w-[45%]" />
                </div>
              </div>
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-3 py-5 sm:px-5">
              <Skeleton className="h-12 w-3/5 rounded-2xl" />
              <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
              <Skeleton className="h-16 w-2/3 rounded-2xl" />
              <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
            </div>

            <div className="flex items-center gap-2 border-t border-foreground/15 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4 sm:pt-3">
              <Skeleton className="h-10 flex-1 rounded-2xl" />
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            </div>
          </>
        ) : !activeConversation ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            {conversationsError ? (
              <>
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
                  <AlertCircle className="h-8 w-8" />
                </div>
                <h2 className="text-lg font-bold text-[var(--color-01)]">
                  {conversationsError}
                </h2>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={conversationsLoading}
                    onClick={() => {
                      void refreshConversations();
                      if (activeConversationId) {
                        void loadMessages(activeConversationId, {
                          force: true,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-5 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{t('common.retry')}</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-[var(--color-02)]">
                  <MessageCircle className="h-8 w-8" />
                </div>
                <h2 className="text-lg font-bold text-[var(--color-01)]">
                  {t('chat.welcomeTitle')}
                </h2>
                <p className="mt-1.5 max-w-sm text-sm text-[var(--color-05)]">
                  {t('chat.welcomeDesc')}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleBackToList}
                    className="inline-flex items-center gap-1.5 rounded-full border border-foreground/25 bg-[var(--color-11)] px-4 py-2 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] min-[768px]:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t('chat.conversationListBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileShowThread(false);
                      setShowCreateGroupPanel(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t('chat.createNewGroupBtn')}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-foreground/15 px-2.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handleBackToList}
                  aria-label={t('chat.backToListAria')}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] min-[768px]:hidden"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <ChatConversationAvatar
                  conversation={activeConversation}
                  size={isDesktop ? 'md' : 'sm'}
                  showOnlineDot={
                    activeConversation.kind === 'direct' && activePeerIsOnline
                  }
                />

                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold leading-tight text-[var(--color-01)] sm:text-base">
                    {getConversationDisplayTitle(activeConversation, t)}
                  </h2>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-[var(--color-05)]">
                    {activeConversation.kind === 'direct' ? (
                      activeDirectPresenceLabel ? (
                        <>
                          <span
                            data-chat-presence-status={
                              activePeerIsOnline ? 'online' : 'offline'
                            }
                            className={`inline-flex min-w-0 items-center gap-1.5 truncate ${
                              activePeerIsOnline
                                ? 'font-medium text-emerald-600 dark:text-emerald-400'
                                : 'text-[var(--color-05)]'
                            }`}
                          >
                            {activePeerIsOnline && (
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                              />
                            )}
                            <span className="truncate">
                              {activeDirectPresenceLabel}
                            </span>
                          </span>
                          {peerUsername && (
                            <Link
                              to="/$username"
                              params={{ username: peerUsername }}
                              className="hidden shrink-0 items-center gap-1 font-medium text-[var(--color-02)] hover:underline sm:inline-flex"
                            >
                              <span
                                aria-hidden="true"
                                className="text-[var(--color-05)]"
                              >
                                ·
                              </span>
                              <span>@{peerUsername}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </Link>
                          )}
                        </>
                      ) : peerUsername ? (
                        <Link
                          to="/$username"
                          params={{ username: peerUsername }}
                          className="inline-flex min-w-0 max-w-full items-center gap-1 font-medium text-[var(--color-02)] hover:underline"
                        >
                          <span className="truncate">@{peerUsername}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </Link>
                      ) : (
                        <span className="truncate">
                          {getConversationSubtitle(activeConversation, t)}
                        </span>
                      )
                    ) : (
                      <span
                        data-chat-presence-status={
                          activeGroupPresence &&
                          activeGroupPresence.onlineCount >= 1
                            ? 'online'
                            : 'offline'
                        }
                        className="inline-flex min-w-0 items-center gap-1.5 truncate"
                      >
                        {activeGroupPresence &&
                          activeGroupPresence.onlineCount >= 1 && (
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                            />
                          )}
                        <span className="truncate">
                          {activeGroupPresence
                            ? activeGroupPresence.text
                            : getConversationSubtitle(activeConversation, t)}
                        </span>
                      </span>
                    )}

                    <span className="hidden shrink-0 items-center gap-1 rounded-full border border-foreground/20 px-2 py-0.5 text-[10px] font-semibold sm:inline-flex">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isConnected ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      <span
                        className={
                          isConnected
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[var(--color-05)]'
                        }
                      >
                        {isConnected
                          ? t('common.live')
                          : t('common.connecting')}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <div className="bg-[var(--surface-card)]/80 inline-flex items-center rounded-full border border-foreground/20 p-0.5">
                  <button
                    type="button"
                    disabled={isBusyStarting}
                    onClick={() =>
                      void startCall(activeConversation.id, 'audio')
                    }
                    title={t('call.startAudioCall')}
                    aria-label={t('call.startAudioCall')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/10 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Phone className="h-4 w-4" />
                  </button>
                  <span
                    aria-hidden="true"
                    className="h-4 w-px bg-foreground/15"
                  />
                  <button
                    type="button"
                    disabled={isBusyStarting}
                    onClick={() =>
                      void startCall(activeConversation.id, 'video')
                    }
                    title={t('call.startVideoCall')}
                    aria-label={t('call.startVideoCall')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/10 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Video className="h-4 w-4" />
                  </button>
                </div>

                {activeConversation.kind === 'group' && (
                  <button
                    type="button"
                    onClick={handleOpenAddMembers}
                    title={t('chat.addMembersToGroupAria')}
                    aria-label={t('chat.addMembersToGroupAria')}
                    className={`hidden items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors sm:inline-flex ${
                      showAddMembers
                        ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                        : 'border-primary/35 bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{t('chat.addMembers')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowInfoPane((prev) => !prev)}
                  title={
                    showInfoPane
                      ? t('chat.hideInfoTitle')
                      : t('chat.showInfoTitle')
                  }
                  aria-label={t('chat.toggleInfoAria')}
                  className={`hidden h-9 w-9 items-center justify-center rounded-full border transition-colors lg:inline-flex ${
                    showInfoPane
                      ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                      : 'border-foreground/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                  }`}
                >
                  <PanelRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setMobileShowInfo((prev) => !prev)}
                  title={t('chat.infoMembersTitle')}
                  aria-label={t('chat.openInfoAria')}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors lg:hidden ${
                    mobileShowInfo
                      ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                      : 'border-foreground/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                  }`}
                >
                  <PanelRight className="h-4 w-4" />
                </button>
              </div>
            </header>

            <ActiveCallBanner conversationId={activeConversation.id} />

            {/* Messages Scroll Area */}
            <div
              ref={messagesContainerRef}
              onScroll={() => {
                cancelLongPress();
                handleMessagesScroll();
              }}
              data-chat-messages-scroll="messenger"
              className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-5 sm:px-5"
            >
              {isLoadingActiveMessages ? (
                <div className="space-y-4 py-6">
                  <Skeleton className="h-12 w-3/5 rounded-2xl" />
                  <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
                  <Skeleton className="h-16 w-2/3 rounded-2xl" />
                </div>
              ) : activeMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ChatConversationAvatar
                    conversation={activeConversation}
                    size="lg"
                    showOnlineDot={
                      activeConversation.kind === 'direct' && activePeerIsOnline
                    }
                  />
                  <p className="mt-3 text-base font-bold text-[var(--color-01)]">
                    {getConversationDisplayTitle(activeConversation, t)}
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[var(--color-05)]">
                    {t('chat.emptyThreadHint')}
                  </p>
                  {activeConversation.kind === 'group' && (
                    <button
                      type="button"
                      onClick={handleOpenAddMembers}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{t('chat.addMembersToGroupAria')}</span>
                    </button>
                  )}
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isOptimistic = isOptimisticStickerMessageId(msg.id);
                  const isOwn =
                    (Boolean(currentUserId) &&
                      msg.sender?.id === currentUserId) ||
                    isOptimistic;
                  const isReactionSelected =
                    !isOptimistic && activeReactionMsgId === msg.id;
                  const senderName = resolveMessageSenderDisplayName(
                    msg,
                    activeConversation,
                    t('chat.memberFallback'),
                  );
                  const senderOriginal = resolveMessageSenderOriginalIdentity(
                    msg,
                    activeConversation,
                  );
                  const senderTooltip =
                    activeConversation.kind === 'group' &&
                    senderOriginal &&
                    senderOriginal !== senderName
                      ? t('chat.nicknameOriginalTooltip', {
                          nickname: senderName,
                          realName: senderOriginal,
                        })
                      : undefined;
                  const liveSenderMember = activeConversation.members.find(
                    (m) => m.id === msg.sender.id,
                  );
                  const hasText = Boolean(msg.content?.trim());
                  const hasSticker = Boolean(msg.sticker?.url);
                  const hasAttachments =
                    Array.isArray(msg.attachments) &&
                    msg.attachments.length > 0;
                  const hasReactions =
                    Array.isArray(msg.reactions) && msg.reactions.length > 0;

                  return (
                    <div
                      key={msg.clientKey || msg.id}
                      className={`flex flex-col gap-1 ${
                        isOwn ? 'items-end' : 'items-start'
                      } ${hasReactions ? 'mb-1.5' : ''} ${
                        isReactionSelected ? 'relative z-[60]' : ''
                      }`}
                    >
                      {!isOwn && activeConversation.kind === 'group' && (
                        <span
                          title={senderTooltip}
                          className="pl-[46px] text-[11px] font-medium text-[var(--color-05)]"
                        >
                          {senderName}
                        </span>
                      )}

                      <div
                        className={`flex w-full items-start gap-2.5 ${
                          isOwn ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {!isOwn && (
                          <span
                            title={senderTooltip}
                            className="inline-flex shrink-0"
                          >
                            <ChatUserAvatar
                              user={{
                                ...msg.sender,
                                fullName:
                                  liveSenderMember?.fullName ||
                                  msg.sender.fullName,
                                avatarUrl:
                                  liveSenderMember?.avatarUrl ||
                                  msg.sender.avatarUrl,
                                nickname: senderName,
                              }}
                              fallbackName={senderName}
                              size="sm"
                              className="mt-1"
                            />
                          </span>
                        )}

                        <div
                          className={`group/msg relative flex min-w-0 max-w-[85%] flex-col sm:max-w-[75%] ${
                            isOwn ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`flex max-w-full items-center gap-1.5 ${
                              isOwn ? 'flex-row-reverse' : 'flex-row'
                            }`}
                          >
                            <div
                              ref={(el) => registerBubbleRef(msg.id, el)}
                              data-message-id={msg.id}
                              data-message-selected={
                                isReactionSelected ? 'true' : undefined
                              }
                              {...getMessageGestureProps(msg.id, isOptimistic)}
                              className={`flex max-w-full flex-col gap-1 transition-[transform,box-shadow,background-color,border-color] duration-150 [-webkit-touch-callout:none] [touch-action:pan-y] ${
                                isOwn ? 'items-end' : 'items-start'
                              } ${
                                isReactionSelected
                                  ? 'ring-[var(--color-02)]/75 scale-[1.015] rounded-2xl shadow-[0_12px_30px_-6px_hsl(var(--primary)/0.4)] ring-2'
                                  : ''
                              }`}
                            >
                              {hasSticker && msg.sticker && (
                                <ChatStickerMessage
                                  sticker={msg.sticker}
                                  isOptimistic={isOptimistic}
                                />
                              )}

                              {hasText && (
                                <div
                                  className={`max-w-full whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] sm:px-4 ${
                                    isOwn
                                      ? 'rounded-tr-md bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                                      : 'rounded-tl-md bg-muted text-[var(--color-01)]'
                                  }`}
                                >
                                  {msg.content}
                                </div>
                              )}

                              {hasAttachments && msg.attachments && (
                                <ChatMessageAttachments
                                  attachments={msg.attachments}
                                  isOwnMessage={isOwn}
                                />
                              )}

                              {msg.sharedPost && (
                                <SharedPostCard
                                  post={msg.sharedPost}
                                  isOwnMessage={isOwn}
                                />
                              )}
                            </div>

                            {!isOptimistic && !isReactionSelected && (
                              <ChatMessageReactionTriggerButton
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openReactionForMessage(msg.id);
                                }}
                              />
                            )}
                          </div>

                          {hasReactions && (
                            <ChatMessageReactionPills
                              reactions={msg.reactions}
                              isOwnMessage={isOwn}
                              currentUserId={currentUserId}
                              members={activeConversation.members}
                              peerUser={activeConversation.peerUser}
                              onToggleReaction={(emoji) =>
                                void toggleMessageReaction(
                                  activeConversation.id,
                                  msg.id,
                                  emoji,
                                )
                              }
                            />
                          )}

                          <time
                            dateTime={msg.createdAt}
                            title={formatFullTimestamp(
                              msg.createdAt,
                              activeLang,
                            )}
                            className="mt-1 px-1 text-[11px] text-[var(--color-05)]"
                          >
                            {formatRelativeTime(
                              msg.createdAt,
                              activeLang,
                              nowMs,
                            )}
                          </time>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <ChatMessageReactionScrim
              open={Boolean(activeReactionMsg)}
              onDismiss={closeReactionBar}
            />
            <ChatMessageReactionBar
              open={Boolean(activeReactionMsg)}
              anchorEl={getAnchorEl(activeReactionMsgId)}
              isOwnMessage={activeReactionMsgIsOwn}
              reactions={activeReactionMsg?.reactions}
              onSelectEmoji={(emoji) => {
                if (!activeConversation || !activeReactionMsg) return;
                void toggleMessageReaction(
                  activeConversation.id,
                  activeReactionMsg.id,
                  emoji,
                );
              }}
              onDismiss={closeReactionBar}
            />

            <MessengerChatComposer
              ref={composerHandleRef}
              conversationId={activeConversationId}
              sendMessage={sendMessage}
              sendStickerMessage={sendStickerMessage}
              sendAttachmentsMessage={sendAttachmentsMessage}
              onFocus={handleComposerFocus}
              onBeforeSend={pinToBottomOnSend}
              onTrayOpen={pinToBottomOnTrayOpen}
              isKeyboardOverlay={isKeyboardOverlay}
              mobileViewportHeight={mobileViewport?.height ?? null}
              isDesktop={isDesktop}
            />
          </>
        )}
      </section>

      {/* RIGHT PANE: Conversation Info, Group Members, Shared Posts */}
      {showInfoPane && activeConversation && (
        <aside className="hidden h-full w-[300px] shrink-0 flex-col overflow-y-auto border-l border-foreground/15 bg-[var(--color-11)] p-4 lg:flex xl:w-[320px]">
          {renderInfoPaneContent()}
        </aside>
      )}

      {/* MOBILE / TABLET SLIDE-OVER INFO & MEMBERS DRAWER (< lg) */}
      {mobileShowInfo && activeConversation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('chat.infoTitle')}
          onClick={() => setMobileShowInfo(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-[min(90vw,340px)] flex-col overflow-y-auto border-l border-foreground/20 bg-[var(--color-11)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-foreground/15 pb-2.5">
              <span className="text-sm font-bold text-[var(--color-01)]">
                {t('chat.infoTitle')}
              </span>
              <button
                type="button"
                onClick={() => setMobileShowInfo(false)}
                aria-label={t('chat.closeInfo')}
                className="rounded-full p-1 text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderInfoPaneContent()}
          </aside>
        </div>
      )}
      {sharedMediaInThread.length > 0 && (
        <ChatMediaViewerModal
          items={sharedMediaInThread}
          activeIndex={infoLightboxIndex}
          onChangeIndex={setInfoLightboxIndex}
        />
      )}

      {chatNotice && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-primary/30 bg-[var(--color-11)] px-3.5 py-2.5 text-xs text-[var(--color-01)] shadow-xl sm:bottom-6 sm:max-w-[340px]"
        >
          <span className="min-w-0 flex-1 break-words">{chatNotice}</span>
          <button
            type="button"
            onClick={clearChatNotice}
            aria-label={t('chat.dismissNoticeAria')}
            className="shrink-0 rounded-full p-0.5 text-[var(--color-05)] hover:text-[var(--color-01)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </main>
  );
}
