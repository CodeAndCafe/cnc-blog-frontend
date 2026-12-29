'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  FileText,
  Image as ImageIcon,
  Paperclip,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';
import {
  formatDirectPresenceLabel,
  getConversationDisplayTitle,
  getConversationSubtitle,
  resolveUserPresence,
} from '@/components/chat/chatCoreHelpers';
import {
  AuthenticatedImageTile,
  ChatFileCard,
  ChatVideoPreviewTile,
} from '@/components/chat/ChatMessageAttachments';
import GroupAddMembersPicker from '@/components/chat/GroupAddMembersPicker';
import GroupAvatarControl from '@/components/chat/GroupAvatarControl';
import GroupMemberList from '@/components/chat/GroupMemberList';

import { useChatPresence } from '@/providers/ChatProvider';
import { isChatVideoAttachment } from '@/requests/chat';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type {
  IChatAttachment,
  IChatConversation,
  ISharedPostPreview,
} from '@/types/model/chat';

export interface MessengerInfoPaneProps {
  activeConversation: IChatConversation;
  currentUserId: string;
  peerUsername: string;
  nowMs: number;
  showAddMembers: boolean;
  onToggleAddMembers: () => void;
  onCloseAddMembers: () => void;
  memberFeedback: string;
  onClearMemberFeedback: () => void;
  onShowTempMemberFeedback: (message: string) => void;
  sharedMediaInThread: IChatAttachment[];
  sharedFilesInThread: IChatAttachment[];
  sharedPostsInThread: ISharedPostPreview[];
  onOpenLightbox: (index: number) => void;
}

