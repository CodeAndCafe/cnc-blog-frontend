'use client';

import { FileText, Film, Image as ImageIcon, Paperclip, Play, X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { useChatAttachmentBlobUrl } from '@/hooks/useChatAttachmentBlobUrl';

import {
  computeSwipeQuoteOffset,
  escapeAttributeSelectorValue,
  getReplyPreviewSummary,
  resolveReplySenderDisplayName,
  shouldAllowSwipeToQuote,
  SWIPE_QUOTE_THRESHOLD_PX,
} from '@/components/chat/chatQuoteHelpers';

import { isChatImageAttachment, isChatVideoAttachment } from '@/requests/chat';

import type {
  IChatConversation,
  IChatReplyAttachmentPreview,
  IChatReplyPreview,
} from '@/types/model/chat';

const HIGHLIGHT_PULSE_DURATION_MS = 1650;
const SWIPE_LOCK_DISTANCE_PX = 10;

function isSwipeIgnoredElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('video, audio, input, textarea, [data-no-swipe="true"]'));
}

/**
 * Signature Microsoft Teams closing double-quote glyph (`”`).
 */
export function TeamsQuoteIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M7.65 6.95A2.65 2.65 0 1 0 8 12.23C7.7 13.75 6.9 14.95 5.65 15.85a.78.78 0 0 0 .88 1.29C9 15.55 10.3 13.2 10.3 9.6A2.65 2.65 0 0 0 7.65 6.95ZM16.35 6.95A2.65 2.65 0 1 0 16.7 12.23c-.3 1.52-1.1 2.72-2.35 3.62a.78.78 0 0 0 .88 1.29C17.7 15.55 19 13.2 19 9.6A2.65 2.65 0 0 0 16.35 6.95Z" />
    </svg>
  );
}

function ReplyAttachmentMiniThumb({
  attachment,
  isOnPrimary = false,
  compact = false,
}: {
  attachment: IChatReplyAttachmentPreview;
  isOnPrimary?: boolean;
  compact?: boolean;
}) {
  const isVideo = isChatVideoAttachment(attachment);
  const isImage = !isVideo && isChatImageAttachment(attachment);
  const { blobUrl } = useChatAttachmentBlobUrl(
    attachment.downloadUrl,
    isImage && Boolean(attachment.downloadUrl),
  );
  const sizeClass = compact ? 'h-7 w-7 rounded-md' : 'h-8 w-8 rounded-lg';

  if (isImage) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden ${sizeClass} ${
          isOnPrimary ? 'bg-black/20 text-white/85' : 'bg-foreground/10 text-[var(--color-05)]'
        }`}
      >
        {blobUrl ? (
          <img
            src={blobUrl}
            alt={attachment.fileName}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageIcon className="h-3.5 w-3.5" />
        )}
      </span>
    );
  }

  if (isVideo) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-black/75 text-white ${sizeClass}`}
      >
        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
      </span>
    );
  }

  return null;
}

export interface ChatMessageQuoteTriggerButtonProps {
  compact?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/**
 * Desktop-only hover quick-action Quote button rendered alongside the emoji
 * reaction trigger button.
 */
export function ChatMessageQuoteTriggerButton({
  compact = false,
  onClick,
}: ChatMessageQuoteTriggerButtonProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      data-chat-hover-quote-trigger="true"
      onClick={onClick}
      title={t('chat.quoteMessageTitle')}
      aria-label={t('chat.quoteMessageAria')}
      className="pointer-events-none invisible -m-2 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] opacity-0 transition-[opacity,color] duration-150 hover:text-[var(--color-02)] focus-visible:pointer-events-auto focus-visible:visible focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] [@media(hover:hover)_and_(pointer:fine)]:inline-flex [@media(hover:hover)_and_(pointer:fine)]:group-hover/msg:pointer-events-auto [@media(hover:hover)_and_(pointer:fine)]:group-hover/msg:visible [@media(hover:hover)_and_(pointer:fine)]:group-hover/msg:opacity-100"
    >
      <span
        className={`inline-flex items-center justify-center rounded-full border border-foreground/15 bg-[var(--surface-card)]/90 shadow-sm transition-colors hover:border-[var(--color-02)]/40 hover:bg-foreground/10 ${
          compact ? 'h-6 w-6' : 'h-7 w-7'
        }`}
      >
        <TeamsQuoteIcon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      </span>
    </button>
  );
}

