'use client';

import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  MessageCircle,
  RotateCcw,
  UserPlus,
  X,
} from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import ActiveCallBanner from '@/components/call/ActiveCallBanner';
import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';
import ChatComposer, {
  type ChatComposerHandle,
} from '@/components/chat/ChatComposer';
import {
  buildMemberByIdMap,
  getConversationDisplayTitle,
} from '@/components/chat/chatCoreHelpers';
import type { UseMessageReactionLongPressResult } from '@/components/chat/ChatMessageReactions';
import ChatJumpToLatestPill from '@/components/chat/shared/ChatJumpToLatestPill';
import { ChatFileDropOverlay } from '@/components/chat/shared/useChatFileDrop';
import { Skeleton } from '@/components/ui/skeleton';

import type {
  IChatActionsContextValue,
  IChatMessagePagination,
} from '@/providers/ChatProvider';

import DockGroupInfoPanel from './DockGroupInfoPanel';
import DockMessageItem from './DockMessageItem';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

interface DockThreadViewProps {
  activeConversationId: string | null;
  activeConversation: IChatConversation | null;
  activeMessages: IChatMessage[];
  activePagination?: IChatMessagePagination;
  isLoadingActiveMessages: boolean;
  conversationsLoading: boolean;
  conversationsError: string | null;
  currentUserId: string;
  activePeerIsOnline: boolean;
  isDraggingFiles: boolean;
  memberFeedback: string;
  showGroupMembers: boolean;
  showDockAddMembers: boolean;
  isMobileDock: boolean;
  isKeyboardOverlay: boolean;
  mobileViewportHeight: number | null;
  activeLang: string;
  nowMs: number;
  activeReactionMsgId: string | null;
  highlightedMessageId: string | null;
  isScrolledUp: boolean;
  unreadNewCount: number;
  messagesContainerRef: React.Ref<HTMLDivElement>;
  dockComposerRef: React.Ref<ChatComposerHandle>;
  onDragEnter: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onClearMemberFeedback: () => void;
  onShowMemberFeedback: (message: string) => void;
  onCloseGroupMembers: () => void;
  onToggleAddMembers: () => void;
  onCloseAddMembers: () => void;
  onOpenGroupAddMembers: () => void;
  onBackToList: () => void;
  onRetryConversation: () => void;
  onMessagesScroll: () => void;
  onLoadOlder: () => void;
  onJumpToLatest: () => void;
  onCancelLongPress: () => void;
  onQuoteMessage: (msg: IChatMessage) => void;
  onOpenReaction: (messageId: string) => void;
  onJumpToQuotedMessage: (messageId: string) => void;
  onToggleMessageReaction: IChatActionsContextValue['toggleMessageReaction'];
  onRetryFailedMessage: (
    conversationId: string,
    optimisticId: string,
  ) => void | Promise<unknown>;
  onDismissFailedMessage: (
    conversationId: string,
    optimisticId: string,
  ) => void;
  registerBubbleRef: UseMessageReactionLongPressResult['registerBubbleRef'];
  getMessageGestureProps: UseMessageReactionLongPressResult['getMessageGestureProps'];
  sendMessage: IChatActionsContextValue['sendMessage'];
  sendStickerMessage: IChatActionsContextValue['sendStickerMessage'];
  sendAttachmentsMessage: IChatActionsContextValue['sendAttachmentsMessage'];
  onComposerFocus: () => void;
  onBeforeSend: () => void;
  onTrayOpen: () => void;
  onTrayOpenChange: (open: boolean) => void;
}

