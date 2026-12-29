'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  ExternalLink,
  PanelRight,
  Phone,
  UserPlus,
  Video,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';
import {
  formatDirectPresenceLabel,
  getConversationDisplayTitle,
  getConversationSubtitle,
  getGroupPresenceSubtitle,
  resolveUserPresence,
} from '@/components/chat/chatCoreHelpers';

import { useChatPresence } from '@/providers/ChatProvider';

import type { IChatConversation } from '@/types/model/chat';

export interface MessengerThreadHeaderProps {
  activeConversation: IChatConversation;
  isDesktop: boolean;
  isConnected: boolean;
  peerUsername: string;
  nowMs: number;
  isBusyStarting: boolean;
  showAddMembers: boolean;
  showInfoPane: boolean;
  mobileShowInfo: boolean;
  onBackToList: () => void;
  onStartCall: (
    conversationId: string,
    type: 'audio' | 'video',
  ) => void | Promise<unknown>;
  onOpenAddMembers: () => void;
  onToggleInfoPane: () => void;
  onToggleMobileInfo: () => void;
}

const MessengerThreadHeader = React.memo(function MessengerThreadHeader({
  activeConversation,
  isDesktop,
  isConnected,
  peerUsername,
  nowMs,
  isBusyStarting,
  showAddMembers,
  showInfoPane,
  mobileShowInfo,
  onBackToList,
  onStartCall,
  onOpenAddMembers,
  onToggleInfoPane,
  onToggleMobileInfo,
}: MessengerThreadHeaderProps) {
  const { t } = useTranslation();
  const presenceByUserId = useChatPresence();
  const activePeerPresence =
    activeConversation.kind === 'direct'
      ? resolveUserPresence(activeConversation.peerUser, presenceByUserId)
      : null;
  const activePeerIsOnline = Boolean(activePeerPresence?.isOnline);
  const activeDirectPresenceLabel = formatDirectPresenceLabel(
    activePeerPresence,
    t,
    nowMs,
  );
  const activeGroupPresence =
    activeConversation.kind === 'group'
      ? getGroupPresenceSubtitle(activeConversation, presenceByUserId, t)
      : null;

  return (
    <header className="flex shrink-0 items-center justify-between gap-2 border-b border-foreground/15 px-2.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
        <button
          type="button"
          onClick={onBackToList}
          aria-label={t('chat.backToListAria')}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] min-[768px]:hidden"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <ChatConversationAvatar
          conversation={activeConversation}
          size={isDesktop ? 'md' : 'sm'}
          showOnlineDot={
            activeConversation.kind === 'direct' && activePeerIsOnline
          }
        />

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold leading-tight text-[var(--color-01)] sm:text-base">
            {getConversationDisplayTitle(activeConversation, t)}
          </h2>
          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-[var(--color-05)]">
            {activeConversation.kind === 'direct' ? (
              activeDirectPresenceLabel ? (
                <>
                  <span
                    data-chat-presence-status={
                      activePeerIsOnline ? 'online' : 'offline'
                    }
                    className={`inline-flex min-w-0 items-center gap-1.5 truncate ${
                      activePeerIsOnline
                        ? 'font-medium text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--color-05)]'
                    }`}
                  >
                    {activePeerIsOnline && (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                      />
                    )}
                    <span className="truncate">
                      {activeDirectPresenceLabel}
                    </span>
                  </span>
                  {peerUsername && (
                    <Link
                      to="/$username"
                      params={{ username: peerUsername }}
                      className="hidden shrink-0 items-center gap-1 font-medium text-[var(--color-02)] hover:underline sm:inline-flex"
                    >
                      <span
                        aria-hidden="true"
                        className="text-[var(--color-05)]"
                      >
                        ·
                      </span>
                      <span>@{peerUsername}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </Link>
                  )}
                </>
              ) : peerUsername ? (
                <Link
                  to="/$username"
                  params={{ username: peerUsername }}
                  className="inline-flex min-w-0 max-w-full items-center gap-1 font-medium text-[var(--color-02)] hover:underline"
                >
                  <span className="truncate">@{peerUsername}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </Link>
              ) : (
                <span className="truncate">
                  {getConversationSubtitle(activeConversation, t)}
                </span>
              )
            ) : (
              <span
                data-chat-presence-status={
                  activeGroupPresence && activeGroupPresence.onlineCount >= 1
                    ? 'online'
                    : 'offline'
                }
                className="inline-flex min-w-0 items-center gap-1.5 truncate"
              >
                {activeGroupPresence &&
                  activeGroupPresence.onlineCount >= 1 && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                    />
                  )}
                <span className="truncate">
                  {activeGroupPresence
                    ? activeGroupPresence.text
                    : getConversationSubtitle(activeConversation, t)}
                </span>
              </span>
            )}

            <span className="hidden shrink-0 items-center gap-1 rounded-full border border-foreground/20 px-2 py-0.5 text-[10px] font-semibold sm:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isConnected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span
                className={
                  isConnected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-[var(--color-05)]'
                }
              >
                {isConnected ? t('common.live') : t('common.connecting')}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <div className="bg-[var(--surface-card)]/80 inline-flex items-center rounded-full border border-foreground/20 p-0.5">
          <button
            type="button"
            disabled={isBusyStarting}
            onClick={() => void onStartCall(activeConversation.id, 'audio')}
            title={t('call.startAudioCall')}
            aria-label={t('call.startAudioCall')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/10 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Phone className="h-4 w-4" />
          </button>
          <span aria-hidden="true" className="h-4 w-px bg-foreground/15" />
          <button
            type="button"
            disabled={isBusyStarting}
            onClick={() => void onStartCall(activeConversation.id, 'video')}
            title={t('call.startVideoCall')}
            aria-label={t('call.startVideoCall')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/10 hover:text-[var(--color-02)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Video className="h-4 w-4" />
          </button>
        </div>

        {activeConversation.kind === 'group' && (
          <button
            type="button"
            onClick={onOpenAddMembers}
            title={t('chat.addMembersToGroupAria')}
            aria-label={t('chat.addMembersToGroupAria')}
            className={`hidden min-h-[44px] items-center justify-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors sm:inline-flex ${
              showAddMembers
                ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                : 'border-primary/35 bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{t('chat.addMembers')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleInfoPane}
          title={
            showInfoPane ? t('chat.hideInfoTitle') : t('chat.showInfoTitle')
          }
          aria-label={t('chat.toggleInfoAria')}
          className={`hidden h-11 w-11 items-center justify-center rounded-full border transition-colors lg:inline-flex ${
            showInfoPane
              ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
              : 'border-foreground/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleMobileInfo}
          title={t('chat.infoMembersTitle')}
          aria-label={t('chat.openInfoAria')}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors lg:hidden ${
            mobileShowInfo
              ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
              : 'border-foreground/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
});

export default MessengerThreadHeader;