export interface ChatComposerQuotePreviewProps {
  replyTo: IChatReplyPreview;
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null;
  compact?: boolean;
  onCancel: () => void;
}

/**
 * Teams-style inset quote card docked seamlessly inside the top of the unified
 * rounded composer card.
 */
export function ChatComposerQuotePreview({
  replyTo,
  conversation,
  compact = false,
  onCancel,
}: ChatComposerQuotePreviewProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const senderName = resolveReplySenderDisplayName(
    replyTo,
    conversation,
    t('chat.memberFallback'),
  );
  const summary = getReplyPreviewSummary(replyTo, t, activeLang);

  return (
    <div
      data-chat-composer-quote="true"
      aria-label={t('chat.replyingToSender', { name: senderName })}
      className={`flex items-center gap-2 rounded-xl bg-foreground/[0.06] text-left dark:bg-white/[0.07] ${
        compact ? 'mx-1.5 mt-1.5 px-2 py-1.5' : 'mx-2 mt-2 px-2.5 py-2'
      }`}
    >
      <span
        aria-hidden="true"
        className="w-1 shrink-0 self-stretch rounded-full bg-[var(--color-02)]"
      />

      {replyTo.sticker?.url ? (
        <img
          src={replyTo.sticker.url}
          alt={summary.text}
          loading="lazy"
          decoding="async"
          className={`shrink-0 rounded-md object-contain ${
            compact ? 'h-7 w-7' : 'h-8 w-8'
          }`}
        />
      ) : replyTo.firstAttachment &&
        (isChatImageAttachment(replyTo.firstAttachment) ||
          isChatVideoAttachment(replyTo.firstAttachment)) ? (
        <ReplyAttachmentMiniThumb
          attachment={replyTo.firstAttachment}
          compact={compact}
        />
      ) : null}

      <div className="min-w-0 flex-1">
        <p
          className={`truncate font-semibold text-[var(--color-05)] ${
            compact ? 'text-[11px] leading-tight' : 'text-xs leading-tight'
          }`}
        >
          {senderName}
        </p>
        <p
          className={`mt-0.5 flex items-center gap-1 truncate text-[var(--color-01)] ${
            compact ? 'text-[11px] leading-snug' : 'text-xs leading-snug'
          }`}
        >
          {summary.kind === 'image' && (
            <ImageIcon className="h-3 w-3 shrink-0 text-[var(--color-05)]" />
          )}
          {summary.kind === 'video' && (
            <Film className="h-3 w-3 shrink-0 text-[var(--color-05)]" />
          )}
          {summary.kind === 'file' && (
            <Paperclip className="h-3 w-3 shrink-0 text-[var(--color-05)]" />
          )}
          {summary.kind === 'post' && (
            <FileText className="h-3 w-3 shrink-0 text-[var(--color-05)]" />
          )}
          <span className="truncate">{summary.text}</span>
        </p>
      </div>

      <button
        type="button"
        data-chat-composer-quote-cancel="true"
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => e.preventDefault()}
        onClick={onCancel}
        title={t('chat.cancelQuoteAria')}
        aria-label={t('chat.cancelQuoteAria')}
        className="-mr-2 -my-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-foreground/10">
          <X className="h-3.5 w-3.5" />
        </span>
      </button>
    </div>
  );
}

export interface ChatQuotedMessageBlockProps {
  replyTo: IChatReplyPreview;
  conversation?: Pick<IChatConversation, 'kind' | 'members'> | null;
  isOwnMessage: boolean;
  variant?: 'embedded' | 'standalone';
  compact?: boolean;
  onJumpToMessage: (messageId: string) => void;
}

/**
 * Compact Teams-style quote header card rendered inside message bubbles.
 * Clicking smoothly scrolls to the quoted message and pulses a highlight ring.
 */
