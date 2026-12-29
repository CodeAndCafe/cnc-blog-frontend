'use client';

import type React from 'react';
import { useCallback } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import type {
  IPendingChatAttachment,
  PendingAttachmentStatus,
} from '@/components/chat/ChatAttachmentComposerStrip';
import {
  clearConversationDraft,
  getConversationDraft,
  getPendingAttachmentsForConversation,
  setConversationReplyTo,
} from '@/components/chat/composer/draftStore';
import { chatTextSendQueue } from '@/components/chat/composer/sendQueue';
import type { ChatComposerProps } from '@/components/chat/composer/types';
import {
  extractStickerRateLimitLite as extractStickerRateLimit,
  STICKER_COOLDOWN_MS,
  useStickerCooldownLite as useStickerCooldown,
} from '@/components/chat/shared/stickerLite';

import { isApiError } from '@/utils/error';

import type { IChatSticker } from '@/types/model/chat';

function isUploadAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: unknown; code?: unknown };
  return (
    candidate.name === 'AbortError' ||
    candidate.name === 'CanceledError' ||
    candidate.code === 'ERR_CANCELED'
  );
}

export interface UseComposerSendParams {
  conversationId: string | null;
  draftRef: React.MutableRefObject<string>;
  uploadingConversationsRef: React.MutableRefObject<Set<string>>;
  setUploadingByConversation: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  setSendErrorByConversation: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
  registerUploadController: (targetConvId: string) => AbortController;
  clearUploadController: (
    targetConvId: string,
    controller: AbortController,
  ) => void;
  markAttachmentsStatus: (
    targetConvId: string,
    uploadedIds: Set<string>,
    status: PendingAttachmentStatus,
  ) => void;
  clearUploadedAttachments: (
    targetConvId: string,
    queuedItems: IPendingChatAttachment[],
    uploadedIds: Set<string>,
  ) => void;
  setUploadProgress: (targetConvId: string, percent: number) => void;
  clearUploadProgress: (targetConvId: string) => void;
  sendMessage: ChatComposerProps['sendMessage'];
  sendStickerMessage: ChatComposerProps['sendStickerMessage'];
  sendAttachmentsMessage: ChatComposerProps['sendAttachmentsMessage'];
  onBeforeSend: () => void;
  onSendCommitted: (hasRemainingAttachments: boolean) => void;
}

export interface UseComposerSendResult {
  cooldownRemainingMs: number;
  cooldownTotalMs: number;
  handleSelectSticker: (sticker: IChatSticker) => Promise<void>;
  handleSendMessage: () => Promise<void>;
  handleRetryAttachmentFile: (localId: string) => Promise<void>;
}

