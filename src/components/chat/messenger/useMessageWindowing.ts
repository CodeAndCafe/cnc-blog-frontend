import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { IChatMessage } from '@/types/model/chat';

export const MESSAGE_WINDOW_THRESHOLD = 40;
export const MESSAGE_WINDOW_INITIAL_TAIL = 20;
export const MESSAGE_WINDOW_OVERSCAN_COUNT = 5;
export const MESSAGE_ITEM_GAP_PX = 12;

export function getMessageVirtualKey(msg: IChatMessage): string {
  return msg.clientKey || msg.id;
}

/**
 * Deterministic height estimate (including bottom gap) for unmeasured messages
 * so spacers and upward-prepend scroll anchoring stay accurate before measurement.
 */
export function estimateMessageHeightPx(msg: IChatMessage): number {
  let height = 74;
  const contentLen = msg.content?.length ?? 0;
  if (contentLen > 60) {
    height += Math.min(220, Math.ceil((contentLen - 60) / 48) * 20);
  }
  if (msg.replyTo) {
    height += 48;
  }
  if (msg.sticker?.url) {
    height += 140;
  }
  if (Array.isArray(msg.attachments) && msg.attachments.length > 0) {
    height += msg.attachments.length === 1 ? 204 : 156;
  }
  if (msg.sharedPost) {
    height += 136;
  }
  if (Array.isArray(msg.reactions) && msg.reactions.length > 0) {
    height += 24;
  }
  return height + MESSAGE_ITEM_GAP_PX;
}

export interface VirtualWindowRange {
  enabled: boolean;
  startIndex: number;
  endIndex: number;
  topSpacerPx: number;
  bottomSpacerPx: number;
  totalHeightPx: number;
}

export function computeMessageOffsetTop(
  messages: readonly IChatMessage[],
  measuredHeights: ReadonlyMap<string, number>,
  targetIndex: number,
): number {
  const clamped = Math.max(0, Math.min(targetIndex, messages.length));
  let offset = 0;
  for (let i = 0; i < clamped; i += 1) {
    const msg = messages[i];
    const key = getMessageVirtualKey(msg);
    offset += measuredHeights.get(key) ?? estimateMessageHeightPx(msg);
  }
  return offset;
}

export function computeVirtualWindowRange({
  messages,
  measuredHeights,
  scrollTop,
  viewportHeight,
  hasUserScrolled,
  pinnedIndices,
  threshold = MESSAGE_WINDOW_THRESHOLD,
  initialTail = MESSAGE_WINDOW_INITIAL_TAIL,
  overscanCount = MESSAGE_WINDOW_OVERSCAN_COUNT,
}: {
  messages: readonly IChatMessage[];
  measuredHeights: ReadonlyMap<string, number>;
  scrollTop: number;
  viewportHeight: number;
  hasUserScrolled: boolean;
  pinnedIndices?: readonly number[];
  threshold?: number;
  initialTail?: number;
  overscanCount?: number;
}): VirtualWindowRange {
  const count = messages.length;
  if (count <= threshold) {
    return {
      enabled: false,
      startIndex: 0,
      endIndex: Math.max(0, count - 1),
      topSpacerPx: 0,
      bottomSpacerPx: 0,
      totalHeightPx: 0,
    };
  }

  const heights = new Float64Array(count);
  let totalHeightPx = 0;
  for (let i = 0; i < count; i += 1) {
    const msg = messages[i];
    const h =
      measuredHeights.get(getMessageVirtualKey(msg)) ??
      estimateMessageHeightPx(msg);
    heights[i] = h;
    totalHeightPx += h;
  }

  let startIndex: number;
  let endIndex: number;

  if (!hasUserScrolled || viewportHeight <= 0) {
    startIndex = Math.max(0, count - initialTail);
    endIndex = count - 1;
  } else {
    const viewTop = Math.max(0, scrollTop);
    const viewBottom = viewTop + Math.max(viewportHeight, 480);

    let acc = 0;
    let firstVisible = 0;
    let lastVisible = count - 1;
    let foundFirst = false;

    for (let i = 0; i < count; i += 1) {
      const itemBottom = acc + heights[i];
      if (!foundFirst && itemBottom >= viewTop) {
        firstVisible = i;
        foundFirst = true;
      }
      if (acc <= viewBottom) {
        lastVisible = i;
      } else if (foundFirst) {
        break;
      }
      acc = itemBottom;
    }

    startIndex = Math.max(0, firstVisible - overscanCount);
    endIndex = Math.min(count - 1, lastVisible + overscanCount);
  }

  if (pinnedIndices && pinnedIndices.length > 0) {
    for (const idx of pinnedIndices) {
      if (idx >= 0 && idx < count) {
        if (idx < startIndex) startIndex = idx;
        if (idx > endIndex) endIndex = idx;
      }
    }
  }

  let topSpacerPx = 0;
  for (let i = 0; i < startIndex; i += 1) {
    topSpacerPx += heights[i];
  }

  let bottomSpacerPx = 0;
  for (let i = endIndex + 1; i < count; i += 1) {
    bottomSpacerPx += heights[i];
  }

  return {
    enabled: true,
    startIndex,
    endIndex,
    topSpacerPx: Math.round(topSpacerPx),
    bottomSpacerPx: Math.round(bottomSpacerPx),
    totalHeightPx: Math.round(totalHeightPx),
  };
}