export function ChatQuotedMessageBlock({
  replyTo,
  conversation,
  isOwnMessage,
  variant = 'embedded',
  compact = false,
  onJumpToMessage,
}: ChatQuotedMessageBlockProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || i18n.language || 'vi';
  const senderName = resolveReplySenderDisplayName(
    replyTo,
    conversation,
    t('chat.memberFallback'),
  );
  const summary = getReplyPreviewSummary(replyTo, t, activeLang);
  const isOnPrimary = variant === 'embedded' && isOwnMessage;

  const containerToneClass = isOnPrimary
    ? 'bg-black/15 hover:bg-black/20 text-[hsl(var(--primary-foreground))]'
    : variant === 'standalone'
      ? 'border border-foreground/15 bg-muted/90 hover:bg-muted text-[var(--color-01)]'
      : 'bg-foreground/[0.06] hover:bg-foreground/[0.1] dark:bg-white/[0.07] dark:hover:bg-white/[0.11] text-[var(--color-01)]';

  const barToneClass = isOnPrimary ? 'bg-white/80' : 'bg-[var(--color-02)]';
  const senderToneClass = isOnPrimary
    ? 'text-[hsl(var(--primary-foreground))]/80'
    : 'text-[var(--color-05)]';
  const bodyToneClass = isOnPrimary
    ? 'text-[hsl(var(--primary-foreground))]/95'
    : 'text-[var(--color-01)]/90';

  return (
    <button
      type="button"
      data-chat-quoted-block={replyTo.id}
      onClick={(e) => {
        e.stopPropagation();
        onJumpToMessage(replyTo.id);
      }}
      title={t('chat.jumpToQuotedAria')}
      aria-label={`${t('chat.jumpToQuotedAria')}: ${senderName} - ${summary.text}`}
      className={`flex min-h-[44px] min-w-0 max-w-full items-center gap-2 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${containerToneClass} ${
        variant === 'embedded'
          ? compact
            ? 'mb-1.5 w-full px-2 py-1.5'
            : 'mb-2 w-full px-2.5 py-1.5'
          : compact
            ? 'max-w-[232px] px-2.5 py-1.5'
            : 'max-w-[288px] px-3 py-2'
      }`}
    >
      <span
        aria-hidden="true"
        className={`w-[3px] shrink-0 self-stretch rounded-full ${barToneClass}`}
      />

      {replyTo.sticker?.url ? (
        <img
          src={replyTo.sticker.url}
          alt={summary.text}
          loading="lazy"
          decoding="async"
          className={`shrink-0 rounded-md object-contain ${
            compact ? 'h-6 w-6' : 'h-7 w-7'
          }`}
        />
      ) : replyTo.firstAttachment &&
        (isChatImageAttachment(replyTo.firstAttachment) ||
          isChatVideoAttachment(replyTo.firstAttachment)) ? (
        <ReplyAttachmentMiniThumb
          attachment={replyTo.firstAttachment}
          isOnPrimary={isOnPrimary}
          compact={compact}
        />
      ) : null}

      <div className="min-w-0 flex-1">
        <p
          className={`truncate font-semibold leading-tight ${senderToneClass} ${
            compact ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          {senderName}
        </p>
        <p
          className={`mt-0.5 flex items-center gap-1 truncate leading-snug ${bodyToneClass} ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {summary.kind === 'image' && (
            <ImageIcon className="h-3 w-3 shrink-0 opacity-80" />
          )}
          {summary.kind === 'video' && (
            <Film className="h-3 w-3 shrink-0 opacity-80" />
          )}
          {summary.kind === 'file' && (
            <Paperclip className="h-3 w-3 shrink-0 opacity-80" />
          )}
          {summary.kind === 'post' && (
            <FileText className="h-3 w-3 shrink-0 opacity-80" />
          )}
          <span className="truncate">{summary.text}</span>
        </p>
      </div>
    </button>
  );
}

interface SwipeTouchState {
  startX: number;
  startY: number;
  axis: 'undecided' | 'horizontal' | 'vertical';
  offset: number;
  crossedThreshold: boolean;
}

export interface ChatMessageSwipeRowProps {
  enabled: boolean;
  disabled?: boolean;
  onQuote: () => void;
  onSwipeEngage?: () => void;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}

/**
 * Teams-style mobile swipe-right-to-quote row wrapper.
 * Tracks single-finger horizontal drag without fighting vertical scrolling,
 * reveals the circular `”` quote badge on the left, triggers quote past 52px,
 * and springs smoothly back on release.
 */
export function ChatMessageSwipeRow({
  enabled,
  disabled = false,
  onQuote,
  onSwipeEngage,
  className = '',
  contentClassName = '',
  children,
}: ChatMessageSwipeRowProps) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const touchStateRef = useRef<SwipeTouchState | null>(null);
  const onSwipeEngageRef = useRef(onSwipeEngage);
  onSwipeEngageRef.current = onSwipeEngage;

  const applyVisualOffset = useCallback(
    (offset: number, animateBack: boolean) => {
      const contentEl = contentRef.current;
      const badgeEl = badgeRef.current;
      const progress = Math.min(1, offset / SWIPE_QUOTE_THRESHOLD_PX);
      const isReady = offset >= SWIPE_QUOTE_THRESHOLD_PX;

      if (contentEl) {
        contentEl.style.transition = animateBack
          ? 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'none';
        contentEl.style.transform =
          offset > 0 ? `translate3d(${offset}px, 0, 0)` : 'translate3d(0, 0, 0)';
      }

      if (badgeEl) {
        badgeEl.style.transition = animateBack
          ? 'opacity 200ms ease-out, transform 240ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'background-color 140ms ease, color 140ms ease';
        badgeEl.style.opacity = offset > 4 ? String(progress) : '0';
        const scale = isReady ? 1.08 : 0.65 + progress * 0.35;
        const badgeShiftX = Math.min(offset * 0.25, 12);
        badgeEl.style.transform = `translate3d(${badgeShiftX}px, -50%, 0) scale(${scale})`;
        badgeEl.setAttribute('data-swipe-ready', isReady ? 'true' : 'false');
      }
    },
    [],
  );

  const resetGesture = useCallback(
    (shouldTrigger: boolean) => {
      touchStateRef.current = null;
      applyVisualOffset(0, true);
      if (shouldTrigger) {
        onQuote();
      }
    },
    [applyVisualOffset, onQuote],
  );

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!enabled || disabled) return;
      if (e.touches.length !== 1) {
        if (touchStateRef.current) {
          resetGesture(false);
        }
        return;
      }
      if (isSwipeIgnoredElement(e.target)) return;
      const touch = e.touches[0];
      if (!touch) return;
      if (!shouldAllowSwipeToQuote(touch.clientX)) return;

      touchStateRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        axis: 'undecided',
        offset: 0,
        crossedThreshold: false,
      };
    },
    [disabled, enabled, resetGesture],
  );

  // Use a non-passive native touchmove listener so horizontal swipe-to-quote can
  // cleanly call preventDefault() without fighting vertical scroll or triggering
  // passive-listener browser warnings.
  useEffect(() => {
    const rowEl = rowRef.current;
    if (!rowEl || !enabled || disabled) return;

    const handleNativeTouchMove = (e: TouchEvent) => {
      const state = touchStateRef.current;
      if (!state) return;
      if (e.touches.length !== 1) {
        resetGesture(false);
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;

      const dx = touch.clientX - state.startX;
      const dy = touch.clientY - state.startY;

      if (state.axis === 'vertical') return;

      if (state.axis === 'undecided') {
        if (
          Math.abs(dy) > SWIPE_LOCK_DISTANCE_PX &&
          Math.abs(dy) >= Math.abs(dx) * 0.9
        ) {
          state.axis = 'vertical';
          return;
        }
        if (dx < -SWIPE_LOCK_DISTANCE_PX) {
          state.axis = 'vertical';
          return;
        }
        if (dx > SWIPE_LOCK_DISTANCE_PX && dx > Math.abs(dy) * 1.25) {
          state.axis = 'horizontal';
          onSwipeEngageRef.current?.();
        } else {
          return;
        }
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const nextOffset = computeSwipeQuoteOffset(dx);
      state.offset = nextOffset;

      if (!state.crossedThreshold && nextOffset >= SWIPE_QUOTE_THRESHOLD_PX) {
        state.crossedThreshold = true;
        if (
          typeof navigator !== 'undefined' &&
          typeof navigator.vibrate === 'function'
        ) {
          try {
            navigator.vibrate(10);
          } catch {
            // Ignore haptic feedback restrictions
          }
        }
      }

      applyVisualOffset(nextOffset, false);
    };

    rowEl.addEventListener('touchmove', handleNativeTouchMove, {
      passive: false,
    });
    return () => {
      rowEl.removeEventListener('touchmove', handleNativeTouchMove);
    };
  }, [applyVisualOffset, disabled, enabled, resetGesture]);

  const handleTouchEnd = useCallback(() => {
    const state = touchStateRef.current;
    if (!state) return;
    const triggered =
      state.axis === 'horizontal' && state.offset >= SWIPE_QUOTE_THRESHOLD_PX;
    resetGesture(triggered);
  }, [resetGesture]);

  const handleTouchCancel = useCallback(() => {
    if (!touchStateRef.current) return;
    resetGesture(false);
  }, [resetGesture]);

  if (!enabled || disabled) {
    return (
      <div className={`${className} ${contentClassName}`.trim()}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={rowRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      className={`relative w-full ${className}`.trim()}
    >
      {/* Circular Teams quote indicator sliding out on the left */}
      <div
        ref={badgeRef}
        aria-hidden="true"
        data-chat-swipe-quote-badge="true"
        data-swipe-ready="false"
        style={{
          opacity: 0,
          transform: 'translate3d(0px, -50%, 0) scale(0.65)',
        }}
        className="pointer-events-none absolute left-1 top-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-foreground/15 bg-[var(--surface-card)] text-[var(--color-01)] shadow-md data-[swipe-ready=true]:border-[var(--color-02)] data-[swipe-ready=true]:bg-[var(--color-02)] data-[swipe-ready=true]:text-[hsl(var(--primary-foreground))]"
      >
        <TeamsQuoteIcon className="h-4 w-4" />
      </div>

      <div
        ref={contentRef}
        data-chat-swipe-content="true"
        className={`w-full ${contentClassName}`.trim()}
      >
        {children}
      </div>
    </div>
  );
}

export interface UseQuoteJumpHighlightResult {
  highlightedMessageId: string | null;
  jumpToQuotedMessage: (targetMessageId: string) => void;
}

/**
 * Smoothly scrolls to a referenced message `[data-message-id]` within the
 * active chat scroll container and pulses a highlight ring around it.
 */
export function useQuoteJumpHighlight(opts?: {
  scrollContainerSelector?: string;
  resetKey?: string | null;
  loadAroundMessage?: (messageId: string) => Promise<boolean>;
  onNotFound?: () => void;
}): UseQuoteJumpHighlightResult {
  const scrollContainerSelector = opts?.scrollContainerSelector;
  const resetKey = opts?.resetKey;
  const onNotFoundRef = useRef(opts?.onNotFound);
  onNotFoundRef.current = opts?.onNotFound;
  const loadAroundRef = useRef(opts?.loadAroundMessage);
  loadAroundRef.current = opts?.loadAroundMessage;

  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const jumpSeqRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    if (clearTimerRef.current !== null) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    if (rafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    jumpSeqRef.current += 1;
    clearTimers();
    setHighlightedMessageId(null);
  }, [resetKey, clearTimers]);

  useEffect(() => {
    return () => {
      jumpSeqRef.current += 1;
      clearTimers();
    };
  }, [clearTimers]);

  const focusAndHighlight = useCallback(
    (targetMessageId: string, targetEl: HTMLElement) => {
      if (typeof targetEl.scrollIntoView === 'function') {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      clearTimers();
      setHighlightedMessageId(null);
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        setHighlightedMessageId(targetMessageId);
        clearTimerRef.current = setTimeout(() => {
          clearTimerRef.current = null;
          setHighlightedMessageId(null);
        }, HIGHLIGHT_PULSE_DURATION_MS);
      });
    },
    [clearTimers],
  );

  const jumpToQuotedMessage = useCallback(
    (targetMessageId: string) => {
      if (!targetMessageId || typeof document === 'undefined') return;
      const findTarget = (): HTMLElement | null => {
        const root: ParentNode = scrollContainerSelector
          ? document.querySelector(scrollContainerSelector) || document
          : document;
        const safeId = escapeAttributeSelectorValue(targetMessageId);
        return root.querySelector<HTMLElement>(`[data-message-id="${safeId}"]`);
      };

      const existing = findTarget();
      if (existing) {
        focusAndHighlight(targetMessageId, existing);
        return;
      }

      const loadAround = loadAroundRef.current;
      if (!loadAround) {
        onNotFoundRef.current?.();
        return;
      }

      const seq = ++jumpSeqRef.current;
      void loadAround(targetMessageId).then((found) => {
        if (jumpSeqRef.current !== seq) return;
        if (!found) {
          onNotFoundRef.current?.();
          return;
        }
        // Wait for React to commit the loaded window into the DOM, then scroll & highlight
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = null;
            if (jumpSeqRef.current !== seq) return;
            const loadedEl = findTarget();
            if (!loadedEl) {
              onNotFoundRef.current?.();
              return;
            }
            focusAndHighlight(targetMessageId, loadedEl);
          });
        });
      });
    },
    [focusAndHighlight, scrollContainerSelector],
  );

  return {
    highlightedMessageId,
    jumpToQuotedMessage,
  };
}
