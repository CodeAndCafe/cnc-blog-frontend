'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Maximize2,
  MessageCircle,
  Minus,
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
import ChatMessageAttachments from '@/components/chat/ChatMessageAttachments';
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
import { searchChatUsersRequest } from '@/requests/chat';
import { isApiError } from '@/utils/error';
import { formatFullTimestamp, formatRelativeTime } from '@/utils/realtimeUi';

import type {
  IChatSticker,
  IChatUserDirectory,
  ISendChatMessageResponse,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

type DockFilter = 'all' | 'group' | 'unread';

function normalizeClipboardFile(file: File, index: number): File {
  if (file.name && file.name.trim()) return file;
  const ext = (file.type || 'image/png').split('/')[1] || 'png';
  return new File([file], `pasted-image-${Date.now()}-${index}.${ext}`, {
    type: file.type || 'image/png',
  });
}

interface DockChatComposerHandle {
  addFiles: (files: File[]) => void;
}

interface DockChatComposerProps {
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
  onTrayOpenChange: (open: boolean) => void;
  isKeyboardOverlay: boolean;
  mobileViewportHeight: number | null;
  isMobileDock: boolean;
}

const DockChatComposer = React.memo(
  forwardRef<DockChatComposerHandle, DockChatComposerProps>(
    function DockChatComposer(
      {
        conversationId,
        sendMessage,
        sendStickerMessage,
        sendAttachmentsMessage,
        onFocus,
        onBeforeSend,
        onTrayOpen,
        onTrayOpenChange,
        isKeyboardOverlay,
        mobileViewportHeight,
        isMobileDock,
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
        isMobile: isMobileDock,
        desktopHeight: 264,
        mobileMaxHeight: 340,
        active: Boolean(conversationId),
      });
      const objectUrlsRef = useRef<Set<string>>(new Set());
      const localIdSeqRef = useRef<number>(0);

      useEffect(() => {
        setIsEmojiTrayOpen(false);
        setIsTraySearchFocused(false);
        selectionRangeRef.current = null;
        onTrayOpenChange(false);
      }, [conversationId, onTrayOpenChange]);

      useEffect(() => {
        onTrayOpenChange(isEmojiTrayOpen);
      }, [isEmojiTrayOpen, onTrayOpenChange]);

      useEffect(() => {
        return () => {
          onTrayOpenChange(false);
        };
      }, [onTrayOpenChange]);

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
          el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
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
              localId: `dock-pending-${Date.now()}-${localIdSeqRef.current}`,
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
            compact
            onRemove={handleRemovePendingFile}
            onRetry={() => void handleSendMessage()}
          />

          {sendError && (
            <div className="shrink-0 px-3 pb-1 pt-1 text-[11px] text-rose-500">
              {sendError}
            </div>
          )}

          {/* Composer */}
          <div
            className={`flex shrink-0 items-end gap-1.5 border-t border-foreground/15 bg-[var(--color-11)] px-2.5 pt-2 ${
              isKeyboardOverlay || isEmojiTrayOpen
                ? 'pb-2'
                : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'
            }`}
          >
            <button
              type="button"
              disabled={!conversationId || isSending}
              onClick={() => fileInputRef.current?.click()}
              title={t('chat.attachFileTitle')}
              aria-label={t('chat.attachFileAria')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={!conversationId || isSending}
              onClick={handleToggleEmojiTray}
              aria-expanded={isEmojiTrayOpen}
              aria-pressed={isEmojiTrayOpen}
              title={t('chat.emojiPickerTitle')}
              aria-label={t('chat.emojiPickerAria')}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isEmojiTrayOpen
                  ? 'bg-primary/15 text-[var(--color-02)]'
                  : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-02)]'
              }`}
            >
              <Smile className="h-4 w-4" />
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
              placeholder={t('chat.dockMessagePlaceholder')}
              className="max-h-24 min-h-[36px] flex-1 resize-none overflow-y-auto rounded-2xl border border-border bg-muted/60 px-3 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] sm:min-h-[34px] sm:text-xs"
            />

            <button
              type="button"
              disabled={!canSend}
              onClick={() => void handleSendMessage()}
              aria-label={t('chat.sendMessageAria')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8"
            >
              {isSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <SendHorizontal className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <ChatInlineEmojiStickerTray
            open={isEmojiTrayOpen && Boolean(conversationId)}
            height={effectiveTrayHeight}
            compact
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

const BlogChatRightDock = React.memo(function BlogChatRightDock() {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const pathname = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const { startCall } = useCallActions();
  const { isBusyStarting } = useCallDirectory();

  const {
    mounted,
    isAuthenticated,
    currentUserId,
    conversations,
    conversationsLoading,
    conversationsError,
    totalUnread,
    isConnected,
    presenceByUserId,
    messagesByConversation,
    loadingMessagesByConversation,
    activeConversationId,
    activeConversation,
    dockOpen,
    dockView,
    chatNotice,
    clearChatNotice,
    setActiveConversationId,
    setDockView,
    refreshConversations,
    loadMessages,
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    markRead,
    openDirectChat,
    createGroup,
    openDock,
    closeDock,
  } = useChat();

  const [filter, setFilter] = useState<DockFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<
    IChatUserDirectory[]
  >([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [directStartError, setDirectStartError] = useState('');

  // Inline "+ Tạo nhóm" form
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupUserQuery, setGroupUserQuery] = useState('');
  const [groupCandidateUsers, setGroupCandidateUsers] = useState<
    IChatUserDirectory[]
  >([]);
  const [groupSelectedIds, setGroupSelectedIds] = useState<string[]>([]);
  const [loadingGroupUsers, setLoadingGroupUsers] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupError, setGroupError] = useState('');

  // Group info (avatar + member nicknames + "+ Thêm thành viên") panel inside active group thread
  const [showGroupMembers, setShowGroupMembers] = useState(false);
  const [showDockAddMembers, setShowDockAddMembers] = useState(false);
  const [memberFeedback, setMemberFeedback] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const {
    activeReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
  } = useMessageReactionLongPress(`${activeConversationId ?? ''}:${dockView}`);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isMobileDock, setIsMobileDock] = useState(false);
  const [isDockEmojiTrayOpen, setIsDockEmojiTrayOpen] = useState(false);

  const dockSectionRef = useRef<HTMLElement | null>(null);
  const dockComposerRef = useRef<DockChatComposerHandle | null>(null);
  const dragDepthRef = useRef<number>(0);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMessengerRoute =
    pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/'));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const syncMobileDock = () => {
      startTransition(() => {
        setIsMobileDock(mq.matches);
      });
    };
    syncMobileDock();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncMobileDock);
      return () => mq.removeEventListener('change', syncMobileDock);
    }
    mq.addListener(syncMobileDock);
    return () => mq.removeListener(syncMobileDock);
  }, []);

  const mobileViewport = useMobileVisualViewport(
    dockOpen && isAuthenticated && !isMessengerRoute && isMobileDock,
  );
  const isKeyboardOverlay = Boolean(mobileViewport?.isKeyboardOverlay);

  // Only run 60s relative-time clock while the dock is open and tab is visible
  useEffect(() => {
    if (!dockOpen || isMessengerRoute) return;
    setNowMs(Date.now());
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
  }, [dockOpen, isMessengerRoute]);

  // Search directory users when searchQuery is non-empty in list view
  useEffect(() => {
    if (!dockOpen || dockView !== 'list' || !isAuthenticated) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setUserSearchResults([]);
      setSearchingUsers(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const res = await searchChatUsersRequest(trimmed, 15);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setUserSearchResults(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setUserSearchResults([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dockOpen, dockView, isAuthenticated, searchQuery, currentUserId]);

  // Search users for "+ Tạo nhóm" inline form
  useEffect(() => {
    if (!dockOpen || !showCreateGroup || !isAuthenticated) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingGroupUsers(true);
      try {
        const res = await searchChatUsersRequest(groupUserQuery.trim(), 50);
        if (!cancelled) {
          const users = Array.isArray(res?.users) ? res.users : [];
          setGroupCandidateUsers(users.filter((u) => u.id !== currentUserId));
        }
      } catch {
        if (!cancelled) setGroupCandidateUsers([]);
      } finally {
        if (!cancelled) setLoadingGroupUsers(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    dockOpen,
    showCreateGroup,
    isAuthenticated,
    groupUserQuery,
    currentUserId,
  ]);

  const activeMessages = useMemo(() => {
    if (!activeConversationId) return [];
    return messagesByConversation[activeConversationId] || [];
  }, [messagesByConversation, activeConversationId]);

  const isLoadingActiveMessages = Boolean(
    activeConversationId &&
      loadingMessagesByConversation[activeConversationId] &&
      activeMessages.length === 0,
  );

  // Reset group members panel & feedback when switching thread or leaving thread view
  useEffect(() => {
    setShowGroupMembers(false);
    setShowDockAddMembers(false);
    setMemberFeedback('');
    setIsDraggingFiles(false);
    dragDepthRef.current = 0;
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, [activeConversationId, dockView]);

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

  // Load messages when entering thread view
  useEffect(() => {
    if (dockOpen && dockView === 'thread' && activeConversationId) {
      void loadMessages(activeConversationId);
    }
  }, [dockOpen, dockView, activeConversationId, loadMessages]);

  // Auto-mark-read when thread is actively visible
  useEffect(() => {
    if (
      dockOpen &&
      dockView === 'thread' &&
      activeConversationId &&
      activeConversation &&
      activeConversation.unreadCount > 0
    ) {
      void markRead(activeConversationId);
    }
  }, [
    dockOpen,
    dockView,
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
    isVisible: dockOpen && dockView === 'thread' && Boolean(activeConversation),
    messageCount: activeMessages.length,
    lastMessageId:
      lastActiveMessage?.clientKey || lastActiveMessage?.id || null,
    isLastMessageOwn,
  });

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

  const handleOpenConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setDockView('thread');
    setDirectStartError('');
    void loadMessages(conversationId);
    void markRead(conversationId);
  };

  const handleStartDirectFromSearch = async (userId: string) => {
    setDirectStartError('');
    try {
      const conv = await openDirectChat(userId, { openInDock: true });
      if (conv?.id) {
        setSearchQuery('');
        setUserSearchResults([]);
      }
    } catch (error: unknown) {
      setDirectStartError(
        isApiError(error) && error.message.trim()
          ? error.message
          : t('chat.loadConvError'),
      );
    }
  };

  const toggleGroupUser = (userId: string) => {
    setGroupSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim() || groupSelectedIds.length === 0 || creatingGroup) {
      return;
    }

    setCreatingGroup(true);
    setGroupError('');
    try {
      const created = await createGroup(groupTitle.trim(), groupSelectedIds, {
        openInDock: true,
        select: true,
      });
      if (created?.id) {
        setGroupTitle('');
        setGroupUserQuery('');
        setGroupSelectedIds([]);
        setShowCreateGroup(false);
      }
    } catch (error: unknown) {
      setGroupError(
        isApiError(error) ? error.message : t('chat.createGroupError'),
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleDockDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDockDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDockDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDockDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!activeConversation) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) {
      dockComposerRef.current?.addFiles(files);
    }
  };

  const handleExpandMessenger = () => {
    const activeId =
      dockView === 'thread' && activeConversation?.id
        ? activeConversation.id
        : undefined;
    closeDock();
    void navigate({
      to: '/messenger',
      search: activeId ? { c: activeId } : {},
    });
  };

  if (!mounted || isMessengerRoute) {
    return null;
  }

  const unreadBadge = formatUnreadBadge(totalUnread);
  const recentPreviewConversations = conversations.slice(0, 2);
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

  return (
    <div className="cv-no-print print:hidden">
      {/* Brief non-intrusive notice toast */}
      {chatNotice && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-primary/30 bg-[var(--color-11)] px-3.5 py-2.5 text-xs text-[var(--color-01)] shadow-xl sm:bottom-24 sm:max-w-[320px]"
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

      {/* COLLAPSED TRIGGER: compact 48x48 FAB on mobile, right-edge pill on >= sm */}
      {!dockOpen && (
        <button
          type="button"
          onClick={() => openDock()}
          aria-label={
            totalUnread > 0
              ? t('chat.openChatBoxUnreadAria', { count: totalUnread })
              : t('chat.openChatBoxAria')
          }
          className="group fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-foreground/25 bg-[var(--color-11)] p-0 text-[var(--color-01)] shadow-xl transition-colors hover:border-primary/60 sm:bottom-10 sm:right-0 sm:h-auto sm:w-auto sm:gap-2 sm:rounded-l-2xl sm:rounded-r-none sm:border-r-0 sm:py-2.5 sm:pl-3 sm:pr-3.5"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm sm:h-8 sm:w-8">
            <MessageCircle className="h-4 w-4" />
            {isAuthenticated && isConnected && (
              <span
                title={t('chat.liveConnectedTitle')}
                className="absolute -bottom-0.5 -right-0.5 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--color-11)]"
              />
            )}
          </span>

          <div className="hidden flex-col items-start leading-tight sm:flex">
            <span className="text-xs font-bold text-[var(--color-01)]">
              {t('chat.chatLabel')}
            </span>
            <span className="text-[10px] text-[var(--color-05)]">
              {isAuthenticated
                ? totalUnread > 0
                  ? t('chat.newMessagesBadge', { badge: unreadBadge })
                  : t('chat.title')
                : t('header.login')}
            </span>
          </div>

          {isAuthenticated && recentPreviewConversations.length > 0 && (
            <div className="hidden items-center -space-x-2 pl-0.5 sm:flex">
              {recentPreviewConversations.map((conv) => (
                <div
                  key={conv.id}
                  className="rounded-full ring-2 ring-[var(--color-11)]"
                >
                  <ChatConversationAvatar conversation={conv} size="xs" />
                </div>
              ))}
            </div>
          )}

          {isAuthenticated && totalUnread > 0 && (
            <span className="absolute -right-1 -top-1 inline-flex min-h-[19px] min-w-[19px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold leading-none text-white shadow-sm sm:static">
              {unreadBadge}
            </span>
          )}
        </button>
      )}

      {/* EXPANDED FLOATING CHAT BOX (bottom sheet on mobile, right dock on >= sm) */}
      {dockOpen && isAuthenticated && (
        <section
          ref={dockSectionRef}
          aria-label={t('chat.chatBoxAria')}
          style={
            mobileViewport?.isKeyboardOverlay
              ? {
                  top: `${mobileViewport.offsetTop + 8}px`,
                  bottom: 'auto',
                  height: `${Math.max(240, Math.min(520, mobileViewport.height - 16))}px`,
                  maxHeight: `${Math.max(240, mobileViewport.height - 16)}px`,
                  zIndex: 45,
                }
              : undefined
          }
          className={`fixed inset-x-2 bottom-2 z-30 flex ${
            isDockEmojiTrayOpen && isMobileDock
              ? 'h-[min(86dvh,580px)]'
              : 'h-[min(78dvh,520px)]'
          } max-h-[calc(100vh-5.5rem)] w-auto flex-col overflow-hidden rounded-2xl border border-foreground/25 bg-[var(--color-11)] text-[var(--color-01)] shadow-2xl supports-[height:100dvh]:max-h-[calc(100dvh-5.5rem)] sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[520px] sm:w-[368px] sm:max-w-[calc(100vw-2rem)]`}
        >
          {/* Dock Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-foreground/15 bg-[var(--color-11)] px-3 py-2.5 sm:px-3.5">
            {dockView === 'thread' ? (
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDockView('list')}
                  aria-label={t('chat.backToListAria')}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                {activeConversation ? (
                  activeConversation.kind === 'group' ? (
                    <button
                      type="button"
                      onClick={() => setShowGroupMembers((prev) => !prev)}
                      title={t('chat.groupInfoAndMembersTitle')}
                      aria-expanded={showGroupMembers}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left transition-opacity hover:opacity-90"
                    >
                      <ChatConversationAvatar
                        conversation={activeConversation}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold leading-tight text-[var(--color-01)]">
                          {getConversationDisplayTitle(activeConversation, t)}
                        </p>
                        <p
                          data-chat-presence-status={
                            activeGroupPresence &&
                            activeGroupPresence.onlineCount >= 1
                              ? 'online'
                              : 'offline'
                          }
                          className="flex items-center gap-1 truncate text-[11px] text-[var(--color-05)]"
                        >
                          {activeGroupPresence &&
                            activeGroupPresence.onlineCount >= 1 && (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                              />
                            )}
                          <span className="truncate">
                            {activeGroupPresence
                              ? activeGroupPresence.text
                              : getConversationSubtitle(activeConversation, t)}
                          </span>
                        </p>
                      </div>
                    </button>
                  ) : (
                    <>
                      <ChatConversationAvatar
                        conversation={activeConversation}
                        size="sm"
                        showOnlineDot={activePeerIsOnline}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold leading-tight text-[var(--color-01)]">
                          {getConversationDisplayTitle(activeConversation, t)}
                        </p>
                        <p
                          data-chat-presence-status={
                            activePeerIsOnline ? 'online' : 'offline'
                          }
                          className={`flex items-center gap-1 truncate text-[11px] ${
                            activePeerIsOnline
                              ? 'font-medium text-emerald-600 dark:text-emerald-400'
                              : 'text-[var(--color-05)]'
                          }`}
                        >
                          {activePeerIsOnline && (
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                            />
                          )}
                          <span className="truncate">
                            {activeDirectPresenceLabel ||
                              getConversationSubtitle(activeConversation, t)}
                          </span>
                        </p>
                      </div>
                    </>
                  )
                ) : (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold leading-tight text-[var(--color-01)]">
                      {isLoadingActiveMessages || conversationsLoading
                        ? t('common.loading')
                        : t('chat.conversationFallback')}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <span className="truncate text-sm font-bold text-[var(--color-01)]">
                  {t('chat.chatLabel')}
                </span>
                {isConnected && (
                  <span
                    title={t('chat.liveConnectedTitle')}
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                  />
                )}
                {totalUnread > 0 && (
                  <span className="shrink-0 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {unreadBadge}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-1">
              {dockView === 'thread' && activeConversation && (
                <>
                  <button
                    type="button"
                    disabled={isBusyStarting}
                    onClick={() =>
                      void startCall(activeConversation.id, 'audio')
                    }
                    title={t('call.startAudioCall')}
                    aria-label={t('call.startAudioCall')}
                    className="inline-flex items-center justify-center rounded-full p-1.5 text-[var(--color-02)] transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Phone className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isBusyStarting}
                    onClick={() =>
                      void startCall(activeConversation.id, 'video')
                    }
                    title={t('call.startVideoCall')}
                    aria-label={t('call.startVideoCall')}
                    className="inline-flex items-center justify-center rounded-full p-1.5 text-[var(--color-02)] transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Video className="h-4 w-4" />
                  </button>
                </>
              )}
              {dockView === 'thread' &&
                activeConversation?.kind === 'group' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowGroupMembers((prev) => {
                        const next = !prev;
                        if (!next) setShowDockAddMembers(false);
                        return next;
                      });
                    }}
                    title={t('chat.groupInfoAndMembersTitle')}
                    aria-label={t('chat.groupInfoAndMembersTitle')}
                    aria-expanded={showGroupMembers}
                    className={`inline-flex items-center justify-center rounded-full p-1.5 transition-colors ${
                      showGroupMembers
                        ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                        : 'text-[var(--color-02)] hover:bg-primary/10'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                  </button>
                )}
              <button
                type="button"
                onClick={handleExpandMessenger}
                title={t('chat.expandMessengerAria')}
                aria-label={t('chat.expandMessengerAria')}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--color-02)] transition-colors hover:bg-primary/10"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('chat.title')}</span>
              </button>
              <button
                type="button"
                onClick={closeDock}
                title={t('chat.collapseChatAria')}
                aria-label={t('chat.collapseChatAria')}
                className="rounded-full p-1.5 text-[var(--color-05)] transition-colors hover:bg-foreground/15 hover:text-[var(--color-01)]"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* LIST VIEW */}
          {dockView === 'list' && (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Search + Filters */}
              <div className="space-y-2 border-b border-foreground/15 px-3 py-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-05)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('chat.searchDirectPlaceholder')}
                    className="w-full rounded-full border border-foreground/20 bg-foreground/[0.05] py-1.5 pl-8 pr-3 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] focus:bg-[var(--color-11)] sm:text-xs"
                  />
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {(
                      [
                        { id: 'all', label: t('chat.all') },
                        { id: 'group', label: t('chat.groups') },
                        { id: 'unread', label: t('chat.unread') },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          filter === tab.id
                            ? 'bg-primary/15 text-[var(--color-02)]'
                            : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCreateGroup((prev) => !prev)}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      showCreateGroup
                        ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                        : 'border border-primary/30 text-[var(--color-02)] hover:bg-primary/10'
                    }`}
                  >
                    <Plus className="h-3 w-3" />
                    <span>{t('chat.createGroup')}</span>
                  </button>
                </div>
              </div>

              {/* Inline "+ Tạo nhóm" form */}
              {showCreateGroup && (
                <form
                  onSubmit={handleCreateGroupSubmit}
                  className="max-h-[55%] shrink-0 space-y-2 overflow-y-auto border-b border-foreground/15 bg-primary/[0.04] px-3 py-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--color-01)]">
                      {t('chat.createNewGroupBtn')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCreateGroup(false)}
                      className="text-[var(--color-05)] hover:text-[var(--color-01)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={groupTitle}
                    onChange={(e) => setGroupTitle(e.target.value)}
                    placeholder={t('chat.groupNamePlaceholder')}
                    maxLength={80}
                    className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] px-2.5 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
                  />

                  <input
                    type="text"
                    value={groupUserQuery}
                    onChange={(e) => setGroupUserQuery(e.target.value)}
                    placeholder={t('chat.searchUsersPlaceholder')}
                    className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] px-2.5 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] sm:text-xs"
                  />

                  <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
                    {loadingGroupUsers ? (
                      <div className="flex items-center justify-center py-3 text-[11px] text-[var(--color-05)]">
                        <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                        <span>{t('common.loading')}</span>
                      </div>
                    ) : groupCandidateUsers.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-[var(--color-05)]">
                        {t('chat.noMembersFound')}
                      </p>
                    ) : (
                      groupCandidateUsers.map((user) => {
                        const checked = groupSelectedIds.includes(user.id);
                        return (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() => toggleGroupUser(user.id)}
                            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs ${
                              checked
                                ? 'bg-primary/15'
                                : 'hover:bg-foreground/10'
                            }`}
                          >
                            <ChatUserAvatar
                              user={user}
                              size="xs"
                              showOnlineDot={Boolean(
                                resolveUserPresence(user, presenceByUserId)
                                  ?.isOnline,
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

                  {groupError && (
                    <p className="text-[11px] text-rose-500">{groupError}</p>
                  )}

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[11px] text-[var(--color-05)]">
                      {t('chat.selectedPeople', {
                        count: groupSelectedIds.length,
                      })}
                    </span>
                    <button
                      type="submit"
                      disabled={
                        creatingGroup ||
                        !groupTitle.trim() ||
                        groupSelectedIds.length === 0
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-02)] px-3 py-1 text-xs font-semibold text-[hsl(var(--primary-foreground))] disabled:opacity-50"
                    >
                      {creatingGroup && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      <span>{t('chat.createGroup')}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Scrollable results & conversations */}
              <div className="flex-1 overflow-y-auto p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {directStartError && (
                  <div
                    role="alert"
                    className="mb-2 flex items-start justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-600 dark:text-rose-300"
                  >
                    <span className="min-w-0 flex-1 break-words">
                      {directStartError}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDirectStartError('')}
                      aria-label={t('chat.dismissNoticeAria')}
                      className="shrink-0 rounded-full p-0.5 hover:bg-rose-500/15"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {conversationsError && conversations.length > 0 && (
                  <div
                    role="alert"
                    className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-600 dark:text-rose-300"
                  >
                    <span className="min-w-0 flex-1 break-words">
                      {conversationsError}
                    </span>
                    <button
                      type="button"
                      disabled={conversationsLoading}
                      onClick={() => void refreshConversations()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t('common.retry')}</span>
                    </button>
                  </div>
                )}

                {/* User directory matches for starting new 1-on-1 DMs */}
                {searchQuery.trim().length > 0 && (
                  <div className="mb-2 border-b border-foreground/15 pb-2">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                      {t('chat.peopleDmHeading')}
                    </p>
                    {searchingUsers ? (
                      <div className="flex items-center justify-center py-3 text-xs text-[var(--color-05)]">
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        <span>{t('chat.searching')}</span>
                      </div>
                    ) : userSearchResults.length === 0 ? (
                      <p className="px-2 py-1.5 text-xs text-[var(--color-05)]">
                        {t('chat.noUsersFound')}
                      </p>
                    ) : (
                      <div className="space-y-0.5">
                        {userSearchResults.map((user) => {
                          const isUserOnline = Boolean(
                            resolveUserPresence(user, presenceByUserId)
                              ?.isOnline,
                          );
                          return (
                            <button
                              key={user.id}
                              type="button"
                              onClick={() =>
                                handleStartDirectFromSearch(user.id)
                              }
                              className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-foreground/10"
                            >
                              <ChatUserAvatar
                                user={user}
                                size="sm"
                                showOnlineDot={isUserOnline}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-[var(--color-01)]">
                                  {user.fullName || user.username}
                                </p>
                                <p className="truncate text-[11px] text-[var(--color-05)]">
                                  <span>@{user.username}</span>
                                  {isUserOnline && (
                                    <span className="ml-1 font-medium text-emerald-600 dark:text-emerald-400">
                                      · {t('chat.presenceOnline')}
                                    </span>
                                  )}
                                </p>
                              </div>
                              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-02)]">
                                {t('chat.dmShortBtn')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {conversationsLoading && conversations.length === 0 ? (
                  <div className="space-y-2.5 p-2">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div key={idx} className="flex items-center gap-2.5">
                        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-3/5" />
                          <Skeleton className="h-3 w-4/5" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : conversationsError && conversations.length === 0 ? (
                  <div role="alert" className="px-4 py-8 text-center">
                    <AlertCircle className="mx-auto mb-2 h-8 w-8 text-rose-500/80" />
                    <p className="text-xs font-semibold text-[var(--color-01)]">
                      {conversationsError}
                    </p>
                    <button
                      type="button"
                      disabled={conversationsLoading}
                      onClick={() => void refreshConversations()}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t('common.retry')}</span>
                    </button>
                  </div>
                ) : filteredConversations.length === 0 ? (
                  <div className="px-4 py-10 text-center">
                    <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                    <p className="text-xs font-semibold text-[var(--color-01)]">
                      {filter === 'unread'
                        ? t('chat.emptyUnread')
                        : filter === 'group'
                          ? t('chat.emptyGroups')
                          : t('chat.emptyConversations')}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--color-05)]">
                      {t('chat.emptyDockHint')}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {filteredConversations.map((conv) => {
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
                          onClick={() => handleOpenConversation(conv.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-foreground/[0.08] ${
                            hasUnread ? 'bg-primary/[0.06]' : ''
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
                                className={`truncate text-[13px] ${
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
                                  className={`shrink-0 text-[10px] ${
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
                                <span className="inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] px-1 text-[10px] font-bold leading-none text-[hsl(var(--primary-foreground))]">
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
            </div>
          )}

          {/* ACTIVE THREAD VIEW */}
          {dockView === 'thread' && (
            <div
              onDragEnter={handleDockDragEnter}
              onDragOver={handleDockDragOver}
              onDragLeave={handleDockDragLeave}
              onDrop={handleDockDrop}
              className="relative flex min-h-0 flex-1 flex-col"
            >
              {isDraggingFiles && activeConversation && (
                <div className="bg-[var(--color-11)]/95 pointer-events-none absolute inset-2 z-40 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-02)] px-4 text-center shadow-lg">
                  <div className="mb-1.5 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-[var(--color-02)]">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-bold text-[var(--color-01)]">
                    {t('chat.dropFilesTitle')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--color-05)]">
                    {t('chat.dropFilesHint')}
                  </p>
                </div>
              )}
              {activeConversation && (
                <ActiveCallBanner
                  conversationId={activeConversation.id}
                  compact
                />
              )}
              {memberFeedback && (
                <div
                  role="status"
                  className="flex items-center justify-between gap-2 border-b border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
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

              {/* Inline Group Info (Avatar + Member Nicknames + "+ Thêm thành viên") Panel */}
              {activeConversation?.kind === 'group' && showGroupMembers && (
                <div className="max-h-[70%] shrink-0 space-y-2.5 overflow-y-auto border-b border-foreground/15 bg-[var(--color-11)] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-01)]">
                      <Users className="h-3.5 w-3.5 text-[var(--color-02)]" />
                      <span>{t('chat.groupInfoHeading')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowGroupMembers(false);
                        setShowDockAddMembers(false);
                      }}
                      aria-label={t('chat.closeMembersAria')}
                      className="rounded-full p-1 text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <GroupAvatarControl
                    conversation={activeConversation}
                    size="md"
                    compact
                    onFeedback={showTempMemberFeedback}
                  />

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
                        {t('chat.groupMembersHeading', {
                          count:
                            activeConversation.memberCount ||
                            activeConversation.members?.length ||
                            0,
                        })}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowDockAddMembers((prev) => !prev)}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          showDockAddMembers
                            ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                            : 'bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
                        }`}
                      >
                        <UserPlus className="h-2.5 w-2.5" />
                        <span>{t('chat.addMembers')}</span>
                      </button>
                    </div>

                    {showDockAddMembers && (
                      <GroupAddMembersPicker
                        conversation={activeConversation}
                        currentUserId={currentUserId}
                        compact
                        autoFocus
                        onAdded={(_updated, addedCount) => {
                          setShowDockAddMembers(false);
                          showTempMemberFeedback(
                            t('chat.addedMembersFeedback', {
                              count: addedCount,
                            }),
                          );
                        }}
                        onCancel={() => setShowDockAddMembers(false)}
                      />
                    )}

                    <GroupMemberList
                      conversation={activeConversation}
                      compact
                      onFeedback={showTempMemberFeedback}
                    />
                  </div>
                </div>
              )}

              {/* Message Feed */}
              <div
                ref={messagesContainerRef}
                onScroll={() => {
                  cancelLongPress();
                  handleMessagesScroll();
                }}
                data-chat-messages-scroll="dock"
                className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-3 py-4"
              >
                {isLoadingActiveMessages ||
                (!activeConversation && conversationsLoading) ? (
                  <div className="space-y-3 py-4">
                    <Skeleton className="h-10 w-3/4 rounded-2xl" />
                    <Skeleton className="ml-auto h-10 w-2/3 rounded-2xl" />
                    <Skeleton className="h-12 w-4/5 rounded-2xl" />
                  </div>
                ) : !activeConversation ? (
                  <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                    {conversationsError ? (
                      <>
                        <AlertCircle className="mb-2 h-8 w-8 text-rose-500/80" />
                        <p className="text-sm font-semibold text-[var(--color-01)]">
                          {conversationsError}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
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
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{t('common.retry')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDockView('list')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            <span>{t('chat.backToList')}</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <MessageCircle className="mb-2 h-8 w-8 text-muted-foreground/50" />
                        <p className="text-sm font-semibold text-[var(--color-01)]">
                          {t('chat.conversationNotFound')}
                        </p>
                        <p className="mt-1 text-xs text-[var(--color-05)]">
                          {t('chat.conversationNotFoundHint')}
                        </p>
                        <button
                          type="button"
                          onClick={() => setDockView('list')}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>{t('chat.backToList')}</span>
                        </button>
                      </>
                    )}
                  </div>
                ) : activeMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                    <ChatConversationAvatar
                      conversation={activeConversation}
                      size="lg"
                      showOnlineDot={
                        activeConversation.kind === 'direct' &&
                        activePeerIsOnline
                      }
                    />
                    <p className="mt-2.5 text-sm font-semibold text-[var(--color-01)]">
                      {getConversationDisplayTitle(activeConversation, t)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-05)]">
                      {t('chat.sendFirstMessage')}
                    </p>
                    {activeConversation.kind === 'group' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowGroupMembers(true);
                          setShowDockAddMembers(true);
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>{t('chat.addMembers')}</span>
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
                            className="pl-9 text-[10px] font-medium text-[var(--color-05)]"
                          >
                            {senderName}
                          </span>
                        )}

                        <div
                          className={`flex w-full items-start gap-2 ${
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
                                size="xs"
                                className="mt-1.5"
                              />
                            </span>
                          )}
                          <div
                            className={`group/msg relative flex min-w-0 max-w-[85%] flex-col sm:max-w-[80%] ${
                              isOwn ? 'items-end' : 'items-start'
                            }`}
                          >
                            <div
                              className={`flex max-w-full items-center gap-1 ${
                                isOwn ? 'flex-row-reverse' : 'flex-row'
                              }`}
                            >
                              <div
                                ref={(el) => registerBubbleRef(msg.id, el)}
                                data-message-id={msg.id}
                                data-message-selected={
                                  isReactionSelected ? 'true' : undefined
                                }
                                {...getMessageGestureProps(
                                  msg.id,
                                  isOptimistic,
                                )}
                                className={`flex max-w-full flex-col gap-1 transition-[transform,box-shadow,background-color,border-color] duration-150 [-webkit-touch-callout:none] [touch-action:pan-y] ${
                                  isOwn ? 'items-end' : 'items-start'
                                } ${
                                  isReactionSelected
                                    ? 'ring-[var(--color-02)]/75 scale-[1.015] rounded-2xl shadow-[0_12px_28px_-6px_hsl(var(--primary)/0.4)] ring-2'
                                    : ''
                                }`}
                              >
                                {hasSticker && msg.sticker && (
                                  <ChatStickerMessage
                                    sticker={msg.sticker}
                                    compact
                                    isOptimistic={isOptimistic}
                                  />
                                )}

                                {hasText && (
                                  <div
                                    className={`max-w-full whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[13px] leading-relaxed [overflow-wrap:anywhere] ${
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
                                    compact
                                  />
                                )}

                                {msg.sharedPost && (
                                  <SharedPostCard
                                    post={msg.sharedPost}
                                    isOwnMessage={isOwn}
                                    compact
                                  />
                                )}
                              </div>

                              {!isOptimistic && !isReactionSelected && (
                                <ChatMessageReactionTriggerButton
                                  compact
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
                                compact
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
                              className="mt-1 px-1 text-[10px] text-[var(--color-05)]"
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

              <DockChatComposer
                ref={dockComposerRef}
                conversationId={activeConversationId}
                sendMessage={sendMessage}
                sendStickerMessage={sendStickerMessage}
                sendAttachmentsMessage={sendAttachmentsMessage}
                onFocus={handleComposerFocus}
                onBeforeSend={pinToBottomOnSend}
                onTrayOpen={pinToBottomOnTrayOpen}
                onTrayOpenChange={setIsDockEmojiTrayOpen}
                isKeyboardOverlay={isKeyboardOverlay}
                mobileViewportHeight={mobileViewport?.height ?? null}
                isMobileDock={isMobileDock}
              />
            </div>
          )}

          <ChatMessageReactionScrim
            open={dockView === 'thread' && Boolean(activeReactionMsg)}
            contained
            onDismiss={closeReactionBar}
          />
          <ChatMessageReactionBar
            open={dockView === 'thread' && Boolean(activeReactionMsg)}
            anchorEl={getAnchorEl(activeReactionMsgId)}
            boundaryEl={dockSectionRef.current}
            isOwnMessage={activeReactionMsgIsOwn}
            compact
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
        </section>
      )}
    </div>
  );
});

export default BlogChatRightDock;