export default function DockThreadView({
  activeConversationId,
  activeConversation,
  activeMessages,
  activePagination,
  isLoadingActiveMessages,
  conversationsLoading,
  conversationsError,
  currentUserId,
  activePeerIsOnline,
  isDraggingFiles,
  memberFeedback,
  showGroupMembers,
  showDockAddMembers,
  isMobileDock,
  isKeyboardOverlay,
  mobileViewportHeight,
  activeLang,
  nowMs,
  activeReactionMsgId,
  highlightedMessageId,
  isScrolledUp,
  unreadNewCount,
  messagesContainerRef,
  dockComposerRef,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
  onClearMemberFeedback,
  onShowMemberFeedback,
  onCloseGroupMembers,
  onToggleAddMembers,
  onCloseAddMembers,
  onOpenGroupAddMembers,
  onBackToList,
  onRetryConversation,
  onMessagesScroll,
  onLoadOlder,
  onJumpToLatest,
  onCancelLongPress,
  onQuoteMessage,
  onOpenReaction,
  onJumpToQuotedMessage,
  onToggleMessageReaction,
  onRetryFailedMessage,
  onDismissFailedMessage,
  registerBubbleRef,
  getMessageGestureProps,
  sendMessage,
  sendStickerMessage,
  sendAttachmentsMessage,
  onComposerFocus,
  onBeforeSend,
  onTrayOpen,
  onTrayOpenChange,
}: DockThreadViewProps) {
  const { t } = useTranslation();
  const memberById = useMemo(
    () => buildMemberByIdMap(activeConversation?.members),
    [activeConversation?.members],
  );

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="relative flex min-h-0 flex-1 flex-col"
    >
      <ChatFileDropOverlay
        visible={Boolean(isDraggingFiles && activeConversation)}
        compact
      />

      {activeConversation && (
        <ActiveCallBanner conversationId={activeConversation.id} compact />
      )}
      {memberFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 border-b border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
        >
          <span>{memberFeedback}</span>
          <button
            type="button"
            onClick={onClearMemberFeedback}
            aria-label={t('chat.dismissNoticeAria')}
            className="inline-flex h-11 w-11 -mr-2 items-center justify-center rounded-full hover:bg-emerald-500/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Inline Group Info (Avatar + Member Nicknames + Add Members) Panel */}
      {activeConversation?.kind === 'group' && showGroupMembers && (
        <DockGroupInfoPanel
          conversation={activeConversation}
          currentUserId={currentUserId}
          showDockAddMembers={showDockAddMembers}
          onToggleAddMembers={onToggleAddMembers}
          onClosePanel={onCloseGroupMembers}
          onCloseAddMembers={onCloseAddMembers}
          onFeedback={onShowMemberFeedback}
        />
      )}

      {/* Message Feed + Floating Jump-to-Latest Pill */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={messagesContainerRef}
          onScroll={() => {
            onCancelLongPress();
            onMessagesScroll();
          }}
          data-chat-messages-scroll="dock"
          className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-4"
        >
          {isLoadingActiveMessages ||
          (!activeConversation && conversationsLoading) ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-10 w-3/4 rounded-2xl" />
              <Skeleton className="ml-auto h-10 w-2/3 rounded-2xl" />
              <Skeleton className="h-12 w-4/5 rounded-2xl" />
            </div>
          ) : !activeConversation ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              {conversationsError ? (
                <>
                  <AlertCircle className="mb-2 h-8 w-8 text-rose-500/80" />
                  <p className="text-sm font-semibold text-[var(--color-01)]">
                    {conversationsError}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={conversationsLoading}
                      onClick={onRetryConversation}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--color-02)] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t('common.retry')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onBackToList}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-4 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{t('chat.backToList')}</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <MessageCircle className="mb-2 h-8 w-8 text-muted-foreground/50" />
                  <p className="text-sm font-semibold text-[var(--color-01)]">
                    {t('chat.conversationNotFound')}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-05)]">
                    {t('chat.conversationNotFoundHint')}
                  </p>
                  <button
                    type="button"
                    onClick={onBackToList}
                    className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-4 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t('chat.backToList')}</span>
                  </button>
                </>
              )}
            </div>
          ) : activeMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <ChatConversationAvatar
                conversation={activeConversation}
                size="lg"
                showOnlineDot={
                  activeConversation.kind === 'direct' && activePeerIsOnline
                }
              />
              <p className="mt-2.5 text-sm font-semibold text-[var(--color-01)]">
                {getConversationDisplayTitle(activeConversation, t)}
              </p>
              <p className="mt-1 text-xs text-[var(--color-05)]">
                {t('chat.sendFirstMessage')}
              </p>
              {activeConversation.kind === 'group' && (
                <button
                  type="button"
                  onClick={onOpenGroupAddMembers}
                  className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-4 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{t('chat.addMembers')}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {activePagination?.hasMore && (
                <div className="flex justify-center pb-1">
                  <button
                    type="button"
                    disabled={activePagination.loadingOlder}
                    onClick={onLoadOlder}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-foreground/15 bg-muted/60 px-4 text-xs font-medium text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] disabled:opacity-60"
                  >
                    {activePagination.loadingOlder && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>
                      {activePagination.loadingOlder
                        ? t('chat.loadingOlderMessages', {
                            defaultValue: 'Loading older messages...',
                          })
                        : t('chat.loadOlderMessages', {
                            defaultValue: 'Load older messages',
                          })}
                    </span>
                  </button>
                </div>
              )}

              {activeMessages.map((msg) => (
                <DockMessageItem
                  key={msg.clientKey || msg.id}
                  msg={msg}
                  activeConversation={activeConversation}
                  memberById={memberById}
                  currentUserId={currentUserId}
                  isMobileDock={isMobileDock}
                  activeLang={activeLang}
                  nowMs={nowMs}
                  isReactionSelected={activeReactionMsgId === msg.id}
                  isQuoteHighlighted={highlightedMessageId === msg.id}
                  t={t}
                  onQuoteMessage={onQuoteMessage}
                  onCancelLongPress={onCancelLongPress}
                  onOpenReaction={onOpenReaction}
                  onJumpToQuotedMessage={onJumpToQuotedMessage}
                  onToggleMessageReaction={onToggleMessageReaction}
                  onRetryFailedMessage={onRetryFailedMessage}
                  onDismissFailedMessage={onDismissFailedMessage}
                  registerBubbleRef={registerBubbleRef}
                  getMessageGestureProps={getMessageGestureProps}
                />
              ))}
            </>
          )}
        </div>

        <ChatJumpToLatestPill
          visible={Boolean(activeConversation && isScrolledUp)}
          unreadNewCount={unreadNewCount}
          compact
          onJumpToLatest={onJumpToLatest}
        />
      </div>

      <ChatComposer
        ref={dockComposerRef}
        conversationId={activeConversationId}
        conversation={activeConversation}
        compact
        sendMessage={sendMessage}
        sendStickerMessage={sendStickerMessage}
        sendAttachmentsMessage={sendAttachmentsMessage}
        onFocus={onComposerFocus}
        onBeforeSend={onBeforeSend}
        onTrayOpen={onTrayOpen}
        onTrayOpenChange={onTrayOpenChange}
        isKeyboardOverlay={isKeyboardOverlay}
        mobileViewportHeight={mobileViewportHeight}
        isDesktop={!isMobileDock}
      />
    </div>
  );
}
