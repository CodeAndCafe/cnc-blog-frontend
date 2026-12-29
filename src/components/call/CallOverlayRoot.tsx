'use client';

import type { RemoteAudioTrack } from 'livekit-client';
import { AlertCircle, X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import CallPipWidget from '@/components/call/CallPipWidget';
import CallStageModal from '@/components/call/CallStageModal';
import IncomingCallModal from '@/components/call/IncomingCallModal';

import {
  useCallActions,
  useCallDirectory,
  useCallSession,
} from '@/providers/CallProvider';

const RemoteAudioTrackPlayer = React.memo(function RemoteAudioTrackPlayer({
  track,
}: {
  track: RemoteAudioTrack;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.setAttribute('playsinline', '');
    track.attach(el);
    void el.play().catch(() => {});
    return () => {
      track.detach(el);
    };
  }, [track]);

  return <audio ref={audioRef} autoPlay className="hidden" />;
});

const CallOverlayRoot = React.memo(function CallOverlayRoot() {
  const { t } = useTranslation();
  const { callNotice } = useCallDirectory();
  const { activeSession } = useCallSession();
  const { clearCallNotice } = useCallActions();

  const remoteAudioTracks = activeSession?.remoteAudioTracks || [];

  return (
    <div className="cv-no-print print:hidden">
      {/* Persistent hidden remote audio renderers (survives minimize/expand seamlessly) */}
      {remoteAudioTracks.map((item) => (
        <RemoteAudioTrackPlayer key={item.id} track={item.track} />
      ))}

      {/* Global non-intrusive call status / error notice */}
      {callNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-[4.5rem] z-[65] flex w-[min(92vw,420px)] -translate-x-1/2 items-start gap-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-popover)] px-4 py-3 text-xs text-[var(--color-01)] shadow-[var(--shadow-popover)] backdrop-blur-md"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-02)]" />
          <span className="min-w-0 flex-1 break-words leading-relaxed">
            {callNotice}
          </span>
          <button
            type="button"
            onClick={clearCallNotice}
            aria-label={t('chat.dismissNoticeAria')}
            className="shrink-0 rounded-full p-0.5 text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <IncomingCallModal />
      <CallStageModal />
      <CallPipWidget />
    </div>
  );
});

export default CallOverlayRoot;
