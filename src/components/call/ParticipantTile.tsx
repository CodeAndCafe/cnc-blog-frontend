'use client';

import type { ConnectionQuality, Track } from 'livekit-client';
import { MicOff, Monitor, Wifi, WifiOff } from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';

interface ParticipantTileProps {
  displayName: string;
  username?: string;
  avatarUrl?: string;
  isLocal: boolean;
  isSpeaking?: boolean;
  micEnabled?: boolean;
  videoTrack: Track | null;
  connectionQuality?: ConnectionQuality | 'unknown';
  isScreenShare?: boolean;
  compact?: boolean;
  className?: string;
}

function getQualityMeta(quality: ConnectionQuality | 'unknown' | undefined): {
  labelKey: string;
  colorClass: string;
  isLost: boolean;
} | null {
  switch (quality) {
    case 'excellent':
      return {
        labelKey: 'call.qualityExcellent',
        colorClass: 'text-emerald-600 dark:text-emerald-400',
        isLost: false,
      };
    case 'good':
      return {
        labelKey: 'call.qualityGood',
        colorClass: 'text-emerald-600 dark:text-emerald-400',
        isLost: false,
      };
    case 'poor':
      return {
        labelKey: 'call.qualityPoor',
        colorClass: 'text-amber-600 dark:text-amber-400',
        isLost: false,
      };
    case 'lost':
      return {
        labelKey: 'call.qualityLost',
        colorClass: 'text-rose-600 dark:text-rose-400',
        isLost: true,
      };
    default:
      return null;
  }
}

const ParticipantTile = React.memo(function ParticipantTile({
  displayName,
  username = '',
  avatarUrl = '',
  isLocal,
  isSpeaking = false,
  micEnabled = true,
  videoTrack,
  connectionQuality = 'unknown',
  isScreenShare = false,
  compact = false,
  className = '',
}: ParticipantTileProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !videoTrack) return;

    videoTrack.attach(el);
    return () => {
      videoTrack.detach(el);
    };
  }, [videoTrack]);

  const hasVideo = Boolean(videoTrack);
  const mirrorVideo = isLocal && !isScreenShare;
  const qualityMeta = isScreenShare ? null : getQualityMeta(connectionQuality);
  const labelText = isScreenShare
    ? isLocal
      ? t('call.yourScreenShare')
      : t('call.userScreenShare', { name: displayName })
    : isLocal
      ? `${displayName} (${t('call.youSuffix')})`
      : displayName;

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border bg-[var(--surface-elevated)] transition-shadow ${
        isSpeaking && !isScreenShare
          ? 'border-[var(--color-02)] shadow-[0_0_0_4px_hsl(var(--primary)/0.18)] ring-2 ring-[var(--color-02)]'
          : 'border-[var(--border-subtle)]'
      } ${className}`}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full ${
            isScreenShare
              ? 'bg-[var(--surface-card)] object-contain'
              : 'object-cover'
          } ${mirrorVideo ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-center">
          <div
            className={`relative rounded-full p-1 transition-all ${
              isSpeaking
                ? 'ring-2 ring-[var(--color-02)] ring-offset-2 ring-offset-[var(--surface-elevated)]'
                : ''
            }`}
          >
            <ChatUserAvatar
              user={{
                fullName: displayName,
                username,
                avatarUrl,
              }}
              fallbackName={displayName}
              size={compact ? 'md' : 'lg'}
            />
          </div>
          {!compact && (
            <div className="max-w-[200px]">
              <p className="truncate text-sm font-semibold text-[var(--color-01)]">
                {displayName}
              </p>
              {username && (
                <p className="truncate text-xs text-[var(--color-05)]">
                  @{username}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Top-right status badges */}
      <div className="pointer-events-none absolute right-2.5 top-2.5 flex items-center gap-1.5">
        {isScreenShare && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-02)] shadow-sm backdrop-blur-md">
            <Monitor className="h-3 w-3" />
            <span>{t('call.screenShareBadge')}</span>
          </span>
        )}
        {qualityMeta && (
          <span
            title={t(qualityMeta.labelKey)}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] shadow-sm backdrop-blur-md ${qualityMeta.colorClass}`}
          >
            {qualityMeta.isLost ? (
              <WifiOff className="h-3.5 w-3.5" />
            ) : (
              <Wifi className="h-3.5 w-3.5" />
            )}
          </span>
        )}
      </div>

      {/* Bottom-left participant label + mute indicator */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] px-2.5 py-1 text-[var(--color-01)] shadow-sm backdrop-blur-md">
        {!isScreenShare && !micEnabled && (
          <MicOff
            aria-label={t('call.mutedAria')}
            className="h-3 w-3 shrink-0 text-rose-600 dark:text-rose-400"
          />
        )}
        <span
          className={`truncate font-medium ${
            compact ? 'text-[10px]' : 'text-xs'
          }`}
        >
          {labelText}
        </span>
      </div>
    </div>
  );
});

export default ParticipantTile;
