'use client';

import { Plus, Smile } from 'lucide-react';
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { useTranslation } from '@/lib/i18n/engine';

import { TeamsQuoteIcon } from '@/components/chat/ChatMessageQuote';

import type {
  IChatParticipant,
  IChatReactionSummary,
  IChatUserDirectory,
} from '@/types/model/chat';

const QUICK_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'] as const;

const LazyChatEmojiPickerPopover = lazy(
  () => import('@/components/chat/ChatEmojiPickerPopover'),
);

const LONG_PRESS_DURATION_MS = 380;
const LONG_PRESS_MOVE_TOLERANCE_PX = 10;
const FLOATING_BAR_GAP_PX = 6;
const FLOATING_BAR_VIEWPORT_PAD_PX = 8;

function isInteractiveMessageElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'a, button, input, textarea, [role="button"], [role="dialog"], video, audio',
    ),
  );
}

interface ActivePressState {
  messageId: string;
  startX: number;
  startY: number;
  pointerType: string;
  fired: boolean;
  timerId: ReturnType<typeof setTimeout> | null;
}

export interface UseMessageReactionLongPressResult {
  activeReactionMsgId: string | null;
  setActiveReactionMsgId: React.Dispatch<React.SetStateAction<string | null>>;
  openReactionForMessage: (messageId: string) => void;
  closeReactionBar: () => void;
  cancelLongPress: () => void;
  registerBubbleRef: (messageId: string, el: HTMLDivElement | null) => void;
  getAnchorEl: (messageId: string | null) => HTMLDivElement | null;
  getMessageGestureProps: (
    messageId: string,
    disabled?: boolean,
  ) => {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerCancel: () => void;
    onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => void;
    onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => void;
    onTouchMove: (e: React.TouchEvent<HTMLDivElement>) => void;
    onTouchEnd: () => void;
    onTouchCancel: () => void;
    onContextMenu: (e: React.MouseEvent<HTMLDivElement>) => void;
    onClickCapture: (e: React.MouseEvent<HTMLDivElement>) => void;
  };
}

