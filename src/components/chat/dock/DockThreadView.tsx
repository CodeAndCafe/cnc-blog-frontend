'use client';

import {
  AlertCircle,
  ArrowLeft,
  MessageCircle,
  RotateCcw,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import ActiveCallBanner from '@/components/call/ActiveCallBanner';
import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';
import ChatComposer, {
  type ChatComposerHandle,
} from '@/components/chat/ChatComposer';
import { getConversationDisplayTitle } from '@/components/chat/chatHelpers';
import type { UseMessageReactionLongPressResult } from '@/components/chat/ChatMessageReactions';
import { Skeleton } from '@/components/ui/skeleton';

import type { IChatActionsContextValue } from '@/providers/ChatProvider';

import DockGroupInfoPanel from './DockGroupInfoPanel';
import DockMessageItem from './DockMessageItem';

import type { IChatConversation, IChatMessage } from '@/types/model/chat';

interface DockThreadViewProps {
  activeConversationId: string | null;
  activeConversation: IChatConversation | null;
  activeMessages: IChatMessage[];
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
  onCancelLongPress: () => void;
  onQuoteMessage: (msg: IChatMessage) => void;
  onOpenReaction: (messageId: string) => void;
  onJumpToQuotedMessage: (messageId: string) => void;
  onToggleMessageReaction: IChatActionsContextValue['toggleMessageReaction'];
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
  onCancelLongPress,
  onQuoteMessage,
  onOpenReaction,
  onJumpToQuotedMessage,
  onToggleMessageReaction,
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

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="relative flex min-h-0 flex-1 flex-col"
    >
      {isDraggingFiles && activeConversation && (
        <div className="bg-[var(--color-11)]/95 pointer-events-none absolute inset-2 z-40 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-02)] px-4 text-center shadow-lg">
          <div className="mb-1.5 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-[var(--color-02)]">
            <Upload className="h-5 w-5" />
          </div>
          <p className="text-xs font-bold text-[var(--color-01)]">
            {t('chat.dropFilesTitle')}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--color-05)]">
            {t('chat.dropFilesHint')}
          </p>
        </div>
      )}
      {activeConversation && (
        <ActiveCallBanner conversationId={activeConversation.id} compact />
      )}
      {memberFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 border-b border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
        >
          <span>{memberFeedback}</span>
          <button
            type="button"
            onClick={onClearMemberFeedback}
            aria-label={t('chat.dismissNoticeAria')}
            className="rounded-full p-0.5 hover:bg-emerald-500/15"
          >
            <X className="h-3 w-3" />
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

      {/* Message Feed */}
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
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t('common.retry')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBackToList}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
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
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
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
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{t('chat.addMembers')}</span>
              </button>
            )}
          </div>
        ) : (
          activeMessages.map((msg) => (
            <DockMessageItem
              key={msg.clientKey || msg.id}
              msg={msg}
              activeConversation={activeConversation}
              currentUserId={currentUserId}
              isMobileDock={isMobileDock}
              activeLang={activeLang}
              nowMs={nowMs}
              activeReactionMsgId={activeReactionMsgId}
              highlightedMessageId={highlightedMessageId}
              t={t}
              onQuoteMessage={onQuoteMessage}
              onCancelLongPress={onCancelLongPress}
              onOpenReaction={onOpenReaction}
              onJumpToQuotedMessage={onJumpToQuotedMessage}
              onToggleMessageReaction={onToggleMessageReaction}
              registerBubbleRef={registerBubbleRef}
              getMessageGestureProps={getMessageGestureProps}
            />
          ))
        )}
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
