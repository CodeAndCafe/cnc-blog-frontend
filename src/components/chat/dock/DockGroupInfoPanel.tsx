'use client';

import { UserPlus, Users, X } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import GroupAddMembersPicker from '@/components/chat/GroupAddMembersPicker';
import GroupAvatarControl from '@/components/chat/GroupAvatarControl';
import GroupMemberList from '@/components/chat/GroupMemberList';

import type { IChatConversation } from '@/types/model/chat';

interface DockGroupInfoPanelProps {
  conversation: IChatConversation;
  currentUserId: string;
  showDockAddMembers: boolean;
  onToggleAddMembers: () => void;
  onClosePanel: () => void;
  onCloseAddMembers: () => void;
  onFeedback: (message: string) => void;
}

export default function DockGroupInfoPanel({
  conversation,
  currentUserId,
  showDockAddMembers,
  onToggleAddMembers,
  onClosePanel,
  onCloseAddMembers,
  onFeedback,
}: DockGroupInfoPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="max-h-[70%] shrink-0 space-y-2.5 overflow-y-auto border-b border-foreground/15 bg-[var(--color-11)] px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-01)]">
          <Users className="h-3.5 w-3.5 text-[var(--color-02)]" />
          <span>{t('chat.groupInfoHeading')}</span>
        </span>
        <button
          type="button"
          onClick={onClosePanel}
          aria-label={t('chat.closeMembersAria')}
          className="rounded-full p-1 text-[var(--color-05)] hover:bg-foreground/10 hover:text-[var(--color-01)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <GroupAvatarControl
        conversation={conversation}
        size="md"
        compact
        onFeedback={onFeedback}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
            {t('chat.groupMembersHeading', {
              count:
                conversation.memberCount || conversation.members?.length || 0,
            })}
          </p>
          <button
            type="button"
            onClick={onToggleAddMembers}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
              showDockAddMembers
                ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                : 'bg-primary/10 text-[var(--color-02)] hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))]'
            }`}
          >
            <UserPlus className="h-2.5 w-2.5" />
            <span>{t('chat.addMembers')}</span>
          </button>
        </div>

        {showDockAddMembers && (
          <GroupAddMembersPicker
            conversation={conversation}
            currentUserId={currentUserId}
            compact
            autoFocus
            onAdded={(_updated, addedCount) => {
              onCloseAddMembers();
              onFeedback(
                t('chat.addedMembersFeedback', {
                  count: addedCount,
                }),
              );
            }}
            onCancel={onCloseAddMembers}
          />
        )}

        <GroupMemberList
          conversation={conversation}
          compact
          onFeedback={onFeedback}
        />
      </div>
    </div>
  );
}
