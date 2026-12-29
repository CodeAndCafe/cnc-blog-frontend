'use client';

import { Loader2, Upload, X } from 'lucide-react';
import React from 'react';

import ActiveCallBanner from '@/components/call/ActiveCallBanner';
import ChatComposer from '@/components/chat/ChatComposer';
import { ChatMediaViewerModal } from '@/components/chat/ChatMessageAttachments';
import {
  MessengerAuthGate,
  MessengerThreadEmptyState,
  MessengerThreadLoadingSkeleton,
} from '@/components/chat/messenger/MessengerEmptyState';
import MessengerInfoPane from '@/components/chat/messenger/MessengerInfoPane';
import MessengerMessageList from '@/components/chat/messenger/MessengerMessageList';
import MessengerSidebar from '@/components/chat/messenger/MessengerSidebar';
import MessengerThreadHeader from '@/components/chat/messenger/MessengerThreadHeader';
import { useMessengerController } from '@/components/chat/messenger/useMessengerController';

export default function MessengerWorkspace() {
  const ctrl = useMessengerController();
  const { t } = ctrl;

  if (!ctrl.mounted) {
    return (
      <div className="flex min-h-0 w-full flex-1 items-center justify-center bg-[var(--color-11)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--color-02)]" />
      </div>
    );
  }

  if (!ctrl.isAuthenticated) {
    return (
      <MessengerAuthGate
        queryConversationId={ctrl.queryConversationId}
        onLogin={ctrl.handleLoginRedirect}
      />
    );
  }

  const infoPaneNode = ctrl.activeConversation ? (
    <MessengerInfoPane
      activeConversation={ctrl.activeConversation}
      currentUserId={ctrl.currentUserId}
      peerUsername={ctrl.peerUsername}
      activePeerIsOnline={ctrl.activePeerIsOnline}
      activeDirectPresenceLabel={ctrl.activeDirectPresenceLabel}
      showAddMembers={ctrl.showAddMembers}
      onToggleAddMembers={() => ctrl.setShowAddMembers((prev) => !prev)}
      onCloseAddMembers={() => ctrl.setShowAddMembers(false)}
      memberFeedback={ctrl.memberFeedback}
      onClearMemberFeedback={() => ctrl.setMemberFeedback('')}
      onShowTempMemberFeedback={ctrl.showTempMemberFeedback}
      sharedMediaInThread={ctrl.sharedMediaInThread}
      sharedFilesInThread={ctrl.sharedFilesInThread}
      sharedPostsInThread={ctrl.sharedPostsInThread}
      onOpenLightbox={ctrl.setInfoLightboxIndex}
    />
  ) : null;

  return (
    <main
      style={
        ctrl.mobileViewport?.isKeyboardOverlay
          ? {
              top: `${ctrl.mobileViewport.offsetTop}px`,
              height: `${ctrl.mobileViewport.height}px`,
            }
          : undefined
      }
      className={
        ctrl.mobileViewport?.isKeyboardOverlay
          ? 'fixed inset-x-0 z-[45] flex w-full overflow-hidden bg-[var(--color-11)] text-[var(--color-01)]'
          : 'flex min-h-0 w-full flex-1 overflow-hidden bg-[var(--color-11)] text-[var(--color-01)]'
      }
    >
      {/* LEFT PANE: Conversations & Search */}
      <MessengerSidebar
        mobileShowThread={ctrl.mobileShowThread}
        isConnected={ctrl.isConnected}
        totalUnread={ctrl.totalUnread}
        showCreateGroupPanel={ctrl.showCreateGroupPanel}
        onToggleCreateGroupPanel={() =>
          ctrl.setShowCreateGroupPanel((prev) => !prev)
        }
        onCloseCreateGroupPanel={() => ctrl.setShowCreateGroupPanel(false)}
        searchQuery={ctrl.searchQuery}
        onSearchQueryChange={ctrl.setSearchQuery}
        filter={ctrl.filter}
        onFilterChange={ctrl.setFilter}
        conversations={ctrl.conversations}
        filteredConversations={ctrl.filteredConversations}
        hasLoadedConversations={ctrl.hasLoadedConversations}
        conversationsLoading={ctrl.conversationsLoading}
        conversationsError={ctrl.conversationsError}
        onRefreshConversations={() => void ctrl.refreshConversations()}
        queryNotice={ctrl.queryNotice}
        onDismissQueryNotice={() => ctrl.setQueryNotice(null)}
        isAuthenticated={ctrl.isAuthenticated}
        currentUserId={ctrl.currentUserId}
        presenceByUserId={ctrl.presenceByUserId}
        directoryUsers={ctrl.directoryUsers}
        searchingUsers={ctrl.searchingUsers}
        activeConversationId={ctrl.activeConversationId}
        activeLang={ctrl.activeLang}
        nowMs={ctrl.nowMs}
        createGroup={ctrl.createGroup}
        onGroupCreated={ctrl.handleGroupCreated}
        onStartDirect={(userId) => void ctrl.handleStartDirect(userId)}
        onSelectConversation={ctrl.handleSelectConversation}
      />

      {/* CENTER PANE: Active Thread */}
      <section
        onDragEnter={ctrl.handleThreadDragEnter}
        onDragOver={ctrl.handleThreadDragOver}
        onDragLeave={ctrl.handleThreadDragLeave}
        onDrop={ctrl.handleThreadDrop}
        className={`relative min-h-0 min-w-0 flex-1 flex-col bg-[var(--color-11)] ${
          ctrl.mobileShowThread ? 'flex' : 'hidden min-[768px]:flex'
        }`}
      >
        {ctrl.isDraggingFiles && ctrl.activeConversation && (
          <div className="bg-[var(--color-11)]/95 pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--color-02)] text-center shadow-lg">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-[var(--color-02)]">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-[var(--color-01)]">
              {t('chat.dropFilesTitle')}
            </p>
            <p className="mt-1 text-xs text-[var(--color-05)]">
              {t('chat.dropFilesHint')}
            </p>
          </div>
        )}
        {!ctrl.activeConversation && ctrl.isThreadLoading ? (
          <MessengerThreadLoadingSkeleton
            onBackToList={ctrl.handleBackToList}
          />
        ) : !ctrl.activeConversation ? (
          <MessengerThreadEmptyState
            conversationsError={ctrl.conversationsError}
            conversationsLoading={ctrl.conversationsLoading}
            onRetry={() => {
              void ctrl.refreshConversations();
              if (ctrl.activeConversationId) {
                void ctrl.loadMessages(ctrl.activeConversationId, {
                  force: true,
                });
              }
            }}
            onBackToList={ctrl.handleBackToList}
            onOpenCreateGroup={() => {
              ctrl.setMobileShowThread(false);
              ctrl.setShowCreateGroupPanel(true);
            }}
          />
        ) : (
          <>
            <MessengerThreadHeader
              activeConversation={ctrl.activeConversation}
              isDesktop={ctrl.isDesktop}
              isConnected={ctrl.isConnected}
              peerUsername={ctrl.peerUsername}
              activePeerIsOnline={ctrl.activePeerIsOnline}
              activeDirectPresenceLabel={ctrl.activeDirectPresenceLabel}
              activeGroupPresence={ctrl.activeGroupPresence}
              isBusyStarting={ctrl.isBusyStarting}
              showAddMembers={ctrl.showAddMembers}
              showInfoPane={ctrl.showInfoPane}
              mobileShowInfo={ctrl.mobileShowInfo}
              onBackToList={ctrl.handleBackToList}
              onStartCall={(convId, type) => void ctrl.startCall(convId, type)}
              onOpenAddMembers={ctrl.handleOpenAddMembers}
              onToggleInfoPane={() => ctrl.setShowInfoPane((prev) => !prev)}
              onToggleMobileInfo={() => ctrl.setMobileShowInfo((prev) => !prev)}
            />

            <ActiveCallBanner conversationId={ctrl.activeConversation.id} />

            <MessengerMessageList
              messagesContainerRef={ctrl.messagesContainerRef}
              activeConversation={ctrl.activeConversation}
              activeMessages={ctrl.activeMessages}
              isLoadingActiveMessages={ctrl.isLoadingActiveMessages}
              isDesktop={ctrl.isDesktop}
              currentUserId={ctrl.currentUserId}
              activeLang={ctrl.activeLang}
              nowMs={ctrl.nowMs}
              activePeerIsOnline={ctrl.activePeerIsOnline}
              activeReactionMsgId={ctrl.activeReactionMsgId}
              highlightedMessageId={ctrl.highlightedMessageId}
              onScrollMessages={ctrl.handleMessagesScroll}
              onCancelLongPress={ctrl.cancelLongPress}
              onOpenAddMembers={ctrl.handleOpenAddMembers}
              onQuoteMessage={ctrl.handleQuoteMessage}
              onJumpToQuotedMessage={ctrl.jumpToQuotedMessage}
              onOpenReactionForMessage={ctrl.openReactionForMessage}
              onCloseReactionBar={ctrl.closeReactionBar}
              registerBubbleRef={ctrl.registerBubbleRef}
              getAnchorEl={ctrl.getAnchorEl}
              getMessageGestureProps={ctrl.getMessageGestureProps}
              onToggleMessageReaction={(convId, msgId, emoji) =>
                void ctrl.toggleMessageReaction(convId, msgId, emoji)
              }
            />

            <ChatComposer
              ref={ctrl.composerHandleRef}
              conversationId={ctrl.activeConversationId}
              conversation={ctrl.activeConversation}
              sendMessage={ctrl.sendMessage}
              sendStickerMessage={ctrl.sendStickerMessage}
              sendAttachmentsMessage={ctrl.sendAttachmentsMessage}
              onFocus={ctrl.handleComposerFocus}
              onBeforeSend={ctrl.pinToBottomOnSend}
              onTrayOpen={ctrl.pinToBottomOnTrayOpen}
              isKeyboardOverlay={ctrl.isKeyboardOverlay}
              mobileViewportHeight={ctrl.mobileViewport?.height ?? null}
              isDesktop={ctrl.isDesktop}
            />
          </>
        )}
      </section>

      {/* RIGHT PANE: Conversation Info, Group Members, Shared Posts */}
      {ctrl.showInfoPane && ctrl.activeConversation && (
        <aside className="hidden h-full w-[300px] shrink-0 flex-col overflow-y-auto border-l border-foreground/15 bg-[var(--color-11)] p-4 lg:flex xl:w-[320px]">
          {infoPaneNode}
        </aside>
      )}

      {/* MOBILE / TABLET SLIDE-OVER INFO & MEMBERS DRAWER (< lg) */}
      {ctrl.mobileShowInfo && ctrl.activeConversation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('chat.infoTitle')}
          onClick={() => ctrl.setMobileShowInfo(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-[min(90vw,340px)] flex-col overflow-y-auto border-l border-foreground/20 bg-[var(--color-11)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-foreground/15 pb-2.5">
              <span className="text-sm font-bold text-[var(--color-01)]">
                {t('chat.infoTitle')}
              </span>
              <button
                type="button"
                onClick={() => ctrl.setMobileShowInfo(false)}
                aria-label={t('chat.closeInfo')}
                className="rounded-full p-1 text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {infoPaneNode}
          </aside>
        </div>
      )}
      {ctrl.sharedMediaInThread.length > 0 && (
        <ChatMediaViewerModal
          items={ctrl.sharedMediaInThread}
          activeIndex={ctrl.infoLightboxIndex}
          onChangeIndex={ctrl.setInfoLightboxIndex}
        />
      )}

      {ctrl.chatNotice && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-primary/30 bg-[var(--color-11)] px-3.5 py-2.5 text-xs text-[var(--color-01)] shadow-xl sm:bottom-6 sm:max-w-[340px]"
        >
          <span className="min-w-0 flex-1 break-words">{ctrl.chatNotice}</span>
          <button
            type="button"
            onClick={ctrl.clearChatNotice}
            aria-label={t('chat.dismissNoticeAria')}
            className="shrink-0 rounded-full p-0.5 text-[var(--color-05)] hover:text-[var(--color-01)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </main>
  );
}
