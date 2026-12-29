'use client';

import { Maximize2, Phone, Video } from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { useCallActions, useCallDirectory } from '@/providers/CallProvider';

interface ActiveCallBannerProps {
  conversationId: string;
  compact?: boolean;
}

const ActiveCallBanner = React.memo(function ActiveCallBanner({
  conversationId,
  compact = false,
}: ActiveCallBannerProps) {
  const { t } = useTranslation();
  const {
    activeCallsByConversation,
    activeSessionCallId,
    activeSessionMinimized,
    isBusyStarting,
  } = useCallDirectory();
  const { joinCall, setMinimized } = useCallActions();

  const liveCall = conversationId
    ? activeCallsByConversation[conversationId]
    : undefined;

  if (!liveCall) {
    return null;
  }

  const isInThisCall = activeSessionCallId === liveCall.id;

  // Hide banner when fullscreen stage for this exact call is already open
  if (isInThisCall && !activeSessionMinimized) {
    return null;
  }

  const isVideo = liveCall.callType === 'video';
  const participantCount = Math.max(1, liveCall.activeParticipantCount || 1);

  return (
    <div
      role="status"
      className={`flex shrink-0 items-center justify-between gap-2 border-b border-emerald-500/25 bg-emerald-500/10 text-[var(--color-01)] ${
        compact ? 'px-3 py-1.5' : 'px-3 py-2 sm:px-4'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>

        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
          {isVideo ? (
            <Video className="h-3.5 w-3.5" />
          ) : (
            <Phone className="h-3.5 w-3.5" />
          )}
        </span>

        <div className="min-w-0">
          <p className="truncate text-xs font-semibold leading-tight text-emerald-800 dark:text-emerald-200">
            {isInThisCall
              ? t('call.inCallBannerTitle')
              : isVideo
                ? t('call.ongoingVideoCall')
                : t('call.ongoingAudioCall')}
          </p>
          <p className="truncate text-[11px] leading-tight text-emerald-700/90 dark:text-emerald-300/90">
            {t('call.participantCount', { count: participantCount })}
          </p>
        </div>
      </div>

      {isInThisCall ? (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
        >
          <Maximize2 className="h-3 w-3" />
          <span>{t('call.returnToCall')}</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={isBusyStarting}
          onClick={() => void joinCall(liveCall)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isVideo ? (
            <Video className="h-3.5 w-3.5" />
          ) : (
            <Phone className="h-3.5 w-3.5" />
          )}
          <span>{t('call.joinBtn')}</span>
        </button>
      )}
    </div>
  );
});

export default ActiveCallBanner;
