'use client';

import type { ConnectionQuality, Track } from 'livekit-client';
import { Maximize2, MicOff, Monitor, Scan, Wifi, WifiOff } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { ChatUserAvatar } from '@/components/chat/ChatAvatar';

export type VideoFitMode = 'auto' | 'fit' | 'fill';

export interface VideoDimensions {
  width: number;
  height: number;
}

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
  fitMode?: VideoFitMode;
  fitSyncKey?: number;
  allowFitToggle?: boolean;
  onVideoDimensionsChange?: (dims: VideoDimensions | null) => void;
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
  fitMode = 'auto',
  fitSyncKey = 0,
  allowFitToggle = true,
  onVideoDimensionsChange,
  className = '',
}: ParticipantTileProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onVideoDimsChangeRef = useRef(onVideoDimensionsChange);
  onVideoDimsChangeRef.current = onVideoDimensionsChange;

  const [videoDims, setVideoDims] = useState<VideoDimensions | null>(null);
  const [containerDims, setContainerDims] = useState<VideoDimensions | null>(
    null,
  );
  const [localFitOverride, setLocalFitOverride] = useState<
    'fit' | 'fill' | null
  >(null);

  // Sync local override reset when stage-level Fit/Fill toggle changes
  useEffect(() => {
    setLocalFitOverride(null);
  }, [fitSyncKey]);

  // Reset per-tile override when track changes
  useEffect(() => {
    setLocalFitOverride(null);
  }, [videoTrack]);

  // Observe container dimensions for aspect-ratio mismatch detection
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const updateSize = (width: number, height: number) => {
      const nextW = Math.round(width);
      const nextH = Math.round(height);
      if (nextW <= 0 || nextH <= 0) return;
      setContainerDims((prev) =>
        prev && prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH },
      );
    };

    const rect = node.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      updateSize(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, []);

  // Attach LiveKit video track & track native videoWidth/videoHeight
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !videoTrack) {
      setVideoDims(null);
      onVideoDimsChangeRef.current?.(null);
      return;
    }

    const syncVideoDimensions = () => {
      const w = el.videoWidth;
      const h = el.videoHeight;
      if (w > 0 && h > 0) {
        const next = { width: w, height: h };
        setVideoDims((prev) =>
          prev && prev.width === w && prev.height === h ? prev : next,
        );
        onVideoDimsChangeRef.current?.(next);
      }
    };

    el.addEventListener('loadedmetadata', syncVideoDimensions);
    el.addEventListener('resize', syncVideoDimensions);
    el.addEventListener('playing', syncVideoDimensions);

    videoTrack.attach(el);
    syncVideoDimensions();

    return () => {
      el.removeEventListener('loadedmetadata', syncVideoDimensions);
      el.removeEventListener('resize', syncVideoDimensions);
      el.removeEventListener('playing', syncVideoDimensions);
      videoTrack.detach(el);
      setVideoDims(null);
      onVideoDimsChangeRef.current?.(null);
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

  const videoAspect =
    videoDims && videoDims.width > 0 && videoDims.height > 0
      ? videoDims.width / videoDims.height
      : null;
  const containerAspect =
    containerDims && containerDims.width > 0 && containerDims.height > 0
      ? containerDims.width / containerDims.height
      : null;

  const isAspectMismatch = Boolean(
    videoAspect &&
      containerAspect &&
      ((videoAspect > 1) !== (containerAspect > 1) ||
        Math.max(videoAspect / containerAspect, containerAspect / videoAspect) >
          1.35),
  );

  // Screen share is always fit; mismatched camera feeds default to fit so faces are never cropped/zoomed
  const effectiveFit: 'fit' | 'fill' = isScreenShare
    ? 'fit'
    : localFitOverride !== null
      ? localFitOverride
      : fitMode === 'fit' || fitMode === 'fill'
        ? fitMode
        : !videoAspect || isAspectMismatch
          ? 'fit'
          : 'fill';

  const useStudioLetterbox =
    hasVideo && effectiveFit === 'fit' && !isScreenShare;
  const useTightStudioFrame = Boolean(
    useStudioLetterbox &&
      !compact &&
      videoDims &&
      videoAspect &&
      containerAspect &&
      isAspectMismatch,
  );
  const isHeightConstrained = Boolean(
    videoAspect && containerAspect && videoAspect < containerAspect,
  );
  const showFitToggleButton =
    hasVideo && !isScreenShare && allowFitToggle && !compact;

  const nextToggleTitle =
    effectiveFit === 'fit' ? t('call.fillFrameBtn') : t('call.fitFrameBtn');

  return (
    <div
      ref={containerRef}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border transition-shadow ${
        useStudioLetterbox ? 'bg-[#0b0d14]' : 'bg-[var(--surface-elevated)]'
      } ${
        isSpeaking && !isScreenShare
          ? 'border-[var(--color-02)] shadow-[0_0_0_4px_hsl(var(--primary)/0.18)] ring-2 ring-[var(--color-02)]'
          : 'border-[var(--border-subtle)]'
      } ${className}`}
    >
      {/* Subtle studio ambient backdrop when letterboxing portrait/landscape streams */}
      {useStudioLetterbox && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.16)_0%,rgba(13,15,24,0.92)_62%,rgba(7,8,12,0.98)_100%)]"
        />
      )}

      {hasVideo ? (
        <div
          className={`relative z-[1] flex h-full w-full items-center justify-center ${
            useTightStudioFrame ? 'p-1.5 sm:p-2.5' : ''
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={
              useTightStudioFrame && videoDims
                ? { aspectRatio: `${videoDims.width} / ${videoDims.height}` }
                : undefined
            }
            className={`${
              useTightStudioFrame
                ? `${
                    isHeightConstrained
                      ? 'h-full w-auto max-w-full'
                      : 'h-auto max-h-full w-full'
                  } rounded-xl bg-black/40 object-contain shadow-[0_14px_44px_rgba(0,0,0,0.55)] ring-1 ring-white/15`
                : `h-full w-full ${
                    isScreenShare
                      ? 'bg-[var(--surface-card)] object-contain'
                      : effectiveFit === 'fit'
                        ? 'object-contain'
                        : 'object-cover'
                  }`
            } ${mirrorVideo ? '-scale-x-100' : ''}`}
          />
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-center">
          <div
            className={`relative rounded-full p-1 transition-[box-shadow,transform,border-color,background-color] ${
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

      {/* Top-right status badges & Fit/Fill toggle */}
      <div className="pointer-events-none absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
        {showFitToggleButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLocalFitOverride(effectiveFit === 'fit' ? 'fill' : 'fit');
            }}
            title={nextToggleTitle}
            aria-label={nextToggleTitle}
            aria-pressed={effectiveFit === 'fill'}
            className="pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] text-[var(--color-01)] shadow-sm backdrop-blur-md transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
          >
            {effectiveFit === 'fit' ? (
              <Maximize2 className="h-3.5 w-3.5" />
            ) : (
              <Scan className="h-3.5 w-3.5" />
            )}
          </button>
        )}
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
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] px-2.5 py-1 text-[var(--color-01)] shadow-sm backdrop-blur-md">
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