const MessengerInfoPane = React.memo(function MessengerInfoPane({
  activeConversation,
  currentUserId,
  peerUsername,
  nowMs,
  showAddMembers,
  onToggleAddMembers,
  onCloseAddMembers,
  memberFeedback,
  onClearMemberFeedback,
  onShowTempMemberFeedback,
  sharedMediaInThread,
  sharedFilesInThread,
  sharedPostsInThread,
  onOpenLightbox,
}: MessengerInfoPaneProps) {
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

  return (
    <>
      {/* Profile / Group Summary */}
      <div className="flex flex-col items-center border-b border-foreground/15 pb-5 text-center">
        {activeConversation.kind === 'group' ? (
          <GroupAvatarControl
            conversation={activeConversation}
            size="lg"
            onFeedback={onShowTempMemberFeedback}
          />
        ) : (
          <>
            <ChatConversationAvatar
              conversation={activeConversation}
              size="lg"
              showOnlineDot={activePeerIsOnline}
            />
            <h3 className="mt-3 text-base font-bold text-[var(--color-01)]">
              {getConversationDisplayTitle(activeConversation, t)}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--color-05)]">
              {getConversationSubtitle(activeConversation, t)}
            </p>
            {activeDirectPresenceLabel && (
              <p
                className={`mt-1 inline-flex items-center gap-1.5 text-xs font-medium ${
                  activePeerIsOnline
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-[var(--color-05)]'
                }`}
              >
                {activePeerIsOnline && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-emerald-500"
                  />
                )}
                <span>{activeDirectPresenceLabel}</span>
              </p>
            )}

            {peerUsername && (
              <Link
                to="/$username"
                params={{ username: peerUsername }}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]"
              >
                <span>{t('chat.viewCvUser', { username: peerUsername })}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </>
        )}
      </div>

      {/* Group Members & Add Members */}
      {activeConversation.kind === 'group' && (
        <div className="border-b border-foreground/15 py-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
              <Users className="h-3.5 w-3.5" />
              <span>
                {t('chat.membersHeading', {
                  count:
                    activeConversation.memberCount ||
                    activeConversation.members?.length ||
                    0,
                })}
              </span>
            </h4>

            <button
              type="button"
              onClick={onToggleAddMembers}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                showAddMembers
                  ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                  : 'bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
              }`}
            >
              <UserPlus className="h-3 w-3" />
              <span>{t('chat.addMembers')}</span>
            </button>
          </div>

          {memberFeedback && (
            <div
              role="status"
              className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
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

          {/* Add member picker */}
          {showAddMembers && (
            <div className="mb-3">
              <GroupAddMembersPicker
                conversation={activeConversation}
                currentUserId={currentUserId}
                autoFocus
                onAdded={(_updated, addedCount) => {
                  onCloseAddMembers();
                  onShowTempMemberFeedback(
                    t('chat.addedMembersFeedback', { count: addedCount }),
                  );
                }}
                onCancel={onCloseAddMembers}
              />
            </div>
          )}

          {/* Members list with inline nickname editor */}
          <GroupMemberList
            conversation={activeConversation}
            onFeedback={onShowTempMemberFeedback}
          />
        </div>
      )}

      {/* Shared Media Section */}
      <div className="border-b border-foreground/15 py-4">
        <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
          <ImageIcon className="h-3.5 w-3.5" />
          <span>
            {t('chat.sharedMediaHeading', {
              count: sharedMediaInThread.length,
            })}
          </span>
        </h4>

        {sharedMediaInThread.length === 0 ? (
          <p className="rounded-xl border border-dashed border-foreground/20 px-3 py-4 text-center text-xs text-[var(--color-05)]">
            {t('chat.noSharedMedia')}
          </p>
        ) : (
          <div className="grid max-h-60 grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
            {sharedMediaInThread.map((mediaItem, idx) =>
              isChatVideoAttachment(mediaItem) ? (
                <ChatVideoPreviewTile
                  key={mediaItem.id}
                  attachment={mediaItem}
                  onClick={() => onOpenLightbox(idx)}
                  thumbnail
                  roundedClassName="rounded-xl"
                  className="aspect-square w-full"
                />
              ) : (
                <AuthenticatedImageTile
                  key={mediaItem.id}
                  attachment={mediaItem}
                  onClick={() => onOpenLightbox(idx)}
                  roundedClassName="rounded-xl"
                  className="aspect-square w-full"
                />
              ),
            )}
          </div>
        )}
      </div>

      {/* Shared Files Section */}
      <div className="border-b border-foreground/15 py-4">
        <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
          <Paperclip className="h-3.5 w-3.5" />
          <span>
            {t('chat.sharedFilesHeading', {
              count: sharedFilesInThread.length,
            })}
          </span>
        </h4>

        {sharedFilesInThread.length === 0 ? (
          <p className="rounded-xl border border-dashed border-foreground/20 px-3 py-4 text-center text-xs text-[var(--color-05)]">
            {t('chat.noSharedFiles')}
          </p>
        ) : (
          <div className="max-h-56 space-y-2 overflow-y-auto pr-0.5">
            {sharedFilesInThread.map((file) => (
              <ChatFileCard key={file.id} attachment={file} compact />
            ))}
          </div>
        )}
      </div>

      {/* Shared Posts Section */}
      <div className="py-4">
        <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-05)]">
          <FileText className="h-3.5 w-3.5" />
          <span>
            {t('chat.sharedPostsHeading', {
              count: sharedPostsInThread.length,
            })}
          </span>
        </h4>

        {sharedPostsInThread.length === 0 ? (
          <p className="rounded-xl border border-dashed border-foreground/20 px-3 py-4 text-center text-xs text-[var(--color-05)]">
            {t('chat.noSharedPosts')}
          </p>
        ) : (
          <div className="space-y-2">
            {sharedPostsInThread.map((post) => {
              const thumb = resolveMediaUrl(post.image);
              const blogId = post.slug || post.id;
              return (
                <Link
                  key={post.id || post.slug}
                  to="/blogs/$blogId"
                  params={{ blogId }}
                  className="group flex items-start gap-2.5 rounded-xl border border-foreground/15 p-2 transition-colors hover:border-[var(--color-02)]"
                >
                  {thumb && (
                    <img
                      src={thumb}
                      alt={post.title}
                      width={64}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-16 shrink-0 rounded-lg object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-semibold text-[var(--color-01)] group-hover:text-[var(--color-02)]">
                      {post.title}
                    </p>
                    {post.authorUsername && (
                      <p className="mt-0.5 truncate text-[10px] text-[var(--color-05)]">
                        @{post.authorUsername}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
});

export default MessengerInfoPane;
