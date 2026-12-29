'use client';

import { Maximize2, Mic, MicOff, Phone, PhoneOff, Video } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';

import { useCallActions, useCallSession } from '@/providers/CallProvider';
import { useChatStore } from '@/providers/ChatProvider';

function formatShortDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const CallPipWidget = React.memo(function CallPipWidget() {
  const { t } = useTranslation();
  const { activeSession } = useCallSession();
  const { toggleMic, setMinimized, leaveCall } = useCallActions();
  const { conversations } = useChatStore();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isPortraitPreview, setIsPortraitPreview] = useState(false);

  const isPipVisible = Boolean(activeSession && activeSession.minimized);

  useEffect(() => {
    if (!isPipVisible) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isPipVisible]);

  const remoteParticipants = activeSession
    ? activeSession.participants.filter((p) => !p.isLocal)
    : [];
  const primaryRemote =
    remoteParticipants.find((p) => p.isSpeaking && p.videoTrack) ||
    remoteParticipants.find((p) => p.videoTrack) ||
    remoteParticipants[0] ||
    null;

  const previewTrack =
    activeSession?.screenShareTile?.videoTrack ||
    primaryRemote?.videoTrack ||
    null;
  const isScreenPreview = Boolean(activeSession?.screenShareTile?.videoTrack);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !previewTrack || !isPipVisible) {
      setIsPortraitPreview(false);
      return;
    }

    const syncOrientation = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setIsPortraitPreview(el.videoHeight > el.videoWidth);
      }
    };

    el.addEventListener('loadedmetadata', syncOrientation);
    el.addEventListener('resize', syncOrientation);
    previewTrack.attach(el);
    syncOrientation();

    return () => {
      el.removeEventListener('loadedmetadata', syncOrientation);
      el.removeEventListener('resize', syncOrientation);
      previewTrack.detach(el);
      setIsPortraitPreview(false);
    };
  }, [previewTrack, isPipVisible]);

  if (!activeSession || !activeSession.minimized) {
    return null;
  }

  const { call, phase, micEnabled, connectedAtMs } = activeSession;
  const conversation = conversations.find((c) => c.id === call.conversationId);
  const groupAvatarUrl =
    call.conversationKind === 'group'
      ? (conversation?.avatarUrl ?? call.conversationAvatarUrl ?? null)
      : null;
  const timerBaseMs = call.answeredAt
    ? new Date(call.answeredAt).getTime()
    : connectedAtMs;
  const elapsedLabel =
    phase === 'reconnecting'
      ? t('call.reconnectingStatus')
      : phase === 'connecting'
        ? t('call.connectingStatus')
        : timerBaseMs &&
            !Number.isNaN(timerBaseMs) &&
            (call.status === 'active' || remoteParticipants.length > 0)
          ? formatShortDuration(nowMs - timerBaseMs)
          : t('call.ringingStatus');

  return (
    <aside
      aria-label={t('call.pipAria')}
      className="fixed bottom-20 left-3 z-[55] w-[256px] overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-popover)] text-[var(--color-01)] shadow-[var(--shadow-popover)] backdrop-blur-md sm:bottom-5 sm:left-5 sm:w-[288px]"
    >
      {/* Clickable preview area to expand */}
      <button
        type="button"
        onClick={() => setMinimized(false)}
        aria-label={t('call.expandBtn')}
        className="group relative block w-full text-left"
      >
        {previewTrack ? (
          <div
            className={`relative h-36 w-full overflow-hidden ${
              isPortraitPreview && !isScreenPreview
                ? 'bg-[#0b0d14]'
                : 'bg-[var(--surface-elevated)]'
            }`}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full ${
                isScreenPreview || isPortraitPreview
                  ? 'object-contain'
                  : 'object-cover'
              }`}
            />
            <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-01)] backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="tabular-nums">{elapsedLabel}</span>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-3.5 pb-2 pt-3.5">
            <div className="relative shrink-0">
              {call.conversationKind === 'group' && groupAvatarUrl ? (
                <ChatConversationAvatar
                  conversation={{
                    kind: 'group',
                    title: call.conversationTitle,
                    avatarUrl: groupAvatarUrl,
                  }}
                  size="md"
                  className={
                    primaryRemote?.isSpeaking
                      ? 'ring-2 ring-[var(--color-02)]'
                      : ''
                  }
                />
              ) : (
                <ChatUserAvatar
                  user={{
                    fullName:
                      primaryRemote?.displayName || call.conversationTitle,
                    username: primaryRemote?.username || '',
                    avatarUrl: primaryRemote?.avatarUrl || '',
                  }}
                  fallbackName={call.conversationTitle}
                  size="md"
                  className={
                    primaryRemote?.isSpeaking
                      ? 'ring-2 ring-[var(--color-02)]'
                      : ''
                  }
                />
              )}
              <span className="absolute -bottom-0.5 -right-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-[var(--surface-card)]">
                {call.callType === 'video' ? (
                  <Video className="h-2.5 w-2.5" />
                ) : (
                  <Phone className="h-2.5 w-2.5" />
                )}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-[var(--color-01)]">
                {call.conversationTitle || t('chat.conversationFallback')}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
                {elapsedLabel}
              </p>
            </div>
          </div>
        )}
      </button>

      {/* Bottom quick controls */}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3 py-2">
        <span className="min-w-0 truncate text-[11px] font-semibold text-[var(--color-05)]">
          {previewTrack
            ? call.conversationTitle || t('chat.conversationFallback')
            : t('call.participantCount', {
                count: Math.max(
                  activeSession.participants.length,
                  call.activeParticipantCount || 1,
                ),
              })}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void toggleMic()}
            title={micEnabled ? t('call.muteMic') : t('call.unmuteMic')}
            aria-label={micEnabled ? t('call.muteMic') : t('call.unmuteMic')}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
              micEnabled
                ? 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-300'
            }`}
          >
            {micEnabled ? (
              <Mic className="h-3.5 w-3.5" />
            ) : (
              <MicOff className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMinimized(false)}
            title={t('call.expandBtn')}
            aria-label={t('call.expandBtn')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void leaveCall()}
            title={t('call.endCallBtn')}
            aria-label={t('call.endCallBtn')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-white transition-colors hover:bg-rose-700"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
});

export default CallPipWidget;