export function useComposerSend({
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
  onSendCommitted,
}: UseComposerSendParams): UseComposerSendResult {
  const { t } = useTranslation();
  const {
    cooldownRemainingMs,
    cooldownTotalMs,
    isCoolingDownNow,
    startCooldown,
  } = useStickerCooldown();

  const handleSelectSticker = useCallback(
    async (sticker: IChatSticker) => {
      const targetConvId = conversationId;
      if (!targetConvId || isCoolingDownNow()) {
        return;
      }

      const quotedReply = getConversationDraft(targetConvId).replyTo;
      if (quotedReply) {
        setConversationReplyTo(targetConvId, null);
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
        if (quotedReply && !getConversationDraft(targetConvId).replyTo) {
          setConversationReplyTo(targetConvId, quotedReply);
        }
        const rateLimit = extractStickerRateLimit(error);
        if (rateLimit.isRateLimited && rateLimit.retryAfterMs > 0) {
          startCooldown(Math.max(STICKER_COOLDOWN_MS, rateLimit.retryAfterMs));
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

  const sendAttachmentsBatch = useCallback(
    async (
      targetConvId: string,
      queuedItems: IPendingChatAttachment[],
      content: string,
    ) => {
      if (queuedItems.length === 0) return;
      if (uploadingConversationsRef.current.has(targetConvId)) return;

      const quotedReply = getConversationDraft(targetConvId).replyTo;
      const uploadedIds = new Set(queuedItems.map((item) => item.localId));
      const controller = registerUploadController(targetConvId);

      uploadingConversationsRef.current.add(targetConvId);
      setUploadingByConversation((prev) => ({ ...prev, [targetConvId]: true }));
      setSendErrorByConversation((prev) => {
        if (!prev[targetConvId]) return prev;
        const next = { ...prev };
        delete next[targetConvId];
        return next;
      });

      markAttachmentsStatus(targetConvId, uploadedIds, 'uploading');
      setUploadProgress(targetConvId, 0);
      onBeforeSend();

      try {
        const res = await sendAttachmentsMessage(
          targetConvId,
          queuedItems.map((item) => item.file),
          {
            content: content || undefined,
            replyToMessageId: quotedReply?.id,
            replyTo: quotedReply,
            signal: controller.signal,
            onUploadProgress: (percent) => {
              setUploadProgress(targetConvId, percent);
            },
          },
        );

        if (controller.signal.aborted) {
          markAttachmentsStatus(targetConvId, uploadedIds, 'pending');
          return;
        }

        if (!res || !res.message) {
          markAttachmentsStatus(targetConvId, uploadedIds, 'error');
          setSendErrorByConversation((prev) => ({
            ...prev,
            [targetConvId]: t('chat.attachmentSendFailed'),
          }));
        } else {
          clearUploadedAttachments(targetConvId, queuedItems, uploadedIds);
          if (content || quotedReply) {
            draftRef.current = '';
            clearConversationDraft(targetConvId);
            onSendCommitted(
              getPendingAttachmentsForConversation(targetConvId).length > 0,
            );
          }
        }
      } catch (error: unknown) {
        if (controller.signal.aborted || isUploadAbortError(error)) {
          markAttachmentsStatus(targetConvId, uploadedIds, 'pending');
          return;
        }
        markAttachmentsStatus(targetConvId, uploadedIds, 'error');
        setSendErrorByConversation((prev) => ({
          ...prev,
          [targetConvId]:
            isApiError(error) && error.message.trim()
              ? error.message
              : t('chat.attachmentSendFailed'),
        }));
      } finally {
        clearUploadController(targetConvId, controller);
        uploadingConversationsRef.current.delete(targetConvId);
        setUploadingByConversation((prev) => {
          if (!prev[targetConvId]) return prev;
          const next = { ...prev };
          delete next[targetConvId];
          return next;
        });
        clearUploadProgress(targetConvId);
      }
    },
    [
      clearUploadController,
      clearUploadProgress,
      clearUploadedAttachments,
      draftRef,
      markAttachmentsStatus,
      onBeforeSend,
      onSendCommitted,
      registerUploadController,
      sendAttachmentsMessage,
      setSendErrorByConversation,
      setUploadProgress,
      setUploadingByConversation,
      t,
      uploadingConversationsRef,
    ],
  );

  const handleRetryAttachmentFile = useCallback(
    async (localId: string) => {
      const targetConvId = conversationId;
      if (!targetConvId) return;
      const list = getPendingAttachmentsForConversation(targetConvId);
      const targetItem = list.find((item) => item.localId === localId);
      if (!targetItem) return;
      const content =
        list.length === 1 ? getConversationDraft(targetConvId).text.trim() : '';
      await sendAttachmentsBatch(targetConvId, [targetItem], content);
    },
    [conversationId, sendAttachmentsBatch],
  );

  const handleSendMessage = useCallback(async () => {
    const targetConvId = conversationId;
    if (!targetConvId) return;

    const draftEntry = getConversationDraft(targetConvId);
    const content = draftEntry.text.trim();
    const queuedItems = getPendingAttachmentsForConversation(targetConvId);
    if (!content && queuedItems.length === 0) return;

    if (queuedItems.length > 0) {
      await sendAttachmentsBatch(targetConvId, queuedItems, content);
      return;
    }

    // Zero-latency text send: clear draft + quote immediately and dispatch
    // sequentially through the per-conversation FIFO burst queue with ZERO RTT lock.
    const quotedReply = draftEntry.replyTo;
    draftRef.current = '';
    clearConversationDraft(targetConvId);
    setSendErrorByConversation((prev) => {
      if (!prev[targetConvId]) return prev;
      const next = { ...prev };
      delete next[targetConvId];
      return next;
    });
    onSendCommitted(false);
    onBeforeSend();

    void chatTextSendQueue
      .enqueue(targetConvId, () =>
        sendMessage(
          targetConvId,
          content,
          undefined,
          quotedReply
            ? {
                replyToMessageId: quotedReply.id,
                replyTo: quotedReply,
              }
            : undefined,
        ),
      )
      .catch(() => {
        // Failed text messages remain visible as failed bubbles with 1-click Retry
        // inside the thread so the user's new draft in the composer is never overwritten.
      });
  }, [
    conversationId,
    draftRef,
    onBeforeSend,
    onSendCommitted,
    sendAttachmentsBatch,
    sendMessage,
    setSendErrorByConversation,
  ]);

  return {
    cooldownRemainingMs,
    cooldownTotalMs,
    handleSelectSticker,
    handleSendMessage,
    handleRetryAttachmentFile,
  };
}
