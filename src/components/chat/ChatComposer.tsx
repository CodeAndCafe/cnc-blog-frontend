'use client';

import {
  ChevronRight,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  SendHorizontal,
  Smile,
} from 'lucide-react';
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  extractStickerRateLimit,
  STICKER_COOLDOWN_MS,
  useStickerCooldown,
} from '@/lib/chat-stickers';
import { useChatKeyboardHeight } from '@/hooks/useChatKeyboardScroll';

import ChatAttachmentComposerStrip, {
  type IPendingChatAttachment,
  isPreviewableImageFile,
  isPreviewableVideoFile,
  validateIncomingChatFiles,
} from '@/components/chat/ChatAttachmentComposerStrip';
import {
  type IComposerSelectionRange,
  applyTextareaCaret,
  insertTextAtSelection,
  resolveActiveSelectionRange,
  resolveComposerInputMode,
  shouldExpandLeftActionsOnBlur,
} from '@/components/chat/chatComposerHelpers';
import ChatInlineEmojiStickerTray from '@/components/chat/ChatInlineEmojiStickerTray';
import { ChatComposerQuotePreview } from '@/components/chat/ChatMessageQuote';

import { isApiError } from '@/utils/error';

import type {
  IChatConversation,
  IChatReplyPreview,
  IChatSticker,
  ISendChatMessageResponse,
  ISendChatReplyOptions,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function normalizeClipboardFile(file: File, index: number): File {
  if (file.name && file.name.trim()) return file;
  const ext = (file.type || 'image/png').split('/')[1] || 'png';
  return new File([file], `pasted-image-${Date.now()}-${index}.${ext}`, {
    type: file.type || 'image/png',
  });
}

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

const ChatComposer = React.memo(
  forwardRef<ChatComposerHandle, ChatComposerProps>(function ChatComposer(
    {
      conversationId,
      conversation,
      compact = false,
      sendMessage,
      sendStickerMessage,
      sendAttachmentsMessage,
      onFocus,
      onBeforeSend,
      onTrayOpen,
      onTrayOpenChange,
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
    const [replyToByConversation, setReplyToByConversation] = useState<
      Record<string, IChatReplyPreview | null>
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
    const [isLeftActionsExpanded, setIsLeftActionsExpanded] = useState(true);
    const [isCoarsePointer, setIsCoarsePointer] = useState(false);

    const composerRef = useRef<HTMLTextAreaElement | null>(null);
    const mediaInputRef = useRef<HTMLInputElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const selectionRangeRef = useRef<IComposerSelectionRange | null>(null);
    const isEmojiTrayOpenRef = useRef(false);
    const pendingCaretRef = useRef<{
      conversationId: string;
      start: number;
      end: number;
      focus: boolean;
      scrollToEnd: boolean;
      inputMode?: 'none' | null;
    } | null>(null);
    const caretRafIdRef = useRef<number | null>(null);
    const pendingTrayDismissOnTapRef = useRef(false);
    const preserveCaretAfterTrayDismissRef = useRef(false);
    const dismissCaretRangeRef = useRef<IComposerSelectionRange | null>(null);
    const draftsRef = useRef<Record<string, string>>({});
    draftsRef.current = draftsByConversation;
    const replyToRef = useRef<Record<string, IChatReplyPreview | null>>({});
    replyToRef.current = replyToByConversation;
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
      desktopHeight: compact ? 264 : 300,
      mobileMaxHeight: compact ? 340 : 420,
      active: Boolean(conversationId),
    });
    const objectUrlsRef = useRef<Set<string>>(new Set());
    const localIdSeqRef = useRef<number>(0);

    const cancelCaretRaf = useCallback(() => {
      if (caretRafIdRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(caretRafIdRef.current);
      }
      caretRafIdRef.current = null;
    }, []);

    const scheduleCaretRaf = useCallback(
      (fn: () => void) => {
        if (typeof window === 'undefined') return;
        cancelCaretRaf();
        caretRafIdRef.current = window.requestAnimationFrame(() => {
          caretRafIdRef.current = null;
          fn();
        });
      },
      [cancelCaretRaf],
    );

    useEffect(() => {
      if (
        typeof window === 'undefined' ||
        typeof window.matchMedia !== 'function'
      ) {
        return;
      }
      const mq = window.matchMedia('(pointer: coarse) and (hover: none)');
      const syncPointer = () => {
        setIsCoarsePointer(mq.matches);
      };
      syncPointer();
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', syncPointer);
        return () => mq.removeEventListener('change', syncPointer);
      }
      mq.addListener(syncPointer);
      return () => mq.removeListener(syncPointer);
    }, []);

    const shouldSuppressSoftKeyboard = !isDesktop || isCoarsePointer;
    const composerInputMode = resolveComposerInputMode(
      isEmojiTrayOpen,
      shouldSuppressSoftKeyboard,
    );

    useEffect(() => {
      cancelCaretRaf();
      pendingCaretRef.current = null;
      pendingTrayDismissOnTapRef.current = false;
      preserveCaretAfterTrayDismissRef.current = false;
      dismissCaretRangeRef.current = null;
      isEmojiTrayOpenRef.current = false;
      composerRef.current?.removeAttribute('inputmode');
      setIsEmojiTrayOpen(false);
      setIsTraySearchFocused(false);
      selectionRangeRef.current = null;
      const nextDraft = conversationId
        ? (draftsRef.current[conversationId] || '').trim()
        : '';
      setIsLeftActionsExpanded(!nextDraft);
      onTrayOpenChange?.(false);
    }, [cancelCaretRaf, conversationId, onTrayOpenChange]);

    useEffect(() => {
      onTrayOpenChange?.(isEmojiTrayOpen);
    }, [isEmojiTrayOpen, onTrayOpenChange]);

    useEffect(() => {
      return () => {
        cancelCaretRaf();
        onTrayOpenChange?.(false);
      };
    }, [cancelCaretRaf, onTrayOpenChange]);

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
    const activeReply = conversationId
      ? (replyToByConversation[conversationId] ?? null)
      : null;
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

    const clearQuote = useCallback(() => {
      const targetConvId = conversationId;
      if (!targetConvId) return;
      setReplyToByConversation((prev) => {
        if (!prev[targetConvId]) return prev;
        const next = { ...prev };
        delete next[targetConvId];
        return next;
      });
    }, [conversationId]);

    // Pressing Escape clears the active quote (if no higher-priority overlay consumed it)
    useEffect(() => {
      if (!activeReply || isEmojiTrayOpen) return;
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          clearQuote();
        }
      };
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }, [activeReply, clearQuote, isEmojiTrayOpen]);

    useIsomorphicLayoutEffect(() => {
      const pending = pendingCaretRef.current;
      if (!pending || pending.conversationId !== conversationId) return;
      const el = composerRef.current;
      if (!el) return;
      pendingCaretRef.current = null;

      applyTextareaCaret(el, pending.start, pending.end, {
        focus: pending.focus,
        scrollToEnd: pending.scrollToEnd,
        inputMode: pending.inputMode,
      });
    }, [draft, conversationId, isEmojiTrayOpen]);

    useEffect(() => {
      const el = composerRef.current;
      if (!el) return;
      if (!draft) {
        el.style.height = '';
        return;
      }
      const maxPx = compact ? 96 : 128;
      const rafId = window.requestAnimationFrame(() => {
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
        if (
          typeof document !== 'undefined' &&
          document.activeElement === el &&
          el.selectionStart === el.value.length &&
          el.selectionEnd === el.value.length
        ) {
          el.scrollTop = el.scrollHeight;
        }
      });
      return () => window.cancelAnimationFrame(rafId);
    }, [draft, conversationId, compact]);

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
            localId: `${compact ? 'dock-' : ''}pending-${Date.now()}-${localIdSeqRef.current}`,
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
      [compact, conversationId, t],
    );

    const setQuote = useCallback(
      (replyPreview: IChatReplyPreview) => {
        const targetConvId = conversationId;
        if (!targetConvId) return;
        setReplyToByConversation((prev) => ({
          ...prev,
          [targetConvId]: replyPreview,
        }));
        if (typeof window !== 'undefined') {
          window.requestAnimationFrame(() => {
            composerRef.current?.focus();
          });
        }
      },
      [conversationId],
    );

    const focus = useCallback(() => {
      composerRef.current?.focus();
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        addFiles,
        setQuote,
        clearQuote,
        focus,
      }),
      [addFiles, clearQuote, focus, setQuote],
    );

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

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files ? Array.from(e.target.files) : [];
      e.target.value = '';
      if (files.length > 0) {
        addFiles(files);
      }
    };

    const syncSelectionRange = useCallback(() => {
      if (preserveCaretAfterTrayDismissRef.current) return;
      const el = composerRef.current;
      if (!el) return;
      const start =
        typeof el.selectionStart === 'number'
          ? el.selectionStart
          : el.value.length;
      const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
      selectionRangeRef.current = { start, end };
    }, []);

    const handleDraftChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (!conversationId) return;
      pendingTrayDismissOnTapRef.current = false;
      preserveCaretAfterTrayDismissRef.current = false;
      dismissCaretRangeRef.current = null;
      const nextVal = e.target.value;
      draftsRef.current = {
        ...draftsRef.current,
        [conversationId]: nextVal,
      };
      selectionRangeRef.current = {
        start: e.target.selectionStart ?? nextVal.length,
        end: e.target.selectionEnd ?? nextVal.length,
      };
      if (isLeftActionsExpanded) {
        setIsLeftActionsExpanded(false);
      }
      setDraftsByConversation((prev) => ({
        ...prev,
        [conversationId]: nextVal,
      }));
    };

    const handleCloseEmojiTray = useCallback(
      (options?: { restoreFocus?: boolean }) => {
        const el = composerRef.current;
        const currentText = conversationId
          ? (draftsRef.current[conversationId] ?? '')
          : '';
        const isElFocused =
          typeof document !== 'undefined' &&
          el !== null &&
          document.activeElement === el;
        const targetRange = resolveActiveSelectionRange(
          el,
          isElFocused,
          currentText,
          selectionRangeRef.current,
        );
        selectionRangeRef.current = targetRange;

        cancelCaretRaf();
        pendingTrayDismissOnTapRef.current = false;
        preserveCaretAfterTrayDismissRef.current = false;
        dismissCaretRangeRef.current = null;
        isEmojiTrayOpenRef.current = false;
        el?.removeAttribute('inputmode');

        const shouldRestoreFocus =
          options?.restoreFocus ?? !shouldSuppressSoftKeyboard;

        if (shouldRestoreFocus && conversationId) {
          pendingCaretRef.current = {
            conversationId,
            start: targetRange.start,
            end: targetRange.end,
            focus: true,
            scrollToEnd: targetRange.end >= currentText.length,
            inputMode: null,
          };
        } else {
          pendingCaretRef.current = null;
        }

        setIsEmojiTrayOpen(false);
        setIsTraySearchFocused(false);

        if (!shouldRestoreFocus) {
          if (
            el &&
            typeof document !== 'undefined' &&
            document.activeElement === el
          ) {
            el.blur();
          } else if (
            typeof document !== 'undefined' &&
            document.activeElement instanceof HTMLElement &&
            document.activeElement.closest('[data-chat-emoji-tray="inline"]')
          ) {
            document.activeElement.blur();
          }
          if (shouldExpandLeftActionsOnBlur(currentText, false)) {
            setIsLeftActionsExpanded(true);
          }
        }
      },
      [cancelCaretRaf, conversationId, shouldSuppressSoftKeyboard],
    );

    const handleCloseEmojiTrayFromTray = useCallback(() => {
      handleCloseEmojiTray({ restoreFocus: !shouldSuppressSoftKeyboard });
    }, [handleCloseEmojiTray, shouldSuppressSoftKeyboard]);

    const handleToggleEmojiTray = useCallback(() => {
      if (!conversationId || isSending) return;
      if (isEmojiTrayOpenRef.current) {
        handleCloseEmojiTray({ restoreFocus: !shouldSuppressSoftKeyboard });
        return;
      }

      const el = composerRef.current;
      const currentText = draftsRef.current[conversationId] ?? '';
      const isElFocused =
        typeof document !== 'undefined' &&
        el !== null &&
        document.activeElement === el;
      const targetRange = resolveActiveSelectionRange(
        el,
        isElFocused,
        currentText,
        selectionRangeRef.current,
      );
      selectionRangeRef.current = targetRange;

      cancelCaretRaf();
      pendingTrayDismissOnTapRef.current = false;
      preserveCaretAfterTrayDismissRef.current = false;
      dismissCaretRangeRef.current = null;
      isEmojiTrayOpenRef.current = true;
      setIsLeftActionsExpanded(false);

      if (shouldSuppressSoftKeyboard) {
        if (el) {
          el.setAttribute('inputmode', 'none');
          if (isKeyboardOverlay || isElFocused) {
            el.blur();
          }
        }
        setIsEmojiTrayOpen(true);
        onTrayOpen();

        scheduleCaretRaf(() => {
          if (!isEmojiTrayOpenRef.current) return;
          const inputEl = composerRef.current;
          if (!inputEl) return;
          applyTextareaCaret(inputEl, targetRange.start, targetRange.end, {
            focus: true,
            scrollToEnd: targetRange.end >= inputEl.value.length,
            inputMode: 'none',
          });
        });
        return;
      }

      setIsEmojiTrayOpen(true);
      onTrayOpen();
      if (el) {
        applyTextareaCaret(el, targetRange.start, targetRange.end, {
          focus: true,
          scrollToEnd: targetRange.end >= currentText.length,
          inputMode: null,
        });
      }
    }, [
      cancelCaretRaf,
      conversationId,
      handleCloseEmojiTray,
      isKeyboardOverlay,
      isSending,
      onTrayOpen,
      scheduleCaretRaf,
      shouldSuppressSoftKeyboard,
    ]);

    const handleTextareaDirectInteract = useCallback(() => {
      if (!shouldSuppressSoftKeyboard || !isEmojiTrayOpenRef.current) return;
      if (pendingTrayDismissOnTapRef.current) return;
      const el = composerRef.current;
      const currentText = conversationId
        ? (draftsRef.current[conversationId] ?? '')
        : '';
      const isElFocused =
        typeof document !== 'undefined' &&
        el !== null &&
        document.activeElement === el;
      const targetRange = resolveActiveSelectionRange(
        el,
        isElFocused,
        currentText,
        selectionRangeRef.current,
      );

      cancelCaretRaf();
      // Remove inputmode synchronously on pointerdown/touchstart so the browser treats
      // this tap as a normal text tap and summons the OS soft keyboard, while deferring
      // the tray collapse until onClick so the composer does not shift down underneath
      // the user's finger before touchend/mousedown hits the textarea.
      pendingTrayDismissOnTapRef.current = true;
      preserveCaretAfterTrayDismissRef.current = true;
      dismissCaretRangeRef.current = targetRange;
      selectionRangeRef.current = targetRange;

      el?.removeAttribute('inputmode');
    }, [cancelCaretRaf, conversationId, shouldSuppressSoftKeyboard]);

    const handleTextareaDirectCancel = useCallback(() => {
      if (!pendingTrayDismissOnTapRef.current) return;
      pendingTrayDismissOnTapRef.current = false;
      preserveCaretAfterTrayDismissRef.current = false;
      dismissCaretRangeRef.current = null;
      if (shouldSuppressSoftKeyboard && isEmojiTrayOpenRef.current) {
        composerRef.current?.setAttribute('inputmode', 'none');
      }
    }, [shouldSuppressSoftKeyboard]);

    const handleTextareaClick = useCallback(() => {
      if (pendingTrayDismissOnTapRef.current) {
        const target = dismissCaretRangeRef.current;
        pendingTrayDismissOnTapRef.current = false;
        isEmojiTrayOpenRef.current = false;
        const inputEl = composerRef.current;
        const currentText = conversationId
          ? (draftsRef.current[conversationId] ?? '')
          : '';
        const resolvedTarget = target ?? {
          start: currentText.length,
          end: currentText.length,
        };

        inputEl?.removeAttribute('inputmode');
        selectionRangeRef.current = resolvedTarget;

        if (conversationId) {
          pendingCaretRef.current = {
            conversationId,
            start: resolvedTarget.start,
            end: resolvedTarget.end,
            focus: true,
            scrollToEnd: resolvedTarget.end >= currentText.length,
            inputMode: null,
          };
        }

        setIsEmojiTrayOpen(false);
        setIsTraySearchFocused(false);
        setIsLeftActionsExpanded(false);
        onFocus();

        if (inputEl) {
          applyTextareaCaret(
            inputEl,
            resolvedTarget.start,
            resolvedTarget.end,
            {
              focus: true,
              scrollToEnd: resolvedTarget.end >= inputEl.value.length,
              inputMode: null,
            },
          );
        }

        scheduleCaretRaf(() => {
          preserveCaretAfterTrayDismissRef.current = false;
          dismissCaretRangeRef.current = null;
          const elAfterLayout = composerRef.current;
          if (!elAfterLayout) return;
          applyTextareaCaret(
            elAfterLayout,
            resolvedTarget.start,
            resolvedTarget.end,
            {
              focus: true,
              scrollToEnd: resolvedTarget.end >= elAfterLayout.value.length,
              inputMode: null,
            },
          );
          selectionRangeRef.current = resolvedTarget;
        });
        return;
      }

      if (preserveCaretAfterTrayDismissRef.current) {
        const target = dismissCaretRangeRef.current;
        preserveCaretAfterTrayDismissRef.current = false;
        dismissCaretRangeRef.current = null;
        const inputEl = composerRef.current;
        if (inputEl && target) {
          applyTextareaCaret(inputEl, target.start, target.end, {
            focus: true,
            scrollToEnd: target.end >= inputEl.value.length,
            inputMode: null,
          });
          selectionRangeRef.current = target;
        }
        return;
      }
      syncSelectionRange();
    }, [conversationId, onFocus, scheduleCaretRaf, syncSelectionRange]);

    const handleTextareaFocus = useCallback(() => {
      setIsLeftActionsExpanded(false);
      onFocus();
    }, [onFocus]);

    const handleTextareaBlur = useCallback(() => {
      if (!preserveCaretAfterTrayDismissRef.current) {
        syncSelectionRange();
      }
      const currentDraft = conversationId
        ? draftsRef.current[conversationId] || ''
        : '';
      if (
        shouldExpandLeftActionsOnBlur(currentDraft, isEmojiTrayOpenRef.current)
      ) {
        setIsLeftActionsExpanded(true);
      }
    }, [conversationId, syncSelectionRange]);

    const handleInsertEmoji = useCallback(
      (emoji: string) => {
        const targetConvId = conversationId;
        if (!targetConvId || !emoji) return;
        const currentText = draftsRef.current[targetConvId] ?? '';
        const el = composerRef.current;
        const isElFocused =
          typeof document !== 'undefined' &&
          el !== null &&
          document.activeElement === el;
        const activeRange = resolveActiveSelectionRange(
          el,
          isElFocused,
          currentText,
          selectionRangeRef.current,
        );
        const { nextText, nextCaret } = insertTextAtSelection(
          currentText,
          emoji,
          activeRange,
        );

        cancelCaretRaf();
        pendingTrayDismissOnTapRef.current = false;
        preserveCaretAfterTrayDismissRef.current = false;
        dismissCaretRangeRef.current = null;
        draftsRef.current = {
          ...draftsRef.current,
          [targetConvId]: nextText,
        };
        selectionRangeRef.current = { start: nextCaret, end: nextCaret };
        pendingCaretRef.current = {
          conversationId: targetConvId,
          start: nextCaret,
          end: nextCaret,
          focus: true,
          scrollToEnd: nextCaret >= nextText.length,
          inputMode:
            shouldSuppressSoftKeyboard && isEmojiTrayOpenRef.current
              ? 'none'
              : null,
        };

        if (isLeftActionsExpanded) {
          setIsLeftActionsExpanded(false);
        }

        setDraftsByConversation((prev) => ({
          ...prev,
          [targetConvId]: nextText,
        }));
      },
      [
        cancelCaretRaf,
        conversationId,
        isLeftActionsExpanded,
        shouldSuppressSoftKeyboard,
      ],
    );

    const handleSelectSticker = useCallback(
      async (sticker: IChatSticker) => {
        const targetConvId = conversationId;
        if (!targetConvId || isCoolingDownNow()) {
          return;
        }

        const quotedReply = replyToRef.current[targetConvId] ?? null;
        if (quotedReply) {
          setReplyToByConversation((prev) => {
            if (!prev[targetConvId]) return prev;
            const next = { ...prev };
            delete next[targetConvId];
            return next;
          });
        }

        startCooldown(STICKER_COOLDOWN_MS);
        onBeforeSend();

        try {
          await sendStickerMessage(
            targetConvId,
            sticker,
            undefined,
            quotedReply
              ? {
                  replyToMessageId: quotedReply.id,
                  replyTo: quotedReply,
                }
              : undefined,
          );
        } catch (error: unknown) {
          if (quotedReply) {
            setReplyToByConversation((prev) =>
              prev[targetConvId]
                ? prev
                : { ...prev, [targetConvId]: quotedReply },
            );
          }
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

      const quotedReply = replyToRef.current[targetConvId] ?? null;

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
              replyToMessageId: quotedReply?.id,
              replyTo: quotedReply,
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
              selectionRangeRef.current = null;
              const nextDrafts = { ...draftsRef.current };
              delete nextDrafts[targetConvId];
              draftsRef.current = nextDrafts;
              setDraftsByConversation((prev) => {
                if (!prev[targetConvId]) return prev;
                const next = { ...prev };
                delete next[targetConvId];
                return next;
              });
            }
            if (quotedReply) {
              setReplyToByConversation((prev) => {
                if (prev[targetConvId]?.id !== quotedReply.id) return prev;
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
      const clearedDrafts = { ...draftsRef.current };
      delete clearedDrafts[targetConvId];
      draftsRef.current = clearedDrafts;
      setDraftsByConversation((prev) => {
        if (!prev[targetConvId]) return prev;
        const next = { ...prev };
        delete next[targetConvId];
        return next;
      });
      if (quotedReply) {
        setReplyToByConversation((prev) => {
          if (!prev[targetConvId]) return prev;
          const next = { ...prev };
          delete next[targetConvId];
          return next;
        });
      }
      onBeforeSend();

      try {
        const res = await sendMessage(
          targetConvId,
          content,
          undefined,
          quotedReply
            ? {
                replyToMessageId: quotedReply.id,
                replyTo: quotedReply,
              }
            : undefined,
        );
        if (!res || !res.message) {
          setDraftsByConversation((prev) => ({
            ...prev,
            [targetConvId]: prev[targetConvId] ? prev[targetConvId] : content,
          }));
          if (quotedReply) {
            setReplyToByConversation((prev) =>
              prev[targetConvId]
                ? prev
                : { ...prev, [targetConvId]: quotedReply },
            );
          }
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
        if (quotedReply) {
          setReplyToByConversation((prev) =>
            prev[targetConvId]
              ? prev
              : { ...prev, [targetConvId]: quotedReply },
          );
        }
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
    }, [conversationId, onBeforeSend, sendAttachmentsMessage, sendMessage, t]);

    const handleComposerKeyDown = (
      e: React.KeyboardEvent<HTMLTextAreaElement>,
    ) => {
      if (
        e.nativeEvent.isComposing ||
        (e.nativeEvent as KeyboardEvent).keyCode === 229
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (isEmojiTrayOpenRef.current) {
          e.preventDefault();
          handleCloseEmojiTray({ restoreFocus: !shouldSuppressSoftKeyboard });
          return;
        }
        if (activeReply) {
          e.preventDefault();
          clearQuote();
          return;
        }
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

    const actionButtonSizeClass = compact ? 'h-8 w-8' : 'h-9 w-9';
    const actionIconSizeClass = compact ? 'h-4 w-4' : 'h-[18px] w-[18px]';

    return (
      <>
        <input
          ref={mediaInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          data-chat-media-input="true"
          onChange={handleFileInputChange}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          multiple
          data-chat-file-input="true"
          onChange={handleFileInputChange}
          className="hidden"
        />

        <ChatAttachmentComposerStrip
          items={pendingFiles}
          uploadProgress={uploadProgress}
          isUploading={isSending && pendingFiles.length > 0}
          compact={compact}
          onRemove={handleRemovePendingFile}
          onRetry={() => void handleSendMessage()}
        />

        {sendError && (
          <div
            className={`shrink-0 pb-1 pt-1 text-rose-500 ${
              compact ? 'px-3 text-[11px]' : 'px-3 text-xs sm:px-5'
            }`}
          >
            {sendError}
          </div>
        )}

        {/* Unified Compact Composer */}
        <div
          data-chat-composer-bar={compact ? 'dock' : 'messenger'}
          className={`flex shrink-0 items-end border-t border-foreground/15 bg-[var(--color-11)] ${
            compact
              ? 'gap-1.5 px-2.5 pt-2'
              : 'gap-1.5 px-3 pt-2.5 sm:gap-2 sm:px-4 sm:pt-3'
          } ${
            isKeyboardOverlay || isEmojiTrayOpen
              ? compact
                ? 'pb-2'
                : 'pb-2.5'
              : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'
          }`}
        >
          {/* Left collapsible action cluster: Photo/Video + Attach File <-> Compact `>` arrow */}
          <div
            data-chat-composer-actions={
              isLeftActionsExpanded ? 'expanded' : 'collapsed'
            }
            className="flex shrink-0 items-center gap-1 self-end pb-0.5 transition-all duration-200"
          >
            {isLeftActionsExpanded ? (
              <div className="flex items-center gap-1 duration-150 animate-in fade-in-0 zoom-in-95">
                <button
                  type="button"
                  data-chat-attach-media-btn="true"
                  disabled={!conversationId || isSending}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mediaInputRef.current?.click()}
                  title={t('chat.attachMediaTitle')}
                  aria-label={t('chat.attachMediaAria')}
                  className={`inline-flex shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40 ${actionButtonSizeClass}`}
                >
                  <ImageIcon className={actionIconSizeClass} />
                </button>
                <button
                  type="button"
                  data-chat-attach-file-btn="true"
                  disabled={!conversationId || isSending}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => fileInputRef.current?.click()}
                  title={t('chat.attachFileTitle')}
                  aria-label={t('chat.attachFileAria')}
                  className={`inline-flex shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-40 ${actionButtonSizeClass}`}
                >
                  <Paperclip className={actionIconSizeClass} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-chat-expand-actions-btn="true"
                disabled={!conversationId || isSending}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setIsLeftActionsExpanded(true)}
                aria-expanded={false}
                title={t('chat.expandComposerActionsTitle')}
                aria-label={t('chat.expandComposerActionsAria')}
                className={`inline-flex shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-[var(--color-02)] transition-colors duration-150 animate-in fade-in-0 zoom-in-95 hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-40 ${actionButtonSizeClass}`}
              >
                <ChevronRight className={actionIconSizeClass} />
              </button>
            )}
          </div>

          {/* Center unified rounded composer card: docked quote preview + textarea + inner emoji toggle */}
          <div
            data-chat-composer-card="true"
            className="focus-within:ring-[var(--color-02)]/25 min-w-0 flex-1 overflow-hidden rounded-2xl border border-border bg-muted/60 transition-[border-color,background-color,box-shadow] duration-150 focus-within:border-[var(--color-02)] focus-within:bg-[var(--color-11)] focus-within:ring-1"
          >
            {activeReply && (
              <ChatComposerQuotePreview
                replyTo={activeReply}
                conversation={conversation}
                compact={compact}
                onCancel={clearQuote}
              />
            )}

            <div className="flex items-end gap-1">
              <textarea
                ref={composerRef}
                rows={1}
                value={draft}
                inputMode={composerInputMode}
                data-chat-composer-input="true"
                onChange={handleDraftChange}
                onPointerDown={handleTextareaDirectInteract}
                onPointerCancel={handleTextareaDirectCancel}
                onTouchStart={handleTextareaDirectInteract}
                onTouchCancel={handleTextareaDirectCancel}
                onFocus={handleTextareaFocus}
                onBlur={handleTextareaBlur}
                onSelect={syncSelectionRange}
                onKeyUp={syncSelectionRange}
                onClick={handleTextareaClick}
                onPaste={handleComposerPaste}
                onKeyDown={handleComposerKeyDown}
                placeholder={
                  !compact && isDesktop
                    ? t('chat.messagePlaceholder')
                    : t('chat.dockMessagePlaceholder')
                }
                className={`min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent text-base text-[var(--color-01)] outline-none placeholder:truncate placeholder:text-[var(--color-05)] ${
                  !draft ? 'overflow-x-hidden whitespace-nowrap' : ''
                } ${
                  compact
                    ? 'max-h-24 min-h-[36px] py-1.5 pl-3 pr-1 sm:min-h-[34px] sm:text-xs'
                    : 'max-h-32 min-h-[40px] py-2 pl-3.5 pr-1 sm:py-2.5 sm:pl-4 sm:text-sm'
                }`}
              />

              <button
                type="button"
                data-chat-emoji-toggle-btn="true"
                disabled={!conversationId || isSending}
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleToggleEmojiTray}
                aria-expanded={isEmojiTrayOpen}
                aria-pressed={isEmojiTrayOpen}
                title={t('chat.emojiPickerTitle')}
                aria-label={t('chat.emojiPickerAria')}
                className={`inline-flex shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  compact ? 'mb-1 mr-1 h-7 w-7' : 'mb-1 mr-1.5 h-8 w-8'
                } ${
                  isEmojiTrayOpen
                    ? 'bg-primary/15 text-[var(--color-02)]'
                    : 'text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-02)]'
                }`}
              >
                <Smile className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
              </button>
            </div>
          </div>

          {/* Right circular Send button */}
          <button
            type="button"
            data-chat-send-btn="true"
            disabled={!canSend}
            onClick={() => void handleSendMessage()}
            aria-label={t('chat.sendMessageAria')}
            className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${
              compact ? 'h-9 w-9 sm:h-8 sm:w-8' : 'h-10 w-10'
            }`}
          >
            {isSending ? (
              <Loader2
                className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} animate-spin`}
              />
            ) : (
              <SendHorizontal className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
            )}
          </button>
        </div>

        <ChatInlineEmojiStickerTray
          open={isEmojiTrayOpen && Boolean(conversationId)}
          height={effectiveTrayHeight}
          compact={compact}
          isKeyboardOverlay={isKeyboardOverlay}
          onClose={handleCloseEmojiTrayFromTray}
          onSelectEmoji={handleInsertEmoji}
          onSelectSticker={(sticker) => void handleSelectSticker(sticker)}
          stickerCooldownRemainingMs={cooldownRemainingMs}
          stickerCooldownTotalMs={cooldownTotalMs}
          onSearchFocusChange={setIsTraySearchFocused}
        />
      </>
    );
  }),
);

export default ChatComposer;
