import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { useCallback } from 'react';

import {
  extractStickerRateLimitLite,
  getLocalizedStickerLabelLite,
  isOptimisticChatMessageId,
  OPTIMISTIC_STICKER_ID_PREFIX,
  OPTIMISTIC_TEXT_ID_PREFIX,
  recordRecentStickerLite,
} from '@/components/chat/shared/stickerLite';

import {
  sendChatMessageRequest,
  toggleChatMessageReactionRequest,
  uploadChatAttachmentsRequest,
} from '@/requests/chat';
import { isApiError } from '@/utils/error';

import {
  patchMessageReactionsInMap,
  replaceOptimisticMessage,
} from './helpers';
import {
  applyOptimisticConversationPreview,
  applyOptimisticReactionToggle,
  buildOptimisticSender,
  removeMessageFromConversationMap,
  rollbackOptimisticConversationPreview,
} from './interactiveHelpers';
import {
  mergeMessagesDeduped,
  upsertConversations,
} from './runtimeHelpers';
import type {
  ChatTranslateFn,
  PendingOptimisticSticker,
  PendingOptimisticText,
} from './types';

import type {
  IChatConversation,
  IChatMessage,
  IChatReplyPreview,
  IChatSticker,
  ISendChatMessageResponse,
  ISendChatReplyOptions,
  IToggleChatReactionResponse,
  IUploadChatAttachmentsResponse,
} from '@/types/model/chat';

interface UseChatMessageActionsParams {
  tRef: MutableRefObject<ChatTranslateFn>;
  activeLangRef: MutableRefObject<string>;
  tokenRef: MutableRefObject<string>;
  sessionEpochRef: MutableRefObject<number>;
  currentUserIdRef: MutableRefObject<string>;
  currentUsernameRef: MutableRefObject<string>;
  conversationsRef: MutableRefObject<IChatConversation[]>;
  messagesByConversationRef: MutableRefObject<Record<string, IChatMessage[]>>;
  reactionReqSeqRef: MutableRefObject<Map<string, number>>;
  optimisticStickerSeqRef: MutableRefObject<number>;
  optimisticTextSeqRef: MutableRefObject<number>;
  lastOptimisticTimestampRef: MutableRefObject<number>;
  pendingOptimisticStickersRef: MutableRefObject<
    Map<string, PendingOptimisticSticker>
  >;
  pendingOptimisticTextsRef: MutableRefObject<
    Map<string, PendingOptimisticText>
  >;
  setMessagesByConversation: Dispatch<
    SetStateAction<Record<string, IChatMessage[]>>
  >;
  updateConversations: (
    updater: (prev: IChatConversation[]) => IChatConversation[],
  ) => IChatConversation[];
  rememberReconciledTextMessageId: (messageId: string) => void;
  rememberReconciledStickerMessageId: (messageId: string) => void;
  showNotice: (message: string) => void;
}

