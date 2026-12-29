'use client';

import React, {
  forwardRef,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

import ChatAttachmentComposerStrip from '@/components/chat/ChatAttachmentComposerStrip';
import { ChatComposerBar } from '@/components/chat/composer/ChatComposerBar';
import { shouldSendOnEnterKey } from '@/components/chat/composer/composerFsm';
import {
  getConversationDraft,
  setConversationReplyTo,
  subscribeDraftStore,
} from '@/components/chat/composer/draftStore';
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

const LazyChatInlineEmojiStickerTray = lazy(
  () => import('@/components/chat/ChatInlineEmojiStickerTray'),
);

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
    const [draftStoreVersion, setDraftStoreVersion] = useState(0);
    const [uploadingByConversation, setUploadingByConversation] = useState<
      Record<string, boolean>
    >({});
    const [sendErrorByConversation, setSendErrorByConversation] = useState<
      Record<string, string>
    >({});

    useEffect(() => {
      return subscribeDraftStore(() => {
        setDraftStoreVersion((v) => v + 1);
      });
    }, []);

    void draftStoreVersion;
    const activeDraftEntry = getConversationDraft(conversationId);
    const draft = activeDraftEntry.text;
    const activeReply = activeDraftEntry.replyTo;
    const isUploading = conversationId
      ? Boolean(uploadingByConversation[conversationId])
      : false;
    const sendError = conversationId
      ? (sendErrorByConversation[conversationId] ?? '')
      : '';

    const composerRef = useRef<HTMLTextAreaElement | null>(null);
    const draftRef = useRef<string>(draft);
    draftRef.current = draft;
    const uploadingConversationsRef = useRef<Set<string>>(new Set());

    const pasteMediaCallbackRef = useRef<() => void>(() => {});

    const {
      mediaInputRef,
      fileInputRef,
      pendingFiles,
      uploadProgress,
      addFiles,
      handleRemovePendingFile,
      handleCancelUpload,
      registerUploadController,
      clearUploadController,
      handleFileInputChange,
      handleComposerPaste,
      markAttachmentsStatus,
      clearUploadedAttachments,
      setUploadProgress,
      clearUploadProgress,
    } = useComposerAttachments({
      conversationId,
      compact,
      uploadingConversationsRef,
      setSendErrorByConversation,
      onMediaPasted: () => pasteMediaCallbackRef.current(),
    });

    const [coarsePointerState, setCoarsePointerState] = useState(false);

    const {
      isEmojiTrayOpen,
      isEmojiTrayOpenRef,
      isTraySearchFocused,
      isLeftActionsExpanded,
      isComposing,
      composerInputMode,
      syncSelectionRange,
      setLeftActionsExpanded,
      handleDraftChange,
      handleCompositionStart,
      handleCompositionEnd,
      isCompositionEnterGuarded,
      handleCloseEmojiTray,
      handleCloseEmojiTrayFromTray,
      handleToggleEmojiTray,
      handleTrayTabChange,
      handleTraySearchFocusChange,
      handleTextareaDirectInteract,
      handleTextareaDirectCancel,
      handleTextareaClick,
      handleTextareaFocus,
      handleTextareaBlur,
      handleInsertEmoji,
      handleBackspace,
      handleQuoteSet,
      handlePasteMedia,
      handleSendCommitted,
    } = useComposerEmojiTray({
      conversationId,
      draft,
      hasAttachments: pendingFiles.length > 0,
      isKeyboardOverlay,
      shouldSuppressSoftKeyboard: !isDesktop || coarsePointerState,
      composerRef,
      draftRef,
      onFocus,
      onTrayOpen,
      onTrayOpenChange,
    });

    pasteMediaCallbackRef.current = handlePasteMedia;

    const { isCoarsePointer, shouldSuppressSoftKeyboard, trayHeight } =
      useComposerViewport({
        conversationId,
        compact,
        isDesktop,
        draft,
        isLeftActionsExpanded,
        isComposing,
        composerRef,
      });

    useEffect(() => {
      setCoarsePointerState(isCoarsePointer);
    }, [isCoarsePointer]);

    const {
      cooldownRemainingMs,
      cooldownTotalMs,
      handleSelectSticker,
      handleSendMessage,
      handleRetryAttachmentFile,
    } = useComposerSend({
      conversationId,
      draftRef,
      uploadingConversationsRef,
      setUploadingByConversation,
      setSendErrorByConversation,
      registerUploadController,
      clearUploadController,
      markAttachmentsStatus,
      clearUploadedAttachments,
      setUploadProgress,
      clearUploadProgress,
      sendMessage,
      sendStickerMessage,
      sendAttachmentsMessage,
      onBeforeSend,
      onSendCommitted: handleSendCommitted,
    });

    const clearQuote = useCallback(() => {
      if (!conversationId) return;
      setConversationReplyTo(conversationId, null);
    }, [conversationId]);

    const setQuote = useCallback(
      (replyPreview: IChatReplyPreview) => {
        if (!conversationId) return;
        setConversationReplyTo(conversationId, replyPreview);
        handleQuoteSet();
      },
      [conversationId, handleQuoteSet],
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
      if (isCompositionEnterGuarded(e)) {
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
      if (
        e.key === 'Enter' &&
        shouldSendOnEnterKey({
          isDesktop,
          isCoarsePointer,
          shiftKey: e.shiftKey,
        })
      ) {
        e.preventDefault();
        void handleSendMessage();
      }
    };

    const canSend =
      Boolean(conversationId) &&
      (!isUploading || pendingFiles.length === 0) &&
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
          isUploading={isUploading && pendingFiles.length > 0}
          compact={compact}
          onRemove={handleRemovePendingFile}
          onCancelUpload={() => handleCancelUpload(conversationId)}
          onRetry={() => void handleSendMessage()}
          onRetryFile={(localId) => void handleRetryAttachmentFile(localId)}
        />

        {sendError && (
          <div
            role="alert"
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
          isCoarsePointer={isCoarsePointer}
          isKeyboardOverlay={isKeyboardOverlay}
          isEmojiTrayOpen={isEmojiTrayOpen}
          isLeftActionsExpanded={isLeftActionsExpanded}
          isUploading={isUploading}
          canSend={canSend}
          draft={draft}
          activeReply={activeReply}
          composerInputMode={composerInputMode}
          composerRef={composerRef}
          onOpenMediaPicker={() => mediaInputRef.current?.click()}
          onOpenFilePicker={() => fileInputRef.current?.click()}
          onToggleLeftActions={setLeftActionsExpanded}
          onClearQuote={clearQuote}
          onDraftChange={handleDraftChange}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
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

        {isEmojiTrayOpen && Boolean(conversationId) && (
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                style={{ height: `${effectiveTrayHeight}px` }}
                className="relative z-10 w-full shrink-0 border-t border-foreground/15 bg-[var(--color-11)]"
              />
            }
          >
            <LazyChatInlineEmojiStickerTray
              open={true}
              height={effectiveTrayHeight}
              compact={compact}
              isKeyboardOverlay={isKeyboardOverlay}
              onClose={handleCloseEmojiTrayFromTray}
              onSelectEmoji={handleInsertEmoji}
              onBackspace={handleBackspace}
              onSelectSticker={(sticker) => void handleSelectSticker(sticker)}
              onActiveTabChange={handleTrayTabChange}
              stickerCooldownRemainingMs={cooldownRemainingMs}
              stickerCooldownTotalMs={cooldownTotalMs}
              onSearchFocusChange={handleTraySearchFocusChange}
            />
          </Suspense>
        )}
      </>
    );
  }),
);

export default ChatComposer;
