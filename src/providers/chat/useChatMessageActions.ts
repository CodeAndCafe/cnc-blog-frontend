import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { useCallback } from 'react';

import {
  extractStickerRateLimit,
  findStickerById,
  getLocalizedStickerLabel,
  isOptimisticChatMessageId,
  OPTIMISTIC_STICKER_ID_PREFIX,
  OPTIMISTIC_TEXT_ID_PREFIX,
  recordRecentSticker,
} from '@/lib/chat-stickers';

import {
  mergeMessagesDeduped,
  upsertConversations,
} from '@/components/chat/chatHelpers';

import {
  sendChatMessageRequest,
  toggleChatMessageReactionRequest,
  uploadChatAttachmentsRequest,
} from '@/requests/chat';
import { isApiError } from '@/utils/error';

import {
  applyOptimisticConversationPreview,
  applyOptimisticReactionToggle,
  buildOptimisticSender,
  patchMessageReactionsInMap,
  removeMessageFromConversationMap,
  replaceOptimisticMessage,
  rollbackOptimisticConversationPreview,
} from './helpers';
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
          setMessagesByConversation((prev) =>
            removeMessageFromConversationMap(
              prev,
              conversationId,
              optimisticId,
            ),
          );
        }

        return res;
      } catch (error: unknown) {
        pendingOptimisticTextsRef.current.delete(optimisticId);

        if (sessionEpochRef.current === epoch) {
          setMessagesByConversation((prev) =>
            removeMessageFromConversationMap(
              prev,
              conversationId,
              optimisticId,
            ),
          );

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
      const resolvedSticker: IChatSticker | null =
        typeof stickerOrPackId === 'string'
          ? findStickerById(stickerOrPackId, stickerId || '')
          : stickerOrPackId;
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
      recordRecentSticker(packId, normalizedStickerId);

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
            label: getLocalizedStickerLabel(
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

          const rateLimit = extractStickerRateLimit(error);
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

  return {
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
  };
}