export function useChatMessageActions({
  tRef,
  activeLangRef,
  tokenRef,
  sessionEpochRef,
  currentUserIdRef,
  currentUsernameRef,
  conversationsRef,
  messagesByConversationRef,
  reactionReqSeqRef,
  optimisticStickerSeqRef,
  optimisticTextSeqRef,
  lastOptimisticTimestampRef,
  pendingOptimisticStickersRef,
  pendingOptimisticTextsRef,
  setMessagesByConversation,
  updateConversations,
  rememberReconciledTextMessageId,
  rememberReconciledStickerMessageId,
  showNotice,
}: UseChatMessageActionsParams) {
  const sendMessage = useCallback(
    async (
      conversationId: string,
      content: string,
      sharedPostRef?: string,
      opts?: ISendChatReplyOptions,
    ): Promise<ISendChatMessageResponse | null> => {
      if (!tokenRef.current || !conversationId) return null;
      const trimmed = content.trim();
      if (!trimmed && !sharedPostRef) return null;

      const replyToMessageId =
        (opts?.replyToMessageId || opts?.replyTo?.id || '').trim() || undefined;
      const replyPreview = opts?.replyTo ?? null;

      if (sharedPostRef) {
        const res = await sendChatMessageRequest(conversationId, {
          ...(trimmed ? { content: trimmed } : {}),
          sharedPostRef,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        });

        if (res?.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [res.conversation]),
          );
        }
        if (res?.message) {
          const hydratedMsg: IChatMessage =
            !res.message.replyTo && replyPreview
              ? {
                  ...res.message,
                  replyTo: replyPreview,
                  replyToMessageId:
                    res.message.replyToMessageId ?? replyToMessageId ?? null,
                }
              : res.message;
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: mergeMessagesDeduped(prev[conversationId] || [], [
              hydratedMsg,
            ]),
          }));
        }

        return res;
      }

      const epoch = sessionEpochRef.current;
      const nowMs = Date.now();
      const existingMsgs =
        messagesByConversationRef.current[conversationId] || [];
      const lastExisting = existingMsgs[existingMsgs.length - 1];
      const lastExistingMs = lastExisting
        ? new Date(lastExisting.createdAt).getTime()
        : 0;
      const optimisticTimestampMs = Math.max(
        nowMs,
        Number.isFinite(lastExistingMs) ? lastExistingMs + 1 : 0,
        lastOptimisticTimestampRef.current + 1,
      );
      lastOptimisticTimestampRef.current = optimisticTimestampMs;
      const optimisticCreatedAt = new Date(optimisticTimestampMs).toISOString();
      optimisticTextSeqRef.current += 1;
      const optimisticId = `${OPTIMISTIC_TEXT_ID_PREFIX}${nowMs}-${optimisticTextSeqRef.current}`;

      const existingConv =
        conversationsRef.current.find((c) => c.id === conversationId) || null;
      const prevConvSnapshot = existingConv;

      const optimisticMessage: IChatMessage = {
        id: optimisticId,
        clientKey: optimisticId,
        sendStatus: 'pending',
        retryPayload: {
          content: trimmed,
          replyToMessageId: replyToMessageId ?? null,
          replyTo: replyPreview,
        },
        conversationId,
        sender: buildOptimisticSender(
          existingConv,
          currentUserIdRef.current,
          currentUsernameRef.current,
        ),
        content: trimmed,
        messageType: 'text',
        attachments: [],
        reactions: [],
        ...(replyToMessageId ? { replyToMessageId } : {}),
        ...(replyPreview ? { replyTo: replyPreview } : {}),
        createdAt: optimisticCreatedAt,
      };

      pendingOptimisticTextsRef.current.set(optimisticId, {
        optimisticId,
        conversationId,
        content: trimmed,
        replyToMessageId: replyToMessageId ?? null,
        createdAtMs: nowMs,
      });

      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: [...(prev[conversationId] || []), optimisticMessage],
      }));

      if (existingConv) {
        updateConversations((prev) =>
          applyOptimisticConversationPreview(
            prev,
            conversationId,
            trimmed,
            currentUserIdRef.current,
            optimisticCreatedAt,
          ),
        );
      }

      try {
        const res = await sendChatMessageRequest(conversationId, {
          content: trimmed,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        });

        pendingOptimisticTextsRef.current.delete(optimisticId);

        if (sessionEpochRef.current !== epoch) {
          return null;
        }

        if (res?.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [res.conversation]),
          );
        }
        if (res?.message) {
          if (res.message.id) {
            rememberReconciledTextMessageId(res.message.id);
          }
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: replaceOptimisticMessage(
              prev[conversationId] || [],
              optimisticId,
              res.message,
              {
                replyToMessageId: replyToMessageId ?? null,
                replyTo: replyPreview,
              },
            ),
          }));
        } else {
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).map((m) =>
              m.id === optimisticId
                ? {
                    ...m,
                    sendStatus: 'failed',
                    sendError: tRef.current('chat.sendFailed'),
                  }
                : m,
            ),
          }));
        }

        return res;
      } catch (error: unknown) {
        pendingOptimisticTextsRef.current.delete(optimisticId);

        if (sessionEpochRef.current === epoch) {
          const errMessage =
            isApiError(error) && error.message.trim()
              ? error.message.trim()
              : tRef.current('chat.sendFailed');
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).map((m) =>
              m.id === optimisticId
                ? {
                    ...m,
                    sendStatus: 'failed',
                    sendError: errMessage,
                  }
                : m,
            ),
          }));

          if (prevConvSnapshot) {
            updateConversations((prev) =>
              rollbackOptimisticConversationPreview(
                prev,
                conversationId,
                optimisticCreatedAt,
                prevConvSnapshot,
              ),
            );
          }
        }
        throw error;
      }
    },
    [
      conversationsRef,
      currentUserIdRef,
      currentUsernameRef,
      lastOptimisticTimestampRef,
      messagesByConversationRef,
      optimisticTextSeqRef,
      pendingOptimisticTextsRef,
      rememberReconciledTextMessageId,
      sessionEpochRef,
      setMessagesByConversation,
      tRef,
      tokenRef,
      updateConversations,
    ],
  );

  const sendStickerMessage = useCallback(
    async (
      conversationId: string,
      stickerOrPackId: IChatSticker | string,
      stickerId?: string,
      opts?: ISendChatReplyOptions,
    ): Promise<ISendChatMessageResponse | null> => {
      let resolvedSticker: IChatSticker | null =
        typeof stickerOrPackId === 'string' ? null : stickerOrPackId;
      if (typeof stickerOrPackId === 'string') {
        const { findStickerById } = await import('@/lib/chat-stickers');
        resolvedSticker = findStickerById(stickerOrPackId, stickerId || '');
      }
      const packId = (
        typeof stickerOrPackId === 'string'
          ? stickerOrPackId
          : stickerOrPackId?.packId || ''
      ).trim();
      const normalizedStickerId = (
        typeof stickerOrPackId === 'string'
          ? stickerId || ''
          : stickerOrPackId?.id || ''
      ).trim();
      const replyToMessageId =
        (opts?.replyToMessageId || opts?.replyTo?.id || '').trim() || undefined;
      const replyPreview = opts?.replyTo ?? null;

      if (
        !tokenRef.current ||
        !conversationId ||
        !packId ||
        !normalizedStickerId
      ) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      recordRecentStickerLite(packId, normalizedStickerId);

      let optimisticId: string | null = null;
      let optimisticCreatedAt: string | null = null;
      let prevConvSnapshot: IChatConversation | null = null;

      if (resolvedSticker) {
        const nowMs = Date.now();
        const existingMsgs =
          messagesByConversationRef.current[conversationId] || [];
        const lastExisting = existingMsgs[existingMsgs.length - 1];
        const lastExistingMs = lastExisting
          ? new Date(lastExisting.createdAt).getTime()
          : 0;
        const optimisticTimestampMs = Math.max(
          nowMs,
          Number.isFinite(lastExistingMs) ? lastExistingMs + 1 : 0,
          lastOptimisticTimestampRef.current + 1,
        );
        lastOptimisticTimestampRef.current = optimisticTimestampMs;
        optimisticCreatedAt = new Date(optimisticTimestampMs).toISOString();
        optimisticStickerSeqRef.current += 1;
        optimisticId = `${OPTIMISTIC_STICKER_ID_PREFIX}${nowMs}-${optimisticStickerSeqRef.current}`;

        const existingConv =
          conversationsRef.current.find((c) => c.id === conversationId) || null;
        prevConvSnapshot = existingConv;

        const optimisticMessage: IChatMessage = {
          id: optimisticId,
          clientKey: optimisticId,
          conversationId,
          sender: buildOptimisticSender(
            existingConv,
            currentUserIdRef.current,
            currentUsernameRef.current,
          ),
          content: '',
          messageType: 'sticker',
          sticker: resolvedSticker,
          attachments: [],
          reactions: [],
          ...(replyToMessageId ? { replyToMessageId } : {}),
          ...(replyPreview ? { replyTo: replyPreview } : {}),
          createdAt: optimisticCreatedAt,
        };

        pendingOptimisticStickersRef.current.set(optimisticId, {
          optimisticId,
          conversationId,
          packId,
          stickerId: normalizedStickerId,
          replyToMessageId: replyToMessageId ?? null,
          createdAtMs: nowMs,
        });

        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: [
            ...(prev[conversationId] || []),
            optimisticMessage,
          ],
        }));

        if (existingConv) {
          const preview = tRef.current('chat.stickerPreviewWithLabel', {
            label: getLocalizedStickerLabelLite(
              resolvedSticker,
              activeLangRef.current,
            ),
          });
          const nextCreatedAt = optimisticCreatedAt;
          updateConversations((prev) =>
            applyOptimisticConversationPreview(
              prev,
              conversationId,
              preview,
              currentUserIdRef.current,
              nextCreatedAt,
            ),
          );
        }
      }

      try {
        const res = await sendChatMessageRequest(conversationId, {
          stickerPackId: packId,
          stickerId: normalizedStickerId,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        });

        if (optimisticId) {
          pendingOptimisticStickersRef.current.delete(optimisticId);
        }

        if (sessionEpochRef.current !== epoch) {
          return null;
        }

        if (res?.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [res.conversation]),
          );
        }

        if (res?.message) {
          if (res.message.id) {
            rememberReconciledStickerMessageId(res.message.id);
          }
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: replaceOptimisticMessage(
              prev[conversationId] || [],
              optimisticId,
              res.message,
              {
                replyToMessageId: replyToMessageId ?? null,
                replyTo: replyPreview,
              },
            ),
          }));
        } else if (optimisticId) {
          const failedOptId = optimisticId;
          setMessagesByConversation((prev) =>
            removeMessageFromConversationMap(prev, conversationId, failedOptId),
          );
        }

        return res;
      } catch (error: unknown) {
        if (optimisticId) {
          pendingOptimisticStickersRef.current.delete(optimisticId);
        }

        if (sessionEpochRef.current === epoch) {
          if (optimisticId) {
            const failedOptId = optimisticId;
            setMessagesByConversation((prev) =>
              removeMessageFromConversationMap(
                prev,
                conversationId,
                failedOptId,
              ),
            );
          }

          if (prevConvSnapshot && optimisticCreatedAt) {
            const snap = prevConvSnapshot;
            const optTime = optimisticCreatedAt;
            updateConversations((prev) =>
              rollbackOptimisticConversationPreview(
                prev,
                conversationId,
                optTime,
                snap,
              ),
            );
          }

          const rateLimit = extractStickerRateLimitLite(error);
          if (rateLimit.isRateLimited) {
            const seconds = Math.max(
              1,
              Math.ceil(rateLimit.retryAfterMs / 1000),
            );
            showNotice(
              tRef.current('chat.stickerRateLimitedToast', { seconds }),
            );
          } else {
            const msg =
              isApiError(error) && error.message.trim()
                ? error.message.trim()
                : tRef.current('chat.stickerSendFailed');
            showNotice(msg);
          }
        }
        throw error;
      }
    },
    [
      activeLangRef,
      conversationsRef,
      currentUserIdRef,
      currentUsernameRef,
      lastOptimisticTimestampRef,
      messagesByConversationRef,
      optimisticStickerSeqRef,
      pendingOptimisticStickersRef,
      rememberReconciledStickerMessageId,
      sessionEpochRef,
      setMessagesByConversation,
      showNotice,
      tRef,
      tokenRef,
      updateConversations,
    ],
  );

  const sendAttachmentsMessage = useCallback(
    async (
      conversationId: string,
      files: File[],
      opts?: {
        content?: string;
        replyToMessageId?: string | null;
        replyTo?: IChatReplyPreview | null;
        onUploadProgress?: (percent: number) => void;
        signal?: AbortSignal;
      },
    ): Promise<IUploadChatAttachmentsResponse | null> => {
      if (!tokenRef.current || !conversationId || files.length === 0) {
        return null;
      }

      const replyToMessageId =
        (opts?.replyToMessageId || opts?.replyTo?.id || '').trim() || undefined;
      const replyPreview = opts?.replyTo ?? null;

      const res = await uploadChatAttachmentsRequest(conversationId, files, {
        content: opts?.content,
        replyToMessageId,
        onUploadProgress: opts?.onUploadProgress,
        signal: opts?.signal,
      });

      if (res?.conversation) {
        updateConversations((prev) =>
          upsertConversations(prev, [res.conversation]),
        );
      }
      if (res?.message) {
        const withAttachments: IChatMessage =
          !res.message.attachments?.length && res.attachments?.length
            ? { ...res.message, attachments: res.attachments }
            : res.message;
        const mergedMessage: IChatMessage =
          !withAttachments.replyTo && replyPreview
            ? {
                ...withAttachments,
                replyTo: replyPreview,
                replyToMessageId:
                  withAttachments.replyToMessageId ?? replyToMessageId ?? null,
              }
            : withAttachments;
        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: mergeMessagesDeduped(prev[conversationId] || [], [
            mergedMessage,
          ]),
        }));
      }

      return res;
    },
    [setMessagesByConversation, tokenRef, updateConversations],
  );

  const toggleMessageReaction = useCallback(
    async (
      conversationId: string,
      messageId: string,
      emoji: string,
    ): Promise<IToggleChatReactionResponse | null> => {
      const trimmedEmoji = emoji.trim();
      if (
        !tokenRef.current ||
        !conversationId ||
        !messageId ||
        !trimmedEmoji ||
        isOptimisticChatMessageId(messageId)
      ) {
        return null;
      }

      const epoch = sessionEpochRef.current;
      const reqSeq = (reactionReqSeqRef.current.get(messageId) || 0) + 1;
      reactionReqSeqRef.current.set(messageId, reqSeq);

      const currentList =
        messagesByConversationRef.current[conversationId] || [];
      const targetMsg = currentList.find((msg) => msg.id === messageId);
      const prevReactions = targetMsg?.reactions;
      const optimisticReactions = applyOptimisticReactionToggle(
        prevReactions,
        trimmedEmoji,
        currentUserIdRef.current,
      );

      setMessagesByConversation((prev) =>
        patchMessageReactionsInMap(
          prev,
          conversationId,
          messageId,
          optimisticReactions,
        ),
      );

      try {
        const res = await toggleChatMessageReactionRequest(
          messageId,
          trimmedEmoji,
        );
        if (sessionEpochRef.current !== epoch) {
          return null;
        }
        if (
          reactionReqSeqRef.current.get(messageId) === reqSeq &&
          Array.isArray(res?.reactions)
        ) {
          const reconciledReactions = res.reactions;
          setMessagesByConversation((prev) =>
            patchMessageReactionsInMap(
              prev,
              conversationId,
              messageId,
              reconciledReactions,
            ),
          );
        }
        return res;
      } catch (error: unknown) {
        if (
          sessionEpochRef.current === epoch &&
          reactionReqSeqRef.current.get(messageId) === reqSeq
        ) {
          setMessagesByConversation((prev) =>
            patchMessageReactionsInMap(
              prev,
              conversationId,
              messageId,
              prevReactions,
            ),
          );
          const errMessage =
            isApiError(error) && error.message.trim()
              ? error.message.trim()
              : tRef.current('chat.reactionFailed');
          showNotice(errMessage);
        }
        return null;
      }
    },
    [
      currentUserIdRef,
      messagesByConversationRef,
      reactionReqSeqRef,
      sessionEpochRef,
      setMessagesByConversation,
      showNotice,
      tRef,
      tokenRef,
    ],
  );

  const dismissFailedMessage = useCallback(
    (conversationId: string, optimisticId: string) => {
      if (!conversationId || !optimisticId) return;
      pendingOptimisticTextsRef.current.delete(optimisticId);
      setMessagesByConversation((prev) =>
        removeMessageFromConversationMap(prev, conversationId, optimisticId),
      );
    },
    [pendingOptimisticTextsRef, setMessagesByConversation],
  );

  const retryFailedMessage = useCallback(
    async (conversationId: string, optimisticId: string) => {
      if (!tokenRef.current || !conversationId || !optimisticId) return;
      const list = messagesByConversationRef.current[conversationId] || [];
      const failedMsg = list.find((m) => m.id === optimisticId);
      if (!failedMsg) return;

      const content = (
        failedMsg.retryPayload?.content ??
        failedMsg.content ??
        ''
      ).trim();
      if (!content) return;

      const replyToMessageId =
        (
          failedMsg.retryPayload?.replyToMessageId ||
          failedMsg.replyToMessageId ||
          failedMsg.replyTo?.id ||
          ''
        ).trim() || undefined;
      const replyPreview =
        failedMsg.retryPayload?.replyTo ?? failedMsg.replyTo ?? null;
      const epoch = sessionEpochRef.current;

      pendingOptimisticTextsRef.current.set(optimisticId, {
        optimisticId,
        conversationId,
        content,
        replyToMessageId: replyToMessageId ?? null,
        createdAtMs: Date.now(),
      });

      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] || []).map((m) =>
          m.id === optimisticId
            ? { ...m, sendStatus: 'pending', sendError: undefined }
            : m,
        ),
      }));

      try {
        const res = await sendChatMessageRequest(conversationId, {
          content,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        });
        pendingOptimisticTextsRef.current.delete(optimisticId);
        if (sessionEpochRef.current !== epoch) return;

        if (res?.conversation) {
          updateConversations((prev) =>
            upsertConversations(prev, [res.conversation]),
          );
        }
        if (res?.message) {
          if (res.message.id) {
            rememberReconciledTextMessageId(res.message.id);
          }
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: replaceOptimisticMessage(
              prev[conversationId] || [],
              optimisticId,
              res.message,
              {
                replyToMessageId: replyToMessageId ?? null,
                replyTo: replyPreview,
              },
            ),
          }));
        } else {
          setMessagesByConversation((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).map((m) =>
              m.id === optimisticId
                ? {
                    ...m,
                    sendStatus: 'failed',
                    sendError: tRef.current('chat.sendFailed'),
                  }
                : m,
            ),
          }));
        }
      } catch (error: unknown) {
        pendingOptimisticTextsRef.current.delete(optimisticId);
        if (sessionEpochRef.current !== epoch) return;
        const errMessage =
          isApiError(error) && error.message.trim()
            ? error.message.trim()
            : tRef.current('chat.sendFailed');
        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || []).map((m) =>
            m.id === optimisticId
              ? { ...m, sendStatus: 'failed', sendError: errMessage }
              : m,
          ),
        }));
      }
    },
    [
      messagesByConversationRef,
      pendingOptimisticTextsRef,
      rememberReconciledTextMessageId,
      sessionEpochRef,
      setMessagesByConversation,
      tRef,
      tokenRef,
      updateConversations,
    ],
  );

  return {
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    retryFailedMessage,
    dismissFailedMessage,
  };
}
