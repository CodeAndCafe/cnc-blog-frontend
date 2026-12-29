'use client';

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

import ChatAttachmentComposerStrip from '@/components/chat/ChatAttachmentComposerStrip';
import ChatInlineEmojiStickerTray from '@/components/chat/ChatInlineEmojiStickerTray';
import { ChatComposerBar } from '@/components/chat/composer/ChatComposerBar';
import type {
  ChatComposerHandle,
  ChatComposerProps,
} from '@/components/chat/composer/types';
import { useComposerAttachments } from '@/components/chat/composer/useComposerAttachments';
import { useComposerEmojiTray } from '@/components/chat/composer/useComposerEmojiTray';
import { useComposerSend } from '@/components/chat/composer/useComposerSend';
import {
  computeEffectiveTrayHeight,
  useComposerViewport,
} from '@/components/chat/composer/useComposerViewport';

import type { IChatReplyPreview } from '@/types/model/chat';

export type {
  ChatComposerHandle,
  ChatComposerProps,
} from '@/components/chat/composer/types';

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
    const [draftsByConversation, setDraftsByConversation] = useState<
      Record<string, string>
    >({});
    const [replyToByConversation, setReplyToByConversation] = useState<
      Record<string, IChatReplyPreview | null>
    >({});
    const [sendingByConversation, setSendingByConversation] = useState<
      Record<string, boolean>
    >({});
    const [sendErrorByConversation, setSendErrorByConversation] = useState<
      Record<string, string>
    >({});

    const composerRef = useRef<HTMLTextAreaElement | null>(null);
    const draftsRef = useRef<Record<string, string>>({});
    draftsRef.current = draftsByConversation;
    const replyToRef = useRef<Record<string, IChatReplyPreview | null>>({});
    replyToRef.current = replyToByConversation;
    const sendingConversationsRef = useRef<Set<string>>(new Set());

    const draft = conversationId
      ? (draftsByConversation[conversationId] ?? '')
      : '';
    const activeReply = conversationId
      ? (replyToByConversation[conversationId] ?? null)
      : null;
    const isSending = conversationId
      ? Boolean(sendingByConversation[conversationId])
      : false;
    const sendError = conversationId
      ? (sendErrorByConversation[conversationId] ?? '')
      : '';

    const { shouldSuppressSoftKeyboard, trayHeight } = useComposerViewport({
      conversationId,
      compact,
      isDesktop,
      draft,
      composerRef,
    });

    const {
      mediaInputRef,
      fileInputRef,
      pendingFiles,
      pendingFilesRef,
      uploadProgress,
      addFiles,
      handleRemovePendingFile,
      handleFileInputChange,
      handleComposerPaste,
      markAttachmentsStatus,
      clearUploadedAttachments,
      setUploadProgress,
      clearUploadProgress,
    } = useComposerAttachments({
      conversationId,
      compact,
      sendingConversationsRef,
      setSendErrorByConversation,
    });

    const {
      isEmojiTrayOpen,
      isEmojiTrayOpenRef,
      isTraySearchFocused,
      setIsTraySearchFocused,
      isLeftActionsExpanded,
      setIsLeftActionsExpanded,
      composerInputMode,
      selectionRangeRef,
      syncSelectionRange,
      handleDraftChange,
      handleCloseEmojiTray,
      handleCloseEmojiTrayFromTray,
      handleToggleEmojiTray,
      handleTextareaDirectInteract,
      handleTextareaDirectCancel,
      handleTextareaClick,
      handleTextareaFocus,
      handleTextareaBlur,
      handleInsertEmoji,
    } = useComposerEmojiTray({
      conversationId,
      draft,
      isSending,
      isKeyboardOverlay,
      shouldSuppressSoftKeyboard,
      composerRef,
      draftsRef,
      setDraftsByConversation,
      onFocus,
      onTrayOpen,
      onTrayOpenChange,
    });

    const {
      cooldownRemainingMs,
      cooldownTotalMs,
      handleSelectSticker,
      handleSendMessage,
    } = useComposerSend({
      conversationId,
      draftsRef,
      setDraftsByConversation,
      replyToRef,
      setReplyToByConversation,
      pendingFilesRef,
      selectionRangeRef,
      sendingConversationsRef,
      setSendingByConversation,
      setSendErrorByConversation,
      markAttachmentsStatus,
      clearUploadedAttachments,
      setUploadProgress,
      clearUploadProgress,
      sendMessage,
      sendStickerMessage,
      sendAttachmentsMessage,
      onBeforeSend,
    });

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
    const effectiveTrayHeight = computeEffectiveTrayHeight({
      isKeyboardOverlay,
      isTraySearchFocused,
      mobileViewportHeight,
      trayHeight,
    });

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

        <ChatComposerBar
          conversationId={conversationId}
          conversation={conversation}
          compact={compact}
          isDesktop={isDesktop}
          isKeyboardOverlay={isKeyboardOverlay}
          isEmojiTrayOpen={isEmojiTrayOpen}
          isLeftActionsExpanded={isLeftActionsExpanded}
          isSending={isSending}
          canSend={canSend}
          draft={draft}
          activeReply={activeReply}
          composerInputMode={composerInputMode}
          composerRef={composerRef}
          onOpenMediaPicker={() => mediaInputRef.current?.click()}
          onOpenFilePicker={() => fileInputRef.current?.click()}
          onExpandLeftActions={() => setIsLeftActionsExpanded(true)}
          onClearQuote={clearQuote}
          onDraftChange={handleDraftChange}
          onTextareaDirectInteract={handleTextareaDirectInteract}
          onTextareaDirectCancel={handleTextareaDirectCancel}
          onTextareaFocus={handleTextareaFocus}
          onTextareaBlur={handleTextareaBlur}
          onSyncSelectionRange={syncSelectionRange}
          onTextareaClick={handleTextareaClick}
          onComposerPaste={handleComposerPaste}
          onComposerKeyDown={handleComposerKeyDown}
          onToggleEmojiTray={handleToggleEmojiTray}
          onSend={() => void handleSendMessage()}
        />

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
