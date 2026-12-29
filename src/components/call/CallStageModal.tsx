'use client';

import {
  AlertTriangle,
  Check,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  Phone,
  PhoneOff,
  RotateCcw,
  Scan,
  Settings2,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import ParticipantTile, {
  type VideoDimensions,
  type VideoFitMode,
} from '@/components/call/ParticipantTile';
import {
  ChatConversationAvatar,
  ChatUserAvatar,
} from '@/components/chat/ChatAvatar';
import { getMemberNickname } from '@/components/chat/chatHelpers';

import { useCallActions, useCallSession } from '@/providers/CallProvider';
import { useChatStore } from '@/providers/ChatProvider';

import type { CallDeviceKind } from '@/types/model/call';

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function getGroupGridClass(count: number): string {
  if (count <= 1) return 'mx-auto grid-cols-1 max-w-3xl';
  if (count === 2) return 'grid-cols-1 md:grid-cols-2';
  if (count <= 4) return 'grid-cols-1 sm:grid-cols-2';
  if (count <= 6) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4';
}

const CallStageModal = React.memo(function CallStageModal() {
  const { t } = useTranslation();
  const { activeSession } = useCallSession();
  const { conversations } = useChatStore();
  const {
    leaveCall,
    endCallForAll,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    switchDevice,
    refreshDevices,
    resumeAudioPlayback,
    setMinimized,
    clearSessionWarning,
    dismissErrorSession,
    retryErrorSession,
    canEndCallForAll,
  } = useCallActions();

  const [showDevicesMenu, setShowDevicesMenu] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [stageFitMode, setStageFitMode] = useState<VideoFitMode>('auto');
  const [fitSyncKey, setFitSyncKey] = useState(0);
  const [localVideoDims, setLocalVideoDims] = useState<VideoDimensions | null>(
    null,
  );
  const deviceMenuRef = useRef<HTMLDivElement | null>(null);

  const isVisible = Boolean(activeSession && !activeSession.minimized);
  const activeCallId = activeSession?.call.id ?? null;

  // Reset stage framing preference when switching calls
  useEffect(() => {
    setStageFitMode('auto');
    setFitSyncKey((prev) => prev + 1);
    setLocalVideoDims(null);
  }, [activeCallId]);

  // Live call duration tick
  useEffect(() => {
    if (!isVisible) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isVisible]);

  // Escape minimizes active call (or closes error state)
  useEffect(() => {
    if (!isVisible) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showDevicesMenu) {
        setShowDevicesMenu(false);
        return;
      }
      if (activeSession?.phase === 'error') {
        dismissErrorSession();
      } else {
        setMinimized(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isVisible,
    showDevicesMenu,
    activeSession?.phase,
    dismissErrorSession,
    setMinimized,
  ]);

  // Close device popover on outside click
  useEffect(() => {
    if (!showDevicesMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        deviceMenuRef.current &&
        !deviceMenuRef.current.contains(e.target as Node)
      ) {
        setShowDevicesMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [showDevicesMenu]);

  // Lock page scrolling while fullscreen stage is visible
  useEffect(() => {
    if (!isVisible || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isVisible]);

  const supportsScreenShare = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  }, []);

  const localPipSizeClass = useMemo(() => {
    if (
      !localVideoDims ||
      localVideoDims.width <= 0 ||
      localVideoDims.height <= 0
    ) {
      return 'aspect-video w-36 sm:w-44 md:w-52';
    }
    const ratio = localVideoDims.width / localVideoDims.height;
    if (ratio < 0.85) {
      return 'aspect-[9/16] w-24 sm:w-28';
    }
    if (ratio <= 1.18) {
      return 'aspect-square w-28 sm:w-36';
    }
    return 'aspect-video w-36 sm:w-44 md:w-52';
  }, [localVideoDims]);

  if (!activeSession || activeSession.minimized) {
    return null;
  }

  const {
    call,
    phase,
    micEnabled,
    camEnabled,
    screenShareEnabled,
    audioPlaybackBlocked,
    errorMessage,
    warningMessage,
    connectedAtMs,
    participants,
    screenShareTile,
    devices,
  } = activeSession;

  const remoteParticipants = participants.filter((p) => !p.isLocal);
  const localParticipant = participants.find((p) => p.isLocal) || null;
  const hasAnyCameraVideo = participants.some((p) => Boolean(p.videoTrack));
  const isDirect = call.conversationKind === 'direct';
  const conversation = conversations.find((c) => c.id === call.conversationId);
  const groupAvatarUrl = !isDirect
    ? (conversation?.avatarUrl ?? call.conversationAvatarUrl ?? null)
    : null;
  const resolveParticipantDisplayName = (
    identity: string,
    fallbackDisplayName: string,
  ): string => {
    if (isDirect || !conversation?.members?.length) {
      return fallbackDisplayName;
    }
    const member = conversation.members.find((m) => m.id === identity);
    return getMemberNickname(member) || fallbackDisplayName;
  };
  const showEndForAll = !isDirect && canEndCallForAll(call);
  const totalConnectedCount = Math.max(
    participants.length,
    call.activeParticipantCount || 1,
  );

  const handleToggleStageFitMode = () => {
    setStageFitMode((prev) => (prev === 'fill' ? 'fit' : 'fill'));
    setFitSyncKey((prev) => prev + 1);
  };

  const timerBaseMs = call.answeredAt
    ? new Date(call.answeredAt).getTime()
    : connectedAtMs;
  const showLiveTimer =
    phase === 'connected' &&
    Boolean(timerBaseMs && !Number.isNaN(timerBaseMs)) &&
    (call.status === 'active' || remoteParticipants.length > 0);

  const statusLabel = (() => {
    if (phase === 'connecting') return t('call.connectingStatus');
    if (phase === 'reconnecting') return t('call.reconnectingStatus');
    if (phase === 'error') return t('call.errorStatus');
    if (showLiveTimer && timerBaseMs) {
      return formatElapsed(nowMs - timerBaseMs);
    }
    return t('call.ringingStatus');
  })();

  const peerForWaiting =
    call.participants.find((p) => p.userId !== localParticipant?.identity) ||
    call.initiator;

  const handleToggleDevicesMenu = () => {
    const next = !showDevicesMenu;
    setShowDevicesMenu(next);
    if (next) {
      void refreshDevices();
    }
  };

  const renderDeviceList = (
    kind: CallDeviceKind,
    label: string,
    list: MediaDeviceInfo[],
    selectedId: string,
  ) => {
    if (!list.length) return null;
    return (
      <div className="space-y-1">
        <p className="px-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-05)]">
          {label}
        </p>
        <div className="space-y-0.5">
          {list.map((device, index) => {
            const isSelected = device.deviceId === selectedId;
            const fallbackLabel = `${label} ${index + 1}`;
            return (
              <button
                key={`${kind}-${device.deviceId || index}`}
                type="button"
                onClick={() => {
                  void switchDevice(kind, device.deviceId);
                  setShowDevicesMenu(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-primary/15 font-semibold text-[var(--color-02)]'
                    : 'text-[var(--color-01)] hover:bg-foreground/10'
                }`}
              >
                <span className="truncate">
                  {device.label || fallbackLabel}
                </span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={call.conversationTitle || t('call.stageAria')}
      className="fixed inset-0 z-[58] flex flex-col bg-[var(--surface-page)] text-[var(--color-01)]"
    >
      {/* Top Header */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-glass)] px-3 py-2.5 backdrop-blur-md sm:px-5 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {!isDirect && groupAvatarUrl ? (
            <div className="relative shrink-0">
              <ChatConversationAvatar
                conversation={{
                  kind: 'group',
                  title: call.conversationTitle,
                  avatarUrl: groupAvatarUrl,
                }}
                size="sm"
              />
              <span className="absolute -bottom-0.5 -right-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] ring-2 ring-[var(--surface-page)]">
                {call.callType === 'video' ? (
                  <Video className="h-2.5 w-2.5" />
                ) : (
                  <Phone className="h-2.5 w-2.5" />
                )}
              </span>
            </div>
          ) : (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[var(--color-02)]">
              {call.callType === 'video' ? (
                <Video className="h-4 w-4" />
              ) : (
                <Phone className="h-4 w-4" />
              )}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold leading-tight text-[var(--color-01)] sm:text-base">
              {call.conversationTitle || t('chat.conversationFallback')}
            </h2>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--color-05)]">
              <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                <span
                  className={`h-2 w-2 rounded-full ${
                    phase === 'connected'
                      ? 'bg-emerald-500'
                      : phase === 'error'
                        ? 'bg-rose-500'
                        : 'animate-pulse bg-amber-500'
                  }`}
                />
                <span>{statusLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-05)]">
                <Users className="h-3 w-3" />
                <span>{totalConnectedCount}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {phase !== 'error' && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              title={t('call.minimizeBtn')}
              aria-label={t('call.minimizeBtn')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--color-01)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)]"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('call.minimizeBtn')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Contextual Banners (Audio autoplay unlock / Permission warning) */}
      {(audioPlaybackBlocked || warningMessage) && phase !== 'error' && (
        <div className="flex shrink-0 flex-col gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 sm:px-5">
          {audioPlaybackBlocked && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 shrink-0" />
                <span>{t('call.audioBlockedHint')}</span>
              </div>
              <button
                type="button"
                onClick={() => void resumeAudioPlayback()}
                className="rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
              >
                {t('call.enableAudioBtn')}
              </button>
            </div>
          )}
          {warningMessage && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex min-w-0 items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span className="break-words">{warningMessage}</span>
              </div>
              <button
                type="button"
                onClick={clearSessionWarning}
                aria-label={t('chat.dismissNoticeAria')}
                className="shrink-0 rounded-full p-1 hover:bg-amber-500/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Media Stage */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4">
        {phase === 'error' ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-6 w-6" />
              </span>
              <h3 className="mt-3 text-base font-bold text-[var(--color-01)]">
                {t('call.errorHeading')}
              </h3>
              <p className="mt-1.5 text-sm text-[var(--color-05)]">
                {errorMessage || t('call.errorConnectFailed')}
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void retryErrorSession()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-02)] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t('common.retry')}</span>
                </button>
                <button
                  type="button"
                  onClick={dismissErrorSession}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--color-01)] transition-colors hover:bg-foreground/10"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{t('call.closeBtn')}</span>
                </button>
              </div>
            </div>
          </div>
        ) : phase === 'connecting' && participants.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <div className="relative">
              <span className="absolute -inset-2 animate-ping rounded-full bg-primary/20" />
              {!isDirect && groupAvatarUrl ? (
                <ChatConversationAvatar
                  conversation={{
                    kind: 'group',
                    title: call.conversationTitle,
                    avatarUrl: groupAvatarUrl,
                  }}
                  size="lg"
                  className="relative"
                />
              ) : (
                <ChatUserAvatar
                  user={{
                    fullName:
                      peerForWaiting?.fullName || call.conversationTitle,
                    username: peerForWaiting?.username || '',
                    avatarUrl: peerForWaiting?.avatarUrl || '',
                  }}
                  fallbackName={call.conversationTitle}
                  size="lg"
                  className="relative"
                />
              )}
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-01)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--color-02)]" />
              <span>{t('call.connectingStatus')}</span>
            </div>
          </div>
        ) : screenShareTile ? (
          /* Screen-Share Spotlight + Participant Filmstrip */
          <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
            <div className="min-h-0 flex-1">
              <ParticipantTile
                displayName={resolveParticipantDisplayName(
                  screenShareTile.identity,
                  screenShareTile.displayName,
                )}
                username={screenShareTile.username}
                avatarUrl={screenShareTile.avatarUrl}
                isLocal={screenShareTile.isLocal}
                videoTrack={screenShareTile.videoTrack}
                isScreenShare
              />
            </div>

            <div className="flex shrink-0 gap-2 overflow-x-auto pb-1 lg:w-64 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pb-0">
              {participants.map((p) => (
                <div
                  key={p.sid}
                  className="h-28 w-44 shrink-0 lg:h-36 lg:w-full"
                >
                  <ParticipantTile
                    displayName={resolveParticipantDisplayName(
                      p.identity,
                      p.displayName,
                    )}
                    username={p.username}
                    avatarUrl={p.avatarUrl}
                    isLocal={p.isLocal}
                    isSpeaking={p.isSpeaking}
                    micEnabled={p.micEnabled}
                    videoTrack={p.videoTrack}
                    connectionQuality={p.connectionQuality}
                    fitMode={stageFitMode}
                    fitSyncKey={fitSyncKey}
                    allowFitToggle={false}
                    compact
                  />
                </div>
              ))}
            </div>
          </div>
        ) : isDirect && participants.length <= 2 ? (
          /* 1-1 Direct Hero + Floating Corner Local PiP */
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {remoteParticipants[0] ? (
              <ParticipantTile
                displayName={remoteParticipants[0].displayName}
                username={remoteParticipants[0].username}
                avatarUrl={remoteParticipants[0].avatarUrl}
                isLocal={false}
                isSpeaking={remoteParticipants[0].isSpeaking}
                micEnabled={remoteParticipants[0].micEnabled}
                videoTrack={remoteParticipants[0].videoTrack}
                connectionQuality={remoteParticipants[0].connectionQuality}
                fitMode={stageFitMode}
                fitSyncKey={fitSyncKey}
                className="h-full w-full"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-center">
                <div className="relative">
                  <span className="absolute -inset-2 animate-ping rounded-full bg-primary/20" />
                  <ChatUserAvatar
                    user={{
                      fullName:
                        peerForWaiting?.fullName || call.conversationTitle,
                      username: peerForWaiting?.username || '',
                      avatarUrl: peerForWaiting?.avatarUrl || '',
                    }}
                    fallbackName={call.conversationTitle}
                    size="lg"
                    className="relative"
                  />
                </div>
                <p className="mt-4 text-lg font-bold text-[var(--color-01)]">
                  {call.conversationTitle}
                </p>
                <p className="mt-1 text-sm text-[var(--color-05)]">
                  {t('call.waitingForOthers')}
                </p>
              </div>
            )}

            {localParticipant && (
              <div
                className={`absolute bottom-3 right-3 z-10 shadow-[var(--shadow-popover)] transition-[width] duration-200 sm:bottom-4 sm:right-4 ${localPipSizeClass}`}
              >
                <ParticipantTile
                  displayName={localParticipant.displayName}
                  username={localParticipant.username}
                  avatarUrl={localParticipant.avatarUrl}
                  isLocal
                  isSpeaking={localParticipant.isSpeaking}
                  micEnabled={localParticipant.micEnabled}
                  videoTrack={localParticipant.videoTrack}
                  connectionQuality={localParticipant.connectionQuality}
                  fitMode="fit"
                  allowFitToggle={false}
                  onVideoDimensionsChange={setLocalVideoDims}
                  compact
                  className="border-[var(--border-strong)]"
                />
              </div>
            )}
          </div>
        ) : (
          /* Group Adaptive Grid */
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div
              className={`grid h-full min-h-full w-full auto-rows-[minmax(180px,1fr)] gap-3 ${getGroupGridClass(
                participants.length,
              )}`}
            >
              {participants.map((p) => (
                <ParticipantTile
                  key={p.sid}
                  displayName={resolveParticipantDisplayName(
                    p.identity,
                    p.displayName,
                  )}
                  username={p.username}
                  avatarUrl={p.avatarUrl}
                  isLocal={p.isLocal}
                  isSpeaking={p.isSpeaking}
                  micEnabled={p.micEnabled}
                  videoTrack={p.videoTrack}
                  connectionQuality={p.connectionQuality}
                  fitMode={stageFitMode}
                  fitSyncKey={fitSyncKey}
                />
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Controls Bar */}
      {phase !== 'error' && (
        <footer className="relative shrink-0 border-t border-[var(--border-subtle)] bg-[var(--surface-glass)] px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2 sm:gap-3">
            {/* Mic Toggle */}
            <button
              type="button"
              onClick={() => void toggleMic()}
              title={micEnabled ? t('call.muteMic') : t('call.unmuteMic')}
              aria-label={micEnabled ? t('call.muteMic') : t('call.unmuteMic')}
              aria-pressed={!micEnabled}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                micEnabled
                  ? 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-600 hover:bg-rose-500/25 dark:text-rose-300'
              }`}
            >
              {micEnabled ? (
                <Mic className="h-5 w-5" />
              ) : (
                <MicOff className="h-5 w-5" />
              )}
            </button>

            {/* Camera Toggle */}
            <button
              type="button"
              onClick={() => void toggleCam()}
              title={camEnabled ? t('call.turnOffCam') : t('call.turnOnCam')}
              aria-label={
                camEnabled ? t('call.turnOffCam') : t('call.turnOnCam')
              }
              aria-pressed={!camEnabled}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                camEnabled
                  ? 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-600 hover:bg-rose-500/25 dark:text-rose-300'
              }`}
            >
              {camEnabled ? (
                <Video className="h-5 w-5" />
              ) : (
                <VideoOff className="h-5 w-5" />
              )}
            </button>

            {/* Screen Share Toggle */}
            {supportsScreenShare && (
              <button
                type="button"
                onClick={() => void toggleScreenShare()}
                title={
                  screenShareEnabled
                    ? t('call.stopScreenShare')
                    : t('call.startScreenShare')
                }
                aria-label={
                  screenShareEnabled
                    ? t('call.stopScreenShare')
                    : t('call.startScreenShare')
                }
                aria-pressed={screenShareEnabled}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                  screenShareEnabled
                    ? 'border-[var(--color-02)] bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                }`}
              >
                {screenShareEnabled ? (
                  <MonitorOff className="h-5 w-5" />
                ) : (
                  <Monitor className="h-5 w-5" />
                )}
              </button>
            )}

            {/* Fit / Fill Framing Toggle */}
            {hasAnyCameraVideo && !screenShareTile && (
              <button
                type="button"
                onClick={handleToggleStageFitMode}
                title={
                  stageFitMode === 'fill'
                    ? t('call.fitFrameBtn')
                    : t('call.fillFrameBtn')
                }
                aria-label={
                  stageFitMode === 'fill'
                    ? t('call.fitFrameBtn')
                    : t('call.fillFrameBtn')
                }
                aria-pressed={stageFitMode === 'fill'}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                  stageFitMode === 'fill'
                    ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                }`}
              >
                {stageFitMode === 'fill' ? (
                  <Scan className="h-5 w-5" />
                ) : (
                  <Maximize2 className="h-5 w-5" />
                )}
              </button>
            )}

            {/* Device Selector Popover */}
            <div ref={deviceMenuRef} className="relative">
              <button
                type="button"
                onClick={handleToggleDevicesMenu}
                title={t('call.devicesBtn')}
                aria-label={t('call.devicesBtn')}
                aria-expanded={showDevicesMenu}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                  showDevicesMenu
                    ? 'border-[var(--color-02)] bg-primary/15 text-[var(--color-02)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                }`}
              >
                <Settings2 className="h-5 w-5" />
              </button>

              {showDevicesMenu && (
                <div className="absolute bottom-14 left-1/2 z-20 w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 space-y-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-popover)] p-3 text-[var(--color-01)] shadow-[var(--shadow-popover)] backdrop-blur-md">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                    <span className="text-xs font-bold text-[var(--color-01)]">
                      {t('call.devicesTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowDevicesMenu(false)}
                      aria-label={t('call.closeBtn')}
                      className="rounded-full p-0.5 text-[var(--color-05)] hover:text-[var(--color-01)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="max-h-64 space-y-3 overflow-y-auto pr-0.5">
                    {renderDeviceList(
                      'audioinput',
                      t('call.microphoneDevice'),
                      devices.audioInputs,
                      devices.selectedAudioInputId,
                    )}
                    {renderDeviceList(
                      'videoinput',
                      t('call.cameraDevice'),
                      devices.videoInputs,
                      devices.selectedVideoInputId,
                    )}
                    {devices.supportsAudioOutputSelection &&
                      renderDeviceList(
                        'audiooutput',
                        t('call.speakerDevice'),
                        devices.audioOutputs,
                        devices.selectedAudioOutputId,
                      )}
                    {devices.audioInputs.length === 0 &&
                      devices.videoInputs.length === 0 && (
                        <p className="py-2 text-center text-xs text-[var(--color-05)]">
                          {t('call.noDevicesFound')}
                        </p>
                      )}
                  </div>
                </div>
              )}
            </div>

            {/* Leave Call */}
            <button
              type="button"
              onClick={() => void leaveCall()}
              title={isDirect ? t('call.endCallBtn') : t('call.leaveCallBtn')}
              aria-label={
                isDirect ? t('call.endCallBtn') : t('call.leaveCallBtn')
              }
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 sm:h-12 sm:text-sm"
            >
              <PhoneOff className="h-4 w-4 sm:h-5 sm:w-5" />
              <span>
                {isDirect ? t('call.endCallBtn') : t('call.leaveCallBtn')}
              </span>
            </button>

            {/* End for everyone (group initiator / admin only) */}
            {showEndForAll && (
              <button
                type="button"
                onClick={() => void endCallForAll()}
                title={t('call.endForAllBtn')}
                aria-label={t('call.endForAllBtn')}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-600 hover:text-white dark:text-rose-300 dark:hover:text-white sm:h-12"
              >
                <span>{t('call.endForAllBtn')}</span>
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
});

export default CallStageModal;
