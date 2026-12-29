'use client';

import { Link } from '@tanstack/react-router';
import { Check, Loader2, Pencil, RotateCcw, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import {
  getGroupMemberSecondaryLabel,
  getMemberDisplayName,
  getMemberNickname,
  getMemberRealName,
  resolveUserPresence,
} from '@/components/chat/chatHelpers';

import { useChatActions, useChatPresence } from '@/providers/ChatProvider';
import { GROUP_NICKNAME_MAX_LENGTH } from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type { IChatConversation, IChatParticipant } from '@/types/model/chat';

interface GroupMemberListProps {
  conversation: IChatConversation;
  compact?: boolean;
  onFeedback?: (message: string) => void;
}

export default function GroupMemberList({
  conversation,
  compact = false,
  onFeedback,
}: GroupMemberListProps) {
  const { t } = useTranslation();
  const { updateMemberNickname } = useChatActions();
  const presenceByUserId = useChatPresence();

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [draftNickname, setDraftNickname] = useState('');
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);
  const [editError, setEditError] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeConversationIdRef = useRef(conversation.id);
  activeConversationIdRef.current = conversation.id;

  useEffect(() => {
    setEditingMemberId(null);
    setDraftNickname('');
    setSavingMemberId(null);
    setEditError('');
  }, [conversation.id]);

  useEffect(() => {
    if (!editingMemberId) return;
    const rafId = window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      try {
        el.select();
      } catch {
        // Ignore selection errors on unsupported inputs
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [editingMemberId]);

  const startEditing = (member: IChatParticipant) => {
    if (savingMemberId) return;
    setEditingMemberId(member.id);
    setDraftNickname(getMemberNickname(member));
    setEditError('');
  };

  const cancelEditing = () => {
    if (savingMemberId) return;
    setEditingMemberId(null);
    setDraftNickname('');
    setEditError('');
  };

  const commitNickname = async (
    member: IChatParticipant,
    nextRawValue: string | null,
  ) => {
    if (savingMemberId) return;

    const existingNickname = getMemberNickname(member);
    const trimmed = typeof nextRawValue === 'string' ? nextRawValue.trim() : '';
    const normalized =
      trimmed.length > 0 ? trimmed.slice(0, GROUP_NICKNAME_MAX_LENGTH) : null;

    if ((normalized || '') === existingNickname) {
      setEditingMemberId(null);
      setDraftNickname('');
      setEditError('');
      return;
    }

    const targetConversationId = conversation.id;
    setSavingMemberId(member.id);
    setEditError('');

    try {
      const updated = await updateMemberNickname(
        targetConversationId,
        member.id,
        normalized,
      );
      if (activeConversationIdRef.current !== targetConversationId) return;
      if (updated) {
        setEditingMemberId(null);
        setDraftNickname('');
        onFeedback?.(
          normalized
            ? t('chat.nicknameSavedFeedback')
            : t('chat.nicknameClearedFeedback'),
        );
      }
    } catch (err: unknown) {
      if (activeConversationIdRef.current !== targetConversationId) return;
      setEditError(
        isApiError(err) && err.message.trim()
          ? err.message.trim()
          : t('chat.nicknameSaveError'),
      );
    } finally {
      if (activeConversationIdRef.current === targetConversationId) {
        setSavingMemberId(null);
      }
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    member: IChatParticipant,
  ) => {
    if (
      e.nativeEvent.isComposing ||
      (e.nativeEvent as KeyboardEvent).keyCode === 229
    ) {
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      void commitNickname(member, draftNickname);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelEditing();
    }
  };

  const members = conversation.members || [];

  return (
    <div
      className={`${
        compact ? 'max-h-40 space-y-1' : 'max-h-64 space-y-1.5'
      } overflow-y-auto pr-1`}
    >
      {members.map((member) => {
        const nickname = getMemberNickname(member);
        const hasNickname = Boolean(nickname);
        const realName = getMemberRealName(member, t('chat.memberFallback'));
        const primaryName = getMemberDisplayName(
          member,
          t('chat.memberFallback'),
        );
        const secondaryLabel = getGroupMemberSecondaryLabel(member);
        const memberPresence = resolveUserPresence(member, presenceByUserId);
        const isMemberOnline = Boolean(memberPresence?.isOnline);
        const isEditing = editingMemberId === member.id;
        const isSaving = savingMemberId === member.id;

        if (isEditing) {
          return (
            <div
              key={member.id}
              className={`space-y-1.5 rounded-xl border border-[var(--color-02)]/40 bg-primary/[0.05] ${
                compact ? 'p-2' : 'p-2.5'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <ChatUserAvatar
                    user={member}
                    size="xs"
                    showOnlineDot={isMemberOnline}
                  />
                  <span className="truncate text-[11px] font-semibold text-[var(--color-01)]">
                    {realName}
                  </span>
                </div>
                <span className="shrink-0 text-[10px] tabular-nums text-[var(--color-05)]">
                  {draftNickname.length}/{GROUP_NICKNAME_MAX_LENGTH}
                </span>
              </div>

              <input
                ref={inputRef}
                type="text"
                value={draftNickname}
                disabled={isSaving}
                maxLength={GROUP_NICKNAME_MAX_LENGTH}
                onChange={(e) => {
                  setDraftNickname(e.target.value);
                  if (editError) setEditError('');
                }}
                onKeyDown={(e) => handleKeyDown(e, member)}
                placeholder={t('chat.nicknamePlaceholder', { name: realName })}
                aria-label={t('chat.nicknameInputAria', { name: realName })}
                className="w-full rounded-lg border border-foreground/25 bg-[var(--color-11)] px-2.5 py-1.5 text-base text-[var(--color-01)] outline-none placeholder:text-[var(--color-05)] focus:border-[var(--color-02)] disabled:opacity-60 sm:text-xs"
              />

              {editError && (
                <p
                  role="alert"
                  className="break-words text-[11px] font-medium text-rose-500"
                >
                  {editError}
                </p>
              )}

              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                {hasNickname ? (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void commitNickname(member, null)}
                    aria-label={t('chat.clearNicknameAria', { name: realName })}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 transition-colors hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{t('chat.clearNickname')}</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={cancelEditing}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                    <span>{t('common.cancel')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void commitNickname(member, draftNickname)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-02)] px-2.5 py-1 text-[11px] font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSaving ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    <span>{t('common.save')}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        }

        return (
          <div
            key={member.id}
            className={`group/member flex items-center gap-1.5 rounded-xl transition-colors hover:bg-foreground/[0.08] ${
              compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
            }`}
          >
            <Link
              to="/$username"
              params={{ username: member.username }}
              className={`flex min-w-0 flex-1 items-center ${
                compact ? 'gap-2' : 'gap-2.5'
              }`}
            >
              <ChatUserAvatar
                user={member}
                size={compact ? 'xs' : 'sm'}
                showOnlineDot={isMemberOnline}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p
                    className={`truncate font-semibold text-[var(--color-01)] ${
                      compact ? 'text-[11px]' : 'text-xs'
                    }`}
                  >
                    {primaryName}
                  </p>
                  {isMemberOnline && (
                    <span className="shrink-0 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                      {t('chat.presenceOnline')}
                    </span>
                  )}
                </div>
                {secondaryLabel && (
                  <p
                    className={`truncate text-[var(--color-05)] ${
                      compact ? 'text-[10px]' : 'text-[11px]'
                    }`}
                  >
                    {secondaryLabel}
                  </p>
                )}
              </div>
            </Link>

            {member.role && member.role !== 'member' && (
              <span
                className={`shrink-0 rounded-full bg-primary/15 font-semibold text-[var(--color-02)] ${
                  compact
                    ? 'px-1.5 py-0.5 text-[9px]'
                    : 'px-2 py-0.5 text-[10px]'
                }`}
              >
                {member.role === 'owner' || member.role === 'admin'
                  ? t('chat.adminBadge')
                  : member.role}
              </span>
            )}

            <button
              type="button"
              onClick={() => startEditing(member)}
              title={
                hasNickname
                  ? t('chat.editNicknameTitle')
                  : t('chat.setNicknameTitle')
              }
              aria-label={t('chat.editMemberNicknameAria', { name: realName })}
              className={`inline-flex shrink-0 items-center justify-center rounded-full text-[var(--color-05)] opacity-80 transition-[opacity,color,background-color] hover:bg-primary/15 hover:text-[var(--color-02)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] sm:opacity-60 sm:group-hover/member:opacity-100 ${
                compact ? 'h-6 w-6' : 'h-7 w-7'
              }`}
            >
              <Pencil className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
