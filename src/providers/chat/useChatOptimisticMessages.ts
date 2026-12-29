import type { MutableRefObject } from 'react';
import { useCallback, useRef } from 'react';

import type { PendingOptimisticSticker, PendingOptimisticText } from './types';

import type { IChatMessage } from '@/types/model/chat';

interface UseChatOptimisticMessagesParams {
  currentUserIdRef: MutableRefObject<string>;
  currentUsernameRef: MutableRefObject<string>;
  messagesByConversationRef: MutableRefObject<Record<string, IChatMessage[]>>;
}

export function useChatOptimisticMessages({
  currentUserIdRef,
  currentUsernameRef,
  messagesByConversationRef,
}: UseChatOptimisticMessagesParams) {
  const optimisticStickerSeqRef = useRef<number>(0);
  const optimisticTextSeqRef = useRef<number>(0);
  const lastOptimisticTimestampRef = useRef<number>(0);
  const pendingOptimisticStickersRef = useRef<
    Map<string, PendingOptimisticSticker>
  >(new Map());
  const pendingOptimisticTextsRef = useRef<Map<string, PendingOptimisticText>>(
    new Map(),
  );
  const reconciledStickerMessageIdsRef = useRef<Set<string>>(new Set());
  const reconciledTextMessageIdsRef = useRef<Set<string>>(new Set());

  const rememberReconciledStickerMessageId = useCallback(
    (messageId: string) => {
      const set = reconciledStickerMessageIdsRef.current;
      set.add(messageId);
      if (set.size > 100) {
        const oldest = set.values().next().value;
        if (oldest) {
          set.delete(oldest);
        }
      }
    },
    [],
  );

  const rememberReconciledTextMessageId = useCallback((messageId: string) => {
    const set = reconciledTextMessageIdsRef.current;
    set.add(messageId);
    if (set.size > 100) {
      const oldest = set.values().next().value;
      if (oldest) {
        set.delete(oldest);
      }
    }
  }, []);

  const isIncomingFromCurrentUser = useCallback(
    (msg: IChatMessage) => {
      if (currentUserIdRef.current && msg.sender?.id) {
        return msg.sender.id === currentUserIdRef.current;
      }
      if (currentUsernameRef.current && msg.sender?.username) {
        return msg.sender.username === currentUsernameRef.current;
      }
      return false;
    },
    [currentUserIdRef, currentUsernameRef],
  );

  const claimOptimisticStickerForIncoming = useCallback(
    (
      conversationId: string,
      incomingMsg: IChatMessage,
      opts?: { requireRecentTimestamp?: boolean },
    ): string | null => {
      if (
        !incomingMsg?.id ||
        !incomingMsg.sticker?.packId ||
        !incomingMsg.sticker?.id
      ) {
        return null;
      }
      if (reconciledStickerMessageIdsRef.current.has(incomingMsg.id)) {
        return null;
      }
      const currentList =
        messagesByConversationRef.current[conversationId] || [];
      if (currentList.some((m) => m.id === incomingMsg.id)) {
        return null;
      }
      if (!isIncomingFromCurrentUser(incomingMsg)) {
        return null;
      }

      const incomingCreatedAtMs = new Date(incomingMsg.createdAt).getTime();
      const incomingReplyId =
        incomingMsg.replyToMessageId || incomingMsg.replyTo?.id || null;

      for (const [optId, pending] of Array.from(
        pendingOptimisticStickersRef.current.entries(),
      )) {
        if (
          pending.conversationId !== conversationId ||
          pending.packId !== incomingMsg.sticker.packId ||
          pending.stickerId !== incomingMsg.sticker.id ||
          (pending.replyToMessageId !== null &&
            incomingReplyId !== null &&
            pending.replyToMessageId !== incomingReplyId)
        ) {
          continue;
        }
        if (
          opts?.requireRecentTimestamp &&
          Number.isFinite(incomingCreatedAtMs) &&
          incomingCreatedAtMs < pending.createdAtMs - 30_000
        ) {
          continue;
        }
        pendingOptimisticStickersRef.current.delete(optId);
        rememberReconciledStickerMessageId(incomingMsg.id);
        return optId;
      }
      return null;
    },
    [
      isIncomingFromCurrentUser,
      messagesByConversationRef,
      rememberReconciledStickerMessageId,
    ],
  );

  const claimOptimisticTextForIncoming = useCallback(
    (
      conversationId: string,
      incomingMsg: IChatMessage,
      opts?: { requireRecentTimestamp?: boolean },
    ): string | null => {
      if (
        !incomingMsg?.id ||
        incomingMsg.sticker ||
        incomingMsg.sharedPost ||
        (Array.isArray(incomingMsg.attachments) &&
          incomingMsg.attachments.length > 0)
      ) {
        return null;
      }
      const trimmedIncoming = (incomingMsg.content || '').trim();
      if (!trimmedIncoming) {
        return null;
      }
      if (reconciledTextMessageIdsRef.current.has(incomingMsg.id)) {
        return null;
      }
      const currentList =
        messagesByConversationRef.current[conversationId] || [];
      if (currentList.some((m) => m.id === incomingMsg.id)) {
        return null;
      }
      if (!isIncomingFromCurrentUser(incomingMsg)) {
        return null;
      }

      const incomingCreatedAtMs = new Date(incomingMsg.createdAt).getTime();
      const incomingReplyId =
        incomingMsg.replyToMessageId || incomingMsg.replyTo?.id || null;

      for (const [optId, pending] of Array.from(
        pendingOptimisticTextsRef.current.entries(),
      )) {
        if (
          pending.conversationId !== conversationId ||
          pending.content !== trimmedIncoming ||
          (pending.replyToMessageId !== null &&
            incomingReplyId !== null &&
            pending.replyToMessageId !== incomingReplyId)
        ) {
          continue;
        }
        if (
          opts?.requireRecentTimestamp &&
          Number.isFinite(incomingCreatedAtMs) &&
          incomingCreatedAtMs < pending.createdAtMs - 30_000
        ) {
          continue;
        }
        pendingOptimisticTextsRef.current.delete(optId);
        rememberReconciledTextMessageId(incomingMsg.id);
        return optId;
      }
      return null;
    },
    [
      isIncomingFromCurrentUser,
      messagesByConversationRef,
      rememberReconciledTextMessageId,
    ],
  );

  const resetOptimisticTracking = useCallback(() => {
    pendingOptimisticStickersRef.current.clear();
    pendingOptimisticTextsRef.current.clear();
    reconciledStickerMessageIdsRef.current.clear();
    reconciledTextMessageIdsRef.current.clear();
    lastOptimisticTimestampRef.current = 0;
  }, []);

  return {
    optimisticStickerSeqRef,
    optimisticTextSeqRef,
    lastOptimisticTimestampRef,
    pendingOptimisticStickersRef,
    pendingOptimisticTextsRef,
    rememberReconciledStickerMessageId,
    rememberReconciledTextMessageId,
    claimOptimisticStickerForIncoming,
    claimOptimisticTextForIncoming,
    resetOptimisticTracking,
  };
}
