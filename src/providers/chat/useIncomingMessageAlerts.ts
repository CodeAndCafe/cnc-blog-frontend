import { type MutableRefObject, useCallback, useEffect } from 'react';

import {
  announceActiveTab,
  closeBrowserNotifications,
  isSiteInUse,
  onPageActive,
  showBrowserNotification,
  useBrowserNotificationState,
} from '@/lib/browser-notifications';
import { getSiteNoticeStrings } from '@/lib/site-notice/strings';

import { resolveMediaUrl } from '@/utils/media-url';

import { getIncomingMessagePreview } from './helpers';
import type { ChatTranslateFn } from './types';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

const MESSAGE_TAG_PREFIX = 'chat-';

export interface UseIncomingMessageAlertsParams {
  tRef: MutableRefObject<ChatTranslateFn>;
  activeLangRef: MutableRefObject<string>;
  currentUserIdRef: MutableRefObject<string>;
  conversationsRef: MutableRefObject<IChatConversation[]>;
  openConversationRef: MutableRefObject<(conversationId: string) => void>;
}

export type AnnounceIncomingMessage = (
  message: IChatMessage,
  conversation?: IChatConversation,
) => void;

/** Shows a browser notification for a new message while the site is not in use. */
export function useIncomingMessageAlerts({
  tRef,
  activeLangRef,
  currentUserIdRef,
  conversationsRef,
  openConversationRef,
}: UseIncomingMessageAlertsParams): AnnounceIncomingMessage {
  const isOn = useBrowserNotificationState() === 'on';

  useEffect(() => {
    if (!isOn) return;
    const stopAnnouncing = announceActiveTab();
    const stopListening = onPageActive(() =>
      closeBrowserNotifications(MESSAGE_TAG_PREFIX),
    );
    return () => {
      stopAnnouncing();
      stopListening();
    };
  }, [isOn]);

  return useCallback(
    (message, updatedConversation) => {
      const ownId = currentUserIdRef.current;
      if (!isOn || (ownId && message.sender?.id === ownId)) return;

      const { conversationId, sender } = message;
      const conversation =
        updatedConversation ??
        conversationsRef.current.find((item) => item.id === conversationId);
      const senderName =
        sender?.nickname?.trim() ||
        sender?.fullName ||
        sender?.username ||
        tRef.current('chat.memberFallback');
      const preview =
        getIncomingMessagePreview(
          message,
          tRef.current,
          activeLangRef.current,
        ) || getSiteNoticeStrings(activeLangRef.current).attachment;
      const isGroup = conversation?.kind === 'group';

      void isSiteInUse().then((inUse) => {
        if (inUse) return;
        showBrowserNotification({
          tag: `${MESSAGE_TAG_PREFIX}${conversationId}`,
          title: isGroup
            ? conversation.title || tRef.current('chat.groupChatFallback')
            : senderName,
          body: isGroup ? `${senderName}: ${preview}` : preview,
          icon: resolveMediaUrl(
            isGroup ? conversation.avatarUrl : sender?.avatarUrl,
          ),
          onOpen: () => openConversationRef.current(conversationId),
        });
      });
    },
    [
      activeLangRef,
      conversationsRef,
      currentUserIdRef,
      isOn,
      openConversationRef,
      tRef,
    ],
  );
}
