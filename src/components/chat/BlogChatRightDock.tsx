'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import { X } from 'lucide-react';
import React, { useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { formatUnreadBadge } from '@/components/chat/chatCoreHelpers';
import {
  ChatMessageReactionBar,
  ChatMessageReactionScrim,
} from '@/components/chat/ChatMessageReactions';

import { useCallActions, useCallDirectory } from '@/providers/CallProvider';
import { useChat } from '@/providers/ChatProvider';

import DockConversationListView from './dock/DockConversationListView';
import DockHeader from './dock/DockHeader';
import DockThreadView from './dock/DockThreadView';
import { useDockListAndGroupState } from './dock/useDockListAndGroupState';
import { useDockThreadState } from './dock/useDockThreadState';
import { useDockViewportAndClock } from './dock/useDockViewportAndClock';

const BlogChatRightDock = React.memo(function BlogChatRightDock() {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const pathname = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const { startCall } = useCallActions();
  const { isBusyStarting } = useCallDirectory();

  const {
    mounted,
    isAuthenticated,
    currentUserId,
    conversations,
    conversationsLoading,
    conversationsError,
    totalUnread,
    isConnected,
    presenceByUserId,
    messagesByConversation,
    loadingMessagesByConversation,
    messagePaginationByConversation,
    activeConversationId,
    activeConversation,
    dockOpen,
    dockView,
    chatNotice,
    showChatNotice,
    clearChatNotice,
    setActiveConversationId,
    setDockView,
    refreshConversations,
    loadMessages,
    loadOlderMessages,
    loadMessagesAround,
    retryFailedMessage,
    dismissFailedMessage,
    sendMessage,
    sendStickerMessage,
    sendAttachmentsMessage,
    toggleMessageReaction,
    markRead,
    openDirectChat,
    createGroup,
    closeDock,
  } = useChat();

  const [isDockEmojiTrayOpen, setIsDockEmojiTrayOpen] = useState(false);
  const dockSectionRef = useRef<HTMLElement | null>(null);

  const isMessengerRoute =
    pathname === '/messenger' || Boolean(pathname?.startsWith('/messenger/'));

  const { nowMs, isMobileDock, mobileViewport, isKeyboardOverlay } =
    useDockViewportAndClock({
      dockOpen,
      isAuthenticated,
      isMessengerRoute,
    });

  const listState = useDockListAndGroupState({
    dockOpen,
    dockView,
    isAuthenticated,
    currentUserId,
    conversations,
    setActiveConversationId,
    setDockView,
    loadMessages,
    markRead,
    openDirectChat,
    createGroup,
    t,
  });

  const threadState = useDockThreadState({
    dockOpen,
    dockView,
    currentUserId,
    activeConversationId,
    activeConversation,
    messagesByConversation,
    loadingMessagesByConversation,
    messagePaginationByConversation,
    presenceByUserId,
    nowMs,
    loadMessages,
    loadOlderMessages,
    loadMessagesAround,
    markRead,
    showChatNotice,
    t,
  });

  const handleExpandMessenger = () => {
    const activeId =
      dockView === 'thread' && activeConversation?.id
        ? activeConversation.id
        : undefined;
    closeDock();
    void navigate({
      to: '/messenger',
      search: activeId ? { c: activeId } : {},
    });
  };

  if (!mounted || isMessengerRoute || !dockOpen || !isAuthenticated) {
    return null;
  }

  const unreadBadge = formatUnreadBadge(totalUnread);
  const { activeReactionMsg } = threadState;

  return (
    <div className="cv-no-print print:hidden">
      {/* Brief non-intrusive notice toast */}
      {chatNotice && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-primary/30 bg-[var(--color-11)] px-3.5 py-2.5 text-xs text-[var(--color-01)] shadow-xl sm:bottom-24 sm:max-w-[320px]"
        >
          <span className="min-w-0 flex-1 break-words">{chatNotice}</span>
          <button
            type="button"
            onClick={clearChatNotice}
            aria-label={t('chat.dismissNoticeAria')}
            className="inline-flex h-11 w-11 -my-2 -mr-2 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] hover:text-[var(--color-01)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* EXPANDED FLOATING CHAT BOX (bottom sheet on mobile, right dock on >= sm) */}
      <section
          ref={dockSectionRef}
          aria-label={t('chat.chatBoxAria')}
          style={
            mobileViewport?.isKeyboardOverlay
              ? {
                  top: `${mobileViewport.offsetTop + 8}px`,
                  bottom: 'auto',
                  height: `${Math.max(240, Math.min(520, mobileViewport.height - 16))}px`,
                  maxHeight: `${Math.max(240, mobileViewport.height - 16)}px`,
                  zIndex: 45,
                }
              : undefined
          }
          className={`fixed inset-x-2 bottom-2 z-30 flex ${
            isDockEmojiTrayOpen && isMobileDock
              ? 'h-[min(86dvh,580px)]'
              : 'h-[min(78dvh,520px)]'
          } max-h-[calc(100vh-5.5rem)] w-auto flex-col overflow-hidden rounded-2xl border border-foreground/25 bg-[var(--color-11)] text-[var(--color-01)] shadow-2xl supports-[height:100dvh]:max-h-[calc(100dvh-5.5rem)] sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[520px] sm:w-[368px] sm:max-w-[calc(100vw-2rem)]`}
        >
          <DockHeader
            dockView={dockView}
            activeConversation={activeConversation}
            isLoadingActiveMessages={threadState.isLoadingActiveMessages}
            conversationsLoading={conversationsLoading}
            isConnected={isConnected}
            totalUnread={totalUnread}
            unreadBadge={unreadBadge}
            activePeerIsOnline={threadState.activePeerIsOnline}
            activeDirectPresenceLabel={threadState.activeDirectPresenceLabel}
            activeGroupPresence={threadState.activeGroupPresence}
            showGroupMembers={threadState.showGroupMembers}
            isBusyStarting={isBusyStarting}
            onBackToList={() => setDockView('list')}
            onToggleGroupHeaderInfo={() =>
              threadState.setShowGroupMembers((prev) => !prev)
            }
            onToggleGroupMembersButton={() => {
              threadState.setShowGroupMembers((prev) => {
                const next = !prev;
                if (!next) threadState.setShowDockAddMembers(false);
                return next;
              });
            }}
            onStartCall={startCall}
            onExpandMessenger={handleExpandMessenger}
            onCloseDock={closeDock}
          />

          {dockView === 'list' && (
            <DockConversationListView
              filter={listState.filter}
              onFilterChange={listState.setFilter}
              searchQuery={listState.searchQuery}
              onSearchQueryChange={listState.setSearchQuery}
              showCreateGroup={listState.showCreateGroup}
              onToggleCreateGroup={() =>
                listState.setShowCreateGroup((prev) => !prev)
              }
              onCloseCreateGroup={() => listState.setShowCreateGroup(false)}
              groupTitle={listState.groupTitle}
              onGroupTitleChange={listState.setGroupTitle}
              groupUserQuery={listState.groupUserQuery}
              onGroupUserQueryChange={listState.setGroupUserQuery}
              loadingGroupUsers={listState.loadingGroupUsers}
              groupCandidateUsers={listState.groupCandidateUsers}
              groupSelectedIds={listState.groupSelectedIds}
              groupError={listState.groupError}
              creatingGroup={listState.creatingGroup}
              onToggleGroupUser={listState.toggleGroupUser}
              onCreateGroupSubmit={listState.handleCreateGroupSubmit}
              directStartError={listState.directStartError}
              onClearDirectStartError={() => listState.setDirectStartError('')}
              conversations={conversations}
              filteredConversations={listState.filteredConversations}
              conversationsLoading={conversationsLoading}
              conversationsError={conversationsError}
              onRefreshConversations={() => void refreshConversations()}
              searchingUsers={listState.searchingUsers}
              userSearchResults={listState.userSearchResults}
              onStartDirectFromSearch={(userId) =>
                void listState.handleStartDirectFromSearch(userId)
              }
              presenceByUserId={presenceByUserId}
              activeLang={activeLang}
              nowMs={nowMs}
              onOpenConversation={listState.handleOpenConversation}
            />
          )}

          {dockView === 'thread' && (
            <DockThreadView
              activeConversationId={activeConversationId}
              activeConversation={activeConversation}
              activeMessages={threadState.activeMessages}
              activePagination={threadState.activePagination}
              isLoadingActiveMessages={threadState.isLoadingActiveMessages}
              conversationsLoading={conversationsLoading}
              conversationsError={conversationsError}
              currentUserId={currentUserId}
              activePeerIsOnline={threadState.activePeerIsOnline}
              isDraggingFiles={threadState.isDraggingFiles}
              memberFeedback={threadState.memberFeedback}
              showGroupMembers={threadState.showGroupMembers}
              showDockAddMembers={threadState.showDockAddMembers}
              isMobileDock={isMobileDock}
              isKeyboardOverlay={isKeyboardOverlay}
              mobileViewportHeight={mobileViewport?.height ?? null}
              activeLang={activeLang}
              nowMs={nowMs}
              activeReactionMsgId={threadState.activeReactionMsgId}
              highlightedMessageId={threadState.highlightedMessageId}
              isScrolledUp={threadState.isScrolledUp}
              unreadNewCount={threadState.unreadNewCount}
              messagesContainerRef={threadState.messagesContainerRef}
              dockComposerRef={threadState.dockComposerRef}
              onDragEnter={threadState.handleDockDragEnter}
              onDragOver={threadState.handleDockDragOver}
              onDragLeave={threadState.handleDockDragLeave}
              onDrop={threadState.handleDockDrop}
              onClearMemberFeedback={() => threadState.setMemberFeedback('')}
              onShowMemberFeedback={threadState.showTempMemberFeedback}
              onCloseGroupMembers={() => {
                threadState.setShowGroupMembers(false);
                threadState.setShowDockAddMembers(false);
              }}
              onToggleAddMembers={() =>
                threadState.setShowDockAddMembers((prev) => !prev)
              }
              onCloseAddMembers={() => threadState.setShowDockAddMembers(false)}
              onOpenGroupAddMembers={() => {
                threadState.setShowGroupMembers(true);
                threadState.setShowDockAddMembers(true);
              }}
              onBackToList={() => setDockView('list')}
              onRetryConversation={() => {
                void refreshConversations();
                if (activeConversationId) {
                  void loadMessages(activeConversationId, { force: true });
                }
              }}
              onMessagesScroll={threadState.handleMessagesScroll}
              onLoadOlder={threadState.handleLoadOlder}
              onJumpToLatest={threadState.jumpToLatest}
              onCancelLongPress={threadState.cancelLongPress}
              onQuoteMessage={threadState.handleQuoteMessage}
              onOpenReaction={threadState.openReactionForMessage}
              onJumpToQuotedMessage={threadState.jumpToQuotedMessage}
              onToggleMessageReaction={toggleMessageReaction}
              onRetryFailedMessage={retryFailedMessage}
              onDismissFailedMessage={dismissFailedMessage}
              registerBubbleRef={threadState.registerBubbleRef}
              getMessageGestureProps={threadState.getMessageGestureProps}
              sendMessage={sendMessage}
              sendStickerMessage={sendStickerMessage}
              sendAttachmentsMessage={sendAttachmentsMessage}
              onComposerFocus={threadState.handleComposerFocus}
              onBeforeSend={threadState.pinToBottomOnSend}
              onTrayOpen={threadState.pinToBottomOnTrayOpen}
              onTrayOpenChange={setIsDockEmojiTrayOpen}
            />
          )}

          <ChatMessageReactionScrim
            open={dockView === 'thread' && Boolean(activeReactionMsg)}
            contained
            onDismiss={threadState.closeReactionBar}
          />
          <ChatMessageReactionBar
            open={dockView === 'thread' && Boolean(activeReactionMsg)}
            anchorEl={threadState.getAnchorEl(threadState.activeReactionMsgId)}
            boundaryEl={dockSectionRef.current}
            isOwnMessage={threadState.activeReactionMsgIsOwn}
            compact
            reactions={activeReactionMsg?.reactions}
            onSelectEmoji={(emoji) => {
              if (!activeConversation || !activeReactionMsg) return;
              void toggleMessageReaction(
                activeConversation.id,
                activeReactionMsg.id,
                emoji,
              );
            }}
            onQuote={
              activeReactionMsg
                ? () => threadState.handleQuoteMessage(activeReactionMsg)
                : undefined
            }
            onDismiss={threadState.closeReactionBar}
          />
        </section>
    </div>
  );
});

export default BlogChatRightDock;
