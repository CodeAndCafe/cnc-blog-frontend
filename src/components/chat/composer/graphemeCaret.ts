export interface IComposerSelectionRange {
  start: number;
  end: number;
}

export interface IInsertTextResult {
  nextText: string;
  nextCaret: number;
}

export interface IDeleteGraphemeResult {
  nextText: string;
  nextCaret: number;
  deleted: string;
}

interface GraphemeSegment {
  segment: string;
  index: number;
}

interface GraphemeSegmenterLike {
  segment(input: string): Iterable<GraphemeSegment>;
}

let cachedSegmenter: GraphemeSegmenterLike | null | undefined;

function getGraphemeSegmenter(): GraphemeSegmenterLike | null {
  if (cachedSegmenter !== undefined) {
    return cachedSegmenter;
  }
  if (
    typeof Intl !== 'undefined' &&
    typeof (Intl as unknown as { Segmenter?: unknown }).Segmenter === 'function'
  ) {
    try {
      const SegmenterCtor = (
        Intl as unknown as {
          Segmenter: new (
            locales?: string | string[],
            options?: { granularity: 'grapheme' },
          ) => GraphemeSegmenterLike;
        }
      ).Segmenter;
      cachedSegmenter = new SegmenterCtor(undefined, {
        granularity: 'grapheme',
      });
      return cachedSegmenter;
    } catch {
      cachedSegmenter = null;
      return null;
    }
  }
  cachedSegmenter = null;
  return null;
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

function isRegionalIndicator(cp: number): boolean {
  return cp >= 0x1f1e6 && cp <= 0x1f1ff;
}

function isSkinToneModifier(cp: number): boolean {
  return cp >= 0x1f3fb && cp <= 0x1f3ff;
}

function isCombiningOrVariation(cp: number): boolean {
  return (
    cp === 0xfe0e ||
    cp === 0xfe0f ||
    cp === 0x20e3 ||
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe20 && cp <= 0xfe2f) ||
    (cp >= 0xe0020 && cp <= 0xe007f)
  );
}

/**
 * Fallback grapheme boundary detector when Intl.Segmenter is unavailable.
 * Keeps surrogate pairs, ZWJ emoji sequences, skin-tone modifiers, regional
 * indicator flags, variation selectors, and combining marks intact.
 */
function computeFallbackBoundaries(text: string): number[] {
  const boundaries: number[] = [0];
  let idx = 0;
  while (idx < text.length) {
    let clusterEnd = idx;
    const firstCp = text.codePointAt(clusterEnd);
    if (firstCp === undefined) break;
    clusterEnd += firstCp > 0xffff ? 2 : 1;

    if (isRegionalIndicator(firstCp) && clusterEnd < text.length) {
      const nextCp = text.codePointAt(clusterEnd);
      if (nextCp !== undefined && isRegionalIndicator(nextCp)) {
        clusterEnd += 2;
      }
    }

    while (clusterEnd < text.length) {
      const cp = text.codePointAt(clusterEnd);
      if (cp === undefined) break;

      if (cp === 0x200d) {
        clusterEnd += 1;
        if (clusterEnd < text.length) {
          const joined = text.codePointAt(clusterEnd);
          if (joined !== undefined) {
            clusterEnd += joined > 0xffff ? 2 : 1;
          }
        }
        continue;
      }

      if (isSkinToneModifier(cp) || isCombiningOrVariation(cp)) {
        clusterEnd += cp > 0xffff ? 2 : 1;
        continue;
      }

      break;
    }

    boundaries.push(clusterEnd);
    idx = clusterEnd;
  }
  return boundaries;
}

/**
 * Returns sorted UTF-16 code-unit offsets marking every valid grapheme cluster
 * boundary in `text`, always starting with `0` and ending with `text.length`.
 */
export function getGraphemeBoundaries(text: string): number[] {
  if (!text) return [0];
  const segmenter = getGraphemeSegmenter();
  if (segmenter) {
    const boundaries: number[] = [0];
    const segments = Array.from(segmenter.segment(text));
    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      const end = seg.index + seg.segment.length;
      if (end > boundaries[boundaries.length - 1]) {
        boundaries.push(end);
      }
    }
    if (boundaries[boundaries.length - 1] !== text.length) {
      boundaries.push(text.length);
    }
    return boundaries;
  }
  return computeFallbackBoundaries(text);
}

/**
 * Snaps any UTF-16 offset to a valid grapheme cluster boundary so selection
 * ranges never split a surrogate pair, ZWJ sequence, skin-tone modifier, or
 * combining diacritic.
 */
