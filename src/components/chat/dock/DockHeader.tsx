'use client';

import {
  ArrowLeft,
  Maximize2,
  MessageCircle,
  Minus,
  Phone,
  Users,
  Video,
} from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';
import {
  getConversationDisplayTitle,
  getConversationSubtitle,
} from '@/components/chat/chatHelpers';

import type { ICallActionsContextValue } from '@/providers/CallProvider';
import type { ChatDockView } from '@/providers/ChatProvider';

import type { IChatConversation } from '@/types/model/chat';

interface DockHeaderProps {
  dockView: ChatDockView;
  activeConversation: IChatConversation | null;
  isLoadingActiveMessages: boolean;
  conversationsLoading: boolean;
  isConnected: boolean;
  totalUnread: number;
  unreadBadge: string;
  activePeerIsOnline: boolean;
  activeDirectPresenceLabel: string;
  activeGroupPresence: { text: string; onlineCount: number } | null;
  showGroupMembers: boolean;
  isBusyStarting: boolean;
  onBackToList: () => void;
  onToggleGroupHeaderInfo: () => void;
  onToggleGroupMembersButton: () => void;
  onStartCall: ICallActionsContextValue['startCall'];
  onExpandMessenger: () => void;
  onCloseDock: () => void;
}

export default function DockHeader({
  dockView,
  activeConversation,
  isLoadingActiveMessages,
  conversationsLoading,
  isConnected,
  totalUnread,
  unreadBadge,
  activePeerIsOnline,
  activeDirectPresenceLabel,
  activeGroupPresence,
  showGroupMembers,
  isBusyStarting,
  onBackToList,
  onToggleGroupHeaderInfo,
  onToggleGroupMembersButton,
  onStartCall,
  onExpandMessenger,
  onCloseDock,
}: DockHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 items-center justify-between gap-1 border-b border-foreground/15 bg-[var(--color-11)] px-2 py-1.5 sm:px-2.5">
      {dockView === 'thread' ? (
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            onClick={onBackToList}
            aria-label={t('chat.backToListAria')}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          {activeConversation ? (
            activeConversation.kind === 'group' ? (
              <button
                type="button"
                onClick={onToggleGroupHeaderInfo}
                title={t('chat.groupInfoAndMembersTitle')}
                aria-expanded={showGroupMembers}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left transition-opacity hover:opacity-90"
              >
                <ChatConversationAvatar
                  conversation={activeConversation}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold leading-tight text-[var(--color-01)]">
                    {getConversationDisplayTitle(activeConversation, t)}
                  </p>
                  <p
                    data-chat-presence-status={
                      activeGroupPresence &&
                      activeGroupPresence.onlineCount >= 1
                        ? 'online'
                        : 'offline'
                    }
                    className="flex items-center gap-1 truncate text-[11px] text-[var(--color-05)]"
                  >
                    {activeGroupPresence &&
                      activeGroupPresence.onlineCount >= 1 && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                        />
                      )}
                    <span className="truncate">
                      {activeGroupPresence
                        ? activeGroupPresence.text
                        : getConversationSubtitle(activeConversation, t)}
                    </span>
                  </p>
                </div>
              </button>
            ) : (
              <>
                <ChatConversationAvatar
                  conversation={activeConversation}
                  size="sm"
                  showOnlineDot={activePeerIsOnline}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold leading-tight text-[var(--color-01)]">
                    {getConversationDisplayTitle(activeConversation, t)}
                  </p>
                  <p
                    data-chat-presence-status={
                      activePeerIsOnline ? 'online' : 'offline'
                    }
                    className={`flex items-center gap-1 truncate text-[11px] ${
                      activePeerIsOnline
                        ? 'font-medium text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--color-05)]'
                    }`}
                  >
                    {activePeerIsOnline && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                      />
                    )}
                    <span className="truncate">
                      {activeDirectPresenceLabel ||
                        getConversationSubtitle(activeConversation, t)}
                    </span>
                  </p>
                </div>
              </>
            )
          ) : (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold leading-tight text-[var(--color-01)]">
                {isLoadingActiveMessages || conversationsLoading
                  ? t('common.loading')
                  : t('chat.conversationFallback')}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]">
            <MessageCircle className="h-4 w-4" />
          </span>
          <span className="truncate text-sm font-bold text-[var(--color-01)]">
            {t('chat.chatLabel')}
          </span>
          {isConnected && (
            <span
              title={t('chat.liveConnectedTitle')}
              className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
            />
          )}
          {totalUnread > 0 && (
            <span className="shrink-0 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
              {unreadBadge}
            </span>
          )}
        </div>
      )}

      <div className="flex shrink-0 items-center">
        {dockView === 'thread' && activeConversation && (
          <>
            <button
              type="button"
              disabled={isBusyStarting}
              onClick={() => void onStartCall(activeConversation.id, 'audio')}
              title={t('call.startAudioCall')}
              aria-label={t('call.startAudioCall')}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-02)] transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Phone className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={isBusyStarting}
              onClick={() => void onStartCall(activeConversation.id, 'video')}
              title={t('call.startVideoCall')}
              aria-label={t('call.startVideoCall')}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-02)] transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Video className="h-4 w-4" />
            </button>
          </>
        )}
        {dockView === 'thread' && activeConversation?.kind === 'group' && (
          <button
            type="button"
            onClick={onToggleGroupMembersButton}
            title={t('chat.groupInfoAndMembersTitle')}
            aria-label={t('chat.groupInfoAndMembersTitle')}
            aria-expanded={showGroupMembers}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              showGroupMembers
                ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                : 'text-[var(--color-02)] hover:bg-primary/10'
            }`}
          >
            <Users className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onExpandMessenger}
          title={t('chat.expandMessengerAria')}
          aria-label={t('chat.expandMessengerAria')}
          className={
            dockView === 'thread'
              ? 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-02)] transition-colors hover:bg-primary/10'
              : 'inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--color-02)] transition-colors hover:bg-primary/10'
          }
        >
          <Maximize2 className={dockView === 'thread' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
          {dockView !== 'thread' && (
            <span className="hidden sm:inline">{t('chat.title')}</span>
          )}
        </button>
        <button
          type="button"
          onClick={onCloseDock}
          title={t('chat.collapseChatAria')}
          aria-label={t('chat.collapseChatAria')}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/15 hover:text-[var(--color-01)]"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