export function useMessageReactionLongPress(
  resetKey?: string | null,
): UseMessageReactionLongPressResult {
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(
    null,
  );
  const bubbleElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const activePressRef = useRef<ActivePressState | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const cancelLongPress = useCallback(() => {
    const press = activePressRef.current;
    if (press?.timerId) {
      clearTimeout(press.timerId);
    }
    activePressRef.current = null;
  }, []);

  const closeReactionBar = useCallback(() => {
    cancelLongPress();
    setActiveReactionMsgId(null);
  }, [cancelLongPress]);

  const openReactionForMessage = useCallback(
    (messageId: string) => {
      cancelLongPress();
      setActiveReactionMsgId(messageId);
    },
    [cancelLongPress],
  );

  useEffect(() => {
    cancelLongPress();
    setActiveReactionMsgId(null);
  }, [resetKey, cancelLongPress]);

  useEffect(() => {
    return () => {
      cancelLongPress();
    };
  }, [cancelLongPress]);

  const registerBubbleRef = useCallback(
    (messageId: string, el: HTMLDivElement | null) => {
      if (el) {
        bubbleElsRef.current.set(messageId, el);
      } else {
        bubbleElsRef.current.delete(messageId);
      }
    },
    [],
  );

  const getAnchorEl = useCallback(
    (messageId: string | null): HTMLDivElement | null => {
      if (!messageId) return null;
      return bubbleElsRef.current.get(messageId) ?? null;
    },
    [],
  );

  const beginLongPress = useCallback(
    (
      messageId: string,
      clientX: number,
      clientY: number,
      pointerType: string,
    ) => {
      const existing = activePressRef.current;
      if (existing && existing.messageId === messageId && !existing.fired) {
        return;
      }
      cancelLongPress();

      const nextState: ActivePressState = {
        messageId,
        startX: clientX,
        startY: clientY,
        pointerType,
        fired: false,
        timerId: null,
      };
      nextState.timerId = setTimeout(() => {
        if (activePressRef.current !== nextState) return;
        nextState.fired = true;
        nextState.timerId = null;
        suppressClickUntilRef.current = Date.now() + 450;
        setActiveReactionMsgId(messageId);
      }, LONG_PRESS_DURATION_MS);

      activePressRef.current = nextState;
    },
    [cancelLongPress],
  );

  const checkMoveCancel = useCallback(
    (messageId: string, clientX: number, clientY: number) => {
      const press = activePressRef.current;
      if (!press || press.messageId !== messageId || press.fired) return;
      const dist = Math.hypot(clientX - press.startX, clientY - press.startY);
      if (dist > LONG_PRESS_MOVE_TOLERANCE_PX) {
        cancelLongPress();
      }
    },
    [cancelLongPress],
  );

  const finishPress = useCallback(() => {
    const press = activePressRef.current;
    if (!press) return;
    if (press.timerId) {
      clearTimeout(press.timerId);
    }
    if (press.fired) {
      suppressClickUntilRef.current = Date.now() + 450;
    }
    activePressRef.current = null;
  }, []);

  const getMessageGestureProps = useCallback(
    (messageId: string, disabled = false) => ({
      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
        if (disabled) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (isInteractiveMessageElement(e.target)) return;
        beginLongPress(messageId, e.clientX, e.clientY, e.pointerType);
      },
      onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
        if (disabled) return;
        checkMoveCancel(messageId, e.clientX, e.clientY);
      },
      onPointerUp: () => {
        finishPress();
      },
      onPointerCancel: () => {
        cancelLongPress();
      },
      onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType === 'mouse') {
          const press = activePressRef.current;
          if (press && !press.fired) {
            cancelLongPress();
          }
        }
      },
      onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => {
        if (disabled) return;
        if (e.touches.length !== 1) {
          cancelLongPress();
          return;
        }
        if (isInteractiveMessageElement(e.target)) return;
        const touch = e.touches[0];
        if (!touch) return;
        beginLongPress(messageId, touch.clientX, touch.clientY, 'touch');
      },
      onTouchMove: (e: React.TouchEvent<HTMLDivElement>) => {
        if (disabled) return;
        const touch = e.touches[0];
        if (!touch) {
          cancelLongPress();
          return;
        }
        checkMoveCancel(messageId, touch.clientX, touch.clientY);
      },
      onTouchEnd: () => {
        finishPress();
      },
      onTouchCancel: () => {
        cancelLongPress();
      },
      onContextMenu: (e: React.MouseEvent<HTMLDivElement>) => {
        if (disabled) return;
        const press = activePressRef.current;
        const isTouchHold =
          Boolean(press && press.pointerType === 'touch') ||
          Date.now() < suppressClickUntilRef.current;
        if (isTouchHold) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (isInteractiveMessageElement(e.target)) return;
        const selection =
          typeof window !== 'undefined'
            ? window.getSelection()?.toString()
            : '';
        if (selection) return;
        e.preventDefault();
        e.stopPropagation();
        openReactionForMessage(messageId);
      },
      onClickCapture: (e: React.MouseEvent<HTMLDivElement>) => {
        if (Date.now() < suppressClickUntilRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
    }),
    [
      beginLongPress,
      cancelLongPress,
      checkMoveCancel,
      finishPress,
      openReactionForMessage,
    ],
  );

  return {
    activeReactionMsgId,
    setActiveReactionMsgId,
    openReactionForMessage,
    closeReactionBar,
    cancelLongPress,
    registerBubbleRef,
    getAnchorEl,
    getMessageGestureProps,
  };
}

export interface ChatMessageReactionScrimProps {
  open: boolean;
  contained?: boolean;
  onDismiss: () => void;
}

