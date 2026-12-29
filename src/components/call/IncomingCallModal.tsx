'use client';

import { Phone, PhoneOff, Users, Video } from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';
import { getMemberDisplayName } from '@/components/chat/chatHelpers';

import { useCallActions, useCallDirectory } from '@/providers/CallProvider';
import { useChatStore } from '@/providers/ChatProvider';

const IncomingCallModal = React.memo(function IncomingCallModal() {
  const { t } = useTranslation();
  const { incomingCall, isBusyStarting } = useCallDirectory();
  const { acceptIncomingCall, declineIncomingCall } = useCallActions();
  const { conversations } = useChatStore();

  if (!incomingCall) {
    return null;
  }

  const isVideo = incomingCall.callType === 'video';
  const isGroup = incomingCall.conversationKind === 'group';
  const conversation = conversations.find(
    (c) => c.id === incomingCall.conversationId,
  );
  const groupAvatarUrl =
    conversation?.avatarUrl ?? incomingCall.conversationAvatarUrl ?? null;
  const initiatorMember = isGroup
    ? (conversation?.members || []).find(
        (m) => m.id === incomingCall.initiator.id,
      )
    : undefined;
  const callerName =
    (isGroup && initiatorMember
      ? getMemberDisplayName(initiatorMember, '')
      : '') ||
    incomingCall.initiator.nickname?.trim() ||
    incomingCall.initiator.fullName ||
    incomingCall.initiator.username ||
    t('chat.memberFallback');
  const title = isGroup
    ? conversation?.title ||
      incomingCall.conversationTitle ||
      t('chat.groupChatFallback')
    : callerName;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-live="assertive"
      aria-label={t('call.incomingCallAria')}
      className="fixed inset-x-3 top-[4.5rem] z-[60] mx-auto w-auto max-w-[400px] animate-in fade-in slide-in-from-top-3 sm:inset-x-auto sm:right-5 sm:top-[4.5rem] sm:mx-0 sm:w-[390px]"
    >
      <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-popover)] p-4 text-[var(--color-01)] shadow-[var(--shadow-popover)] backdrop-blur-md">
        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            <span className="absolute -inset-1 animate-ping rounded-full bg-emerald-500/30" />
            {isGroup && groupAvatarUrl ? (
              <ChatConversationAvatar
                conversation={{
                  kind: 'group',
                  title,
                  avatarUrl: groupAvatarUrl,
                }}
                size="lg"
                className="relative ring-2 ring-emerald-500"
              />
            ) : (
              <ChatUserAvatar
                user={incomingCall.initiator}
                fallbackName={callerName}
                size="lg"
                className="relative ring-2 ring-emerald-500"
              />
            )}
            <span className="absolute -bottom-0.5 -right-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] ring-2 ring-[var(--surface-card)]">
              {isVideo ? (
                <Video className="h-3.5 w-3.5" />
              ) : (
                <Phone className="h-3.5 w-3.5" />
              )}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                {isGroup && <Users className="h-3 w-3" />}
                <span>
                  {isVideo
                    ? t('call.incomingVideoLabel')
                    : t('call.incomingAudioLabel')}
                </span>
              </span>
            </div>

            <p className="mt-1 truncate text-base font-bold leading-snug text-[var(--color-01)]">
              {title}
            </p>

            <p className="truncate text-xs text-[var(--color-05)]">
              {isGroup
                ? t('call.incomingGroupBy', { name: callerName })
                : incomingCall.initiator.username
                  ? `@${incomingCall.initiator.username}`
                  : t('call.incomingCallingYou')}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isBusyStarting}
            onClick={() => void declineIncomingCall()}
            aria-label={t('call.declineBtn')}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3"
          >
            <PhoneOff className="h-4 w-4 shrink-0" />
            <span>{t('call.declineBtn')}</span>
          </button>

          <button
            type="button"
            disabled={isBusyStarting}
            onClick={() => void acceptIncomingCall('audio')}
            aria-label={t('call.acceptAudioAria')}
            className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:px-3 ${
              isVideo
                ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
                : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            <Phone className="h-4 w-4 shrink-0" />
            <span>
              {isVideo ? t('call.acceptAudioOnlyBtn') : t('call.acceptBtn')}
            </span>
          </button>

          {isVideo && (
            <button
              type="button"
              disabled={isBusyStarting}
              onClick={() => void acceptIncomingCall('video')}
              aria-label={t('call.acceptVideoAria')}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3"
            >
              <Video className="h-4 w-4 shrink-0" />
              <span>{t('call.acceptVideoBtn')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export default IncomingCallModal;