export function snapOffsetToGraphemeBoundary(
  text: string,
  offset: number,
  direction: 'left' | 'right' | 'nearest' = 'nearest',
): number {
  const safeLen = text.length;
  if (!Number.isFinite(offset) || offset <= 0) return 0;
  if (offset >= safeLen) return safeLen;

  const clamped = Math.trunc(offset);
  const boundaries = getGraphemeBoundaries(text);

  let lo = 0;
  let hi = boundaries.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const val = boundaries[mid];
    if (val === clamped) return val;
    if (val < clamped) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const prevBoundary = boundaries[Math.max(0, hi)] ?? 0;
  const nextBoundary = boundaries[Math.min(boundaries.length - 1, lo)] ?? safeLen;

  if (direction === 'left') return prevBoundary;
  if (direction === 'right') return nextBoundary;

  const distLeft = clamped - prevBoundary;
  const distRight = nextBoundary - clamped;
  return distLeft <= distRight ? prevBoundary : nextBoundary;
}

/**
 * Returns true if `text` contains any lone (unpaired) UTF-16 surrogates.
 */
export function hasBrokenSurrogatePair(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (isHighSurrogate(code)) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (!isLowSurrogate(next)) {
        return true;
      }
      i += 1;
    } else if (isLowSurrogate(code)) {
      return true;
    }
  }
  return false;
}

/**
 * Clamps a UTF-16 selection range cleanly within `[0, textLength]` with `end >= start`.
 * When `textOrLength` is a string, both bounds are additionally snapped to grapheme
 * cluster boundaries so surrogate pairs and ZWJ sequences are never split.
 */
export function clampSelectionRange(
  range: IComposerSelectionRange | null | undefined,
  textOrLength: string | number,
): IComposerSelectionRange {
  const isText = typeof textOrLength === 'string';
  const safeLength = Math.max(
    0,
    isText ? textOrLength.length : textOrLength,
  );
  if (!range) {
    return { start: safeLength, end: safeLength };
  }
  const rawStart = Number.isFinite(range.start) ? range.start : safeLength;
  const rawEnd = Number.isFinite(range.end) ? range.end : rawStart;
  let start = Math.max(0, Math.min(Math.trunc(rawStart), safeLength));
  let end = Math.max(start, Math.min(Math.trunc(rawEnd), safeLength));

  if (isText && safeLength > 0) {
    const collapsed = start === end;
    start = snapOffsetToGraphemeBoundary(
      textOrLength,
      start,
      collapsed ? 'nearest' : 'left',
    );
    end = collapsed
      ? start
      : snapOffsetToGraphemeBoundary(textOrLength, end, 'right');
    if (end < start) {
      end = start;
    }
  }

  return { start, end };
}

/**
 * Inserts text (including surrogate-pair and ZWJ emoji sequences) at a
 * grapheme-safe selection range and returns the updated draft plus new caret.
 */
export function insertTextAtSelection(
  currentText: string,
  insertion: string,
  range: IComposerSelectionRange | null | undefined,
): IInsertTextResult {
  const { start, end } = clampSelectionRange(range, currentText);
  const nextText = `${currentText.slice(0, start)}${insertion}${currentText.slice(end)}`;
  const nextCaret = start + insertion.length;
  return { nextText, nextCaret };
}

/**
 * Deletes the selected range (if non-collapsed) or the single grapheme cluster
 * immediately preceding a collapsed caret (so ZWJ, skin-tone, flag, and combining
 * clusters delete atomically in one tap without leaving broken UTF-16 surrogates).
 */
export function deleteGraphemeBeforeSelection(
  currentText: string,
  range: IComposerSelectionRange | null | undefined,
): IDeleteGraphemeResult {
  if (!currentText) {
    return { nextText: '', nextCaret: 0, deleted: '' };
  }
  const { start, end } = clampSelectionRange(range, currentText);
  if (end > start) {
    const deleted = currentText.slice(start, end);
    const nextText = `${currentText.slice(0, start)}${currentText.slice(end)}`;
    return { nextText, nextCaret: start, deleted };
  }
  if (start <= 0) {
    return { nextText: currentText, nextCaret: 0, deleted: '' };
  }

  const boundaries = getGraphemeBoundaries(currentText);
  let prevBoundary = 0;
  for (let i = 0; i < boundaries.length; i += 1) {
    if (boundaries[i] < start) {
      prevBoundary = boundaries[i];
    } else {
      break;
    }
  }

  const deleted = currentText.slice(prevBoundary, start);
  const nextText = `${currentText.slice(0, prevBoundary)}${currentText.slice(start)}`;
  return { nextText, nextCaret: prevBoundary, deleted };
}