export function ChatMessageReactionScrim({
  open,
  contained = false,
  onDismiss,
}: ChatMessageReactionScrimProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div
      role="presentation"
      aria-label={t('chat.dismissReactionsAria')}
      data-chat-reaction-scrim="true"
      onClick={(e) => {
        e.stopPropagation();
        onDismiss();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDismiss();
      }}
      className={`${
        contained ? 'absolute' : 'fixed'
      } inset-0 z-[55] bg-black/40 transition-opacity duration-150`}
    />
  );
}

export interface ChatMessageReactionTriggerButtonProps {
  compact?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/**
 * Subtle desktop-only hover trigger. Completely hidden (`display: none`) on touch/coarse
 * devices and invisible (`visibility: hidden; opacity: 0`) at rest so there is zero
 * permanent smiley button clutter next to messages.
 */
export function ChatMessageReactionTriggerButton({
  compact = false,
  onClick,
}: ChatMessageReactionTriggerButtonProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      data-chat-hover-reaction-trigger="true"
      onClick={onClick}
      title={t('chat.reactTriggerAria')}
      aria-label={t('chat.reactTriggerAria')}
      className="pointer-events-none invisible -m-2 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-05)] opacity-0 transition-[opacity,color] duration-150 hover:text-[var(--color-02)] focus-visible:pointer-events-auto focus-visible:visible focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] [@media(hover:hover)_and_(pointer:fine)]:inline-flex [@media(hover:hover)_and_(pointer:fine)]:group-hover/msg:pointer-events-auto [@media(hover:hover)_and_(pointer:fine)]:group-hover/msg:visible [@media(hover:hover)_and_(pointer:fine)]:group-hover/msg:opacity-100"
    >
      <span
        className={`inline-flex items-center justify-center rounded-full border border-foreground/15 bg-[var(--surface-card)]/90 shadow-sm transition-colors hover:border-[var(--color-02)]/40 hover:bg-foreground/10 ${
          compact ? 'h-6 w-6' : 'h-7 w-7'
        }`}
      >
        <Smile className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      </span>
    </button>
  );
}

export interface ChatMessageReactionBarProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  boundaryEl?: HTMLElement | null;
  isOwnMessage: boolean;
  compact?: boolean;
  reactions?: IChatReactionSummary[];
  onSelectEmoji: (emoji: string) => void;
  onQuote?: () => void;
  onDismiss: () => void;
}

