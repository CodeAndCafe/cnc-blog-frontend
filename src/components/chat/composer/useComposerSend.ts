'use client';

import type React from 'react';
import { useCallback } from 'react';

import {
  extractStickerRateLimit,
  STICKER_COOLDOWN_MS,
  useStickerCooldown,
} from '@/lib/chat-stickers';
import { useTranslation } from '@/lib/i18n/engine';

import type {
  IPendingChatAttachment,
  PendingAttachmentStatus,
} from '@/components/chat/ChatAttachmentComposerStrip';
import type { IComposerSelectionRange } from '@/components/chat/chatComposerHelpers';
import type { ChatComposerProps } from '@/components/chat/composer/types';

import { isApiError } from '@/utils/error';

import type { IChatReplyPreview, IChatSticker } from '@/types/model/chat';

export interface UseComposerSendParams {
  conversationId: string | null;
  draftsRef: React.MutableRefObject<Record<string, string>>;
  setDraftsByConversation: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
  replyToRef: React.MutableRefObject<Record<string, IChatReplyPreview | null>>;
  setReplyToByConversation: React.Dispatch<
    React.SetStateAction<Record<string, IChatReplyPreview | null>>
  >;
  pendingFilesRef: React.MutableRefObject<
    Record<string, IPendingChatAttachment[]>
  >;
  selectionRangeRef: React.MutableRefObject<IComposerSelectionRange | null>;
  sendingConversationsRef: React.MutableRefObject<Set<string>>;
  setSendingByConversation: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  setSendErrorByConversation: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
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
}

export interface UseComposerSendResult {
  cooldownRemainingMs: number;
  cooldownTotalMs: number;
  handleSelectSticker: (sticker: IChatSticker) => Promise<void>;
  handleSendMessage: () => Promise<void>;
}

export function useComposerSend({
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
          startCooldown(Math.max(STICKER_COOLDOWN_MS, rateLimit.retryAfterMs));
        }
      }
    },
    [
      conversationId,
      isCoolingDownNow,
      onBeforeSend,
      replyToRef,
      sendStickerMessage,
      setReplyToByConversation,
      startCooldown,
    ],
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
            onUploadProgress: (percent) => {
              setUploadProgress(targetConvId, percent);
            },
          },
        );

        if (!res || !res.message) {
          markAttachmentsStatus(targetConvId, uploadedIds, 'error');
          setSendErrorByConversation((prev) => ({
            ...prev,
            [targetConvId]: t('chat.attachmentSendFailed'),
          }));
        } else {
          clearUploadedAttachments(targetConvId, queuedItems, uploadedIds);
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
        markAttachmentsStatus(targetConvId, uploadedIds, 'error');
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
        clearUploadProgress(targetConvId);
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
          prev[targetConvId] ? prev : { ...prev, [targetConvId]: quotedReply },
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
  }, [
    clearUploadProgress,
    clearUploadedAttachments,
    conversationId,
    draftsRef,
    markAttachmentsStatus,
    onBeforeSend,
    pendingFilesRef,
    replyToRef,
    selectionRangeRef,
    sendAttachmentsMessage,
    sendMessage,
    sendingConversationsRef,
    setDraftsByConversation,
    setReplyToByConversation,
    setSendErrorByConversation,
    setSendingByConversation,
    setUploadProgress,
    t,
  ]);

  return {
    cooldownRemainingMs,
    cooldownTotalMs,
    handleSelectSticker,
    handleSendMessage,
  };
}
