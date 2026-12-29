'use client';

import { Camera, Loader2, Trash2, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatConversationAvatar } from '@/components/chat/ChatAvatar';
import {
  getConversationDisplayTitle,
  getConversationSubtitle,
} from '@/components/chat/chatHelpers';

import { useChatActions } from '@/providers/ChatProvider';
import {
  GROUP_AVATAR_MAX_BYTES,
  isAllowedGroupAvatarFile,
} from '@/requests/chat';
import { isApiError } from '@/utils/error';

import type { IChatConversation } from '@/types/model/chat';

interface GroupAvatarControlProps {
  conversation: IChatConversation;
  size?: 'md' | 'lg';
  compact?: boolean;
  onFeedback?: (message: string) => void;
}

const ACCEPTED_AVATAR_MIMES = 'image/jpeg,image/png,image/webp,image/gif';

export default function GroupAvatarControl({
  conversation,
  size = 'lg',
  compact = false,
  onFeedback,
}: GroupAvatarControlProps) {
  const { t } = useTranslation();
  const { uploadGroupAvatar, removeGroupAvatar } = useChatActions();

  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeConversationIdRef = useRef(conversation.id);
  activeConversationIdRef.current = conversation.id;

  useEffect(() => {
    setError('');
    setUploading(false);
    setRemoving(false);
  }, [conversation.id]);

  const hasCustomAvatar = Boolean((conversation.avatarUrl || '').trim());
  const isBusy = uploading || removing;

  const handleOpenPicker = () => {
    if (isBusy) return;
    setError('');
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size === 0) {
      setError(t('chat.attachmentEmptyFileError'));
      return;
    }

    if (!isAllowedGroupAvatarFile(file)) {
      setError(t('chat.groupAvatarInvalidType'));
      return;
    }

    if (file.size > GROUP_AVATAR_MAX_BYTES) {
      setError(t('chat.groupAvatarMaxSizeError', { maxMb: 5 }));
      return;
    }

    const targetConversationId = conversation.id;
    setUploading(true);
    setError('');

    try {
      const updated = await uploadGroupAvatar(targetConversationId, file);
      if (activeConversationIdRef.current !== targetConversationId) return;
      if (updated) {
        onFeedback?.(t('chat.groupAvatarUpdated'));
      }
    } catch (err: unknown) {
      if (activeConversationIdRef.current !== targetConversationId) return;
      setError(
        isApiError(err) && err.message.trim()
          ? err.message.trim()
          : t('chat.groupAvatarUploadError'),
      );
    } finally {
      if (activeConversationIdRef.current === targetConversationId) {
        setUploading(false);
      }
    }
  };

  const handleRemove = async () => {
    if (isBusy || !hasCustomAvatar) return;

    const targetConversationId = conversation.id;
    setRemoving(true);
    setError('');

    try {
      const updated = await removeGroupAvatar(targetConversationId);
      if (activeConversationIdRef.current !== targetConversationId) return;
      if (updated) {
        onFeedback?.(t('chat.groupAvatarRemoved'));
      }
    } catch (err: unknown) {
      if (activeConversationIdRef.current !== targetConversationId) return;
      setError(
        isApiError(err) && err.message.trim()
          ? err.message.trim()
          : t('chat.groupAvatarRemoveError'),
      );
    } finally {
      if (activeConversationIdRef.current === targetConversationId) {
        setRemoving(false);
      }
    }
  };

  const avatarTrigger = (
    <button
      type="button"
      disabled={isBusy}
      onClick={handleOpenPicker}
      title={
        hasCustomAvatar
          ? t('chat.changeGroupAvatar')
          : t('chat.uploadGroupAvatar')
      }
      aria-label={t('chat.changeGroupAvatarAria')}
      className="group/avatar relative inline-flex shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-11)] disabled:cursor-not-allowed"
    >
      <ChatConversationAvatar conversation={conversation} size={size} />
      <span
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white transition-opacity ${
          isBusy
            ? 'opacity-100'
            : 'opacity-0 group-hover/avatar:opacity-100 group-focus-visible/avatar:opacity-100'
        }`}
      >
        {isBusy ? (
          <Loader2
            className={`${size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} animate-spin`}
          />
        ) : (
          <Camera className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
        )}
      </span>
      <span
        aria-hidden="true"
        className={`absolute -bottom-0.5 -right-0.5 inline-flex items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm ring-2 ring-[var(--color-11)] transition-transform group-hover/avatar:scale-105 ${
          size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'
        }`}
      >
        {isBusy ? (
          <Loader2
            className={`${size === 'lg' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} animate-spin`}
          />
        ) : (
          <Camera className={size === 'lg' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} />
        )}
      </span>
    </button>
  );

  if (compact) {
    return (
      <div className="space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_AVATAR_MIMES}
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        <div className="flex items-center gap-2.5 rounded-xl border border-foreground/15 bg-foreground/[0.03] p-2">
          {avatarTrigger}

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-[var(--color-01)]">
              {getConversationDisplayTitle(conversation, t)}
            </p>
            <p className="truncate text-[10px] text-[var(--color-05)]">
              {getConversationSubtitle(conversation, t)}
            </p>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleOpenPicker}
                className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                ) : (
                  <Camera className="h-2.5 w-2.5" />
                )}
                <span>
                  {uploading
                    ? t('chat.groupAvatarUploading')
                    : hasCustomAvatar
                      ? t('chat.changeGroupAvatar')
                      : t('chat.uploadGroupAvatar')}
                </span>
              </button>

              {hasCustomAvatar && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleRemove()}
                  aria-label={t('chat.removeGroupAvatarAria')}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-300 dark:hover:text-white"
                >
                  {removing ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-2.5 w-2.5" />
                  )}
                  <span>
                    {removing
                      ? t('chat.groupAvatarRemoving')
                      : t('chat.removeGroupAvatar')}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-600 dark:text-rose-300"
          >
            <span className="min-w-0 flex-1 break-words">{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label={t('chat.dismissNoticeAria')}
              className="shrink-0 rounded-full p-0.5 hover:bg-rose-500/15"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_AVATAR_MIMES}
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />

      {avatarTrigger}

      <h3 className="mt-3 max-w-full truncate text-base font-bold text-[var(--color-01)]">
        {getConversationDisplayTitle(conversation, t)}
      </h3>
      <p className="mt-0.5 text-xs text-[var(--color-05)]">
        {getConversationSubtitle(conversation, t)}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={handleOpenPicker}
          className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3 py-1 text-[11px] font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-[hsl(var(--primary-foreground))] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Camera className="h-3 w-3" />
          )}
          <span>
            {uploading
              ? t('chat.groupAvatarUploading')
              : hasCustomAvatar
                ? t('chat.changeGroupAvatar')
                : t('chat.uploadGroupAvatar')}
          </span>
        </button>

        {hasCustomAvatar && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleRemove()}
            aria-label={t('chat.removeGroupAvatarAria')}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-300 dark:hover:text-white"
          >
            {removing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Trash2 className="h-3 w-3" />
            )}
            <span>
              {removing
                ? t('chat.groupAvatarRemoving')
                : t('chat.removeGroupAvatar')}
            </span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-2.5 flex w-full items-start justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-left text-[11px] text-rose-600 dark:text-rose-300"
        >
          <span className="min-w-0 flex-1 break-words">{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label={t('chat.dismissNoticeAria')}
            className="shrink-0 rounded-full p-0.5 hover:bg-rose-500/15"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