export function ChatMessageReactionBar({
  open,
  anchorEl,
  boundaryEl,
  isOwnMessage,
  compact = false,
  reactions,
  onSelectEmoji,
  onQuote,
  onDismiss,
}: ChatMessageReactionBarProps) {
  const { t } = useTranslation();
  const [pickerOpen, setPickerOpen] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: 'top' | 'bottom';
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setPickerOpen(false);
      setCoords(null);
    }
  }, [open]);

  // Dismiss on Escape (unless full emoji picker popover is open)
  useEffect(() => {
    if (!open || pickerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        onDismiss();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, pickerOpen, onDismiss]);

  const computePosition = useCallback(() => {
    if (!open || !anchorEl || typeof window === 'undefined') return;
    const anchorRect = anchorEl.getBoundingClientRect();
    if (anchorRect.width === 0 && anchorRect.height === 0) return;

    const barRect = barRef.current?.getBoundingClientRect();
    const extraQuoteWidth = onQuote ? (compact ? 34 : 40) : 0;
    const barWidth =
      barRect?.width || (compact ? 228 : 264) + extraQuoteWidth;
    const barHeight = barRect?.height || (compact ? 34 : 40);

    const minTop = boundaryEl
      ? Math.max(
          FLOATING_BAR_VIEWPORT_PAD_PX,
          boundaryEl.getBoundingClientRect().top - 12,
        )
      : FLOATING_BAR_VIEWPORT_PAD_PX;

    const aboveTop = anchorRect.top - barHeight - FLOATING_BAR_GAP_PX;
    let placement: 'top' | 'bottom' = 'top';
    let top = aboveTop;

    if (aboveTop < minTop) {
      const belowTop = anchorRect.bottom + FLOATING_BAR_GAP_PX;
      const maxBelowTop =
        window.innerHeight - barHeight - FLOATING_BAR_VIEWPORT_PAD_PX;
      placement = 'bottom';
      top = Math.min(belowTop, maxBelowTop);
    }

    const rawLeft = isOwnMessage
      ? anchorRect.right - barWidth
      : anchorRect.left;
    const maxLeft = Math.max(
      FLOATING_BAR_VIEWPORT_PAD_PX,
      window.innerWidth - barWidth - FLOATING_BAR_VIEWPORT_PAD_PX,
    );
    const left = Math.max(
      FLOATING_BAR_VIEWPORT_PAD_PX,
      Math.min(rawLeft, maxLeft),
    );

    setCoords({ top, left, placement });
  }, [open, anchorEl, boundaryEl, compact, isOwnMessage, onQuote]);

  useLayoutEffect(() => {
    if (!open || !anchorEl) return;
    computePosition();
    const rafId = window.requestAnimationFrame(computePosition);

    const handleReposition = () => {
      computePosition();
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, anchorEl, computePosition]);

  const handlePick = (emoji: string) => {
    onSelectEmoji(emoji);
    setPickerOpen(false);
    onDismiss();
  };

  if (!open || !anchorEl || typeof document === 'undefined') {
    return null;
  }

  const reactedByMeSet = new Set(
    (reactions || []).filter((r) => r.reactedByMe).map((r) => r.emoji),
  );

  return createPortal(
    <div
      ref={barRef}
      role="toolbar"
      aria-label={t('chat.quickReactionsAria')}
      data-chat-floating-reaction-bar="true"
      data-placement={coords?.placement || 'top'}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={
        coords
          ? {
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
            }
          : {
              position: 'fixed',
              top: '-9999px',
              left: '-9999px',
            }
      }
      className="z-[75] flex items-center gap-0.5 rounded-full border border-foreground/20 bg-[var(--surface-card)] px-1.5 py-1 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] ring-1 ring-black/5 transition-opacity duration-150 dark:ring-white/10"
    >
      {QUICK_REACTION_EMOJIS.map((emoji) => {
        const isActive = reactedByMeSet.has(emoji);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => handlePick(emoji)}
            title={t('chat.reactWithEmojiAria', { emoji })}
            aria-label={t('chat.reactWithEmojiAria', { emoji })}
            aria-pressed={isActive}
            className={`flex h-11 w-11 items-center justify-center rounded-full leading-none transition-transform hover:scale-125 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)] ${
              compact ? 'text-base' : 'text-lg'
            } ${
              isActive
                ? 'bg-primary/15 ring-1 ring-[var(--color-02)]/60'
                : ''
            }`}
          >
            {emoji}
          </button>
        );
      })}

      {pickerOpen ? (
        <Suspense
          fallback={
            <button
              type="button"
              title={t('chat.moreReactionsAria')}
              aria-label={t('chat.moreReactionsAria')}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
            >
              <Plus className="h-4 w-4" />
            </button>
          }
        >
          <LazyChatEmojiPickerPopover
            mode="reaction"
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            side={coords?.placement === 'bottom' ? 'bottom' : 'top'}
            align={isOwnMessage ? 'end' : 'start'}
            onSelectEmoji={handlePick}
            trigger={
              <button
                type="button"
                title={t('chat.moreReactionsAria')}
                aria-label={t('chat.moreReactionsAria')}
                className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
              >
                <Plus className="h-4 w-4" />
              </button>
            }
          />
        </Suspense>
      ) : (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          title={t('chat.moreReactionsAria')}
          aria-label={t('chat.moreReactionsAria')}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-foreground/10 hover:text-[var(--color-01)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
        >
          <Plus className="h-4 w-4" />
        </button>
      )}

      {onQuote && (
        <>
          <span
            aria-hidden="true"
            className="mx-0.5 h-5 w-px shrink-0 bg-foreground/15"
          />
          <button
            type="button"
            data-chat-reaction-bar-quote="true"
            onClick={() => {
              onQuote();
              onDismiss();
            }}
            title={t('chat.quoteMessageTitle')}
            aria-label={t('chat.quoteMessageAria')}
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-05)] transition-colors hover:bg-primary/15 hover:text-[var(--color-02)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
          >
            <TeamsQuoteIcon className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}

export interface ChatMessageReactionPillsProps {
  reactions?: IChatReactionSummary[];
  isOwnMessage: boolean;
  currentUserId: string;
  members?: IChatParticipant[];
  memberById?: ReadonlyMap<string, IChatParticipant>;
  peerUser?: IChatUserDirectory;
  compact?: boolean;
  overlap?: boolean;
  onToggleReaction: (emoji: string) => void;
}

export function ChatMessageReactionPills({
  reactions,
  isOwnMessage,
  currentUserId,
  members,
  memberById,
  peerUser,
  compact = false,
  overlap = true,
  onToggleReaction,
}: ChatMessageReactionPillsProps) {
  const { t } = useTranslation();

  if (!reactions || reactions.length === 0) return null;

  const resolveUserName = (userId: string): string => {
    if (currentUserId && userId === currentUserId) {
      return t('chat.reactionYou');
    }
    const foundMember = memberById
      ? memberById.get(userId)
      : (members || []).find((m) => m.id === userId);
    if (foundMember) {
      return (
        (foundMember.nickname || '').trim() ||
        foundMember.fullName ||
        `@${foundMember.username}`
      );
    }
    if (peerUser && peerUser.id === userId) {
      return peerUser.fullName || `@${peerUser.username}`;
    }
    return t('chat.memberFallback');
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`relative z-10 flex flex-wrap items-center gap-1 ${
        overlap ? (compact ? '-mt-2.5' : '-mt-3') : ''
      } ${isOwnMessage ? 'justify-end pr-2' : 'justify-start pl-2'}`}
    >
      {reactions.map((reaction) => {
        const names = (reaction.userIds || []).map(resolveUserName);
        const maxDisplayed = 6;
        const displayedNames =
          names.length > maxDisplayed
            ? [
                ...names.slice(0, maxDisplayed),
                t('chat.reactionMoreUsers', {
                  count: names.length - maxDisplayed,
                }),
              ]
            : names;
        const tooltip =
          displayedNames.length > 0
            ? `${reaction.emoji} ${displayedNames.join(', ')}`
            : `${reaction.emoji} (${reaction.count})`;

        return (
          <button
            key={reaction.emoji}
            type="button"
            onClick={() => onToggleReaction(reaction.emoji)}
            title={tooltip}
            aria-label={tooltip}
            aria-pressed={reaction.reactedByMe}
            className="inline-flex min-h-[44px] min-w-[44px] -my-2.5 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-02)]"
          >
            <span
              className={`inline-flex items-center gap-1 rounded-full border font-medium leading-none shadow-sm ring-2 ring-[var(--color-11)] transition-transform duration-150 hover:scale-105 ${
                compact
                  ? 'px-1.5 py-0.5 text-[11px] leading-none'
                  : 'px-1.5 py-0.5 text-[12px] leading-none'
              } ${
                reaction.reactedByMe
                  ? 'border-[var(--color-02)] bg-[var(--surface-card)] bg-[linear-gradient(hsl(var(--primary)/0.16),hsl(var(--primary)/0.16))] text-[var(--color-02)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--color-02)]/60'
              }`}
            >
              <span className="leading-none">{reaction.emoji}</span>
              <span className="tabular-nums leading-none">
                {reaction.count}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default ChatMessageReactionPills;