export interface UseMessageWindowingParams {
  conversationId: string;
  messages: readonly IChatMessage[];
  activeReactionMsgId: string | null;
  highlightedMessageId: string | null;
  containerElRef: React.MutableRefObject<HTMLDivElement | null>;
}

export function useMessageWindowing({
  conversationId,
  messages,
  activeReactionMsgId,
  highlightedMessageId,
  containerElRef,
}: UseMessageWindowingParams) {
  const measuredHeightsRef = useRef<Map<string, number>>(new Map());
  const [viewportMetrics, setViewportMetrics] = useState<{
    scrollTop: number;
    clientHeight: number;
    hasUserScrolled: boolean;
  }>({
    scrollTop: 0,
    clientHeight: 640,
    hasUserScrolled: false,
  });
  const [forcedMessageId, setForcedMessageId] = useState<string | null>(null);
  const [measureVersion, setMeasureVersion] = useState(0);

  const prevConversationIdRef = useRef<string>(conversationId);
  const rafScrollRef = useRef<number | null>(null);

  // Reset scroll tracking on thread switch
  useEffect(() => {
    if (prevConversationIdRef.current !== conversationId) {
      prevConversationIdRef.current = conversationId;
      setForcedMessageId(null);
      setViewportMetrics({
        scrollTop: 0,
        clientHeight: containerElRef.current?.clientHeight || 640,
        hasUserScrolled: false,
      });
    }
  }, [conversationId, containerElRef]);

  // Clear temporary forced jump target once highlighted or reset
  useEffect(() => {
    if (!forcedMessageId) return;
    if (highlightedMessageId === forcedMessageId) {
      setForcedMessageId(null);
    }
  }, [forcedMessageId, highlightedMessageId]);

  useEffect(() => {
    return () => {
      if (rafScrollRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafScrollRef.current);
      }
    };
  }, []);

  const syncScrollMetrics = useCallback(() => {
    const el = containerElRef.current;
    if (!el) return;
    const nextScrollTop = Math.max(0, Math.round(el.scrollTop));
    const nextClientHeight = Math.max(240, Math.round(el.clientHeight));

    setViewportMetrics((prev) => {
      if (
        prev.hasUserScrolled &&
        Math.abs(prev.scrollTop - nextScrollTop) < 36 &&
        Math.abs(prev.clientHeight - nextClientHeight) < 24
      ) {
        return prev;
      }
      return {
        scrollTop: nextScrollTop,
        clientHeight: nextClientHeight,
        hasUserScrolled: true,
      };
    });
  }, [containerElRef]);

  const handleWindowScroll = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (rafScrollRef.current !== null) return;
    rafScrollRef.current = window.requestAnimationFrame(() => {
      rafScrollRef.current = null;
      syncScrollMetrics();
    });
  }, [syncScrollMetrics]);

  const measureItemRef = useCallback(
    (msgKey: string, el: HTMLDivElement | null) => {
      if (!el) return;
      const measured = Math.round(el.getBoundingClientRect().height);
      if (measured <= 0) return;
      const prev = measuredHeightsRef.current.get(msgKey);
      if (prev === undefined || Math.abs(prev - measured) >= 4) {
        measuredHeightsRef.current.set(msgKey, measured);
        // Only trigger re-layout if height changed significantly after initial paint
        if (prev !== undefined && Math.abs(prev - measured) >= 24) {
          setMeasureVersion((v) => v + 1);
        }
      }
    },
    [],
  );

  const pinnedIndices = useMemo(() => {
    if (messages.length <= MESSAGE_WINDOW_THRESHOLD) return undefined;
    const indices: number[] = [];
    const targets = [activeReactionMsgId, highlightedMessageId, forcedMessageId];
    for (const targetId of targets) {
      if (!targetId) continue;
      const idx = messages.findIndex((m) => m.id === targetId);
      if (idx !== -1) {
        indices.push(idx);
      }
    }
    return indices.length > 0 ? indices : undefined;
  }, [messages, activeReactionMsgId, highlightedMessageId, forcedMessageId]);

  const windowRange = useMemo(() => {
    void measureVersion;
    return computeVirtualWindowRange({
      messages,
      measuredHeights: measuredHeightsRef.current,
      scrollTop: viewportMetrics.scrollTop,
      viewportHeight: viewportMetrics.clientHeight,
      hasUserScrolled: viewportMetrics.hasUserScrolled,
      pinnedIndices,
    });
  }, [messages, viewportMetrics, pinnedIndices, measureVersion]);

  const revealMessageById = useCallback(
    (messageId: string): boolean => {
      const idx = messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return false;
      if (messages.length <= MESSAGE_WINDOW_THRESHOLD) {
        return true;
      }
      setForcedMessageId(messageId);
      const el = containerElRef.current;
      if (el) {
        const offsetTop = computeMessageOffsetTop(
          messages,
          measuredHeightsRef.current,
          idx,
        );
        const clientHeight = el.clientHeight || 640;
        const targetScrollTop = Math.max(
          0,
          Math.round(offsetTop - clientHeight / 2),
        );
        el.scrollTop = targetScrollTop;
        setViewportMetrics({
          scrollTop: targetScrollTop,
          clientHeight,
          hasUserScrolled: true,
        });
      }
      return true;
    },
    [messages, containerElRef],
  );

  return {
    windowRange,
    handleWindowScroll,
    measureItemRef,
    revealMessageById,
  };
}
