'use client';

import { X } from 'lucide-react';
import React, { lazy, Suspense, useRef } from 'react';

import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';
import { useInitialAuth } from '@/hooks/useAuthViewer';

import ActiveCallBanner from '@/components/call/ActiveCallBanner';
import ChatComposer from '@/components/chat/ChatComposer';
import {
  MessengerAuthGate,
  MessengerThreadEmptyState,
  MessengerThreadLoadingSkeleton,
  MessengerWorkspaceSkeleton,
} from '@/components/chat/messenger/MessengerEmptyState';
import MessengerInfoPane from '@/components/chat/messenger/MessengerInfoPane';
import MessengerMessageList from '@/components/chat/messenger/MessengerMessageList';
import MessengerSidebar from '@/components/chat/messenger/MessengerSidebar';
import MessengerThreadHeader from '@/components/chat/messenger/MessengerThreadHeader';
import { useMessengerController } from '@/components/chat/messenger/useMessengerController';
import { ChatFileDropOverlay } from '@/components/chat/shared/useChatFileDrop';

const LazyChatMediaViewerModal = lazy(
  () => import('@/components/chat/ChatMediaViewerModal'),
);

export default function MessengerWorkspace() {
  const initialAuth = useInitialAuth();
  const ctrl = useMessengerController();
  const { t } = ctrl;
  const mobileInfoDrawerRef = useRef<HTMLElement | null>(null);

  useAccessibleDialog({
    open: Boolean(ctrl.mobileShowInfo && ctrl.activeConversation),
    containerRef: mobileInfoDrawerRef,
    onClose: () => ctrl.setMobileShowInfo(false),
    disableEscape: ctrl.infoLightboxIndex !== null,
    lockScroll: true,
  });

  if (!ctrl.mounted) {
    if (!initialAuth.isAuthenticated) {
      return (
        <div className="relative z-20 flex min-h-0 w-full flex-1 flex-col bg-[var(--color-11)]">
          <MessengerAuthGate
            queryConversationId={ctrl.queryConversationId}
            onLogin={ctrl.handleLoginRedirect}
          />
        </div>
      );
    }
    return <MessengerWorkspaceSkeleton />;
  }

  if (!ctrl.isAuthenticated) {
    return (
      <div className="relative z-20 flex min-h-0 w-full flex-1 flex-col bg-[var(--color-11)]">
        <MessengerAuthGate
          queryConversationId={ctrl.queryConversationId}
          onLogin={ctrl.handleLoginRedirect}
        />
      </div>
    );
  }

  const infoPaneNode = ctrl.activeConversation ? (
    <MessengerInfoPane
      activeConversation={ctrl.activeConversation}
      currentUserId={ctrl.currentUserId}
      peerUsername={ctrl.peerUsername}
      nowMs={ctrl.nowMs}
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
          : 'relative z-20 flex min-h-0 w-full flex-1 overflow-hidden bg-[var(--color-11)] text-[var(--color-01)]'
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
        <ChatFileDropOverlay
          visible={Boolean(ctrl.isDraggingFiles && ctrl.activeConversation)}
          compact={false}
        />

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
              nowMs={ctrl.nowMs}
              isBusyStarting={ctrl.isBusyStarting}
              showAddMembers={ctrl.showAddMembers}
              showInfoPane={ctrl.showInfoPane}
              mobileShowInfo={ctrl.mobileShowInfo}
              onBackToList={ctrl.handleBackToList}
              onStartCall={ctrl.startCall}
              onOpenAddMembers={ctrl.handleOpenAddMembers}
              onToggleInfoPane={() => ctrl.setShowInfoPane((prev) => !prev)}
              onToggleMobileInfo={() => ctrl.setMobileShowInfo((prev) => !prev)}
            />

            <ActiveCallBanner conversationId={ctrl.activeConversation.id} />

            <MessengerMessageList
              messagesContainerRef={ctrl.messagesContainerRef}
              activeConversation={ctrl.activeConversation}
              activeMessages={ctrl.activeMessages}
              activePagination={ctrl.activePagination}
              isLoadingActiveMessages={ctrl.isLoadingActiveMessages}
              isDesktop={ctrl.isDesktop}
              currentUserId={ctrl.currentUserId}
              activeLang={ctrl.activeLang}
              nowMs={ctrl.nowMs}
              activeReactionMsgId={ctrl.activeReactionMsgId}
              highlightedMessageId={ctrl.highlightedMessageId}
              isScrolledUp={ctrl.isScrolledUp}
              unreadNewCount={ctrl.unreadNewCount}
              onScrollMessages={ctrl.handleMessagesScroll}
              onLoadOlder={ctrl.handleLoadOlder}
              onJumpToLatest={ctrl.jumpToLatest}
              onCancelLongPress={ctrl.cancelLongPress}
              onOpenAddMembers={ctrl.handleOpenAddMembers}
              onQuoteMessage={ctrl.handleQuoteMessage}
              onJumpToQuotedMessage={ctrl.jumpToQuotedMessage}
              onOpenReactionForMessage={ctrl.openReactionForMessage}
              onCloseReactionBar={ctrl.closeReactionBar}
              onRetryFailedMessage={ctrl.retryFailedMessage}
              onDismissFailedMessage={ctrl.dismissFailedMessage}
              registerBubbleRef={ctrl.registerBubbleRef}
              getAnchorEl={ctrl.getAnchorEl}
              getMessageGestureProps={ctrl.getMessageGestureProps}
              onToggleMessageReaction={ctrl.toggleMessageReaction}
            />

            <div className="shrink-0 [contain:layout_style]">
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
            </div>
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
            ref={mobileInfoDrawerRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-[min(90vw,340px)] flex-col overflow-y-auto border-l border-foreground/20 bg-[var(--color-11)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl outline-none"
          >
            <div className="mb-3 flex items-center justify-between border-b border-foreground/15 pb-2">
              <span className="text-sm font-bold text-[var(--color-01)]">
                {t('chat.infoTitle')}
              </span>
              <button
                type="button"
                onClick={() => ctrl.setMobileShowInfo(false)}
                aria-label={t('chat.closeInfo')}
                className="inline-flex h-11 w-11 -mr-2 items-center justify-center rounded-full text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {infoPaneNode}
          </aside>
        </div>
      )}
      {ctrl.sharedMediaInThread.length > 0 && ctrl.infoLightboxIndex !== null && (
        <Suspense fallback={null}>
          <LazyChatMediaViewerModal
            items={ctrl.sharedMediaInThread}
            activeIndex={ctrl.infoLightboxIndex}
            onChangeIndex={ctrl.setInfoLightboxIndex}
          />
        </Suspense>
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
            className="inline-flex h-11 w-11 -my-2 -mr-2 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] hover:text-[var(--color-01)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </main>
  );
}
